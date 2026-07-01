// Kitchen read layer (§Step 4). Today's queue + load + open/closed status.
import { prisma } from "@/lib/prisma";
import { resolveServiceDay, capState, startOfDay } from "@/lib/service-day";

export async function getKitchenData() {
  const serviceDate = startOfDay(new Date());
  const [settings, serviceDay, orders] = await Promise.all([
    prisma.settings.findUnique({ where: { id: "singleton" } }),
    prisma.serviceDay.findUnique({ where: { date: serviceDate } }),
    prisma.order.findMany({
      where: { serviceDate },
      include: { items: true },
      orderBy: { createdAt: "asc" },
    }),
  ]);
  const { isOpen, cap } = resolveServiceDay(serviceDay, settings?.dailyOrderCap ?? 0);
  const ordersToday = orders.length;
  return {
    orders,
    ordersToday,
    cap,
    isClosed: !isOpen,
    load: capState(ordersToday, cap),
  };
}

export type KitchenData = Awaited<ReturnType<typeof getKitchenData>>;
