"use client";

// Cart = client-only until checkout (Zustand + localStorage). No server cart.
// A line is keyed by sku + chosen modifiers so identical customizations stack.
import { create } from "zustand";
import { persist } from "zustand/middleware";

export type CartLine = {
  key: string;
  sku: string;
  name: string;
  unitPrice: number;
  quantity: number;
  modifierIds: string[];
  modifierSummary: string;
};

type CartState = {
  lines: CartLine[];
  add: (line: Omit<CartLine, "key" | "quantity"> & { quantity?: number }) => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  clear: () => void;
};

function lineKey(sku: string, modifierIds: string[]): string {
  return `${sku}::${[...modifierIds].sort().join(",")}`;
}

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      lines: [],
      add: (l) =>
        set((s) => {
          const key = lineKey(l.sku, l.modifierIds);
          const existing = s.lines.find((x) => x.key === key);
          if (existing) {
            return { lines: s.lines.map((x) => (x.key === key ? { ...x, quantity: x.quantity + (l.quantity ?? 1) } : x)) };
          }
          return { lines: [...s.lines, { ...l, key, quantity: l.quantity ?? 1 }] };
        }),
      setQty: (key, qty) =>
        set((s) => ({
          lines: qty <= 0 ? s.lines.filter((x) => x.key !== key) : s.lines.map((x) => (x.key === key ? { ...x, quantity: qty } : x)),
        })),
      remove: (key) => set((s) => ({ lines: s.lines.filter((x) => x.key !== key) })),
      clear: () => set({ lines: [] }),
    }),
    { name: "iqo-cart" },
  ),
);

export const cartTotal = (lines: CartLine[]): number => lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
export const cartCount = (lines: CartLine[]): number => lines.reduce((s, l) => s + l.quantity, 0);
