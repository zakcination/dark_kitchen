import Link from "next/link";
import { notFound } from "next/navigation";
import { getMenuItem } from "@/lib/menu";
import { ItemCustomizer } from "./ItemCustomizer";

// Dynamic: depends on publish/exclusive state + current time (§5.2).
export const dynamic = "force-dynamic";

// Next 16: params is a Promise and must be awaited.
export default async function MenuItemPage({ params }: { params: Promise<{ sku: string }> }) {
  const { sku } = await params;
  const item = await getMenuItem(sku);
  if (!item) notFound();

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-6">
      <Link href="/menu" className="text-sm text-zinc-500 hover:underline">
        ← Меню
      </Link>
      <header className="mt-3 mb-5">
        <h1 className="text-2xl font-semibold tracking-tight">{item.name}</h1>
        {item.description && <p className="mt-1 text-zinc-500">{item.description}</p>}
      </header>
      <ItemCustomizer item={item} />
    </main>
  );
}
