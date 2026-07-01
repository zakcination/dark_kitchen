"use client";

import Link from "next/link";
import { useCart, cartTotal } from "@/lib/cart";
import { formatPrice } from "@/lib/format";
import { useHydrated } from "@/lib/use-hydrated";

export default function CartPage() {
  const lines = useCart((s) => s.lines);
  const setQty = useCart((s) => s.setQty);
  const remove = useCart((s) => s.remove);
  const hydrated = useHydrated();
  if (!hydrated) return null;

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8 pb-28">
      <header className="mb-6 flex items-baseline justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Корзина</h1>
        <Link href="/menu" className="text-sm text-zinc-500 hover:underline">
          ← Меню
        </Link>
      </header>

      {lines.length === 0 ? (
        <p className="text-zinc-500">
          Пусто.{" "}
          <Link href="/menu" className="font-medium text-foreground underline">
            Выбрать завтрак
          </Link>
        </p>
      ) : (
        <>
          <ul className="space-y-3">
            {lines.map((l) => (
              <li key={l.key} className="flex items-start justify-between gap-4 rounded-2xl border border-zinc-200 p-4">
                <div className="min-w-0">
                  <div className="font-medium">{l.name}</div>
                  {l.modifierSummary && <div className="mt-0.5 text-sm text-zinc-500">{l.modifierSummary}</div>}
                  <div className="mt-2 inline-flex items-center gap-2">
                    <button onClick={() => setQty(l.key, l.quantity - 1)} className="size-8 rounded-full border border-zinc-300 text-lg leading-none">
                      −
                    </button>
                    <span className="w-6 text-center tabular-nums">{l.quantity}</span>
                    <button onClick={() => setQty(l.key, l.quantity + 1)} className="size-8 rounded-full border border-zinc-300 text-lg leading-none">
                      +
                    </button>
                    <button onClick={() => remove(l.key)} className="ml-2 text-sm text-zinc-400 hover:text-zinc-600 hover:underline">
                      удалить
                    </button>
                  </div>
                </div>
                <div className="shrink-0 font-medium tabular-nums">{formatPrice(l.unitPrice * l.quantity)}</div>
              </li>
            ))}
          </ul>

          <div className="mt-6 flex items-center justify-between border-t border-zinc-200 pt-4">
            <span className="text-zinc-500">Итого</span>
            <span className="text-lg font-semibold tabular-nums">{formatPrice(cartTotal(lines))}</span>
          </div>

          <Link
            href="/checkout"
            className="mt-6 flex h-12 w-full items-center justify-center rounded-full bg-foreground px-6 font-medium text-background transition-opacity hover:opacity-90"
          >
            Оформить заказ
          </Link>
        </>
      )}
    </main>
  );
}
