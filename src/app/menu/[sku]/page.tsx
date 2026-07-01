import Link from "next/link";
import { notFound } from "next/navigation";
import { getMenuItem } from "@/lib/menu";
import { ItemCustomizer } from "./ItemCustomizer";
import { InfoSheet } from "./InfoSheet";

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
    <main className="mx-auto w-full max-w-2xl px-4 pb-36">
      {/* Hero photo (soft placeholder when none) with a floating back control. */}
      <div className="relative mt-4 aspect-[5/4] w-full overflow-hidden rounded-[28px] bg-gradient-to-br from-[#f5efe7] via-[#eef1f3] to-[#e4e9ee]">
        {item.photoUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.photoUrl} alt={item.name} className="absolute inset-0 h-full w-full object-cover" />
        )}
        <Link
          href="/menu"
          aria-label="Назад в меню"
          className="absolute left-4 top-4 flex size-10 items-center justify-center rounded-full bg-white/90 text-lg text-foreground shadow-sm backdrop-blur"
        >
          ←
        </Link>
      </div>

      <header className="mt-5">
        <h1 className="text-2xl font-extrabold tracking-tight">{item.name}</h1>
        {item.description && <p className="mt-1.5 leading-relaxed text-muted">{item.description}</p>}

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {item.prepTimeMin != null && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-sm font-semibold shadow-sm">
              🕒 ~{item.prepTimeMin} мин
            </span>
          )}
          <InfoSheet
            name={item.name}
            description={item.description}
            composition={composition}
            allergens={item.allergens}
          />
        </div>
      </header>

      {/* Nutrition strip — shown only when facts are known (never invented, §4). */}
      {hasNutrition && (
        <dl className="mt-4 grid grid-cols-4 gap-2 rounded-2xl bg-white p-4 text-center shadow-sm">
          <Stat value={`${item.kcal}`} label="ккал" />
          <Stat value={item.proteinG != null ? `${item.proteinG} г` : "—"} label="белки" />
          <Stat value={item.fatG != null ? `${item.fatG} г` : "—"} label="жиры" />
          <Stat value={item.carbG != null ? `${item.carbG} г` : "—"} label="углеводы" />
        </dl>
      )}

      <ItemCustomizer item={item} weightG={item.weightG} isSoldOut={item.isSoldOut} />
    </main>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <dt className="text-base font-extrabold tabular-nums">{value}</dt>
      <dd className="mt-0.5 text-xs font-semibold text-muted">{label}</dd>
    </div>
  );
}
