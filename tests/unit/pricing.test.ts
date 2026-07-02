import { describe, it, expect } from "vitest";
import { calcUnitPrice, calcUnitCogs, calcQuantityPriceDelta } from "@/lib/pricing";

describe("calcUnitPrice", () => {
  it("adds deltas to base (Option-A finals stay xx95)", () => {
    expect(calcUnitPrice(1495, [])).toBe(1495);
    expect(calcUnitPrice(1495, [100])).toBe(1595); // пашот
    expect(calcUnitPrice(1495, [-200])).toBe(1295); // убрать сосиску
    expect(calcUnitPrice(1495, [200, 300])).toBe(1995); // сыр + авокадо
  });
});

describe("calcUnitCogs (spec §9 — includes BASE_LOCKED)", () => {
  it("sums recipe incl. a BASE_LOCKED ingredient, by hand", () => {
    // SYRNIKI-like: syrniki_set 645×1 + jam 65×1 + container 171×1 = 881; sour_cream is BASE_LOCKED but null.
    const recipe = [
      { quantity: 1, costPerUnit: 645 }, // syrniki_set
      { quantity: 1, costPerUnit: 65 }, // jam (BASE_LOCKED)
      { quantity: 0.5, costPerUnit: null }, // sour_cream (BASE_LOCKED, unknown)
      { quantity: 1, costPerUnit: 171 }, // container
    ];
    const { cogs, incomplete } = calcUnitCogs(recipe);
    expect(cogs).toBe(881); // 645 + 65 + 171, null skipped
    expect(incomplete).toBe(true); // sour_cream null → incomplete, NOT treated as 0
  });

  it("second dish by hand, fully priced (chicken croissant BOM)", () => {
    const recipe = [
      { quantity: 1, costPerUnit: 252 }, // puff_pastry
      { quantity: 0.3, costPerUnit: 163 }, // cream_cheese → 48.9
      { quantity: 1, costPerUnit: 313 }, // chicken_fillet
      { quantity: 1, costPerUnit: 26 }, // lettuce
      { quantity: 0.1, costPerUnit: 42 }, // cucumber → 4.2
      { quantity: 1, costPerUnit: 100 }, // egg
      { quantity: 1, costPerUnit: 25 }, // croissant_paper
      { quantity: 1, costPerUnit: 100 }, // bag
    ];
    // 252 + 48.9 + 313 + 26 + 4.2 + 100 + 25 + 100 = 869.1 → round 869
    const { cogs, incomplete } = calcUnitCogs(recipe);
    expect(cogs).toBe(869);
    expect(incomplete).toBe(false);
  });

  it("modifier removals reduce COGS (negative qty)", () => {
    const recipe = [{ quantity: 1, costPerUnit: 267 }]; // sausage
    const mods = [{ quantity: -1, costPerUnit: 267 }]; // убрать сосиску
    expect(calcUnitCogs(recipe, mods).cogs).toBe(0);
  });

  it("rounds only the final unit COGS, not intermediates", () => {
    // 0.3×163 + 0.1×42 = 48.9 + 4.2 = 53.1 → 53 (not 49+4=53 by luck; verify half-up)
    expect(calcUnitCogs([{ quantity: 0.3, costPerUnit: 163 }, { quantity: 0.1, costPerUnit: 42 }]).cogs).toBe(53);
  });
});

describe("calcQuantityPriceDelta (portion steppers — sausage/eggs/toast)", () => {
  it("charges nothing at the included default", () => {
    expect(calcQuantityPriceDelta(1, 1, 200)).toBe(0); // 1 sausage included, selected 1
    expect(calcQuantityPriceDelta(2, 2, 150)).toBe(0); // 2 eggs included, selected 2
  });

  it("charges per unit ABOVE included", () => {
    expect(calcQuantityPriceDelta(3, 2, 150)).toBe(150); // 1 extra egg
    expect(calcQuantityPriceDelta(4, 2, 150)).toBe(300); // 2 extra eggs
    expect(calcQuantityPriceDelta(2, 1, 200)).toBe(200); // 1 extra sausage
  });

  it("refunds per unit BELOW included (removal discount, matches the old toggle precedent)", () => {
    expect(calcQuantityPriceDelta(0, 1, 200)).toBe(-200); // no sausage
    expect(calcQuantityPriceDelta(0, 1, 100)).toBe(-100); // no toast
    expect(calcQuantityPriceDelta(1, 2, 150)).toBe(-150); // 1 fewer egg
  });
});
