import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatPrice } from "@/lib/format";
import { formatSlot } from "@/lib/delivery-windows";
import { telegramDeepLink } from "@/lib/telegram";

export const dynamic = "force-dynamic";

export default async function OrderConfirmationPage({ params }: { params: Promise<{ orderNumber: string }> }) {
  const { orderNumber } = await params;
  const order = await prisma.order.findUnique({
    where: { orderNumber },
    include: { items: true },
  });
  if (!order) notFound();

  // Customer-facing status vocabulary: NEW is a REQUEST until Айгерим accepts it.
  const STATUS_VIEW: Record<string, { text: string; cls: string }> = {
    NEW: { text: "🌅 Заявка отправлена — ждёт подтверждения", cls: "bg-accent-soft text-terracotta" },
    ACCEPTED: { text: "✅ Принят — готовим к вашему времени", cls: "bg-fresh-soft text-fresh" },
    COOKING: { text: "🍳 Готовится", cls: "bg-amber-soft text-amber" },
    READY: { text: "🥐 Готов — уже несём", cls: "bg-fresh-soft text-fresh" },
    DELIVERED: { text: "🌅 Доставлен — приятного аппетита!", cls: "bg-fresh-soft text-fresh" },
    CANCELLED: { text: "Отменён", cls: "bg-zinc-100 text-zinc-500" },
  };
  const view = STATUS_VIEW[order.status] ?? STATUS_VIEW.NEW;

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-10">
      <div className="rounded-2xl border border-zinc-200 p-6">
        <span className={`inline-block rounded-full px-3 py-1.5 text-sm font-bold ${view.cls}`}>{view.text}</span>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">№ {order.orderNumber}</h1>
        {order.scheduledFor && (
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1.5 text-sm font-bold text-terracotta">
            🕗 Доставка{" "}
            {new Intl.DateTimeFormat("ru-RU", {
              timeZone: "Asia/Almaty",
              weekday: "short",
              day: "numeric",
              month: "long",
            }).format(order.scheduledFor)}{" "}
            в {formatSlot(order.scheduledFor)}
          </p>
        )}

        <ul className="mt-6 space-y-2">
          {order.items.map((it) => (
            <li key={it.id} className="flex justify-between text-sm">
              <span>
                {it.nameSnapshot}
                {it.quantity > 1 && <span className="text-zinc-500"> ×{it.quantity}</span>}
              </span>
              <span className="tabular-nums">{formatPrice(it.unitPrice * it.quantity)}</span>
            </li>
          ))}
        </ul>

        <div className="mt-4 flex justify-between border-t border-zinc-200 pt-4">
          <span className="text-zinc-500">Итого</span>
          <span className="text-lg font-semibold tabular-nums">{formatPrice(order.total)}</span>
        </div>

        {/* Transfer payment reminder — red (§6.5) */}
        <p className="mt-5 rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700">
          Оплата переводом. Пожалуйста, переведите {formatPrice(order.total)} — заказ готовим после подтверждения.
        </p>

        {/* Telegram opt-in (docs/messaging-design.md P1) — rendered only once the
            bot env vars exist; the deep link carries an HMAC so it can't be forged. */}
        {telegramDeepLink(order.orderNumber) && (
          <a
            href={telegramDeepLink(order.orderNumber)!}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#2AABEE] font-bold text-white transition-opacity hover:opacity-90"
          >
            🔔 Получать статусы в Telegram
          </a>
        )}
      </div>

      <Link href="/menu" className="mt-6 inline-block text-sm font-medium text-foreground underline">
        Вернуться в меню
      </Link>
    </main>
  );
}
