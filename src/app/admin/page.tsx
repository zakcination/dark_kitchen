import { getEconomics } from "@/lib/economics";
import { EconomicsBoard } from "./EconomicsBoard";

export const dynamic = "force-dynamic";

// Admin economics surface: null-cost ingredient warning + inline cost entry +
// live unit-economics recompute. Server-loads, hands off to the client board.
export default async function AdminPage() {
  const data = await getEconomics();
  return <EconomicsBoard data={data} />;
}
