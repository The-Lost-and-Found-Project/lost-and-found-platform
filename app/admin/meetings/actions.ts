"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getEffectiveRole } from "@/lib/effective-role";
import { sendPushToUsers } from "@/lib/push/send";

export async function startGeneralMeeting(formData: FormData) {
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect("/login?next=%2Fadmin%2Fmeetings");
  const { data: profile } = await client.from("profiles").select("role,preview_role,is_active").eq("id", user.id).maybeSingle();
  if (!profile?.is_active || getEffectiveRole(profile.role, profile.preview_role) !== "admin") redirect("/dashboard");

  const title = String(formData.get("meeting_title") || "").trim().slice(0, 100);
  if (!title) redirect("/admin/meetings?error=title");
  const db = createAdminClient();
  const requestedIds = [...new Set(formData.getAll("participant_user_id").map(String).filter(Boolean))];
  let participantIds: string[] = [];
  if (requestedIds.length) {
    const { data: people, error } = await db.from("profiles").select("id").eq("is_active", true).in("id", requestedIds);
    if (error) redirect("/admin/meetings?error=roster");
    participantIds = (people || []).map((person) => person.id);
  }

  const now = new Date().toISOString();
  const { data: session, error } = await db.from("study_sessions").insert({
    bible_study_id: null,
    ministry_slug: null,
    meeting_type: "general",
    meeting_title: title,
    group_id: null,
    facilitator_user_id: user.id,
    scheduled_start: now,
    status: "live",
    live_started_at: now,
    created_by: user.id,
  }).select("id").single();
  if (error || !session) {
    console.error("General L&F Live meeting could not start", { message: error?.message, code: error?.code });
    redirect("/admin/meetings?error=start");
  }

  const assignedIds = [...new Set([user.id, ...participantIds])];
  const { error: rosterError } = await db.from("study_session_participants").insert(assignedIds.map((user_id) => ({ study_session_id: session.id, user_id, assigned_by: user.id })));
  if (rosterError) {
    await db.from("study_sessions").delete().eq("id", session.id);
    console.error("General L&F Live roster could not be saved", { sessionId: session.id, message: rosterError.message });
    redirect("/admin/meetings?error=roster");
  }

  const invitedIds = participantIds.filter((id) => id !== user.id);
  if (invitedIds.length) {
    await db.from("notifications").insert(invitedIds.map((user_id) => ({
      user_id,
      type: "live_meeting",
      title: "You were invited to an L&F Live meeting",
      body: title,
      link: `/live/${session.id}`,
      push_status: "pending",
    })));
    try {
      await sendPushToUsers(invitedIds, { title: "L&F Live meeting invitation", body: title, url: `/live/${session.id}` });
    } catch (pushError) {
      console.error("L&F Live meeting invitation push failed", { sessionId: session.id, error: pushError instanceof Error ? pushError.message : String(pushError) });
    }
  }

  revalidatePath("/admin/meetings");
  revalidatePath("/admin/live");
  revalidatePath("/dashboard");
  redirect(`/live/${session.id}`);
}
