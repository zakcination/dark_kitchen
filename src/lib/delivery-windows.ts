// Delivery scheduling (§6.3): pure, unit-tested logic — no DB, no React.
//
// Асыл Тас (NEIGHBOR): morning window 07:20–08:20 in 15-min steps.
// Офис (COLLEAGUE): one fixed hand-off at 09:15, when Айгерим leaves for work.
// All times are Kazakhstan local (UTC+05:00) regardless of server timezone.

export type DeliveryType = "NEIGHBOR" | "COLLEAGUE";

export const NEIGHBOR_SLOTS = ["07:20", "07:35", "07:50", "08:05", "08:20"] as const;
export const COLLEAGUE_SLOT = "09:15";
export const KZ_OFFSET = "+05:00";
export const LEAD_MINUTES = 30; // a slot closes this many minutes before hand-off
export const BOOKING_HORIZON_DAYS = 7; // today + 7 days ahead

export function slotsFor(type: DeliveryType): string[] {
  return type === "NEIGHBOR" ? [...NEIGHBOR_SLOTS] : [COLLEAGUE_SLOT];
}

// Absolute instant of a slot on a date, anchored to KZ time.
export function slotInstant(dateISO: string, slot: string): Date {
  return new Date(`${dateISO}T${slot}:00${KZ_OFFSET}`);
}

export function isSlotBookable(dateISO: string, slot: string, now: Date): boolean {
  return slotInstant(dateISO, slot).getTime() - now.getTime() >= LEAD_MINUTES * 60_000;
}

// Today's date in KZ, as YYYY-MM-DD (en-CA locale formats exactly that way).
export function kzToday(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Almaty" }).format(now);
}

function addDaysISO(dateISO: string, days: number): string {
  const d = new Date(`${dateISO}T12:00:00Z`); // noon avoids DST/offset edge cases
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// The bookable calendar: next BOOKING_HORIZON_DAYS+1 KZ days, keeping only days
// that still have at least one bookable slot for the delivery type.
export function bookableDates(
  type: DeliveryType,
  now: Date,
): { dateISO: string; slots: string[] }[] {
  const start = kzToday(now);
  const out: { dateISO: string; slots: string[] }[] = [];
  for (let i = 0; i <= BOOKING_HORIZON_DAYS; i++) {
    const dateISO = addDaysISO(start, i);
    const slots = slotsFor(type).filter((s) => isSlotBookable(dateISO, s, now));
    if (slots.length > 0) out.push({ dateISO, slots });
  }
  return out;
}

// Server-side validation for an incoming order: the chosen (date, slot) must be a
// real slot for the type, within the horizon, and still bookable at `now`.
export function validateChoice(
  type: DeliveryType,
  dateISO: string,
  slot: string,
  now: Date,
): { ok: true } | { ok: false; reason: string } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) return { ok: false, reason: "Некорректная дата" };
  if (!slotsFor(type).includes(slot)) return { ok: false, reason: "Некорректное время доставки" };
  const today = kzToday(now);
  const horizonEnd = addDaysISO(today, BOOKING_HORIZON_DAYS);
  if (dateISO < today || dateISO > horizonEnd) return { ok: false, reason: "Дата вне доступного периода" };
  if (!isSlotBookable(dateISO, slot, now)) return { ok: false, reason: "Это время уже недоступно — выберите другое" };
  return { ok: true };
}

// serviceDate for a chosen day, matching the app's existing convention
// (server-local midnight — the same thing startOfDay(new Date()) produces).
export function serviceDateFor(dateISO: string): Date {
  return new Date(`${dateISO}T00:00:00`);
}

// "чт, 4 июля" — for date chips and kitchen group headers.
export function formatDayLabel(dateISO: string, now: Date): string {
  const today = kzToday(now);
  if (dateISO === today) return "Сегодня";
  if (dateISO === addDaysISO(today, 1)) return "Завтра";
  return new Intl.DateTimeFormat("ru-RU", {
    timeZone: "Asia/Almaty",
    weekday: "short",
    day: "numeric",
    month: "long",
  }).format(new Date(`${dateISO}T12:00:00${KZ_OFFSET}`));
}

// "07:35" from a stored scheduledFor instant, rendered in KZ time.
export function formatSlot(scheduledFor: Date): string {
  return new Intl.DateTimeFormat("ru-RU", {
    timeZone: "Asia/Almaty",
    hour: "2-digit",
    minute: "2-digit",
  }).format(scheduledFor);
}
