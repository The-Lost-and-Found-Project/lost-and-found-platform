import Link from "next/link";
import { redirect } from "next/navigation";
import { unstable_noStore as noStore } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  endStudySession,
  provisionLiveSession,
  publishJamesStudy,
  releaseDailyPath,
  toggleStudy,
  updateStudyFormat,
} from "./actions";
import { ministryPortals } from "@/lib/ministry-hub";
import {
  JAMES_STUDY_SUBTITLE,
  JAMES_STUDY_TITLE,
} from "@/lib/studies/james-wisdom-study";
import LiveStudySessionForm from "@/components/LiveStudySessionForm";
import StudyBuilderForm from "@/components/StudyBuilderForm";
import StudyDeleteButton from "@/components/StudyDeleteButton";
import { getEffectiveRole, canManageStudies } from "@/lib/effective-role";
import { getStudyFormatLabel, STUDY_FORMATS } from "@/lib/studies/study-format";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type SearchParams = Promise<{ study_id?: string }>;

function formatSessionTime(value: string | null) {
  if (!value) return "Time not set";
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/New_York",
  }).format(new Date(value));
}

export default async function StudyPublishingPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  noStore();
  const search = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=%2Fadmin%2Fstudies");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role,preview_role,is_active")
    .eq("id", user.id)
    .single();
  const role = getEffectiveRole(profile?.role, profile?.preview_role);
  if (profile?.is_active !== true || !canManageStudies(role)) redirect("/dashboard");

  const db = createAdminClient();
  const [
    { data: studies },
    { data: allPeople },
    { data: allSessions },
    { data: allGroups },
    { data: allGroupMembers },
    { data: sessionParticipants },
    { data: supervision },
  ] = await Promise.all([
    db.from("bible_studies")
      .select("id,title,subtitle,study_format,ministry_slug,is_published,created_at,devotional_cards")
      .order("created_at", { ascending: false }),
    db.from("profiles")
      .select("id,full_name,email,is_active,role")
      .eq("is_active", true)
      .order("full_name", { ascending: true }),
    db.from("study_sessions")
      .select("id,bible_study_id,ministry_slug,group_id,facilitator_user_id,scheduled_start,scheduled_end,status,ended_at,live_ended_at,daily_path_released_at,google_meeting_uri,google_meeting_code,live_provider,live_room_name")
      .not("bible_study_id", "is", null)
      .in("status", ["scheduled", "live", "completed"])
      .order("scheduled_start", { ascending: false })
      .limit(60),
    db.from("study_groups")
      .select("id,name,ministry_slug,status")
      .eq("status", "active")
      .order("name"),
    db.from("study_group_members")
      .select("group_id,user_id,group_role,membership_status")
      .eq("membership_status", "active"),
    db.from("study_session_participants").select("study_session_id,user_id"),
    role === "supervisor"
      ? db.from("facilitator_supervision")
          .select("facilitator_user_id")
          .eq("supervisor_user_id", user.id)
      : Promise.resolve({ data: [] as { facilitator_user_id: string }[] }),
  ]);

  const memberRows = allGroupMembers ?? [];
  const ownFacilitatorIds = new Set(
    memberRows
      .filter((row) => row.user_id === user.id && row.group_role === "facilitator")
      .map((row) => row.user_id),
  );
  const supervisedIds = new Set((supervision ?? []).map((row) => row.facilitator_user_id));
  if (role === "facilitator") supervisedIds.add(user.id);
  if (role === "supervisor") ownFacilitatorIds.forEach((id) => supervisedIds.add(id));

  const allowedGroupIds = new Set<string>();
  for (const group of allGroups ?? []) {
    if (role === "admin") {
      allowedGroupIds.add(group.id);
      continue;
    }
    const facilitatorIds = memberRows
      .filter((row) => row.group_id === group.id && row.group_role === "facilitator")
      .map((row) => row.user_id);
    if (facilitatorIds.some((id) => supervisedIds.has(id))) allowedGroupIds.add(group.id);
  }

  const groups = (allGroups ?? []).filter((group) => allowedGroupIds.has(group.id));
  const groupMembers = memberRows.filter((row) => allowedGroupIds.has(row.group_id));
  const allowedPeopleIds = new Set(groupMembers.map((row) => row.user_id));
  const people = (allPeople ?? []).filter((person) => role === "admin" || allowedPeopleIds.has(person.id));
  const sessions = (allSessions ?? []).filter(
    (session) => role === "admin" || (session.group_id && allowedGroupIds.has(session.group_id)),
  );
  const activeSessions = sessions.filter(
    (session) => session.status !== "completed" && !session.ended_at && !session.live_ended_at,
  );
  const completedSessionCount = sessions.length - activeSessions.length;
  const participantCount = new Map<string, number>();
  for (const row of sessionParticipants ?? []) {
    participantCount.set(row.study_session_id, (participantCount.get(row.study_session_id) ?? 0) + 1);
  }

  const studyMap = new Map((studies ?? []).map((study) => [study.id, study]));
  const peopleMap = new Map(people.map((person) => [person.id, person]));
  const groupMap = new Map(groups.map((group) => [group.id, group]));
  const published = (studies ?? []).filter((study) => study.is_published);
  const jamesStudy = (studies ?? []).find(
    (study) => study.title === JAMES_STUDY_TITLE && study.ministry_slug === "mens-study",
  );
  const groupsForForm = groups.map((group) => {
    const facilitatorIds = groupMembers
      .filter((member) => member.group_id === group.id && member.group_role === "facilitator")
      .map((member) => member.user_id);
    const names = facilitatorIds
      .map((id) => {
        const person = peopleMap.get(id);
        return person?.full_name || person?.email;
      })
      .filter(Boolean);
    return {
      id: group.id,
      name: group.name,
      ministry_slug: group.ministry_slug,
      memberIds: groupMembers.filter((member) => member.group_id === group.id).map((member) => member.user_id),
      facilitatorIds,
      facilitatorLabel: names.join(" / "),
    };
  });

  const isAdmin = role === "admin";
  return (
    <main className="lfp-page pb-24">
      <div className="lfp-shell py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="lfp-eyebrow">Bible Studies &amp; Live Gatherings</p>
            <h1 className="mt-2 text-4xl font-black">
              {isAdmin ? "Study Publishing" : role === "supervisor" ? "Supervisor Study Workspace" : "Facilitator Workspace"}
            </h1>
            <p className="mt-3 max-w-3xl text-slate-600">
              Publish reusable studies here. Schedule and conduct live video discussions with a saved group.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/studies/studio" className="rounded-xl bg-[#20241f] px-4 py-2.5 text-sm font-black text-white shadow-sm hover:bg-black">
              Presentation Studio
            </Link>
            <Link href="#schedule" className="rounded-xl bg-[#536449] px-4 py-2.5 text-sm font-black text-white shadow-sm hover:bg-[#3f4d37]">
              Schedule
            </Link>
            <Link href="#sessions" className="rounded-xl border border-[#d9d5cb] bg-white px-4 py-2.5 text-sm font-black text-[#41463e] shadow-sm hover:bg-[#f7f5ef]">
              Active sessions
            </Link>
            <Link href="/admin/studies/log" className="rounded-xl border border-[#d9d5cb] bg-white px-4 py-2.5 text-sm font-black text-[#41463e] shadow-sm hover:bg-[#f7f5ef]">
              Study log
            </Link>
            <Link href="/admin/calendar" className="rounded-xl border border-[#d9d5cb] bg-white px-4 py-2.5 text-sm font-black text-[#41463e] shadow-sm hover:bg-[#f7f5ef]">
              Open master calendar
            </Link>
            {isAdmin && (
              <Link href="/admin/studies/groups" className="rounded-xl border border-[#d9d5cb] bg-white px-4 py-2.5 text-sm font-black text-[#41463e] shadow-sm hover:bg-[#f7f5ef]">
                Manage Study Groups
              </Link>
            )}
          </div>
        </div>

        <nav aria-label="Study publishing overview" className="mt-6 grid gap-2 sm:grid-cols-4">
          <Link href="#published-studies" className="group rounded-2xl border border-[#d9d5cb] bg-white px-4 py-3 shadow-sm transition hover:border-[#536449] hover:bg-[#f7f8f4]">
            <span className="block text-[10px] font-black uppercase tracking-[0.16em] text-[#6b765d]">Published studies</span>
            <span className="mt-1 block text-2xl font-black text-[#20241f]">{published.length}</span>
            <span className="mt-1 block text-xs font-bold text-slate-500 group-hover:text-[#536449]">Open the catalog →</span>
          </Link>
          <Link href="#sessions" className="group rounded-2xl border border-[#d9d5cb] bg-white px-4 py-3 shadow-sm transition hover:border-[#536449] hover:bg-[#f7f8f4]">
            <span className="block text-[10px] font-black uppercase tracking-[0.16em] text-[#6b765d]">Upcoming &amp; live</span>
            <span className="mt-1 block text-2xl font-black text-[#20241f]">{activeSessions.length}</span>
            <span className="mt-1 block text-xs font-bold text-slate-500 group-hover:text-[#536449]">Start or open a gathering →</span>
          </Link>
          <Link href="/admin/studies/groups" className="group rounded-2xl border border-[#d9d5cb] bg-white px-4 py-3 shadow-sm transition hover:border-[#536449] hover:bg-[#f7f8f4]">
            <span className="block text-[10px] font-black uppercase tracking-[0.16em] text-[#6b765d]">Active groups</span>
            <span className="mt-1 block text-2xl font-black text-[#20241f]">{groups.length}</span>
            <span className="mt-1 block text-xs font-bold text-slate-500 group-hover:text-[#536449]">Manage rosters →</span>
          </Link>
          <Link href="/admin/studies/log" className="group rounded-2xl border border-[#d9d5cb] bg-white px-4 py-3 shadow-sm transition hover:border-[#536449] hover:bg-[#f7f8f4]">
            <span className="block text-[10px] font-black uppercase tracking-[0.16em] text-[#6b765d]">Completed in log</span>
            <span className="mt-1 block text-2xl font-black text-[#20241f]">{completedSessionCount}</span>
            <span className="mt-1 block text-xs font-bold text-slate-500 group-hover:text-[#536449]">Review outcomes →</span>
          </Link>
        </nav>

        <section id="schedule" className="mt-10 scroll-mt-6 rounded-[2rem] border border-slate-200 bg-white/80 p-5 shadow-sm backdrop-blur sm:p-7">
          <details open className="group">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 [&::-webkit-details-marker]:hidden">
              <div>
                <p className="lfp-eyebrow">Schedule</p>
                <h2 className="mt-2 text-3xl font-black">Schedule a gathering</h2>
              </div>
              <span aria-hidden="true" className="rounded-full bg-[#e9ece5] px-3 py-1 text-xl font-black text-[#536449] transition group-open:rotate-180">⌄</span>
            </summary>
            <div className="pt-5">
              <p className="mt-2 max-w-2xl text-slate-600">
            Choose a published Live video discussion study and active group. The group supplies its facilitator and participant roster.
          </p>

          <section id="james-study" className="mb-7 mt-6 scroll-mt-6 rounded-2xl border border-[#d9dfd3] bg-[#f4f6f1] p-5 sm:p-6">
            <p className="text-[10px] font-black uppercase tracking-[.18em] text-[#536449]">Bible study · Live video discussion</p>
            <h3 className="mt-2 text-2xl font-black text-slate-950">{JAMES_STUDY_TITLE}</h3>
            <p className="mt-1 font-semibold text-slate-600">{JAMES_STUDY_SUBTITLE}</p>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
              A Scripture-first group study with eight discussion prompts and private facilitator notes. The group meets live in L&amp;F Live; this is not a prerecorded video lesson.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {jamesStudy?.is_published ? (
                <>
                  <Link href={`/admin/studies?study_id=${jamesStudy.id}#schedule`} className="lfp-button bg-[#536449] text-white">
                    Schedule this study
                  </Link>
                  <Link href={`/studies/${jamesStudy.id}`} className="lfp-button border bg-white text-slate-900">
                    View study
                  </Link>
                </>
              ) : isAdmin ? (
                <form action={publishJamesStudy}>
                  <button className="lfp-button bg-[#536449] text-white">Publish this study</button>
                </form>
              ) : (
                <span className="rounded-xl border bg-white px-3 py-2 text-sm font-semibold text-slate-600">
                  An administrator must publish this study.
                </span>
              )}
            </div>
          </section>

          <LiveStudySessionForm
            initialStudyId={search.study_id}
            studies={published}
            facilitators={people}
            participants={people}
            ministries={ministryPortals.map((ministry) => ({ slug: ministry.slug, title: ministry.title }))}
            groups={groupsForForm}
          />
            </div>
          </details>
        </section>

        <div id="published-studies" className="mt-10 scroll-mt-6">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <p className="lfp-eyebrow">Operations</p>
                <h3 id="sessions" className="mt-1 scroll-mt-6 text-2xl font-black tracking-tight text-slate-950">Upcoming &amp; active sessions</h3>
                {completedSessionCount > 0 && <p className="mt-1 text-sm text-[#77786f]">{completedSessionCount} completed {completedSessionCount === 1 ? "session" : "sessions"} kept in the study log</p>}
              </div>
              <Link href="/admin/studies/log" className="text-sm font-black text-slate-700 underline decoration-slate-300 underline-offset-4 hover:text-slate-950">Open study log <span aria-hidden="true">→</span></Link>
            </div>
            <div className="mt-5 grid gap-4">
              {!activeSessions.length && (
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-dashed border-slate-300 bg-white p-6">
                  <p className="text-sm font-bold text-slate-500">No upcoming or active study sessions.</p>
                  {completedSessionCount > 0 && <Link href="/admin/studies/log" className="text-sm font-black text-slate-700 underline underline-offset-4">Review study log →</Link>}
                </div>
              )}
              {activeSessions.map((session) => {
                const study = studyMap.get(session.bible_study_id);
                const facilitator = session.facilitator_user_id ? peopleMap.get(session.facilitator_user_id) : null;
                const group = session.group_id ? groupMap.get(session.group_id) : null;
                const count = participantCount.get(session.id) ?? 0;
                const sessionIsCompleted = session.status === "completed" || Boolean(session.ended_at || session.live_ended_at);
                const sessionIsLive = session.status === "live" && !sessionIsCompleted;
                const sessionIsScheduled = session.status === "scheduled" && !sessionIsCompleted;
                return (
                  <article key={session.id} id={`session-${session.id}`} className="border-y border-[#dedacf] bg-transparent p-0 shadow-none">
                    <div className="flex flex-wrap items-start justify-between gap-5 px-1 py-5 sm:py-6">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-xs font-black uppercase tracking-[0.16em] text-[#6b765d]">
                            {session.ministry_slug}{group ? ` · ${group.name}` : ""}
                          </p>
                          <span className={`rounded-full px-2.5 py-1 text-[11px] font-black uppercase tracking-wide ${
                            sessionIsCompleted
                              ? "bg-slate-100 text-slate-600"
                              : sessionIsLive
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-blue-100 text-blue-800"
                          }`}>
                            {sessionIsCompleted ? "Completed" : sessionIsLive ? "Live now" : "Scheduled"}
                          </span>
                        </div>
                        <h4 className="mt-3 text-xl font-black tracking-tight text-[#20241f]">{study?.title || "Bible Study"}</h4>
                        {study?.subtitle && <p className="mt-1 text-sm font-semibold text-[#62645c]">{study.subtitle}</p>}
                        <div className="mt-4 flex flex-wrap gap-2 text-xs font-black uppercase tracking-wide">
                          <span className="rounded-md bg-[#e9ece5] px-2.5 py-1.5 text-[#536449]">{getStudyFormatLabel(study?.study_format) ?? "Format not set"}</span>
                          <span className="rounded-md bg-[#e9ece5] px-2.5 py-1.5 text-[#536449]">{count} participant{count === 1 ? "" : "s"}</span>
                        </div>
                        <p className="mt-4 text-sm font-bold text-[#41463e]">
                          {formatSessionTime(session.scheduled_start)} ET{session.scheduled_end ? ` – ${formatSessionTime(session.scheduled_end)} ET` : ""}
                        </p>
                        <p className="mt-1 text-sm text-slate-500">
                          Facilitator: {facilitator?.full_name || facilitator?.email || "Organizer only"}
                        </p>
                      </div>
                    </div>
                    <div aria-label={"Actions for " + (study?.title || "study session")} className="flex flex-wrap gap-2 border-t border-[#dedacf] px-1 py-4">
                      {sessionIsScheduled && (
                        <Link href={`/live/${session.id}`} className="rounded-xl bg-[#536449] px-4 py-2.5 text-sm font-black text-white shadow-sm hover:bg-[#3f4d37]">Start gathering · L&amp;F Live</Link>
                      )}
                      {sessionIsLive && (
                        <Link href={`/live/${session.id}`} className="rounded-xl bg-[#536449] px-4 py-2.5 text-sm font-black text-white shadow-sm hover:bg-[#3f4d37]">Open live gathering</Link>
                      )}
                      {!sessionIsCompleted && (session.google_meeting_uri ? (
                        <a href={session.google_meeting_uri} target="_blank" rel="noreferrer" className="rounded-xl border border-[#d9d5cb] bg-white px-4 py-2.5 text-sm font-black text-[#41463e] shadow-sm hover:bg-[#f7f5ef]">Google Meet fallback</a>
                      ) : (
                        <form action={provisionLiveSession}>
                          <input type="hidden" name="session_id" value={session.id} />
                          <button className="rounded-xl border border-[#d9d5cb] bg-white px-4 py-2.5 text-sm font-black text-[#41463e] shadow-sm hover:bg-[#f7f5ef]">Create Google Meet fallback</button>
                        </form>
                      ))}
                      {study?.is_published && (
                        <>
                          <Link href={`/studies/${study.id}/present`} target="_blank" className="rounded-xl bg-[#20241f] px-4 py-2.5 text-sm font-black text-white shadow-sm hover:bg-black">Presentation / L&amp;F Live</Link>
                          <Link href={`/studies/${study.id}/present/view`} target="_blank" className="rounded-xl border border-[#d9d5cb] bg-white px-4 py-2.5 text-sm font-black text-[#41463e] shadow-sm hover:bg-[#f7f5ef]">Audience view</Link>
                          <Link href={`/studies/${study.id}/present/remote`} target="_blank" className="rounded-xl border border-[#d9d5cb] bg-white px-4 py-2.5 text-sm font-black text-[#41463e] shadow-sm hover:bg-[#f7f5ef]">Phone remote</Link>
                        </>
                      )}
                      {sessionIsLive ? (
                        <form action={endStudySession}>
                          <input type="hidden" name="session_id" value={session.id} />
                          <button className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-black text-slate-800 shadow-sm hover:bg-slate-50">End Session</button>
                        </form>
                      ) : sessionIsCompleted ? (
                        <>
                          <span className="rounded-xl bg-slate-200/70 px-3 py-2 text-sm font-black text-slate-600">Session ended</span>
                          <Link href={`/admin/studies/log#log-${session.id}`} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-black text-slate-800 shadow-sm hover:bg-slate-50">Review in study log</Link>
                        </>
                      ) : null}
                      {sessionIsCompleted && (
                        session.daily_path_released_at ? (
                          <span className="rounded-xl bg-violet-50 px-3 py-2 text-sm font-black text-violet-700">Daily Path released</span>
                        ) : Array.isArray(study?.devotional_cards) && study.devotional_cards.length ? (
                          <form action={releaseDailyPath}>
                            <input type="hidden" name="session_id" value={session.id} />
                            <button className="rounded-xl border border-violet-200 bg-violet-50 px-3 py-2 text-sm font-black text-violet-800 shadow-sm">
                              Release Daily Path · {study.devotional_cards.length} days
                            </button>
                          </form>
                        ) : (
                          <span className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-black text-amber-800">No Daily Path in this study</span>
                        )
                      )}
                      {study?.is_published && (
                        <Link href={`/studies/${study.id}`} className="rounded-xl border px-3 py-2 text-sm font-black">View member study</Link>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>

        {isAdmin && (
          <>
            <details id="builder" className="mt-10 scroll-mt-6 overflow-hidden rounded-[2rem] border border-slate-200 bg-white/80 shadow-sm">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-5 sm:px-7 [&::-webkit-details-marker]:hidden">
                <div>
                  <p className="lfp-eyebrow">Create</p>
                  <h2 className="mt-1 text-2xl font-black">Study Builder</h2>
                </div>
                <span aria-hidden="true" className="rounded-full bg-[#e9ece5] px-3 py-1 text-xl font-black text-[#536449]">⌄</span>
              </summary>
              <section className="border-t border-slate-200 px-5 pb-6 pt-5 sm:px-7">
              <p className="lfp-eyebrow">Study Builder</p>
              <h2 className="mt-2 text-2xl font-black">Create a Bible study</h2>
              <p className="mt-2 text-slate-600">Build teaching sections and Daily Path cards with normal fields.</p>
              <StudyBuilderForm ministries={ministryPortals.map((ministry) => ({ slug: ministry.slug, title: ministry.title }))} />
              </section>
            </details>
            <details id="library" className="mt-6 scroll-mt-6 overflow-hidden rounded-[2rem] border border-slate-200 bg-white/80 shadow-sm">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-5 sm:px-7 [&::-webkit-details-marker]:hidden">
                <div>
                  <p className="lfp-eyebrow">Manage</p>
                  <h2 className="mt-1 text-2xl font-black">Study Library</h2>
                </div>
                <span aria-hidden="true" className="rounded-full bg-[#e9ece5] px-3 py-1 text-xl font-black text-[#536449]">⌄</span>
              </summary>
              <section className="border-t border-slate-200 px-5 pb-6 pt-5 sm:px-7">
              <div className="mt-4 grid gap-3">
                {studies?.map((study) => (
                  <article key={study.id} id={`study-${study.id}`} className="lfp-card flex flex-wrap items-center justify-between gap-3 p-5">
                    <div>
                      <h3 className="font-black">{study.title}</h3>
                      <p className="text-sm text-slate-500">{study.ministry_slug || "L&F General"} · {study.is_published ? "Published" : "Draft"}</p>
                      {study.subtitle && <p className="mt-1 text-xs font-bold text-[#536449]">{study.subtitle}</p>}
                      <p className="mt-2 text-xs font-black uppercase tracking-wide text-slate-500">{getStudyFormatLabel(study.study_format) ?? "Format needs review"}</p>
                      <form action={updateStudyFormat} className="mt-2 flex flex-wrap items-center gap-2">
                        <input type="hidden" name="study_id" value={study.id} />
                        <label htmlFor={`format-${study.id}`} className="sr-only">Study format for {study.title}</label>
                        <select id={`format-${study.id}`} name="study_format" defaultValue={study.study_format ?? ""} className="min-h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold">
                          <option value="" disabled>Choose study format</option>
                          {STUDY_FORMATS.map((format) => <option key={format.value} value={format.value}>{format.label}</option>)}
                        </select>
                        <button className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-700">Save format</button>
                      </form>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {study.is_published && (
                        <>
                          <Link href={`/studies/${study.id}/present`} target="_blank" className="rounded-xl bg-slate-950 px-3 py-2 text-sm font-bold text-white">Presentation / L&amp;F Live</Link>
                          <Link href={`/studies/${study.id}`} className="rounded-xl border px-3 py-2 text-sm font-bold">View</Link>
                          {study.study_format === "live_video_discussion" && <Link href={`/admin/studies?study_id=${study.id}#schedule`} className="rounded-xl border border-[#536449] px-3 py-2 text-sm font-bold text-[#536449]">Schedule</Link>}
                        </>
                      )}
                      <form action={toggleStudy}>
                        <input type="hidden" name="id" value={study.id} />
                        <input type="hidden" name="published" value={String(study.is_published)} />
                        <button className="rounded-xl border px-3 py-2 text-sm font-bold">{study.is_published ? "Unpublish" : "Publish"}</button>
                      </form>
                      <StudyDeleteButton id={study.id} title={study.title} />
                    </div>
                  </article>
                ))}
              </div>
            </section>
            </details>
          </>
        )}
      </div>
    </main>
  );
}
