# Architecture Proposal — "Завтраки от Айгерим"

**Status:** Draft for engineering review
**Companion to:** Technical Specification v2.1 (*what*) + Agent Build & Verification Brief (*how*)
**This document governs:** proposed *system design, stack, and hosting* — the decisions the brief and spec assume but don't pin. Each decision is marked **Proposed** (default we recommend) or **Open** (needs a human call). React to these; don't treat them as final.

---

## 1. Context & scale (read this first — it drives everything)

This is a **single-operator, hobby-scale app**: one cook (Aigerim), neighbors + colleagues ordering breakfast in a morning window, with a small daily cap.

Realistic load:
- **Orders/day:** single digits to low tens (bounded by `dailyOrderCap`).
- **Peak concurrency:** a handful of people in the same morning window.
- **Operators:** one kitchen user, one admin (you).

**Consequence — this inverts normal priorities:**

| Usually you optimize for… | Here you optimize for… |
|---|---|
| Throughput / horizontal scale | **Simplicity & near-zero ops** |
| Handling load spikes | **Correctness on one hot path** (the cap race) |
| Caching, CDNs, read replicas | **Low cost, low surface area** |

The only place concurrency matters is the **cap race at `remaining = 1`** (Brief Step 3 / §2 table) — a *correctness* problem, not a load problem. Everything else is plain CRUD. **Over-engineering is the primary risk here**; every moving part is something that can break on a Tuesday morning with nobody watching.

> Design goal: **boring, correct, cheap, near-zero ops** — explicitly *not* "scalable."

---

## 2. System design

Three surfaces over one database, one outbound integration.

```
 Customer (public, no login)     Kitchen (operator, auth)      Admin (you, auth)
        │                               │                            │
        └───────────────┬───────────────┴──────────────┬────────────┘
                        ▼                                ▼
            Next.js App Router  (route handlers / server actions)
                        │                                │
                        ▼                                ▼
                 Postgres (Prisma)                Telegram Bot API
                 - transactional cap check        (outbound, AFTER commit,
                 - ServiceDay = source of truth    must not fail the order)
                 - COGS snapshot on OrderItem
```

### 2.1 Core technical decisions

**D1 — Cap is a SOFT limit; no strict serialization needed. [Decision — PO override of Brief Step 3]**
The daily cap is **advisory, not a hard invariant**: if two orders arrive at the last slot and both succeed, Aigerim makes one extra set of breakfast — acceptable. So the cap check is a plain, **non-transactional count** (`ordersToday < cap` ⇒ allow). An off-by-one under concurrency is fine and expected.
- Still show the soft-state banners (approaching / full, §3 copy) — they're **guidance, not a lock**.
- *Optional* loose guardrail: hard-stop only at `cap + tolerance` (e.g. +2) if you ever want an absolute ceiling; skip if you trust the soft limit.
- **The closed-day check stays STRICT and server-enforced (see D4)** — "closed" means closed. Only the *numeric cap* softens.
*Why / note:* This consciously **overrides Brief Step 3's "money/trust bug" STOP**, which assumed a hard cap. Per the Brief's own philosophy (cap is a business rule, not a technical invariant), the PO has decided the *cap* is soft while *closed-day* stays hard. Recorded as a deliberate business call, not an agent shortcut — the one thing the Brief warns against is *silently* softening it, which this does not.

**D2 — Telegram fires after commit and never fails the order. [Proposed]**
The notification is sent *outside* the order transaction, after it commits. If the bot is down, the order still succeeds; the notification is logged/retried, not rolled back.
*Why:* Keeps the transaction short, and an outage of a third-party API must not lose a customer's order. (Brief §6 already requires blocked orders never reach this path — verify, don't assume.)

**D3 — Exclusive auto-hide is a query filter, not a cron job. [Proposed]**
The menu query filters `WHERE availableUntil > now()` (§5.2). No scheduler.
*Why:* "Item disappears without manual action" falls out of the query. One less moving part, no cron to misfire.

**D4 — `ServiceDay` keyed by date is the only source of truth for closed/cap. [Proposed, mandated by spec §14.1]**
No global boolean. "No row for a date ⇒ open"; "row with closed=true ⇒ closed"; "next day ⇒ open with zero manual action." Reopen-tomorrow is emergent, not scheduled.

**D5 — COGS is snapshotted onto `OrderItem` at creation. [Proposed, mandated by spec §14.4]**
Historical orders read their stored `unitCogs`/`lineCogs`; nothing recomputes them after creation. A later PurchaseLog changes future orders only.

**D6 — Validate the order payload server-side with Zod. [Proposed]**
Checkout has conditional fields per delivery type and a forced explicit сосед/коллега choice (§3 flow). Validate at the API boundary before the transaction.

---

## 3. Stack

The Build Brief already implies a coherent stack. We validate and keep it, with two notes.

| Layer | Choice | Status | Note |
|---|---|---|---|
| Framework | **Next.js (App Router)** | Proposed | Order POST as a route handler / server action so the cap check runs server-side. |
| ORM / DB | **Prisma + Postgres** | Proposed | `$transaction` + row lock covers the race. Needs a pooler on serverless (see §4). |
| Cart state | **Zustand + localStorage** | Proposed | Client-only cart until checkout; matches "no server cart" decision. |
| Validation | **Zod** | Proposed (add) | Order/checkout payload validation. |
| Notifications | **Telegram Bot API** | Proposed | Single outbound call; no framework needed. |
| E2E tests | **Playwright** | Proposed | Required by §2 (full order-flow e2e). |
| Repo layout | **Single Next.js app** (not a monorepo) | **Confirmed** | Chosen for manageability / dev-from-anywhere. If spec §1 genuinely needs a separate bot worker package, we split *that one thing* out later; not worth a monorepo up front. |
| Auth (kitchen/admin) | see §5 | **Open** | Not covered by the brief. Decision needed. |

---

## 4. Hosting — options & recommendation

The brief assumes **Vercel + managed Postgres**. That's the lowest-friction Next.js path, but at this scale a single always-on box is also viable. Honest comparison:

| Option | What it is | Pros | Cons | Best when |
|---|---|---|---|---|
| **Vercel + Neon/Supabase Postgres** *(brief default)* | Serverless Next.js + serverless Postgres | Zero-ops, push-to-deploy, free/cheap at this scale | Prisma+serverless needs a **pooler** (Neon/Supabase provide one); cold starts can nibble the ~5s Telegram SLA | You never want to think about servers |
| **Railway / Render** | One always-on Next.js container + managed PG | No cold starts, no pooling gymnastics, still managed | A few $/mo when idle | You want serverless-like ops without serverless gotchas |
| **Single VPS (Hetzner/DO)** | One small VM, Docker Compose | Cheapest (~$5/mo), simplest mental model, full control, no pool issues | You own patching/backups/uptime | Cost control or learning is itself a goal |
| **Supabase all-in** | Postgres + **built-in auth** + edge; Next.js on Vercel | Solves the kitchen/admin auth gap (§5) out of the box | Couples you to Supabase patterns | The auth gap is what's bugging you |

**Decision [Confirmed]:** **GitHub repo → Vercel + Neon Postgres.** Chosen against the stated priorities — manageable/dev-from-anywhere, cheap, failure-resistant, few-click updates, easy data pull/migration:

| Your requirement | How this stack meets it |
|---|---|
| Manageable, dev from another device | Single Next.js app on **GitHub** — clone anywhere. |
| Easy & cheap deploy | **Vercel** connects to the repo once; push = deploy. Free tier covers this scale. |
| Resistant to failures | Vercel **one-click rollback** + **preview deploys**; Neon **point-in-time restore** + **branching**. |
| Few-click updates & fixes | Push to `main` (or merge a PR preview) = deploy; broke it → one-click roll back. |
| Pulling data / migrating easily | Neon = plain Postgres: one connection string (psql/TablePlus/Prisma Studio), `prisma migrate deploy`, `pg_dump`; branch to rehearse migrations. |

*See `DEPLOYMENT.md` for the concrete runbook.* Railway/Supabase remain valid fallbacks (Supabase if you later want built-in auth), but Vercel+Neon best fits these exact requirements.

**Two gotchas to plan around regardless of choice:**
1. **Use a Postgres pooler with Prisma on serverless** (Neon/Supabase have one built in) — direct connections exhaust limits under serverless.
2. **Keep the Telegram call off the request's critical path** (D2) so a cold start or slow bot doesn't stall the order or blow the ~5s notification target.

---

## 5. Open decision: kitchen/admin auth (not in the brief)

The customer surface is intentionally loginless (сосед/коллега radio). But `/kitchen` and `/admin` must be protected, and the brief doesn't say how. At one-operator scale you do **not** need full user management. Options, simplest first:

| Approach | Effort | Notes |
|---|---|---|
| **Changeable shared passphrase + signed cookie** (middleware-gated routes) | Lowest | Fine for 2 trusted users; **rotatable at runtime** (see below). |
| **Magic link** (email/Telegram one-tap) | Low | No passwords; nice on a phone. |
| **Supabase Auth** | Medium | Free if you're already on Supabase; overkill otherwise. |

**Decision [Confirmed]:** **changeable shared passphrase + signed cookie** via Next.js middleware for Phase 1.

**Changeable, done right (so it doesn't need a redeploy to rotate):**
- Store an **argon2/bcrypt hash** of the passphrase in the DB (`Settings.kitchenPassphraseHash`), **not** the plaintext, and **not** a bare env var.
- **Seed** it on first boot from an env var (`INITIAL_KITCHEN_PASSPHRASE`) so there's a known first credential.
- Expose a minimal **"change passphrase"** action in admin (verify current → set new hash). Rotation is then a runtime action for you/Aigerim, no deploy.
- Gate `/kitchen` and `/admin` in middleware: valid signed cookie ⇒ pass; else redirect to a passphrase prompt. Cookie is httpOnly, signed with a server secret.
- One shared passphrase for both surfaces in Phase 1 is fine; split into two hashes only if kitchen vs. admin should differ.

---

## 6. What this proposal does *not* change

- It does not alter the data model, routes, or copy — those are the spec's job (v2.1 is authoritative for *what*).
- It does not touch the blocking gates in Brief §4 (sour_cream/bread_slice cost, labor rate, Номер 1 discrepancy, exclusive content, demo pricing) — those are business/content calls, unaffected by architecture.

---

## 7. Open decisions for the team (consolidated)

1. ~~Repo layout~~ — **Resolved:** single Next.js app on GitHub (§3).
2. ~~Hosting pick~~ — **Resolved:** Vercel + Neon Postgres (§4; runbook in `DEPLOYMENT.md`).
3. ~~Kitchen/admin auth~~ — **Resolved:** changeable DB-hashed passphrase + signed cookie (§5).
4. **Scheduled-for slots** — fixed morning windows or free time entry? (affects checkout model; confirm against spec) — *only remaining open item.*

---

## 8. Recommended next steps

1. Engineers review §2–§5 and resolve the four open decisions above.
2. Once hosting + repo layout are chosen, this becomes the basis for Brief Step 1 (scaffold + schema + seed).
3. Convert the resolved decisions into the `decisions/` ADR folder so the rationale travels with the code.
