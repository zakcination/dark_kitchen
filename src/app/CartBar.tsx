"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCart, cartTotal, cartCount } from "@/lib/cart";
import { formatPrice } from "@/lib/format";
import { useHydrated } from "@/lib/use-hydrated";

// Known cut-out thumbnails by SKU (the seeded photography set). Fallback: no thumbnail.
const CUT_BY_SKU: Record<string, string> = {
  NOMER_1: "nomer_1.webp",
  NOMER_3_CHICKEN: "nomer_3_chicken.webp",
  NOMER_3_SALMON: "nomer_3_salmon.webp",
  SYRNIKI: "syrniki.webp",
};

// Floating cart pill (Drinkit-style) that persists across navigation (§3):
// prep-time estimate + bold total + a circular thumbnail of the first line,
// sitting on a warm glow. Hidden where the page already owns the primary
// action (cart/checkout/confirmation/product detail).
export function CartBar() {
  const lines = useCart((s) => s.lines);
  const pathname = usePathname();
  const hydrated = useHydrated();

  if (!hydrated) return null; // avoid hydration mismatch from localStorage
  const count = cartCount(lines);
  if (count === 0) return null;
  // Hidden where the page owns the primary action: cart, checkout, order status,
  // and the product detail page (its own fixed add-bar takes the bottom).
  if (pathname === "/cart" || pathname === "/checkout" || pathname.startsWith("/order/")) return null;
  if (pathname.startsWith("/menu/")) return null;
  // Operator surfaces have their own bottom bars (delete bar, close-day) — and the
  // operator's personal cart is irrelevant there.
  if (pathname.startsWith("/kitchen") || pathname.startsWith("/admin")) return null;

  const prepMin = lines.length * 2; // rough estimate: ~2 min per distinct line
  const thumb = lines[0] ? CUT_BY_SKU[lines[0].sku] : undefined;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-40 flex justify-center px-6">
      <div className="relative w-full max-w-sm">
        {/* warm glow under the pill */}
        <span aria-hidden className="absolute inset-x-6 -bottom-2 top-3 rounded-full bg-amber/35 blur-2xl" />
        <Link
          href="/cart"
          aria-label={`Корзина: ${count} шт, ${formatPrice(cartTotal(lines))}`}
          className="pointer-events-auto relative flex items-center gap-3 rounded-full bg-white py-2.5 pl-6 pr-3 shadow-soft transition-transform hover:-translate-y-0.5 active:scale-[0.98]"
        >
          <span className="flex min-w-0 flex-1 flex-col items-center">
            <span className="text-xs font-semibold text-muted">🕒 ~{prepMin} мин</span>
            <span className="text-2xl font-extrabold leading-tight tabular-nums">
              {formatPrice(cartTotal(lines))}
            </span>
          </span>
          {thumb && (
            <span className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-canvas p-1.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/menu/cut/${thumb}`} alt="" className="h-full w-full object-contain" />
            </span>
          )}
        </Link>
      </div>
    </div>
  );
}
