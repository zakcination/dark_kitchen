"use client";

import { useSyncExternalStore } from "react";

// Hydration-safe "are we on the client yet" flag, without setState-in-effect.
// Returns false during SSR / first paint, true after hydration — so components
// that read persisted (localStorage) state don't cause a hydration mismatch.
const emptySubscribe = () => () => {};

export function useHydrated(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
}
