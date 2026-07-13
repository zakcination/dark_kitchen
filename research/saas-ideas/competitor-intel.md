# Competitor intel — the VeoSee / Neuroplace ecosystem

Research of two Telegram channels the owner flagged, both discovered to belong to the exact
company NeuroShot clones (`@VeoSeeBot` / neuroplace.ai). This is direct competitor intelligence.

## The channels

| Channel | What it actually is | Scrapeable? |
|---|---|---|
| `t.me/neiroprof` | "Нейро креаторы \| @Veoseebot" — VeoSee's **community chat** (GenAI creators Q&A/forum) | No — it's a group chat; `t.me/s/` preview is empty. Requires a logged-in client or the Bot API to read. |
| `t.me/machinelearningall` | "VeoSeeBot \| Промпты ИИ" — VeoSee's **prompt library** (their content-marketing + retention engine) | Yes — broadcast channel, paged via `t.me/s/`. |

Both cross-link to `t.me/veoseebot`, `neuroplace.ai`, support `@neuroplace_support`, chat `t.me/Neiroprof`, admin `@tbzrb`.

## What the prompt library scrape shows (1,062 posts, Feb–Jul 2026; 395 clean recipes)

Every recipe follows one rigid template — this **is** their onboarding/retention format, worth copying:

```
1. Заходим в бот: VeoSeeBot | neuroplace.ai
2. Нейросеть: <model>            ← tells the user exactly which model to pick
3. Загружаем фото + промпт:      ← what to upload
➡️ Промпт: <exact English prompt>
```

### Model stack they actually push (recipe counts)
- **GPT Image 2** — ~117 (their default image model)
- **Nano Banana 2 / Pro** — ~110 / ~56
- **Seedance 2.0 (+ Mini)** — ~22 (video, 10s)
- Gemini Omni ~10, Seedream 5.0, Kling 2.5/3.0, Grok Imagine (occasional)

Takeaway: the money models are **GPT Image 2 + Nano Banana** for stills and **Seedance 2.0** for
video. NeuroShot's registry (`src/models.ts`) currently uses Nano Banana + Seedream + Kling — worth
adding a GPT Image 2 route and a Seedance video route to match what this market already pays for.

### Use-case distribution — the strategic finding

| Category | Recipes | Share |
|---|---|---|
| **Product / e-commerce** (packaging, cosmetics, product-on-model, brand shots) | 179 | 45% |
| **Fashion / portrait** (luxury photoshoot, "caught off guard" candid, try-on) | 146 | 37% |
| Video / motion | 18 | 5% |
| Avatar / character (Pixar, figurine, sketch) | 10 | 3% |
| Interior / real-estate, restore, misc | 42 | 10% |

**82% of the library is product + fashion.** VeoSee's own content proves where the paying demand
is — and it's exactly the two wedge segments proposed for NeuroShot's launch (product cards for
marketplace sellers; AI photoshoots from one selfie). This is empirical validation of the positioning,
not a guess.

### Recurring prompt-engineering patterns (reusable as NeuroShot templates)
1. **Identity lock** — nearly every portrait prompt opens with "Use the uploaded photo as an exact
   reference… preserve face 100% identical, no beautification, no retouch." This is the single most
   important line for consumer face products; bake it into the bot's prompt wrapper automatically.
2. **Product lock** — e-commerce prompts pin "preserve exact packaging, jar shape, label placement,
   text, colors in every frame." Same idea for the product-card use case.
3. **Outfit transfer** — "identity from photo A + outfit from photo B" is a whole sub-genre (virtual
   try-on) → a strong standalone NeuroShot feature for the fashion/marketplace segment.
4. **Quiet-luxury aesthetic** — "ultra-realistic luxury fashion, quiet luxury, Parisian chic, cinematic
   lighting, 8K" is the house style that converts for the portrait segment.

Clean English templates (identity-locked, self-contained) live in
`data/veosee_prompts_clean.json` — 395 recipes with `{id, date, model, prompt}`. Use the product +
fashion subsets as NeuroShot's seed template menu so a user picks a *result* ("luxury car-selfie",
"product on white studio bg") instead of writing a prompt — that's the "one visible result" wedge.

## Strategic implications for NeuroShot

1. **Copy the prompt-library-as-marketing engine.** A steady channel of "pick this model + this exact
   prompt → get this result" posts is VeoSee's retention + SEO + re-engagement loop. It costs almost
   nothing and doubles as ad-creative source material.
2. **Copy the community chat as a retention moat.** `@neiroprof` keeps creators inside their ecosystem
   asking each other (free support, stickiness). A NeuroShot chat is cheap and compounds.
3. **Ship template menus, not a prompt box.** Their users don't invent prompts — they copy VeoSee's.
   NeuroShot should present curated one-tap templates (from this dataset) so the "upload → result"
   path needs zero prompt-writing.
4. **Match the model routing to proven demand** (GPT Image 2, Nano Banana, Seedance 2.0).
5. **Note for `neiroprof`:** to actually read that chat we'd need a logged-in session export or a bot
   added to the group; the public web preview yields nothing. Flagged, not scraped.

## Data files
- `data/veosee_prompts_raw.json` — 1,062 raw posts (id, date, text)
- `data/veosee_prompts_clean.json` — 395 parsed recipes (id, date, model, prompt)
- `data/scrape_prompts.py` — the scraper (paged `t.me/s/machinelearningall`, capped at 120 pages)
