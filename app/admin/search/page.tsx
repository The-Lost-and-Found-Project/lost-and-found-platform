import Link from "next/link";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getEffectiveRole } from "@/lib/effective-role";
import { getStudyFormatLabel } from "@/lib/studies/study-format";

type SearchResult = {
  id: string;
  type: string;
  title: string;
  detail: string;
  status: string;
  href: string;
};

const isUuid = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
const snippet = (value: string | null, limit = 120) => value ? `${value.slice(0, limit)}${value.length > limit ? "…" : ""}` : "";
const dateTime = (value: string) => new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "America/New_York" }).format(new Date(value));

export default async function AdminSearchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=%2Fadmin%2Fsearch");
  const { data: profile } = await supabase.from("profiles").select("role,preview_role,is_active").eq("id", user.id).single();
  if (profile?.is_active !== true || getEffectiveRole(profile.role, profile.preview_role) !== "admin") redirect("/dashboard");

  const params = await searchParams;
  const rawQuery = typeof params.q === "string" ? params.q : "";
  const query = rawQuery.trim().replace(/\s+/g, " ").slice(0, 80);
  const escapedQuery = query.replace(/[\\%_]/g, "\\$&");
  const pattern = `%${escapedQuery}%`;
  const results: SearchResult[] = [];
  let partialResults = false;

  if (query.length >= 2) {
    const db = createAdminClient();
    const lookups = await Promise.all([
      db.from("profiles").select("id,full_name,email,role,is_active").ilike("full_name", pattern).limit(8),
      db.from("profiles").select("id,full_name,email,role,is_active").ilike("email", pattern).limit(8),
      db.from("study_groups").select("id,name,ministry_slug,status").ilike("name", pattern).limit(8),
      db.from("bible_studies").select("id,title,subtitle,study_format,ministry_slug,is_published").ilike("title", pattern).limit(8),
      db.from("bible_studies").select("id,title,subtitle,study_format,ministry_slug,is_published").ilike("subtitle", pattern).limit(8),
      db.from("content_catalog").select("id,title,summary,content_type,provenance,is_published").ilike("title", pattern).limit(8),
      db.from("content_catalog").select("id,title,summary,content_type,provenance,is_published").ilike("summary", pattern).limit(8),
      db.from("ministry_content").select("id,title,content_type,ministry_slug,is_published").ilike("title", pattern).limit(8),
      db.from("prayer_requests").select("id,request_text,status").is("user_id", null).eq("is_public", true).eq("moderation_status", "pending").ilike("request_text", pattern).limit(6),
      db.from("testimonies").select("id,content_text,moderation_status").ilike("content_text", pattern).limit(6),
      db.from("praise_reports").select("id,content_text,moderation_status").ilike("content_text", pattern).limit(6),
    ]);
    partialResults = lookups.some((item) => item.error);
    const [peopleByName, peopleByEmail, groupsResult, studiesByTitle, studiesBySubtitle, resourcesByTitle, resourcesBySummary, ministryContent, visitorPrayers, testimonies, praiseReports] = lookups;

    const people = new Map<string, any>();
    for (const person of [...(peopleByName.data ?? []), ...(peopleByEmail.data ?? [])]) people.set(person.id, person);
    for (const person of people.values()) results.push({
      id: person.id,
      type: "Person",
      title: person.full_name || person.email || "Unnamed member",
      detail: person.email || "No email recorded",
      status: `${person.role || "member"} · ${person.is_active ? "Active" : "Inactive"}`,
      href: `/admin/users?q=${encodeURIComponent(query)}`,
    });

    const groups = groupsResult.data ?? [];
    for (const group of groups) results.push({
      id: group.id,
      type: "Study group",
      title: group.name,
      detail: group.ministry_slug,
      status: group.status,
      href: `/admin/studies/groups#group-${group.id}`,
    });

    const studyMap = new Map<string, any>();
    for (const study of [...(studiesByTitle.data ?? []), ...(studiesBySubtitle.data ?? [])]) studyMap.set(study.id, study);
    for (const study of studyMap.values()) results.push({
      id: study.id,
      type: "Bible study",
      title: study.title,
      detail: [study.ministry_slug || "L&F", getStudyFormatLabel(study.study_format) || "Format not set", study.subtitle].filter(Boolean).join(" · "),
      status: study.is_published ? "Published" : "Draft",
      href: `/admin/studies#study-${study.id}`,
    });

    const resourceMap = new Map<string, any>();
    for (const resource of [...(resourcesByTitle.data ?? []), ...(resourcesBySummary.data ?? [])]) resourceMap.set(resource.id, resource);
    for (const resource of resourceMap.values()) results.push({
      id: resource.id,
      type: "Resource",
      title: resource.title,
      detail: `${resource.content_type} · ${resource.provenance}${resource.summary ? ` · ${snippet(resource.summary, 80)}` : ""}`,
      status: resource.is_published ? "Published" : "Draft",
      href: "/admin/library",
    });

    for (const item of ministryContent.data ?? []) results.push({
      id: item.id,
      type: "Ministry content",
      title: item.title,
      detail: `${item.ministry_slug} · ${item.content_type}`,
      status: item.is_published ? "Published" : "Draft",
      href: "/admin/ministries",
    });

    for (const prayer of visitorPrayers.data ?? []) results.push({
      id: prayer.id,
      type: "Visitor prayer",
      title: snippet(prayer.request_text, 120),
      detail: "Public visitor submission",
      status: prayer.status || "Pending review",
      href: "/admin/prayer-review",
    });
    for (const testimony of testimonies.data ?? []) results.push({
      id: testimony.id,
      type: "Testimony",
      title: snippet(testimony.content_text, 120),
      detail: "Community content",
      status: testimony.moderation_status,
      href: "/admin/content",
    });
    for (const praise of praiseReports.data ?? []) results.push({
      id: praise.id,
      type: "Praise report",
      title: snippet(praise.content_text, 120),
      detail: "Community content",
      status: praise.moderation_status,
      href: "/admin/content",
    });

    const sessionQueries: any[] = [];
    const studyIds = [...studyMap.keys()];
    const groupIds = groups.map((group) => group.id);
    if (studyIds.length) sessionQueries.push(db.from("study_sessions").select("id,bible_study_id,group_id,scheduled_start,status").in("bible_study_id", studyIds).in("status", ["scheduled", "live", "completed"]).order("scheduled_start", { ascending: false }).limit(8));
    if (groupIds.length) sessionQueries.push(db.from("study_sessions").select("id,bible_study_id,group_id,scheduled_start,status").in("group_id", groupIds).in("status", ["scheduled", "live", "completed"]).order("scheduled_start", { ascending: false }).limit(8));
    if (isUuid(query)) sessionQueries.push(db.from("study_sessions").select("id,bible_study_id,group_id,scheduled_start,status").eq("id", query).in("status", ["scheduled", "live", "completed"]).limit(1));
    const sessionLookups = await Promise.all(sessionQueries);
    partialResults = partialResults || sessionLookups.some((item) => item.error);
    const sessions = new Map<string, any>();
    for (const lookup of sessionLookups) for (const session of lookup.data ?? []) sessions.set(session.id, session);
    const missingStudyIds = [...new Set([...sessions.values()].map((session) => session.bible_study_id).filter((id) => !studyMap.has(id)))];
    const groupMap = new Map<string, any>(groups.map((group) => [group.id, group]));
    const missingGroupIds = [...new Set([...sessions.values()].map((session) => session.group_id).filter((id) => id && !groupMap.has(id)))];
    const [relatedStudies, relatedGroups] = await Promise.all([
      missingStudyIds.length
        ? db.from("bible_studies").select("id,title,subtitle,study_format,ministry_slug,is_published").in("id", missingStudyIds)
        : Promise.resolve({ data: [], error: null }),
      missingGroupIds.length
        ? db.from("study_groups").select("id,name,ministry_slug,status").in("id", missingGroupIds)
        : Promise.resolve({ data: [], error: null }),
    ]);
    for (const study of relatedStudies.data ?? []) studyMap.set(study.id, study);
    for (const group of relatedGroups.data ?? []) groupMap.set(group.id, group);
    partialResults = partialResults || Boolean(relatedStudies.error || relatedGroups.error);
    for (const session of sessions.values()) {
      const resolvedStudy = studyMap.get(session.bible_study_id);
      const group = session.group_id ? groupMap.get(session.group_id) : null;
      results.push({
        id: session.id,
        type: "Study session",
        title: resolvedStudy?.title || "Study gathering",
        detail: `${group?.name || "L&F gathering"} · ${dateTime(session.scheduled_start)} ET · ${getStudyFormatLabel(resolvedStudy?.study_format) || "Format not set"}`,
        status: session.status,
        href: `/admin/studies#session-${session.id}`,
      });
    }
  }

  const displayedResults = results.slice(0, 48);

  return (
    <main className="space-y-6 pb-16">
      <header className="border-b border-slate-200 pb-5">
        <p className="text-xs font-black uppercase tracking-[0.18em] text-indigo-700">Administration</p>
        <h1 className="mt-2 text-3xl font-black tracking-tight text-slate-950">Quick find</h1>
        <form action="/admin/search" method="get" role="search" className="mt-4 flex max-w-2xl gap-2">
          <label htmlFor="admin-search-query" className="sr-only">Find a person, group, study, session, or resource</label>
          <input id="admin-search-query" name="q" type="search" defaultValue={query} autoFocus className="min-h-12 min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold" placeholder="Name, email, title, or session ID" />
          <button className="rounded-xl bg-slate-950 px-5 py-3 text-sm font-black text-white">Search</button>
        </form>
      </header>

      {query.length < 2 ? (
        <p className="text-sm text-slate-600">Enter at least 2 characters.</p>
      ) : displayedResults.length ? (
        <section aria-label="Search results">
          <div className="mb-2 flex items-center justify-between gap-3">
            <p className="text-sm font-semibold text-slate-600">{results.length} result{results.length === 1 ? "" : "s"} for “{query}”</p>
            {partialResults && <p role="status" className="text-xs font-semibold text-amber-800">Some record types could not be searched.</p>}
          </div>
          <ul className="divide-y divide-slate-200 border-y border-slate-200">
            {displayedResults.map((result) => (
              <li key={`${result.type}-${result.id}`}>
                <Link href={result.href} className="flex min-h-16 flex-wrap items-center gap-x-4 gap-y-1 py-3 hover:bg-white">
                  <span className="w-32 shrink-0 text-xs font-black uppercase tracking-wide text-slate-500">{result.type}</span>
                  <span className="min-w-40 flex-1">
                    <span className="block font-bold text-slate-950">{result.title}</span>
                    <span className="mt-0.5 block text-xs text-slate-500">{result.detail}</span>
                  </span>
                  <span className="text-xs font-bold text-slate-600">{result.status}</span>
                  <span aria-hidden="true" className="font-black text-indigo-700">→</span>
                </Link>
              </li>
            ))}
          </ul>
          {results.length > displayedResults.length && <p className="mt-3 text-xs text-slate-500">Showing the first {displayedResults.length} matches.</p>}
        </section>
      ) : (
        <div className="border-y border-slate-200 py-5">
          <p className="font-bold text-slate-900">No matches for “{query}”.</p>
          {partialResults && <p className="mt-1 text-sm text-amber-800">Some record types could not be searched.</p>}
        </div>
      )}
    </main>
  );
}
