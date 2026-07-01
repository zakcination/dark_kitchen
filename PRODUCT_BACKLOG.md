# Product Backlog — Post–Phase 1 (pull-when-needed)

**Status:** Groomed backlog for future phases. **Nothing here is in Phase 1 scope.**
**How to use:** each epic is self-contained and pullable when you want it. They're ordered by dependency (E1 enables most of the rest), but you can cherry-pick. Each item lists *goal · trigger/UX · scope · data-model delta · dependencies · risks · effort (S/M/L)*. Reconcile every data-model delta against **Technical Spec v2.1** before building.

> Design stance for all of these: **rule-based and simple first, at one-cook scale.** No ML, no heavy infra until something proves it's needed.

---

## E1 — Returning-customer recognition & order history  *(enabler for E2/E3/E5)*
**Goal:** know when a customer comes back, so we can prompt them (review, or "try something new").

- **Recognition mechanism — decision:** issue a **first-party anonymous token** (httpOnly-adjacent cookie + localStorage mirror) on first visit; persist it on the `Order`. **Prefer this over device/IP.** Reasons: IP is unreliable (building NAT, dynamic mobile IPs) and fingerprinting is fragile + privacy-invasive. Optionally store a coarse IP/UA **hint** as a *secondary* signal only (recover the token if cleared), never as the primary key.
- **Trigger/UX:** on a visit where the token matches prior orders → the app knows they're a returning customer (drives E2/E5 prompts). Silent; no login.
- **Scope:** token issue/rotate, attach to order, "your past orders" read path. No accounts.
- **Data-model delta:** `Customer` (id, anonToken, firstSeen, lastSeen, optional ipHint/uaHint) — or just a `customerToken` column on `Order` if you want to avoid a table initially. `Order.customerToken` FK.
- **Dependencies:** Phase 1 orders shipped.
- **Risks/notes:** token cleared = looks like new customer (acceptable). **Privacy:** it's an anonymous local id, but document it (even neighbors deserve a one-line "we remember your device to show your orders"). Make it forgettable (clear-token action).
- **Effort:** **M**

---

## E2 — Reviews & star ratings (text)  *(the "stars next to breakfasts" ask)*
**Goal:** collect ratings/reviews; show a star average next to each breakfast.

- **Trigger/UX:** returning customer (E1) with a completed order is asked to rate the item(s) they ordered — 1–5 stars + optional short text. Stars render on menu cards + detail.
- **Scope:** submit review, **owner moderation gate** (approve before public), aggregate + display.
- **Data-model delta:** `Review` (id, customerToken, menuItemId, orderId, rating 1–5, text?, lang, status: pending|approved|rejected, createdAt). Denormalized `MenuItem.avgRating` + `ratingCount`, **recomputed on each approved review** (unlike COGS, these *are* meant to update — keep them out of the order snapshot).
- **Dependencies:** **E1** (know who's reviewing; one review per order-item).
- **Risks/notes:** moderation before display (avoid a bad first review tanking a dish publicly); prevent double-rating the same order-item; decide whether ratings are public or owner-only at first. This is the "stars" ask — parked here per your call.
- **Effort:** **M**

---

## E3 — Audio testimonials (KZ / RU / ENG)
**Goal:** let customers leave a spoken testimonial in their language.

- **Trigger/UX:** on the review prompt (E2), offer "record audio" as an alternative to text; language picker KZ/RU/ENG (default from UI locale).
- **Scope:** in-browser record → upload → **object storage** (Vercel Blob / Supabase Storage / S3), **not** Postgres blobs. Owner moderation before public. *Optional:* transcription (Whisper API) for a text preview + searchability + accessibility.
- **Data-model delta:** extend `Review` with `audioUrl`, `audioDurationSec`, `transcript?`, `lang`. Storage bucket + signed-URL access.
- **Dependencies:** **E2** (shares the review pipeline + moderation), object storage provisioned.
- **Risks/notes:** file-size/duration caps; audio moderation is manual (listen before publish); storage cost (trivial at this volume); consent to publish voice is explicit. Transcription is a nice-to-have, not required to ship.
- **Effort:** **L** (record/upload/storage/moderation); +**S** if adding transcription.

---

## E4 — Menu merchandising labels (Trending / Hot / New)
**Goal:** badges on menu items to draw attention.

- **Two distinct kinds — keep them separate:**
  - **Editorial badges (manual):** `Hot`, `New`, `Chef's pick` — admin toggles them. Fast to ship, full control.
  - **Computed badge (data-driven):** `Trending` — derived from order volume in a recent window (e.g. top-N by orders in last 7 days, above a threshold). Compute at query time or a cheap cached aggregate; no cron needed at this scale.
- **Trigger/UX:** badge chip on menu card; `Trending` auto-appears/disappears, `Hot`/`New` are manual.
- **Scope:** manual badge CRUD in admin; trending query + threshold config.
- **Data-model delta:** `MenuItem.badges` (manual set) + a derived trending flag computed from `OrderItem` aggregates. `Settings.trendingWindowDays`, `trendingMinOrders`.
- **Dependencies:** Phase 1 menu + orders (for the trending signal). Independent of E1–E3 — **can be pulled early/standalone.**
- **Risks/notes:** define the trending window/threshold so a 2-order day doesn't make everything "trending." Don't let manual + computed badges stack into clutter (cap visible badges per card).
- **Effort:** **S** (manual badges) / **M** (with computed trending).

---

## E5 — "Try something new" suggestions on return
**Goal:** when a recognized customer returns, suggest a position they haven't ordered.

- **Trigger/UX:** returning customer (E1) sees a gentle suggestion — the exclusive-of-week, a `Trending`/`Hot` item (E4), or something not in their order history.
- **Scope:** **rule-based** suggestion (not-yet-ordered ∪ trending ∪ exclusive), shown as a single card/nudge. No recommender model.
- **Data-model delta:** none new — reads `Order` history (E1) + badges (E4).
- **Dependencies:** **E1** (history); nicer with **E4** (trending). 
- **Risks/notes:** keep it one calm nudge, not a pushy upsell (matches the app's tone). Fall back gracefully for brand-new customers (show exclusive/trending).
- **Effort:** **S**

---

## Suggested phase order & dependency graph

```
Phase 1 (now) ──────────────► orders + menu exist
        │
        ├─ E4  Labels (Trending/Hot/New) ......... standalone, pull anytime      [S–M]
        │
        └─ E1  Returning-customer recognition .... enabler                        [M]
               ├─ E2  Reviews + star ratings ...... needs E1                      [M]
               │      └─ E3  Audio testimonials ... needs E2                      [L]
               └─ E5  "Try something new" ......... needs E1 (+E4 nice)           [S]
```

**Recommended pull order when you're ready:** **E4** (quick visible win, no deps) → **E1** (unlocks the rest) → **E2** (stars — your parked ask) → **E5** (cheap once E1 exists) → **E3** (biggest, do when audio is genuinely wanted).

**Cross-cutting decisions locked here (so they don't get re-litigated per epic):**
1. **Recognition = first-party anonymous token**, not device/IP. IP/UA only as a weak recovery hint.
2. **Everything user-generated is owner-moderated** before public (text + audio).
3. **Audio → object storage**, never DB blobs; transcription optional.
4. **Trending = computed** (windowed order volume); **Hot/New = manual editorial**. Never conflate.
5. **Rating aggregates recompute** on new approved reviews (explicitly *not* snapshotted — different rule from order COGS).
