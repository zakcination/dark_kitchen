// Admin economics read layer (menu_cost_sheet). Surfaces null-cost ingredients so
// the operator is pushed to fill them (§4 gate — cost is never invented), and
// recomputes per-item unit economics from the CURRENT ingredient costs. Nothing
// here touches historical OrderItem COGS — those are snapshotted & immutable (§14.4).
import { prisma } from "@/lib/prisma";
import { calcUnitCogs, type CostContribution } from "@/lib/pricing";

export async function getEconomics() {
  const [ingredients, items] = await Promise.all([
    prisma.ingredient.findMany({
      orderBy: { displayName: "asc" },
      include: {
        recipeItems: { include: { menuItem: { select: { name: true } } } },
        modifiers: { include: { group: { include: { menuItem: { select: { name: true } } } } } },
      },
    }),
    // ALL items, not just published — a dish blocked from publishing by a missing
    // cost is exactly what the admin needs to see and fix here.
    prisma.menuItem.findMany({
      orderBy: [{ isActive: "desc" }, { sortOrder: "asc" }],
      include: { recipe: { include: { ingredient: true } } },
    }),
  ]);

  // Every ingredient, cost-unknown ones first so they're impossible to miss.
  const allIngredients = ingredients
    .map((i) => {
      const usedIn = new Set<string>();
      for (const r of i.recipeItems) usedIn.add(r.menuItem.name);
      for (const m of i.modifiers) usedIn.add(m.group.menuItem.name);
      return {
        id: i.id,
        displayName: i.displayName,
        name: i.name,
        unit: i.unit,
        category: i.category,
        costPerUnit: i.costPerUnit,
        usedIn: [...usedIn].sort(),
      };
    })
    .sort((a, b) => {
      const an = a.costPerUnit === null ? 0 : 1;
      const bn = b.costPerUnit === null ? 0 : 1;
      return an - bn || a.displayName.localeCompare(b.displayName, "ru");
    });

  const nullCostIngredients = allIngredients.filter((i) => i.costPerUnit === null);

  // Per-item base unit economics, recomputed live from current costs.
  const economics = items.map((it) => {
    const contribs: CostContribution[] = it.recipe.map((r) => ({
      quantity: r.quantity,
      costPerUnit: r.ingredient.costPerUnit,
    }));
    const { cogs, incomplete } = calcUnitCogs(contribs);
    const margin = it.basePrice - cogs;
    const marginPct = it.basePrice > 0 ? margin / it.basePrice : 0;
    return {
      id: it.id,
      sku: it.sku,
      name: it.name,
      isActive: it.isActive, // false ⇒ publish-gated, often by a missing cost (§5.3)
      isSoldOut: it.isSoldOut,
      basePrice: it.basePrice,
      cogs,
      incomplete, // a recipe ingredient still has no cost → margin is optimistic
      margin,
      marginPct,
    };
  });

  return { ingredients: allIngredients, nullCostIngredients, economics };
}

export type Economics = Awaited<ReturnType<typeof getEconomics>>;
