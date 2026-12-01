"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getEffectiveRole, canManageStudies } from "@/lib/effective-role";
import { sendPushToUsers } from "@/lib/push/send";

const ministrySlugs = new Set(["hearth", "foundry", "mens-study"]);

export async function startStudyLiveNow(formData: FormData) {
  const studyId = String(formData.get("study_id") || "").trim();
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/studies/${studyId}/present`)}`);

  const { data: profile } = await client.from("profiles").select("role,preview_role,is_active").eq("id", user.id).maybeSingle();
  const role = getEffectiveRole(profile?.role, profile?.preview_role);
  if (profile?.is_active !== true || !canManageStudies(role)) redirect("/dashboard");

  const db = createAdminClient();
  const { data: study } = await db.from("bible_studies").select("id,title,is_published,ministry_slug").eq("id", studyId).maybeSingle();
  if (!study?.is_published) redirect("/admin/studies?error=study");

  const requestedIds = [...new Set(formData.getAll("participant_user_id").map(String).filter(Boolean))].filter((id) => id !== user.id);
  let invitedIds: string[] = [];
  if (requestedIds.length) {
    if (role !== "admin") redirect(`/studies/${studyId}/present`);
    const { data: people, error } = await db.from("profiles").select("id").eq("is_active", true).in("id", requestedIds);
    if (error) redirect(`/studies/${studyId}/present?error=roster`);
    invitedIds = (people || []).map((person) => person.id);
  }

  const now = new Date().toISOString();
  const { data: session, error } = await db.from("study_sessions").insert({
    bible_study_id: study.id,
    ministry_slug: ministrySlugs.has(study.ministry_slug || "") ? study.ministry_slug : null,
    meeting_type: "study",
    meeting_title: study.title,
    group_id: null,
    facilitator_user_id: user.id,
    scheduled_start: now,
    status: "live",
    live_started_at: now,
    created_by: user.id,
  }).select("id").single();
  if (error || !session) {
    console.error("Live study could not start", { studyId, code: error?.code, message: error?.message });
    redirect(`/studies/${studyId}/present?error=start`);
  }

  const participantIds = [...new Set([user.id, ...invitedIds])];
  const { error: rosterError } = await db.from("study_session_participants").insert(participantIds.map((user_id) => ({ study_session_id: session.id, user_id, assigned_by: user.id })));
  if (rosterError) {
    await db.from("study_sessions").delete().eq("id", session.id);
    console.error("Live study roster could not be saved", { sessionId: session.id, message: rosterError.message });
    redirect(`/studies/${studyId}/present?error=roster`);
  }

  if (invitedIds.length) {
    await db.from("notifications").insert(invitedIds.map((user_id) => ({
      user_id,
      type: "live_meeting",
      title: "You were invited to an L&F Live study",
      body: study.title,
      link: `/live/${session.id}`,
      push_status: "pending",
    })));
    try {
      await sendPushToUsers(invitedIds, { title: "L&F Live study invitation", body: study.title, url: `/live/${session.id}` });
    } catch (pushError) {
      console.error("Live study invitation push failed", { sessionId: session.id, error: pushError instanceof Error ? pushError.message : String(pushError) });
    }
  }

  revalidatePath("/admin/meetings");
  revalidatePath("/admin/live");
  revalidatePath("/admin/studies");
  revalidatePath("/events");
  revalidatePath("/dashboard");
  redirect(`/live/${session.id}`);
}
