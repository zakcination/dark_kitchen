// Seed — Technical Spec v2.1 §11 (PLACEHOLDER / DEMO skeleton).
//
// ⚠️ Discipline (brief Step 1 STOP + §4 gates):
//   • sour_cream & bread_slice costPerUnit = null  (NOT 0, NOT guessed)
//   • all prices here are DEMO (§12.6); real values come from the menu/cost sheet
//   • the script logs a warning listing every ingredient with costPerUnit = null
//
// Idempotent: upserts keyed by unique fields, safe to re-run.
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

// DEMO marker: obviously-placeholder costs for non-flagged ingredients.
// null = genuinely unknown, must not be invented (§4 gate 1).
const DEMO = (v: number) => v; // readability marker only

async function main() {
  console.log("🌱 Seeding (DEMO data — §11) …");

  // ── Categories (Эксклюзив always first) ──────────────────────────────────
  await prisma.category.upsert({
    where: { name: "Эксклюзив" },
    update: { sortOrder: 0 },
    create: { name: "Эксклюзив", sortOrder: 0 },
  });
  const breakfasts = await prisma.category.upsert({
    where: { name: "Завтраки" },
    update: { sortOrder: 1 },
    create: { name: "Завтраки", sortOrder: 1 },
  });

  // ── Ingredients ───────────────────────────────────────────────────────────
  // BASE_LOCKED (§14.3), and the two with UNKNOWN cost (§4 gate 1).
  const ingredients: Array<{
    name: string;
    displayName: string;
    unit: string;
    costPerUnit: number | null;
    isWholesale: boolean;
    isBaseLocked: boolean;
  }> = [
    { name: "sour_cream", displayName: "Сметана", unit: "g", costPerUnit: null, isWholesale: false, isBaseLocked: true },
    { name: "bread_slice", displayName: "Хлеб", unit: "pc", costPerUnit: null, isWholesale: false, isBaseLocked: true },
    { name: "jam", displayName: "Джем", unit: "g", costPerUnit: DEMO(2), isWholesale: false, isBaseLocked: true },
    { name: "egg", displayName: "Яйцо", unit: "pc", costPerUnit: DEMO(60), isWholesale: false, isBaseLocked: false },
    { name: "sausage", displayName: "Сосиска", unit: "pc", costPerUnit: DEMO(120), isWholesale: false, isBaseLocked: false },
    { name: "avocado", displayName: "Авокадо", unit: "pc", costPerUnit: DEMO(400), isWholesale: false, isBaseLocked: false },
  ];
  const ing: Record<string, string> = {};
  for (const i of ingredients) {
    const row = await prisma.ingredient.upsert({
      where: { name: i.name },
      update: { displayName: i.displayName, unit: i.unit, isWholesale: i.isWholesale, isBaseLocked: i.isBaseLocked },
      // NOTE: do not overwrite costPerUnit on update — a real PurchaseLog may have set it (§4.4).
      create: i,
    });
    ing[i.name] = row.id;
  }

  // ── Menu items (DEMO prices) ─────────────────────────────────────────────
  // ⚠️ Номер 1: 785 ₸ computed vs 896 ₸ on original sheet (§4 gate 3) — DEMO, do not resolve here.
  const nomer1 = await prisma.menuItem.upsert({
    where: { sku: "nomer-1" },
    update: {},
    create: {
      sku: "nomer-1",
      name: "Номер 1",
      description: "DEMO состав — уточнить по листу. Содержит: сметана, хлеб.",
      basePrice: DEMO(896), // DEMO — §4 gate 3 discrepancy unresolved
      allergens: ["глютен", "яйцо", "молоко"],
      categoryId: breakfasts.id,
      sortOrder: 1,
    },
  });
  const syrniki = await prisma.menuItem.upsert({
    where: { sku: "syrniki" },
    update: {},
    create: {
      sku: "syrniki",
      name: "Сырники",
      description: "DEMO — подаются со сметаной и джемом.",
      basePrice: DEMO(1200),
      allergens: ["глютен", "яйцо", "молоко"],
      categoryId: breakfasts.id,
      sortOrder: 2,
    },
  });

  // Recipe (BASE_LOCKED ingredients included in COGS, §4.2) — DEMO quantities.
  const recipe = async (menuItemId: string, ingredientName: string, quantity: number) =>
    prisma.recipeItem.upsert({
      where: { menuItemId_ingredientId: { menuItemId, ingredientId: ing[ingredientName] } },
      update: { quantity },
      create: { menuItemId, ingredientId: ing[ingredientName], quantity },
    });
  await recipe(nomer1.id, "egg", 2);
  await recipe(nomer1.id, "sausage", 1);
  await recipe(nomer1.id, "bread_slice", 1); // BASE_LOCKED, cost unknown
  await recipe(syrniki.id, "sour_cream", 30); // BASE_LOCKED, cost unknown
  await recipe(syrniki.id, "jam", 20); // BASE_LOCKED
  await recipe(syrniki.id, "bread_slice", 1);

  // Idempotency: ModifierGroup/Modifier have no natural unique key, so clear and
  // recreate them for the seeded items (delete modifiers first — FK order).
  const seededItemIds = [nomer1.id, syrniki.id];
  await prisma.modifier.deleteMany({ where: { group: { menuItemId: { in: seededItemIds } } } });
  await prisma.modifierGroup.deleteMany({ where: { menuItemId: { in: seededItemIds } } });

  // ── Modifier groups for Номер 1 ──────────────────────────────────────────
  // egg-method VISUAL_GRID (5 options, one default, deltas 0 unless a real one is confirmed)
  const eggGroup = await prisma.modifierGroup.create({
    data: {
      menuItemId: nomer1.id,
      name: "Способ приготовления яйца",
      type: "VISUAL_GRID",
      required: true,
      minSelect: 1,
      maxSelect: 1,
      sortOrder: 0,
      modifiers: {
        create: [
          { label: "Глазунья", isDefault: true, priceDelta: 0, sortOrder: 0 },
          { label: "Болтунья", priceDelta: 0, sortOrder: 1 },
          { label: "Омлет", priceDelta: 0, sortOrder: 2 },
          { label: "Пашот", priceDelta: 0, sortOrder: 3 },
          { label: "В мешочек", priceDelta: 0, sortOrder: 4 },
        ],
      },
    },
  });
  // removal TOGGLE — never references a BASE_LOCKED ingredient (§14.3)
  await prisma.modifierGroup.create({
    data: {
      menuItemId: nomer1.id,
      name: "Убрать",
      type: "TOGGLE",
      sortOrder: 1,
      modifiers: { create: [{ label: "Без сосиски", priceDelta: 0, ingredientId: ing["sausage"], ingredientQty: 1 }] },
    },
  });
  // add-ons MULTI_TOGGLE (DEMO deltas)
  await prisma.modifierGroup.create({
    data: {
      menuItemId: nomer1.id,
      name: "Добавки",
      type: "MULTI_TOGGLE",
      sortOrder: 2,
      modifiers: {
        create: [
          { label: "Авокадо", priceDelta: DEMO(500), ingredientId: ing["avocado"], ingredientQty: 1 },
          { label: "Доп. яйцо", priceDelta: DEMO(100), ingredientId: ing["egg"], ingredientQty: 1 },
        ],
      },
    },
  });
  void eggGroup;

  // ── Settings singleton (all pricing DEMO, §12.6) ─────────────────────────
  const initialPass = process.env.INITIAL_KITCHEN_PASSPHRASE;
  await prisma.settings.upsert({
    where: { id: "singleton" },
    update: {},
    create: {
      id: "singleton",
      dailyOrderCap: DEMO(10), // DEMO — soft limit (§6.1)
      capTolerance: 0,
      laborRatePerHour: 2000, // DEMO placeholder (§4 gate 2)
      pricingIsDemo: true, // §12.6 — blocks silent go-live
      kitchenPassphraseHash: initialPass ? bcrypt.hashSync(initialPass, 10) : null,
    },
  });

  // ── §4 gate: warn about every unknown cost (do not fail; surface it) ──────
  const nullCosts = await prisma.ingredient.findMany({
    where: { costPerUnit: null },
    select: { name: true, displayName: true },
  });
  console.log("\n──────────────────────────────────────────────");
  if (nullCosts.length) {
    console.warn(`⚠️  ${nullCosts.length} ingredient(s) with costPerUnit = null (§4 gate 1 — DO NOT invent):`);
    for (const n of nullCosts) console.warn(`     • ${n.name} (${n.displayName})`);
    console.warn("   COGS for dishes using these is INCOMPLETE until a PurchaseLog sets the cost.");
  } else {
    console.log("✅ No ingredients with null cost.");
  }
  if (!initialPass) {
    console.warn("⚠️  INITIAL_KITCHEN_PASSPHRASE not set — kitchen/admin passphrase is unset.");
  }
  console.log("──────────────────────────────────────────────");
  console.log("🌱 Seed complete (DEMO data — not for go-live without §4/§12.6 resolution).");
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
