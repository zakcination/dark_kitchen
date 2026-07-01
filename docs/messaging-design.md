# Order-Status Notifications via Messenger — Design

Status: proposal · Scope: customer status pings + operator new-order ping · Owner: —

## 1. Goal & constraints

Customers currently learn their order status only by re-opening `/order/[orderNumber]`. Goal: push status changes ("готовится", "готово", "доставлено") to the customer's messenger, and ping the operator (Айгерим) on new orders.

Constraints that shape everything below:

- **Tiny scale.** ≤10 orders/day, ~3–4 status transitions each → well under ~1 000 msgs/month. Any per-message cost above ~zero is tolerable in absolute ₸, but setup friction is not.
- **Zero/near-zero cost preference.** This is a side business; no monthly SaaS line items.
- **One operator.** No support team to babysit a failed integration. Notifications must be strictly best-effort: a messenger outage must never block the kitchen flow.
- **No auth system.** Orders are anonymous: `customerName` + optional `phone`. There is no account to attach a chat to — opt-in must be per-order and self-service.
- **Kazakhstan.** Phones are +7; WhatsApp and Telegram are both ubiquitous among the target audience (neighbors in ЖК «Асыл Тас» + office colleagues).

## 2. Provider comparison

Cost modeled at 300 outbound msgs/month. Verified Feb–Jul 2026 (sources at end).

| | **Telegram Bot API** | **WhatsApp Cloud API** | **SMS (Twilio, KZ)** |
|---|---|---|---|
| Cost @300 msgs/mo | **$0** (free up to ~30 msg/s broadcast) | ~$2–6/mo. Per-message billing since Jul 2025; KZ has no standalone rate — falls in a regional bucket (utility ≈ $0.008–0.02/msg). Utility templates **free inside the 24h service window** (customer messaged first) | ~**$101/mo** ($0.3382/msg to KZ) |
| Onboarding | Minutes: create bot via @BotFather, get token. Token already provisioned (`TELEGRAM_BOT_TOKEN`) | Heavy: Meta Business portfolio + business verification, a dedicated phone number not used by a regular WhatsApp app, display-name review, per-template approval | Account + KZ sender-ID restrictions (alphanumeric sender registration) |
| Opt-in mechanics | One tap: deep link `t.me/<bot>?start=<payload>` → bot receives `/start <payload>` and captures `chat_id` | Cleanest path is customer-initiated ("wa.me" link, customer sends first message → free 24h window); business-initiated requires approved template + stored consent | Implicit (we have `phone`), but `phone` is optional and unverified |
| Reliability | Excellent; webhook + HTTPS API; no template review can break copy changes | Excellent, but template rejections/pauses are a real operational risk | Excellent delivery, worst everything else |
| Fit verdict | **Phase 1 — primary.** Free, instant setup, ideal opt-in UX | **Phase 2.** Highest reach in KZ (some customers have WhatsApp but no Telegram), but paid + verification + template friction is unjustified at 10 orders/day | **No.** ~50× WhatsApp's cost; comparison anchor only |

Conclusion: Telegram first. It is the only option whose *total* cost — money **and** operator attention — is near zero. WhatsApp becomes worth the verification slog only if customers ask for it or volume grows (see §7).

## 3. Architecture (Telegram-first)

```
Order page ──"Получать статусы в Telegram"──▶ t.me/<bot>?start=<orderNumber>-<token>
                                                      │  user taps "Start"
                                                      ▼
                       Telegram ──POST──▶ /api/telegram/webhook  (secret_token check)
                                                      │  validate HMAC token
                                                      ▼
                                          TelegramLink { orderId ↔ chatId }

Kitchen UI ──▶ POST /api/orders/[id]/status ──▶ prisma.order.update(...)
                                                      │  fire-and-forget, try/catch
                                                      ▼
                                          sendMessage(chatId, copy[newStatus])
```

### 3.1 Opt-in flow

- `src/app/order/[orderNumber]/page.tsx` (the confirmation page the customer already lands on) gets a button under the payment reminder: **«Получать статусы в Telegram»** → `https://t.me/<bot_username>?start=<payload>`.
- Payload: `<orderNumber>-<shortToken>` (see §4 for token). Telegram's deep-link payload allows `A-Z a-z 0-9 _ -`, max **64 chars** — order numbers are short per-day codes, so this fits comfortably. If `orderNumber` can ever contain `-`, the webhook parses the payload from the *last* hyphen.
- Bot `/start <payload>` handler: validate token → upsert `TelegramLink` → reply «🌅 Готово! Буду присылать статусы заказа №{orderNumber} сюда.»
- Show the button only while the order is live (not `DELIVERED`/`CANCELLED`) and `Settings.telegramEnabled` is true.

### 3.2 Webhook: `POST /api/telegram/webhook`

- Registered via `setWebhook` with a `secret_token`; every request must carry the matching `X-Telegram-Bot-Api-Secret-Token` header or gets a 401. To avoid a new secret, derive it: `HMAC_SHA256("tg-webhook", AUTH_COOKIE_SECRET)` (hex, truncated).
- Handles exactly three things; everything else gets a short help reply:
  - `/start <payload>` → link (above)
  - `/start` (no payload) → «Откройте страницу заказа и нажмите кнопку „Получать статусы в Telegram".»
  - `/stop` → delete all `TelegramLink` rows for this `chatId`, reply «Хорошо, больше не пишу. 👋»
- Always return 200 fast; never let handler errors cause Telegram retries to pile up.

### 3.3 Dispatch from the status route

In `src/app/api/orders/[id]/status/route.ts`, after the successful `prisma.order.update`:

- Look up `TelegramLink` for the order; if present and `Settings.telegramEnabled`, call `sendMessage`.
- **Never blocking:** wrapped in `try/catch`, errors only `console.error`-ed; HTTP call gets a short timeout (`AbortSignal.timeout(3000)`); the route's response does not depend on it. If this Next.js version provides `after()`/`waitUntil`, run dispatch there so it adds zero latency; otherwise an awaited-but-swallowed call is fine at 10 orders/day.
- The operator's status update **must succeed even if Telegram is down** — dispatch failure is invisible to the kitchen UI by design.

### 3.4 Message copy (Russian, calm, one emoji)

| Transition to | Message |
|---|---|
| `ACCEPTED` | ✅ Заказ №{n} принят! Скоро начнём готовить. |
| `COOKING` | 🍳 Ваш завтрак готовится! |
| `READY` | 🥐 Заказ №{n} готов — уже несём к вам! |
| `DELIVERED` | 🌅 Доставлено. Приятного аппетита! |
| `CANCELLED` | 😔 Заказ №{n} отменён. Если это ошибка — напишите Айгерим. |
| `NEW` | *(no message — initial state, opt-in happens after creation)* |

Copy lives in one map in `src/lib/telegram.ts`; no template approval process, so wording can change freely.

## 4. Schema changes

```prisma
model TelegramLink {
  id        String   @id @default(cuid())
  chatId    BigInt                      // Telegram chat ids exceed Int32
  createdAt DateTime @default(now())
  orderId   String   @unique
  order     Order    @relation(fields: [orderId], references: [id])

  @@index([chatId])                     // for /stop (delete all links of a chat)
}
```

A separate model (vs. `chatId` on `Order`) keeps the notification concern out of the core order model, makes `/stop` a simple `deleteMany({ chatId })`, and is trivially droppable if the feature is removed.

**Token.** `shortToken = base64url(HMAC_SHA256(orderNumber, AUTH_COOKIE_SECRET)).slice(0, 10)` — ~60 bits, unguessable, stateless (no DB column), verified by recomputing in the webhook. Reuses the existing `AUTH_COOKIE_SECRET` (already mandatory in prod per `src/lib/auth.ts`); **no new secrets**.

**Why per-order, not per-customer.** There are no accounts and `phone` is optional/unverified — a "customer" doesn't exist as a durable entity. Per-order linking needs zero identity infrastructure, and at ≤10 orders/day the cost of re-tapping one button per order is negligible. Path to per-customer later: when a link is created, snapshot `order.phone` onto the link (or a `Customer` table keyed by normalized phone); on future orders with the same phone, auto-link to the known `chatId` — additive change, no migration of the P1 design.

## 5. Failure & abuse handling

| Case | Handling |
|---|---|
| Telegram API down / timeout | Dispatch catch-logs and drops; status update unaffected (§3.3). No retry queue at this scale — the order page remains the source of truth. |
| Forged/guessed `start` payload | HMAC recomputation fails → reply «Ссылка не сработала 🤔 Откройте страницу заказа ещё раз.» No DB write. |
| Replayed payload (link shared/leaked) | Token grants only what the public order page already shows for that one order, and orders live for one morning. Accepted risk; re-`/start` just re-links (`orderId @unique` upsert, last writer wins). |
| Duplicate links | Same — upsert on `orderId`; one chat per order. Legitimate case: customer restarts the bot. |
| Customer blocked the bot | `sendMessage` returns 403 → drop silently, delete the link so we stop trying. |
| Unsubscribe | `/stop` deletes all links for the chat. |
| Webhook forgery | `secret_token` header check (§3.2). |
| Rate limits | Irrelevant at 10 orders/day; noted for completeness: ≤1 msg/s per chat, ~30 msg/s global broadcast cap (paid beyond that). The P3 digest loop should still space sends by ~100 ms as a habit. |
| Kill switch | `Settings.telegramEnabled = false` disables all customer sends and hides the opt-in button. |

## 6. Operator notifications (phase 1, same bot)

`TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID` already exist in env for exactly this. On order creation, fire-and-forget to `TELEGRAM_CHAT_ID`:

> 🆕 Заказ №{n} — {customerName} ({сосед/коллега}), {total} ₸, на {scheduledFor}. {comment?}

Same `sendMessage` helper, same failure policy (never block order creation). This replaces Айгерим polling the kitchen dashboard and is ~1 hour of work on top of the customer flow.

## 7. Rollout phases

| Phase | What | Trigger / effort |
|---|---|---|
| **P1 — Telegram** | Bot, `TelegramLink`, webhook, opt-in button, status dispatch, operator ping | Now. **~1 day** |
| **P2 — WhatsApp** | Cloud API direct or via BSP (360dialog / Twilio). Requires Meta business verification, dedicated number, approved utility templates. Design around the free 24h service window (customer sends first message via `wa.me` link) to keep cost ≈ 0 | When >25–30 orders/day or repeated customer requests. ~2–3 dev-days + verification lead time (days–weeks, external) |
| **P3 — Morning digest** | Evening-before ping using `Order.scheduledFor`: «🌅 Завтра у вас бронь на 07:35» — a cron over tomorrow's linked orders | After P1 proves engagement. ~0.5 day |

## 8. Effort estimate (P1 breakdown)

| Task | Est. |
|---|---|
| BotFather setup, `setWebhook`, env plumbing | 0.5 h |
| `TelegramLink` model + migration | 0.5 h |
| `src/lib/telegram.ts` (sendMessage, token HMAC, copy map) | 1.5 h |
| `/api/telegram/webhook` (start/stop, secret check) | 2 h |
| Opt-in button on order page | 1 h |
| Dispatch hook in status route | 1 h |
| Operator new-order ping | 1 h |
| Manual E2E + blocked-bot / bad-payload tests | 1.5 h |
| **Total** | **~9 h ≈ 1 day** |

---

*Pricing/API facts verified 2026-07: [Meta — WhatsApp Business Platform pricing](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing) (per-message billing since 2025-07-01; utility free in 24h service window; KZ priced via regional bucket, no standalone rate); [Twilio SMS pricing, Kazakhstan](https://www.twilio.com/en-us/sms/pricing/kz) ($0.3382/msg); [Telegram bot deep linking](https://core.telegram.org/bots/features#deep-linking) (64-char `start` payload, `A-Za-z0-9_-`); [Telegram Bot FAQ](https://core.telegram.org/bots/faq) (free; 1 msg/s per chat, ~30 msg/s broadcast).*
