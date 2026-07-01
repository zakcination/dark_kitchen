// Admin dashboard read layer — today's key metrics + a 7-day trend + top items.
// Revenue/COGS use the immutable OrderItem snapshots (§14.4); CANCELLED orders are
// excluded from money metrics but still counted in the status breakdown.
import { prisma } from "@/lib/prisma";
import { startOfDay } from "@/lib/service-day";

const STATUSES = ["NEW", "ACCEPTED", "COOKING", "READY", "DELIVERED", "CANCELLED"] as const;
type Status = (typeof STATUSES)[number];

export async function getDashboard() {
  const today = startOfDay(new Date());
  const weekStart = new Date(today);
  weekStart.setDate(weekStart.getDate() - 6);

  const [settings, serviceDay, weekOrders] = await Promise.all([
    prisma.settings.findUnique({ where: { id: "singleton" } }),
    prisma.serviceDay.findUnique({ where: { date: today } }),
    prisma.order.findMany({
      where: { serviceDate: { gte: weekStart } },
      include: { items: true },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  const cap = serviceDay?.capOverride ?? settings?.dailyOrderCap ?? 0;
  const dayKey = (d: Date) => startOfDay(d).getTime();

  const todayOrders = weekOrders.filter((o) => dayKey(o.serviceDate) === today.getTime());
  const active = todayOrders.filter((o) => o.status !== "CANCELLED");

  const revenue = active.reduce((s, o) => s + o.total, 0);
  const cogs = active.reduce((s, o) => s + o.items.reduce((a, it) => a + it.lineCogs, 0), 0);
  const margin = revenue - cogs;

  const statusCounts = Object.fromEntries(
    STATUSES.map((s) => [s, todayOrders.filter((o) => o.status === s).length]),
  ) as Record<Status, number>;
  const openCount = statusCounts.NEW + statusCounts.ACCEPTED + statusCounts.COOKING + statusCounts.READY;

  // 7-day trend, oldest → newest. Profit = revenue − snapshotted COGS (§14.4).
  const trend: { label: string; revenue: number; profit: number; orders: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const dayOrders = weekOrders.filter((o) => dayKey(o.serviceDate) === d.getTime() && o.status !== "CANCELLED");
    const dayRevenue = dayOrders.reduce((s, o) => s + o.total, 0);
    const dayCogs = dayOrders.reduce((s, o) => s + o.items.reduce((a, it) => a + it.lineCogs, 0), 0);
    trend.push({
      label: d.toLocaleDateString("ru-RU", { weekday: "short" }),
      revenue: dayRevenue,
      profit: dayRevenue - dayCogs,
      orders: dayOrders.length,
    });
  }

  // Top items this week by quantity.
  const itemMap = new Map<string, { qty: number; revenue: number }>();
  for (const o of weekOrders) {
    if (o.status === "CANCELLED") continue;
    for (const it of o.items) {
      const cur = itemMap.get(it.nameSnapshot) ?? { qty: 0, revenue: 0 };
      cur.qty += it.quantity;
      cur.revenue += it.unitPrice * it.quantity;
      itemMap.set(it.nameSnapshot, cur);
    }
  }
  const topItems = [...itemMap.entries()]
    .map(([name, v]) => ({ name, ...v }))
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 5);

  return {
    today: {
      orders: todayOrders.length,
      revenue,
      cogs,
      margin,
      marginPct: revenue > 0 ? margin / revenue : 0,
      aov: active.length > 0 ? Math.round(revenue / active.length) : 0,
      cap,
      capPct: cap > 0 ? todayOrders.length / cap : 0,
      openCount,
    },
    closed: serviceDay?.isClosed ?? false,
    statusCounts,
    trend,
    topItems,
    weekRevenue: trend.reduce((s, d) => s + d.revenue, 0),
    weekProfit: trend.reduce((s, d) => s + d.profit, 0),
  };
}

export type Dashboard = Awaited<ReturnType<typeof getDashboard>>;
