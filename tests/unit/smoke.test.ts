import { describe, it, expect } from "vitest";

// Smoke test so the CI `test` gate is green from Step 1.
// Real domain tests (calcUnitCogs incl. BASE_LOCKED, ServiceDay resolution,
// snapshot immutability — spec §9) land with their logic in later steps.
describe("smoke", () => {
  it("test runner works", () => {
    expect(1 + 1).toBe(2);
  });
});
