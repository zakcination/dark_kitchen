# VeoSee / Neuroplace clone — providers, pricing, business model

Target to replicate: **@VeoSeeBot** (Telegram) + **neuroplace.ai** (web app). Tagline: "Все топовые нейросети в одном месте по одной подписке" — a multi-model GenAI aggregator for the RU market, sold as credit packs.

---

## 1. What they actually run

### Catalog (from neuroplace.ai, Jul 2026)

| Category | Models offered |
|---|---|
| Image | Nano Banana 2 / Pro, Seedream 4.5 / 5, GPT Image 1.5, Imagen 4, Ideogram V3, Flux Kontext, Qwen, Midjourney, Topaz Upscale |
| Video | Veo 3.1, Sora 2, Kling O3 / V3 Standard / Pro, Runway, Seedance (+ motion control) |
| Text | GPT 5.4, Claude Opus 4.6, Gemini 3.1 Pro |
| Audio | Suno V4–V5, ElevenLabs TTS Turbo |
| Avatars | HeyGen Avatar4, Kling Avatar Standard |

Two surfaces, one backend: the TG bot is the acquisition/habit surface (zero registration friction, push notifications), the web app is the power-user surface (galleries, pro controls, higher checks, SEO landing pages per model).

### Their pricing (neuroplace.ai/pricing)

| Plan | Price | Credits | ≈Images | ≈Videos | Referral bonus |
|---|---|---|---|---|---|
| Start | $7.50 | 100 | ~200 | ~16 | 5% |
| Middle | $14 | 250 | ~400 | ~33 | 10% |
| Pro | $32 | 500 | ~1,000 | ~82 | 15% |
| Creator ("most popular") | $57 | 1,000 | ~2,000 | ~200 | 20% |
| ULTRA Pro | $95 | 2,000 | ~10,000 | ~500+ | 30% |
| Unlimited | $165 | 3,000 | ~12,000+ | ~700+ | 30% |

Implied rates: **$0.055–0.075 per credit**, image ≈ 0.5 credit (~$0.03–0.04), video ≈ 5–6 credits (~$0.30–0.45, clearly the *cheapest* video models — premium Veo/Sora certainly burn more credits per run).

### How the model makes money (the parts that matter to copy)

1. **Credit packs, not flat subscription.** Margin is per-generation; unused credits (breakage) are pure profit; heavy users self-select into bigger packs.
2. **"Unlimited" only on cheap models.** ULTRA/Unlimited tiers grant unlimited access *only* to models costing $0.01–0.06/generation (Gemini Flash, Nano Banana, Seedream, Qwen, Flux). It's a marketing hook with a capped real cost. Premium video always stays metered.
3. **Loss-leader premium video.** Veo/Sora at near-cost pulls users in; profit is made on the 80% of usage that lands on cheap image models.
4. **Referral ladder (5→30%)** doubles as retention and as a zero-CAC affiliate motor — standard for the TG bot ecosystem.
5. **One catalog, one wallet.** Adding a new hyped model is a marketing event with ~zero engineering cost once the aggregator plumbing exists.

---

## 2. Providers

### Option A — API aggregators (start here)

One integration, per-output pricing, no enterprise contracts, new models appear within days of release. This is almost certainly what Neuroplace itself does.

| Provider | What it gives you | Notes |
|---|---|---|
| **fal.ai** | Veo 3.1 ($0.75/s; Lite $0.05/s), Kling 3.0 ($0.10/s), Sora 2, Seedream ($0.03/img), Nano Banana 2 ($0.06/img @512px), Flux, upscalers, ElevenLabs | Best latency/reliability reputation, webhooks + queues built in; the default choice for the image/video core |
| **Replicate** | Similar catalog, per-output or per-GPU-second | Good fallback / A-B on price per model |
| **KIE.ai / wavespeed.ai class resellers** | Veo/Sora/Kling at 30–60% below Google/OpenAI list | How TG bots hit profitable video economics; reliability and ToS-cleanliness vary — use for cost-sensitive routes, keep fal as fallback |
| **AIMLAPI / PiAPI / GoAPI** | Long-tail: **Midjourney, Suno** (no official APIs — these are gray automation), Ideogram, HeyGen-alikes | Ban/outage risk; if you list Midjourney/Suno like VeoSee does, this is the only way — treat as unstable garnish, never the core |
| **OpenRouter** | All text LLMs (GPT/Claude/Gemini) via one key | Solves the whole "text" category in a day |

### Option B — direct APIs (switch at volume)

Better unit costs and clean ToS once you're spending real money; each needs its own onboarding/billing (and most need non-RU legal entity + USD billing):

- **Google Vertex AI / Gemini API** — Veo 3.1, Imagen, Nano Banana (Gemini image), Gemini text
- **OpenAI** — GPT Image, Sora 2 API, GPT-5.x
- **Anthropic** — Claude (text)
- **Kling (global.klingai) API**, **ByteDance BytePlus** — Seedream/Seedance, **MiniMax/Hailuo**
- **Runway API**, **ElevenLabs**, **HeyGen API**

**Recommended routing:** fal.ai as the spine (image + mainstream video) → add one cheap reseller for premium video (Veo/Sora) with automatic fallback to fal → OpenRouter for text → skip Midjourney/Suno entirely at MVP (gray-API headache for ~zero incremental sales; "Nano Banana + Seedream + Kling + Veo Lite" covers 95% of real usage).

### Provider cost benchmarks (Jul 2026, fal list prices)

| Generation | Cost | Sane retail (3–4x) |
|---|---|---|
| Image (Seedream) | $0.03 | $0.09–0.12 |
| Image (Nano Banana 2) | $0.06 | $0.18–0.24 |
| Video 5s (Kling 3.0) | $0.50 | $1.50–2.00 |
| Video 8s (Veo 3.1 Lite, 720p) | $0.40 | $1.20–1.60 |
| Video 8s (Veo 3.1 Standard, audio) | ~$6.00 | $9–12 (premium metered, thin margin — the draw, not the profit) |
| Text (via OpenRouter) | ~$0.001–0.02/msg | bundle as "free with any pack" |

Reseller routes can cut the video numbers roughly in half; verify quality/limits before routing real traffic. Corpus benchmark for this exact genre: API cost $0.1–0.2/gen, sold at ~$0.40 → **50–70% gross margin** (#569); token/API costs at 30–50% of revenue is the observed steady state (#433, #564).

---

## 3. Business model for the clone

### Form factor
- **Phase 1 (weeks 1–3):** TG bot only. grammY/aiogram + Postgres + Redis queue + fal webhooks + S3 storage. Two flows: photo-in → edited photo out (Nano Banana), prompt/photo → 5–8s video (Kling / Veo Lite). Credits ledger from day 1.
- **Phase 2 (month 2+):** Telegram Mini App (reuses the bot auth) → then a real web app at your domain for SEO landings per model/use-case, like neuroplace.ai does.

### Monetization (copy theirs, fix their weaknesses)
- **Credit packs** mirroring their ladder but entry-priced for impulse: ~$3–4 starter pack (their $7.50 floor is high for TG), then $14 / $29 / $59.
- **Weekly auto-renewing sub** (e.g., $5–7/wk = N credits) alongside packs — subscriptions retain better than one-off packs (#654); packs alone are why such bots plateau.
- **Per-model credit costs**: image 1 cr, cheap video 5 cr, Veo Standard 40–60 cr. Never flat-rate premium video.
- **Free tier:** 2–3 watermarked generations, then paywall. First result free, second paid (#571).
- **Referral 10–30%** paid in credits, tier-scaled like theirs.
- **Push notifications** on trends/new models: +20–50% payback, up to 2–3x when done well (#571).

### Payments
- **RU/global day 1:** Telegram Stars — no legal entity, no KYC, works worldwide (#383). Costly to cash out (Fragment discount) but unbeatable for validation.
- **RU web:** YooKassa / Robokassa / CloudPayments (needs RU entity/self-employed status).
- **International web:** Paddle or Lemon Squeezy (merchant of record — they handle VAT), Stripe if you have a suitable entity.

### Unit economics target (corpus-calibrated, #569, #611, #571)
- 3–7% of MAU buy credits; ~500–1000₽ (~$6–11) cost per paying user via TG seeding
- Model: 100K MAU × 5% payers × ~$6 avg check ≈ **$30K/mo revenue at 50–70% gross margin**
- Realistic first milestone: $1K MRR in 2–3 months (ten community clones of exactly this shape hit it, #571); Den's image-gen bot: $3K traffic → $9.2K revenue in ~3 months, 490₽/paying user (#611)

### GTM
1. **Telegram посевы** in niche channels — 2–3 posts × ~1,000₽ to start (#374); buy by Tgstat/Telemetr "ad efficiency", never by subscriber counts (#88).
2. **Bot cross-promo + rev-share catalogs** ("Заработай Старзы" class) (#560).
3. **Reels/Shorts farm**: before/after edit clips are the native creative format for this product; "ugly" creatives outperform (#535).
4. **Yandex search** on model-name queries ("Veo 3 бесплатно", "нейросеть видео из фото") — hottest demand, same-day payback (#538).

### The one strategic correction vs VeoSee
The corpus is explicit: a no-name "all neural nets in one place" launch is a "product for everyone" red flag (#497, #571). VeoSee can afford it because they already own traffic. **Clone the machinery (multi-model router, credit wallet, referral ladder) but launch with a single-use-case skin** — e.g., "AI-видеообъявления из фото товара" for Avito/WB sellers, or "AI-фотосессия" — then unlock the full catalog inside the bot after first payment. Same backend, 10–20x cheaper positioning to advertise (#610).

### Risks
- **Platform/provider churn:** models get deprecated monthly; the router + fallback design is the moat, not any single model.
- **Gray providers** (Midjourney/Suno automation) can vanish overnight — skip at MVP.
- **Content moderation:** enable provider safety filters + your own NSFW pre-check; the undresser corner of this market is a legal time bomb (see REPORT.md §5) — stay out.
- **Thin premium-video margins:** if Veo Standard usage spikes, margins collapse — cap it per plan, price it in credits generously.
