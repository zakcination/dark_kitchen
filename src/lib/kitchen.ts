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
      include: { items: true },
      orderBy: [{ serviceDate: "asc" }, { scheduledFor: "asc" }, { createdAt: "asc" }],
    }),
  ]);

  const today = orders.filter((o) => o.serviceDate.getTime() === serviceDate.getTime());
  const bookings = orders.filter((o) => o.serviceDate.getTime() > serviceDate.getTime());

  const { isOpen, cap } = resolveServiceDay(serviceDay, settings?.dailyOrderCap ?? 0);
  const ordersToday = today.length;
  return {
    orders: today, // the upcoming morning — sorted by delivery slot
    bookings, // future dates, ascending
    ordersToday,
    cap,
    isClosed: !isOpen,
    load: capState(ordersToday, cap),
  };
}

export type KitchenData = Awaited<ReturnType<typeof getKitchenData>>;
