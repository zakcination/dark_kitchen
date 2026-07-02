"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatPrice } from "@/lib/format";
import type { KitchenData } from "@/lib/kitchen";
import { formatSlot } from "@/lib/delivery-windows";
import { StatusSlider, stageOf, type SliderStatus } from "./StatusSlider";

type Order = KitchenData["orders"][number];
type Status = Order["status"];
type Modifier = { groupId: string; label: string; priceDelta: number };

// "чт, 4 июля" header for a bookings group.
function bookingDayLabel(d: Date): string {
  return new Intl.DateTimeFormat("ru-RU", { weekday: "short", day: "numeric", month: "long" }).format(d);
}

export function KitchenBoard({ data }: { data: KitchenData }) {
  const router = useRouter();
  const { requests, orders, bookings, ordersToday, cap, isClosed, load, todayStart } = data;

  // Заявки (acceptance inbox, any day) → Сегодня (the morning's work) → Брони
  // (accepted future days). Default to the inbox — confirming is the first job.
  const [tab, setTab] = useState<"requests" | "today" | "bookings">("requests");

  // Transient UI only — no server state mirrored here (avoids set-state-in-effect).
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Select mode for clearing draft/test orders.
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);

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

  function toggleSelect(id: string) {
    setConfirming(false);
    setSelected((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  function exitSelectMode() {
    setSelecting(false);
    setSelected(new Set());
    setConfirming(false);
  }

  async function deleteSelected() {
    if (selected.size === 0) return;
    if (!confirming) {
      setConfirming(true); // first tap arms, second tap deletes
      return;
    }
    setDeleting(true);
    setError(null);
    try {
      const res = await fetch("/api/orders/bulk-delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: [...selected] }),
      });
      if (!res.ok) {
        setError("Не удалось удалить заказы.");
        return;
      }
      exitSelectMode();
      router.refresh();
    } catch {
      setError("Сеть недоступна. Попробуйте ещё раз.");
    } finally {
      setDeleting(false);
    }
  }

  const loadCls =
    load === "full"
      ? "bg-coral-soft text-coral"
      : load === "approaching"
        ? "bg-amber-soft text-amber"
        : "bg-white text-muted";

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-6 pb-32">
      <header className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-2xl font-extrabold tracking-tight">Кухня</h1>
          <div className="flex items-center gap-2">
            {orders.length + bookings.length > 0 && (
              <button
                type="button"
                onClick={() => (selecting ? exitSelectMode() : setSelecting(true))}
                className={`rounded-full px-3 py-1.5 text-sm font-bold transition-colors ${
                  selecting ? "bg-foreground text-white" : "bg-white text-muted shadow-soft"
                }`}
              >
                {selecting ? "Готово" : "Выбрать"}
              </button>
            )}
            <span className={`rounded-full px-3 py-1.5 text-sm font-bold tabular-nums shadow-soft ${loadCls}`}>
              {ordersToday} / {cap}
            </span>
          </div>
        </div>
        <p className="text-sm font-semibold text-muted">
          {isClosed ? "Приём заказов закрыт" : "Приём заказов открыт"}
        </p>
      </header>

      {/* Guilt-free day-off switch (§2) — calm, never alarming. */}
      <section className="mt-4 space-y-3">
        {isClosed ? (
          <>
            <div className="rounded-3xl bg-white p-4 text-center font-semibold text-muted shadow-soft">
              Сегодня закрыто 🌅
            </div>
            <button
              type="button"
              onClick={() => toggleClosed(false)}
              disabled={closing}
              className="btn-primary flex h-12 w-full items-center justify-center rounded-full font-bold text-white disabled:opacity-40"
            >
              {closing ? "Открываем…" : "Открыть"}
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => toggleClosed(true)}
            disabled={closing}
            className="flex h-12 w-full items-center justify-center rounded-full bg-white font-bold text-muted shadow-soft transition-colors hover:text-foreground disabled:opacity-40"
          >
            {closing ? "Закрываем…" : "Закрыть сегодня"}
          </button>
        )}
      </section>

      {error && <p className="mt-4 rounded-2xl bg-amber-soft p-3 text-sm font-semibold text-amber">{error}</p>}

      {/* Tabs: acceptance inbox → today's work → accepted future days (§6.3). */}
      <div className="no-scrollbar mt-6 flex gap-2 overflow-x-auto">
        {(
          [
            { id: "requests", label: `Заявки · ${requests.length}`, hot: requests.length > 0 },
            { id: "today", label: `Сегодня · ${orders.length}`, hot: false },
            { id: "bookings", label: `Брони · ${bookings.length}`, hot: false },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            aria-pressed={tab === t.id}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold tabular-nums transition-colors ${
              tab === t.id
                ? "bg-foreground text-white shadow-soft"
                : t.hot
                  ? "bg-accent-soft text-accent shadow-soft"
                  : "bg-white text-muted shadow-soft"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "requests" ? (
        <section className="mt-4 space-y-3">
          {requests.length === 0 ? (
            <p className="rounded-3xl bg-white p-6 text-center font-semibold text-muted shadow-soft">
              Новых заявок нет ✅
            </p>
          ) : (
            requests.map((order) => (
              <OrderCard
                key={order.id}
                order={order}
                dayLabel={order.serviceDate.getTime() > todayStart ? bookingDayLabel(order.serviceDate) : undefined}
                pending={pendingId === order.id}
                selecting={selecting}
                checked={selected.has(order.id)}
                onToggleSelect={() => toggleSelect(order.id)}
                onAdvance={setStatus}
                onCancel={(id) => setStatus(id, "CANCELLED")}
              />
            ))
          )}
        </section>
      ) : tab === "today" ? (
        <section className="mt-4 space-y-3">
          {orders.length === 0 ? (
            <p className="rounded-3xl bg-white p-6 text-center font-semibold text-muted shadow-soft">
              Пока нет заказов на сегодня
            </p>
          ) : (
            orders.map((order) => (
              <OrderCard
                key={order.id}
                order={order}
                pending={pendingId === order.id}
                selecting={selecting}
                checked={selected.has(order.id)}
                onToggleSelect={() => toggleSelect(order.id)}
                onAdvance={setStatus}
                onCancel={(id) => setStatus(id, "CANCELLED")}
              />
            ))
          )}
        </section>
      ) : (
        <section className="mt-4 space-y-5">
          {bookings.length === 0 ? (
            <p className="rounded-3xl bg-white p-6 text-center font-semibold text-muted shadow-soft">
              Броней на будущие дни нет
            </p>
          ) : (
            groupByDay(bookings).map((g) => (
              <div key={g.key}>
                <h2 className="mb-2 px-1 text-sm font-bold lowercase text-muted">{bookingDayLabel(g.date)}</h2>
                <div className="space-y-3">
                  {g.orders.map((order) => (
                    <OrderCard
                      key={order.id}
                      order={order}
                      booking
                      pending={pendingId === order.id}
                      selecting={selecting}
                      checked={selected.has(order.id)}
                      onToggleSelect={() => toggleSelect(order.id)}
                      onAdvance={setStatus}
                      onCancel={(id) => setStatus(id, "CANCELLED")}
                    />
                  ))}
                </div>
              </div>
            ))
          )}
        </section>
      )}

      {/* Delete bar — only in select mode. Two-tap confirm. */}
      {selecting && (
        <div className="fixed inset-x-0 bottom-0 z-40 bg-gradient-to-t from-canvas via-canvas/95 to-transparent px-4 pb-4 pt-6">
          <div className="mx-auto flex max-w-2xl items-center gap-3">
            <button
              type="button"
              onClick={exitSelectMode}
              className="flex h-13 shrink-0 items-center rounded-full bg-white px-5 text-sm font-bold shadow-soft"
              style={{ height: 52 }}
            >
              Отмена
            </button>
            <button
              type="button"
              onClick={deleteSelected}
              disabled={selected.size === 0 || deleting}
              className={`flex flex-1 items-center justify-center rounded-full text-sm font-bold text-white shadow-soft transition-colors disabled:opacity-40 ${
                confirming ? "bg-red-600" : "bg-red-500"
              }`}
              style={{ height: 52 }}
            >
              {deleting
                ? "Удаляем…"
                : confirming
                  ? `Точно удалить ${selected.size}? Нажмите ещё раз`
                  : `Удалить выбранные (${selected.size})`}
            </button>
          </div>
        </div>
      )}
    </main>
  );
}

// Bookings grouped by service day, ascending (input is already sorted).
function groupByDay(list: Order[]): { key: string; date: Date; orders: Order[] }[] {
  const groups = new Map<number, Order[]>();
  for (const o of list) {
    const k = o.serviceDate.getTime();
    const arr = groups.get(k) ?? [];
    arr.push(o);
    groups.set(k, arr);
  }
  return [...groups.entries()].map(([k, orders]) => ({ key: String(k), date: new Date(k), orders }));
}

function OrderCard({
  order,
  booking = false,
  dayLabel,
  pending,
  selecting,
  checked,
  onToggleSelect,
  onAdvance,
  onCancel,
}: {
  order: Order;
  booking?: boolean;
  dayLabel?: string; // shown on future-day requests so acceptance has context
  pending: boolean;
  selecting: boolean;
  checked: boolean;
  onToggleSelect: () => void;
  onAdvance: (id: string, status: Status) => void;
  onCancel: (id: string) => void;
}) {
  const isCancelled = order.status === "CANCELLED";
  const stage = stageOf(order.status as SliderStatus);

  // Card background tints with the current stage (reference: state = colour).
  const cardStyle = isCancelled
    ? { background: "linear-gradient(160deg, #f4f4f5, #ffffff 60%)" }
    : { background: `linear-gradient(160deg, ${stage.color}16, #ffffff 55%)` };

  const deliveryLine =
    order.deliveryType === "NEIGHBOR"
      ? `🏠 Сосед ${order.neighborUnit ?? ""}`.trim()
      : `🏢 Коллега ${order.colleagueLoc ?? ""}`.trim();

  return (
    <article
      className={`rounded-3xl p-4 shadow-soft transition-all duration-300 ${
        selecting ? "cursor-pointer" : ""
      } ${checked ? "ring-2 ring-red-400" : ""}`}
      style={cardStyle}
      onClick={selecting ? onToggleSelect : undefined}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 text-lg font-extrabold">
            № {order.orderNumber}
            {dayLabel && (
              <span className="rounded-full bg-berry-soft px-2.5 py-0.5 text-sm font-bold lowercase text-berry">
                📅 {dayLabel}
              </span>
            )}
            {order.scheduledFor && (
              <span className="rounded-full bg-white px-2.5 py-0.5 text-sm font-bold tabular-nums shadow-soft">
                🕗 {formatSlot(order.scheduledFor)}
              </span>
            )}
          </p>
          <p className="text-sm font-semibold text-zinc-600">{deliveryLine}</p>
          <p className="text-sm font-semibold text-muted">{order.customerName}</p>
        </div>
        {selecting ? (
          <span
            className={`flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-bold transition-colors ${
              checked ? "bg-red-500 text-white" : "bg-white text-transparent shadow-soft"
            }`}
          >
            ✓
          </span>
        ) : (
          <span
            className="shrink-0 rounded-full px-2.5 py-1 text-xs font-bold text-white"
            style={{ backgroundColor: isCancelled ? "#9ca3af" : stage.color }}
          >
            {isCancelled ? "Отменён" : stage.label}
          </span>
        )}
      </div>

      <ul className="mt-3 space-y-1.5">
        {order.items.map((item) => {
          const mods = (item.selectedModifiers as Modifier[] | null) ?? [];
          return (
            <li key={item.id} className="text-sm">
              <span className="font-bold">
                {item.nameSnapshot} ×{item.quantity}
              </span>
              {mods.length > 0 && (
                <span className="block text-xs font-semibold text-muted">
                  {mods.map((m) => m.label).join(", ")}
                </span>
              )}
            </li>
          );
        })}
      </ul>

      {order.comment && (
        <p className="mt-3 rounded-2xl bg-amber-soft p-3 text-sm font-semibold text-amber-900">
          💬 {order.comment}
        </p>
      )}

      <div className="mt-3 flex items-center justify-between gap-3">
        <span className="text-base font-extrabold tabular-nums">{formatPrice(order.total)}</span>
        {!isCancelled && order.status !== "DELIVERED" && !selecting && (
          <button
            type="button"
            onClick={() => onCancel(order.id)}
            disabled={pending}
            className="rounded-full px-3 py-1.5 text-sm font-semibold text-zinc-400 transition-colors hover:text-red-600 disabled:opacity-40"
          >
            Отмена
          </button>
        )}
      </div>

      {/* Status slide-to-confirm — hidden in select mode; bookings wait for
          their day (no advancing tomorrow's breakfast today). */}
      {!selecting &&
        (isCancelled ? (
          <p className="mt-3 rounded-full bg-zinc-100 py-3 text-center text-sm font-bold text-zinc-400">
            Отменён
          </p>
        ) : booking ? (
          <p className="mt-3 rounded-full bg-fresh-soft py-3 text-center text-sm font-bold text-fresh">
            ✅ Принято — готовим в свой день
          </p>
        ) : (
          <div className="mt-3">
            <StatusSlider
              status={order.status as SliderStatus}
              pending={pending}
              onCommit={(next) => onAdvance(order.id, next)}
            />
          </div>
        ))}
    </article>
  );
}
