// Menu read layer (customer surface, spec §5).
// - only published items (isActive) — publish gate hides null-cost dishes (§5.3)
// - exclusive-of-the-week auto-hides via a query filter (§5.2): availableUntil > now
// - categories ordered by sortOrder (Эксклюзив = 0, always first)
import { prisma } from "@/lib/prisma";

export async function getPublishedMenu() {
  const now = new Date();
  const categories = await prisma.category.findMany({
    orderBy: { sortOrder: "asc" },
    include: {
      items: {
        where: {
          isActive: true,
          OR: [{ exclusive: null }, { exclusive: { availableUntil: { gt: now } } }],
        },
        orderBy: { sortOrder: "asc" },
      },
    },
  });
  // Drop empty categories so tabs only show what's available.
  return categories.filter((c) => c.items.length > 0);
}

export async function getMenuItem(sku: string) {
  const now = new Date();
  const item = await prisma.menuItem.findFirst({
    where: {
      sku,
      isActive: true,
      OR: [{ exclusive: null }, { exclusive: { availableUntil: { gt: now } } }],
    },
    include: {
      category: true,
      modifierGroups: {
        orderBy: { sortOrder: "asc" },
        include: { modifiers: { orderBy: { sortOrder: "asc" } } },
      },
      recipe: { include: { ingredient: true } },
    },
  });
  return item;
}

export type MenuItemDetail = NonNullable<Awaited<ReturnType<typeof getMenuItem>>>;
