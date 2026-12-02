import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getEffectiveRole } from "@/lib/effective-role";
import { sendPushToUsers } from "@/lib/push/send";

export const dynamic = "force-dynamic";

async function getFacilitatorContext(sessionId: string) {
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) return { response: NextResponse.json({ error: "Not signed in." }, { status: 401 }) };

  const db = createAdminClient();
  const [{ data: profile }, { data: session }] = await Promise.all([
    db.from("profiles").select("role,preview_role,is_active").eq("id", user.id).maybeSingle(),
    db.from("study_sessions").select("id,meeting_title,group_id,facilitator_user_id,created_by,status,live_ended_at").eq("id", sessionId).maybeSingle(),
  ]);
  if (!profile?.is_active) return { response: NextResponse.json({ error: "Your L&F account is not active." }, { status: 403 }) };
  if (!session) return { response: NextResponse.json({ error: "L&F Live meeting not found." }, { status: 404 }) };
  const role = getEffectiveRole(profile.role, profile.preview_role);
  const facilitator = role === "admin" || session.facilitator_user_id === user.id || (!session.facilitator_user_id && session.created_by === user.id);
  if (!facilitator) return { response: NextResponse.json({ error: "Facilitator access required." }, { status: 403 }) };
  if (session.live_ended_at || ["completed", "cancelled"].includes(session.status)) return { response: NextResponse.json({ error: "This meeting has ended." }, { status: 410 }) };
  return { db, session, user, isAdmin: role === "admin" };
}

export async function GET(_request: NextRequest, { params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  const context = await getFacilitatorContext(sessionId);
  if ("response" in context) return context.response;

  if (!context.isAdmin && !context.session.group_id) {
    return NextResponse.json({ error: "Only an administrator can invite members to a meeting without a group." }, { status: 403 });
  }
  const [{ data: participants, error: participantError }, { data: groupMembers, error: groupError }] = await Promise.all([
    context.db.from("study_session_participants").select("user_id").eq("study_session_id", sessionId),
    context.isAdmin || !context.session.group_id
      ? Promise.resolve({ data: null, error: null })
      : context.db.from("study_group_members").select("user_id").eq("group_id", context.session.group_id).eq("membership_status", "active"),
  ]);
  if (participantError || groupError) return NextResponse.json({ error: "The member list could not be loaded." }, { status: 500 });
  const assigned = new Set((participants || []).map((row) => row.user_id));
  const eligible = context.isAdmin ? null : new Set((groupMembers || []).map((row) => row.user_id));
  if (eligible?.size === 0) return NextResponse.json({ people: [] }, { headers: { "Cache-Control": "no-store" } });
  const peopleQuery = context.db.from("profiles").select(context.isAdmin ? "id,full_name,email" : "id,full_name").eq("is_active", true).order("full_name", { ascending: true }).limit(500);
  const { data: people, error: peopleError } = eligible ? await peopleQuery.in("id", [...eligible]) : await peopleQuery;
  if (peopleError) return NextResponse.json({ error: "The member list could not be loaded." }, { status: 500 });
  const available = (people || []).filter((person) => !assigned.has(person.id));
  return NextResponse.json({ people: available }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  const context = await getFacilitatorContext(sessionId);
  if ("response" in context) return context.response;
  const body = await request.json().catch(() => ({}));
  const requestedIds = Array.isArray(body.userIds) ? [...new Set(body.userIds.filter((id: unknown): id is string => typeof id === "string" && id.length <= 80))].slice(0, 100) : [];
  const userIds = requestedIds.filter((id) => id !== context.user.id);
  if (!userIds.length) return NextResponse.json({ error: "Choose at least one member to invite." }, { status: 400 });

  if (!context.isAdmin && !context.session.group_id) {
    return NextResponse.json({ error: "Only an administrator can invite members to a meeting without a group." }, { status: 403 });
  }
  const [{ data: people, error: peopleError }, { data: existing, error: existingError }, { data: groupMembers, error: groupError }] = await Promise.all([
    context.db.from("profiles").select("id,full_name,email").eq("is_active", true).in("id", userIds),
    context.db.from("study_session_participants").select("user_id").eq("study_session_id", sessionId).in("user_id", userIds),
    context.isAdmin || !context.session.group_id
      ? Promise.resolve({ data: null, error: null })
      : context.db.from("study_group_members").select("user_id").eq("group_id", context.session.group_id).eq("membership_status", "active").in("user_id", userIds),
  ]);
  if (peopleError || existingError || groupError) return NextResponse.json({ error: "Members could not be verified for this meeting." }, { status: 500 });
  const existingIds = new Set((existing || []).map((row) => row.user_id));
  const eligibleIds = context.isAdmin ? null : new Set((groupMembers || []).map((row) => row.user_id));
  const invitees = (people || []).filter((person) => !existingIds.has(person.id) && (!eligibleIds || eligibleIds.has(person.id)));
  if (!invitees.length) return NextResponse.json({ error: "Those members are already invited or are no longer active." }, { status: 409 });

  const { error: insertError } = await context.db.from("study_session_participants").insert(invitees.map((person) => ({ study_session_id: sessionId, user_id: person.id, assigned_by: context.user.id })));
  if (insertError) return NextResponse.json({ error: "The invitations could not be added to the meeting." }, { status: 500 });

  const title = context.session.meeting_title || "L&F Live meeting";
  const invitedIds = invitees.map((person) => person.id);
  const { error: notificationError } = await context.db.from("notifications").insert(invitedIds.map((user_id) => ({
    user_id,
    type: "live_meeting",
    title: "You were invited to an L&F Live meeting",
    body: title,
    link: `/live/${sessionId}`,
    push_status: "pending",
  })));
  if (notificationError) console.error("L&F Live invite notification insert failed", { sessionId, message: notificationError.message });
  let pushFailed = false;
  try {
    const pushResult = await sendPushToUsers(invitedIds, { title: "L&F Live meeting invitation", body: title, url: `/live/${sessionId}` });
    pushFailed = pushResult.status === "failed";
  } catch (error) {
    pushFailed = true;
    console.error("L&F Live invite push failed", { sessionId, error: error instanceof Error ? error.message : String(error) });
  }

  return NextResponse.json({ invited: invitees.length, notificationWarning: Boolean(notificationError) || pushFailed });
}
