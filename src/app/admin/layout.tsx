import { redirect } from "next/navigation";
import { isAuthed } from "@/lib/auth";
import { AdminNav } from "./AdminNav";

// Guard: /admin/* requires a valid session (§1.2), same passphrase as /kitchen.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!(await isAuthed())) redirect("/login?next=/admin");
  return (
    <>
      <div className="mx-auto max-w-3xl px-4 pt-6">
        <AdminNav />
      </div>
      {children}
    </>
  );
}
