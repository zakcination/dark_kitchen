// Telegram notifications (docs/messaging-design.md, Phase 1).
//
// DORMANT-SAFE: every function no-ops when TELEGRAM_BOT_TOKEN is unset, so the
// feature ships dark and lights up the moment env vars appear. Sends are
// best-effort with a hard 3s timeout — a Telegram outage must NEVER block the
// kitchen flow or an order write.
import { createHmac, timingSafeEqual } from "crypto";

const TOKEN = process.env.TELEGRAM_BOT_TOKEN || "";
const OPERATOR_CHAT = process.env.TELEGRAM_CHAT_ID || "";
const BOT_USERNAME = process.env.TELEGRAM_BOT_USERNAME || "";
const SECRET = process.env.AUTH_COOKIE_SECRET || "dev-secret";

export const telegramConfigured = () => TOKEN !== "";

// ── Deep-link opt-in tokens (no new secrets: HMAC of the order number) ───────
export function linkToken(orderNumber: string): string {
  return createHmac("sha256", SECRET).update(`tg-link:${orderNumber}`).digest("hex").slice(0, 16);
}

export function verifyLinkToken(orderNumber: string, token: string): boolean {
  const expected = Buffer.from(linkToken(orderNumber));
  const got = Buffer.from(token);
  return got.length === expected.length && timingSafeEqual(got, expected);
}

// t.me deep link for the order page button; null while the bot isn't set up.
export function telegramDeepLink(orderNumber: string): string | null {
  if (!telegramConfigured() || !BOT_USERNAME) return null;
  // start payload: A-Za-z0-9_- only, ≤64 chars. "0703-01_a1b2..." fits both.
  return `https://t.me/${BOT_USERNAME}?start=${orderNumber}_${linkToken(orderNumber)}`;
}

// Webhook guard: Telegram echoes this back in X-Telegram-Bot-Api-Secret-Token.
export function webhookSecret(): string {
  return createHmac("sha256", SECRET).update("tg-webhook").digest("hex").slice(0, 32);
}

// ── Bounded, non-throwing Bot API call ───────────────────────────────────────
export async function tg(method: string, payload: Record<string, unknown>): Promise<boolean> {
  if (!telegramConfigured()) return false;
  try {
    const res = await fetch(`https://api.telegram.org/bot${TOKEN}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(3000),
    });
    return res.ok;
  } catch {
    return false; // best-effort by design
  }
}

export function sendMessage(chatId: string | bigint, text: string): Promise<boolean> {
  return tg("sendMessage", { chat_id: chatId.toString(), text });
}

// ── Message copy (calm, §2 tone) ─────────────────────────────────────────────
const STATUS_TEXT: Record<string, (n: string) => string> = {
  ACCEPTED: (n) => `✅ Заказ №${n} подтверждён! Приготовим к вашему времени.`,
  COOKING: (n) => `🍳 Заказ №${n}: ваш завтрак готовится!`,
  READY: (n) => `🥐 Заказ №${n} готов — уже несём!`,
  DELIVERED: (n) => `🌅 Заказ №${n} доставлен. Приятного аппетита!`,
  CANCELLED: (n) => `😔 Заказ №${n} отменён. Напишите нам, если это ошибка.`,
};

export async function notifyStatus(chatId: bigint, orderNumber: string, status: string): Promise<void> {
  const text = STATUS_TEXT[status]?.(orderNumber);
  if (text) await sendMessage(chatId, text);
}

// Operator ping on a new order (same bot, Айгерим's own chat id from env).
export async function notifyOperatorNewOrder(summary: {
  orderNumber: string;
  total: string;
  delivery: string;
  slot: string;
}): Promise<void> {
  if (!OPERATOR_CHAT) return;
  await sendMessage(
    OPERATOR_CHAT,
    `🛎 Новый заказ №${summary.orderNumber}\n${summary.delivery} · ${summary.slot}\n${summary.total}`,
  );
}
