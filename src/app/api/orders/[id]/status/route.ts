import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { isAuthed } from "@/lib/auth";
import { notifyStatus } from "@/lib/telegram";

const statusSchema = z.object({
  status: z.enum(["NEW", "ACCEPTED", "COOKING", "READY", "DELIVERED", "CANCELLED"]),
});

// POST /api/orders/[id]/status — kitchen updates an order's status (§6.6). Auth-gated.
// Does NOT touch unitCogs/lineCogs — COGS is immutable after creation (§14.4).
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await isAuthed())) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const { id } = await ctx.params;
  const body = await request.json().catch(() => null);
  const parsed = statusSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "BAD_REQUEST" }, { status: 400 });

  let updated: { orderNumber: string; telegramLink: { chatId: bigint } | null };
  try {
    updated = await prisma.order.update({
      where: { id },
      data: { status: parsed.data.status },
      select: { orderNumber: true, telegramLink: { select: { chatId: true } } },
    });
  } catch (e) {
    // P2025 = record to update not found → genuine 404. Anything else (DB down,
    // timeout) is a real server error and must not masquerade as "not found".
    if (typeof e === "object" && e !== null && "code" in e && (e as { code?: string }).code === "P2025") {
      return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
    }
    console.error("order status update failed", e);
    return NextResponse.json({ error: "INTERNAL" }, { status: 500 });
  }

  // Best-effort customer ping (3s-bounded, never throws) — the status update
  // above has already succeeded whatever happens here.
  if (updated.telegramLink) {
    await notifyStatus(updated.telegramLink.chatId, updated.orderNumber, parsed.data.status);
  }
  return NextResponse.json({ ok: true });
}
