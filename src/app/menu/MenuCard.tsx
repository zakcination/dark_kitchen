"use client";

import Link from "next/link";
import { useState } from "react";
import { formatPrice } from "@/lib/format";
import { track } from "@/lib/analytics";

export type CardItem = {
  sku: string;
  name: string;
  basePrice: number;
  photoUrl: string | null;
  isSoldOut: boolean;
};

const PLACEHOLDER = "bg-gradient-to-br from-[#f5efe7] via-[#eef1f3] to-[#e4e9ee]";

// Cut-out (transparent background, tightly trimmed) version of the photo.
const cutUrl = (photoUrl: string | null) =>
  photoUrl ? photoUrl.replace("/menu/", "/menu/cut/") : null;

export function MenuCard({ item, variant }: { item: CardItem; variant: "hero" | "grid" }) {
  if (item.isSoldOut) return <SoldOutCard item={item} />;

  if (variant === "grid") {
    const cut = cutUrl(item.photoUrl);
    return (
      <Link
        href={`/menu/${item.sku}`}
        className="group flex h-full flex-col rounded-3xl bg-white p-4 shadow-soft transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98]"
      >
        {/* Cut-out photo floats centered on the white card — no photo background. */}
        <div className="relative aspect-square w-full">
          {cut ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={cut}
              alt={item.name}
              loading="lazy"
              className="absolute inset-0 h-full w-full object-contain transition-transform duration-500 group-hover:scale-[1.04]"
            />
          ) : (
            <div className={`absolute inset-0 rounded-2xl ${PLACEHOLDER}`} />
          )}
        </div>
        <div className="mt-3 line-clamp-2 font-bold leading-snug">{item.name}</div>
        <div className="mt-auto flex items-center justify-between pt-3">
          <span className="font-semibold tabular-nums text-foreground/80">
            {formatPrice(item.basePrice)}
          </span>
          <span className="text-lg leading-none text-muted transition-transform group-hover:translate-x-0.5">
            ›
          </span>
        </div>
      </Link>
    );
  }

  // Hero: photo fills the card; name + price sit inside, bottom-left, on a soft
  // white scrim; a quiet chevron circle sits bottom-right.
  return (
    <Link
      href={`/menu/${item.sku}`}
      className="group block overflow-hidden rounded-[28px] bg-white shadow-soft transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.99]"
    >
      <div className={`relative aspect-square w-full ${PLACEHOLDER}`}>
        {item.photoUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.photoUrl}
            alt={item.name}
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        )}
        <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-white/90 via-white/45 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-5">
          <div className="min-w-0">
            <div className="line-clamp-2 text-xl font-bold leading-snug">{item.name}</div>
            <div className="mt-2 text-lg font-semibold tabular-nums text-foreground/80">
              {formatPrice(item.basePrice)}
            </div>
          </div>
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/80 text-lg text-foreground/50 shadow-soft transition-transform group-hover:translate-x-0.5">
            ›
          </span>
        </div>
      </div>
    </Link>
  );
}

// "coming back soon": horizontal card — grayed cut-out photo left with a dark
// translucent "нет в наличии" pill on it; gray name, price and a calm canvas
// notify pill on the right. No ordering.
function SoldOutCard({ item }: { item: CardItem }) {
  const [notified, setNotified] = useState(false);
  const cut = cutUrl(item.photoUrl);

  return (
    <div className="flex h-full gap-3 rounded-3xl bg-white p-4 shadow-soft">
      <div className="relative w-1/3 shrink-0 self-center">
        <div className="relative aspect-square w-full">
          {cut ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={cut}
              alt={item.name}
              loading="lazy"
              className="absolute inset-0 h-full w-full object-contain opacity-60 grayscale"
            />
          ) : (
            <div className={`absolute inset-0 rounded-2xl opacity-60 ${PLACEHOLDER}`} />
          )}
          <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-xl bg-foreground/45 px-2.5 py-1.5 text-[11px] font-bold text-white backdrop-blur-[2px]">
            нет в наличии
          </span>
        </div>
      </div>
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-3 py-1">
        <div>
          <div className="line-clamp-2 font-bold leading-snug text-muted">{item.name}</div>
          <div className="mt-1 text-sm font-semibold tabular-nums text-muted">
            {formatPrice(item.basePrice)}
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            track("SOLD_OUT_NOTIFY", { sku: item.sku });
            setNotified(true);
          }}
          disabled={notified}
          className={`w-full rounded-full bg-canvas px-4 py-2.5 text-sm font-bold transition-colors disabled:opacity-80 ${
            notified ? "text-fresh" : "text-foreground hover:bg-hairline"
          }`}
        >
          {notified ? "Сообщим ✓" : "Сообщить"}
        </button>
      </div>
    </div>
  );
}
