"use client";

// One-tap re-order: refills the cart from the last successful order (localStorage).
// Prices are re-computed server-side at order time, so a stale unitPrice here is
// display-only — it never affects what the customer is actually charged.
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useCart } from "@/lib/cart";
import { formatPrice } from "@/lib/format";
import { useHydrated } from "@/lib/use-hydrated";
import { loadLastOrder } from "@/lib/customer-memory";

export function RepeatOrder() {
  const router = useRouter();
  const hydrated = useHydrated();
  const add = useCart((s) => s.add);
  // Lazy initializer (render-safe) — no setState-in-effect; the hydration guard
  // below keeps SSR and first client paint identical.
  const [lastOrder] = useState(() => loadLastOrder());

  if (!hydrated || !lastOrder || lastOrder.lines.length === 0) return null;

  const summary = lastOrder.lines.map((l) => `${l.name} ×${l.quantity}`).join(", ");

  function repeat() {
    if (!lastOrder) return;
    for (const l of lastOrder.lines) {
      add({
        sku: l.sku,
        name: l.name,
        unitPrice: l.unitPrice,
        modifierIds: l.modifierIds,
        modifierSummary: l.modifierSummary,
        quantity: l.quantity,
      });
    }
    router.push("/cart");
  }

  return (
    <section className="mt-5 rounded-3xl bg-white p-4 shadow-soft">
      <p className="font-bold">🔁 Повторить прошлый заказ</p>
      <p className="mt-1 truncate text-sm text-muted">{summary}</p>
      <div className="mt-3 flex items-center justify-between gap-3">
        <span className="font-bold tabular-nums">{formatPrice(lastOrder.total)}</span>
        <button type="button" onClick={repeat} className="btn-primary rounded-full">
          В корзину
        </button>
      </div>
    </section>
  );
}
