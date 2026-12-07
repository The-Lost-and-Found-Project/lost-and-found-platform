import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getEffectiveRole } from "@/lib/effective-role";
import LiveMeetingRecap from "@/components/LiveMeetingRecap";

export const dynamic = "force-dynamic";
export default async function LiveRecapPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params; const auth = await createClient(); const { data: { user } } = await auth.auth.getUser();
  if (!user) redirect(`/login?next=/live/${sessionId}/recap`);
  const db = createAdminClient();
  const [{ data: profile }, { data: session }, { data: participant }] = await Promise.all([
    db.from("profiles").select("role,preview_role,is_active").eq("id", user.id).maybeSingle(),
    db.from("study_sessions").select("id,bible_study_id,facilitator_user_id,created_by,status,live_ended_at,bible_studies(title)").eq("id", sessionId).maybeSingle(),
    db.from("study_session_participants").select("user_id").eq("study_session_id", sessionId).eq("user_id", user.id).maybeSingle(),
  ]);
  if (!profile?.is_active || !session) notFound();
  const role = getEffectiveRole(profile.role, profile.preview_role);
  const facilitator = role === "admin" || session.facilitator_user_id === user.id || (!session.facilitator_user_id && session.created_by === user.id);
  if (!participant && !facilitator) notFound();
  if (!session.live_ended_at && session.status !== "completed") redirect(`/live/${sessionId}`);
  const study = Array.isArray(session.bible_studies) ? session.bible_studies[0] : session.bible_studies;
  return <main className="min-h-screen bg-slate-50 px-4 py-10"><div className="mx-auto max-w-3xl"><Link href="/events" className="text-sm font-bold text-blue-800">← Your gatherings</Link><p className="mt-7 text-xs font-black uppercase tracking-widest text-blue-700">L&amp;F Live · Follow up</p><h1 className="mt-2 text-3xl font-black text-slate-950">{study?.title || "Your gathering"}</h1><LiveMeetingRecap sessionId={sessionId} facilitator={facilitator}/></div></main>;
}
