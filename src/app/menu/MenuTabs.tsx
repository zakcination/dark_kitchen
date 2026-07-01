"use client";

import { useEffect, useRef, useState } from "react";

// Sticky lowercase text-tab rail with scroll-spy (Drinkit-style): active tab is
// bold ink, inactive tabs are gray — no pills, no backgrounds. Tapping a tab
// anchor-scrolls to its section.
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

  // Keep the active tab centered in the rail as scroll-spy moves it. Pure DOM
  // scrolling — no state involved.
  useEffect(() => {
    const rail = railRef.current;
    if (!rail || !active) return;
    const el = rail.querySelector<HTMLElement>(`[data-tab="${active}"]`);
    if (!el) return;
    rail.scrollTo({
      left: el.offsetLeft - rail.clientWidth / 2 + el.clientWidth / 2,
      behavior: "smooth",
    });
  }, [active]);

  return (
    <div className="sticky top-0 z-30 -mx-4 mt-2 bg-canvas/80 px-4 py-3 backdrop-blur-md">
      <div ref={railRef} className="no-scrollbar flex items-baseline gap-6 overflow-x-auto">
        {categories.map((c) => (
          <a
            key={c.id}
            data-tab={c.id}
            href={`#sec-${c.id}`}
            className={[
              "shrink-0 whitespace-nowrap text-lg lowercase transition-all duration-200",
              active === c.id ? "font-bold text-foreground" : "font-semibold text-muted",
            ].join(" ")}
          >
            {c.name}
          </a>
        ))}
      </div>
    </div>
  );
}
