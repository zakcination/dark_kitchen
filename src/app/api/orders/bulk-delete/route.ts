import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { isAuthed } from "@/lib/auth";

const schema = z.object({ ids: z.array(z.string().max(100)).min(1).max(100) });

// POST /api/orders/bulk-delete — operator clears draft/test orders selectively.
// Auth-gated. Hard-deletes OrderItems then Orders in one transaction; COGS
// snapshots of the deleted orders vanish with them (intended: these are drafts,
// not real sales — deleting keeps dashboards honest).
export async function POST(request: Request) {
  if (!(await isAuthed())) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "BAD_REQUEST" }, { status: 400 });

  try {
    const [, orders] = await prisma.$transaction([
      prisma.orderItem.deleteMany({ where: { orderId: { in: parsed.data.ids } } }),
      prisma.order.deleteMany({ where: { id: { in: parsed.data.ids } } }),
    ]);
    return NextResponse.json({ deleted: orders.count });
  } catch (e) {
    console.error("bulk delete failed", e);
    return NextResponse.json({ error: "INTERNAL" }, { status: 500 });
  }
}
