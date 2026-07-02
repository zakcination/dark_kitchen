import { redirect } from "next/navigation";
import { isAuthed } from "@/lib/auth";
import { AdminNav } from "../admin/AdminNav";

// Guard: /kitchen/* requires a valid session (§1.2). Login lives at /login (outside
// this layout) so it isn't itself gated. The operator page selector (Дашборд /
// Экономика / Кухня) renders here too — same nav as the admin surfaces.
export default async function KitchenLayout({ children }: { children: React.ReactNode }) {
  if (!(await isAuthed())) redirect("/login?next=/kitchen");
  return (
    <>
      <div className="mx-auto w-full max-w-2xl px-4 pt-6">
        <AdminNav />
      </div>
      {children}
    </>
  );
}
