"use client";

import { useState } from "react";
import { useLocation, LOCATIONS, LOCATION_LABEL } from "@/lib/location";
import { useHydrated } from "@/lib/use-hydrated";

// Menu header showing WHERE the order is going (the client's delivery destination):
// Асыл Тас (соседям) or Офис (коллегам). Tap to switch. Service window is a stub
// until real hours exist in Settings.
export function LocationHeader() {
  const location = useLocation((s) => s.location);
  const setLocation = useLocation((s) => s.setLocation);
  const hydrated = useHydrated();
  const [open, setOpen] = useState(false);

  // Before hydration the persisted value is unknown; render the default to avoid
  // a layout shift / hydration mismatch.
  const current = hydrated ? location : "ASYL_TAS";

  return (
    <div className="flex items-center justify-between pt-6">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center gap-2.5 text-left"
      >
        <span className="flex size-10 items-center justify-center rounded-full bg-accent/10 text-lg">📍</span>
        <span>
          <span className="flex items-center gap-1 text-lg font-extrabold leading-tight">
            {LOCATION_LABEL[current]}
            <span className="text-muted">⌄</span>
          </span>
          <span className="block text-xs font-semibold text-muted">до 22:00</span>
        </span>
      </button>

      {/* Avatar affordance (reference: profile circle top-right). Decorative for now. */}
      <span aria-hidden className="flex size-11 items-center justify-center rounded-full bg-white text-xl shadow-soft">
        👤
      </span>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-white p-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="px-1 pb-2 text-sm font-bold text-muted">Куда доставить</p>
            <div className="space-y-2">
              {LOCATIONS.map((l) => {
                const active = current === l.id;
                return (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => {
                      setLocation(l.id);
                      setOpen(false);
                    }}
                    className={[
                      "flex w-full items-center justify-between rounded-2xl p-4 text-left transition-colors",
                      active ? "bg-foreground text-background" : "bg-canvas text-foreground",
                    ].join(" ")}
                  >
                    <span>
                      <span className="block font-bold">{l.label}</span>
                      <span className={`block text-xs font-semibold ${active ? "text-background/80" : "text-muted"}`}>
                        {l.hint}
                      </span>
                    </span>
                    {active && <span className="text-lg">✓</span>}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
