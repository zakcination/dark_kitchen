import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";

const schema = z.object({
  sessionKey: z.string().min(1).max(100),
  type: z.enum([
    "PAGE_VIEW",
    "ITEM_VIEW",
    "ADD_TO_CART",
    "REMOVE_FROM_CART",
    "CHECKOUT_VIEW",
    "ORDER_PLACED",
    "ORDER_BLOCKED",
    "SOLD_OUT_NOTIFY",
  ]),
  path: z.string().max(200).optional(),
  sku: z.string().max(100).optional(),
  meta: z.record(z.string(), z.unknown()).optional(),
  landingPath: z.string().max(200).optional(),
  referrer: z.string().max(300).optional(),
});

// POST /api/analytics/event — public, unauthenticated, best-effort telemetry.
// Malformed bodies are dropped silently (200 either way): a broken analytics
// client must never surface as a user-facing error, and this endpoint carries
// no money-path authority (never trusted for pricing, auth, or order state).
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ ok: true });

  try {
    const session = await prisma.visitSession.upsert({
      where: { sessionKey: parsed.data.sessionKey },
      update: {},
      create: {
        sessionKey: parsed.data.sessionKey,
        userAgent: request.headers.get("user-agent")?.slice(0, 300) || undefined,
        referrer: parsed.data.referrer,
        landingPath: parsed.data.landingPath,
      },
      select: { id: true },
    });
    await prisma.analyticsEvent.create({
      data: {
        sessionId: session.id,
        type: parsed.data.type,
        path: parsed.data.path,
        sku: parsed.data.sku,
        meta: parsed.data.meta as Prisma.InputJsonValue | undefined,
      },
    });
  } catch (e) {
    console.error("analytics event failed", e);
  }
  return NextResponse.json({ ok: true });
}
