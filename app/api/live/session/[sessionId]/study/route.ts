import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getEffectiveRole } from "@/lib/effective-role";
import { facilitatorSlides } from "@/lib/studies/live-content";

export const dynamic = "force-dynamic";

async function getFacilitatorContext(sessionId: string) {
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) return { response: NextResponse.json({ error: "Not signed in" }, { status: 401 }) };
  const db = createAdminClient();
  const [{ data: profile }, { data: session }] = await Promise.all([
    db.from("profiles").select("role,preview_role,is_active").eq("id", user.id).maybeSingle(),
    db.from("study_sessions").select("id,facilitator_user_id,created_by,status,live_ended_at").eq("id", sessionId).maybeSingle(),
  ]);
  if (!profile?.is_active) return { response: NextResponse.json({ error: "Your L&F account is not active." }, { status: 403 }) };
  if (!session) return { response: NextResponse.json({ error: "L&F Live meeting not found." }, { status: 404 }) };
  const role = getEffectiveRole(profile.role, profile.preview_role);
  const facilitator = role === "admin" || session.facilitator_user_id === user.id || (!session.facilitator_user_id && session.created_by === user.id);
  if (!facilitator) return { response: NextResponse.json({ error: "Facilitator access required." }, { status: 403 }) };
  if (session.live_ended_at || session.status === "completed" || session.status === "cancelled") return { response: NextResponse.json({ error: "This meeting has ended." }, { status: 410 }) };
  return { db, session };
}

export async function GET(_request: NextRequest, { params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  const ctx = await getFacilitatorContext(sessionId);
  if ("response" in ctx) return ctx.response;
  const { data, error } = await ctx.db.from("bible_studies").select("id,title,subtitle,slides").eq("is_published", true).eq("study_format", "live_video_discussion").order("title");
  if (error) return NextResponse.json({ error: "Published live studies could not be loaded." }, { status: 500 });
  return NextResponse.json({ studies: (data || []).map((study) => ({ id: study.id, title: study.title, subtitle: study.subtitle })) }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  const ctx = await getFacilitatorContext(sessionId);
  if ("response" in ctx) return ctx.response;
  const body = await request.json().catch(() => ({}));
  const studyId = typeof body.studyId === "string" ? body.studyId : "";
  if (!studyId) return NextResponse.json({ error: "Choose a study to launch." }, { status: 400 });
  const { data: study, error: lookupError } = await ctx.db.from("bible_studies").select("id,title,subtitle,slides").eq("id", studyId).eq("is_published", true).eq("study_format", "live_video_discussion").maybeSingle();
  if (lookupError || !study) return NextResponse.json({ error: "Choose a published live video discussion study." }, { status: 404 });
  const now = new Date().toISOString();
  const { error } = await ctx.db.from("study_sessions").update({ bible_study_id: study.id, meeting_type: "study", live_slide_index: 0, live_room_mode: "teach", live_custom_slide: null, live_slide_updated_at: now, updated_at: now }).eq("id", sessionId);
  if (error) return NextResponse.json({ error: "The study could not be launched in this meeting." }, { status: 500 });
  return NextResponse.json({ studyId: study.id, title: study.title, subtitle: study.subtitle, slides: facilitatorSlides(study.slides), slideIndex: 0, mode: "teach" });
}
