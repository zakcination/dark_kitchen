# Deployment & Ops Runbook — "Завтраки от Айгерим"

**Stack:** single Next.js app on **GitHub** → **Vercel** (app) + **Neon** (Postgres).
**Goals this setup serves:** manageable / dev-from-anywhere · cheap · failure-resistant · few-click updates · easy data pull & migration.

> Everything below is doable from any device with a browser + git. No servers to patch.

---

## 0. One-time setup (≈15 min, mostly clicks)

1. **GitHub** — create a repo (e.g. `iqo-breakfast`), push this project to it (§ "First push" below).
2. **Neon** ([neon.tech](https://neon.tech)) — new project → copy **two** connection strings:
   - **Pooled** (has `-pooler` in host) → app runtime.
   - **Direct** (no `-pooler`) → migrations.
3. **Vercel** ([vercel.com](https://vercel.com)) — "Add New → Project" → import the GitHub repo → framework auto-detected as Next.js.
4. **Set env vars in Vercel** (Project → Settings → Environment Variables):
   | Var | Value |
   |---|---|
   | `DATABASE_URL` | Neon **pooled** string + `?pgbouncer=true&connection_limit=1` |
   | `DIRECT_URL` | Neon **direct** string (Prisma uses this for migrations) |
   | `AUTH_COOKIE_SECRET` | a long random string (signs the kitchen/admin cookie) |
   | `INITIAL_KITCHEN_PASSPHRASE` | first passphrase; rotated later from admin, no redeploy |
   | `TELEGRAM_BOT_TOKEN` | from BotFather |
   | `TELEGRAM_CHAT_ID` | operator's chat/channel id |
5. **Deploy.** Vercel builds on every push to `main` automatically from here on.

Prisma datasource block that makes the pooler/migration split work:
```prisma
datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")   // pooled — app queries
  directUrl = env("DIRECT_URL")     // direct — migrations
}
```

---

## 1. Dev from another device

```bash
git clone git@github.com:<you>/iqo-breakfast.git
cd iqo-breakfast
npm install
cp .env.example .env          # fill with a Neon dev/branch string (see §4)
npx prisma migrate dev
npm run dev
```
That's the whole onboarding on a new machine. State lives in Neon + Vercel, not on the laptop.

---

## 2. Few-click updates & fixes (the normal loop)

**Small fix, confident:**
```bash
git add -A && git commit -m "fix: …" && git push   # → Vercel auto-deploys main
```

**Anything non-trivial — use a preview (safer):**
```bash
git checkout -b fix/whatever
# …change…
git commit -am "…" && git push -u origin fix/whatever
```
Open a PR → **Vercel comments a preview URL** → click it, verify → **merge** → production deploys.

**Broke production?** Vercel dashboard → Deployments → pick the last good one → **"Promote to Production"**. One click, instant. No rebuild.

---

## 2a. CI/CD pipeline

**Split of duties:** GitHub Actions = **CI** (the gates) · Vercel = **CD** (the deploy). A push can't reach production unless the gates pass.

- **CI** lives at `.github/workflows/ci.yml` — runs on every PR and every push to `main`. It spins up a throwaway Postgres, runs migrations, then the Brief §2 gates (COGS calc · ServiceDay resolution · snapshot immutability · Playwright e2e) + build. Every step is `--if-present`, so it's **safe to commit now** and lights up automatically as S1+ add the npm scripts.
- **Enforce it:** GitHub → repo **Settings → Branches → protect `main`** → require the **`verify`** check before merge. Now nothing red merges.
- **CD:** on merge to `main`, **Vercel** builds & deploys (`prisma migrate deploy` via `vercel-build`, §4). Preview deploys run per-PR alongside CI.

```
PR opened ─► GitHub Actions CI (gates) ─┐
         └► Vercel preview deploy ───────┤
                                         ▼
                     green + review ──► merge to main
                                         ▼
                     Vercel production deploy (migrate + build)
```

---

## 3. Failure resistance (what protects you)

| Layer | Protection | How to use it |
|---|---|---|
| App | Instant rollback | Vercel → Deployments → Promote previous. |
| App | Preview per PR | Test on a real URL before it touches prod. |
| DB | Point-in-time restore | Neon → Restore → pick a timestamp (before the bad migration/delete). |
| DB | Branching | Neon → create branch from prod → test → discard or promote. |
| Config | No secrets in git | All secrets in Vercel/Neon dashboards; `.env` is gitignored. |

---

## 4. Migrations (safe path)

**Rehearse on a branch first** (this is the failure-resistant habit):
1. Neon → **create a branch** off `main` (instant copy of prod data).
2. Point `DIRECT_URL` at the branch → `npx prisma migrate dev` → verify.
3. Happy → merge the migration to `main`; CI/Vercel runs `prisma migrate deploy` on deploy.

**Production migration** runs automatically via the build step (add to `package.json`):
```json
"scripts": { "vercel-build": "prisma migrate deploy && next build" }
```
`migrate deploy` only applies committed migrations — never generates or prompts. Safe in CI.

---

## 5. Pulling data / inspecting prod

Neon is plain Postgres — everything just works with the connection string:

```bash
# Browse in a GUI
npx prisma studio                      # against whichever DB your .env points to

# Full logical backup / pull
pg_dump "$DIRECT_URL" > backup_$(date +%F).sql     # (run locally; date is your shell's)

# Ad-hoc query
psql "$DIRECT_URL" -c "select count(*) from \"Order\" where \"createdAt\"::date = current_date;"
```
Use **TablePlus / DBeaver** with the same string for a desktop GUI. To pull prod data into local without risk, **branch prod in Neon** and point local at the branch.

---

## 6. Telegram bot setup

1. Talk to **@BotFather** → `/newbot` → get `TELEGRAM_BOT_TOKEN`.
2. Get the operator chat id (message the bot, then read `getUpdates`, or use `@userinfobot`).
3. Put both in Vercel env vars. The order handler sends **after commit** (see Architecture D2) so a bot outage never loses an order.

---

## 7. Cost sketch (this scale)

| Service | Tier | Cost |
|---|---|---|
| GitHub | Free (private repos included) | $0 |
| Vercel | Hobby | $0 |
| Neon | Free (0.5 GB, autosuspend) | $0 |

Realistically **$0/mo** for Phase 1; upgrade only if you outgrow the free limits (you won't, at one-cook scale).

---

## 8. First push (bootstrap the remote)

```bash
# from the project root, once the repo exists on GitHub:
git add -A
git commit -m "chore: planning docs + repo scaffold"
git branch -M main
git remote add origin git@github.com:<you>/iqo-breakfast.git
git push -u origin main
```
(The local repo + `.gitignore` are already initialized — see the repo root.)
