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
