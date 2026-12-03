import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getEffectiveRole } from "@/lib/effective-role";
import { breakoutDailyRoomName, closeDailyRoom, createDailyBreakoutRoom, createDailyMeetingToken, ensureDailyRoom, isDailyConfigured } from "@/lib/lf-live/daily";

type Context = {
  db: ReturnType<typeof createAdminClient>;
  userId: string;
  userName: string;
  facilitator: boolean;
  supervisor: boolean;
  session: { id: string; facilitator_user_id: string | null; created_by: string | null; status: string; live_ended_at: string | null; live_provider: string | null; live_room_name: string | null };
};

async function access(sessionId: string): Promise<Context | null> {
  const auth = await createClient();
  const { data: { user } } = await auth.auth.getUser();
  if (!user) return null;
  const db = createAdminClient();
  const [{ data: profile }, { data: session }, { data: participant }] = await Promise.all([
    db.from("profiles").select("full_name,email,role,preview_role,is_active").eq("id", user.id).maybeSingle(),
    db.from("study_sessions").select("id,facilitator_user_id,created_by,status,live_ended_at,live_provider,live_room_name").eq("id", sessionId).maybeSingle(),
    db.from("study_session_participants").select("study_session_id").eq("study_session_id", sessionId).eq("user_id", user.id).maybeSingle(),
  ]);
  if (!profile?.is_active || !session || session.live_ended_at || ["completed", "cancelled"].includes(session.status)) return null;
  const role = getEffectiveRole(profile.role, profile.preview_role);
  const facilitator = role === "admin" || session.facilitator_user_id === user.id || (!session.facilitator_user_id && session.created_by === user.id);
  let supervisor = false;
  if (role === "supervisor" && session.facilitator_user_id) {
    const { data } = await db.from("facilitator_supervision").select("facilitator_user_id").eq("supervisor_user_id", user.id).eq("facilitator_user_id", session.facilitator_user_id).maybeSingle();
    supervisor = Boolean(data);
  }
  if (!participant && !facilitator && !supervisor) return null;
  return { db, userId: user.id, userName: profile.full_name || profile.email || "L&F member", facilitator, supervisor, session };
}

async function connection(ctx: Context, room?: { id: string; daily_room_name: string } | null) {
  if (!isDailyConfigured()) throw new Error("L&F Live video is not configured.");
  const dailyRoom = room
    ? { name: room.daily_room_name, url: `https://${process.env.DAILY_DOMAIN || "lostandfoundproject"}.daily.co/${room.daily_room_name}` }
    : await ensureDailyRoom(ctx.session.id, ctx.session.live_provider === "daily" ? ctx.session.live_room_name : null);
  if (!room && (ctx.session.live_provider !== "daily" || ctx.session.live_room_name !== dailyRoom.name)) {
    await ctx.db.from("study_sessions").update({ live_provider: "daily", live_room_name: dailyRoom.name, updated_at: new Date().toISOString() }).eq("id", ctx.session.id);
  }
  const token = await createDailyMeetingToken({ roomName: dailyRoom.name, userId: ctx.userId, userName: ctx.userName, owner: ctx.facilitator });
  return { roomUrl: dailyRoom.url, token, roomId: room?.id ?? null };
}

async function activeRooms(ctx: Context) {
  const { data } = await ctx.db.from("study_session_breakout_rooms").select("id,display_name,daily_room_name,allow_self_select,is_active,created_at,instructions,timer_ends_at").eq("session_id", ctx.session.id).eq("is_active", true).order("created_at", { ascending: true });
  return data || [];
}

export async function GET(_request: NextRequest, { params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  const ctx = await access(sessionId);
  if (!ctx) return NextResponse.json({ error: "Not authorized for this live study." }, { status: 403 });
  const [rooms, { data: assignment }] = await Promise.all([
    activeRooms(ctx),
    ctx.db.from("study_session_breakout_assignments").select("room_id").eq("session_id", sessionId).eq("user_id", ctx.userId).maybeSingle(),
  ]);
  const currentRoomId = rooms.some(room => room.id === assignment?.room_id) ? assignment?.room_id ?? null : null;
  const visibleRooms = ctx.facilitator ? rooms : rooms.filter(room => room.allow_self_select || room.id === currentRoomId);
  let participants: Array<{ userId: string; name: string; roomId: string | null; lastSeenAt: string | null; online: boolean }> = [];
  if (ctx.facilitator) {
    const cutoff = new Date(Date.now() - 120_000).toISOString();
    const [{ data: assignedParticipants }, { data: presence }] = await Promise.all([
      ctx.db.from("study_session_participants").select("user_id").eq("study_session_id", sessionId),
      ctx.db.from("study_session_live_presence").select("user_id,last_seen_at").eq("session_id", sessionId).is("left_at", null).gt("last_seen_at", cutoff).order("last_seen_at", { ascending: false }),
    ]);
    const ids = [...new Set([...(assignedParticipants || []).map(row => row.user_id), ...(presence || []).map(row => row.user_id), ctx.session.facilitator_user_id, ctx.session.created_by].filter((id): id is string => Boolean(id)))];
    if (ids.length) {
      const [{ data: profiles }, { data: assignments }] = await Promise.all([
        ctx.db.from("profiles").select("id,full_name").in("id", ids),
        ctx.db.from("study_session_breakout_assignments").select("user_id,room_id").eq("session_id", sessionId).in("user_id", ids),
      ]);
      const names = new Map((profiles || []).map(profile => [profile.id, profile.full_name || "L&F member"]));
      const assigned = new Map((assignments || []).map(row => [row.user_id, row.room_id]));
      const online = new Map((presence || []).map(row => [row.user_id, row.last_seen_at]));
      participants = ids.map(userId => ({ userId, name: names.get(userId) || "L&F member", roomId: assigned.get(userId) || null, lastSeenAt: online.get(userId) || null, online: online.has(userId) }));
    }
  }
  return NextResponse.json({
    rooms: visibleRooms.map(room => ({
      id: room.id,
      display_name: room.display_name,
      allow_self_select: room.allow_self_select,
      is_active: room.is_active,
      created_at: room.created_at,
      instructions: room.instructions || "",
      timer_ends_at: room.timer_ends_at,
    })),
    participants,
    currentRoomId,
    facilitator: ctx.facilitator,
  }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  const ctx = await access(sessionId);
  if (!ctx) return NextResponse.json({ error: "Not authorized for this live study." }, { status: 403 });
  const body = await request.json().catch(() => ({}));
  const action = String(body.action || "");
  const now = new Date().toISOString();

  if (["create", "assign", "toggle-choice", "close-all", "set-briefing", "set-timer"].includes(action) && !ctx.facilitator) {
    return NextResponse.json({ error: "Facilitator access required." }, { status: 403 });
  }

  if (action === "create") {
    if (!isDailyConfigured()) return NextResponse.json({ error: "Video rooms are not configured." }, { status: 503 });
    const names = Array.isArray(body.names) ? body.names.map((name: unknown) => String(name).trim()).filter(Boolean) : [];
    if (!names.length || names.length > 8 || names.some((name: string) => name.length > 80)) {
      return NextResponse.json({ error: "Create between 1 and 8 rooms. Each room name must be 80 characters or fewer." }, { status: 400 });
    }
    if (new Set(names.map((name: string) => name.toLocaleLowerCase())).size !== names.length) {
      return NextResponse.json({ error: "Room names must be unique." }, { status: 400 });
    }
    const existing = await activeRooms(ctx);
    if (existing.length + names.length > 8) return NextResponse.json({ error: "A live study can have up to 8 active breakout rooms." }, { status: 400 });
    if (new Set([...existing.map(room => room.display_name.toLocaleLowerCase()), ...names.map((name: string) => name.toLocaleLowerCase())]).size !== existing.length + names.length) {
      return NextResponse.json({ error: "Choose names that are different from the active rooms." }, { status: 400 });
    }
    const created: Array<{ id: string; daily_room_name: string }> = [];
    try {
      for (const display_name of names) {
        const id = crypto.randomUUID();
        const daily_room_name = breakoutDailyRoomName(sessionId, id);
        await createDailyBreakoutRoom(sessionId, id);
        created.push({ id, daily_room_name });
        const { error } = await ctx.db.from("study_session_breakout_rooms").insert({ id, session_id: sessionId, display_name, daily_room_name, created_by: ctx.userId });
        if (error) throw new Error(error.message);
      }
    } catch (error) {
      await Promise.all(created.map(async room => {
        try { await closeDailyRoom(room.daily_room_name); } catch {}
        await ctx.db.from("study_session_breakout_rooms").delete().eq("session_id", sessionId).eq("id", room.id);
      }));
      const message = error instanceof Error ? error.message : "Unable to create breakout rooms.";
      return NextResponse.json({ error: message }, { status: 502 });
    }
    return NextResponse.json({ ok: true });
  }

  if (action === "toggle-choice") {
    const roomId = String(body.roomId || "");
    const { data, error } = await ctx.db.from("study_session_breakout_rooms").update({ allow_self_select: Boolean(body.allowSelfSelect) }).eq("session_id", sessionId).eq("id", roomId).eq("is_active", true).select("id").maybeSingle();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (!data) return NextResponse.json({ error: "That breakout room is no longer active." }, { status: 404 });
    return NextResponse.json({ ok: true });
  }

  if (action === "set-briefing") {
    const roomId = String(body.roomId || "");
    const instructions = typeof body.instructions === "string" ? body.instructions.trim() : null;
    if (!roomId || instructions === null || instructions.length > 600) {
      return NextResponse.json({ error: "Add instructions of 600 characters or fewer." }, { status: 400 });
    }
    const { data, error } = await ctx.db.from("study_session_breakout_rooms")
      .update({ instructions })
      .eq("session_id", sessionId).eq("id", roomId).eq("is_active", true)
      .select("id").maybeSingle();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (!data) return NextResponse.json({ error: "That breakout room is no longer active." }, { status: 404 });
    return NextResponse.json({ ok: true });
  }

  if (action === "set-timer") {
    const roomId = String(body.roomId || "");
    const durationMinutes = Number(body.durationMinutes);
    if (!roomId) return NextResponse.json({ error: "Choose an active breakout room." }, { status: 400 });
    if (!Number.isInteger(durationMinutes) || durationMinutes < 0 || durationMinutes > 90) {
      return NextResponse.json({ error: "Choose a timer from 0 to 90 minutes." }, { status: 400 });
    }
    const timer_ends_at = durationMinutes > 0 ? new Date(Date.now() + durationMinutes * 60_000).toISOString() : null;
    const { data, error } = await ctx.db.from("study_session_breakout_rooms")
      .update({ timer_ends_at })
      .eq("session_id", sessionId).eq("id", roomId).eq("is_active", true)
      .select("id").maybeSingle();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (!data) return NextResponse.json({ error: "That breakout room is no longer active." }, { status: 404 });
    return NextResponse.json({ ok: true, timer_ends_at });
  }

  if (action === "assign") {
    const userId = String(body.userId || "");
    const roomId = body.roomId ? String(body.roomId) : null;
    if (!userId) return NextResponse.json({ error: "Choose a participant." }, { status: 400 });
    if (roomId && !(await activeRooms(ctx)).some(room => room.id === roomId)) return NextResponse.json({ error: "That room is no longer open." }, { status: 400 });
    const [{ data: participant }, { data: presence }] = await Promise.all([
      ctx.db.from("study_session_participants").select("user_id").eq("study_session_id", sessionId).eq("user_id", userId).maybeSingle(),
      ctx.db.from("study_session_live_presence").select("user_id").eq("session_id", sessionId).eq("user_id", userId).is("left_at", null).maybeSingle(),
    ]);
    const isSessionLeader = userId === ctx.session.facilitator_user_id || userId === ctx.session.created_by;
    if (!participant && !presence && !isSessionLeader) return NextResponse.json({ error: "That person is not assigned to this study." }, { status: 404 });
    const { error } = await ctx.db.from("study_session_breakout_assignments").upsert({ session_id: sessionId, user_id: userId, room_id: roomId, assigned_by: ctx.userId, updated_at: now }, { onConflict: "session_id,user_id" });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === "close-all") {
    const rooms = await activeRooms(ctx);
    const { error: assignmentError } = await ctx.db.from("study_session_breakout_assignments").update({ room_id: null, assigned_by: ctx.userId, updated_at: now }).eq("session_id", sessionId);
    if (assignmentError) return NextResponse.json({ error: assignmentError.message }, { status: 500 });
    const { error } = await ctx.db.from("study_session_breakout_rooms").update({ is_active: false, allow_self_select: false }).eq("session_id", sessionId).eq("is_active", true);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    const closeResults = await Promise.allSettled(rooms.map(room => closeDailyRoom(room.daily_room_name)));
    const failed = closeResults.filter(result => result.status === "rejected").length;
    return NextResponse.json({ ok: true, closed: rooms.length, closeErrors: failed });
  }

  if (action === "choose" || action === "enter-assigned") {
    let room: { id: string; daily_room_name: string } | null = null;
    if (action === "choose") {
      const requestedId = body.roomId ? String(body.roomId) : null;
      if (requestedId) {
        const { data: candidate } = await ctx.db.from("study_session_breakout_rooms").select("id,daily_room_name,allow_self_select").eq("session_id", sessionId).eq("id", requestedId).eq("is_active", true).maybeSingle();
        if (!candidate || (!ctx.facilitator && !candidate.allow_self_select)) return NextResponse.json({ error: "That room is not open for self-selection." }, { status: 400 });
        room = candidate;
      }
      const { error } = await ctx.db.from("study_session_breakout_assignments").upsert({ session_id: sessionId, user_id: ctx.userId, room_id: room?.id ?? null, assigned_by: ctx.userId, updated_at: now }, { onConflict: "session_id,user_id" });
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    } else {
      const { data: assignment } = await ctx.db.from("study_session_breakout_assignments").select("room_id").eq("session_id", sessionId).eq("user_id", ctx.userId).maybeSingle();
      if (assignment?.room_id) {
        const { data: assignedRoom } = await ctx.db.from("study_session_breakout_rooms").select("id,daily_room_name").eq("session_id", sessionId).eq("id", assignment.room_id).eq("is_active", true).maybeSingle();
        room = assignedRoom;
      }
    }
    if (!isDailyConfigured()) return NextResponse.json({ error: "Video rooms are not configured." }, { status: 503 });
    try {
      return NextResponse.json(await connection(ctx, room));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to join that room.";
      return NextResponse.json({ error: message }, { status: 502 });
    }
  }

  return NextResponse.json({ error: "Unknown breakout action." }, { status: 400 });
}
