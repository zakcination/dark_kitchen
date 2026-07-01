# Завтраки от Айгерим

Phase-1 breakfast-ordering app for a single cook: neighbors/colleagues browse → customize → order within a daily cap; kitchen manages the queue and can close the day; admin manages menu/costs; new orders push to Telegram.

## Stack
Single **Next.js** app · **Prisma** + **Postgres (Neon)** · **Zustand** cart · **Telegram** notifications · **Playwright** e2e.
Hosted on **Vercel** + **Neon**. Deploy = push to `main`.

## Planning docs (read in this order)
1. **`AGENT_BUILD_BRIEF.md`** — *how* to build it: ordered steps, acceptance gates, STOP conditions, verification protocol.
2. **`ARCHITECTURE_PROPOSAL.md`** — system design, stack, hosting, auth (decisions + rationale).
3. **`SPRINT_PLAN.md`** — one-sprint agile plan: agent roster, backlog, timeline, DoD.
4. **`DEPLOYMENT.md`** — deploy/ops runbook: setup, updates, rollback, migrations, data pull.
5. **`PRODUCT_BACKLOG.md`** — post–Phase-1, pull-when-needed epics: returning-customer recognition, reviews + star ratings, audio testimonials (KZ/RU/ENG), Trending/Hot labels, "try something new" suggestions.

> Technical Spec v2.1 (authoritative for *what* — schema/routes/copy) is referenced throughout but lives outside this repo; add it before starting build Step 1.

## Local dev
```bash
npm install
cp .env.example .env      # fill Neon connection strings + secrets
npx prisma migrate dev
npm run dev
```
See `DEPLOYMENT.md` for full setup and the update/rollback/migration workflow.

## Status
Planning complete. Build not started — Phase 1 Step 1 (scaffold + schema + seed) is next; see `SPRINT_PLAN.md` §4.
