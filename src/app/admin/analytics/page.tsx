import { getBehaviorAnalytics } from "@/lib/behavior-analytics";

export const dynamic = "force-dynamic";

// Admin behavior analytics: session funnel + "why didn't they order" drop-off
// analysis, built from anonymous best-effort AnalyticsEvent tracking (§ session
// analytics). 7-day rolling window — see src/lib/behavior-analytics.ts.
export default async function AnalyticsPage() {
  const d = await getBehaviorAnalytics();
  const maxFunnel = Math.max(1, ...d.funnel.map((s) => s.count));

  return (
    <main className="mx-auto max-w-3xl px-4 pb-24 pt-4">
      <h1 className="text-2xl font-extrabold tracking-tight">Аналитика</h1>

      {/* Sessions + conversion hero */}
      <div className="mt-4 rounded-3xl bg-gradient-to-br from-[#2f5bff] to-[#1a3fd6] p-5 text-white shadow-soft">
        <div className="text-xs font-bold uppercase tracking-wide text-white/70">Конверсия за 7 дней</div>
        <div className="mt-1 text-4xl font-extrabold tabular-nums">{Math.round(d.conversionPct * 100)}%</div>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm font-semibold text-white/85">
          <span>сессий сегодня: {d.sessionsToday}</span>
          <span>за 7 дней: {d.sessions7d}</span>
        </div>
      </div>

      {/* Funnel */}
      <section className="mt-6 rounded-3xl bg-white p-5 shadow-soft">
        <h2 className="mb-4 text-sm font-bold text-muted">Воронка (7 дней, уникальные сессии)</h2>
        <div className="space-y-2.5">
          {d.funnel.map((s, i) => {
            const prev = i > 0 ? d.funnel[i - 1].count : s.count;
            const dropPct = prev > 0 ? Math.round((1 - s.count / prev) * 100) : 0;
            return (
              <div key={s.step}>
                <div className="mb-1 flex items-baseline justify-between text-sm">
                  <span className="font-bold">{s.step}</span>
                  <span className="font-semibold tabular-nums text-muted">
                    {s.count}
                    {i > 0 && dropPct > 0 && <span className="ml-2 text-coral">−{dropPct}%</span>}
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-canvas">
                  <div
                    className="h-full rounded-full bg-accent"
                    style={{ width: `${Math.max(2, Math.round((s.count / maxFunnel) * 100))}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Why they didn't order */}
      <section className="mt-6">
        <h2 className="mb-3 text-sm font-bold text-muted">Почему не заказали</h2>
        <div className="space-y-2">
          {d.silentAbandons > 0 && (
            <div className="flex items-center justify-between rounded-2xl bg-white p-3.5 shadow-soft">
              <span className="font-bold">Ушли на оформлении молча</span>
              <span className="rounded-full bg-coral-soft px-2.5 py-1 text-sm font-bold tabular-nums text-coral">
                {d.silentAbandons}
              </span>
            </div>
          )}
          {d.blockedReasons.map((r) => (
            <div key={r.reason} className="flex items-center justify-between rounded-2xl bg-white p-3.5 shadow-soft">
              <span className="font-bold">{r.label}</span>
              <span className="rounded-full bg-amber-soft px-2.5 py-1 text-sm font-bold tabular-nums text-amber">
                {r.count}
              </span>
            </div>
          ))}
          {d.silentAbandons === 0 && d.blockedReasons.length === 0 && (
            <p className="rounded-2xl bg-white p-4 text-center text-sm text-muted shadow-soft">
              Все, кто дошёл до оформления, заказали ✅
            </p>
          )}
        </div>
      </section>

      {/* Unmet demand: sold-out notify clicks */}
      {d.soldOutDemand.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-3 text-sm font-bold text-muted">Спрос на недоступные позиции</h2>
          <ul className="space-y-2">
            {d.soldOutDemand.map((it) => (
              <li key={it.sku} className="flex items-center justify-between rounded-2xl bg-white p-3.5 shadow-soft">
                <span className="min-w-0 flex-1 truncate font-bold">{it.name}</span>
                <span className="rounded-full bg-berry-soft px-2.5 py-1 text-sm font-bold tabular-nums text-berry">
                  «Сообщить» ×{it.count}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Interest vs conversion per item */}
      <section className="mt-6">
        <h2 className="mb-3 text-sm font-bold text-muted">Смотрят, но не всегда добавляют</h2>
        {d.itemInterest.length === 0 ? (
          <p className="rounded-3xl bg-white p-6 text-center text-muted shadow-soft">Пока нет данных</p>
        ) : (
          <ul className="space-y-2">
            {d.itemInterest.map((it) => {
              const rate = it.views > 0 ? Math.round((it.adds / it.views) * 100) : 0;
              return (
                <li key={it.sku} className="flex items-center gap-3 rounded-2xl bg-white p-3.5 shadow-soft">
                  <span className="min-w-0 flex-1 truncate font-bold">{it.name}</span>
                  <span className="shrink-0 text-sm font-semibold tabular-nums text-muted">{it.views} просм.</span>
                  <span className="shrink-0 text-sm font-semibold tabular-nums text-muted">{it.adds} в корзину</span>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold tabular-nums ${
                      rate >= 50 ? "bg-fresh-soft text-fresh" : "bg-coral-soft text-coral"
                    }`}
                  >
                    {rate}%
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}
