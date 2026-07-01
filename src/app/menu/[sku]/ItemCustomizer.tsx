"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { MenuItemDetail } from "@/lib/menu";
import { formatPrice, formatDelta } from "@/lib/format";
import { useCart } from "@/lib/cart";

// Interactive detail (§3): live price recompute, no reload. Deltas shown only
// when ≠ 0. BASE_LOCKED ingredients appear ONLY in "Что внутри" text — never as a
// control (that invariant is enforced at the data layer: they're not Modifiers).
export function ItemCustomizer({
  item,
  weightG,
  isSoldOut,
}: {
  item: MenuItemDetail;
  weightG?: number | null;
  isSoldOut?: boolean;
}) {
  const singleGroups = item.modifierGroups.filter((g) => g.type === "VISUAL_GRID" || g.type === "RADIO");
  const toggleGroups = item.modifierGroups.filter((g) => g.type === "TOGGLE" || g.type === "MULTI_TOGGLE");

  const [single, setSingle] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const g of singleGroups) {
      const def = g.modifiers.find((m) => m.isDefault) ?? g.modifiers[0];
      if (def) init[g.id] = def.id;
    }
    return init;
  });
  const [toggled, setToggled] = useState<Set<string>>(new Set());

  const price = useMemo(() => {
    let p = item.basePrice;
    for (const g of singleGroups) {
      const sel = g.modifiers.find((m) => m.id === single[g.id]);
      if (sel) p += sel.priceDelta;
    }
    for (const g of toggleGroups) for (const m of g.modifiers) if (toggled.has(m.id)) p += m.priceDelta;
    return p;
  }, [item.basePrice, single, toggled, singleGroups, toggleGroups]);

  const flip = (id: string) =>
    setToggled((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const addToCart = useCart((s) => s.add);
  const [added, setAdded] = useState(false);

  // Bottom-bar meta pill: serving weight if known, else prep time.
  const metaLabel = weightG != null ? `${weightG} г` : item.prepTimeMin != null ? `~${item.prepTimeMin} мин` : null;

  function handleAdd() {
    const allMods = item.modifierGroups.flatMap((g) => g.modifiers);
    const ids = [...Object.values(single), ...toggled];
    const summary = ids
      .map((id) => allMods.find((m) => m.id === id)?.label)
      .filter((l): l is string => Boolean(l))
      .join(", ");
    addToCart({ sku: item.sku, name: item.name, unitPrice: price, modifierIds: ids, modifierSummary: summary });
    setAdded(true);
  }

  return (
    <div className="mt-6 space-y-7">
      {/* Single-select groups (egg method = visual grid; others = radio) */}
      {singleGroups.map((g) => (
        <fieldset key={g.id}>
          <legend className="mb-3 text-base font-bold">{g.name}</legend>
          <div className={g.type === "VISUAL_GRID" ? "grid grid-cols-3 gap-3" : "grid grid-cols-2 gap-3"}>
            {g.modifiers.map((m) => {
              const active = single[g.id] === m.id;
              const delta = formatDelta(m.priceDelta);
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSingle((s) => ({ ...s, [g.id]: m.id }))}
                  aria-pressed={active}
                  className={[
                    "relative flex flex-col items-center gap-2 rounded-2xl bg-white p-4 text-center transition-shadow",
                    active ? "shadow-sm ring-2 ring-accent" : "ring-1 ring-hairline hover:ring-zinc-300",
                  ].join(" ")}
                >
                  {active && <Check />}
                  <span className="flex size-12 items-center justify-center overflow-hidden rounded-full bg-canvas">
                    {m.photoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={m.photoUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <span aria-hidden className="text-lg">🍽️</span>
                    )}
                  </span>
                  <span className="text-sm font-bold leading-tight">{m.label}</span>
                  <span className="text-xs font-semibold text-muted">{delta ?? "0 ₸"}</span>
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}

      {/* Toggle / multi-toggle groups — add-on cards */}
      {toggleGroups.map((g) => (
        <fieldset key={g.id}>
          <legend className="mb-3 text-base font-bold">{g.name}</legend>
          <div className="grid grid-cols-2 gap-3">
            {g.modifiers.map((m) => {
              const active = toggled.has(m.id);
              const delta = formatDelta(m.priceDelta);
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => flip(m.id)}
                  aria-pressed={active}
                  className={[
                    "flex items-center justify-between gap-3 rounded-2xl bg-white p-4 text-left transition-shadow",
                    active ? "shadow-sm ring-2 ring-accent" : "ring-1 ring-hairline hover:ring-zinc-300",
                  ].join(" ")}
                >
                  <span className="min-w-0">
                    <span className="block text-sm font-bold leading-tight">{m.label}</span>
                    {delta && <span className="mt-0.5 block text-xs font-semibold text-muted">{delta}</span>}
                  </span>
                  <span
                    className={[
                      "flex size-8 shrink-0 items-center justify-center rounded-full text-lg font-bold transition-colors",
                      active ? "bg-accent text-white" : "bg-canvas text-foreground",
                    ].join(" ")}
                  >
                    {active ? "✓" : "+"}
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}

      {/* Allergens — ALWAYS visible, never collapsed (§3) */}
      {item.allergens.length > 0 && (
        <div className="rounded-2xl bg-white p-4 ring-1 ring-hairline">
          <p className="text-sm">
            <span className="font-bold">Аллергены: </span>
            <span className="text-muted">{item.allergens.join(", ")}</span>
          </p>
        </div>
      )}

      {/* Fixed action bar (Drinkit-style): meta on the left, blue price CTA on the right. */}
      <div className="fixed inset-x-0 bottom-0 z-30 bg-gradient-to-t from-canvas via-canvas/95 to-transparent px-4 pb-4 pt-6">
        <div className="mx-auto flex max-w-2xl items-center gap-3">
          {isSoldOut ? (
            <div className="flex h-14 flex-1 items-center justify-center rounded-full bg-white text-base font-bold text-muted shadow-sm ring-1 ring-hairline">
              Нет в наличии
            </div>
          ) : (
            <>
              {added ? (
                <Link
                  href="/cart"
                  className="flex h-14 shrink-0 items-center rounded-full bg-white px-5 text-sm font-bold shadow-sm ring-1 ring-hairline"
                >
                  В корзину →
                </Link>
              ) : (
                metaLabel && (
                  <span className="flex h-14 shrink-0 items-center rounded-full bg-white px-5 text-sm font-bold shadow-sm ring-1 ring-hairline tabular-nums">
                    {metaLabel}
                  </span>
                )
              )}
              <button
                type="button"
                onClick={handleAdd}
                className="flex h-14 flex-1 items-center justify-center gap-2 rounded-full bg-accent px-6 text-base font-bold text-white shadow-sm transition-opacity hover:opacity-90 active:opacity-80"
              >
                {added ? "Добавлено ✓" : <>+ {formatPrice(price)}</>}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Check() {
  return (
    <span className="absolute right-2 top-2 flex size-5 items-center justify-center rounded-full bg-accent text-[11px] font-bold text-white">
      ✓
    </span>
  );
}
