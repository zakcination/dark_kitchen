// Service-day resolution + cap state (spec §6.1, §14.1). Pure — unit-tested (spec §9).
// ServiceDay is the source of truth for open/closed + cap, keyed by DATE (§14.1):
//   no row      ⇒ open (default cap)
//   isClosed=t  ⇒ closed
//   next day    ⇒ open again with zero manual action (falls out of "no row = open")

export type ServiceDayRow = { isClosed: boolean; capOverride: number | null } | null;

// Normalize any timestamp to date-only (local midnight) so ServiceDay uniqueness
// holds "one row per calendar day" (advisor flag: full timestamps would break it).
export function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function resolveServiceDay(row: ServiceDayRow, defaultCap: number): { isOpen: boolean; cap: number } {
  if (!row) return { isOpen: true, cap: defaultCap };
  return { isOpen: !row.isClosed, cap: row.capOverride ?? defaultCap };
}

// Soft cap (ARCH D1): advisory. 'full' when count >= cap; an off-by-one under
// concurrency is acceptable (no transaction). Drives the §12 banners.
export function capState(ordersToday: number, cap: number): "ok" | "approaching" | "full" {
  if (ordersToday >= cap) return "full";
  if (cap - ordersToday <= 3) return "approaching";
  return "ok";
}
