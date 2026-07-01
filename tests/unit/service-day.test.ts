import { describe, it, expect } from "vitest";
import { resolveServiceDay, capState, startOfDay } from "@/lib/service-day";

describe("resolveServiceDay (spec §14.1 — 3 explicit cases)", () => {
  it("no row ⇒ open with default cap", () => {
    expect(resolveServiceDay(null, 10)).toEqual({ isOpen: true, cap: 10 });
  });
  it("isClosed=false ⇒ open", () => {
    expect(resolveServiceDay({ isClosed: false, capOverride: null }, 10)).toEqual({ isOpen: true, cap: 10 });
  });
  it("isClosed=true ⇒ closed", () => {
    expect(resolveServiceDay({ isClosed: true, capOverride: null }, 10).isOpen).toBe(false);
  });
  it("capOverride wins over default", () => {
    expect(resolveServiceDay({ isClosed: false, capOverride: 5 }, 10)).toEqual({ isOpen: true, cap: 5 });
  });
});

describe("capState (soft cap banners, §12)", () => {
  it("ok when comfortably under", () => {
    expect(capState(2, 10)).toBe("ok");
  });
  it("approaching within 3", () => {
    expect(capState(8, 10)).toBe("approaching");
    expect(capState(7, 10)).toBe("approaching");
  });
  it("full at or over cap", () => {
    expect(capState(10, 10)).toBe("full");
    expect(capState(11, 10)).toBe("full"); // off-by-one over is possible (soft)
  });
});

describe("startOfDay", () => {
  it("zeroes the time so ServiceDay is one row per calendar day", () => {
    const d = startOfDay(new Date("2026-07-01T14:37:09.123Z"));
    expect(d.getHours()).toBe(0);
    expect(d.getMinutes()).toBe(0);
    expect(d.getSeconds()).toBe(0);
    expect(d.getMilliseconds()).toBe(0);
  });
});
