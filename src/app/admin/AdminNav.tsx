"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/admin", label: "Дашборд" },
  { href: "/admin/economics", label: "Экономика" },
  { href: "/admin/analytics", label: "Аналитика" },
  { href: "/kitchen", label: "Кухня" },
];

export function AdminNav() {
  const path = usePathname();
  return (
    <nav className="no-scrollbar flex gap-2 overflow-x-auto">
      {TABS.map((t) => {
        const active = t.href === "/admin" ? path === "/admin" : path.startsWith(t.href);
        return (
          <Link
            key={t.href}
            href={t.href}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold transition-colors ${
              active ? "bg-foreground text-white shadow-soft" : "bg-white text-muted hover:text-foreground"
            }`}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
