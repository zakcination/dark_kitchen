import Link from "next/link";
import { notFound } from "next/navigation";
import { getMenuItem } from "@/lib/menu";
import { ItemCustomizer } from "./ItemCustomizer";
import { InfoSheet } from "./InfoSheet";
import { PageViewTracker } from "../../PageViewTracker";

// Dynamic: depends on publish/exclusive state + current time (§5.2).
export const dynamic = "force-dynamic";

// Next 16: params is a Promise and must be awaited.
export default async function MenuItemPage({ params }: { params: Promise<{ sku: string }> }) {
  const { sku } = await params;
  const item = await getMenuItem(sku);
  if (!item) notFound();

  const composition = item.recipe
    .filter((r) => r.ingredient.category !== "PACKAGING")
    .map((r) => r.ingredient.displayName);

  const hasNutrition = item.kcal != null;

  return (
    <main className="mx-auto w-full max-w-2xl pb-44">
      <PageViewTracker type="ITEM_VIEW" path={`/menu/${sku}`} sku={item.sku} />
      {/* Full-bleed hero — always the FULL photo (§5: cut-outs are only for circles/thumbnails). */}
      <div className="relative aspect-[3/4] max-h-[60vh] w-full overflow-hidden rounded-b-[32px] bg-gradient-to-br from-[#f5efe7] via-[#eef1f3] to-[#e4e9ee]">
        {item.photoUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.photoUrl} alt={item.name} className="absolute inset-0 h-full w-full object-cover" />
        )}

        {/* Dark top gradient carrying the header: back circle, centered title,
            inline nutrition strip and the "что внутри" pill. */}
        <div className="absolute inset-x-0 top-0 bg-gradient-to-b from-black/55 via-black/35 to-transparent px-4 pb-16 pt-4">
          <div className="relative flex min-h-10 items-center justify-center">
            <Link
              href="/menu"
              aria-label="Назад в меню"
              className="absolute left-0 top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/20 text-lg text-white backdrop-blur transition-transform hover:-translate-x-0.5"
            >
              ←
            </Link>
            <h1 className="max-w-[68%] text-center text-xl font-bold leading-tight tracking-tight text-white">
              {item.name}
            </h1>
          </div>

          {/* Nutrition strip — shown only when facts are known (never invented, §4). */}
          {hasNutrition && (
            <dl className="mt-4 grid grid-cols-4 gap-1 text-center">
              <Stat value={`${item.kcal} ккал`} label="энергия" />
              <Stat value={item.proteinG != null ? `${item.proteinG} г` : "—"} label="белки" />
              <Stat value={item.fatG != null ? `${item.fatG} г` : "—"} label="жиры" />
              <Stat value={item.carbG != null ? `${item.carbG} г` : "—"} label="углеводы" />
            </dl>
          )}

          <div className="mt-4 flex justify-center">
            <InfoSheet
              name={item.name}
              description={item.description}
              composition={composition}
              allergens={item.allergens}
            />
          </div>
        </div>
      </div>

      <div className="px-4">
        {item.description && <p className="mt-4 leading-relaxed text-muted">{item.description}</p>}
        <ItemCustomizer item={item} weightG={item.weightG} isSoldOut={item.isSoldOut} />
      </div>
    </main>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-col items-center">
      <dt className="text-base font-bold tabular-nums text-white/85">{value}</dt>
      <dd className="mt-0.5 text-xs font-semibold text-white/60">{label}</dd>
    </div>
  );
}
