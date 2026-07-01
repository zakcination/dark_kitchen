"use client";

import Link from "next/link";
import { useState } from "react";
import { formatPrice } from "@/lib/format";

export type CardItem = {
  sku: string;
  name: string;
  basePrice: number;
  photoUrl: string | null;
  isSoldOut: boolean;
};

const PLACEHOLDER = "bg-gradient-to-br from-[#f5efe7] via-[#eef1f3] to-[#e4e9ee]";

function Photo({
  item,
  className,
  children,
}: {
  item: CardItem;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className={`relative w-full ${PLACEHOLDER} ${className ?? ""}`}>
      {item.photoUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={item.photoUrl} alt={item.name} className="absolute inset-0 h-full w-full object-cover" />
      )}
      {children}
    </div>
  );
}

export function MenuCard({ item, variant }: { item: CardItem; variant: "hero" | "grid" }) {
  if (item.isSoldOut) return <SoldOutCard item={item} variant={variant} />;

  if (variant === "grid") {
    return (
      <Link
        href={`/menu/${item.sku}`}
        className="group block overflow-hidden rounded-3xl bg-white shadow-sm transition-shadow hover:shadow-md"
      >
        <Photo item={item} className="aspect-square" />
        <div className="p-4">
          <div className="line-clamp-2 font-bold leading-tight">{item.name}</div>
          <div className="mt-2 flex items-center justify-between">
            <span className="font-bold tabular-nums text-muted">{formatPrice(item.basePrice)}</span>
            <span className="text-lg text-muted">›</span>
          </div>
        </div>
      </Link>
    );
  }

  return (
    <Link
      href={`/menu/${item.sku}`}
      className="group block overflow-hidden rounded-[28px] bg-white shadow-sm transition-shadow hover:shadow-md"
    >
      <Photo item={item} className="aspect-[5/4]">
        <div className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-white/85 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-5">
          <div className="min-w-0">
            <div className="truncate text-xl font-bold">{item.name}</div>
            <div className="mt-1 font-bold tabular-nums text-muted">{formatPrice(item.basePrice)}</div>
          </div>
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white text-lg text-foreground shadow-sm">
            ›
          </span>
        </div>
      </Photo>
    </Link>
  );
}

// "coming back soon": no ordering, a calm notify affordance instead.
function SoldOutCard({ item, variant }: { item: CardItem; variant: "hero" | "grid" }) {
  const [notified, setNotified] = useState(false);
  const isGrid = variant === "grid";

  return (
    <div className={`overflow-hidden rounded-3xl bg-white shadow-sm ${isGrid ? "" : "rounded-[28px]"}`}>
      <div className="relative">
        <Photo item={item} className={isGrid ? "aspect-square opacity-60" : "aspect-[5/4] opacity-60"}>
          <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-xl bg-black/45 px-3 py-1.5 text-sm font-bold text-white">
            нет в наличии
          </span>
        </Photo>
      </div>
      <div className={`p-4 ${isGrid ? "" : "flex items-center justify-between gap-3"}`}>
        <div className="min-w-0">
          <div className="line-clamp-2 font-bold leading-tight text-muted">{item.name}</div>
          <div className="mt-0.5 font-bold tabular-nums text-muted">{formatPrice(item.basePrice)}</div>
        </div>
        <button
          type="button"
          onClick={() => setNotified(true)}
          disabled={notified}
          className={`rounded-full bg-canvas px-4 py-2 text-sm font-bold text-foreground disabled:opacity-60 ${
            isGrid ? "mt-3 w-full" : "shrink-0"
          }`}
        >
          {notified ? "Сообщим ✓" : "Сообщить"}
        </button>
      </div>
    </div>
  );
}
