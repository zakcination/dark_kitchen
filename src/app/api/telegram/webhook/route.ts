import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { webhookSecret, verifyLinkToken, sendMessage } from "@/lib/telegram";

// Telegram webhook (docs/messaging-design.md): handles /start deep-link opt-ins
// and /stop. Guarded by the secret_token Telegram echoes back on every update.
// Always answers 200 — non-2xx makes Telegram retry the same update in a loop.
export async function POST(request: Request) {
  if (request.headers.get("x-telegram-bot-api-secret-token") !== webhookSecret()) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }

  const update = await request.json().catch(() => null);
  const msg = update?.message;
  const chatIdRaw = msg?.chat?.id;
  const text: string = typeof msg?.text === "string" ? msg.text : "";
  if (typeof chatIdRaw !== "number" || !text) return NextResponse.json({ ok: true });
  const chatId = BigInt(chatIdRaw);
  // Public @handle if the user has one set (may be absent); first name is a
  // fallback so the kitchen always has SOME human-readable label.
  const username: string | undefined = typeof msg?.from?.username === "string" ? msg.from.username : undefined;
  const firstName: string | undefined = typeof msg?.from?.first_name === "string" ? msg.from.first_name : undefined;

  try {
    if (text.startsWith("/start ")) {
      // payload: "<orderNumber>_<hmac16>", e.g. "0703-01_a1b2c3d4e5f60718"
      const payload = text.slice(7).trim();
      const sep = payload.lastIndexOf("_");
      const orderNumber = sep > 0 ? payload.slice(0, sep) : "";
      const token = sep > 0 ? payload.slice(sep + 1) : "";

      if (!orderNumber || !verifyLinkToken(orderNumber, token)) {
        await sendMessage(chatId, "Не получилось привязать заказ — откройте ссылку со страницы заказа ещё раз 🙏");
        return NextResponse.json({ ok: true });
      }
      const order = await prisma.order.findUnique({ where: { orderNumber }, select: { id: true } });
      if (!order) {
        await sendMessage(chatId, "Заказ не найден — возможно, он был удалён.");
        return NextResponse.json({ ok: true });
      }
      await prisma.telegramLink.upsert({
        where: { orderId: order.id },
        update: { chatId, username, firstName },
        create: { orderId: order.id, chatId, username, firstName },
      });
      await sendMessage(chatId, `🔔 Готово! Буду присылать статусы заказа №${orderNumber}. Отключить: /stop`);
    } else if (text.startsWith("/stop")) {
      await prisma.telegramLink.deleteMany({ where: { chatId } });
      await sendMessage(chatId, "Уведомления отключены. Хорошего дня! 🌅");
    } else if (text.startsWith("/id")) {
      // Setup helper: the operator asks the bot for her chat id once, then it
      // goes into TELEGRAM_CHAT_ID for new-order pings.
      await sendMessage(chatId, `Ваш chat id: ${chatId}`);
    } else if (text.startsWith("/start")) {
      await sendMessage(chatId, "Привет! Откройте страницу своего заказа и нажмите «Статусы в Telegram» 🙌");
    }
  } catch (e) {
    console.error("telegram webhook failed", e);
  }
  return NextResponse.json({ ok: true });
}
