import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { canManageStudies, getEffectiveRole } from "@/lib/effective-role";
import StudyPresentation from "@/components/StudyPresentation";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> };
type PresentationSession = { id: string; status: string; facilitator_user_id: string | null; created_by: string | null; scheduled_start: string };

export default async function PresentStudyPage({ params, searchParams }: PageProps) {
  const [{ id }, search] = await Promise.all([params, searchParams]);
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/studies/${id}/present`)}`);

  const { data: profile } = await client.from("profiles").select("role,preview_role,is_active").eq("id", user.id).single();
  const role = getEffectiveRole(profile?.role, profile?.preview_role);
  if (profile?.is_active !== true || !canManageStudies(role)) redirect(`/studies/${id}`);

  const db = createAdminClient();
  const { data: study } = await db.from("bible_studies").select("id,title,subtitle,slides,is_published").eq("id", id).maybeSingle();
  if (!study?.is_published) notFound();

  const { data: sessions } = await db.from("study_sessions").select("id,status,facilitator_user_id,created_by,scheduled_start").eq("bible_study_id", id).in("status", ["scheduled", "live"]).is("live_ended_at", null).order("scheduled_start", { ascending: true }).limit(12);
  const eligible = ((sessions || []) as PresentationSession[]).filter((session) => role === "admin" || session.facilitator_user_id === user.id || (!session.facilitator_user_id && session.created_by === user.id));
  let liveSession: PresentationSession | null = eligible.find((session) => session.status === "live") || eligible[0] || null;
  if (!liveSession && sessions?.length) {
    const ids = sessions.map((session) => session.id);
    const { data: assignments } = await db.from("study_session_participants").select("study_session_id").eq("user_id", user.id).in("study_session_id", ids);
    const assignedIds = new Set((assignments || []).map((row: { study_session_id: string }) => row.study_session_id));
    liveSession = sessions.find((session) => assignedIds.has(session.id)) || null;
  }

  const { data: people } = role === "admin"
    ? await db.from("profiles").select("id,full_name,email").eq("is_active", true).order("full_name", { ascending: true }).limit(300)
    : { data: [] };

  return <StudyPresentation
    title={study.title}
    subtitle={study.subtitle}
    slides={Array.isArray(study.slides) ? study.slides : []}
    roomId={study.id}
    liveSessionId={liveSession?.id || null}
    participants={(people || []).filter((person) => person.id !== user.id)}
    launchError={search.error}
  />;
}
