import {communicationEnabled} from "@/lib/lf-live/communication-rollout";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isMeetingHost } from "@/lib/lf-live/meeting-host.mjs";

export const dynamic = "force-dynamic";
const MAX_BODY = 4000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function access(sessionId: string) {
  // The unified workspace replaces this compatibility API at cutover.
  if (communicationEnabled(sessionId)) return null;
  const auth = await createClient();
  const { data: { user } } = await auth.auth.getUser();
  if (!user) return null;
  const db = createAdminClient();
  const [{ data: profile }, { data: session }, { data: participant }, { data: presence }] = await Promise.all([
    db.from("profiles").select("role,preview_role,is_active,full_name").eq("id", user.id).maybeSingle(),
    db.from("study_sessions").select("id,facilitator_user_id,created_by,status,live_ended_at").eq("id", sessionId).maybeSingle(),
    db.from("study_session_participants").select("user_id").eq("study_session_id", sessionId).eq("user_id", user.id).maybeSingle(),
    db.from("study_session_live_presence").select("user_id,last_seen_at,left_at").eq("session_id",sessionId).eq("user_id",user.id).maybeSingle(),
  ]);
  if (profile?.is_active !== true || !session || session.status==="cancelled") return null;
  const facilitator = isMeetingHost(session,user.id);
  if (!participant && !facilitator) return null;
  return { db, user, profile, session, participant: Boolean(participant), facilitator, attended: Boolean(presence), present: Boolean(presence && !presence.left_at && Date.parse(presence.last_seen_at)>=Date.now()-120000) };
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  const ctx = await access(sessionId);
  if (!ctx) return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  const channel = request.nextUrl.searchParams.get("channel") || "room";
  if (channel === "notes") {
    const { data, error } = await ctx.db.from("study_session_member_notes").select("body,updated_at").eq("session_id", sessionId).eq("user_id", ctx.user.id).maybeSingle();
    if (error) return NextResponse.json({ error: "Could not load your private notes." }, { status: 500 });
    return NextResponse.json({ body: data?.body || "", updatedAt: data?.updated_at || null }, { headers: { "Cache-Control": "no-store" } });
  }
  if (channel === "recap") {
    if (!ctx.facilitator && !ctx.attended) return NextResponse.json({error:"Recaps are for meeting attendees."},{status:403});
    if (!ctx.session.live_ended_at || ctx.session.status !== "completed") return NextResponse.json({ error: "The recap will be available after the meeting ends." }, { status: 409 });
    const { data, error } = await ctx.db.from("study_session_live_recaps").select("body,updated_at,author_user_id").eq("session_id", sessionId).maybeSingle();
    if (error) return NextResponse.json({ error: "Could not load the meeting recap." }, { status: 500 });
    return NextResponse.json({ recap: data || null }, { headers: { "Cache-Control": "no-store" } });
  }
  if (!["room", "facilitator"].includes(channel)) return NextResponse.json({ error: "Unknown communication channel." }, { status: 400 });
  if (!ctx.present || ctx.session.status!=="live" || ctx.session.live_ended_at) return NextResponse.json({error:"Join the active meeting to use chat."},{status:403});
  // Legacy chat is meeting-wide and cannot safely represent a breakout conversation.
  if(channel==="room"){
    const {data:assignment,error}=await ctx.db.from("study_session_breakout_assignments").select("room_id").eq("session_id",sessionId).eq("user_id",ctx.user.id).maybeSingle();
    if(error||assignment?.room_id)return NextResponse.json({error:"Main-room chat is unavailable in a breakout room."},{status:403});
  }
  const directQuery = request.nextUrl.searchParams.get("participantId");
  if(directQuery && !UUID.test(directQuery))return NextResponse.json({error:"Invalid participant."},{status:400});
  if (channel === "facilitator" && ctx.facilitator) {
    if (directQuery) {
      const { data: assigned } = await ctx.db.from("study_session_participants").select("user_id").eq("study_session_id", sessionId).eq("user_id", directQuery).maybeSingle();
      if (!assigned) return NextResponse.json({ error: "Participant not assigned to this meeting." }, { status: 403 });
    }
  }
  const base = ctx.db.from("study_session_live_messages").select("id,sender_user_id,recipient_user_id,body,created_at").eq("session_id", sessionId).order("created_at", { ascending: true }).limit(100);
  const { data, error } = channel === "room"
    ? await base.is("recipient_user_id", null)
    : ctx.facilitator ? directQuery ? await base.or(`and(sender_user_id.eq.${directQuery},recipient_user_id.eq.${ctx.user.id}),and(sender_user_id.eq.${ctx.user.id},recipient_user_id.eq.${directQuery})`) : { data: [], error: null } : await base.not("recipient_user_id", "is", null).or(`sender_user_id.eq.${ctx.user.id},recipient_user_id.eq.${ctx.user.id}`);
  if (error) return NextResponse.json({ error: "Could not load messages." }, { status: 500 });
  let participants: { id: string; name: string }[] = [];
  if (channel === "facilitator" && ctx.facilitator) {
    const { data: assigned } = await ctx.db.from("study_session_participants").select("user_id").eq("study_session_id", sessionId);
    const ids = (assigned || []).map((row) => row.user_id);
    if (ids.length) { const { data: people } = await ctx.db.from("profiles").select("id,full_name").in("id", ids).eq("is_active", true).order("full_name"); participants = (people || []).map((person) => ({ id: person.id, name: person.full_name || "Participant" })); }
  }
  return NextResponse.json({ messages: data || [], participants }, { headers: { "Cache-Control": "no-store" } });
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  const ctx = await access(sessionId);
  if (!ctx) return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  const body = await request.json().catch(() => null);
  if (typeof body?.body !== "string" || body.body.length > 20000) return NextResponse.json({ error: "Notes must be 20,000 characters or fewer." }, { status: 400 });
  const updatedAt = new Date().toISOString();
  const { error } = await ctx.db.from("study_session_member_notes").upsert({ session_id: sessionId, user_id: ctx.user.id, body: body.body, updated_at: updatedAt }, { onConflict: "session_id,user_id" });
  if (error) return NextResponse.json({ error: "Could not save your private notes." }, { status: 500 });
  return NextResponse.json({ ok: true, updatedAt });
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  const ctx = await access(sessionId);
  if (!ctx) return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  const input = await request.json().catch(() => null);
  const channel = input?.channel;
  const body = typeof input?.body === "string" ? input.body.trim() : "";
  if (channel === "recap") {
    if (!ctx.facilitator) return NextResponse.json({ error: "Facilitator access required." }, { status: 403 });
    if (!ctx.session.live_ended_at || ctx.session.status !== "completed") return NextResponse.json({ error: "End the meeting before publishing its recap." }, { status: 409 });
    if (body.length > 12000) return NextResponse.json({ error: "Recaps must be 12,000 characters or fewer." }, { status: 413 });
    const updatedAt = new Date().toISOString();
    const { error } = await ctx.db.from("study_session_live_recaps").upsert({ session_id: sessionId, author_user_id: ctx.user.id, body, updated_at: updatedAt }, { onConflict: "session_id" });
    if (error) return NextResponse.json({ error: "Could not save the recap." }, { status: 500 });
    return NextResponse.json({ ok: true, updatedAt });
  }
  if (!["room", "facilitator"].includes(channel) || !body || body.length > MAX_BODY) return NextResponse.json({ error: "Write a message up to 4,000 characters." }, { status: 400 });
  if (!ctx.present || ctx.session.status !== "live" || ctx.session.live_ended_at) return NextResponse.json({ error: "This meeting has ended." }, { status: 410 });
  if(channel==="room"){
    const {data:assignment,error}=await ctx.db.from("study_session_breakout_assignments").select("room_id").eq("session_id",sessionId).eq("user_id",ctx.user.id).maybeSingle();
    if(error||assignment?.room_id)return NextResponse.json({error:"Main-room chat is unavailable in a breakout room."},{status:403});
  }
  let recipient: string | null = null;
  if (channel === "facilitator") {
    recipient = ctx.facilitator ? (typeof input?.recipientUserId === "string" ? input.recipientUserId : "") : (ctx.session.facilitator_user_id || ctx.session.created_by);
    if (!recipient || !UUID.test(recipient) || recipient===ctx.user.id) return NextResponse.json({ error: "A facilitator is not assigned to this meeting." }, { status: 409 });
    if (ctx.facilitator) {
      const { data: assigned } = await ctx.db.from("study_session_participants").select("user_id").eq("study_session_id", sessionId).eq("user_id", recipient).maybeSingle();
      if (!assigned) return NextResponse.json({ error: "Choose a participant in this meeting." }, { status: 400 });
    } else if (recipient !== (ctx.session.facilitator_user_id || ctx.session.created_by)) {
      return NextResponse.json({ error: "Messages can only be sent to this meeting's facilitator." }, { status: 403 });
    }
  }
  const { data, error } = await ctx.db.from("study_session_live_messages").insert({ session_id: sessionId, sender_user_id: ctx.user.id, recipient_user_id: recipient, body }).select("id,sender_user_id,recipient_user_id,body,created_at").single();
  if (error) return NextResponse.json({ error: "Could not send your message." }, { status: 500 });
  return NextResponse.json({ message: data }, { status: 201 });
}
