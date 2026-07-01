import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { isAuthed } from "@/lib/auth";
import { startOfDay } from "@/lib/service-day";

// POST /api/service-day — close/open TODAY (§14.1 STOP: a ServiceDay ROW keyed by
// date, never a global boolean). Auth-gated. Next calendar day defaults back to open
// with zero manual action (no row = open), so we only ever write today's row.
export async function POST(request: Request) {
  if (!(await isAuthed())) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = z.object({ isClosed: z.boolean() }).safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "BAD_REQUEST" }, { status: 400 });

  const date = startOfDay(new Date());
  const row = await prisma.serviceDay.upsert({
    where: { date },
    update: { isClosed: parsed.data.isClosed },
    create: { date, isClosed: parsed.data.isClosed },
  });
  return NextResponse.json({ date: row.date, isClosed: row.isClosed });
}
