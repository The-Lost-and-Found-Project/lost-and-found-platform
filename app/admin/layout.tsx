import Link from "next/link";
import AdminSectionNav from "@/components/AdminSectionNav";
import { createClient } from "@/lib/supabase/server";
import { canManageStudies, getEffectiveRole } from "@/lib/effective-role";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: profile } = user
    ? await supabase.from("profiles").select("role, preview_role, is_active").eq("id", user.id).maybeSingle()
    : { data: null };
  const activeRole = profile?.is_active === true
    ? getEffectiveRole(profile.role, profile.preview_role)
    : "member";
  const isAdmin = activeRole === "admin";
  const hasStudyAccess = canManageStudies(activeRole);
  const showStudyPilot = process.env.LNF_DISCOVERY_PILOT_ENABLED === "true";

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="lfp-shell flex flex-wrap items-center justify-between gap-3 py-4">
          <Link href={isAdmin ? "/admin" : "/admin/studies"} className="group">
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-indigo-600">
              {isAdmin ? "Administration" : hasStudyAccess ? "Study workspace" : "L&F workspace"}
            </p>
            <p className="mt-1 text-base font-black text-slate-950 group-hover:text-indigo-700">
              {isAdmin ? "Ministry control center" : hasStudyAccess ? "Facilitator & supervisor tools" : "Member app"}
            </p>
          </Link>
          {hasStudyAccess && showStudyPilot && <Link href="/studies/discovery-pilot" className="rounded-xl bg-indigo-700 px-3 py-2 text-xs font-black text-white hover:bg-indigo-800">Open James study pilot</Link>}
          <Link href="/dashboard" className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-black text-slate-800 hover:border-indigo-300 hover:bg-indigo-50">
            Return to member app
          </Link>
        </div>
      </header>
      <div className="lfp-shell grid gap-6 py-5 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10">
        <aside className="lg:sticky lg:top-5 lg:self-start">
          <AdminSectionNav isAdmin={isAdmin} canManageStudies={hasStudyAccess} showStudyPilot={showStudyPilot} />
        </aside>
        <main className="min-w-0">{children}</main>
      </div>
    </div>
  );
}
