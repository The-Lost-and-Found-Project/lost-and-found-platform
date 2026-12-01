import Link from "next/link";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getEffectiveRole } from "@/lib/effective-role";
import { getStudyFormatLabel } from "@/lib/studies/study-format";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function formatTime(value: string | null) {
  if (!value) return "Time not recorded";
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/New_York",
  }).format(new Date(value));
}

export default async function StudyLogPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=%2Fadmin%2Fstudies%2Flog");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role,preview_role,is_active")
    .eq("id", user.id)
    .single();
  if (profile?.is_active !== true || getEffectiveRole(profile.role, profile.preview_role) !== "admin") {
    redirect("/dashboard");
  }

  const db = createAdminClient();
  const { data: sessions } = await db
    .from("study_sessions")
    .select("id,bible_study_id,group_id,facilitator_user_id,scheduled_start,scheduled_end,ended_at,status,live_started_at,live_ended_at")
    .eq("status", "completed")
    .order("scheduled_start", { ascending: false })
    .limit(100);

  const rows = sessions ?? [];
  const studyIds = [...new Set(rows.map((session) => session.bible_study_id))];
  const groupIds = [...new Set(rows.flatMap((session) => session.group_id ? [session.group_id] : []))];
  const personIds = [...new Set(rows.flatMap((session) => [
    ...(session.facilitator_user_id ? [session.facilitator_user_id] : []),
  ]))];
  const sessionIds = rows.map((session) => session.id);

  const [studiesResult, groupsResult, peopleResult, participantsResult] = await Promise.all([
    studyIds.length
      ? db.from("bible_studies").select("id,title,subtitle,study_format,is_published").in("id", studyIds)
      : Promise.resolve({ data: [] }),
    groupIds.length
      ? db.from("study_groups").select("id,name").in("id", groupIds)
      : Promise.resolve({ data: [] }),
    personIds.length
      ? db.from("profiles").select("id,full_name,email").in("id", personIds)
      : Promise.resolve({ data: [] }),
    sessionIds.length
      ? db.from("study_session_participants").select("study_session_id,user_id").in("study_session_id", sessionIds)
      : Promise.resolve({ data: [] }),
  ]);

  const studyMap = new Map((studiesResult.data ?? []).map((study: any) => [study.id, study]));
  const groupMap = new Map((groupsResult.data ?? []).map((group: any) => [group.id, group.name]));
  const personMap = new Map((peopleResult.data ?? []).map((person: any) => [person.id, person.full_name || person.email || "Assigned facilitator"]));
  const participantIdsBySession = new Map<string, string[]>();
  for (const participant of participantsResult.data ?? []) {
    const current = participantIdsBySession.get(participant.study_session_id) ?? [];
    current.push(participant.user_id);
    participantIdsBySession.set(participant.study_session_id, current);
  }
  const totalParticipants = [...participantIdsBySession.values()].reduce((total, ids) => total + ids.length, 0);

  return (
    <main className="space-y-7 pb-16">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.18em] text-indigo-700">Administration · Studies</p>
          <h1 className="mt-2 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">Study log</h1>
          <p className="mt-2 max-w-2xl text-base leading-7 text-slate-600">
            A record of completed study gatherings, their delivery format, facilitator, group, and assigned roster.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/studies" className="rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-black text-slate-800 hover:bg-slate-50">Study publishing</Link>
          <Link href="/admin/meetings" className="rounded-xl bg-slate-950 px-4 py-3 text-sm font-black text-white hover:bg-slate-800">Gatherings &amp; sessions</Link>
        </div>
      </header>

      <section className="grid gap-3 sm:grid-cols-2" aria-label="Study log overview">
        <article className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-black uppercase tracking-[0.14em] text-slate-500">Completed gatherings</p>
          <p className="mt-2 text-3xl font-black text-slate-950">{rows.length}</p>
          <p className="mt-1 text-sm text-slate-500">Most recent 100 completed sessions</p>
        </article>
        <article className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-black uppercase tracking-[0.14em] text-slate-500">Assigned roster entries</p>
          <p className="mt-2 text-3xl font-black text-slate-950">{totalParticipants}</p>
          <p className="mt-1 text-sm text-slate-500">People assigned to those sessions</p>
        </article>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white px-5 sm:px-6" aria-labelledby="study-log-heading">
        <div className="border-b border-slate-200 py-4">
          <h2 id="study-log-heading" className="text-xl font-black text-slate-950">Completed studies</h2>
        </div>
        {rows.length ? (
          <div className="divide-y divide-slate-200">
            {rows.map((session) => {
              const study = studyMap.get(session.bible_study_id);
              const roster = participantIdsBySession.get(session.id) ?? [];
              return (
                <article key={session.id} id={`log-${session.id}`} className="py-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-black text-slate-950">{study?.title ?? "Bible study"}</h3>
                        <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-black uppercase tracking-wide text-emerald-800">Completed</span>
                      </div>
                      {study?.subtitle && <p className="mt-1 text-sm font-semibold text-slate-600">{study.subtitle}</p>}
                      <p className="mt-2 text-xs font-black uppercase tracking-wide text-slate-500">
                        {getStudyFormatLabel(study?.study_format) ?? "Format not set"} · {groupMap.get(session.group_id) ?? "L&F gathering"}
                      </p>
                      <p className="mt-1 text-sm font-semibold text-slate-600">
                        Scheduled {formatTime(session.scheduled_start)} ET
                        {session.ended_at ? ` · Ended ${formatTime(session.ended_at)} ET` : ""}
                      </p>
                      <p className="mt-1 text-sm text-slate-500">
                        Facilitator: {session.facilitator_user_id ? personMap.get(session.facilitator_user_id) ?? "Assigned facilitator" : "Organizer only"} · {roster.length} assigned participant{roster.length === 1 ? "" : "s"}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Link href={`/admin/studies#session-${session.id}`} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-black text-slate-800 hover:bg-slate-50">Open session</Link>
                      {study?.is_published && <Link href={`/studies/${study.id}`} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-black text-slate-800 hover:bg-slate-50">View study</Link>}
                    </div>
                  </div>
                  {roster.length > 0 && (
                    <p className="mt-3 text-sm text-slate-600">
                      Roster: {roster.map((id) => id === session.facilitator_user_id ? null : id).filter(Boolean).map((id) => id).length} assigned member{roster.length === 1 ? "" : "s"}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        ) : (
          <p className="py-8 text-sm text-slate-500">No completed study gatherings have been logged yet.</p>
        )}
      </section>
    </main>
  );
}
