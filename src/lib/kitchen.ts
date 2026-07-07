// Kitchen read layer (§Step 4). The upcoming morning's queue + future bookings.
import { prisma } from "@/lib/prisma";
import { resolveServiceDay, capState, startOfDay } from "@/lib/service-day";

export async function getKitchenData() {
  const serviceDate = startOfDay(new Date());
  const [settings, serviceDay, orders] = await Promise.all([
    prisma.settings.findUnique({ where: { id: "singleton" } }),
    prisma.serviceDay.findUnique({ where: { date: serviceDate } }),
    // Today + future bookings in one query; the board splits them into tabs.
    prisma.order.findMany({
      where: { serviceDate: { gte: serviceDate } },
      include: { items: true, telegramLink: { select: { username: true, firstName: true } } },
      orderBy: [{ serviceDate: "asc" }, { scheduledFor: "asc" }, { createdAt: "asc" }],
    }),
  ]);

  const today = orders.filter((o) => o.serviceDate.getTime() === serviceDate.getTime());
  const future = orders.filter((o) => o.serviceDate.getTime() > serviceDate.getTime());

  const { isOpen, cap } = resolveServiceDay(serviceDay, settings?.dailyOrderCap ?? 0);
  const ordersToday = today.length; // cap counts ALL of today's orders, any status
  return {
    // Заявки: unconfirmed requests from ANY day — acceptance happens here,
    // including future bookings (the operator confirms as they arrive).
    requests: orders.filter((o) => o.status === "NEW"),
    // Сегодня: today's confirmed work queue (accepted onward, excl. cancelled).
    orders: today.filter((o) => o.status !== "NEW" && o.status !== "CANCELLED"),
    // Брони: future-day orders already accepted — waiting for their morning.
    bookings: future.filter((o) => o.status !== "NEW" && o.status !== "CANCELLED"),
    // Отменены: tucked away — cancelled orders are the exception case, not the
    // default view, so they don't clutter the main queues.
    cancelled: orders.filter((o) => o.status === "CANCELLED"),
    ordersToday,
    cap,
    isClosed: !isOpen,
    load: capState(ordersToday, cap),
    // Server-authoritative "today" boundary — client TZ must not re-derive it.
    todayStart: serviceDate.getTime(),
  };
}

export type KitchenData = Awaited<ReturnType<typeof getKitchenData>>;
