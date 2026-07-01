import Link from "next/link";

export default function Home() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-8 px-6 py-24 text-center">
      <div className="space-y-3">
        <h1 className="text-4xl font-semibold tracking-tight">Завтраки от Айгерим</h1>
        <p className="max-w-md text-lg text-zinc-500">
          Домашние завтраки, приготовленные с утра. Для соседей и коллег.
        </p>
      </div>
      <Link
        href="/menu"
        className="inline-flex h-12 items-center justify-center rounded-full bg-foreground px-8 text-base font-medium text-background transition-opacity hover:opacity-90"
      >
        Меню
      </Link>
    </div>
  );
}
