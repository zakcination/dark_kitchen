// Admin behavior-analytics read layer: session funnel + "why didn't they order"
// drop-off analysis, built entirely from AnalyticsEvent (anonymous, best-effort —
// see src/app/api/analytics/event/route.ts). A 7-day rolling window.
import { prisma } from "@/lib/prisma";

const WINDOW_DAYS = 7;

const BLOCKED_REASON_LABEL: Record<string, string> = {
  CLOSED: "День закрыт",
  CAP_REACHED: "Лимит заказов исчерпан",
  BAD_SLOT: "Слот доставки недоступен",
  BAD_MODIFIER: "Некорректная опция",
  MISSING_REQUIRED: "Не выбрана обязательная опция",
  BAD_QUANTITY: "Некорректное количество",
  TOO_MANY_MODIFIERS: "Слишком много опций",
  ITEM_UNAVAILABLE: "Позиция недоступна",
  NETWORK: "Проблема сети у клиента",
  UNKNOWN: "Неизвестная причина",
};

export async function getBehaviorAnalytics() {
  const since = new Date();
  since.setDate(since.getDate() - WINDOW_DAYS);
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const [sessionsToday, sessions7d, events7d, itemNames] = await Promise.all([
    prisma.visitSession.count({ where: { lastSeenAt: { gte: todayStart } } }),
    prisma.visitSession.count({ where: { lastSeenAt: { gte: since } } }),
    prisma.analyticsEvent.findMany({
      where: { createdAt: { gte: since } },
      select: { type: true, sessionId: true, sku: true, path: true, meta: true },
    }),
    prisma.menuItem.findMany({ select: { sku: true, name: true } }),
  ]);

  const nameBySku = new Map(itemNames.map((m) => [m.sku, m.name]));
  const distinctSessions = (pred: (e: (typeof events7d)[number]) => boolean) =>
    new Set(events7d.filter(pred).map((e) => e.sessionId)).size;

  // ── Funnel: menu → item → add-to-cart → checkout → order (distinct sessions) ──
  const funnel = [
    { step: "Открыли меню", count: distinctSessions((e) => e.type === "PAGE_VIEW" && e.path === "/menu") },
    { step: "Смотрели позицию", count: distinctSessions((e) => e.type === "ITEM_VIEW") },
    { step: "Добавили в корзину", count: distinctSessions((e) => e.type === "ADD_TO_CART") },
    { step: "Открыли оформление", count: distinctSessions((e) => e.type === "CHECKOUT_VIEW") },
    { step: "Оформили заказ", count: distinctSessions((e) => e.type === "ORDER_PLACED") },
  ];
  const conversionPct = funnel[0].count > 0 ? funnel[4].count / funnel[0].count : 0;

  // ── Silent abandonment: reached checkout, no order AND no explicit block ──
  const checkoutSessionIds = new Set(events7d.filter((e) => e.type === "CHECKOUT_VIEW").map((e) => e.sessionId));
  const orderedSessionIds = new Set(events7d.filter((e) => e.type === "ORDER_PLACED").map((e) => e.sessionId));
  const blockedSessionIds = new Set(events7d.filter((e) => e.type === "ORDER_BLOCKED").map((e) => e.sessionId));
  const silentAbandons = [...checkoutSessionIds].filter(
    (id) => !orderedSessionIds.has(id) && !blockedSessionIds.has(id),
  ).length;

  // ── Explicit block reasons — the direct "why didn't they order" answer ──
  const reasonCounts = new Map<string, number>();
  for (const e of events7d) {
    if (e.type !== "ORDER_BLOCKED") continue;
    const reason = (e.meta as { reason?: string } | null)?.reason ?? "UNKNOWN";
    reasonCounts.set(reason, (reasonCounts.get(reason) ?? 0) + 1);
  }
  const blockedReasons = [...reasonCounts.entries()]
    .map(([reason, count]) => ({ reason, label: BLOCKED_REASON_LABEL[reason] ?? reason, count }))
    .sort((a, b) => b.count - a.count);

  // ── Unmet demand: sold-out items customers tried to order anyway ──
  const soldOutCounts = new Map<string, number>();
  for (const e of events7d) {
    if (e.type !== "SOLD_OUT_NOTIFY" || !e.sku) continue;
    soldOutCounts.set(e.sku, (soldOutCounts.get(e.sku) ?? 0) + 1);
  }
  const soldOutDemand = [...soldOutCounts.entries()]
    .map(([sku, count]) => ({ sku, name: nameBySku.get(sku) ?? sku, count }))
    .sort((a, b) => b.count - a.count);

  // ── Per-item interest vs conversion: viewed a lot but rarely added ──
  const viewsBySku = new Map<string, number>();
  const addsBySku = new Map<string, number>();
  for (const e of events7d) {
    if (e.type === "ITEM_VIEW" && e.sku) viewsBySku.set(e.sku, (viewsBySku.get(e.sku) ?? 0) + 1);
    if (e.type === "ADD_TO_CART" && e.sku) addsBySku.set(e.sku, (addsBySku.get(e.sku) ?? 0) + 1);
  }
  const itemInterest = [...viewsBySku.entries()]
    .map(([sku, views]) => ({ sku, name: nameBySku.get(sku) ?? sku, views, adds: addsBySku.get(sku) ?? 0 }))
    .sort((a, b) => b.views - a.views)
    .slice(0, 6);

  return {
    sessionsToday,
    sessions7d,
    funnel,
    conversionPct,
    silentAbandons,
    blockedReasons,
    soldOutDemand,
    itemInterest,
  };
}

export type BehaviorAnalytics = Awaited<ReturnType<typeof getBehaviorAnalytics>>;
