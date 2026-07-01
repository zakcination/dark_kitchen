import { getKitchenData } from "@/lib/kitchen";
import { KitchenBoard } from "./KitchenBoard";

export const dynamic = "force-dynamic";

// Operator kitchen surface (§Step 4). Server-loads today's queue + service state,
// then hands off to the client board for the interactive status/close controls.
export default async function KitchenPage() {
  const data = await getKitchenData();
  return <KitchenBoard data={data} />;
}
