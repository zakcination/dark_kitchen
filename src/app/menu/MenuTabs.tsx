"use client";

import { useEffect, useRef, useState } from "react";

// Sticky lowercase category rail with scroll-spy (Drinkit-style). The active pill
// tracks which section is in view; tapping a pill smooth-scrolls to it.
export function MenuTabs({ categories }: { categories: { id: string; name: string }[] }) {
  const [active, setActive] = useState<string | undefined>(categories[0]?.id);
  const railRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Observe each section; the topmost intersecting one wins. setState fires from
    // the observer callback (not synchronously in the effect), so it's allowed.
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id.replace("sec-", ""));
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    for (const c of categories) {
      const el = document.getElementById(`sec-${c.id}`);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [categories]);

  return (
    <div className="sticky top-0 z-30 -mx-4 mt-2 bg-canvas/85 px-4 py-3 backdrop-blur">
      <div ref={railRef} className="no-scrollbar flex gap-2 overflow-x-auto">
        {categories.map((c) => (
          <a
            key={c.id}
            href={`#sec-${c.id}`}
            className={[
              "shrink-0 rounded-full px-4 py-2 text-sm font-semibold lowercase transition-colors",
              active === c.id ? "bg-foreground text-white" : "bg-white text-muted",
            ].join(" ")}
          >
            {c.name}
          </a>
        ))}
      </div>
    </div>
  );
}
