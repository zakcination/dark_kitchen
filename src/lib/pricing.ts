// Pure pricing/COGS domain logic (spec §4). No DB — unit-tested (spec §9).

export function calcUnitPrice(basePrice: number, selectedDeltas: number[]): number {
  return selectedDeltas.reduce((sum, d) => sum + d, basePrice);
}

// QUANTITY modifiers (steppers, e.g. "Яйца ×2", "Хлеб (тост) ×1"): basePrice
// already bakes in `includedQty` units for free. Price only counts units ABOVE
// that — going below includedQty is a discount (negative), matching the
// pre-existing "убрать сосиску" toggle precedent (removal = refund).
export function calcQuantityPriceDelta(selectedQty: number, includedQty: number, priceDelta: number): number {
  return (selectedQty - includedQty) * priceDelta;
}

export type CostContribution = { quantity: number; costPerUnit: number | null };

// COGS = Σ quantity × costPerUnit over recipe (INCLUDING BASE_LOCKED + packaging)
// plus selected modifier ingredient deltas (negative qty for removals).
// Rounding rule (§4.2): full precision intermediate, round only the final unit COGS.
// If any contributing cost is null, COGS is INCOMPLETE — surfaced, never treated as 0.
export function calcUnitCogs(
  recipe: CostContribution[],
  modifiers: CostContribution[] = [],
): { cogs: number; incomplete: boolean } {
  let total = 0;
  let incomplete = false;
  for (const c of [...recipe, ...modifiers]) {
    if (c.costPerUnit === null) {
      incomplete = true;
      continue;
    }
    total += c.quantity * c.costPerUnit;
  }
  return { cogs: Math.round(total), incomplete };
}
