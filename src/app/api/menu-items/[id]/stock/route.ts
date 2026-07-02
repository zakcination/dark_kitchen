import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { isAuthed } from "@/lib/auth";

const schema = z.object({ isSoldOut: z.boolean() });

// POST /api/menu-items/[id]/stock — admin flips an item in/out of stock so the
// menu reflects reality without a DB edit. Auth-gated.
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await isAuthed())) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const { id } = await ctx.params;
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "BAD_REQUEST" }, { status: 400 });

  try {
    await prisma.menuItem.update({ where: { id }, data: { isSoldOut: parsed.data.isSoldOut } });
  } catch (e) {
    if (typeof e === "object" && e !== null && "code" in e && (e as { code?: string }).code === "P2025") {
      return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
    }
    console.error("menu item stock update failed", e);
    return NextResponse.json({ error: "INTERNAL" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
