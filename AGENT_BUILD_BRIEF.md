# Agent Build & Verification Brief — "Завтраки от Айгерим"
**Companion to:** Technical Specification v2.1 (the schema/routes/logic doc — authoritative for *what*)
**This document governs:** *how* the agentic loop should build it, *when it must stop and ask instead of guessing*, *how to verify each step*, and the UX flow with Drinkit reference notes.

---

## 0. How to feed this to an agentic coding loop

1. Give the agent **both documents together**: spec v2.1 (architecture/data model/copy) + this brief (process/gates/tests).
2. Tell the agent explicitly: **"Follow §1 of this brief as your task order. Do not reorder phases. Stop at every gate in §4 before proceeding."**
3. If you're using Claude Code: run this as a sequence of separate sessions/commits per step in §1, not one mega-prompt. A single giant prompt makes it harder to catch a wrong turn before it compounds across the whole schema.
4. After each step, the agent should report against the **acceptance criteria** in §2 before moving to the next step — not just say "done."

---

## 1. Build Process — ordered task graph (Phase 1 only; do not start Phase 2/3 work)

Each step lists: deliverable → acceptance gate → stop condition.

### Step 1 — Scaffold + schema + seed
- **Deliverable:** Next.js monorepo per §1 of spec; Prisma schema from §2 migrated; seed script from §11 run, with `sour_cream` and `bread_slice` ingredients inserted with `costPerUnit = null` (NOT 0, NOT a guessed number) and flagged `isWholesale: false`.
- **Acceptance gate:** `prisma migrate dev` runs clean; `prisma studio` shows all tables; seed script logs a warning listing every ingredient with `costPerUnit = null`.
- **STOP CONDITION:** if the agent finds itself inventing a price for sour_cream or bread_slice anywhere — in seed data, in a test fixture, in a comment — it must stop and flag it instead of writing a number. A wrong placeholder that silently becomes "the price" is worse than a visible gap.

### Step 2 — Customer surface: browse only (no checkout yet)
- **Deliverable:** `/`, `/menu`, `/menu/[sku]` — cards, category tabs, detail view with modifiers, live price recompute. No cart persistence, no checkout.
- **Acceptance gate:** every MenuItem in seed renders; egg-method visual_grid shows 5 options with correct price deltas; BASE_LOCKED ingredients (sour cream, jam, bread) are **not** rendered as toggles anywhere on this surface — grep the rendered HTML for their ingredient names; they should only appear inside the "Что внутри" text block, never as an interactive control.
- **STOP CONDITION:** if a BASE_LOCKED ingredient ends up wired to a Modifier by accident, stop — this is the single most likely architectural slip per §14.3 of the spec.

### Step 3 — Cart + checkout + order creation (cap & closed-day enforcement)
- **Deliverable:** cart (Zustand + localStorage), checkout form (two delivery types), `POST /orders` with **transactional** cap check and closed-day check.
- **Acceptance gate:** run the concrete race test below before claiming this step done:
  ```
  Set ServiceDay cap to 1 for today (or Settings.dailyOrderCap=1 with no orders yet).
  Fire two POST /orders concurrently (Promise.all, not sequential).
  Exactly one must succeed (201), the other must fail (409 or similar) — not both succeed, not both fail.
  ```
- **STOP CONDITION:** if the cap check and the insert are not in the same DB transaction, stop and rewrite — do not "fix it later," this is a money/trust bug, not a polish item.

### Step 4 — Kitchen surface
- **Deliverable:** `/kitchen` queue, status buttons, load indicator (`ordersToday/cap`), one-tap closed-today toggle (writes to `ServiceDay`, not a global `Settings` field).
- **Acceptance gate:** toggle closed → confirm a stale customer tab's `POST /orders` is rejected server-side (open two browser sessions, one already on `/checkout` before the toggle flips) → toggle reopens same day → next calendar day defaults back to open with zero manual action.
- **STOP CONDITION:** if "closed today" is implemented as anything other than a row in `ServiceDay` keyed by date, stop — this exact mistake is called out in §14.1 of the spec because it's the most common agent shortcut (global boolean is simpler to write, but reintroduces the guilt/forgetting problem the whole feature exists to prevent).

### Step 5 — Admin: minimal CRUD
- **Deliverable:** MenuItem/Ingredient/Modifier CRUD, recipe builder, exclusive-of-the-week set/replace, PurchaseLog entry that recomputes `costPerUnit`.
- **Acceptance gate:** logging a PurchaseLog for sour_cream or bread_slice updates `costPerUnit` from `null` to a real number, and a previously-placed test order's `unitCogs` does **not** change retroactively (snapshot rule, §14.4).
- **STOP CONDITION:** if any code path recalculates `OrderItem.unitCogs` or `lineCogs` after order creation, stop — historical orders must be immutable cost-wise.

### Step 6 — Telegram notification
- **Deliverable:** push on new order per §7 template; **silent when closed** (no notification fires from blocked orders, since blocked orders never reach this code path — verify that, don't assume it).
- **Acceptance gate:** trigger a real order, confirm message format matches §7 exactly including the BASE_LOCKED plating reminders line.

### Step 7 — Deploy
- **Deliverable:** Vercel deploy, managed Postgres, env secrets set, smoke test against production URL.
- **STOP CONDITION:** do not deploy if Step 1's "costPerUnit = null" warning list is non-empty **and** Settings still has demo pricing from §11 marked "DEMO/non-final" — surface this to you explicitly as a go/no-go question, don't auto-launch.

---

## 2. Verification & Testing Protocol

### Automated (per spec §9 — agent runs these, not optional)
| Test | Maps to | Pass condition |
|---|---|---|
| `calcUnitCogs` incl. BASE_LOCKED | §9 | Matches manual calc for at least 2 dishes by hand |
| ServiceDay resolution (no row→open, false→closed, rollover→open) | §14.1 | 3 explicit test cases, not "should work" |
| Cap race (concurrent checkout at remaining=1) | Step 3 above | Exactly 1 of 2 succeeds, repeatable 5x without flake |
| Snapshot COGS immutability | Step 5 above | Price change post-order doesn't touch old `OrderItem` |
| Exclusive auto-hide after `availableUntil` | §5.2 | Item disappears from customer view without manual action |
| Full e2e order flow | §9 | Playwright: browse → modify egg method → add avocado → checkout as neighbor → confirm screen shows correct total incl. modifiers |

### Manual QA script (you run this before telling Aigerim it's live)
1. Place a real order as a neighbor with a non-default egg method and one add-on. Confirm the price on the confirmation screen matches what you'd compute by hand.
2. Place a second order as a colleague. Confirm Telegram message arrives within ~5s and the composition line is correct.
3. Toggle "closed today" from the kitchen view on your phone. Try to place a third order from a different device. Confirm it's blocked with the calm banner copy, not an error page.
4. Reopen. Confirm the third order now goes through.
5. In admin, log a sour_cream purchase. Confirm a syrniki order placed *before* this still shows the old (null/estimated) cost, and one placed *after* shows the new cost.

### Definition of Done (Phase 1)
- All automated tests in the table above pass, including the cap race test run 5x.
- Manual QA script completed once by you personally, not just by the agent.
- `costPerUnit = null` list is either empty, or you've explicitly approved going live with it non-empty (this is a business decision, not a technical one — don't let the agent decide it).

---

## 3. UX Flow with Drinkit Reference Notes

**Caveat up front:** I don't have pixel-level screenshots of Drinkit's current UI to copy from, and wouldn't reproduce its exact screens even if I did. What follows is pattern-level, based on verified product behavior (order customization, order-ahead with ready notification, per-item comment field, combo customization with image zoom). Pull up the live app yourself for exact spacing/type/motion — that's a 5-minute reference session, not something worth guessing at secondhand.

### Pattern 1 — Composition customization → maps to your egg-method visual grid
Drinkit lets a customer change a drink's composition (stronger/weaker, hot/iced, dairy swap) directly on the product screen before adding to cart, with the price updating live. Your egg-method `visual_grid` (§3 of spec) is the same interaction shape: a default selection, visible deltas only when ≠0, live recompute. Build it exactly like a drink customizer, not like a generic radio-button form — the photos doing the explaining (not labels) is the actual UX lesson here, not the grid layout itself.

### Pattern 2 — Order ahead + "we'll tell you when it's ready"
Drinkit's core loop is: order before you arrive, get notified when ready, skip the line. Your equivalent is `scheduledFor` (the morning slot) + the Telegram push to the *operator*, not the customer — direction is reversed because you have one cook, not a counter. Worth being deliberate about: don't accidentally build customer-facing "your order is ready" notifications in Phase 1 — that's Drinkit's job, not yours, and it's not in scope per §10.

### Pattern 3 — Per-order comment field
This was explicitly something Drinkit users asked for and didn't have ("не хватает... комментарий к заказу, например, добавить поменьше сиропа") before it was added. You already have `comment` on `Order` in §2 of the spec — keep it. Make sure it's visible and not buried; it's a known gap users notice when it's missing.

### Pattern 4 — Combo/product image interaction
Drinkit's combo builder uses image zoom/smooth interaction on the product card to make customization feel tactile rather than form-like. Translate this loosely as: your egg micro-photos (§11 seed) should be tappable/zoomable on mobile, not tiny fixed thumbnails the user has to squint at — that's the actual functional requirement, independent of exact animation.

### Screen-by-screen flow (Customer surface, Phase 1 scope only)
```
Landing (/)
  → "Меню" CTA
Menu (/menu)
  → category tabs, Эксклюзив always first
  → tap card → Detail (modal on mobile, full route on desktop)
Detail (/menu/[sku])
  → visual_grid egg method (default preselected)
  → toggle: remove sausage
  → multi_toggle: add-ons
  → live price updates inline, no page reload
  → "Что внутри" collapsible, allergens always visible (not collapsed)
  → CTA "+ Добавить в корзину {price} ₸"
  → sticky cart bar appears bottom, persists across nav
Cart (/cart)
  → line items with modifier summary in one line each
  → qty stepper, remove
  → "Оформить заказ" CTA
Checkout (/checkout)
  → radio: сосед / коллега (exactly one, default none selected — force explicit choice)
  → conditional fields per type
  → payment: Перевод active, Kaspi QR visible+disabled with "Скоро"
  → submit → server validates cap+closed BEFORE showing success
Confirmation (/order/[orderNumber])
  → order number, slot time, total
  → red reminder line for transfer payment
  → "Вернуться в меню"
```

### Closed/cap edge states — exact copy to use (don't let the agent improvise tone here)
- Closed: **"Сегодня закрыто, готовим завтра 🌅"** — menu stays browsable, checkout CTA disabled, not hidden.
- Cap reached: **"На сегодня заказы заполнены — приходите завтра 🌅"**
- Approaching cap (≤3 left): **"Осталось {N} завтрака на сегодня"**
- None of these should read as an apology. If the agent generates alternate copy, check it against this rule before accepting it.

---

## 4. Master list of blocking gates (do not resolve these by guessing — ask first)

1. `sour_cream` and `bread_slice` cost — blocks accurate Номер 1 / Сырники COGS.
2. Labor rate confirmation (₸/person-hour) — currently a placeholder (2000), affects the hobby-budget line in §5.4. Low-stakes for Phase 1 launch, but don't let it quietly become "the real number" without you confirming it.
3. Номер 1 ingredient list discrepancy (~785 ₸ computed vs ~896 ₸ on the original sheet) — agent should flag the gap, not silently pick one.
4. First exclusive-of-the-week content (name/photo/price/dates) — this is a content decision, not a technical one.
5. Final pricing/menu — explicitly DEMO per §12.6. Going live with demo prices is a business call you make consciously, not a default the agent should ship.

---

## 5. Go-live checklist (Phase 1)

- [ ] All automated tests pass (§2 table)
- [ ] Manual QA script run by you (§2)
- [ ] Gate list in §4 explicitly resolved or explicitly accepted as-is by you
- [ ] Telegram bot tested with a real order end to end
- [ ] Operator (Aigerim) has walked through kitchen view once on her own phone
