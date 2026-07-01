# Profitable SaaS Decision Matrix & Top 10 Ideas

**Source:** 2 years of t.me/your_pet_project ("Твой Пет Проджект", ~89K subscribers, author Misha — ex-Coub founder, YC W16)
**Corpus:** 516 posts, Jul 2024 – Jul 2026 (~824K chars), scraped via `data/scrape_tg.py`, raw data in `data/posts.json`
**Method:** full-corpus extraction of every product idea, revenue case study, decision framework, anti-pattern and growth tactic across 6 chronological chunks; synthesized below. Post IDs cited as `#N` (viewable at `t.me/your_pet_project/N`).

---

## 1. The channel's core thesis (distilled from 2 years)

The author repeats one message relentlessly, and every real case in the corpus confirms it:

> **The product is not the scarce resource — a repeatable, profitable sales funnel is.** Idea → offer → traffic channel → payment, in that order. ~80% of launch time and money goes to distribution, not development (#372, #547, #609).

Everything else is a corollary:

1. **Don't invent — copy what already works and change one variable** (simpler, cheaper, narrower niche, new geo, new channel). "No competitors = no market" (#601). Last movers win: Veed, Parakeet, Hyperping, Infography all cloned crowded categories to $10–40K/mo (#406).
2. **Validation = money, not opinions.** Surveys, custdev, friends' feedback and even Product Hunt spikes "don't count." A launch only counts as: **≥10,000 targeted impressions → ≥100 leads → ≥10 payments** (#327). Verdict grid: 0 sales in 3 months = kill; ≤10 = fix funnel; >10 = pour traffic immediately (#543).
3. **Traffic must pay back ~4x within a quarter** or the product failed a market test (#357, #362). Search traffic first (hottest demand), then performance ads, organic as a bonus — never as the foundation (#483, #431).
4. **Price floor:** <$10/mo is a death zone, $10–30 questionable, **$100+ LTV within 6 months is where "life begins"** (#494, #525, #554).
5. **Pet-project scale is a feature:** $1–20K/mo is what 70% of the audience actually wants (#186); it needs a valid niche + one simple funnel, not VC, accelerators, or unfair advantages (#267, #601).

---

## 2. The Decision Matrix

Score any candidate idea 0–5 on each criterion. Weights reflect how often (and how emphatically) the channel treats each factor as fatal vs. cosmetic.

| # | Criterion | Weight | 5 looks like | 0 looks like | Source frameworks |
|---|-----------|:---:|--------------|--------------|-------------------|
| 1 | **Proven paid demand** — people already pay someone for this exact job | 20% | Competitors visibly profitable, buying ads; users pay day one | "Unique idea", no competitors, "no one has thought of this" | #89, #601, #607, #654 |
| 2 | **Traffic access & payback** — a nameable channel where a paying user costs less than ¼ of 6-month LTV | 20% | Search demand exists; competitors sustain paid ads; or a cheap arbitrage channel (TikTok influencers, TG seeding, marketplace organic) | No search volume, no channel where competitors advertise ("traffic doesn't exist for every product" #515) | #357, #483, #538, #616 |
| 3 | **Usage frequency / retention** — recurring task, impossible to postpone | 15% | Daily/weekly use; D30 retention ≥20%; subscription renewal ~80–90% | One-off need (logo, converter, wedding); D30 <10% | #58, #325, #649, #654, #660 |
| 4 | **Check size / LTV** | 15% | ≥$50/mo B2C or $100–500/mo B2B; LTV ≥$100 in 6 months | <$10/mo, ad-monetized, "$2 product" | #494, #525, #554, #79 |
| 5 | **Build simplicity** — hackable in 2–3 weekends, explainable to a child in 10 seconds | 10% | One feature, LLM-wrapper/no-backend/TG-bot form factor | Marketplace, tinder-for-X, platform, 15 features, needs a team | #444, #497, #528, #548 |
| 6 | **Competition level 4–7 of 10** — demand proven but no monopolist | 10% | Several mid-size players, fragmented reviews full of complaints | Either empty market (1–3) or Google/monopoly territory (8–10) | #170, #296, #388 |
| 7 | **Wide-enough avatar** — B2C: 100K+ reachable; B2B: buyer has budget line "client acquisition/revenue" | 5% | Every 2nd person / every SMB has the problem; hits the money-making expense line | Pig-farm AI, yacht clubs, stamp collectors' exchange (#462); efficiency-line B2B (#85) | #470, #609, #85 |
| 8 | **Founder-channel fit** — you can personally run the #1 channel and enjoy the niche for 2 years | 5% | You'd use the product; you can write/film/sell in that niche daily | Copying a stranger's case with zero interest (Green: 1.8M views → $35, #666) | #407, #417, #666 |

**How to read a score:** ≥4.0 weighted = pour traffic and go; 3.0–4.0 = launch a 2-week smoke test first; <3.0 = discard (the channel's "98% of ideas die after 5 minutes of honest thought", #89).

### Kill-list (any single item disqualifies, regardless of score)

Combined "Five NOs" (#444, #622) + 8 red flags (#497):

- Can't explain it to a child in 10 seconds
- Nobody currently pays for this job to be done
- Can't be duct-taped in ~2 weeks (as v1)
- Requires quitting your job or raising investment to start
- No monetization plan / "get users first, monetize later" (#214)
- Marketplace / social network / uber-for-X as a first project
- Competitors exist but none of them buy traffic (= the economics don't work for anyone)
- One-off-use product sold with paid traffic (converter/one-time generator: no subscription tail, #660)

### The launch protocol (whatever idea wins)

1. **2-week desk research** (#467): pick main competitor → use their product → read their 1-star reviews → dissect their ads/landing/onboarding/pricing → note the one variable you'll change.
2. **Positioning is 80% of the result**: headline states the outcome + deadline ("$100K resume in 5 minutes" converts 10x vs "Free resume builder", #610). One audience, one pain, one product, one CTA (#69, #653).
3. **Sell before/while building**: landing + payment link, manual delivery of the first orders (Avito/DMs/cold email playbooks: #67, #115, #127, #589, #636).
4. **First 10 payments from search or direct outreach**, hand-onboard first 100 users, harvest testimonials as a marketing asset (#616, #628).
5. **Then scale** with performance ads; expect 2–4-month payback, judge over a quarter (subscriptions have a tail, #508, #616); reinvest ~30% of revenue into ads (#420); expect 20–50% statistical noise per creative — never conclude from one test (#415, #455).
6. **Onboarding + paywall are half the revenue**: paywall after the first value moment, ≥50% of users must see it, outcome-promising headline, de-risking, abandon-cart offer (#488, #571, #631, #656). Push notifications: +20–50% payback (#571).

---

## 3. Top 10 ideas (scored)

Selection rule: every idea below has **at least one named case with published revenue** from the corpus, is **replicable by 1–2 people without investment**, and passes the kill-list. "Clone-ability" is the point — the channel's doctrine is copy-and-change-one-variable, not invention.

| # | Idea | Proof (from corpus) | Score |
|---|------|---------------------|:---:|
| 1 | Niche "photo → AI identify → paywall" scanner app | Glority: 61 apps, $500M+ lifetime; TCG scanner solo dev $10K MRR; Collectr $200K/mo (#620, #645) | **4.5** |
| 2 | AI photo-editing Telegram bot (neuro-photoshop) | 440K-user bots on Nano Banana; unit economics published: 50–70% margin (#569, #571, #611) | **4.4** |
| 3 | AI agent that does one freelance-marketplace job | Lancer $10K MRR in 3 mo at $300/mo; Phoebe $1M ARR in 3.5 mo (#551, #559, #561) | **4.3** |
| 4 | Student writing/study stack (essay editor, lecture notes, homework) | Aithor peak $1.5M/mo; Textero $20K/mo; Coconote $200K/mo (#463, #352, #475) | **4.2** |
| 5 | "Same thing but cheaper" clone of a price-hiking incumbent | Youform vs Typeform: $18K MRR; Plasfy vs Canva $240K/yr (#589, #146) | **4.1** |
| 6 | B2B marketplace plugin (Shopify / CRM / site-builder app stores) | Kaching Bundles $4.5M ARR; author's own AmoCRM plugin → $1M+, sold (#456, #479) | **4.1** |
| 7 | Reputation / deepfake monitoring & takedown (productized service) | RemoveWise $21K MRR at $2–5K/mo retainers, 6 weeks to first payment (#636) | **4.0** |
| 8 | Voice → structured text for one profession | Wave AI $7M ARR solo (offline meetings); AudioPen $15K/mo; Talknotes sold $200K (#579, #270, #370) | **3.9** |
| 9 | Daily micro-habit content app (quote/word/fact/affirmation of the day) | Monkey Taps: 47 apps, Motivation $500K+ MRR; Vocabulary $500K+ MRR (#659) | **3.8** |
| 10 | Hobby-niche coach app with high check | Woofz (dog training) $400K MRR; YarnPal (crochet) $200K/mo; plant scanners $50–100K/mo (#499, #651, #512) | **3.8** |

Weighted scores use the matrix in §2; per-criterion breakdown in §4.

### 1. Niche "photo → AI identify → paywall" scanner — score 4.5

- **What:** point camera at a thing in one collector/hobby vertical → AI identifies it, prices it, tracks the collection. Pick an unserved vertical: vinyl, stamps, coins, comics, antiques, sneakers, fishing lures, retro game cartridges — Glority alone runs 10+ of these as separate apps.
- **Why it works:** recurring use (every new item), collectors "spare no money on a beloved hobby", $7–15/mo subs, paywall after 10–50 free scans; retention is structural — the user's collection database is in your app (#645). Build = OCR/vision API + a price database; the solo Vietnamese dev's TCG app hit $10K MRR.
- **GTM:** TikTok/Reels of "found this at a flea market, it's worth $400" + Apple Search Ads on the vertical's keywords. FlipSnap's flea-market-margin angle is a ready-made viral creative format.
- **Risk:** picking a vertical too small (kill-list: avatar check) — verify search volume first (#634).

### 2. AI photo-editing Telegram bot — score 4.4

- **What:** TG bot wrapping an image model (Nano Banana class) for **one job**: AI photoshoots, marketplace product cards, YouTube covers, retouching, or greeting cards. Credits: ~1000₽ = 50 generations.
- **Why it works:** the only idea in the corpus with a full published P&L: API cost $0.1–0.2/gen vs ~$0.4 charged → 50–70% margin; 3–7% of users buy; 100K MAU ≈ $30K/mo (#569). Ten of the author's community launched clones in 3 months, several at $1K+ MRR (#571). TG = zero registration friction, Stars payments from day 1 without a legal entity (#383, #560).
- **GTM:** Telegram channel seeding (посевы) — first launches from ~3,000₽ budget (#374); cross-promo with other bots; push notifications add 20–50% payback.
- **Risk:** crowded genre — niche the use case ("product cards for Wildberries sellers"), don't launch "AI photo generator" for everyone (#571).

### 3. AI agent doing one freelance-marketplace job — score 4.3

- **What:** agent that performs a whole job clients currently hire freelancers for: Upwork proposal writing (Lancer), shift-filling calls (Phoebe), Avito listing management, outreach, basic sites. Sell as "software-driven service" at **$100–300/mo** — priced against an employee/freelancer, not against SaaS.
- **Why it works:** the author's declared 2026 trend (#544) and playbook (#561): take ONE real order → deliver with your agent v1 → iterate until clients pay without you → only then build the funnel. Upwork alone publishes 10K projects/day; ~30 subscribers at $300 = $10K MRR ("higher check = easier launch", #561).
- **GTM:** the product sells itself by doing its own job (Lancer bid on Upwork "bidding" gigs; Trigga cold-emailed with its own cold-email tool — 2–3 demos/day, #526, #551). Plus LinkedIn organic.
- **Risk:** reliability bar — clients pay for outcomes; expect weeks of manual quality control before automation holds.

### 4. Student writing/study stack — score 4.2

- **What:** one tool for students: essay drafting/editing trained on essays only, lecture → transcript/quiz/flashcards, or coursework-from-YouTube-video. LLM wrapper, 2–4 week build (#475).
- **Why it works:** three separate $20K–$1.5M/mo cases in the corpus; huge unaware demand ("ChatGPT does this" comments while the app makes $50K/mo, #451); students are the cheapest influencer traffic there is; seasonal but massive; the *positioning* is the product: "write your coursework in a day instead of a week" converted 10x over "transcribe YouTube videos" (#610).
- **GTM:** cheap TikTok micro-influencers ($20/post deals, #663) + Apple Search Ads; push annual plan right after trial (Coconote's $50+/yr move).
- **Risk:** hot competition (level ~7) and platform/ethics pressure; differentiate by language/geo — Aithor won by going multilingual from a RU-speaking team.

### 5. "Same but cheaper" clone of a price-hiking incumbent — score 4.1

- **What:** find a SaaS whose community is loudly angry about pricing (Typeform then; watch for today's equivalents — form builders, screenshot APIs, email tools, status pages) → clone the core 20% of features → position literally as "The most affordable X alternative", unlimited usage flat $29/mo.
- **Why it works:** demand, positioning, and even the marketing message are pre-validated by the incumbent — "a competitor is a free business plan" (#601). Youform: first 200 users by manually DM-ing people complaining about Typeform on X/Reddit; $299–399 lifetime deals funded the start ($35K in 45 days), then subscriptions → $18K MRR (#589).
- **GTM:** DM complainers → lifetime-deal launch (AppSumo-style) → SEO on "X alternative" keywords → marketplace/directory listings.
- **Risk:** one-variable clones need the incumbent to keep misbehaving; pick one with a long history of price hikes and a locked-in-but-furious user base.

### 6. B2B marketplace plugin — score 4.1

- **What:** a plugin solving one revenue-line problem inside an ecosystem with a built-in app store: Shopify (upsell/bundles), amoCRM/Bitrix (messenger integration), Wix/Tilda, Airtable/Monday, cloud hosting panels.
- **Why it works:** the marketplace *is* the traffic channel — free, targeted, high-intent (#456). Hits the only B2B budget line that always gets spent: making more money (#85). B2B subscription retention of the author's own plugin: 88% (#508). Kaching = $4.5M ARR with 10% opex; validated by posting mock screenshots in a sellers' Facebook group before building.
- **GTM:** marketplace organic + obsessive first reviews + manual onboarding of every install; annual plans to shorten the payback pit (#479, #509).
- **Risk:** platform dependency (the channel's own Kleo 1.0 was killed by a LinkedIn cease-and-desist, #583). Mitigate by choosing platforms that court developers.

### 7. Reputation / deepfake monitoring & takedown — score 4.0

- **What:** monitor YouTube/TikTok/FB for deepfakes and impersonations of a client (influencer, exec, clinic doctor), file platform-compliant takedowns, monthly report. $2–5K/mo retainer. Productized service first, software later.
- **Why it works:** the author called it "closest to ideal: high check + cheap traffic + perfect recurring revenue" (#636). Problem grows every month by nature. Validation was 5 cold emails → 3 replies; $0 investment; solo + 1 contractor at $21K MRR.
- **GTM:** find the client's deepfake **first**, then email "here's what I found about you" — near-100% open rate; SEO long-tail ("how to remove a deepfake of me"); referrals from the first onboarded clients.
- **Risk:** manual labor until you build takedown tooling; requires English-market outreach comfort. (The matching RU-market analog from the corpus: BeFactor-style SEO tooling, #595.)

### 8. Voice → structured text for one profession — score 3.9

- **What:** dictation/recording → clean, formatted, profession-specific output. The generic space is taken (Wispr, Superwhisper) — win by verticalizing: offline/in-person meetings (Wave AI's wedge), medics, lawyers, realtors, therapists, field engineers. Output in *their* document format.
- **Why it works:** transcription is one of the few niches the author publicly flipped from "roasted" to "endorsed" as the market proved it (#297); Wave AI hit $7M ARR **solo** by niching to offline meetings while everyone built Zoom bots (#579). High frequency (daily), wide avatar, subscription-natural.
- **GTM:** Meta + Apple Search Ads with relentless creative testing (Wave ran 100+ creatives/yr); or B2B-flavored LinkedIn outreach for the professional verticals.
- **Risk:** margin pressure from token costs (Wave's margin 43%); price ≥$15/mo and cache aggressively.

### 9. Daily micro-habit content app — score 3.8

- **What:** one piece of content per day + streak + widget + push: motivational quotes, word-a-day (any language), affirmations, Bible verse, stoic quote, facts-with-quiz. Subscription $5–8/wk or $40–70/yr.
- **Why it works:** Monkey Taps runs 47 of these; the *daily* mechanic manufactures the retention that the matrix demands — regularity is designed in, not retrofitted (#654, #659). Near-zero backend, pure content + paywall + creative machine. Bible note-taker: $200K revenue in months in a "niched transcriber" variant (#541).
- **GTM:** paid social from day one (Motivation alone runs 430 active creatives); "ugly"/native creatives outperform studio ones (#535, #585).
- **Risk:** this is a *marketing* business — win = creative volume discipline, not features. Don't enter without committing to producing dozens of ad variants monthly.

### 10. Hobby-niche coach app with high check — score 3.8

- **What:** structured training/companion app for one passionate hobby: dog training (Woofz), crochet (YarnPal), fishing, chess openings, houseplants, guitar practice. Video lessons + plans + AI helper + progress tracking, $15–40/mo.
- **Why it works:** hobby niches "quietly beat hyped AI niches" (#651); payers are emotionally invested; checks are surprisingly high ($20–40/mo); competition is mid-level (matrix sweet spot 4–7); content moat compounds. YarnPal went to $200K/mo in about a year on Meta ads with 260 creatives.
- **GTM:** onboarding quiz → web2app funnel → paywall (the Woofz pattern); Meta interest targeting is unusually precise for hobbies; SEO on how-to queries ("stop dog eating poop" class of articles).
- **Risk:** content production is the real cost; pick a hobby where you (or a cheap expert partner) can produce 500+ short lessons.

---

## 4. Score breakdown

Columns = matrix criteria (§2): C1 demand, C2 traffic, C3 frequency/retention, C4 check/LTV, C5 simplicity, C6 competition fit, C7 avatar, C8 founder fit (scored generically at 3 — adjust to yourself; it's 5% weight).

| Idea | C1 (20%) | C2 (20%) | C3 (15%) | C4 (15%) | C5 (10%) | C6 (10%) | C7 (5%) | C8 (5%) | **Weighted** |
|------|:--:|:--:|:--:|:--:|:--:|:--:|:--:|:--:|:--:|
| 1. Niche scanner app | 5 | 5 | 4 | 4 | 4 | 5 | 4 | 3 | **4.45** |
| 2. Neuro-photoshop TG bot | 5 | 5 | 4 | 3 | 5 | 4 | 5 | 3 | **4.35** |
| 3. Freelance-job AI agent | 4 | 4 | 5 | 5 | 3 | 5 | 4 | 3 | **4.25** |
| 4. Student writing stack | 5 | 5 | 4 | 3 | 4 | 3 | 5 | 3 | **4.15** |
| 5. Cheaper-clone of incumbent | 5 | 4 | 4 | 4 | 4 | 4 | 3 | 3 | **4.10** |
| 6. Marketplace plugin | 4 | 5 | 4 | 4 | 3 | 4 | 3 | 3 | **4.05** |
| 7. Deepfake takedown | 4 | 4 | 4 | 5 | 3 | 5 | 2 | 3 | **4.00** |
| 8. Voice→text for a profession | 4 | 4 | 5 | 3 | 4 | 3 | 4 | 3 | **3.90** |
| 9. Daily micro-habit app | 4 | 4 | 5 | 3 | 4 | 3 | 4 | 3 | **3.85** |
| 10. Hobby coach app | 4 | 4 | 4 | 4 | 3 | 4 | 3 | 3 | **3.80** |

---

## 5. Roasted-but-replicable (asked for, delivered)

Ideas the author (or common sense) roasts on value, but which demonstrably print money and are copyable for a first-cash project. Eyes open:

| Idea | Evidence | Caveat |
|------|----------|--------|
| **AI companion / "AI girlfriend" bot** | Author's own bot: 2 weeks to build, 2x ROI by week 8, $10K in one summer, 20K MAU (#474); Karl's AI-model content ring: $38K/mo (#423); industry $5B/yr, x10 forecast (#474) | Ethically gray, churn-prone, app-store policy risk. The "loneliness" framing (Yana, 10M downloads, #305) is the defensible version. |
| **Looksmaxxing / face-analysis app** | FaceKit: $110K in ~3 months, $0 ad spend, no backend, half of revenue from an abandon-cart discount (#631) | Author: "dumb as toilet paper" — pure paywall engineering on teen insecurity. Study its funnel, not its ethics. |
| **Tarot / horoscope / astrology bots** | Listed among top-earning TG bot genres by revenue share catalog (#560, #480) | Zero defensibility; pure traffic game. Fine as a funnel-skills trainer. |
| **ChatGPT-wrapper TG bot (generic)** | @ChatGPT_General_Bot ~4M users; 10K MAU ≈ $2K/mo; economics published: 1–3% pay, CAC ≈ $10, LTV $30–50 (#433, #564) | Author: good for the first 10 payments, "хз" as a long-term business — dense market, token costs 30–50% of revenue. |
| **Avito photo-prank arbitrage** | Nano Banana edits sold at 490–890₽ with an LLM auto-replying to leads (#522) | No retention at all — but dirt-cheap first-funnel practice with real money. |
| **Parallel Live (fake livestream) class of apps** | 500K+ downloads, $5–10K/mo (#263) | The author's own lesson: "seems like junk — don't trust gut feelings, trust numbers." |

Deliberately excluded despite appearing in the corpus's "what earns" lists: undresser bots, nude-leak search, behavioral-factor SEO manipulation, GLP-1 telehealth storefronts with fake-doctor ads (FDA warning + lawsuits, #599) — money with legal/ethical time bombs attached.

---

## 6. Recommendation

If the goal is **first revenue in ≤60 days with near-zero budget**: start with **#2 (neuro-photoshop TG bot)** — published unit economics, 3,000₽ launch budget, Stars payments without a legal entity, and the fastest feedback loop; treat it as funnel training even if it caps at $1–3K/mo.

If the goal is **a durable $10K+ MRR asset**: run the 2-week research protocol (§2) on **#1 (niche scanner)** and **#6 (marketplace plugin)** in parallel, pick whichever shows stronger search volume + weaker incumbents, and commit for 12 months. Both have structural retention and free/cheap high-intent traffic — the two variables the corpus says actually decide outcomes.

Whatever you pick: the matrix says the *idea* is only ~35% of the decision (C1+C6). The other 65% is whether you can buy or earn attention profitably and keep the user paying. Choose the idea whose #1 traffic channel you're genuinely willing to work every day for a year — that was the single most repeated success factor across all 516 posts.
