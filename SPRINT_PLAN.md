# Sprint Plan — Phase 1 — "Завтраки от Айгерим"

**Status:** Draft for review
**Companion to:** Technical Spec v2.1 (*what*) · Agent Build & Verification Brief (*how*) · Architecture Proposal (*stack/hosting/design*)
**Model:** One sprint, agile, executed by an **agentic build loop** (Claude Code sessions). The Brief's 7 steps are the backlog; the Brief's acceptance gates are the Definition of Done per story.

---

## 1. Sprint goal

> **Ship a working, verified Phase-1 breakfast-ordering app** that Aigerim can run from her phone: neighbors/colleagues browse → customize → order within a daily cap, kitchen sees the queue and can close the day, admin manages menu/costs, and every new order pushes to Telegram — with the cap-race, closed-day, and COGS-snapshot correctness gates proven, not assumed.

**Not in this sprint:** Phase 2/3 work, customer-facing "ready" notifications, Kaspi payment (visible+disabled only), final/real pricing (demo is a conscious business call).

---

## 2. Team model (who does what)

Agile roles remapped to an agentic loop:

| Agile role | Who | Responsibility |
|---|---|---|
| **Product Owner** | You (Miras) | Owns priorities, resolves the §4 blocking gates, runs the manual QA script, makes the go-live business calls. |
| **Scrum Lead / Orchestrator** | Claude (lead session) | Decomposes stories, enforces phase order + STOP gates, routes work to agents, reports each step against its acceptance criteria. |
| **Dev team** | The agent roster (§3) | Builds each story in a scoped session/commit per the Brief's "not one mega-prompt" rule. |
| **QA (independent)** | Verification agent (§3) | Runs the §2 test protocol adversarially; must be a *different* session from the builder to avoid marking its own homework. |

---

## 3. Agent roster (the "dev team")

Scoped, one-per-concern — mirrors the Brief's "separate sessions per step." Each agent gets **only** the spec sections + brief steps it needs, plus the STOP conditions for its area.

| # | Agent | Owns (Brief steps) | Why it's its own agent |
|---|---|---|---|
| A0 | **Orchestrator / Lead** | all — sequencing & gates | Enforces phase order, refuses to let a STOP condition be "fixed later." |
| A1 | **Scaffold & Data** | Step 1 (repo, Prisma schema, seed) | Foundational; `costPerUnit = null` discipline is a hard gate. Blocks everyone. |
| A2 | **Backend / Domain** | Step 3 API, cap tx, `ServiceDay`, COGS | The correctness-critical core (cap race, snapshot immutability). Highest-risk code, deserves a focused owner. |
| A3 | **Customer UI** | Step 2 + customer half of Step 3 | Drinkit UX patterns, egg visual-grid, BASE_LOCKED-never-a-toggle grep gate. |
| A4 | **Ops UI + Auth** | Steps 4 & 5 + passphrase auth | Kitchen queue + admin CRUD + the changeable-passphrase gate; all operator-facing. |
| A5 | **Integrations** | Step 6 (Telegram) | Isolates the third-party call; verifies silent-when-closed. |
| A6 | **QA / Verification (adversarial)** | §2 protocol across all steps | Independent verifier: race test 5×, Playwright e2e, grep checks, snapshot test. Marks nobody's own homework. |
| A7 | **DevOps / Deploy** | Step 7 | Hosting, env secrets, pooler wiring, prod smoke test + go/no-go surfacing. |

**Leaner variant (if you want fewer sessions):** merge A3+A4 into one "App UI" agent and A5+A7 into one "Integrations & Deploy" agent → 4 builders + QA + lead. Keep **A6 (QA) independent** no matter how much you merge — that separation is the whole point of the Brief's gate discipline.

---

## 4. Backlog → sprint board (stories = Brief steps, DoD = Brief gates)

| Story | Agent | Depends on | Definition of Done (from Brief) |
|---|---|---|---|
| **S1** Scaffold + schema + seed | A1 | — | migrate clean; studio shows tables; seed warns on every `costPerUnit=null`; no invented prices. |
| **S2** Customer browse (no checkout) | A3 | S1 | every MenuItem renders; egg grid = 5 options w/ deltas; BASE_LOCKED **not** a toggle (grep the HTML). |
| **S3** Cart + checkout + order API | A2 (API) + A3 (UI) | S2 | order creates; **cap check is soft** (count-based, off-by-one OK — PO decision); **closed-day check is strict + server-enforced** before success. |
| **S4** Kitchen surface | A4 | S3 | closed-toggle writes `ServiceDay` by date; stale tab's order rejected server-side; next day auto-opens. |
| **S5** Admin CRUD | A4 | S1 (parallel to S4) | PurchaseLog flips `costPerUnit` null→real; **old order `unitCogs` does not change** (snapshot). |
| **S6** Telegram notification | A5 | S3 | message matches §7 exactly incl. BASE_LOCKED plating line; **no push from blocked orders**. |
| **S7** Deploy | A7 | S1–S6 green | Vercel/host + managed PG + secrets; prod smoke test; **go/no-go surfaced, not auto-launched**. |
| **QA** Verification protocol | A6 | rolling | §2 table green; **closed-day server-enforcement** test (stale tab rejected) replaces the old strict race test; e2e browse→modify→checkout→total. |

---

## 5. Timeline (one sprint, dependency-driven)

Wall-clock is short with agents, but the **sequencing and gates** are what matter. Three waves:

```
Wave 1 — Foundation (blocks all)
  S1  Scaffold & schema & seed ......... A1   → GATE: null-cost warning list surfaced
                                                    ↓ (everyone waits on green)
Wave 2 — Build (parallelize after S1)
  S2  Customer browse ................. A3   ┐
  S3  Cart+checkout+order API ......... A2+A3 ├─ run concurrently where deps allow
  S5  Admin CRUD ...................... A4   ┘   (S3 API unblocks S4 & S6)
  S4  Kitchen surface ................. A4   → after S3 API
  S6  Telegram ........................ A5   → after S3 API
   ↳ A6 QA verifies each story as it lands (closed-day server-enforcement on S3/S4 is the critical gate)

Wave 3 — Ship
  QA  Full §2 protocol + manual QA script (PO) → all green
  S7  Deploy .......................... A7   → GATE: go/no-go to PO (demo pricing + null-cost list)
```

**Critical path:** S1 → S3 (order flow + closed-day enforcement) → QA e2e → S7. Everything else parallelizes around it. *(Cap softened to advisory per PO — no longer a critical gate.)*

---

## 6. Ceremonies (adapted to the agentic loop)

| Ceremony | Agile form | Here |
|---|---|---|
| **Sprint planning** | Team estimates backlog | Lead decomposes Brief §1 into the S1–S7 stories above; PO confirms scope + resolves any pre-blocking §4 gates. |
| **Daily standup** | 3 questions | After **each step**, the owning agent reports **against its acceptance criteria** (Brief §1.4) — not "done." Lead relays blockers/gates to PO. |
| **Backlog refinement** | Mid-sprint | When a §4 gate blocks (e.g. sour_cream cost), Lead surfaces it to PO rather than guessing; story parks until resolved or explicitly accepted. |
| **Sprint review** | Demo to stakeholders | PO personally runs the **§2 manual QA script** (place real orders, toggle closed, log a purchase) before it's "live." |
| **Retro** | Improve process | Capture which STOP conditions actually triggered and why — feeds Phase 2 planning. |

---

## 7. Definition of Done (sprint-level, from Brief §2)

- [ ] All automated tests in Brief §2 table pass. *(Cap is soft per PO — the strict race test is dropped; **closed-day server-enforcement** test is required instead.)*
- [ ] Snapshot COGS immutability proven (price change post-order doesn't touch old `OrderItem`).
- [ ] `ServiceDay` resolution: 3 explicit cases (no row→open, false→closed, rollover→open).
- [ ] Full Playwright e2e: browse → egg method → add avocado → checkout as neighbor → correct total.
- [ ] Manual QA script completed **by PO personally**, not just an agent.
- [ ] Telegram tested end-to-end with a real order.
- [ ] Aigerim has walked the kitchen view once on her own phone.
- [ ] `costPerUnit=null` list empty **or** PO explicitly approved going live with it non-empty.
- [ ] Go-live gate list (Brief §5) explicitly resolved or accepted by PO.

---

## 8. Sprint risks (mostly the Brief's STOP conditions)

| Risk | Owner | Mitigation |
|---|---|---|
| ~~Cap race~~ — **softened to advisory by PO**; only guard is optional `cap+tolerance` ceiling | A2 | No strict tx needed; document the soft behavior so it isn't "fixed" back into a hard cap by mistake. |
| Closed-day NOT enforced server-side (stale tab slips through) | A2/A4 | **This is now the hard correctness gate**: stale-tab rejection test (two sessions, one already on /checkout before the toggle). |
| BASE_LOCKED ingredient wired to a Modifier | A3 | Grep rendered HTML in S2 DoD; A6 re-checks. |
| "Closed today" as a global boolean, not `ServiceDay` row | A4 | DoD asserts date-keyed row; stale-tab rejection test. |
| Retroactive COGS recompute | A2/A4 | Snapshot test on an order placed *before* a PurchaseLog. |
| Agent invents a missing price to "unblock" itself | A0/A1 | Hard STOP → surface to PO; never write a placeholder number. |
| Demo pricing ships silently | A7/A0 | Go/no-go surfaced to PO at deploy; not auto-launched. |
