import { describe, it, expect } from "vitest";
import {
  NEIGHBOR_SLOTS,
  COLLEAGUE_SLOT,
  slotsFor,
  slotInstant,
  isSlotBookable,
  bookableDates,
  validateChoice,
  kzToday,
  formatSlot,
} from "@/lib/delivery-windows";

// Fixed reference instants (KZ = UTC+05:00).
const kz = (dateISO: string, time: string) => new Date(`${dateISO}T${time}:00+05:00`);

describe("delivery windows (§6.3)", () => {
  it("Асыл Тас gets the 07:20–08:20 window in 15-min steps", () => {
    expect(slotsFor("NEIGHBOR")).toEqual(["07:20", "07:35", "07:50", "08:05", "08:20"]);
    expect(NEIGHBOR_SLOTS).toHaveLength(5);
  });

  it("colleagues get exactly one fixed 09:15 hand-off", () => {
    expect(slotsFor("COLLEAGUE")).toEqual([COLLEAGUE_SLOT]);
  });

  it("slot instants are anchored to KZ time regardless of server TZ", () => {
    // 07:20 KZ == 02:20 UTC
    expect(slotInstant("2026-07-03", "07:20").toISOString()).toBe("2026-07-03T02:20:00.000Z");
  });

  it("enforces the 30-min lead: at 06:55 KZ, 07:20 is closed but 07:35 is open", () => {
    const now = kz("2026-07-03", "06:55");
    expect(isSlotBookable("2026-07-03", "07:20", now)).toBe(false); // 25 min — too late
    expect(isSlotBookable("2026-07-03", "07:35", now)).toBe(true); // 40 min — fine
  });

  it("drops today from the calendar once every slot has passed", () => {
    const evening = kz("2026-07-03", "20:00");
    const dates = bookableDates("NEIGHBOR", evening);
    expect(dates[0].dateISO).toBe("2026-07-04"); // tomorrow first
    expect(dates[0].slots).toEqual([...NEIGHBOR_SLOTS]); // full window tomorrow
  });

  it("keeps today with only the still-open slots", () => {
    const morning = kz("2026-07-03", "07:10");
    const dates = bookableDates("NEIGHBOR", morning);
    expect(dates[0].dateISO).toBe("2026-07-03");
    expect(dates[0].slots).toEqual(["07:50", "08:05", "08:20"]); // 07:20/07:35 within lead
  });

  it("validateChoice rejects wrong slot for the type, out-of-horizon dates, and late picks", () => {
    const now = kz("2026-07-03", "06:00");
    expect(validateChoice("COLLEAGUE", "2026-07-03", "07:20", now).ok).toBe(false); // neighbor slot
    expect(validateChoice("NEIGHBOR", "2026-07-03", "09:15", now).ok).toBe(false); // colleague slot
    expect(validateChoice("NEIGHBOR", "2026-08-01", "07:20", now).ok).toBe(false); // beyond horizon
    expect(validateChoice("NEIGHBOR", "2026-07-02", "07:20", now).ok).toBe(false); // past date
    expect(validateChoice("NEIGHBOR", "2026-07-03", "07:20", now).ok).toBe(true); // valid
    expect(validateChoice("COLLEAGUE", "2026-07-03", "09:15", now).ok).toBe(true); // valid
  });

  it("kzToday flips to the next date at midnight KZ, not midnight UTC", () => {
    expect(kzToday(new Date("2026-07-03T18:30:00Z"))).toBe("2026-07-03"); // 23:30 KZ
    expect(kzToday(new Date("2026-07-03T19:30:00Z"))).toBe("2026-07-04"); // 00:30 KZ next day
  });

  it("formatSlot renders the stored instant back in KZ time", () => {
    expect(formatSlot(new Date("2026-07-03T02:20:00.000Z"))).toBe("07:20");
  });
});
