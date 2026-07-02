"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useCart, cartTotal } from "@/lib/cart";
import { formatPrice } from "@/lib/format";
import { useHydrated } from "@/lib/use-hydrated";
import { cutImageForSku } from "@/lib/product-images";
import { track } from "@/lib/analytics";

export default function CartPage() {
  const lines = useCart((s) => s.lines);
  const setQty = useCart((s) => s.setQty);
  const remove = useCart((s) => s.remove);
  const hydrated = useHydrated();

  // Hooks run unconditionally (rules-of-hooks) — the early return below only
  // gates rendering, not this effect's registration.
  useEffect(() => {
    if (hydrated) track("PAGE_VIEW", { path: "/cart" });
  }, [hydrated]);

  if (!hydrated) return null;

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-6 pb-32">
      <header className="mb-5 flex items-baseline justify-between">
        <h1 className="text-2xl font-extrabold tracking-tight">Корзина</h1>
        <Link href="/menu" className="text-sm font-semibold text-muted">
          ← меню
        </Link>
      </header>

      {lines.length === 0 ? (
        <div className="rounded-3xl bg-white p-8 text-center shadow-soft">
          <p className="text-4xl">🥞</p>
          <p className="mt-3 font-bold">Пока пусто</p>
          <Link
            href="/menu"
            className="btn-primary mt-5 inline-flex h-12 items-center justify-center rounded-full px-6 font-bold text-white"
          >
            Выбрать завтрак
          </Link>
        </div>
      ) : (
        <>
          <ul className="space-y-3">
            {lines.map((l) => {
              const cut = cutImageForSku(l.sku);
              return (
                <li key={l.key} className="flex items-center gap-3 rounded-3xl bg-white p-4 shadow-soft">
                  <span className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-canvas p-1.5">
                    {cut ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={cut} alt="" className="h-full w-full object-contain" />
                    ) : (
                      <span aria-hidden className="text-2xl">🍽️</span>
                    )}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="line-clamp-2 font-bold leading-tight">{l.name}</div>
                    {l.modifierSummary && (
                      <div className="mt-0.5 truncate text-xs font-semibold text-muted">{l.modifierSummary}</div>
                    )}
                    <div className="mt-1.5 flex items-center gap-2">
                      <span className="text-sm font-bold tabular-nums text-foreground/80">
                        {formatPrice(l.unitPrice * l.quantity)}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          aria-label="Меньше"
                          onClick={() => setQty(l.key, l.quantity - 1)}
                          className="flex size-8 items-center justify-center rounded-full bg-canvas font-bold transition-colors hover:bg-hairline"
                        >
                          −
                        </button>
                        <span className="w-5 text-center text-sm font-bold tabular-nums">{l.quantity}</span>
                        <button
                          type="button"
                          aria-label="Больше"
                          onClick={() => setQty(l.key, l.quantity + 1)}
                          className="flex size-8 items-center justify-center rounded-full bg-canvas font-bold transition-colors hover:bg-hairline"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    aria-label="Удалить позицию"
                    onClick={() => {
                      track("REMOVE_FROM_CART", { sku: l.sku });
                      remove(l.key);
                    }}
                    className="flex size-8 shrink-0 items-center justify-center self-start rounded-full bg-coral-soft text-xs text-coral transition-colors hover:bg-coral hover:text-white"
                  >
                    ✕
                  </button>
                </li>
              );
            })}
          </ul>

          {/* Fixed bottom bar: total chip + blue CTA (same pattern as the detail page). */}
          <div className="fixed inset-x-0 bottom-0 z-30 bg-gradient-to-t from-canvas via-canvas/95 to-transparent px-4 pb-4 pt-6">
            <div className="mx-auto flex max-w-2xl items-center gap-1.5 rounded-full bg-zinc-200/70 p-1.5 backdrop-blur">
              <span className="flex h-[46px] shrink-0 items-center rounded-full bg-white px-5 text-sm font-bold tabular-nums">
                {formatPrice(cartTotal(lines))}
              </span>
              <Link
                href="/checkout"
                className="btn-primary flex h-[46px] flex-1 items-center justify-center rounded-full font-bold text-white"
              >
                Оформить заказ
              </Link>
            </div>
          </div>
        </>
      )}
    </main>
  );
}
