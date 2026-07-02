// Seed — source of truth: menu_cost_sheet.md (DEMO, xx95, Option A).
//
// ⚠️ Discipline (brief Step 1 STOP + §4 gates):
//   • sour_cream & bread_slice costPerUnit = null (NOT 0, NOT guessed)
//   • dishes whose BOM contains a null-cost ingredient are left UNPUBLISHED (isActive=false)
//   • the script logs the null-cost list + the publish-gated dishes
//   • NOMER_1 785-vs-896 variance is surfaced, not resolved
//
// Idempotent: upserts keyed by unique fields; modifier groups are cleared+recreated.
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

export type IngCat = "INGREDIENT" | "DESSERT" | "PACKAGING";
export type ModType = "VISUAL_GRID" | "RADIO" | "TOGGLE" | "MULTI_TOGGLE" | "QUANTITY";

// ── Ingredients / packaging (Tab: BOM + costs) ───────────────────────────────
export const ingredients: Array<{
  key: string;
  displayName: string;
  unit: string;
  category: IngCat;
  costPerUnit: number | null;
  supplier: string | null;
  isWholesale: boolean;
  isBaseLocked: boolean;
}> = [
  { key: "egg", displayName: "Яйцо", unit: "PIECE", category: "INGREDIENT", costPerUnit: 100, supplier: "5trees", isWholesale: true, isBaseLocked: false },
  { key: "sausage", displayName: "Сосиска халяль", unit: "PIECE", category: "INGREDIENT", costPerUnit: 267, supplier: null, isWholesale: true, isBaseLocked: false },
  { key: "salmon_portion", displayName: "Сёмга (порция)", unit: "PORTION", category: "INGREDIENT", costPerUnit: 500, supplier: "Atyrau", isWholesale: true, isBaseLocked: false },
  { key: "chicken_fillet", displayName: "Филе курицы", unit: "PORTION", category: "INGREDIENT", costPerUnit: 313, supplier: "Small", isWholesale: true, isBaseLocked: false },
  { key: "syrniki_set", displayName: "Сырники (набор 3шт)", unit: "PORTION", category: "INGREDIENT", costPerUnit: 645, supplier: "Atyrau", isWholesale: true, isBaseLocked: false },
  { key: "jam", displayName: "Джем", unit: "PIECE", category: "DESSERT", costPerUnit: 65, supplier: "Metro", isWholesale: true, isBaseLocked: true },
  { key: "cream_cheese", displayName: "Творожный сыр", unit: "PIECE", category: "INGREDIENT", costPerUnit: 163, supplier: "Metro", isWholesale: true, isBaseLocked: false },
  { key: "puff_pastry", displayName: "Тесто слоёное", unit: "PIECE", category: "INGREDIENT", costPerUnit: 252, supplier: "Metro", isWholesale: true, isBaseLocked: false },
  { key: "lettuce_leaf", displayName: "Салат (лист)", unit: "PIECE", category: "INGREDIENT", costPerUnit: 26, supplier: "Metro", isWholesale: true, isBaseLocked: false },
  { key: "cucumber", displayName: "Огурцы", unit: "PIECE", category: "INGREDIENT", costPerUnit: 42, supplier: "Metro", isWholesale: true, isBaseLocked: false },
  { key: "tomato", displayName: "Томаты", unit: "PIECE", category: "INGREDIENT", costPerUnit: 30, supplier: "Metro", isWholesale: true, isBaseLocked: false },
  // Costs now known (operator-provided) → dishes using them publish (§5.3 gate met).
  { key: "sour_cream", displayName: "Сметана", unit: "ML", category: "INGREDIENT", costPerUnit: 40, supplier: null, isWholesale: false, isBaseLocked: true },
  { key: "bread_slice", displayName: "Хлеб (тост)", unit: "PIECE", category: "INGREDIENT", costPerUnit: 47, supplier: null, isWholesale: false, isBaseLocked: true },
  // ── Packaging (in COGS, Tab 5) ──
  { key: "bowl_chasha", displayName: "Чаша Боул", unit: "PIECE", category: "PACKAGING", costPerUnit: 267, supplier: "Metro", isWholesale: true, isBaseLocked: false },
  { key: "container", displayName: "Контейнер", unit: "PIECE", category: "PACKAGING", costPerUnit: 171, supplier: "Kaspi", isWholesale: true, isBaseLocked: false },
  { key: "bag", displayName: "Пакет", unit: "PIECE", category: "PACKAGING", costPerUnit: 100, supplier: "Kaspi", isWholesale: true, isBaseLocked: false },
  { key: "croissant_paper", displayName: "Бумага круассана", unit: "PIECE", category: "PACKAGING", costPerUnit: 25, supplier: "Kaspi", isWholesale: true, isBaseLocked: false },
  { key: "sauce_container", displayName: "Контейнер для соуса", unit: "PIECE", category: "PACKAGING", costPerUnit: 9, supplier: "Kaspi", isWholesale: true, isBaseLocked: false },
];

// ── Categories (Эксклюзив first). Menu HOT/COLD → these display categories. ──
const categories: Array<{ name: string; sortOrder: number; key?: string; grid?: boolean }> = [
  { name: "Эксклюзив", sortOrder: 0 },
  { name: "Горячие", sortOrder: 1, key: "HOT" },
  { name: "Холодные", sortOrder: 2, key: "COLD", grid: true }, // dense 2-col demo
];

// Nutrition/weight are DEMO values (§4 discipline: real items must carry real
// facts — these exist only to exercise the customer nutrition strip). SYRNIKI
// mirrors the design reference exactly.
const menu: Array<{
  sku: string; name: string; cat: string; basePrice: number; prepTimeMin: number; allergens: string[];
  kcal: number; proteinG: number; fatG: number; carbG: number; weightG: number; isSoldOut?: boolean; photoUrl: string;
}> = [
  { sku: "NOMER_1", name: "Домашний завтрак", cat: "HOT", basePrice: 1495, prepTimeMin: 3, allergens: ["яйцо", "глютен"], kcal: 520, proteinG: 24, fatG: 34, carbG: 28, weightG: 320, photoUrl: "/menu/nomer_1.webp" },
  { sku: "NOMER_3_CHICKEN", name: "Круассан с курицей", cat: "COLD", basePrice: 1495, prepTimeMin: 5, allergens: ["глютен", "яйцо", "молоко"], kcal: 470, proteinG: 22, fatG: 26, carbG: 38, weightG: 210, photoUrl: "/menu/nomer_3_chicken.webp" },
  { sku: "NOMER_3_SALMON", name: "Круассан с сёмгой", cat: "COLD", basePrice: 1995, prepTimeMin: 6, allergens: ["глютен", "яйцо", "молоко", "рыба"], kcal: 510, proteinG: 25, fatG: 30, carbG: 37, weightG: 220, photoUrl: "/menu/nomer_3_salmon.webp" },
  { sku: "SYRNIKI", name: "Сырники", cat: "HOT", basePrice: 1495, prepTimeMin: 2, allergens: ["глютен", "яйцо", "молоко"], kcal: 287, proteinG: 20.1, fatG: 11.1, carbG: 26.7, weightG: 150, photoUrl: "/menu/syrniki.webp" },
];

// ── Recipes (BOM) — quantities per sheet. Packaging included (COGS). ──
// NOTE: NOMER_1's eggs/sausage/toast are NOT here — they're QUANTITY modifiers
// below (customer-adjustable steppers) whose default selection reproduces the
// exact same COGS this recipe used to contribute (2 eggs + 1 sausage + 1 toast).
export const recipes: Record<string, Array<{ key: string; quantity: number }>> = {
  NOMER_1: [
    { key: "cucumber", quantity: 0.5 }, { key: "tomato", quantity: 0.5 },
    { key: "container", quantity: 1 },
  ],
  NOMER_3_CHICKEN: [
    { key: "puff_pastry", quantity: 1 }, { key: "cream_cheese", quantity: 0.3 },
    { key: "chicken_fillet", quantity: 1 }, { key: "lettuce_leaf", quantity: 1 },
    { key: "cucumber", quantity: 0.1 }, { key: "egg", quantity: 1 },
    { key: "croissant_paper", quantity: 1 }, { key: "bag", quantity: 1 },
  ],
  NOMER_3_SALMON: [
    { key: "puff_pastry", quantity: 1 }, { key: "cream_cheese", quantity: 0.3 },
    { key: "salmon_portion", quantity: 1 }, { key: "lettuce_leaf", quantity: 1 },
    { key: "cucumber", quantity: 0.1 }, { key: "egg", quantity: 1 },
    { key: "croissant_paper", quantity: 1 }, { key: "bag", quantity: 1 },
    { key: "sauce_container", quantity: 1 },
  ],
  SYRNIKI: [
    { key: "syrniki_set", quantity: 1 }, { key: "jam", quantity: 1 },
    { key: "sour_cream", quantity: 0.5 }, { key: "container", quantity: 1 },
  ],
};

// ── Modifiers (Option A: round-hundred deltas → every final ends in 95) ──
// photoUrl on options uses dedicated generated icons (public/menu/icons/*.webp,
// see docs/icon-prompts.md) — never the full dish photos.
export type ModOption = {
  label: string;
  priceDelta: number;
  ingredientKey?: string;
  ingredientQty?: number;
  isDefault?: boolean;
  photoUrl?: string;
  includedQty?: number; // QUANTITY only: units already baked into basePrice
};
export type ModGroup = {
  name: string;
  type: ModType;
  required: boolean;
  single: boolean;
  options: ModOption[];
  minQty?: number; // QUANTITY only: stepper lower bound
  maxQty?: number; // QUANTITY only: stepper upper bound
};
export const modifiers: Record<string, ModGroup[]> = {
  NOMER_1: [
    { name: "Способ яиц", type: "VISUAL_GRID", required: true, single: true, options: [
      { label: "Глазунья", priceDelta: 0, isDefault: true, photoUrl: "/menu/icons/fried_egg.webp" },
      { label: "Скрэмбл", priceDelta: 0, photoUrl: "/menu/icons/scrambled_egg.webp" },
      { label: "Варёные", priceDelta: 0, photoUrl: "/menu/icons/boiled_egg.webp" },
      { label: "Пашот", priceDelta: 100, photoUrl: "/menu/icons/poached_egg.webp" },
      { label: "Омлет", priceDelta: 100, photoUrl: "/menu/icons/omelette.webp" },
    ]},
    // Quantity steppers (§ portions): each defaults to exactly what the OLD fixed
    // recipe used to include, so default-selection COGS/price is unchanged.
    { name: "Яйца", type: "QUANTITY", required: false, single: false, minQty: 1, maxQty: 4, options: [
      { label: "Яйцо", priceDelta: 150, ingredientKey: "egg", ingredientQty: 1, includedQty: 2, photoUrl: "/menu/icons/fried_egg.webp" },
    ]},
    { name: "Сосиска", type: "QUANTITY", required: false, single: false, minQty: 0, maxQty: 3, options: [
      { label: "Сосиска", priceDelta: 200, ingredientKey: "sausage", ingredientQty: 1, includedQty: 1, photoUrl: "/menu/icons/sausage.webp" },
    ]},
    { name: "Хлеб (тост)", type: "QUANTITY", required: false, single: false, minQty: 0, maxQty: 3, options: [
      { label: "Хлеб (тост)", priceDelta: 100, ingredientKey: "bread_slice", ingredientQty: 1, includedQty: 1, photoUrl: "/menu/icons/toast.webp" },
    ]},
    { name: "Добавки", type: "MULTI_TOGGLE", required: false, single: false, options: [
      { label: "Сыр", priceDelta: 200, ingredientKey: "cream_cheese", ingredientQty: 0.3, photoUrl: "/menu/icons/cream_cheese.webp" },
      { label: "Авокадо", priceDelta: 300, photoUrl: "/menu/icons/avocado.webp" },
      { label: "Бекон", priceDelta: 200, photoUrl: "/menu/icons/bacon.webp" },
    ]},
  ],
  NOMER_3_CHICKEN: [
    { name: "Двойной сыр", type: "TOGGLE", required: false, single: true, options: [
      { label: "Да", priceDelta: 200, ingredientKey: "cream_cheese", ingredientQty: 0.3, photoUrl: "/menu/icons/cream_cheese.webp" },
    ]},
    { name: "Авокадо", type: "TOGGLE", required: false, single: true, options: [
      { label: "Да", priceDelta: 300, photoUrl: "/menu/icons/avocado.webp" },
    ]},
  ],
  NOMER_3_SALMON: [
    { name: "Двойная сёмга", type: "TOGGLE", required: false, single: true, options: [
      { label: "Да", priceDelta: 400, ingredientKey: "salmon_portion", ingredientQty: 1, photoUrl: "/menu/icons/salmon.webp" },
    ]},
    { name: "Каперсы", type: "TOGGLE", required: false, single: true, options: [
      { label: "Да", priceDelta: 100, photoUrl: "/menu/icons/capers.webp" },
    ]},
  ],
  SYRNIKI: [
    { name: "Начинка", type: "RADIO", required: true, single: true, options: [
      { label: "Сметана", priceDelta: 0, isDefault: true, photoUrl: "/menu/icons/sour_cream.webp" },
      { label: "Джем", priceDelta: 0, photoUrl: "/menu/icons/jam.webp" },
      { label: "Сгущёнка", priceDelta: 200, photoUrl: "/menu/icons/condensed_milk.webp" },
    ]},
    { name: "Размер", type: "RADIO", required: true, single: true, options: [
      { label: "3 шт", priceDelta: 0, isDefault: true }, { label: "5 шт", priceDelta: 300, ingredientKey: "syrniki_set", ingredientQty: 0.67 },
    ]},
  ],
};

// Destructive DEMO reseed is permitted ONLY against a local dev DB (prod-safety).
function assertDevDb() {
  const url = process.env.DATABASE_URL ?? "";
  const isLocal = /localhost|127\.0\.0\.1|\[::1\]/.test(url);
  if (!isLocal && process.env.SEED_ALLOW_RESET !== "true") {
    throw new Error(
      "Refusing to run the destructive DEMO seed against a non-local database. " +
        "Set SEED_ALLOW_RESET=true only if you are certain this is a dev DB.",
    );
  }
}

async function cleanDomain() {
  // FK-safe order. DEMO reseed — no real orders exist.
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.purchaseLog.deleteMany();
  await prisma.modifier.deleteMany();
  await prisma.modifierGroup.deleteMany();
  await prisma.recipeItem.deleteMany();
  await prisma.exclusive.deleteMany();
  await prisma.menuItem.deleteMany();
  await prisma.ingredient.deleteMany();
  await prisma.category.deleteMany();
}

async function main() {
  assertDevDb();
  console.log("🌱 Seeding from menu_cost_sheet.md (DEMO, xx95) …");
  await cleanDomain();

  // Categories
  const catId: Record<string, string> = {}; // display name -> id
  const catByKey: Record<string, string> = {}; // HOT/COLD -> id
  for (const c of categories) {
    const row = await prisma.category.upsert({
      where: { name: c.name },
      update: { sortOrder: c.sortOrder, grid: c.grid ?? false },
      create: { name: c.name, sortOrder: c.sortOrder, grid: c.grid ?? false },
    });
    catId[c.name] = row.id;
    if (c.key) catByKey[c.key] = row.id;
  }

  // Ingredients (upsert; DEMO seed is authoritative for costs on both create/update)
  const ing: Record<string, string> = {};
  const nullCostKeys = new Set<string>();
  for (const i of ingredients) {
    const row = await prisma.ingredient.upsert({
      where: { name: i.key },
      update: { displayName: i.displayName, unit: i.unit, category: i.category, costPerUnit: i.costPerUnit, supplier: i.supplier, isWholesale: i.isWholesale, isBaseLocked: i.isBaseLocked },
      create: { name: i.key, displayName: i.displayName, unit: i.unit, category: i.category, costPerUnit: i.costPerUnit, supplier: i.supplier, isWholesale: i.isWholesale, isBaseLocked: i.isBaseLocked },
    });
    ing[i.key] = row.id;
    if (i.costPerUnit === null) nullCostKeys.add(i.key);
  }

  // Menu items — publish gate: unpublished if any BOM ingredient has null cost (§5.3)
  const gated: string[] = [];
  const menuId: Record<string, string> = {};
  for (const m of menu) {
    const bom = recipes[m.sku] ?? [];
    const hasNullCost = bom.some((r) => nullCostKeys.has(r.key));
    if (hasNullCost) gated.push(m.sku);
    const nutrition = { kcal: m.kcal, proteinG: m.proteinG, fatG: m.fatG, carbG: m.carbG, weightG: m.weightG, isSoldOut: m.isSoldOut ?? false, photoUrl: m.photoUrl };
    const row = await prisma.menuItem.upsert({
      where: { sku: m.sku },
      update: { name: m.name, basePrice: m.basePrice, prepTimeMin: m.prepTimeMin, allergens: m.allergens, categoryId: catByKey[m.cat], isActive: !hasNullCost, ...nutrition },
      create: { sku: m.sku, name: m.name, basePrice: m.basePrice, prepTimeMin: m.prepTimeMin, allergens: m.allergens, categoryId: catByKey[m.cat], isActive: !hasNullCost, sortOrder: menu.indexOf(m), ...nutrition },
    });
    menuId[m.sku] = row.id;

    // Recipe items
    for (const r of bom) {
      await prisma.recipeItem.upsert({
        where: { menuItemId_ingredientId: { menuItemId: row.id, ingredientId: ing[r.key] } },
        update: { quantity: r.quantity },
        create: { menuItemId: row.id, ingredientId: ing[r.key], quantity: r.quantity },
      });
    }
  }

  // Modifiers — clear+recreate (no natural unique key). FK order: modifiers then groups.
  const allMenuIds = Object.values(menuId);
  await prisma.modifier.deleteMany({ where: { group: { menuItemId: { in: allMenuIds } } } });
  await prisma.modifierGroup.deleteMany({ where: { menuItemId: { in: allMenuIds } } });
  for (const [sku, groups] of Object.entries(modifiers)) {
    let gi = 0;
    for (const g of groups) {
      // QUANTITY groups: minSelect/maxSelect ARE the stepper's [min,max] bounds
      // directly (g.minQty/g.maxQty), not a selection-count gate like other types.
      const isQty = g.type === "QUANTITY";
      await prisma.modifierGroup.create({
        data: {
          menuItemId: menuId[sku],
          name: g.name,
          type: g.type,
          required: g.required,
          minSelect: isQty ? (g.minQty ?? 0) : g.required ? 1 : 0,
          maxSelect: isQty ? (g.maxQty ?? null) : g.single ? 1 : null,
          sortOrder: gi++,
          modifiers: {
            create: g.options.map((o, oi) => ({
              label: o.label,
              priceDelta: o.priceDelta,
              isDefault: o.isDefault ?? false,
              sortOrder: oi,
              photoUrl: o.photoUrl ?? null,
              includedQty: o.includedQty ?? 0,
              ingredientId: o.ingredientKey ? ing[o.ingredientKey] : null,
              ingredientQty: o.ingredientQty ?? null,
            })),
          },
        },
      });
    }
  }

  // Settings singleton (all pricing DEMO, §12.6)
  const initialPass = process.env.INITIAL_KITCHEN_PASSPHRASE;
  await prisma.settings.upsert({
    where: { id: "singleton" },
    update: {},
    create: {
      id: "singleton",
      dailyOrderCap: 10, // DEMO — soft limit (§6.1)
      capTolerance: 0,
      laborRatePerHour: 2000, // DEMO placeholder (§4 gate 2)
      pricingIsDemo: true, // §12.6
      kitchenPassphraseHash: initialPass ? bcrypt.hashSync(initialPass, 10) : null,
    },
  });

  // ── Gates / warnings (surface, do not fail) ──────────────────────────────
  console.log("\n──────────────────────────────────────────────");
  const nullCosts = await prisma.ingredient.findMany({ where: { costPerUnit: null }, select: { name: true, displayName: true } });
  if (nullCosts.length) {
    console.warn(`⚠️  ${nullCosts.length} ingredient(s) with costPerUnit = null (§4 gate — DO NOT invent):`);
    for (const n of nullCosts) console.warn(`     • ${n.name} (${n.displayName})`);
  } else {
    console.log("✅ No ingredients with null cost.");
  }
  if (gated.length) {
    console.warn(`⚠️  ${gated.length} dish(es) UNPUBLISHED (isActive=false) until priced: ${gated.join(", ")}`);
  }
  console.warn("⚠️  NOMER_1: 785-vs-896 ₸ recipe/cost variance is UNRESOLVED — true margin uncertain (§4 gate 3).");
  if (!initialPass) console.warn("⚠️  INITIAL_KITCHEN_PASSPHRASE not set — kitchen/admin passphrase is unset.");
  console.log("──────────────────────────────────────────────");
  console.log("🌱 Seed complete (DEMO — not for go-live without §4/§12.6 resolution).");
}

// Guard so other scripts can safely `import { modifiers, recipes, ingredients }
// from "./seed"` (e.g. a targeted prod sync) WITHOUT triggering this file's own
// destructive main() as a side effect of the import.
if (import.meta.url === `file://${process.argv[1]}`) {
  main()
    .then(async () => {
      await prisma.$disconnect();
    })
    .catch(async (e) => {
      console.error(e);
      await prisma.$disconnect();
      process.exit(1);
    });
}
