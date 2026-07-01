"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCart, cartTotal, cartCount } from "@/lib/cart";
import { formatPrice } from "@/lib/format";
import { useHydrated } from "@/lib/use-hydrated";

// Sticky cart bar that persists across navigation (§3). Hidden where the page
// already owns the primary action (cart/checkout/confirmation).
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

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 bg-gradient-to-t from-canvas via-canvas/95 to-transparent px-4 pb-4 pt-6">
      <Link
        href="/cart"
        className="mx-auto flex h-14 max-w-2xl items-center justify-between rounded-full bg-accent px-6 font-bold text-white shadow-sm"
      >
        <span>Корзина · {count}</span>
        <span className="tabular-nums">{formatPrice(cartTotal(lines))} →</span>
      </Link>
    </div>
  );
}
