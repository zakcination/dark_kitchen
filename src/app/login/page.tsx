"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

// useSearchParams() forces client-side bailout, so the reader must live inside a
// Suspense boundary or `next build` fails to prerender /login.
export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const router = useRouter();
  const search = useSearchParams();
  const next = search.get("next") ?? "/kitchen";
  const [passphrase, setPassphrase] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/kitchen/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passphrase }),
      });
      if (!res.ok) {
        setError("Неверная фраза-пароль");
        return;
      }
      router.replace(next);
      router.refresh();
    } catch {
      setError("Сеть недоступна");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-4 py-12">
      <h1 className="mb-6 text-xl font-semibold">Вход для кухни</h1>
      <input
        type="password"
        value={passphrase}
        onChange={(e) => setPassphrase(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && passphrase && submit()}
        placeholder="Фраза-пароль"
        className="w-full rounded-xl border border-zinc-300 px-3 py-2.5 outline-none focus:border-foreground"
      />
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      <button
        onClick={submit}
        disabled={!passphrase || busy}
        className="mt-4 h-12 rounded-full bg-foreground font-medium text-background disabled:opacity-40"
      >
        {busy ? "Проверяем…" : "Войти"}
      </button>
    </main>
  );
}
