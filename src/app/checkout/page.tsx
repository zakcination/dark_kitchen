"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useCart, cartTotal } from "@/lib/cart";
import { formatPrice } from "@/lib/format";
import { useHydrated } from "@/lib/use-hydrated";
import { loadCustomerMemory, saveCustomerMemory, saveLastOrder } from "@/lib/customer-memory";
import { useLocation, LOCATION_LABEL } from "@/lib/location";
import { bookableDates, formatDayLabel, COLLEAGUE_SLOT } from "@/lib/delivery-windows";
import { track, getSessionKey } from "@/lib/analytics";

type Delivery = "" | "NEIGHBOR" | "COLLEAGUE";

export default function CheckoutPage() {
  const router = useRouter();
  const lines = useCart((s) => s.lines);
  const clear = useCart((s) => s.clear);
  const menuLocation = useLocation((s) => s.location); // Асыл Тас / Офис chosen in the menu header

  const hydrated = useHydrated();
  // Memory prefill: name/phone restore silently; the form renders only after
  // hydration, so SSR/client markup can't diverge (initializers are render-safe).
  const [delivery, setDelivery] = useState<Delivery>(""); // default none — force explicit choice (§6.2)
  const [name, setName] = useState(() => loadCustomerMemory().name ?? "");
  const [phone, setPhone] = useState(() => loadCustomerMemory().phone ?? "");
  const [where, setWhere] = useState(""); // neighborUnit | colleagueLoc
  const [comment, setComment] = useState("");
  const [date, setDate] = useState(""); // YYYY-MM-DD (§6.3)
  const [slot, setSlot] = useState(""); // HH:MM
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Choosing a delivery type recalls the remembered address for THAT type and
  // resets the schedule (windows differ: Асыл Тас slots vs fixed 09:15).
  function pickDelivery(d: Exclude<Delivery, "">) {
    setDelivery(d);
    setWhere((prev) => prev || (d === "NEIGHBOR" ? loadCustomerMemory().neighborUnit : loadCustomerMemory().colleagueLoc) || "");
    const dates = bookableDates(d, new Date());
    setDate(dates[0]?.dateISO ?? "");
    setSlot(d === "COLLEAGUE" ? COLLEAGUE_SLOT : "");
  }

  function pickDate(d: string) {
    setDate(d);
    if (delivery === "COLLEAGUE") setSlot(COLLEAGUE_SLOT);
    else setSlot(""); // slots differ per day (today may be partially closed)
  }

  // Funnel entry point: fires once the cart-with-items checkout view actually
  // renders. Hooks run unconditionally — the early returns below only gate render.
  useEffect(() => {
    if (hydrated && lines.length > 0) track("CHECKOUT_VIEW", { path: "/checkout" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  if (!hydrated) return null;

  if (lines.length === 0) {
    return (
      <main className="mx-auto w-full max-w-2xl px-4 py-8">
        <p className="text-zinc-500">
          Корзина пуста.{" "}
          <Link href="/menu" className="font-medium text-foreground underline">
            В меню
          </Link>
        </p>
      </main>
    );
  }

  const canSubmit =
    delivery !== "" && name.trim() !== "" && where.trim() !== "" && date !== "" && slot !== "" && !submitting;

  async function submit() {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deliveryType: delivery,
          customerName: name,
          phone: phone || undefined,
          neighborUnit: delivery === "NEIGHBOR" ? where : undefined,
          colleagueLoc: delivery === "COLLEAGUE" ? where : undefined,
          comment: comment || undefined,
          date,
          deliverySlot: slot,
          paymentMethod: "TRANSFER",
          items: lines.map((l) => ({ sku: l.sku, quantity: l.quantity, modifierIds: l.modifierIds })),
          sessionKey: getSessionKey(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message ?? "Не удалось оформить заказ. Проверьте поля.");
        // Drop-off signal: WHY the order didn't go through (closed day, cap
        // reached, bad slot, validation) — the whole point of tracking this.
        track("ORDER_BLOCKED", { meta: { reason: data.error ?? "UNKNOWN" } });
        return;
      }
      track("ORDER_PLACED", { meta: { orderNumber: data.orderNumber, total: cartTotal(lines) } });
      // Remember the customer for next time (memory = faster repeat orders).
      saveCustomerMemory({
        name,
        phone: phone || undefined,
        ...(delivery === "NEIGHBOR" ? { neighborUnit: where } : { colleagueLoc: where }),
      });
      saveLastOrder({
        lines: lines.map((l) => ({
          sku: l.sku,
          name: l.name,
          unitPrice: l.unitPrice,
          quantity: l.quantity,
          modifierIds: l.modifierIds,
          modifierSummary: l.modifierSummary,
        })),
        total: cartTotal(lines),
      });
      clear();
      router.push(`/order/${data.orderNumber}`);
    } catch {
      setError("Сеть недоступна. Попробуйте ещё раз.");
      track("ORDER_BLOCKED", { meta: { reason: "NETWORK" } });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8 pb-28">
      <header className="mb-6 flex items-baseline justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Оформление</h1>
        <Link href="/cart" className="text-sm text-zinc-500 hover:underline">
          ← Корзина
        </Link>
      </header>

      {/* Delivery type — exactly one, default none (§6.2: the choice stays explicit;
          the chip below is a one-tap suggestion from the menu's location switcher). */}
      <fieldset className="mb-5">
        <legend className="mb-2 text-sm font-medium text-zinc-700">Кому доставить</legend>
        <div className="grid grid-cols-2 gap-2">
          {(["NEIGHBOR", "COLLEAGUE"] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => pickDelivery(d)}
              aria-pressed={delivery === d}
              className={`rounded-xl border p-3 text-sm font-medium ${delivery === d ? "border-foreground bg-zinc-50" : "border-zinc-200"}`}
            >
              {d === "NEIGHBOR" ? "Соседу" : "Коллеге"}
            </button>
          ))}
        </div>
        {delivery === "" && (
          <button
            type="button"
            onClick={() => pickDelivery(menuLocation === "ASYL_TAS" ? "NEIGHBOR" : "COLLEAGUE")}
            className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1.5 text-xs font-bold text-terracotta"
          >
            📍 В меню выбрано: {LOCATION_LABEL[menuLocation]} — использовать
          </button>
        )}
      </fieldset>

      {/* Delivery schedule (§6.3): date chips + time window. Асыл Тас picks a
          15-min slot 07:20–08:20; коллеги get one fixed 09:15 hand-off. */}
      {delivery !== "" && (
        <fieldset className="mb-5">
          <legend className="mb-2 text-sm font-medium text-zinc-700">Когда доставить</legend>
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
            {bookableDates(delivery, new Date()).map((d) => (
              <button
                key={d.dateISO}
                type="button"
                onClick={() => pickDate(d.dateISO)}
                aria-pressed={date === d.dateISO}
                className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold transition-colors ${
                  date === d.dateISO ? "bg-foreground text-white" : "bg-white text-muted shadow-soft"
                }`}
              >
                {formatDayLabel(d.dateISO, new Date())}
              </button>
            ))}
          </div>

          {delivery === "NEIGHBOR" && date !== "" && (
            <div className="mt-3 flex flex-wrap gap-2">
              {(bookableDates("NEIGHBOR", new Date()).find((d) => d.dateISO === date)?.slots ?? []).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSlot(s)}
                  aria-pressed={slot === s}
                  className={`rounded-full px-4 py-2 text-sm font-bold tabular-nums transition-colors ${
                    slot === s ? "bg-foreground text-background shadow-soft" : "bg-white text-foreground/70 shadow-soft"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          )}

          {delivery === "COLLEAGUE" && date !== "" && (
            <div className="mt-3 rounded-2xl bg-accent-soft p-3.5 text-sm font-semibold text-foreground/80">
              🚗 Выдача в <span className="font-bold tabular-nums">09:15</span> — когда Айгерим едет в офис
            </div>
          )}
        </fieldset>
      )}

      <div className="space-y-4">
        <Field label="Имя" value={name} onChange={setName} placeholder="Как вас зовут" />
        {delivery !== "" && (
          <Field
            label={delivery === "NEIGHBOR" ? "Квартира / подъезд" : "Этаж / кабинет"}
            value={where}
            onChange={setWhere}
            placeholder={delivery === "NEIGHBOR" ? "например, кв. 42" : "например, 3 этаж, каб. 5"}
          />
        )}
        <Field label="Телефон (необязательно)" value={phone} onChange={setPhone} placeholder="+7…" />
        <Field label="Комментарий (необязательно)" value={comment} onChange={setComment} placeholder="например, поменьше соли" />
      </div>

      {/* Payment — Перевод active, Kaspi disabled (§6.5) */}
      <fieldset className="mt-5">
        <legend className="mb-2 text-sm font-medium text-zinc-700">Оплата</legend>
        <div className="space-y-2">
          <div className="rounded-xl border border-foreground bg-zinc-50 p-3 text-sm font-medium">Перевод</div>
          <div className="flex items-center justify-between rounded-xl border border-zinc-200 p-3 text-sm text-zinc-400">
            <span>Kaspi QR</span>
            <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs">Скоро</span>
          </div>
        </div>
      </fieldset>

      {error && <p className="mt-5 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">{error}</p>}

      <button
        type="button"
        onClick={submit}
        disabled={!canSubmit}
        className="mt-6 flex h-12 w-full items-center justify-center rounded-full bg-foreground px-6 font-medium text-background transition-opacity hover:opacity-90 disabled:opacity-40"
      >
        {submitting ? "Отправляем…" : `Заказать · ${formatPrice(cartTotal(lines))}`}
      </button>
    </main>
  );
}

function Field({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-zinc-700">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-xl border border-zinc-300 px-3 py-2.5 text-sm outline-none focus:border-foreground"
      />
    </label>
  );
}
