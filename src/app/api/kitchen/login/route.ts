import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyPassphrase, setSession } from "@/lib/auth";

// POST /api/kitchen/login — verify passphrase, set session cookie (§1.2).
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = z.object({ passphrase: z.string().min(1) }).safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "BAD_REQUEST" }, { status: 400 });

  if (!(await verifyPassphrase(parsed.data.passphrase))) {
    return NextResponse.json({ error: "WRONG_PASSPHRASE" }, { status: 401 });
  }
  await setSession();
  return NextResponse.json({ ok: true });
}
