import { getPublishedMenu } from "@/lib/menu";
import { MenuTabs } from "./MenuTabs";
import { LocationHeader } from "./LocationHeader";
import { MenuCard, type CardItem } from "./MenuCard";

// Dynamic: menu depends on publish/exclusive state and current time (§5.2).
export const dynamic = "force-dynamic";

export default async function MenuPage() {
  const categories = await getPublishedMenu();

  return (
    <main className="mx-auto w-full max-w-2xl px-4 pb-28">
      <LocationHeader />

      {categories.length === 0 ? (
        <p className="mt-8 text-muted">Пока нет доступных завтраков.</p>
      ) : (
        <>
          <MenuTabs categories={categories.map((c) => ({ id: c.id, name: c.name }))} />

          <div className="mt-4 space-y-10">
            {categories.map((cat) => (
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
