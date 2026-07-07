"use client";

import { useState } from "react";

// "что внутри" pill (translucent, lives on the hero's dark gradient) → white
// bottom sheet with description, composition and allergens.
// NOTE (§3): allergens are ALSO rendered always-visible inline on the page — this
// sheet is an addition, never the only place they appear.
export function InfoSheet({
  name,
  description,
  composition,
  allergens,
}: {
  name: string;
  description: string | null;
  composition: string[];
  allergens: string[];
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-4 py-2 text-sm font-bold text-white backdrop-blur"
      >
        что внутри{" "}
        <span aria-hidden className="text-white/70">
          ⌄
        </span>
      </button>

      {/* Always mounted so both open and close transition (backdrop fades, sheet
          slides up) without any setState-in-effect mount trick. z-[60]: above the
          expanded-group overlay, the tile row and the bottom bar. */}
      <div
        aria-hidden={!open}
        inert={!open}
        onClick={() => setOpen(false)}
        className={[
          "fixed inset-0 z-[60] flex items-end justify-center transition-opacity duration-300 sm:p-4",
          open ? "bg-[#170d0a]/40 opacity-100" : "pointer-events-none opacity-0",
        ].join(" ")}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label={name}
          onClick={(e) => e.stopPropagation()}
          className={[
            "relative max-h-[85vh] w-full max-w-md overflow-y-auto rounded-t-[28px] bg-background p-6 pt-7 shadow-xl transition-transform duration-300 sm:rounded-[28px]",
            open ? "translate-y-0" : "translate-y-full",
          ].join(" ")}
        >
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Закрыть"
            className="absolute right-4 top-4 flex size-11 items-center justify-center rounded-full bg-surface-chip text-lg"
          >
            ✕
          </button>

          <h2 className="mt-3 pr-12 text-2xl font-extrabold tracking-tight">{name}</h2>
          {description && <p className="mt-2 leading-relaxed text-muted">{description}</p>}

          {composition.length > 0 && (
            <section className="mt-5">
              <h3 className="text-lg font-bold">Что внутри</h3>
              <p className="mt-1 leading-relaxed text-muted">{composition.join(", ")}</p>
            </section>
          )}

          {allergens.length > 0 && (
            <section className="mt-5">
              <h3 className="text-lg font-bold">Аллергены</h3>
              <p className="mt-1 leading-relaxed text-muted">{allergens.join(", ")}</p>
            </section>
          )}
        </div>
      </div>
    </>
  );
}
