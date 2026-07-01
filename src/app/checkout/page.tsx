"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useCart, cartTotal } from "@/lib/cart";
import { formatPrice } from "@/lib/format";
import { useHydrated } from "@/lib/use-hydrated";
import { loadCustomerMemory, saveCustomerMemory } from "@/lib/customer-memory";
import { useLocation, LOCATION_LABEL } from "@/lib/location";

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
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Choosing a delivery type recalls the remembered address for THAT type.
  function pickDelivery(d: Exclude<Delivery, "">) {
    setDelivery(d);
    setWhere((prev) => prev || (d === "NEIGHBOR" ? loadCustomerMemory().neighborUnit : loadCustomerMemory().colleagueLoc) || "");
  }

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

  const canSubmit = delivery !== "" && name.trim() !== "" && where.trim() !== "" && !submitting;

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
          paymentMethod: "TRANSFER",
          items: lines.map((l) => ({ sku: l.sku, quantity: l.quantity, modifierIds: l.modifierIds })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message ?? "Не удалось оформить заказ. Проверьте поля.");
        return;
      }
      // Remember the customer for next time (memory = faster repeat orders).
      saveCustomerMemory({
        name,
        phone: phone || undefined,
        ...(delivery === "NEIGHBOR" ? { neighborUnit: where } : { colleagueLoc: where }),
      });
      clear();
      router.push(`/order/${data.orderNumber}`);
    } catch {
      setError("Сеть недоступна. Попробуйте ещё раз.");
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
            className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1.5 text-xs font-bold text-accent"
          >
            📍 В меню выбрано: {LOCATION_LABEL[menuLocation]} — использовать
          </button>
        )}
      </fieldset>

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
