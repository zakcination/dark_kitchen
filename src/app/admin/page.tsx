import Link from "next/link";
import { getDashboard, type Dashboard } from "@/lib/dashboard";
import { formatPrice } from "@/lib/format";

export const dynamic = "force-dynamic";

const STATUS_META: { key: keyof Dashboard["statusCounts"]; label: string; color: string }[] = [
  { key: "NEW", label: "Новые", color: "#3b82f6" },
  { key: "ACCEPTED", label: "Приняты", color: "#6366f1" },
  { key: "COOKING", label: "Готовятся", color: "#f97316" },
  { key: "READY", label: "Готовы", color: "#14b8a6" },
  { key: "DELIVERED", label: "Выданы", color: "#16a34a" },
  { key: "CANCELLED", label: "Отменены", color: "#9ca3af" },
];

export default async function AdminPage() {
  const d = await getDashboard();
  const maxRev = Math.max(1, ...d.trend.map((t) => t.revenue));

  return (
    <main className="mx-auto max-w-3xl px-4 pb-24 pt-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold tracking-tight">Дашборд</h1>
        {d.closed ? (
          <span className="rounded-full bg-amber-soft px-3 py-1 text-sm font-bold text-amber">Сегодня закрыто</span>
        ) : (
          <span className="rounded-full bg-fresh-soft px-3 py-1 text-sm font-bold text-fresh">Открыто</span>
        )}
      </div>

      {/* Hero KPI — profit is THE metric this business runs on. */}
      <div className="mt-4 rounded-3xl bg-gradient-to-br from-[#0e9f6e] to-[#057a55] p-5 text-white shadow-soft">
        <div className="text-xs font-bold uppercase tracking-wide text-white/70">Прибыль сегодня</div>
        <div className="mt-1 text-4xl font-extrabold tabular-nums">{formatPrice(d.today.margin)}</div>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm font-semibold text-white/85">
          <span>маржа {Math.round(d.today.marginPct * 100)}%</span>
          <span>выручка {formatPrice(d.today.revenue)}</span>
          <span>себест. {formatPrice(d.today.cogs)}</span>
        </div>
      </div>

      {/* Secondary KPIs */}
      <div className="mt-3 grid grid-cols-3 gap-3">
        <Kpi label="Заказы" value={`${d.today.orders}`} sub={`${d.today.openCount} в работе`} color="#2f5bff" />
        <Kpi label="Средний чек" value={formatPrice(d.today.aov)} sub="на заказ" color="#8b5cf6" />
        <Kpi
          label="Загрузка"
          value={`${d.today.orders}/${d.today.cap}`}
          sub={`${Math.round(d.today.capPct * 100)}%`}
          color="#ff6a3d"
        />
      </div>

      {/* Status breakdown */}
      <section className="mt-6">
        <h2 className="mb-3 text-sm font-bold text-muted">Заказы сегодня по статусам</h2>
        <div className="flex flex-wrap gap-2">
          {STATUS_META.map((s) => (
            <span
              key={s.key}
              className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-sm font-bold shadow-soft"
            >
              <span className="size-2 rounded-full" style={{ backgroundColor: s.color }} />
              {s.label}
              <span className="tabular-nums" style={{ color: s.color }}>
                {d.statusCounts[s.key]}
              </span>
            </span>
          ))}
        </div>
      </section>

      {/* 7-day trend — profit (vivid) inside revenue (muted): the gap IS the cost. */}
      <section className="mt-6 rounded-3xl bg-white p-5 shadow-soft">
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="text-sm font-bold text-muted">Прибыль за 7 дней</h2>
          <span className="text-sm font-bold tabular-nums text-fresh">{formatPrice(d.weekProfit)}</span>
        </div>
        <div className="flex h-32 items-end justify-between gap-2">
          {d.trend.map((t, i) => {
            const last = i === d.trend.length - 1;
            return (
              <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                <div
                  className="relative flex w-full items-end justify-center rounded-t-lg bg-zinc-100"
                  style={{
                    height: `${Math.round((t.revenue / maxRev) * 100)}%`,
                    minHeight: t.revenue > 0 ? "8px" : "2px",
                  }}
                  title={`прибыль ${formatPrice(t.profit)} / выручка ${formatPrice(t.revenue)}`}
                >
                  <div
                    className="w-full rounded-t-lg"
                    style={{
                      height: t.revenue > 0 ? `${Math.round((t.profit / t.revenue) * 100)}%` : "0%",
                      backgroundColor: last ? "#0e9f6e" : "#84e1bc",
                    }}
                  />
                </div>
                <span className={`text-xs font-semibold ${last ? "text-fresh" : "text-muted"}`}>{t.label}</span>
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-xs font-semibold text-muted">
          Серым — выручка, зелёным — прибыль. Зазор между ними — себестоимость.
        </p>
      </section>

      {/* Top items */}
      <section className="mt-6">
        <h2 className="mb-3 text-sm font-bold text-muted">Топ позиций за неделю</h2>
        {d.topItems.length === 0 ? (
          <p className="rounded-3xl bg-white p-6 text-center text-muted shadow-soft">Пока нет продаж</p>
        ) : (
          <ul className="space-y-2">
            {d.topItems.map((it, i) => (
              <li key={it.name} className="flex items-center gap-3 rounded-2xl bg-white p-3.5 shadow-soft">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-sm font-bold text-terracotta">
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1 truncate font-bold">{it.name}</span>
                <span className="shrink-0 text-sm font-semibold text-muted tabular-nums">{it.qty} шт</span>
                <span className="shrink-0 font-bold tabular-nums">{formatPrice(it.revenue)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="mt-6 text-center text-sm">
        <Link href="/admin/economics" className="font-bold text-terracotta underline-offset-4 hover:underline">
          Экономика и себестоимость →
        </Link>
      </p>
    </main>
  );
}

function Kpi({ label, value, sub, color }: { label: string; value: string; sub: string; color: string }) {
  return (
    <div className="rounded-3xl bg-white p-4 shadow-soft">
      <div className="flex items-center gap-2">
        <span className="size-2 rounded-full" style={{ backgroundColor: color }} />
        <span className="text-xs font-bold text-muted">{label}</span>
      </div>
      <div className="mt-2 text-2xl font-extrabold tabular-nums">{value}</div>
      <div className="mt-0.5 text-xs font-semibold text-muted">{sub}</div>
    </div>
  );
}
