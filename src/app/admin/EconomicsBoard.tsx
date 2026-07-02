"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { formatPrice } from "@/lib/format";
import type { Economics } from "@/lib/economics";

type Ingredient = Economics["ingredients"][number];

export function EconomicsBoard({ data }: { data: Economics }) {
  const router = useRouter();
  const { ingredients, nullCostIngredients, economics } = data;

  // Transient UI only — costs live in props and refresh from the server on save.
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [stockPendingId, setStockPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function saveCost(id: string, raw: string) {
    const trimmed = raw.trim().replace(",", ".");
    // Empty clears the cost back to "unknown"; otherwise require a positive number.
    let costPerUnit: number | null = null;
    if (trimmed !== "") {
      const n = Number(trimmed);
      if (!Number.isFinite(n) || n <= 0) {
        setError("Себестоимость должна быть положительным числом.");
        return;
      }
      costPerUnit = n;
    }

    setPendingId(id);
    setError(null);
    try {
      const res = await fetch(`/api/ingredients/${id}/cost`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ costPerUnit }),
      });
      if (!res.ok) {
        setError("Не удалось сохранить себестоимость. Попробуйте ещё раз.");
        return;
      }
      // Drop the local draft so the row falls back to the refreshed server value,
      // then re-fetch to recompute unit economics.
      setDraft((d) => {
        const next = { ...d };
        delete next[id];
        return next;
      });
      router.refresh();
    } catch {
      setError("Сеть недоступна. Попробуйте ещё раз.");
    } finally {
      setPendingId(null);
    }
  }

  async function toggleStock(id: string, isSoldOut: boolean) {
    setStockPendingId(id);
    setError(null);
    try {
      const res = await fetch(`/api/menu-items/${id}/stock`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isSoldOut }),
      });
      if (!res.ok) {
        setError("Не удалось изменить наличие. Попробуйте ещё раз.");
        return;
      }
      router.refresh();
    } catch {
      setError("Сеть недоступна. Попробуйте ещё раз.");
    } finally {
      setStockPendingId(null);
    }
  }

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-6 pb-24">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Экономика</h1>
        <Link href="/kitchen" className="text-sm text-zinc-500 underline-offset-4 hover:underline">
          ← Кухня
        </Link>
      </header>

      {nullCostIngredients.length > 0 && (
        <div className="mt-4 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <p className="font-semibold">
            ⚠️ {nullCostIngredients.length} ингр. без себестоимости
          </p>
          <p className="mt-1 text-red-700">
            Пока цена не указана, юнит-экономика занижена. Заполните себестоимость ниже — расчёт
            обновится автоматически.
          </p>
        </div>
      )}

      {error && <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">{error}</p>}

      {/* ── Ingredient costs ─────────────────────────────────────────────── */}
      <section className="mt-6 space-y-3">
        <h2 className="text-sm font-medium text-zinc-500">Ингредиенты · себестоимость за единицу</h2>
        <ul className="space-y-2">
          {ingredients.map((ing) => (
            <CostRow
              key={ing.id}
              ing={ing}
              value={draft[ing.id] ?? (ing.costPerUnit?.toString() ?? "")}
              pending={pendingId === ing.id}
              onChange={(v) => setDraft((d) => ({ ...d, [ing.id]: v }))}
              onSave={() => saveCost(ing.id, draft[ing.id] ?? (ing.costPerUnit?.toString() ?? ""))}
            />
          ))}
        </ul>
      </section>

      {/* ── Unit economics ───────────────────────────────────────────────── */}
      <section className="mt-8 space-y-3">
        <h2 className="text-sm font-medium text-zinc-500">Юнит-экономика · все позиции</h2>
        {economics.length === 0 ? (
          <p className="rounded-2xl border border-zinc-200 p-6 text-center text-zinc-500">
            Нет активных позиций
          </p>
        ) : (
          <ul className="space-y-2">
            {economics.map((e) => (
              <li
                key={e.id}
                className={`rounded-2xl border p-4 ${
                  e.incomplete ? "border-red-200 bg-red-50" : "border-zinc-200"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium">{e.name}</p>
                    <p className="text-xs text-zinc-500">{e.sku}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <button
                      type="button"
                      onClick={() => toggleStock(e.id, !e.isSoldOut)}
                      disabled={stockPendingId === e.id}
                      className={`rounded-full px-2.5 py-1 text-xs font-medium transition-opacity hover:opacity-80 disabled:opacity-40 ${
                        e.isSoldOut ? "bg-coral-soft text-coral" : "bg-fresh-soft text-fresh"
                      }`}
                    >
                      {e.isSoldOut ? "нет в наличии" : "в наличии"}
                    </button>
                    {!e.isActive && (
                      <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-medium text-zinc-500">
                        не опубликовано
                      </span>
                    )}
                    {e.incomplete && (
                      <span className="rounded-full bg-red-100 px-2.5 py-1 text-xs font-medium text-red-700">
                        неполная себестоимость
                      </span>
                    )}
                  </div>
                </div>
                <dl className="mt-3 grid grid-cols-4 gap-2 text-sm tabular-nums">
                  <Metric label="Цена" value={formatPrice(e.basePrice)} />
                  <Metric label="Себест." value={formatPrice(e.cogs)} />
                  <Metric label="Маржа" value={formatPrice(e.margin)} />
                  <Metric label="Маржа %" value={`${Math.round(e.marginPct * 100)}%`} />
                </dl>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

function CostRow({
  ing,
  value,
  pending,
  onChange,
  onSave,
}: {
  ing: Ingredient;
  value: string;
  pending: boolean;
  onChange: (v: string) => void;
  onSave: () => void;
}) {
  const missing = ing.costPerUnit === null;
  return (
    <li
      className={`rounded-2xl border p-4 ${missing ? "border-red-200 bg-red-50" : "border-zinc-200"}`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium">
            {ing.displayName} <span className="text-xs font-normal text-zinc-400">/ {ing.unit}</span>
          </p>
          {ing.usedIn.length > 0 && (
            <p className="truncate text-xs text-zinc-500">В составе: {ing.usedIn.join(", ")}</p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <input
            inputMode="decimal"
            value={value}
            placeholder={missing ? "нет цены" : ""}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !pending && onSave()}
            className={`w-24 rounded-xl border px-3 py-2 text-right tabular-nums outline-none focus:border-foreground ${
              missing ? "border-red-300 placeholder:text-red-400" : "border-zinc-300"
            }`}
          />
          <span className="text-sm text-zinc-400">₸</span>
          <button
            type="button"
            onClick={onSave}
            disabled={pending}
            className="rounded-full bg-foreground px-4 py-2 text-sm font-medium text-background transition-opacity hover:opacity-90 disabled:opacity-40"
          >
            {pending ? "…" : "Сохранить"}
          </button>
        </div>
      </div>
    </li>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-zinc-500">{label}</dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  );
}
