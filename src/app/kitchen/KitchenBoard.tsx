"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatPrice } from "@/lib/format";
import type { KitchenData } from "@/lib/kitchen";

type Order = KitchenData["orders"][number];
type Status = Order["status"];
type Modifier = { groupId: string; label: string; priceDelta: number };

// Forward flow (§6.6). Each step maps to the next status + the Russian action label.
const NEXT: Partial<Record<Status, { status: Status; label: string }>> = {
  NEW: { status: "ACCEPTED", label: "Принять" },
  ACCEPTED: { status: "COOKING", label: "Готовить" },
  COOKING: { status: "READY", label: "Готово" },
  READY: { status: "DELIVERED", label: "Выдан" },
};

const STATUS_BADGE: Record<Status, { label: string; cls: string }> = {
  NEW: { label: "Новый", cls: "bg-blue-50 text-blue-700" },
  ACCEPTED: { label: "Принят", cls: "bg-amber-50 text-amber-700" },
  COOKING: { label: "Готовится", cls: "bg-orange-50 text-orange-700" },
  READY: { label: "Готов", cls: "bg-green-50 text-green-700" },
  DELIVERED: { label: "Выдан", cls: "bg-zinc-100 text-zinc-500" },
  CANCELLED: { label: "Отменён", cls: "bg-zinc-100 text-zinc-400 line-through" },
};

export function KitchenBoard({ data }: { data: KitchenData }) {
  const router = useRouter();
  const { orders, ordersToday, cap, isClosed, load } = data;

  // Transient UI only — no server state mirrored here (avoids set-state-in-effect).
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function setStatus(id: string, status: Status) {
    setPendingId(id);
    setError(null);
    try {
      const res = await fetch(`/api/orders/${id}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        setError("Не удалось обновить заказ. Попробуйте ещё раз.");
        return;
      }
      router.refresh();
    } catch {
      setError("Сеть недоступна. Попробуйте ещё раз.");
    } finally {
      setPendingId(null);
    }
  }

  async function toggleClosed(next: boolean) {
    setClosing(true);
    setError(null);
    try {
      const res = await fetch("/api/service-day", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isClosed: next }),
      });
      if (!res.ok) {
        setError("Не удалось изменить статус дня.");
        return;
      }
      router.refresh();
    } catch {
      setError("Сеть недоступна. Попробуйте ещё раз.");
    } finally {
      setClosing(false);
    }
  }

  const loadCls =
    load === "full"
      ? "bg-red-50 text-red-700"
      : load === "approaching"
        ? "bg-amber-50 text-amber-700"
        : "bg-zinc-100 text-zinc-600";

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-6 pb-24">
      <header className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">Кухня</h1>
          <span className={`rounded-full px-3 py-1 text-sm font-medium tabular-nums ${loadCls}`}>
            Сегодня: {ordersToday} / {cap}
          </span>
        </div>
        <p className="text-sm text-zinc-500">{isClosed ? "Приём заказов закрыт" : "Приём заказов открыт"}</p>
      </header>

      {/* Guilt-free day-off switch (§2) — calm, never alarming. */}
      <section className="mt-4 space-y-3">
        {isClosed ? (
          <>
            <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4 text-center text-zinc-600">
              Сегодня закрыто 🌅
            </div>
            <button
              type="button"
              onClick={() => toggleClosed(false)}
              disabled={closing}
              className="flex h-12 w-full items-center justify-center rounded-full bg-foreground font-medium text-background transition-opacity hover:opacity-90 disabled:opacity-40"
            >
              {closing ? "Открываем…" : "Открыть"}
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => toggleClosed(true)}
            disabled={closing}
            className="flex h-12 w-full items-center justify-center rounded-full border border-zinc-300 font-medium text-zinc-700 transition-opacity hover:opacity-90 disabled:opacity-40"
          >
            {closing ? "Закрываем…" : "Закрыть сегодня"}
          </button>
        )}
      </section>

      {error && <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">{error}</p>}

      <section className="mt-6 space-y-3">
        {orders.length === 0 ? (
          <p className="rounded-2xl border border-zinc-200 p-6 text-center text-zinc-500">
            Пока нет заказов на сегодня
          </p>
        ) : (
          orders.map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              pending={pendingId === order.id}
              onAdvance={setStatus}
              onCancel={(id) => setStatus(id, "CANCELLED")}
            />
          ))
        )}
      </section>
    </main>
  );
}

function OrderCard({
  order,
  pending,
  onAdvance,
  onCancel,
}: {
  order: Order;
  pending: boolean;
  onAdvance: (id: string, status: Status) => void;
  onCancel: (id: string) => void;
}) {
  const badge = STATUS_BADGE[order.status];
  const next = NEXT[order.status];
  const done = order.status === "DELIVERED" || order.status === "CANCELLED";

  const deliveryLine =
    order.deliveryType === "NEIGHBOR"
      ? `🏠 Сосед ${order.neighborUnit ?? ""}`.trim()
      : `🏢 Коллега ${order.colleagueLoc ?? ""}`.trim();

  return (
    <article className="rounded-2xl border border-zinc-200 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-lg font-semibold">№ {order.orderNumber}</p>
          <p className="text-sm text-zinc-600">{deliveryLine}</p>
          <p className="text-sm text-zinc-500">{order.customerName}</p>
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${badge.cls}`}>{badge.label}</span>
      </div>

      <ul className="mt-3 space-y-1.5">
        {order.items.map((item) => {
          const mods = (item.selectedModifiers as Modifier[] | null) ?? [];
          return (
            <li key={item.id} className="text-sm">
              <span className="font-medium">
                {item.nameSnapshot} ×{item.quantity}
              </span>
              {mods.length > 0 && (
                <span className="block text-xs text-zinc-500">{mods.map((m) => m.label).join(", ")}</span>
              )}
            </li>
          );
        })}
      </ul>

      {order.comment && (
        <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">💬 {order.comment}</p>
      )}

      <div className="mt-3 flex items-center justify-between gap-3">
        <span className="text-base font-semibold tabular-nums">{formatPrice(order.total)}</span>
        <div className="flex items-center gap-2">
          {!done && (
            <button
              type="button"
              onClick={() => onCancel(order.id)}
              disabled={pending}
              className="rounded-full px-3 py-2 text-sm text-zinc-500 transition-opacity hover:text-red-600 disabled:opacity-40"
            >
              Отмена
            </button>
          )}
          {next && (
            <button
              type="button"
              onClick={() => onAdvance(order.id, next.status)}
              disabled={pending}
              className="flex h-11 items-center justify-center rounded-full bg-foreground px-6 font-medium text-background transition-opacity hover:opacity-90 disabled:opacity-40"
            >
              {pending ? "…" : next.label}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
