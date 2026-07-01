"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { MenuItemDetail } from "@/lib/menu";
import { formatPrice, formatDelta } from "@/lib/format";
import { useCart } from "@/lib/cart";

type Group = MenuItemDetail["modifierGroups"][number];

// Cut-out variant of a photo — used ONLY for circular thumbnails (§5).
const cutOut = (url: string) => url.replace("/menu/", "/menu/cut/");

const isSingle = (g: Group) => g.type === "VISUAL_GRID" || g.type === "RADIO";

// Grid shape for the expanded option cards: 2x2 for 4+, three slim columns
// for 3, side-by-side pair for 2, one centered card for 1.
function gridFor(n: number): string {
  if (n === 1) return "max-w-48 grid-cols-1";
  if (n === 3) return "max-w-md grid-cols-3";
  return "max-w-sm grid-cols-2";
}

// Interactive detail (§3): live price recompute, no reload. Deltas shown only
// when ≠ 0. BASE_LOCKED ingredients appear ONLY in "Что внутри" text — never as a
// control (that invariant is enforced at the data layer: they're not Modifiers).
//
// Modifier groups render as a row of small tiles; tapping one EXPANDS the group
// into large option cards over the blurred, darkened dish photo.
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

  // Expanded-group overlay. `overlayOpen` drives the opacity/scale transition on an
  // always-mounted layer (so open AND close animate without any setState-in-effect);
  // `activeGroupId` keeps the last opened group rendered during the fade-out.
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);
  const [overlayOpen, setOverlayOpen] = useState(false);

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
  // Meta pill shows serving weight only — prep time is kitchen-internal (§6.3:
  // customers see delivery windows, not cooking estimates).
  const metaLabel = weightG != null ? `${weightG} г` : null;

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

  const openGroup = (id: string) => {
    setActiveGroupId(id);
    setOverlayOpen(true);
  };
  const closeOverlay = () => setOverlayOpen(false);

  const activeGroup = item.modifierGroups.find((g) => g.id === activeGroupId) ?? null;

  // The "face" of a group tile: current pick for single-select groups, first
  // flipped-on option for toggle groups (undefined when nothing is added yet).
  const selectedOf = (g: Group) =>
    isSingle(g) ? g.modifiers.find((m) => m.id === single[g.id]) : g.modifiers.find((m) => toggled.has(m.id));

  return (
    // No space-y here on purpose: it would add margins to the fixed-position
    // overlay/bottom-bar children and shrink their inset-0 coverage.
    <div className="mt-5">
      {/* Allergens — ALWAYS visible, never collapsed (§3) */}
      {item.allergens.length > 0 && (
        <div className="rounded-2xl bg-white p-4 ring-1 ring-hairline">
          <p className="text-sm">
            <span className="font-bold">Аллергены: </span>
            <span className="text-muted">{item.allergens.join(", ")}</span>
          </p>
        </div>
      )}

      {/* Modifier-group tiles. z-50 keeps the row visible ABOVE the blurred overlay
          (z-40); pt-6 gives the active tile's enlarged icon room to pop out of the
          tile without being clipped by the horizontal scroll container. */}
      {item.modifierGroups.length > 0 && (
        <div className="no-scrollbar relative z-50 mt-2 flex gap-3 overflow-x-auto pb-1 pt-6">
          {item.modifierGroups.map((g) => {
            const active = overlayOpen && activeGroupId === g.id;
            const sel = selectedOf(g);
            const toggledCount = isSingle(g) ? 0 : g.modifiers.filter((m) => toggled.has(m.id)).length;
            const hint = isSingle(g) ? (sel?.label ?? "") : toggledCount > 0 ? `✓ ${toggledCount}` : "добавить";
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => openGroup(g.id)}
                aria-expanded={active}
                className="flex w-[104px] shrink-0 flex-col items-center gap-1.5 rounded-2xl bg-white px-2 pb-3 pt-3 shadow-soft transition-transform active:scale-95"
              >
                {/* Fixed-size slot + absolutely positioned circle: when the group is
                    active the circle grows and overflows above the tile (pop-out). */}
                <span className="relative flex size-10 items-center justify-center">
                  <span
                    className={[
                      "absolute left-1/2 flex -translate-x-1/2 items-center justify-center overflow-hidden rounded-full bg-canvas transition-all duration-300",
                      active ? "-top-8 size-16 shadow-soft" : "top-0 size-10",
                    ].join(" ")}
                  >
                    {sel?.photoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={cutOut(sel.photoUrl)} alt="" className="h-full w-full object-cover" />
                    ) : sel ? (
                      <span aria-hidden className={active ? "text-3xl" : "text-xl"}>
                        {modIcon(`${g.name} ${sel.label}`)}
                      </span>
                    ) : (
                      <span aria-hidden className={`font-bold text-muted ${active ? "text-2xl" : "text-lg"}`}>
                        +
                      </span>
                    )}
                  </span>
                </span>
                <span className="max-w-full truncate text-xs font-bold leading-tight">{g.name}</span>
                <span className="max-w-full truncate text-[11px] font-semibold text-muted">{hint}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Expanded group — large option cards over the blurred, darkened dish photo.
          Always mounted: opacity/scale transition both ways, no setState-in-effect. */}
      <div
        aria-hidden={!overlayOpen}
        inert={!overlayOpen}
        onClick={closeOverlay}
        className={[
          "fixed inset-0 z-40 transition-opacity duration-300",
          overlayOpen ? "opacity-100" : "pointer-events-none opacity-0",
        ].join(" ")}
      >
        {item.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.photoUrl}
            alt=""
            aria-hidden
            className="absolute inset-0 h-full w-full scale-105 object-cover blur-md brightness-50"
          />
        ) : (
          <div className="absolute inset-0 bg-zinc-800" />
        )}
        <div className="absolute inset-0 bg-black/10" />

        <div className="relative flex h-full flex-col items-center justify-center px-5 pb-44 pt-20">
          {activeGroup && (
            <div
              role="dialog"
              aria-modal={overlayOpen}
              aria-label={activeGroup.name}
              onClick={(e) => e.stopPropagation()}
              className={[
                "w-full transition-transform duration-300",
                overlayOpen ? "scale-100" : "scale-95",
              ].join(" ")}
            >
              <div className={`mx-auto grid w-full gap-3 ${gridFor(activeGroup.modifiers.length)}`}>
                {activeGroup.modifiers.map((m) => {
                  const selected = isSingle(activeGroup) ? single[activeGroup.id] === m.id : toggled.has(m.id);
                  const delta = formatDelta(m.priceDelta);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() =>
                        isSingle(activeGroup)
                          ? setSingle((s) => ({ ...s, [activeGroup.id]: m.id }))
                          : flip(m.id)
                      }
                      aria-pressed={selected}
                      className={[
                        "flex min-h-48 flex-col items-center gap-1.5 rounded-3xl p-4 pt-5 text-center transition-colors duration-300",
                        selected ? "bg-white text-foreground" : "bg-white/15 text-white backdrop-blur-md",
                      ].join(" ")}
                    >
                      <span
                        className={[
                          "flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-full",
                          selected ? "bg-canvas" : "bg-white/20",
                        ].join(" ")}
                      >
                        {m.photoUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={cutOut(m.photoUrl)} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <span aria-hidden className="text-2xl">
                            {modIcon(`${activeGroup.name} ${m.label}`)}
                          </span>
                        )}
                      </span>
                      <span className="text-sm font-bold leading-tight">{m.label}</span>
                      <span className={`text-xs font-semibold ${selected ? "text-muted" : "text-white/70"}`}>
                        {delta ?? "0 ₸"}
                      </span>
                      <span aria-hidden className="mt-auto pt-2 text-lg font-bold">
                        {selected ? "✓" : "+"}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="mt-5 flex justify-center">
                <button
                  type="button"
                  onClick={closeOverlay}
                  className="rounded-full bg-white/15 px-7 py-2.5 text-sm font-bold text-white backdrop-blur-md"
                >
                  Готово
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom bar — one translucent rounded-full container: meta chip + blue price
          CTA. z-50 keeps it usable above the expanded-group overlay. */}
      <div className="fixed inset-x-0 bottom-0 z-50 px-4 pb-4 pt-2">
        <div className="mx-auto flex max-w-2xl items-center gap-2 rounded-full bg-zinc-200/70 p-1.5 shadow-soft backdrop-blur-md">
          {isSoldOut ? (
            <div className="flex h-12 flex-1 items-center justify-center rounded-full text-base font-bold text-muted">
              Нет в наличии
            </div>
          ) : (
            <>
              {added ? (
                <Link
                  href="/cart"
                  className="flex h-12 shrink-0 items-center rounded-full bg-white px-5 text-sm font-bold"
                >
                  В корзину →
                </Link>
              ) : (
                metaLabel && (
                  <span className="flex h-12 shrink-0 items-center rounded-full bg-white/80 px-6 text-sm font-bold tabular-nums">
                    {metaLabel}
                  </span>
                )
              )}
              <button
                type="button"
                onClick={handleAdd}
                className="btn-primary flex h-12 flex-1 items-center justify-center gap-2 rounded-full px-6 text-base font-bold text-white transition-transform active:scale-[0.98]"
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

// Emoji icon for a modifier, matched on the group name + option label (Russian).
function modIcon(text: string): string {
  const l = text.toLowerCase();
  const has = (...ws: string[]) => ws.some((w) => l.includes(w));
  if (has("глазун", "скрэмбл", "омлет")) return "🍳";
  if (has("варён", "варен", "пашот", "яйц", "яиц")) return "🥚";
  if (has("сыр")) return "🧀";
  if (has("авокадо")) return "🥑";
  if (has("сёмг", "семг", "рыб")) return "🐟";
  if (has("бекон")) return "🥓";
  if (has("сосиск")) return "🌭";
  if (has("каперс")) return "🫒";
  if (has("джем", "клубни", "ягод")) return "🍓";
  if (has("сгущён", "сгущен", "молоч")) return "🥛";
  if (has("сметан")) return "🥣";
  if (has("гранол", "орех", "семечк", "seeds")) return "🥜";
  if (has("размер", "шт")) return "🥞";
  if (has("подогре", "тёпл", "тепл", "горяч")) return "🔥";
  if (has("холод")) return "❄️";
  return "🍽️";
}
