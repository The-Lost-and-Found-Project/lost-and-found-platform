import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { canManageStudies, getEffectiveRole } from "@/lib/effective-role";
import FindDirectory from "@/components/FindDirectory";

export default async function DiscoverPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=%2Fdiscover");

  const { data: profile } = await supabase.from("profiles").select("role,preview_role,is_active").eq("id", user.id).maybeSingle();
  const role = profile?.is_active === true ? getEffectiveRole(profile.role, profile.preview_role) : "member";
  const isStudyLeader = canManageStudies(role);
  const showStudyPilot = isStudyLeader && process.env.LNF_DISCOVERY_PILOT_ENABLED === "true";

  return <main className="lfp-page min-h-screen pb-28">
    <section className="border-b border-slate-200 bg-gradient-to-br from-white via-slate-50 to-indigo-50/70">
      <div className="lfp-shell py-9 sm:py-12">
        <p className="lfp-eyebrow">Find</p>
        <h1 className="mt-2 text-4xl font-black tracking-[-.045em] text-slate-950 sm:text-5xl">Where would you like to go?</h1>
        <p className="mt-3 max-w-2xl text-base leading-7 text-slate-600">Search by what you need, or choose a place below. Scripture, prayer, community, and your account each have a clear home.</p>
        <FindDirectory isStudyLeader={isStudyLeader} isAdmin={role === "admin"} showStudyPilot={showStudyPilot} />
      </div>
    </section>
    <div className="lfp-shell py-8 text-sm text-slate-500">If you are unsure where to begin, start with Scripture and ask God to guide your next step.</div>
  </main>;
}
