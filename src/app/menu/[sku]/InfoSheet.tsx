"use client";

import { useState } from "react";

// "что внутри" pill → bottom-sheet with description, composition and allergens.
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
        className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-bold shadow-sm"
      >
        что внутри <span className="text-muted">⌄</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-6 shadow-xl sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-start justify-between gap-4">
              <h2 className="text-2xl font-extrabold tracking-tight">{name}</h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Закрыть"
                className="flex size-9 shrink-0 items-center justify-center rounded-full bg-canvas text-lg"
              >
                ✕
              </button>
            </div>

            {description && <p className="leading-relaxed text-muted">{description}</p>}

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
      )}
    </>
  );
}
