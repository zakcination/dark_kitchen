import Link from "next/link";
import { getPublishedMenu } from "@/lib/menu";
import { formatPrice } from "@/lib/format";

// Dynamic: menu depends on publish/exclusive state and current time (§5.2).
export const dynamic = "force-dynamic";

export default async function MenuPage() {
  const categories = await getPublishedMenu();

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8">
      <header className="mb-6 flex items-baseline justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Меню</h1>
        <Link href="/" className="text-sm text-zinc-500 hover:underline">
          На главную
        </Link>
      </header>

      {categories.length === 0 ? (
        <p className="text-zinc-500">Пока нет доступных завтраков.</p>
      ) : (
        <div className="space-y-8">
          {categories.map((cat) => (
            <section key={cat.id} aria-labelledby={`cat-${cat.id}`}>
              <h2 id={`cat-${cat.id}`} className="mb-3 text-sm font-medium uppercase tracking-wide text-zinc-500">
                {cat.name}
              </h2>
              <ul className="space-y-3">
                {cat.items.map((item) => (
                  <li key={item.id}>
                    <Link
                      href={`/menu/${item.sku}`}
                      className="flex items-center justify-between rounded-2xl border border-zinc-200 p-4 transition-colors hover:border-zinc-300 hover:bg-zinc-50"
                    >
                      <div>
                        <div className="font-medium">{item.name}</div>
                        {item.description && (
                          <div className="mt-0.5 line-clamp-1 text-sm text-zinc-500">{item.description}</div>
                        )}
                      </div>
                      <div className="shrink-0 pl-4 font-medium tabular-nums">{formatPrice(item.basePrice)}</div>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </main>
  );
}
