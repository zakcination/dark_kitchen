# Technical Specification v2.1 — "Завтраки от Айгерим"

> **⚠️ Reconstructed draft.** This spec was **reverse-engineered from `AGENT_BUILD_BRIEF.md`** because the original v2.1 wasn't available. It is authoritative for *what to build* (schema / routes / logic / copy), but **you must review it** — anywhere the brief only *implied* a detail, it's marked **[RECONSTRUCTED]** or **[ASSUMED]**. Every gap the brief flags as unknown is preserved as `null` / `DEMO` / `TODO` and **never invented** (see §4 & §12.6). Correct anything I misread; this is your document.

**Companion docs:** `AGENT_BUILD_BRIEF.md` (*how* to build — gates/tests) · `ARCHITECTURE_PROPOSAL.md` (*stack/hosting/design decisions*) · `SPRINT_PLAN.md` · `DEPLOYMENT.md` · `PRODUCT_BACKLOG.md`.

---

## §0. Product context

A breakfast pre-order app for **one cook (Aigerim)** serving **neighbors and colleagues**. Customers browse a small daily menu, customize (mainly egg preparation + add-ons), and place an order for a morning slot. The cook sees a queue and can close the day. New orders push to Telegram. Money is real but small; **trust and calm tone matter more than scale** (see §12).

- **Locale:** Russian UI. Currency **₸ (KZT)**. Timezone: Asia/Almaty **[ASSUMED]**.
- **Scale:** single-digit-to-low-tens of orders/day. No auth for customers.

---

## §1. Architecture, routes & build order

**Stack** (per `ARCHITECTURE_PROPOSAL.md`): **single Next.js (App Router) app** — *not a monorepo* [decision supersedes the brief's "monorepo" wording] · **Prisma + Postgres (Neon)** · **Zustand + localStorage** cart · **Telegram Bot API** · **Playwright** e2e · hosted on **Vercel + Neon**.

### 1.1 Routes

| Surface | Route | Purpose |
|---|---|---|
| Customer | `/` | Landing → "Меню" CTA |
| Customer | `/menu` | Category tabs (Эксклюзив first), item cards |
| Customer | `/menu/[sku]` | Detail: modifiers, live price recompute |
| Customer | `/cart` | Line items, qty steppers |
| Customer | `/checkout` | Delivery type + fields, payment, submit |
| Customer | `/order/[orderNumber]` | Confirmation |
| Kitchen | `/kitchen` | Order queue, status, load indicator, close-today toggle |
| Admin | `/admin/*` | Menu/Ingredient/Modifier CRUD, recipe builder, exclusive, PurchaseLog |
| API | `POST /orders` | Create order (soft-cap + strict closed-day check) |
| API | `POST /orders/[id]/status` | Kitchen status update |
| API | admin CRUD endpoints | per §8 |

### 1.2 Auth [per ARCHITECTURE_PROPOSAL §5]
`/kitchen` and `/admin/*` gated by Next.js **middleware**: valid signed httpOnly cookie ⇒ pass, else redirect to a passphrase prompt. Passphrase is a **changeable argon2/bcrypt hash in `Settings`**, seeded from `INITIAL_KITCHEN_PASSPHRASE`, rotatable from admin. Customer surface is loginless.

### 1.3 Build order
Follow `AGENT_BUILD_BRIEF.md` §1 (Steps 1–7). Do not reorder; stop at every gate.

---

## §2. Data model (Prisma) [RECONSTRUCTED — verify field-by-field]

```prisma
// Money stored as INTEGER minor units (тиын) or whole ₸ — DECISION: whole ₸ as Int. [ASSUMED]
// All costPerUnit/prices are ₸ unless noted.

model Ingredient {
  id           String   @id @default(cuid())
  name         String   @unique          // e.g. "sour_cream", "bread_slice", "egg"
  displayName  String                     // "Сметана"
  unit         String                     // "g" | "ml" | "pc"
  costPerUnit  Float?                      // ₸ per unit; NULL until known (see §4 gate 1)
  isWholesale  Boolean  @default(false)
  isBaseLocked Boolean  @default(false)    // BASE_LOCKED: in recipe + "Что внутри", NEVER a modifier (§3, §14.3)
  recipeItems  RecipeItem[]
  modifiers    Modifier[]                  // modifiers that add/remove this ingredient
  purchases    PurchaseLog[]
}

model MenuItem {
  id           String   @id @default(cuid())
  sku          String   @unique
  name         String                      // "Номер 1", "Сырники"
  description  String?                     // "Что внутри" text block source
  categoryId   String
  category     Category @relation(fields: [categoryId], references: [id])
  basePrice    Int                         // ₸ — DEMO until §12.6 resolved
  photoUrl     String?
  allergens    String[]                    // always shown, never collapsed (§3)
  isActive     Boolean  @default(true)
  sortOrder    Int      @default(0)
  recipe       RecipeItem[]
  modifierGroups ModifierGroup[]
  exclusive    Exclusive?
  orderItems   OrderItem[]
}

model Category {
  id        String @id @default(cuid())
  name      String @unique                 // "Эксклюзив", "Завтраки", ...
  sortOrder Int    @default(0)             // Эксклюзив = 0 (always first, §3/§5.2)
  items     MenuItem[]
}

model RecipeItem {                          // MenuItem ⇄ Ingredient with quantity
  id           String     @id @default(cuid())
  menuItemId   String
  menuItem     MenuItem   @relation(fields: [menuItemId], references: [id])
  ingredientId String
  ingredient   Ingredient @relation(fields: [ingredientId], references: [id])
  quantity     Float                        // in ingredient.unit
  @@unique([menuItemId, ingredientId])
}

model ModifierGroup {
  id         String     @id @default(cuid())
  menuItemId String
  menuItem   MenuItem   @relation(fields: [menuItemId], references: [id])
  name       String                         // "Способ приготовления яйца", "Добавки"
  type       ModifierType
  required   Boolean    @default(false)
  minSelect  Int        @default(0)
  maxSelect  Int?                            // null = unlimited (multi_toggle)
  sortOrder  Int        @default(0)
  modifiers  Modifier[]
}

enum ModifierType {
  VISUAL_GRID   // egg method — 5 options, photo-driven, default preselected (§3)
  TOGGLE        // single on/off, e.g. "без сосиски"
  MULTI_TOGGLE  // add-ons, each with +price
}

model Modifier {
  id            String   @id @default(cuid())
  groupId       String
  group         ModifierGroup @relation(fields: [groupId], references: [id])
  label         String                       // "Глазунья", "Авокадо"
  photoUrl      String?                       // required for VISUAL_GRID options
  priceDelta    Int      @default(0)          // ₸; shown to user ONLY when ≠ 0 (§3)
  ingredientId  String?                        // ingredient added/removed (for COGS, §4)
  ingredient    Ingredient? @relation(fields: [ingredientId], references: [id])
  ingredientQty Float?
  isDefault     Boolean  @default(false)       // VISUAL_GRID default selection
  sortOrder     Int      @default(0)
  // INVARIANT: no Modifier may reference a BASE_LOCKED ingredient (§14.3)
}

model Order {
  id            String   @id @default(cuid())
  orderNumber   String   @unique              // human code, per-day sequence (§6.4)
  status        OrderStatus @default(NEW)
  deliveryType  DeliveryType
  // conditional delivery fields (§6.2):
  customerName  String
  phone         String?
  neighborUnit  String?                        // apartment/door (сосед)
  colleagueLoc  String?                        // floor/desk/office (коллега)
  comment       String?                        // per-order comment (§3 pattern 3)
  paymentMethod PaymentMethod @default(TRANSFER)
  scheduledFor  DateTime?                       // morning slot (§6.3)
  serviceDate   DateTime                        // date-only; ties to ServiceDay (§6.1)
  subtotal      Int
  total         Int
  createdAt     DateTime @default(now())
  items         OrderItem[]
}

enum OrderStatus  { NEW  ACCEPTED  COOKING  READY  DELIVERED  CANCELLED }
enum DeliveryType { NEIGHBOR  COLLEAGUE }        // сосед / коллега
enum PaymentMethod{ TRANSFER  KASPI_QR }         // KASPI_QR visible but disabled Phase 1 (§12)

model OrderItem {
  id           String   @id @default(cuid())
  orderId      String
  order        Order    @relation(fields: [orderId], references: [id])
  menuItemId   String
  menuItem     MenuItem @relation(fields: [menuItemId], references: [id])
  nameSnapshot String                          // item name at order time
  quantity     Int      @default(1)
  selectedModifiers Json                        // [{groupId,label,priceDelta,ingredientId,qty}] snapshot
  unitPrice    Int                              // price incl. modifiers, snapshot
  unitCogs     Int                              // COGS snapshot — IMMUTABLE (§14.4)
  lineCogs     Int                              // unitCogs * quantity — IMMUTABLE
  // NOTHING may recompute unitCogs/lineCogs after creation (§5 STOP, §14.4)
}

model ServiceDay {                              // source of truth for open/closed + cap (§14.1)
  id          String   @id @default(cuid())
  date        DateTime @unique                  // date-only
  isClosed    Boolean  @default(false)
  capOverride Int?                              // null ⇒ use Settings.dailyOrderCap
  // ordersToday is DERIVED: count of Orders on this date (not a stored counter — avoids drift)
}

model Settings {                                // singleton (id = "singleton")
  id                   String @id @default("singleton")
  dailyOrderCap        Int    @default(0)        // DEMO/config; soft limit (§6.1, ARCH D1)
  capTolerance         Int    @default(0)        // optional hard ceiling = cap + tolerance (ARCH D1)
  laborRatePerHour     Int    @default(2000)     // ₸/person-hour — DEMO placeholder (§4 gate 2, §5.4)
  kitchenPassphraseHash String?                  // argon2/bcrypt; seeded from env (§1.2)
  pricingIsDemo        Boolean @default(true)    // §12.6 — blocks silent go-live
  telegramEnabled      Boolean @default(true)
}

model PurchaseLog {                              // recomputes Ingredient.costPerUnit (§8, Step 5)
  id           String     @id @default(cuid())
  ingredientId String
  ingredient   Ingredient @relation(fields: [ingredientId], references: [id])
  quantity     Float                             // units purchased
  totalCost    Int                               // ₸ paid
  createdAt    DateTime   @default(now())
  // On insert: recompute ingredient.costPerUnit (§4.3). Does NOT touch historical OrderItems.
}

model Exclusive {                                // exclusive-of-the-week (§5.2)
  id            String   @id @default(cuid())
  menuItemId    String   @unique
  menuItem      MenuItem @relation(fields: [menuItemId], references: [id])
  availableFrom DateTime
  availableUntil DateTime                         // auto-hide when now() > this (query filter, §5.2)
}
```

---

## §3. Customization UX & modifier system

Three modifier types drive the detail screen (`/menu/[sku]`), all with **live inline price recompute, no reload**:

1. **`VISUAL_GRID` — egg method.** Exactly **5 options**, each a **tappable/zoomable micro-photo** (not a radio label — the photo does the explaining). One is preselected by default. `priceDelta` shown **only when ≠ 0**. [RECONSTRUCTED 5 options — confirm names: e.g. Глазунья · Болтунья · Омлет · Пашот · В мешочек.]
2. **`TOGGLE` — removals**, e.g. "без сосиски" (remove sausage). On/off.
3. **`MULTI_TOGGLE` — add-ons**, e.g. авокадо, доп. яйцо, each `+{price}`.

**BASE_LOCKED ingredients** (`sour_cream`, `jam`, `bread_slice`, per brief) belong to the **recipe** and appear **only** inside the collapsible **"Что внутри"** text block — **never rendered as an interactive control** and **never wired to a `Modifier`** (§14.3). **Allergens are always visible** (not collapsed).

Detail CTA: **"+ Добавить в корзину {price} ₸"**. A **sticky cart bar** persists across navigation.

---

## §4. Pricing & COGS

### 4.1 Displayed price
`unitPrice = MenuItem.basePrice + Σ selected Modifier.priceDelta`. Line total `= unitPrice × quantity`. Order `total = Σ line totals`. (All prices **DEMO** until §12.6 resolved.)

### 4.2 `calcUnitCogs(menuItem, selectedModifiers)` [tested, brief §9]
```
cogs = Σ over recipe items: RecipeItem.quantity × Ingredient.costPerUnit   // INCLUDES BASE_LOCKED
     + Σ over selected modifiers with an ingredient: ingredientQty × costPerUnit
     − Σ over removal toggles: freed ingredient cost (if modeled)
```
- Must **include BASE_LOCKED** ingredients in the sum (explicit test, brief §9).
- If any contributing `costPerUnit` is `null` (see §4-gate below), COGS is **incomplete** — surface it, do not treat `null` as `0`.
- **Rounding rule [ASSUMED — makes the §9 "by hand" test deterministic]:** keep intermediate terms at full `Float` precision; **round only the final per-unit COGS** to a whole ₸ `Int` (round half-up). `lineCogs = round(unitCogs) × quantity`.

### 4.3 Cost recompute rule
On `PurchaseLog` insert, recompute `Ingredient.costPerUnit`. **Rule [ASSUMED]:** `costPerUnit = totalCost / quantity` of the **most recent** purchase (simplest; swap to weighted moving-average later if desired). This flips `null → real`, affecting **future** orders only.

### 4.4 Snapshot immutability (§14.4)
`OrderItem.unitCogs` / `lineCogs` are computed **once at order creation** and **never recomputed**. A later price/cost change must not touch historical orders. This is the §5/Step-5 STOP condition.

> **§4 BLOCKING GAPS (do not guess — brief §4):**
> 1. `sour_cream`, `bread_slice` `costPerUnit` = **`null`** (not 0, not guessed). Blocks accurate Номер 1 / Сырники COGS.
> 2. `laborRatePerHour` = **2000 (DEMO)** — confirm before it becomes "the real number."
> 3. **Номер 1 discrepancy:** ~785 ₸ computed vs ~896 ₸ on original sheet — **flag, do not silently pick one.**

---

## §5. Menu domain

### 5.1 Categories
Tabs on `/menu`. **Эксклюзив always first** (`sortOrder = 0`). Other categories [RECONSTRUCTED]: e.g. "Завтраки", "Сладкое" — confirm real set.

### 5.2 Exclusive-of-the-week
A `MenuItem` linked via `Exclusive` with `availableFrom` / `availableUntil`. **Auto-hide is a query filter** (`WHERE availableUntil > now()`) — item disappears from the customer view **without manual action** (tested, brief §9). Always sorts first when visible. First exclusive's content (name/photo/price/dates) is a **[content gap — brief §4 gate 4]**.

### 5.3 "Что внутри"
Collapsible composition block sourced from `MenuItem.description` + recipe (incl. BASE_LOCKED). Allergens rendered separately, **always visible**.

### 5.4 Hobby-budget line [RECONSTRUCTED]
An admin/analytics view estimating cost incl. labor at `laborRatePerHour` (DEMO 2000). Low-stakes for Phase 1; don't let the placeholder silently become real (§4 gate 2).

---

## §6. Order lifecycle & service rules

### 6.1 Cap & closed-day checks (on `POST /orders`, server-side, before success)
- **Closed-day — STRICT.** Resolve `ServiceDay` for `serviceDate`: **no row ⇒ open**; `isClosed = true ⇒ closed (reject)`; next calendar day defaults back to open with **zero manual action** (§14.1). A stale customer tab must be **rejected server-side** even if it loaded while open.
- **Cap — SOFT** [per `ARCHITECTURE_PROPOSAL` D1, PO decision]. `ordersToday` (derived count) vs effective cap (`ServiceDay.capOverride ?? Settings.dailyOrderCap`). Advisory: an off-by-one under concurrency is acceptable (one extra breakfast). **No strict transaction required.** *Optional* hard stop only at `cap + capTolerance`.
  > This consciously supersedes the brief's Step 3 "exactly-one-of-two" race requirement. Closed-day stays strict; only the numeric cap is soft.

### 6.2 Delivery types & conditional fields
Radio, **default none selected** (force explicit choice):
- **сосед (NEIGHBOR):** `neighborUnit` (apartment/door). [confirm fields]
- **коллега (COLLEAGUE):** `colleagueLoc` (floor/desk/office). [confirm fields]

### 6.3 Scheduling
`scheduledFor` = morning slot. **[OPEN — brief/spec gap]:** fixed slots vs free time entry (the one remaining open decision in `ARCHITECTURE_PROPOSAL §7`).

### 6.4 Order number
Human-friendly, **per-day sequence** [ASSUMED] e.g. `0701-03`. Unique.

### 6.5 Payment
**Перевод (TRANSFER) active.** **Kaspi QR visible but disabled** with "Скоро" (§12). Confirmation shows a **red reminder line** for transfer payment.

### 6.6 Status flow (kitchen)
`NEW → ACCEPTED → COOKING → READY → DELIVERED` (+ `CANCELLED`). **No customer-facing "ready" notification in Phase 1** (§10). Load indicator shows `ordersToday / cap`.

---

## §7. Telegram notification [template — match exactly]

Fires **on new order only**, **after DB commit** (a bot outage must not fail the order — `ARCHITECTURE_PROPOSAL` D2). **Blocked orders never reach this code path** — verify (brief §6).

Message template [⚠️ **PURE INVENTION — the least-grounded section in this spec.** The brief gives *no* content beyond "a BASE_LOCKED plating-reminder line exists." Rewrite this wholesale to match the real §7, don't just tweak it]:
```
🍳 Новый заказ #{orderNumber}
{deliveryType: 🏠 Сосед {neighborUnit} | 🏢 Коллега {colleagueLoc}}
Имя: {customerName}   Слот: {scheduledFor}

{for each item}
• {name} ×{qty} — {unitPrice} ₸
   {selected modifiers, one line}
{/for}

Итого: {total} ₸   Оплата: {Перевод|Kaspi}
Комментарий: {comment}

⚠️ Не забыть подать: сметана / джем / хлеб   ← BASE_LOCKED plating reminder line
```
The **BASE_LOCKED plating-reminder line** is required (brief §7 / Step 6 gate).

---

## §8. Admin surface

Minimal CRUD (brief Step 5):
- **MenuItem / Ingredient / Modifier** CRUD.
- **Recipe builder** (attach ingredients + quantities to a MenuItem).
- **Exclusive-of-the-week** set / replace (one active).
- **PurchaseLog** entry → recomputes `Ingredient.costPerUnit` (§4.3); flips `null → real`; **must not** alter historical `OrderItem` costs (§14.4 STOP).
- **Change passphrase** action (§1.2).
- Seed warning surface: list every ingredient with `costPerUnit = null` (Step 1 gate).

---

## §9. Testing requirements

| Test | Pass condition |
|---|---|
| `calcUnitCogs` incl. BASE_LOCKED | Matches manual calc for ≥2 dishes by hand |
| ServiceDay resolution | 3 explicit cases: no row→open, `false`→closed, rollover→open |
| **Closed-day server enforcement** | Stale tab (loaded while open) rejected after toggle → closed *(replaces the old strict cap-race test — cap is now soft, §6.1)* |
| Snapshot COGS immutability | Price change post-order doesn't touch old `OrderItem` |
| Exclusive auto-hide | Item disappears after `availableUntil` without manual action |
| Full e2e (Playwright) | browse → change egg method → add avocado → checkout as neighbor → confirm total incl. modifiers |

(Automated per brief §2; run in CI — `.github/workflows/ci.yml`.)

---

## §10. Scope

**In (Phase 1):** customer browse/order, 3 modifier types, cart, checkout (2 delivery types, transfer payment), soft cap + strict closed-day, kitchen queue + close-today, minimal admin CRUD + PurchaseLog, Telegram push, deploy.

**Out (Phase 1):** customer-facing "your order is ready" notifications (that's Drinkit's job, not ours) · Kaspi QR payment (visible+disabled) · reviews/ratings/audio testimonials · trending/hot labels · returning-customer recognition — all in `PRODUCT_BACKLOG.md`. Phase 2/3 work must not start.

---

## §11. Seed data [RECONSTRUCTED skeleton — values are DEMO/placeholder]

> Every price/cost here is **DEMO** (§12.6) or **`null`** where flagged. The seed script must **log a warning listing every `costPerUnit = null`** (Step 1 gate) and must **never invent** a price for `sour_cream` / `bread_slice`.

- **Ingredients** (name, unit, costPerUnit, flags):
  - `sour_cream` (Сметана, g, **`null`**, isBaseLocked=true, **isWholesale=false** ← brief Step 1 wording)
  - `bread_slice` (Хлеб, pc, **`null`**, isBaseLocked=true, **isWholesale=false** ← brief Step 1 wording)
  - `jam` (Джем, g, `DEMO`, isBaseLocked=true)
  - `egg` (Яйцо, pc, `DEMO`), `sausage` (Сосиска, pc, `DEMO`), `avocado` (Авокадо, pc, `DEMO`), … [complete from real data]
- **Categories:** Эксклюзив (0), Завтраки (1), … [confirm]
- **MenuItems:** `Номер 1` (basePrice **DEMO** — ⚠️ 785 vs 896 discrepancy, §4 gate 3), `Сырники` (uses sour_cream + bread — COGS incomplete until §4 gate 1 resolved), … [complete]
- **ModifierGroups:** egg-method `VISUAL_GRID` (5 photo options, one `isDefault`, deltas 0 unless a real delta is confirmed → then DEMO), removal `TOGGLE`, add-ons `MULTI_TOGGLE`.
- **Egg micro-photos:** 5 images, tappable/zoomable (§3, Drinkit pattern 4).
- **Settings singleton:** `dailyOrderCap` DEMO, `laborRatePerHour = 2000` DEMO, `pricingIsDemo = true`.

---

## §12. Copy & content

### 12.1 Edge-state copy [EXACT — do not improvise tone; none should read as an apology]
- **Closed:** `Сегодня закрыто, готовим завтра 🌅` (menu stays browsable, checkout CTA **disabled, not hidden**).
- **Cap reached:** `На сегодня заказы заполнены — приходите завтра 🌅`
- **Approaching cap (≤3 left):** `Осталось {N} завтрака на сегодня`

### 12.2 Payment reminder
Confirmation screen: **red** reminder line for transfer payment [exact wording TODO — confirm].

### 12.6 Pricing is DEMO
All menu prices are **explicitly DEMO / non-final**. `Settings.pricingIsDemo = true`. **Going live with demo prices is a conscious business decision (yours), not an agent default** — Step 7 must surface a go/no-go, not auto-launch.

---

## §13. Configuration & environment

Env vars (set in Vercel — `DEPLOYMENT.md` §0): `DATABASE_URL` (pooled), `DIRECT_URL`, `AUTH_COOKIE_SECRET`, `INITIAL_KITCHEN_PASSPHRASE`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`. Runtime-mutable business config lives in `Settings` (cap, labor rate, passphrase hash, demo flag), not env.

---

## §14. Invariants & known pitfalls (the STOP conditions)

- **§14.1 — Closed-today is a `ServiceDay` row keyed by date**, never a global boolean. Resolution: no row→open, `isClosed=true`→closed, rollover→open. (Most common agent shortcut; brief Step 4 STOP.)
- **§14.2 — Cap is SOFT** (advisory count), closed-day is STRICT. No serialized transaction required (PO override; supersedes the brief's hard-cap race requirement). Don't "fix" it back into a hard cap by mistake.
- **§14.3 — No BASE_LOCKED ingredient may be wired to a `Modifier`.** They live in recipe + "Что внутри" only. (Most likely architectural slip; brief Step 2 STOP.)
- **§14.4 — `OrderItem.unitCogs`/`lineCogs` are immutable after creation.** No code path recomputes historical COGS. (Brief Step 5 STOP.)

---

## §4/§12 gate summary (resolve or consciously accept before go-live — brief §4)

1. `sour_cream` + `bread_slice` cost — currently `null`.
2. Labor rate (₸/person-hour) — DEMO 2000.
3. Номер 1 ingredient list discrepancy — 785 vs 896 ₸.
4. First exclusive content — name/photo/price/dates.
5. Final pricing/menu — DEMO; go-live is a business call.

*(Reconstructed §-numbering matches the brief's cross-references where given; sections without explicit brief references are marked [RECONSTRUCTED]/[ASSUMED] and need your confirmation.)*
