// Order creation (server-authoritative, spec §6). The client is NOT trusted for
// prices — everything is recomputed here from sku + modifierIds.
//   • closed-day: STRICT (reject if ServiceDay row for today isClosed)
//   • cap: SOFT (advisory count; off-by-one under concurrency is fine — ARCH D1)
//   • COGS: snapshotted onto OrderItem, immutable after creation (§14.4)
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { calcUnitPrice, calcUnitCogs, calcQuantityPriceDelta, type CostContribution } from "@/lib/pricing";
import { resolveServiceDay, capState } from "@/lib/service-day";
import { validateChoice, serviceDateFor, slotInstant } from "@/lib/delivery-windows";
import { notifyOperatorNewOrder } from "@/lib/telegram";
import { formatPrice } from "@/lib/format";

export const orderInputSchema = z
  .object({
    deliveryType: z.enum(["NEIGHBOR", "COLLEAGUE"]),
    customerName: z.string().trim().min(1, "Укажите имя").max(100),
    phone: z.string().trim().max(30).optional(),
    neighborUnit: z.string().trim().max(50).optional(),
    colleagueLoc: z.string().trim().max(50).optional(),
    comment: z.string().trim().max(500).optional(),
    // Delivery scheduling (§6.3): a concrete day + slot, validated in createOrder
    // against the type's window, booking horizon and lead-time cutoff.
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Выберите дату"),
    deliverySlot: z.string().regex(/^\d{2}:\d{2}$/, "Выберите время"),
    paymentMethod: z.literal("TRANSFER"), // Kaspi QR disabled in Phase 1 (§12)
    items: z
      .array(
        z.object({
          sku: z.string().max(100),
          quantity: z.number().int().min(1).max(20),
          // QUANTITY-group modifiers encode their selected count by REPEATING the
          // same modifier id N times (e.g. sausage id ×3 = "3 sausages"). All
          // other modifier types use plain presence (id appears 0 or 1 times).
          modifierIds: z.array(z.string().max(100)).max(60).default([]),
        }),
      )
      .min(1, "Корзина пуста")
      .max(50, "Слишком много позиций"),
    // Analytics linking only (§ behavior analytics) — never required, never
    // trusted for anything money-related.
    sessionKey: z.string().max(100).optional(),
  })
  .refine((d) => (d.deliveryType === "NEIGHBOR" ? !!d.neighborUnit : true), {
    message: "Укажите квартиру",
    path: ["neighborUnit"],
  })
  .refine((d) => (d.deliveryType === "COLLEAGUE" ? !!d.colleagueLoc : true), {
    message: "Укажите этаж/кабинет",
    path: ["colleagueLoc"],
  });

export type OrderInput = z.infer<typeof orderInputSchema>;

export class OrderError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
  }
}

function isUniqueViolation(e: unknown): boolean {
  return typeof e === "object" && e !== null && "code" in e && (e as { code?: string }).code === "P2002";
}

export async function createOrder(input: OrderInput): Promise<{ orderNumber: string }> {
  // ── Delivery scheduling (§6.3): validate the chosen day + slot ───────────
  const choice = validateChoice(input.deliveryType, input.date, input.deliverySlot, new Date());
  if (!choice.ok) throw new OrderError(choice.reason, 400, "BAD_SLOT");
  const serviceDate = serviceDateFor(input.date);
  const scheduledFor = slotInstant(input.date, input.deliverySlot);

  // ── Service rules for the CHOSEN date (strict closed-day + soft cap) ─────
  const [settings, serviceDay, ordersThatDay] = await Promise.all([
    prisma.settings.findUnique({ where: { id: "singleton" } }),
    prisma.serviceDay.findUnique({ where: { date: serviceDate } }),
    prisma.order.count({ where: { serviceDate } }),
  ]);
  const { isOpen, cap } = resolveServiceDay(serviceDay, settings?.dailyOrderCap ?? 0);
  if (!isOpen) {
    throw new OrderError("В этот день закрыто — выберите другую дату 🌅", 409, "CLOSED");
  }
  if (capState(ordersThatDay, cap) === "full") {
    throw new OrderError("На этот день заказы заполнены — выберите другую дату 🌅", 409, "CAP_REACHED");
  }

  // ── Recompute each line from authoritative data ──────────────────────────
  const skus = [...new Set(input.items.map((i) => i.sku))];
  const menuItems = await prisma.menuItem.findMany({
    where: { sku: { in: skus }, isActive: true },
    include: {
      recipe: { include: { ingredient: true } },
      modifierGroups: { include: { modifiers: { include: { ingredient: true } } } },
    },
  });
  const bySku = new Map(menuItems.map((m) => [m.sku, m]));

  const orderItemsData = input.items.map((line) => {
    const item = bySku.get(line.sku);
    if (!item) throw new OrderError(`Позиция недоступна: ${line.sku}`, 400, "ITEM_UNAVAILABLE");

    const validModifiers = new Map(item.modifierGroups.flatMap((g) => g.modifiers.map((m) => [m.id, { m, g }])));
    for (const id of line.modifierIds) {
      if (!validModifiers.has(id)) throw new OrderError("Недопустимая опция", 400, "BAD_MODIFIER");
    }
    // Count occurrences per id — QUANTITY groups encode their stepper value as
    // repeats of their single modifier's id; every other type must appear 0/1.
    const counts = new Map<string, number>();
    for (const id of line.modifierIds) counts.set(id, (counts.get(id) ?? 0) + 1);

    const selectedDeltas: number[] = [];
    const modContribs: CostContribution[] = [];
    const selectedModifiers: { groupId: string; label: string; priceDelta: number; qty?: number }[] = [];

    for (const g of item.modifierGroups) {
      if (g.type === "QUANTITY") {
        const mod = g.modifiers[0]; // exactly one Modifier row per QUANTITY group
        if (!mod) continue;
        const qty = counts.get(mod.id) ?? 0;
        if (qty < g.minSelect || (g.maxSelect != null && qty > g.maxSelect)) {
          throw new OrderError(`Некорректное количество: ${g.name}`, 400, "BAD_QUANTITY");
        }
        const delta = calcQuantityPriceDelta(qty, mod.includedQty, mod.priceDelta);
        if (delta !== 0) selectedDeltas.push(delta);
        if (mod.ingredient && mod.ingredientQty != null) {
          modContribs.push({ quantity: qty * mod.ingredientQty, costPerUnit: mod.ingredient.costPerUnit });
        }
        if (qty !== mod.includedQty) selectedModifiers.push({ groupId: g.id, label: mod.label, priceDelta: delta, qty });
        continue;
      }

      // Cardinality: keep the required single-select "exactly one" gate, and ALSO
      // enforce each group's minSelect/maxSelect so optional single-selects and
      // capped multi-toggles can't be over-stacked from a crafted client payload.
      const chosen = g.modifiers.filter((m) => (counts.get(m.id) ?? 0) >= 1);
      for (const m of chosen) {
        if ((counts.get(m.id) ?? 0) > 1) throw new OrderError("Недопустимая опция", 400, "BAD_MODIFIER");
      }
      if (g.required && (g.type === "VISUAL_GRID" || g.type === "RADIO") && chosen.length !== 1) {
        throw new OrderError(`Выберите: ${g.name}`, 400, "MISSING_REQUIRED");
      }
      if (chosen.length < g.minSelect) throw new OrderError(`Выберите: ${g.name}`, 400, "MISSING_REQUIRED");
      if (g.maxSelect != null && chosen.length > g.maxSelect) {
        throw new OrderError(`Слишком много опций: ${g.name}`, 400, "TOO_MANY_MODIFIERS");
      }
      for (const m of chosen) {
        selectedDeltas.push(m.priceDelta);
        if (m.ingredient && m.ingredientQty != null) {
          modContribs.push({ quantity: m.ingredientQty, costPerUnit: m.ingredient.costPerUnit });
        }
        selectedModifiers.push({ groupId: m.groupId, label: m.label, priceDelta: m.priceDelta });
      }
    }

    const unitPrice = calcUnitPrice(item.basePrice, selectedDeltas);
    const recipeContribs: CostContribution[] = item.recipe.map((r) => ({ quantity: r.quantity, costPerUnit: r.ingredient.costPerUnit }));
    const { cogs: unitCogs } = calcUnitCogs(recipeContribs, modContribs);

    return {
      menuItemId: item.id,
      nameSnapshot: item.name,
      quantity: line.quantity,
      selectedModifiers,
      unitPrice,
      unitCogs,
      lineCogs: unitCogs * line.quantity,
    };
  });

  const total = orderItemsData.reduce((sum, it) => sum + it.unitPrice * it.quantity, 0);

  // Analytics linking (best-effort): resolve the browsing session, if any.
  const session = input.sessionKey
    ? await prisma.visitSession.findUnique({ where: { sessionKey: input.sessionKey }, select: { id: true } })
    : null;

  // ── Persist (Order + items inserted atomically; NOT a cap lock) ──────────
  const mmdd = `${String(serviceDate.getMonth() + 1).padStart(2, "0")}${String(serviceDate.getDate()).padStart(2, "0")}`;
  for (let attempt = 0; attempt < 5; attempt++) {
    const orderNumber = `${mmdd}-${String(ordersThatDay + 1 + attempt).padStart(2, "0")}`;
    try {
      await prisma.order.create({
        data: {
          orderNumber,
          deliveryType: input.deliveryType,
          customerName: input.customerName,
          phone: input.phone || null,
          neighborUnit: input.deliveryType === "NEIGHBOR" ? input.neighborUnit : null,
          colleagueLoc: input.deliveryType === "COLLEAGUE" ? input.colleagueLoc : null,
          comment: input.comment || null,
          paymentMethod: "TRANSFER",
          serviceDate,
          scheduledFor,
          subtotal: total,
          total,
          sessionId: session?.id,
          items: { create: orderItemsData },
        },
      });
      // Operator ping (best-effort, 3s-bounded): Айгерим hears about the order
      // the moment it lands. Never blocks or fails the order itself.
      await notifyOperatorNewOrder({
        orderNumber,
        total: formatPrice(total),
        delivery:
          input.deliveryType === "NEIGHBOR" ? `🏠 Сосед ${input.neighborUnit ?? ""}` : `🏢 Коллега ${input.colleagueLoc ?? ""}`,
        slot: `${input.date} ${input.deliverySlot}`,
      });
      return { orderNumber };
    } catch (e) {
      if (isUniqueViolation(e)) continue; // orderNumber race — try next sequence
      throw e;
    }
  }
  throw new OrderError("Не удалось создать заказ, попробуйте ещё раз", 500, "ORDER_NUMBER_RACE");
}
