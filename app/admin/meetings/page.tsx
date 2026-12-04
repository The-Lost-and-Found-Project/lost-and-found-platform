import Link from "next/link";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getEffectiveRole } from "@/lib/effective-role";
import { getStudyFormatLabel } from "@/lib/studies/study-format";
import GeneralMeetingLauncher from "@/components/GeneralMeetingLauncher";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type Session = {
  id: string;
  bible_study_id: string | null;
  meeting_type: string | null;
  meeting_title: string | null;
  group_id: string | null;
  facilitator_user_id: string | null;
  scheduled_start: string;
  scheduled_end: string | null;
  ended_at: string | null;
  status: string;
  google_meeting_uri: string | null;
};

function formatTime(value: string | null) {
  if (!value) return "Time not set";
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/New_York",
  }).format(new Date(value));
}

function SessionRow({
  session,
  studyTitle,
  studySubtitle,
  studyFormat,
  groupName,
  facilitatorName,
  participantCount,
  readyToStart,
}: {
  session: Session;
  studyTitle: string;
  studySubtitle: string | null;
  studyFormat: string | null;
  groupName: string;
  facilitatorName: string;
  participantCount: number;
  readyToStart: boolean;
}) {
  const isLive = session.status === "live";
  return (
    <article className="grid gap-4 border-b border-slate-200 py-5 last:border-b-0 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-black text-slate-950">{studyTitle}</h3>
          <span className={`rounded-full px-2.5 py-1 text-[11px] font-black uppercase tracking-wide ${isLive ? "bg-emerald-100 text-emerald-800" : readyToStart ? "bg-amber-100 text-amber-900" : "bg-slate-100 text-slate-600"}`}>
            {isLive ? "Live now" : readyToStart ? "Ready to start" : session.status}
          </span>
        </div>
        {studySubtitle && <p className="mt-1 text-sm font-semibold text-slate-600">{studySubtitle}</p>}
        <p className="mt-1 text-xs font-black uppercase tracking-wide text-slate-500">{session.meeting_type === "general" ? "General meeting" : getStudyFormatLabel(studyFormat) ?? "Format not set"}</p>
        <p className="mt-1 text-sm font-semibold text-slate-600">
          {groupName} · {formatTime(session.scheduled_start)} ET
          {session.scheduled_end ? ` – ${formatTime(session.scheduled_end)} ET` : ""}
        </p>
        <p className="mt-1 text-sm text-slate-500">
          Facilitator: {facilitatorName} · {participantCount} participant{participantCount === 1 ? "" : "s"}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {session.status === "scheduled" && <Link href={`/live/${session.id}`} className="rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-black text-white hover:bg-slate-800">Start gathering</Link>}
        {isLive && <Link href={`/live/${session.id}`} className="rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-black text-white hover:bg-slate-800">Open live room</Link>}
        {session.status !== "completed" && session.google_meeting_uri && <a href={session.google_meeting_uri} target="_blank" rel="noreferrer" className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-black text-slate-800 hover:bg-slate-50">Open Meet</a>}
        <Link href={session.meeting_type === "general" ? "/admin/meetings" : "/admin/studies#sessions"} className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-black text-slate-800 hover:bg-slate-50">{session.meeting_type === "general" ? "Meeting details" : session.status === "completed" ? "Review session" : "Manage session"}</Link>
      </div>
    </article>
  );
}

export default async function AdminMeetingsPage({ searchParams }: { searchParams: Promise<{ error?: string; warning?: string }> }) {
  const search = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=%2Fadmin%2Fmeetings");
  const { data: profile } = await supabase.from("profiles").select("role,preview_role,is_active").eq("id", user.id).single();
  if (profile?.is_active !== true || getEffectiveRole(profile.role, profile.preview_role) !== "admin") redirect("/dashboard");

  const db = createAdminClient();
  const now = new Date();
  const startGraceFloor = new Date(now.getTime() - 4 * 60 * 60 * 1000).toISOString();
  const recentSince = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const [liveResult, upcomingResult, recentResult, peopleResult] = await Promise.all([
    db.from("study_sessions").select("id,bible_study_id,meeting_type,meeting_title,group_id,facilitator_user_id,scheduled_start,scheduled_end,ended_at,status,google_meeting_uri").eq("status", "live").order("scheduled_start", { ascending: true }).limit(25),
    db.from("study_sessions").select("id,bible_study_id,meeting_type,meeting_title,group_id,facilitator_user_id,scheduled_start,scheduled_end,ended_at,status,google_meeting_uri").eq("status", "scheduled").gte("scheduled_start", startGraceFloor).order("scheduled_start", { ascending: true }).limit(40),
    db.from("study_sessions").select("id,bible_study_id,meeting_type,meeting_title,group_id,facilitator_user_id,scheduled_start,scheduled_end,ended_at,status,google_meeting_uri").eq("status", "completed").gte("ended_at", recentSince).order("ended_at", { ascending: false }).limit(20),
    db.from("profiles").select("id,full_name,email").eq("is_active", true).order("full_name", { ascending: true }).limit(300),
  ]);
  const live = (liveResult.data ?? []) as Session[];
  const upcoming = (upcomingResult.data ?? []) as Session[];
  const recent = (recentResult.data ?? []) as Session[];
  const allSessions = [...live, ...upcoming, ...recent];
  const studyIds = [...new Set(allSessions.flatMap((session) => session.bible_study_id ? [session.bible_study_id] : []))];
  const groupIds = [...new Set(allSessions.flatMap((session) => session.group_id ? [session.group_id] : []))];
  const facilitatorIds = [...new Set(allSessions.flatMap((session) => session.facilitator_user_id ? [session.facilitator_user_id] : []))];
  const sessionIds = allSessions.map((session) => session.id);
  const [studiesResult, groupsResult, facilitatorsResult, participantsResult] = await Promise.all([
    studyIds.length ? db.from("bible_studies").select("id,title,subtitle,study_format").in("id", studyIds) : Promise.resolve({ data: [] }),
    groupIds.length ? db.from("study_groups").select("id,name").in("id", groupIds) : Promise.resolve({ data: [] }),
    facilitatorIds.length ? db.from("profiles").select("id,full_name,email").in("id", facilitatorIds) : Promise.resolve({ data: [] }),
    sessionIds.length ? db.from("study_session_participants").select("study_session_id").in("study_session_id", sessionIds) : Promise.resolve({ data: [] }),
  ]);
  const studyMap = new Map((studiesResult.data ?? []).map((study: any) => [study.id, study]));
  const groupNames = new Map((groupsResult.data ?? []).map((group: any) => [group.id, group.name]));
  const facilitatorNames = new Map((facilitatorsResult.data ?? []).map((person: any) => [person.id, person.full_name || person.email || "Assigned facilitator"]));
  const participantCounts = new Map<string, number>();
  for (const row of participantsResult.data ?? []) participantCounts.set(row.study_session_id, (participantCounts.get(row.study_session_id) ?? 0) + 1);
  const missingRooms = upcoming.filter((session) => !session.google_meeting_uri).length;
  const next = upcoming[0];

  const renderList = (items: Session[], empty: string) => items.length ? items.map((session) => (
    <SessionRow
      key={session.id}
      session={session}
      readyToStart={session.status === "scheduled" && new Date(session.scheduled_start).getTime() <= now.getTime()}
      studyTitle={studyMap.get(session.bible_study_id || "")?.title ?? session.meeting_title ?? "L&F Live meeting"}
      studySubtitle={studyMap.get(session.bible_study_id || "")?.subtitle ?? null}
      studyFormat={studyMap.get(session.bible_study_id || "")?.study_format ?? null}
      groupName={session.group_id ? groupNames.get(session.group_id) ?? "Study group" : "L&F gathering"}
      facilitatorName={session.facilitator_user_id ? facilitatorNames.get(session.facilitator_user_id) ?? "Assigned facilitator" : "Organizer only"}
      participantCount={participantCounts.get(session.id) ?? 0}
    />
  )) : <p className="py-6 text-sm text-slate-500">{empty}</p>;

  return (
    <main className="space-y-7 pb-16">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.18em] text-indigo-700">Administration · Meetings</p>
          <h1 className="mt-2 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">Gatherings &amp; sessions</h1>
          <p className="mt-2 max-w-2xl text-base leading-7 text-slate-600">Start an L&amp;F Live room at any time, invite members, and add a study once everyone is together.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/studies#schedule" className="rounded-xl bg-slate-950 px-4 py-3 text-sm font-black text-white hover:bg-slate-800">Schedule a gathering</Link>
          <Link href="/admin/studies/groups" className="rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-black text-slate-800 hover:bg-slate-50">Manage study groups</Link>
        </div>
      </header>

      {search.warning === "room-close" && <p role="alert" className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm font-semibold leading-6 text-amber-950">The meeting ended, but one or more video rooms could not be closed automatically. Please verify that participants have disconnected.</p>}

      <GeneralMeetingLauncher people={peopleResult.data ?? []} error={search.error} />

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Meeting overview">
        {[
          { label: "Live now", value: live.length, detail: "Sessions currently marked live" },
          { label: "Upcoming / ready", value: upcoming.length, detail: "Scheduled sessions awaiting start" },
          { label: "Meet fallback missing", value: missingRooms, detail: "L&F Live remains available" },
          { label: "Completed · 30 days", value: recent.length, detail: "Recently completed sessions" },
        ].map((metric) => (
          <article key={metric.label} className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-black uppercase tracking-[0.14em] text-slate-500">{metric.label}</p>
            <p className="mt-2 text-3xl font-black text-slate-950">{metric.value}</p>
            <p className="mt-1 text-sm text-slate-500">{metric.detail}</p>
          </article>
        ))}
      </section>

      {next && <section className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-5 sm:p-6" aria-label="Next gathering">
        <p className="text-xs font-black uppercase tracking-[0.16em] text-indigo-700">Next gathering</p>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-black text-slate-950">{studyMap.get(next.bible_study_id || "")?.title ?? next.meeting_title ?? "L&F Live meeting"}</h2>
            <p className="mt-1 text-xs font-black uppercase tracking-wide text-slate-500">{next.meeting_type === "general" ? "General meeting · add a study in the room" : getStudyFormatLabel(studyMap.get(next.bible_study_id || "")?.study_format) ?? "Format not set"}</p>
            <p className="mt-1 text-sm font-semibold text-slate-600">{next.group_id ? groupNames.get(next.group_id) ?? "Study group" : "L&F gathering"} · {formatTime(next.scheduled_start)} ET</p>
          </div>
          <Link href="/admin/studies#sessions" className="font-black text-indigo-800 underline underline-offset-4">Open session management</Link>
        </div>
      </section>}

      <section className="rounded-2xl border border-slate-200 bg-white px-5 sm:px-6" aria-labelledby="live-heading">
        <div className="border-b border-slate-200 py-4"><h2 id="live-heading" className="text-xl font-black text-slate-950">Live now <span className="ml-1 text-base text-slate-500">{live.length}</span></h2></div>
        {renderList(live, "There are no sessions currently marked live.")}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white px-5 sm:px-6" aria-labelledby="upcoming-heading">
        <div className="border-b border-slate-200 py-4"><h2 id="upcoming-heading" className="text-xl font-black text-slate-950">Upcoming or ready to start <span className="ml-1 text-base text-slate-500">{upcoming.length}</span></h2></div>
        {renderList(upcoming, "No study sessions are scheduled. Use Schedule a gathering to create one.")}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white px-5 sm:px-6" aria-labelledby="recent-heading">
        <div className="border-b border-slate-200 py-4"><h2 id="recent-heading" className="text-xl font-black text-slate-950">Recently completed <span className="ml-1 text-base text-slate-500">{recent.length}</span></h2></div>
        {renderList(recent, "No sessions have been completed in the last 30 days.")}
      </section>
    </main>
  );
}
