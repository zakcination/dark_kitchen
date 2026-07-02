// Order creation (server-authoritative, spec §6). The client is NOT trusted for
// prices — everything is recomputed here from sku + modifierIds.
//   • closed-day: STRICT (reject if ServiceDay row for today isClosed)
//   • cap: SOFT (advisory count; off-by-one under concurrency is fine — ARCH D1)
//   • COGS: snapshotted onto OrderItem, immutable after creation (§14.4)
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { calcUnitPrice, calcUnitCogs, type CostContribution } from "@/lib/pricing";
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
          modifierIds: z.array(z.string().max(100)).max(30).default([]),
        }),
      )
      .min(1, "Корзина пуста")
      .max(50, "Слишком много позиций"),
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
    const selectedIds = new Set(line.modifierIds);
    for (const id of selectedIds) {
      if (!validModifiers.has(id)) throw new OrderError("Недопустимая опция", 400, "BAD_MODIFIER");
    }
    // Cardinality: keep the required single-select "exactly one" gate, and ALSO
    // enforce each group's minSelect/maxSelect so optional single-selects and
    // capped multi-toggles can't be over-stacked from a crafted client payload.
    for (const g of item.modifierGroups) {
      const chosen = g.modifiers.filter((m) => selectedIds.has(m.id)).length;
      if (g.required && (g.type === "VISUAL_GRID" || g.type === "RADIO") && chosen !== 1) {
        throw new OrderError(`Выберите: ${g.name}`, 400, "MISSING_REQUIRED");
      }
      if (chosen < g.minSelect) throw new OrderError(`Выберите: ${g.name}`, 400, "MISSING_REQUIRED");
      if (g.maxSelect != null && chosen > g.maxSelect) {
        throw new OrderError(`Слишком много опций: ${g.name}`, 400, "TOO_MANY_MODIFIERS");
      }
    }

    const selected = [...selectedIds].map((id) => validModifiers.get(id)!.m);
    const unitPrice = calcUnitPrice(item.basePrice, selected.map((m) => m.priceDelta));

    const recipeContribs: CostContribution[] = item.recipe.map((r) => ({ quantity: r.quantity, costPerUnit: r.ingredient.costPerUnit }));
    const modContribs: CostContribution[] = selected
      .filter((m) => m.ingredient && m.ingredientQty != null)
      .map((m) => ({ quantity: m.ingredientQty!, costPerUnit: m.ingredient!.costPerUnit }));
    const { cogs: unitCogs } = calcUnitCogs(recipeContribs, modContribs);

    return {
      menuItemId: item.id,
      nameSnapshot: item.name,
      quantity: line.quantity,
      selectedModifiers: selected.map((m) => ({ groupId: m.groupId, label: m.label, priceDelta: m.priceDelta })),
      unitPrice,
      unitCogs,
      lineCogs: unitCogs * line.quantity,
    };
  });

  const total = orderItemsData.reduce((sum, it) => sum + it.unitPrice * it.quantity, 0);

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
