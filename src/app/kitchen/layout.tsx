import { redirect } from "next/navigation";
import { isAuthed } from "@/lib/auth";

// Guard: /kitchen/* requires a valid session (§1.2). Login lives at /login (outside
// this layout) so it isn't itself gated.
export default async function KitchenLayout({ children }: { children: React.ReactNode }) {
  if (!(await isAuthed())) redirect("/login?next=/kitchen");
  return <>{children}</>;
}
