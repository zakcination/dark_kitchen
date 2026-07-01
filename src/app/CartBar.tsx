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
  if (pathname === "/cart" || pathname === "/checkout" || pathname.startsWith("/order/")) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-zinc-200 bg-white/95 p-3 backdrop-blur">
      <Link
        href="/cart"
        className="mx-auto flex h-12 max-w-2xl items-center justify-between rounded-full bg-foreground px-5 font-medium text-background"
      >
        <span>Корзина · {count}</span>
        <span className="tabular-nums">{formatPrice(cartTotal(lines))} →</span>
      </Link>
    </div>
  );
}
