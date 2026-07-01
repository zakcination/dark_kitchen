import { getEconomics } from "@/lib/economics";
import { EconomicsBoard } from "../EconomicsBoard";

export const dynamic = "force-dynamic";

// Ingredient costs + live unit economics (reachable from the admin dashboard).
export default async function EconomicsPage() {
  const data = await getEconomics();
  return <EconomicsBoard data={data} />;
}
