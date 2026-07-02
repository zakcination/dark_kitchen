"use client";

import { useRef, useState } from "react";

export type SliderStatus = "NEW" | "ACCEPTED" | "COOKING" | "READY" | "DELIVERED";

// Sequential stages (§6.6): one full-width slide per transition, blue start → green end.
// `action` = the verb that REACHES this stage (shown on the slide that commits it).
export const STAGES: { status: SliderStatus; label: string; action: string; color: string }[] = [
  { status: "NEW", label: "Заявка", action: "", color: "#3b82f6" }, // blue — requested, awaits acceptance
  { status: "ACCEPTED", label: "Принят", action: "Принять", color: "#6366f1" }, // indigo
  { status: "COOKING", label: "Готовится", action: "Готовить", color: "#f97316" }, // orange
  { status: "READY", label: "Готов", action: "Готово", color: "#14b8a6" }, // teal
  { status: "DELIVERED", label: "Выдан", action: "Выдать", color: "#16a34a" }, // green
];

export function stageOf(status: SliderStatus) {
  return STAGES[STAGES.findIndex((s) => s.status === status)] ?? STAGES[0];
}

const KNOB_W = 104; // px — knob width; travel range is track width minus knob + padding
const COMMIT_AT = 0.85; // release ≥85% of the travel ⇒ commit the transition

// Slide-to-confirm: the whole track is ONE stage transition. Drag the knob to the
// right edge to commit; it springs back otherwise. After commit the server state
// advances and the component re-renders as the NEXT full-width slide.
export function StatusSlider({
  status,
  pending,
  onCommit,
}: {
  status: SliderStatus;
  pending: boolean;
  onCommit: (next: SliderStatus) => void;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [frac, setFrac] = useState(0); // 0..1 knob travel while dragging
  const [dragging, setDragging] = useState(false);

  // Magnet-back (render-time adjustments; the left-transition animates the return):
  // 1) stage advanced → the NEW slide's knob sweeps from the right edge back to start;
  // 2) request finished but stage did NOT advance (failed commit) → spring back too.
  const [seenStatus, setSeenStatus] = useState(status);
  const [seenPending, setSeenPending] = useState(pending);
  if (status !== seenStatus) {
    setSeenStatus(status);
    setFrac(0);
    setDragging(false);
  } else if (pending !== seenPending) {
    setSeenPending(pending);
    if (!pending) setFrac(0);
  }

  const idx = STAGES.findIndex((s) => s.status === status);
  const cur = STAGES[idx];
  const next = idx >= 0 && idx < STAGES.length - 1 ? STAGES[idx + 1] : null;
  const done = !next;

  function fracFrom(e: React.PointerEvent) {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect) return 0;
    return Math.max(0, Math.min(1, (e.clientX - rect.left - KNOB_W / 2) / (rect.width - KNOB_W - 8)));
  }
  function onDown(e: React.PointerEvent) {
    if (pending || done) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDragging(true);
    setFrac(fracFrom(e));
  }
  function onMove(e: React.PointerEvent) {
    if (!dragging) return;
    setFrac(fracFrom(e));
  }
  function onUp() {
    if (!dragging) return;
    setDragging(false);
    if (frac >= COMMIT_AT && next) {
      setFrac(1); // hold at the edge while the request flies
      onCommit(next.status);
    } else {
      setFrac(0); // spring back
    }
  }

  // Progress dots — how far through the sequence this order is.
  const dots = (
    <span className="flex items-center gap-1">
      {STAGES.map((s, i) => (
        <span
          key={s.status}
          className="size-1.5 rounded-full transition-colors duration-300"
          style={{ backgroundColor: i <= idx ? s.color : "#e4e4e7" }}
        />
      ))}
    </span>
  );

  if (done) {
    return (
      <div>
        <div className="mb-1.5 flex items-center justify-between text-xs font-bold">
          <span style={{ color: cur.color }}>✓ {cur.label}</span>
          {dots}
        </div>
        <div
          className="flex h-[52px] items-center justify-center rounded-full text-sm font-bold text-white"
          style={{ backgroundColor: cur.color }}
        >
          ✓ Заказ выдан
        </div>
      </div>
    );
  }

  const pct = pending ? 1 : frac;

  return (
    <div className="select-none">
      <div className="mb-1.5 flex items-center justify-between text-xs font-bold">
        <span style={{ color: cur.color }}>{cur.label}</span>
        {dots}
      </div>

      <div
        ref={trackRef}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        className={`relative h-[52px] touch-none overflow-hidden rounded-full ${
          pending ? "" : "cursor-grab active:cursor-grabbing"
        }`}
        style={{ backgroundColor: `${next.color}1a` }}
      >
        {/* Fill trails the knob in the NEXT stage colour. */}
        <div
          className={`absolute inset-y-0 left-0 rounded-full ${
            dragging ? "" : "transition-[width,opacity] duration-300 ease-out"
          }`}
          style={{
            width: `calc(${pct} * (100% - ${KNOB_W + 8}px) + ${KNOB_W + 4}px)`,
            backgroundColor: next.color,
            opacity: pct > 0.02 ? 1 : 0,
          }}
        />
        {/* Hint label sits mid-track, fades as you drag. */}
        <span
          className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm font-bold transition-opacity"
          style={{ color: next.color, opacity: Math.max(0, 1 - pct * 2.2) }}
        >
          {next.action} →
        </span>
        {/* Knob: pill with the action; turns ✓ at the commit threshold. */}
        <div
          className={`pointer-events-none absolute top-1 flex h-11 items-center justify-center rounded-full bg-white text-sm font-bold shadow-md ${
            dragging ? "" : "transition-[left] duration-300 ease-out"
          }`}
          style={{
            width: KNOB_W,
            left: `calc(${pct} * (100% - ${KNOB_W + 8}px) + 4px)`,
            color: next.color,
          }}
        >
          {pending ? "…" : pct >= COMMIT_AT ? "✓" : `${next.action} ›`}
        </div>
      </div>
    </div>
  );
}
