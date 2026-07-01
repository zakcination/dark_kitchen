// Kitchen/admin auth (§1.2): single changeable passphrase (bcrypt hash in Settings,
// seeded from INITIAL_KITCHEN_PASSPHRASE, rotatable from admin). On success we set a
// signed httpOnly cookie; guards recompute + compare it (timing-safe). Node runtime.
import { createHmac, timingSafeEqual } from "crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";

const COOKIE = "kitchen_session";
const MAX_AGE = 60 * 60 * 12; // 12h

function sessionToken(): string {
  // Fail closed: a missing secret in production must never silently fall back to
  // a hardcoded, publicly-computable token that would bypass the passphrase.
  const secret = process.env.AUTH_COOKIE_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("AUTH_COOKIE_SECRET must be set in production");
    }
    return createHmac("sha256", "dev-secret").update("kitchen-v1").digest("hex");
  }
  return createHmac("sha256", secret).update("kitchen-v1").digest("hex");
}

export async function verifyPassphrase(input: string): Promise<boolean> {
  const s = await prisma.settings.findUnique({ where: { id: "singleton" } });
  if (!s?.kitchenPassphraseHash) return false;
  return bcrypt.compare(input, s.kitchenPassphraseHash);
}

export async function isAuthed(): Promise<boolean> {
  const store = await cookies();
  const v = store.get(COOKIE)?.value;
  if (!v) return false;
  const a = Buffer.from(v);
  const b = Buffer.from(sessionToken());
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function setSession(): Promise<void> {
  const store = await cookies();
  store.set(COOKIE, sessionToken(), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: MAX_AGE,
  });
}

export async function clearSession(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE);
}
