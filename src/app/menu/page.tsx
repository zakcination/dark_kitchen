import Link from "next/link";
import { getPublishedMenu } from "@/lib/menu";
import { formatPrice } from "@/lib/format";
import { MenuTabs } from "./MenuTabs";
import { LocationHeader } from "./LocationHeader";
import { MenuCard, type CardItem } from "./MenuCard";
import { RepeatOrder } from "./RepeatOrder";
import { PageViewTracker } from "../PageViewTracker";

// Dynamic: menu depends on publish/exclusive state and current time (§5.2).
export const dynamic = "force-dynamic";

export default async function MenuPage() {
  const categories = await getPublishedMenu();

  // Featured hero (Drinkit-style): the first item of the first category, shown
  // full-bleed under the header and excluded from its section below. Skipped if
  // that item is sold out — the hero must always be orderable.
  const first = categories[0]?.items[0];
  const featured = first && !first.isSoldOut ? first : undefined;
  const sections = categories
    .map((c, i) =>
      i === 0 && featured ? { ...c, items: c.items.filter((it) => it.id !== featured.id) } : c,
    )
    .filter((c) => c.items.length > 0);

  return (
    <main className="mx-auto w-full max-w-2xl px-4 pb-32">
      <PageViewTracker path="/menu" />
      <LocationHeader />

      <RepeatOrder />

      {categories.length === 0 ? (
        <p className="mt-8 text-muted">Пока нет доступных завтраков.</p>
      ) : (
        <>
          {featured && (
            <Link href={`/menu/${featured.sku}`} className="group mt-5 block">
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[32px] bg-gradient-to-br from-[#f5efe7] via-[#eef1f3] to-[#e4e9ee]">
                {featured.photoUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={featured.photoUrl}
                    alt={featured.name}
                    className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                )}
              </div>
              <div className="px-4 pb-1 pt-5 text-center">
                <h1 className="text-3xl font-extrabold leading-tight tracking-tight">
                  {featured.name}
                </h1>
                <p className="mt-1.5 font-semibold tabular-nums text-muted">
                  {formatPrice(featured.basePrice)}
                </p>
              </div>
            </Link>
          )}

          {sections.length > 0 && (
            <MenuTabs categories={sections.map((c) => ({ id: c.id, name: c.name }))} />
          )}

          <div className="mt-4 space-y-10">
            {sections.map((cat) => (
              <section key={cat.id} id={`sec-${cat.id}`} className="scroll-mt-24">
                <h2 className="mb-4 text-2xl font-bold lowercase tracking-tight">{cat.name}</h2>
                <ul className={cat.grid ? "grid grid-cols-2 gap-4" : "space-y-4"}>
                  {cat.items.map((item) => (
                    <li key={item.id}>
                      <MenuCard item={item as CardItem} variant={cat.grid ? "grid" : "hero"} />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </>
      )}
    </main>
  );
}
