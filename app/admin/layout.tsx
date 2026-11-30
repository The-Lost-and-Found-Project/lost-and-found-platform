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
    <div className="min-h-screen bg-[#f7f5ef] text-[#20241f]">
      <header className="border-b border-[#e5e1d8] bg-[#fbfaf7]">
        <div className="lfp-shell flex flex-wrap items-center justify-between gap-3 py-4">
          <Link href={isAdmin ? "/admin" : "/admin/studies"} className="group">
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#6b765d]">
              {isAdmin ? "Administration" : hasStudyAccess ? "Study workspace" : "L&F workspace"}
            </p>
            <p className="mt-1 text-base font-black text-[#20241f] group-hover:text-[#536449]">
              {isAdmin ? "Ministry control center" : hasStudyAccess ? "Facilitator & supervisor tools" : "Member app"}
            </p>
          </Link>
          {hasStudyAccess && showStudyPilot && <Link href="/studies/discovery-pilot" className="rounded-full bg-[#536449] px-4 py-2.5 text-xs font-black text-white hover:bg-[#3f4d37]">Open James study pilot</Link>}
          <Link href="/dashboard" className="rounded-full border border-[#d9d5cb] bg-transparent px-4 py-2.5 text-xs font-black text-[#41463e] hover:border-[#9aa38e] hover:bg-white">
            Return to member app
          </Link>
        </div>
      </header>
      <div className="lfp-shell grid gap-6 py-5 lg:grid-cols-[13.5rem_minmax(0,1fr)] lg:gap-9">
        <aside className="lg:sticky lg:top-5 lg:self-start">
          <AdminSectionNav isAdmin={isAdmin} canManageStudies={hasStudyAccess} showStudyPilot={showStudyPilot} />
        </aside>
        <main className="min-w-0">{children}</main>
      </div>
    </div>
  );
}
