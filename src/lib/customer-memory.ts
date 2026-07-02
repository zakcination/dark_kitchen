"use client";

// Customer memory (localStorage): remembers who the customer is between orders so
// checkout is one-tap for repeat buyers. Client-only; guarded for SSR.
export type CustomerMemory = {
  name?: string;
  phone?: string;
  neighborUnit?: string;
  colleagueLoc?: string;
};

const KEY = "iqo-customer";

export function loadCustomerMemory(): CustomerMemory {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(window.localStorage.getItem(KEY) ?? "{}") as CustomerMemory;
  } catch {
    return {};
  }
}

export function saveCustomerMemory(patch: CustomerMemory): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ ...loadCustomerMemory(), ...patch }));
  } catch {
    // storage full/blocked — memory is best-effort
  }
}

// Last successful order snapshot — powers one-tap "repeat order" from the menu.
export type LastOrder = {
  lines: {
    sku: string;
    name: string;
    unitPrice: number;
    quantity: number;
    modifierIds: string[];
    modifierSummary: string;
  }[];
  total: number;
};

const LAST_ORDER_KEY = "iqo-last-order";

export function saveLastOrder(order: LastOrder): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LAST_ORDER_KEY, JSON.stringify(order));
  } catch {
    // storage full/blocked — memory is best-effort
  }
}

export function loadLastOrder(): LastOrder | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LAST_ORDER_KEY);
    return raw ? (JSON.parse(raw) as LastOrder) : null;
  } catch {
    return null;
  }
}
