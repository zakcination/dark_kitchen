import { redirect } from "next/navigation";
import { isAuthed } from "@/lib/auth";

// Guard: /admin/* requires a valid session (§1.2), same passphrase as /kitchen.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!(await isAuthed())) redirect("/login?next=/admin");
  return <>{children}</>;
}
