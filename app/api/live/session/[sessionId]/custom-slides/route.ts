import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getEffectiveRole } from "@/lib/effective-role";
import { isMeetingHost } from "@/lib/lf-live/meeting-host.mjs";

const themes = new Set(["paper", "night", "olive", "gold"]);
const visuals = new Set(["none", "cross", "path", "open-book"]);

async function facilitatorContext(sessionId: string) {
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) return { response: NextResponse.json({ error: "Not signed in." }, { status: 401 }) };

  const db = createAdminClient();
  const [{ data: profile }, { data: session }] = await Promise.all([
    db.from("profiles").select("role,preview_role,is_active").eq("id", user.id).maybeSingle(),
    db.from("study_sessions").select("facilitator_user_id,created_by,status,live_ended_at").eq("id", sessionId).maybeSingle(),
  ]);
  if (!profile?.is_active) return { response: NextResponse.json({ error: "Your L&F account is not active." }, { status: 403 }) };
  if (!session) return { response: NextResponse.json({ error: "L&F Live meeting not found." }, { status: 404 }) };

  const role = getEffectiveRole(profile.role, profile.preview_role);
  const facilitator = isMeetingHost(session, user.id);
  if (!facilitator) return { response: NextResponse.json({ error: "Meeting host access required." }, { status: 403 }) };
  if (session.live_ended_at || session.status === "completed" || session.status === "cancelled") {
    return { response: NextResponse.json({ error: "This meeting has ended." }, { status: 410 }) };
  }
  return { db, user, isAdmin: role === "admin" };
}

function cleanText(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export async function GET(_request: NextRequest, { params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  const ctx = await facilitatorContext(sessionId);
  if ("response" in ctx) return ctx.response;
  const { data, error } = await ctx.db.from("live_slide_templates")
    .select("id,created_by,title,scripture,body,discussion,theme,visual,text_align,text_scale,updated_at")
    .is("archived_at", null)
    .order("updated_at", { ascending: false })
    .limit(100);
  if (error) return NextResponse.json({ error: "Reusable slides could not be loaded." }, { status: 500 });
  return NextResponse.json({ slides: data || [], userId: ctx.user.id, isAdmin: ctx.isAdmin }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  const ctx = await facilitatorContext(sessionId);
  if ("response" in ctx) return ctx.response;
  const body = await request.json().catch(() => ({}));
  const slide = {
    title: cleanText(body.title, 120),
    scripture: cleanText(body.scripture, 240),
    body: cleanText(body.body, 4000),
    discussion: cleanText(body.discussion, 1200),
    theme: typeof body.theme === "string" && themes.has(body.theme) ? body.theme : "paper",
    visual: typeof body.visual === "string" && visuals.has(body.visual) ? body.visual : "none",
    text_align: body.text_align === "center" ? "center" : "left",
    text_scale: body.text_scale === "large" ? "large" : "standard",
  };
  if (!slide.title || (!slide.body && !slide.discussion)) {
    return NextResponse.json({ error: "Add a title and teaching text or discussion prompt." }, { status: 400 });
  }
  const contentHash = createHash("sha256").update(JSON.stringify(slide)).digest("hex");
  const { data, error } = await ctx.db.from("live_slide_templates").upsert({
    created_by: ctx.user.id,
    ...slide,
    content_hash: contentHash,
    archived_at: null,
    updated_at: new Date().toISOString(),
  }, { onConflict: "created_by,content_hash" })
    .select("id,created_by,title,scripture,body,discussion,theme,visual,text_align,text_scale,updated_at")
    .single();
  if (error || !data) return NextResponse.json({ error: "This slide could not be saved for reuse." }, { status: 500 });
  return NextResponse.json({ slide: data }, { status: 201 });
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  const ctx = await facilitatorContext(sessionId);
  if ("response" in ctx) return ctx.response;
  const body = await request.json().catch(() => ({}));
  const id = typeof body.id === "string" ? body.id : "";
  if (!id) return NextResponse.json({ error: "Choose a reusable slide to archive." }, { status: 400 });
  let query = ctx.db.from("live_slide_templates").update({ archived_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("id", id).is("archived_at", null);
  if (!ctx.isAdmin) query = query.eq("created_by", ctx.user.id);
  const { data, error } = await query.select("id").maybeSingle();
  if (error) return NextResponse.json({ error: "This slide could not be archived." }, { status: 500 });
  if (!data) return NextResponse.json({ error: "That slide is unavailable or you cannot archive it." }, { status: 404 });
  return NextResponse.json({ ok: true, id });
}
