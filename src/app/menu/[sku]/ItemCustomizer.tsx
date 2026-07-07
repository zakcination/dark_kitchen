"use client";

import { useMemo, useState, type CSSProperties } from "react";
import Link from "next/link";
import type { MenuItemDetail } from "@/lib/menu";
import { formatPrice, formatDelta } from "@/lib/format";
import { useCart } from "@/lib/cart";
import { track } from "@/lib/analytics";

type Group = MenuItemDetail["modifierGroups"][number];

// Cut-out variant of a photo — used ONLY for modifier thumbnails (§5). Dedicated
// modifier icons under /menu/icons/ are ALREADY isolated cutouts; only full dish
// photos (/menu/<sku>.webp) need the /cut/ rewrite.
const cutOut = (url: string) => (url.includes("/icons/") ? url : url.replace("/menu/", "/menu/cut/"));

// 3D "pop" for a selected modifier's icon — scales up in place (no vertical drift,
// so it reads as coming toward the viewer) and lifts above the tile via drop-shadow.
// Transforms don't affect layout, so neighbors don't reflow; the selected card's
// z-index (set on the button) lets the enlarged icon overlap adjacent cards.
function popStyle(active: boolean): CSSProperties {
  return {
    transform: active ? "scale(1.9)" : "scale(1)",
    filter: active ? "drop-shadow(0 14px 20px rgba(43,32,16,.5))" : "none",
    transition: "transform .22s cubic-bezier(.34,1.56,.64,1), filter .22s ease",
  };
}

const isSingle = (g: Group) => g.type === "VISUAL_GRID" || g.type === "RADIO";

// Grid shape for the expanded option cards: 2x2 for 4+, three slim columns
// for 3, side-by-side pair for 2, one centered card for 1. sm: variants widen
// the cap on larger viewports so cards don't stay phone-narrow on tablets/desktop.
function gridFor(n: number): string {
  if (n === 1) return "max-w-56 sm:max-w-64 grid-cols-1";
  if (n === 3) return "max-w-sm sm:max-w-md grid-cols-3";
  return "max-w-xs sm:max-w-sm grid-cols-2";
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
  const quantityGroups = item.modifierGroups.filter((g) => g.type === "QUANTITY");

  const [single, setSingle] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const g of singleGroups) {
      const def = g.modifiers.find((m) => m.isDefault) ?? g.modifiers[0];
      if (def) init[g.id] = def.id;
    }
    return init;
  });
  const [toggled, setToggled] = useState<Set<string>>(new Set());
  const [qty, setQty] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    for (const g of item.modifierGroups) {
      if (g.type === "QUANTITY") {
        const mod = g.modifiers[0];
        if (mod) init[g.id] = mod.includedQty;
      }
    }
    return init;
  });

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
    for (const g of quantityGroups) {
      const mod = g.modifiers[0];
      if (!mod) continue;
      const selectedQty = qty[g.id] ?? mod.includedQty;
      p += (selectedQty - mod.includedQty) * mod.priceDelta;
    }
    return p;
  }, [item.basePrice, single, toggled, qty, singleGroups, toggleGroups, quantityGroups]);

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
    const parts = ids
      .map((id) => allMods.find((m) => m.id === id)?.label)
      .filter((l): l is string => Boolean(l));

    for (const g of quantityGroups) {
      const mod = g.modifiers[0];
      if (!mod) continue;
      const selectedQty = qty[g.id] ?? mod.includedQty;
      for (let i = 0; i < selectedQty; i++) ids.push(mod.id);
      if (selectedQty !== mod.includedQty) {
        // "×0" instead of a "Без …" phrase — Russian genitive declension isn't a
        // simple suffix rule ("сосиска" → "сосиски"), so this sidesteps grammar bugs.
        parts.push(`${g.name} ×${selectedQty}`);
      }
    }

    const summary = parts.join(", ");
    addToCart({ sku: item.sku, name: item.name, unitPrice: price, modifierIds: ids, modifierSummary: summary });
    track("ADD_TO_CART", { sku: item.sku });
    setAdded(true);
  }

  const openGroup = (id: string) => {
    setActiveGroupId(id);
    setOverlayOpen(true);
  };
  const closeOverlay = () => setOverlayOpen(false);

  const activeGroup = item.modifierGroups.find((g) => g.id === activeGroupId) ?? null;

  // The "face" of a group tile: current pick for single-select groups, first
  // flipped-on option for toggle groups (undefined when nothing is added yet),
  // the (sole) modifier for QUANTITY groups (icon is always shown, qty is the hint).
  const selectedOf = (g: Group) =>
    isSingle(g)
      ? g.modifiers.find((m) => m.id === single[g.id])
      : g.type === "QUANTITY"
        ? g.modifiers[0]
        : g.modifiers.find((m) => toggled.has(m.id));

  return (
    // No space-y here on purpose: it would add margins to the fixed-position
    // overlay/bottom-bar children and shrink their inset-0 coverage.
    <div className="mt-5">
      {/* Allergens — ALWAYS visible, never collapsed (§3) */}
      {item.allergens.length > 0 && (
        <div className="rounded-2xl bg-background p-4 ring-1 ring-hairline">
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
            const toggledCount = isSingle(g) || g.type === "QUANTITY" ? 0 : g.modifiers.filter((m) => toggled.has(m.id)).length;
            const hint =
              g.type === "QUANTITY"
                ? `×${qty[g.id] ?? sel?.includedQty ?? 0}`
                : isSingle(g)
                  ? (sel?.label ?? "")
                  : toggledCount > 0
                    ? `✓ ${toggledCount}`
                    : "добавить";
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => openGroup(g.id)}
                aria-expanded={active}
                className={[
                  "flex w-[104px] shrink-0 flex-col items-center gap-1.5 rounded-2xl bg-background px-2 pb-3 pt-3 shadow-soft transition-all active:scale-95",
                  active ? "ring-2 ring-foreground" : "ring-1 ring-transparent",
                ].join(" ")}
              >
                {/* Fixed-size slot + absolutely positioned icon — NO circle frame:
                    cut-out icons show full/uncropped. When the group is active the
                    icon grows and overflows above the tile (pop-out). */}
                <span className="relative flex size-10 items-center justify-center">
                  <span
                    className={[
                      "absolute left-1/2 flex -translate-x-1/2 items-center justify-center transition-all duration-300",
                      active ? "-top-8 size-16 drop-shadow-[0_14px_20px_rgba(43,32,16,.5)]" : "top-0 size-10",
                    ].join(" ")}
                  >
                    {sel?.photoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={cutOut(sel.photoUrl)} alt="" className="h-full w-full object-contain" />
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
              {activeGroup.type === "QUANTITY" ? (
                <QuantityStepper
                  group={activeGroup}
                  qty={qty[activeGroup.id] ?? activeGroup.modifiers[0]?.includedQty ?? 0}
                  onChange={(next) => setQty((q) => ({ ...q, [activeGroup.id]: next }))}
                />
              ) : (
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
                        // z-lift while selected so the popped icon overlaps neighbors.
                        style={{ zIndex: selected ? 20 : 1 }}
                        className={[
                          "relative flex min-h-40 flex-col items-center gap-1.5 rounded-3xl p-3 pt-4 text-center transition-all duration-300 sm:min-h-48 sm:p-4 sm:pt-5",
                          selected
                            ? "bg-background text-foreground ring-2 ring-foreground"
                            : "bg-white/15 text-white ring-1 ring-white/25 backdrop-blur-md",
                        ].join(" ")}
                      >
                        {/* No circle frame — icon shows full/uncropped and pops on select. */}
                        <span className="flex size-12 shrink-0 items-center justify-center sm:size-14">
                          {m.photoUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={cutOut(m.photoUrl)} alt="" style={popStyle(selected)} className="h-full w-full object-contain" />
                          ) : (
                            <span aria-hidden className="inline-block text-xl sm:text-2xl" style={popStyle(selected)}>
                              {modIcon(`${activeGroup.name} ${m.label}`)}
                            </span>
                          )}
                        </span>
                        <span className="text-xs font-bold leading-tight sm:text-sm">{m.label}</span>
                        <span className={`text-[11px] font-semibold sm:text-xs ${selected ? "text-muted" : "text-white/70"}`}>
                          {delta ?? "0 ₸"}
                        </span>
                        <span aria-hidden className="mt-auto pt-2 text-lg font-bold">
                          {selected ? "✓" : "+"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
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
        <div className="mx-auto flex max-w-2xl items-center gap-2 rounded-full bg-surface-chip/80 p-1.5 shadow-soft backdrop-blur-md">
          {isSoldOut ? (
            <div className="flex h-12 flex-1 items-center justify-center rounded-full text-base font-bold text-muted">
              Нет в наличии
            </div>
          ) : (
            <>
              {added ? (
                <Link
                  href="/cart"
                  className="flex h-12 shrink-0 items-center rounded-full bg-background px-5 text-sm font-bold"
                >
                  В корзину →
                </Link>
              ) : (
                metaLabel && (
                  <span className="flex h-12 shrink-0 items-center rounded-full bg-background/80 px-6 text-sm font-bold tabular-nums">
                    {metaLabel}
                  </span>
                )
              )}
              <button
                type="button"
                onClick={handleAdd}
                className="btn-primary flex h-12 flex-1 items-center justify-center gap-2 rounded-full px-6 text-base font-extrabold text-accent-ink transition-transform active:scale-[0.98]"
              >
                {added ? "Добавлено ✓" : `Добавить · ${formatPrice(price)}`}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// Stepper card for a QUANTITY group's single modifier (e.g. "Яйца ×2", "Сосиска",
// "Хлеб (тост)") — icon + label + large −/count/+ control, clamped to the
// group's minSelect/maxSelect bounds. Big tap targets (size-14 = 56px, well
// above the 44px minimum) since this replaces a whole overlay's worth of cards.
function QuantityStepper({
  group,
  qty,
  onChange,
}: {
  group: Group;
  qty: number;
  onChange: (next: number) => void;
}) {
  const mod = group.modifiers[0];
  if (!mod) return null;
  const min = group.minSelect;
  const max = group.maxSelect ?? 99;
  const delta = formatDelta((qty - mod.includedQty) * mod.priceDelta);

  return (
    <div className="mx-auto flex w-full max-w-56 flex-col items-center gap-4 rounded-3xl bg-background p-6 pt-7 text-center text-foreground ring-2 ring-foreground sm:max-w-64">
      {/* No circle frame — the cut-out icon shows full/uncropped. */}
      <span className="flex size-16 shrink-0 items-center justify-center sm:size-20">
        {mod.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cutOut(mod.photoUrl)} alt="" className="h-full w-full object-contain" />
        ) : (
          <span aria-hidden className="text-3xl sm:text-4xl">
            {modIcon(`${group.name} ${mod.label}`)}
          </span>
        )}
      </span>
      <span className="text-base font-bold leading-tight">{mod.label}</span>

      <div className="flex items-center gap-4 sm:gap-5">
        <button
          type="button"
          onClick={() => onChange(Math.max(min, qty - 1))}
          disabled={qty <= min}
          aria-label="Меньше"
          className="flex size-12 items-center justify-center rounded-full bg-canvas text-2xl font-bold text-foreground transition-opacity active:scale-95 disabled:opacity-30"
        >
          −
        </button>
        <span className="w-10 text-2xl font-extrabold tabular-nums">{qty}</span>
        <button
          type="button"
          onClick={() => onChange(Math.min(max, qty + 1))}
          disabled={qty >= max}
          aria-label="Больше"
          className="flex size-12 items-center justify-center rounded-full bg-foreground text-2xl font-bold text-[#F6EFE2] transition-opacity active:scale-95 disabled:opacity-30"
        >
          +
        </button>
      </div>

      <span className="text-sm font-semibold text-muted">{delta ?? "включено"}</span>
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
