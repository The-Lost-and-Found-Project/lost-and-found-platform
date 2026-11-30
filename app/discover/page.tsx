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
        <h1 className="mt-2 text-4xl font-black tracking-[-.045em] text-slate-950 sm:text-5xl">What would help you take your next step?</h1>
        <p className="mt-3 max-w-2xl text-base leading-7 text-slate-600">Start with one honest need. Choose a lane or search by what you need. Scripture, prayer, community, and your account each have a clear home.</p>
        <FindDirectory isStudyLeader={isStudyLeader} isAdmin={role === "admin"} showStudyPilot={showStudyPilot} />
      </div>
    </section>
    <section className="lfp-shell pb-10">
      <details className="rounded-2xl border border-slate-200 bg-white px-5 py-4">
        <summary className="cursor-pointer font-black text-slate-900">Which place should I choose?</summary>
        <div className="mt-3 max-w-4xl space-y-2 text-sm leading-6 text-slate-600">
          <p>Use the Library when you already know you want a study, devotional, collection, audio, or video resource. It also includes Devotions.</p>
          <p>Use Learning Lab for Bible Trivia, Language Insights, Memory Verses, and active learning.</p>
          <p>Use Emmaus when a passage deserves slower, deeper study in Scripture.</p>
        </div>
      </details>
      <p className="mt-4 text-sm text-slate-500">If you are unsure where to begin, start with Scripture and ask God to guide your next step.</p>
    </section>
  </main>;
}
