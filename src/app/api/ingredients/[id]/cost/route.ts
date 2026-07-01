import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { isAuthed } from "@/lib/auth";

// costPerUnit is ₸ per unit (Float). null clears it back to "unknown" (§4 gate).
// A positive, sanely-bounded number otherwise — no zero/negative costs.
const schema = z.object({ costPerUnit: z.number().positive().max(1_000_000).nullable() });

// POST /api/ingredients/[id]/cost — admin sets/clears an ingredient's unit cost,
// which recomputes live unit economics on the next load. Auth-gated. Never touches
// snapshotted OrderItem COGS (§14.4) — only the ingredient master cost.
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await isAuthed())) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const { id } = await ctx.params;
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "BAD_REQUEST" }, { status: 400 });

  try {
    await prisma.ingredient.update({ where: { id }, data: { costPerUnit: parsed.data.costPerUnit } });
  } catch (e) {
    if (typeof e === "object" && e !== null && "code" in e && (e as { code?: string }).code === "P2025") {
      return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
    }
    console.error("ingredient cost update failed", e);
    return NextResponse.json({ error: "INTERNAL" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
