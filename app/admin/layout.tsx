import Link from "next/link";
import AdminSectionNav from "@/components/AdminSectionNav";
import AdminHeaderActions from "@/components/AdminHeaderActions";
import AdminBackButton from "@/components/AdminBackButton";
import { createClient } from "@/lib/supabase/server";
import { canManageStudies, getEffectiveRole } from "@/lib/effective-role";

import { outreachAllowed } from "@/lib/social-outreach/access.mjs";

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
  const showOutreach = isAdmin && outreachAllowed(process.env.LFP_OUTREACH_DRAFTS_ENABLED, user);
  const isSupervisor = activeRole === "supervisor";
  const hasStudyAccess = canManageStudies(activeRole);
  const { data: ministryLeadership } = user && profile?.is_active === true && !isAdmin
    ? await supabase.from("ministry_memberships").select("ministry_slug").eq("user_id", user.id).eq("membership_role", "leader").limit(1)
    : { data: [] };
  const hasMinistryAccess = isAdmin || (ministryLeadership?.length ?? 0) > 0;

  return (
    <div className="min-h-screen bg-[#f7f5ef] text-[#20241f]">
      <header className="sticky top-0 z-50 border-b border-[#d9d5cb] bg-[#fbfaf7]/95 shadow-sm backdrop-blur-md">
        <div className="lfp-shell flex flex-wrap items-center justify-between gap-3 pb-4 pt-[max(1rem,env(safe-area-inset-top))]">
          <Link href={isAdmin ? "/admin" : hasStudyAccess ? "/admin/studies" : hasMinistryAccess ? "/admin/ministries" : "/dashboard"} className="group">
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#536449]">
              {isAdmin ? "Administration" : hasStudyAccess ? "Study workspace" : hasMinistryAccess ? "Ministry workspace" : "L&F workspace"}
            </p>
            <p className="mt-1 text-base font-black text-[#20241f] group-hover:text-[#536449]">
              {isAdmin ? "Ministry control center" : hasStudyAccess ? "Facilitator & supervisor tools" : hasMinistryAccess ? "Ministry leader tools" : "Member app"}
            </p>
          </Link>
          <div className="flex items-center gap-2">
            <AdminBackButton />
            <AdminHeaderActions
              isAdmin={isAdmin}
              isSupervisor={isSupervisor}
              canManageStudies={hasStudyAccess}
              canManageMinistries={hasMinistryAccess}
            showOutreach={showOutreach}
            />
          </div>
        </div>
      </header>
      <div className="lfp-shell grid gap-6 py-5 lg:grid-cols-[13.5rem_minmax(0,1fr)] lg:gap-9">
        <aside className="hidden lg:sticky lg:top-24 lg:block lg:self-start">
          <AdminSectionNav
            isAdmin={isAdmin}
            isSupervisor={isSupervisor}
            canManageStudies={hasStudyAccess}
            canManageMinistries={hasMinistryAccess}
            showOutreach={showOutreach}
          />
        </aside>
        <main className="min-w-0">{children}</main>
      </div>
    </div>
  );
}
