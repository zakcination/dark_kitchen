import { NextResponse } from "next/server";
import { orderInputSchema, createOrder, OrderError } from "@/lib/orders";

// POST /api/orders — create an order. Server validates cap + closed-day BEFORE
// returning success (spec §6.1). Telegram push (§7) is wired in Step 6.
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "BAD_JSON" }, { status: 400 });
  }

  const parsed = orderInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "VALIDATION", issues: parsed.error.flatten() }, { status: 400 });
  }

  try {
    const { orderNumber } = await createOrder(parsed.data);
    return NextResponse.json({ orderNumber }, { status: 201 });
  } catch (e) {
    if (e instanceof OrderError) {
      return NextResponse.json({ error: e.code, message: e.message }, { status: e.status });
    }
    console.error("order creation failed:", e);
    return NextResponse.json({ error: "INTERNAL" }, { status: 500 });
  }
}
