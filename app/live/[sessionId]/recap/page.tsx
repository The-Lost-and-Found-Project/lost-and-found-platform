import {communicationEnabled} from "@/lib/lf-live/communication-rollout";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isMeetingHost } from "@/lib/lf-live/meeting-host.mjs";
import LiveMeetingRecap from "@/components/LiveMeetingRecap";

export const dynamic = "force-dynamic";
export default async function LiveRecapPage({ params, searchParams }: { params: Promise<{ sessionId: string }>; searchParams: Promise<{ warning?: string }> }) {
  const { sessionId } = await params; const { warning } = await searchParams; const auth = await createClient(); const { data: { user } } = await auth.auth.getUser();
  if (!user) redirect(`/login?next=/live/${sessionId}/recap`);
  const db = createAdminClient();
  const [{ data: profile }, { data: session }, { data: participant }] = await Promise.all([
    db.from("profiles").select("role,preview_role,is_active").eq("id", user.id).maybeSingle(),
    db.from("study_sessions").select("id,bible_study_id,meeting_title,facilitator_user_id,created_by,status,live_ended_at,bible_studies(title)").eq("id", sessionId).maybeSingle(),
    db.from("study_session_live_presence").select("user_id").eq("session_id", sessionId).eq("user_id", user.id).maybeSingle(),
  ]);
  if (!profile?.is_active || !session) notFound();
  const facilitator = isMeetingHost(session,user.id);
  if (!participant && !facilitator) notFound();
  if (!session.live_ended_at || session.status !== "completed") redirect(`/live/${sessionId}`);
  if(communicationEnabled(sessionId))redirect(`/account/meeting-history?session=${encodeURIComponent(sessionId)}${warning==="room-close"?"&warning=room-close":""}`);
  const study = Array.isArray(session.bible_studies) ? session.bible_studies[0] : session.bible_studies;
  return <main className="min-h-screen bg-slate-50 px-4 py-10"><div className="mx-auto max-w-3xl"><Link href="/account/meeting-history" className="text-sm font-bold text-blue-800">← Meeting history</Link><p className="mt-7 text-xs font-black uppercase tracking-widest text-blue-700">L&amp;F Live · Follow up</p><h1 className="mt-2 text-3xl font-black text-slate-950">{session.meeting_title || study?.title || "Your gathering"}</h1>{warning==="room-close"&&<p role="status" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm font-semibold text-amber-900">The meeting ended, but the video room could not be closed automatically. Please contact support before reopening that room.</p>}<LiveMeetingRecap sessionId={sessionId} facilitator={facilitator}/></div></main>;
}
