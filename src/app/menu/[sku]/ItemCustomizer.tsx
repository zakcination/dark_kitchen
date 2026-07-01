"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { MenuItemDetail } from "@/lib/menu";
import { formatPrice, formatDelta } from "@/lib/format";
import { useCart } from "@/lib/cart";

// Interactive detail (§3): live price recompute, no reload. Deltas shown only
// when ≠ 0. BASE_LOCKED ingredients appear ONLY in "Что внутри" text — never as a
// control (that invariant is enforced at the data layer: they're not Modifiers).
export function ItemCustomizer({ item }: { item: MenuItemDetail }) {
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

  const composition = item.recipe
    .filter((r) => r.ingredient.category !== "PACKAGING")
    .map((r) => r.ingredient.displayName);

  return (
    <div className="pb-28">
      {/* Single-select groups (egg method = visual grid; others = radio) */}
      {singleGroups.map((g) => (
        <fieldset key={g.id} className="mb-6">
          <legend className="mb-2 text-sm font-medium text-zinc-700">{g.name}</legend>
          <div className={g.type === "VISUAL_GRID" ? "grid grid-cols-3 gap-2" : "flex flex-col gap-2"}>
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
                    "rounded-xl border p-3 text-left text-sm transition-colors",
                    g.type === "VISUAL_GRID" ? "flex flex-col items-center gap-2 text-center" : "flex items-center justify-between",
                    active ? "border-foreground bg-zinc-50" : "border-zinc-200 hover:border-zinc-300",
                  ].join(" ")}
                >
                  {g.type === "VISUAL_GRID" && (
                    <span className="flex h-14 w-full items-center justify-center rounded-lg bg-zinc-100 text-xs text-zinc-400">
                      {m.photoUrl ? "" : "фото"}
                    </span>
                  )}
                  <span className="font-medium">{m.label}</span>
                  {delta && <span className="text-xs text-zinc-500">{delta}</span>}
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}

      {/* Toggle / multi-toggle groups */}
      {toggleGroups.map((g) => (
        <fieldset key={g.id} className="mb-6">
          <legend className="mb-2 text-sm font-medium text-zinc-700">{g.name}</legend>
          <div className="flex flex-col gap-2">
            {g.modifiers.map((m) => {
              const active = toggled.has(m.id);
              const delta = formatDelta(m.priceDelta);
              return (
                <label
                  key={m.id}
                  className={[
                    "flex cursor-pointer items-center justify-between rounded-xl border p-3 text-sm transition-colors",
                    active ? "border-foreground bg-zinc-50" : "border-zinc-200 hover:border-zinc-300",
                  ].join(" ")}
                >
                  <span className="flex items-center gap-3">
                    <input type="checkbox" checked={active} onChange={() => flip(m.id)} className="size-4 accent-black" />
                    <span className="font-medium">{m.label}</span>
                  </span>
                  {delta && <span className="text-xs text-zinc-500">{delta}</span>}
                </label>
              );
            })}
          </div>
        </fieldset>
      ))}

      {/* Allergens — ALWAYS visible, never collapsed (§3) */}
      {item.allergens.length > 0 && (
        <p className="mb-3 text-sm text-zinc-500">
          <span className="font-medium text-zinc-700">Аллергены: </span>
          {item.allergens.join(", ")}
        </p>
      )}

      {/* "Что внутри" — collapsible; BASE_LOCKED ingredients live here as text only */}
      {composition.length > 0 && (
        <details className="mb-6 rounded-xl border border-zinc-200 p-3 text-sm">
          <summary className="cursor-pointer font-medium text-zinc-700">Что внутри</summary>
          <p className="mt-2 text-zinc-600">{composition.join(", ")}</p>
        </details>
      )}

      {/* Add to cart — live price (§3). Global cart bar (layout) persists across nav. */}
      <div className="mt-2">
        <button
          type="button"
          onClick={handleAdd}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-foreground px-6 font-medium text-background transition-opacity hover:opacity-90"
        >
          + Добавить в корзину {formatPrice(price)}
        </button>
        {added && (
          <p className="mt-2 text-center text-sm text-zinc-500">
            Добавлено.{" "}
            <Link href="/cart" className="font-medium text-foreground underline">
              Перейти в корзину
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}
