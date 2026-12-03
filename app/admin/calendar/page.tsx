import Link from "next/link";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getEffectiveRole } from "@/lib/effective-role";
import { ministryPortals } from "@/lib/ministry-hub";
import { getStudyFormatLabel } from "@/lib/studies/study-format";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type View = "day" | "week" | "month" | "year";
type Filters = { view: View; date: string; ministry: string; category: string; role: string; assignment: string; scope: string };
type CalendarItem = {
  id: string;
  title: string;
  startsAt: string;
  endsAt: string | null;
  ministry: string | null;
  category: string;
  role: string | null;
  context: string | null;
  studyFormat: string | null;
  href: string;
  kind: "content" | "session";
  assignedToMe: boolean;
  includedInPersonal: boolean;
  unassigned: boolean;
  status: string;
};

const timeZone = "America/New_York";
const supportedViews: View[] = ["day", "week", "month", "year"];
const categories = ["gathering", "study", "serve", "announcement", "resource"];
const roles = ["admin", "supervisor", "facilitator", "member"];
const dateFormatter = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
const datePartsFormatter = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });

function dateKey(value: Date) {
  const parts = dateFormatter.formatToParts(value);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function parseDay(value: string | undefined, fallback: string) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return fallback;
  const parsed = new Date(`${value}T12:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && dateKey(parsed) === value ? value : fallback;
}

function addDays(key: string, amount: number) {
  const date = new Date(`${key}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

function firstOfMonth(key: string) { return `${key.slice(0, 7)}-01`; }
function firstOfYear(key: string) { return `${key.slice(0, 4)}-01-01`; }
function addMonths(key: string, amount: number) {
  const date = new Date(`${firstOfMonth(key)}T12:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + amount);
  return date.toISOString().slice(0, 10);
}
function addYears(key: string, amount: number) { return `${Number(key.slice(0, 4)) + amount}-01-01`; }

function zonedBoundary(key: string) {
  const [year, month, day] = key.split("-").map(Number);
  const target = Date.UTC(year, month - 1, day);
  let guess = target + 5 * 60 * 60 * 1000;
  for (let attempt = 0; attempt < 3; attempt++) {
    const parts = datePartsFormatter.formatToParts(new Date(guess));
    const get = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
    const rendered = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
    guess += target - rendered;
  }
  return new Date(guess).toISOString();
}

function viewRange(filters: Filters) {
  if (filters.view === "day") return { start: filters.date, end: addDays(filters.date, 1) };
  if (filters.view === "week") {
    const weekday = new Date(`${filters.date}T12:00:00Z`).getUTCDay();
    const start = addDays(filters.date, -weekday);
    return { start, end: addDays(start, 7) };
  }
  if (filters.view === "year") {
    const start = firstOfYear(filters.date);
    return { start, end: `${Number(start.slice(0, 4)) + 1}-01-01` };
  }
  const start = firstOfMonth(filters.date);
  return { start, end: addMonths(start, 1) };
}

function makeHref(filters: Filters, changes: Partial<Filters>) {
  const next = { ...filters, ...changes };
  const params = new URLSearchParams();
  params.set("view", next.view);
  params.set("date", next.date);
  if (next.ministry !== "all") params.set("ministry", next.ministry);
  if (next.category !== "all") params.set("category", next.category);
  if (next.role !== "all") params.set("role", next.role);
  if (next.assignment !== "all") params.set("assignment", next.assignment);
  if (next.scope !== "master") params.set("scope", next.scope);
  return `/admin/calendar?${params.toString()}`;
}

function headingFor(view: View, date: string) {
  const value = new Date(`${date}T12:00:00Z`);
  if (view === "year") return value.toLocaleDateString("en-US", { year: "numeric", timeZone: "UTC" });
  if (view === "day") return new Intl.DateTimeFormat("en-US", { dateStyle: "full", timeZone }).format(value);
  if (view === "week") {
    const weekday = value.getUTCDay();
    const start = addDays(date, -weekday);
    const end = addDays(start, 6);
    const startLabel = new Date(`${start}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
    const endLabel = new Date(`${end}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
    return `${startLabel} – ${endLabel}`;
  }
  return new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(value);
}

function shiftDate(filters: Filters, amount: number) {
  if (filters.view === "day") return addDays(filters.date, amount);
  if (filters.view === "week") return addDays(filters.date, 7 * amount);
  if (filters.view === "year") return addYears(filters.date, amount);
  return addMonths(filters.date, amount);
}

function itemDateKey(item: CalendarItem) { return dateKey(new Date(item.startsAt)); }
function ministryName(slug: string | null) { return ministryPortals.find((ministry) => ministry.slug === slug)?.title ?? "L&F"; }

function ItemLink({ item }: { item: CalendarItem }) {
  const formatTime = (value: string) => new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone }).format(new Date(value));
  const time = item.endsAt ? `${formatTime(item.startsAt)}–${formatTime(item.endsAt)}` : formatTime(item.startsAt);
  return (
    <Link href={item.href} className="block min-w-0 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-left hover:border-indigo-300 hover:bg-indigo-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600">
      <span className="block truncate text-xs font-black text-slate-900">{time} · {item.title}</span>
      <span className="mt-0.5 block truncate text-[11px] text-slate-500">{ministryName(item.ministry)}{item.context ? ` · ${item.context}` : ""} · {item.category.replaceAll("_", " ")} · {item.role ?? "No role assigned"}{item.kind === "session" ? ` · ${item.studyFormat ?? "Format not set"}` : ""}</span>
      <span className="mt-0.5 block truncate text-[10px] font-semibold text-slate-400">{item.status}</span>
    </Link>
  );
}

export default async function AdminCalendarPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=%2Fadmin%2Fcalendar");
  const { data: profile } = await supabase.from("profiles").select("role,preview_role,is_active").eq("id", user.id).single();
  if (profile?.is_active !== true) redirect("/dashboard");
  const isAdmin = getEffectiveRole(profile.role, profile.preview_role) === "admin";

  const params = await searchParams;
  const one = (key: string) => typeof params[key] === "string" ? params[key] as string : undefined;
  const today = dateKey(new Date());
  const viewParam = one("view");
  const filters: Filters = {
    view: supportedViews.includes(viewParam as View) ? viewParam as View : "month",
    date: parseDay(one("date"), today),
    ministry: one("ministry") ?? "all",
    category: one("category") ?? "all",
    role: one("role") ?? "all",
    assignment: one("assignment") ?? "all",
    scope: isAdmin && one("scope") !== "personal" ? "master" : "personal",
  };
  if (filters.ministry !== "all" && !ministryPortals.some((ministry) => ministry.slug === filters.ministry)) filters.ministry = "all";
  if (filters.category !== "all" && !categories.includes(filters.category)) filters.category = "all";
  if (!isAdmin || (filters.role !== "all" && !roles.includes(filters.role))) filters.role = "all";
  if (!isAdmin || !["all", "mine", "unassigned"].includes(filters.assignment)) filters.assignment = "all";
  if (filters.scope === "personal" && filters.assignment === "unassigned") filters.assignment = "all";

  const range = viewRange(filters);
  const rangeStart = zonedBoundary(range.start);
  const rangeEnd = zonedBoundary(range.end);
  const db = createAdminClient();
  const personalSessionResult = !isAdmin
    ? await db.from("study_session_participants").select("study_session_id,rsvp_status,study_sessions!inner(scheduled_start,status)").eq("user_id", user.id).gte("study_sessions.scheduled_start", rangeStart).lt("study_sessions.scheduled_start", rangeEnd).in("study_sessions.status", ["scheduled", "live", "completed"]).limit(1000)
    : { data: [] as { study_session_id: string; rsvp_status?: string }[], error: null };
  const personalSessionIds = [...new Set((personalSessionResult.data ?? []).filter((row) => row.rsvp_status !== "declined").map((row) => row.study_session_id))];
  const contentDb = !isAdmin ? supabase : db;
  let contentQuery = contentDb.from("ministry_content").select("id,title,content_type,ministry_slug,starts_at,ends_at,created_by,is_published,audience_scope").not("starts_at", "is", null).gte("starts_at", rangeStart).lt("starts_at", rangeEnd).order("starts_at", { ascending: true }).limit(1000);
  if (filters.ministry !== "all") contentQuery = contentQuery.eq("ministry_slug", filters.ministry);
  if (filters.category !== "all") contentQuery = contentQuery.eq("content_type", filters.category);
  if (isAdmin && filters.scope === "personal") {
    if (filters.assignment === "mine") contentQuery = contentQuery.eq("created_by", user.id);
    else contentQuery = contentQuery.or(`created_by.eq.${user.id},is_published.eq.true`);
  } else if (filters.assignment === "mine") contentQuery = contentQuery.eq("created_by", user.id);
  if (filters.assignment === "unassigned") contentQuery = contentQuery.is("created_by", null);
  let sessionsQuery = db.from("study_sessions").select("id,bible_study_id,meeting_type,meeting_title,ministry_slug,group_id,facilitator_user_id,scheduled_start,scheduled_end,status").in("status", ["scheduled", "live", "completed"]).gte("scheduled_start", rangeStart).lt("scheduled_start", rangeEnd).order("scheduled_start", { ascending: true }).limit(1000);
  if (!isAdmin) {
    sessionsQuery = personalSessionIds.length
      ? sessionsQuery.or(`facilitator_user_id.eq.${user.id},id.in.(${personalSessionIds.join(",")})`)
      : sessionsQuery.eq("facilitator_user_id", user.id);
  }
  if (filters.ministry !== "all") sessionsQuery = sessionsQuery.eq("ministry_slug", filters.ministry);
  if (filters.category !== "all" && !["study", "gathering"].includes(filters.category)) sessionsQuery = sessionsQuery.limit(0);
  if (filters.category === "study") sessionsQuery = sessionsQuery.eq("meeting_type", "study");
  if (filters.category === "gathering") sessionsQuery = sessionsQuery.eq("meeting_type", "general");
  if (filters.scope === "personal" && filters.assignment === "unassigned") sessionsQuery = sessionsQuery.limit(0);
  if (filters.assignment === "unassigned") sessionsQuery = sessionsQuery.is("facilitator_user_id", null);
  const [initialContentResult, sessionsResult] = await Promise.all([contentQuery, sessionsQuery]);
  let contentResult: any = initialContentResult;
  if (contentResult.error) {
    let legacyContentQuery = db.from("ministry_content").select("id,title,content_type,ministry_slug,starts_at,ends_at,created_by,is_published").not("starts_at", "is", null).gte("starts_at", rangeStart).lt("starts_at", rangeEnd).order("starts_at", { ascending: true }).limit(1000);
    if (filters.ministry !== "all") legacyContentQuery = legacyContentQuery.eq("ministry_slug", filters.ministry);
    if (filters.category !== "all") legacyContentQuery = legacyContentQuery.eq("content_type", filters.category);
    if (filters.assignment === "mine") legacyContentQuery = legacyContentQuery.eq("created_by", user.id);
    else if (!isAdmin || filters.scope === "personal") legacyContentQuery = legacyContentQuery.or(`created_by.eq.${user.id},is_published.eq.true`);
    if (filters.assignment === "unassigned") legacyContentQuery = legacyContentQuery.is("created_by", null);
    contentResult = await legacyContentQuery;
  }
  const loadError = Boolean(personalSessionResult.error || contentResult.error || sessionsResult.error);
  const content = contentResult.data ?? [];
  const sessions = sessionsResult.data ?? [];
  const contentIds = content.map((item: any) => item.id);
  const myContentAssignments = contentIds.length
    ? await (isAdmin ? db : supabase).from("ministry_content_assignments").select("content_id").eq("user_id", user.id).in("content_id", contentIds)
    : { data: [] };
  const assignedContentIds = new Set((myContentAssignments.data ?? []).map((row: any) => row.content_id));
  const sessionIds = sessions.map((session) => session.id);
  const userIds = [...new Set([
    user.id,
    ...content.flatMap((item: any) => item.created_by ? [item.created_by] : []),
    ...sessions.flatMap((session) => session.facilitator_user_id ? [session.facilitator_user_id] : []),
  ])];
  const studyIds = [...new Set(sessions.flatMap((session) => session.bible_study_id ? [session.bible_study_id] : []))];
  const groupIds = [...new Set(sessions.flatMap((session) => session.group_id ? [session.group_id] : []))];
  const [participantsResult, studiesResult, groupsResult, peopleResult] = await Promise.all([
    sessionIds.length ? db.from("study_session_participants").select("study_session_id,user_id").in("study_session_id", sessionIds) : Promise.resolve({ data: [] }),
    studyIds.length ? db.from("bible_studies").select("id,title,study_format").in("id", studyIds) : Promise.resolve({ data: [] }),
    groupIds.length ? db.from("study_groups").select("id,name").in("id", groupIds) : Promise.resolve({ data: [] }),
    userIds.length ? db.from("profiles").select("id,full_name,email,role,preview_role").in("id", userIds) : Promise.resolve({ data: [] }),
  ]);
  const participants = new Map<string, Set<string>>();
  for (const row of participantsResult.data ?? []) {
    const ids = participants.get(row.study_session_id) ?? new Set<string>();
    ids.add(row.user_id);
    participants.set(row.study_session_id, ids);
  }
  const studies = new Map((studiesResult.data ?? []).map((study: any) => [study.id, study]));
  const groups = new Map((groupsResult.data ?? []).map((group: any) => [group.id, group.name]));
  const people = new Map((peopleResult.data ?? []).map((person: any) => [person.id, person]));
  const userRole = (id: string | null) => id ? getEffectiveRole(people.get(id)?.role, people.get(id)?.preview_role) : null;
  const items: CalendarItem[] = [
    ...content.map((item: any) => ({
      id: `content-${item.id}`,
      title: item.title,
      startsAt: item.starts_at,
      endsAt: item.ends_at,
      ministry: item.ministry_slug,
      category: item.content_type,
      role: userRole(item.created_by),
      context: null,
      studyFormat: null,
      href: isAdmin ? "/admin/ministries" : "/events",
      kind: "content" as const,
      assignedToMe: item.created_by === user.id || assignedContentIds.has(item.id),
      includedInPersonal: item.created_by === user.id || item.is_published === true || assignedContentIds.has(item.id),
      unassigned: !item.created_by,
      status: item.is_published ? "Published" : "Draft",
    })),
    ...sessions.map((session: any) => ({
      id: `session-${session.id}`,
      title: studies.get(session.bible_study_id || "")?.title ?? session.meeting_title ?? "L&F Live meeting",
      startsAt: session.scheduled_start,
      endsAt: session.scheduled_end,
      ministry: session.ministry_slug,
      category: session.meeting_type === "general" ? "gathering" : "study",
      role: userRole(session.facilitator_user_id),
      context: session.group_id ? groups.get(session.group_id) ?? null : null,
      studyFormat: session.meeting_type === "general" ? "General meeting" : getStudyFormatLabel(studies.get(session.bible_study_id || "")?.study_format),
      href: isAdmin
        ? session.meeting_type === "general" ? "/admin/meetings" : "/admin/studies#sessions"
        : session.status === "completed" ? session.bible_study_id ? `/studies/${session.bible_study_id}` : "/events"
        : `/live/${session.id}`,
      kind: "session" as const,
      assignedToMe: session.facilitator_user_id === user.id || participants.get(session.id)?.has(user.id) === true,
      includedInPersonal: session.facilitator_user_id === user.id || participants.get(session.id)?.has(user.id) === true,
      unassigned: !session.facilitator_user_id,
      status: session.status,
    })),
  ].filter((item) => filters.role === "all" || item.role === filters.role)
    .filter((item) => filters.scope !== "personal" || item.includedInPersonal)
    .filter((item) => filters.assignment === "all" || (filters.assignment === "mine" ? item.assignedToMe : item.unassigned));

  const monthDates = filters.view === "month" ? (() => {
    const monthStart = firstOfMonth(filters.date);
    const firstWeekday = new Date(`${monthStart}T12:00:00Z`).getUTCDay();
    const lastDay = new Date(Date.UTC(Number(monthStart.slice(0, 4)), Number(monthStart.slice(5, 7)), 0)).getUTCDate();
    const length = Math.ceil((firstWeekday + lastDay) / 7) * 7;
    return Array.from({ length }, (_, index) => addDays(monthStart, index - firstWeekday));
  })() : [];
  const itemsByDay = new Map<string, CalendarItem[]>();
  for (const item of items) {
    const key = itemDateKey(item);
    const dayItems = itemsByDay.get(key) ?? [];
    dayItems.push(item);
    itemsByDay.set(key, dayItems);
  }
  const rangeDays = Array.from({ length: Math.min(367, Math.ceil((Date.parse(`${range.end}T00:00:00Z`) - Date.parse(`${range.start}T00:00:00Z`)) / 86400000)) }, (_, index) => addDays(range.start, index));
  const previousDate = shiftDate(filters, -1);
  const nextDate = shiftDate(filters, 1);
  const months = filters.view === "year" ? Array.from({ length: 12 }, (_, index) => `${filters.date.slice(0, 4)}-${String(index + 1).padStart(2, "0")}-01`) : [];

  return (
    <main className="space-y-6 pb-16">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.18em] text-indigo-700">{isAdmin ? "Administration · Schedule" : "Your schedule"}</p>
          <h1 className="mt-2 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">{isAdmin ? "L&F calendar" : "My calendar"}</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">{isAdmin ? "Gatherings and study sessions from the current L&F schedule. Personal view includes published ministry items and sessions assigned to you or created by you." : "Your invited study sessions, published ministry items, and L&F content you created appear here."}</p>
        </div>
        {isAdmin && <div className="flex flex-wrap gap-2">
          <Link href="/admin/studies#schedule" className="rounded-xl bg-slate-950 px-4 py-3 text-sm font-black text-white hover:bg-slate-800">Schedule a gathering</Link>
          <Link href="/admin/meetings" className="rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-black text-slate-800 hover:bg-slate-50">Gatherings &amp; sessions</Link>
        </div>}
      </header>

      <form action="/admin/calendar" method="get" className={`grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 ${isAdmin ? "xl:grid-cols-7" : "xl:grid-cols-4"}`}>
        <input type="hidden" name="date" value={filters.date} />
        {isAdmin && <label className="text-xs font-black uppercase tracking-wide text-slate-500">Scope
          <select name="scope" defaultValue={filters.scope} className="mt-1 block min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm font-semibold normal-case tracking-normal text-slate-900"><option value="master">Master schedule</option><option value="personal">My schedule</option></select>
        </label>}
        <label className="text-xs font-black uppercase tracking-wide text-slate-500">Category
          <select name="category" defaultValue={filters.category} className="mt-1 block min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm font-semibold normal-case tracking-normal text-slate-900"><option value="all">All categories</option>{categories.map((category) => <option key={category} value={category}>{category.replaceAll("_", " ")}</option>)}</select>
        </label>
        <label className="text-xs font-black uppercase tracking-wide text-slate-500">Ministry
          <select name="ministry" defaultValue={filters.ministry} className="mt-1 block min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm font-semibold normal-case tracking-normal text-slate-900"><option value="all">All ministries</option>{ministryPortals.map((ministry) => <option key={ministry.slug} value={ministry.slug}>{ministry.title}</option>)}</select>
        </label>
        {isAdmin && <label className="text-xs font-black uppercase tracking-wide text-slate-500">Host / creator role
          <select name="role" defaultValue={filters.role} className="mt-1 block min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm font-semibold normal-case tracking-normal text-slate-900"><option value="all">Any role</option>{roles.map((role) => <option key={role} value={role}>{role}</option>)}</select>
        </label>}
        {isAdmin && <label className="text-xs font-black uppercase tracking-wide text-slate-500">Assignment
          <select name="assignment" defaultValue={filters.assignment} className="mt-1 block min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm font-semibold normal-case tracking-normal text-slate-900"><option value="all">All assignments</option><option value="mine">Assigned to me</option><option value="unassigned">No host assigned</option></select>
        </label>}
        <label className="text-xs font-black uppercase tracking-wide text-slate-500">Calendar view
          <select name="view" defaultValue={filters.view} className="mt-1 block min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm font-semibold normal-case tracking-normal text-slate-900">{supportedViews.map((view) => <option key={view} value={view}>{view}</option>)}</select>
        </label>
        <div className="flex items-end"><button className="min-h-11 w-full rounded-xl bg-slate-950 px-4 text-sm font-black text-white hover:bg-slate-800">Apply filters</button></div>
      </form>

      {loadError && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-semibold text-rose-900">The calendar could not load all scheduled items. Adjust the filters or try again later.</p>}
      <section className="space-y-4" aria-label="Calendar results">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Link href={makeHref(filters, { date: previousDate })} aria-label="Previous period" className="grid h-10 w-10 place-items-center rounded-xl border border-slate-300 bg-white text-lg font-black text-slate-700 hover:bg-slate-50">‹</Link>
            <Link href={makeHref(filters, { date: today })} className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-black text-slate-800 hover:bg-slate-50">Today</Link>
            <Link href={makeHref(filters, { date: nextDate })} aria-label="Next period" className="grid h-10 w-10 place-items-center rounded-xl border border-slate-300 bg-white text-lg font-black text-slate-700 hover:bg-slate-50">›</Link>
          </div>
          <h2 className="text-xl font-black text-slate-950">{headingFor(filters.view, filters.date)}</h2>
          <p className="text-sm font-semibold text-slate-500">{items.length} scheduled item{items.length === 1 ? "" : "s"}</p>
        </div>

      {filters.view === "month" ? <>
          <div className="hidden grid-cols-7 gap-1 text-center text-xs font-black uppercase tracking-wide text-slate-500 sm:grid">{["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => <div key={day} className="py-2">{day}</div>)}</div>
          <div className="hidden grid-cols-7 gap-1 sm:grid">
            {monthDates.map((day) => {
              const dayItems = itemsByDay.get(day) ?? [];
              const inMonth = day.startsWith(filters.date.slice(0, 7));
              return <div key={day} className={`min-h-32 min-w-0 border p-1.5 ${inMonth ? "border-slate-200 bg-white" : "border-slate-100 bg-slate-50 text-slate-400"}`}>
                <p className="mb-1 flex items-center justify-between text-xs font-black"><Link href={makeHref(filters, { view: "day", date: day })} aria-label={`View ${day}`} className="rounded px-1 hover:bg-indigo-100">{Number(day.slice(8, 10))}</Link>{day === today && <span className="rounded-full bg-indigo-700 px-1.5 text-white">Today</span>}</p>
                <div className="space-y-1">{dayItems.slice(0, 3).map((item) => <ItemLink key={item.id} item={item} />)}{dayItems.length > 3 && <Link href={makeHref(filters, { view: "day", date: day })} className="block px-1 text-[11px] font-bold text-indigo-700">+{dayItems.length - 3} more</Link>}</div>
              </div>;
            })}
          </div>
          <div className="space-y-3 sm:hidden">{monthDates.filter((day) => day.startsWith(filters.date.slice(0, 7)) && (itemsByDay.has(day) || day === today)).map((day) => <article key={day} className="border-b border-slate-200 pb-3"><h3 className="mb-2 text-sm font-black text-slate-800">{new Intl.DateTimeFormat("en-US", { dateStyle: "full", timeZone: "UTC" }).format(new Date(`${day}T12:00:00Z`))}</h3><div className="space-y-2">{(itemsByDay.get(day) ?? []).map((item) => <ItemLink key={item.id} item={item} />)}</div></article>)}{items.length === 0 && <p className="py-8 text-center text-sm text-slate-500">No scheduled items for this month.</p>}</div>
        </> : filters.view === "year" ? <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{months.map((month) => {
          const title = new Intl.DateTimeFormat("en-US", { month: "long", timeZone: "UTC" }).format(new Date(`${month}T12:00:00Z`));
          const monthKey = month.slice(0, 7);
          const monthItems = items.filter((item) => itemDateKey(item).slice(0, 7) === monthKey);
          return <Link key={month} href={makeHref(filters, { view: "month", date: month })} className="rounded-2xl border border-slate-200 bg-white p-4 hover:border-indigo-300 hover:bg-indigo-50"><span className="font-black text-slate-950">{title}</span><span className="mt-1 block text-sm text-slate-600">{monthItems.length} scheduled item{monthItems.length === 1 ? "" : "s"}</span></Link>;
        })}</div> : <div className="space-y-2">{rangeDays.map((day) => {
          const dayItems = itemsByDay.get(day) ?? [];
          if (filters.view === "day" && !dayItems.length) return <p key={day} className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">No scheduled items for this day.</p>;
          if (filters.view === "week" && !dayItems.length) return <div key={day} className="border-b border-slate-200 py-3 text-sm text-slate-400">{new Intl.DateTimeFormat("en-US", { weekday: "long", month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${day}T12:00:00Z`))} · Nothing scheduled</div>;
          return <article key={day} className="border-b border-slate-200 py-3"><h3 className="mb-2 text-sm font-black text-slate-800">{new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" }).format(new Date(`${day}T12:00:00Z`))}</h3><div className="space-y-2">{dayItems.map((item) => <ItemLink key={item.id} item={item} />)}</div></article>;
        })}</div>}
      </section>
    </main>
  );
}
