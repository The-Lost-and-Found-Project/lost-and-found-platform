"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAppCapability } from "@/lib/role-access";

async function requireAdmin() {
  const { user } = await requireAppCapability("study_groups");
  return user;
}

const text = (formData: FormData, key: string) => String(formData.get(key) || "").trim();

export async function createStudyGroup(formData: FormData) {
  const user = await requireAdmin();
  const db = createAdminClient();
  const name = text(formData, "name");
  const ministrySlug = text(formData, "ministry_slug");
  const description = text(formData, "description") || null;

  if (!name || !ministrySlug) {
    throw new Error("Group name and ministry are required.");
  }

  const { error } = await db.from("study_groups").insert({
    name,
    ministry_slug: ministrySlug,
    description,
    created_by: user.id,
  });

  if (error) throw new Error(error.message);
  revalidatePath("/admin/studies/groups");
}

export async function saveGroupMembers(formData: FormData) {
  await requireAdmin();

  const db = createAdminClient();
  const groupId = text(formData, "group_id");
  if (!groupId) throw new Error("Missing group.");

  const facilitatorIds = new Set(
    formData.getAll("facilitator_user_id").map(String).filter(Boolean),
  );
  const memberIds = new Set(
    formData.getAll("member_user_id").map(String).filter(Boolean),
  );
  facilitatorIds.forEach((id) => memberIds.add(id));

  const { data: currentMembers, error: currentMembersError } = await db
    .from("study_group_members")
    .select("user_id")
    .eq("group_id", groupId)
    .eq("membership_status", "active");

  if (currentMembersError) {
    redirect(`/admin/studies/groups?issue=load&group=${encodeURIComponent(groupId)}`);
  }

  if (memberIds.size > 0) {
    const { error: upsertError } = await db.from("study_group_members").upsert(
      Array.from(memberIds).map((userId) => ({
        group_id: groupId,
        user_id: userId,
        group_role: facilitatorIds.has(userId) ? "facilitator" : "member",
        membership_status: "active",
      })),
      { onConflict: "group_id,user_id" },
    );

    if (upsertError) {
      redirect(`/admin/studies/groups?issue=save&group=${encodeURIComponent(groupId)}`);
    }
  }

  const deselectedActiveIds = (currentMembers ?? [])
    .map((member) => member.user_id)
    .filter((userId) => !memberIds.has(userId));

  if (deselectedActiveIds.length > 0) {
    const { error: deleteError } = await db
      .from("study_group_members")
      .delete()
      .eq("group_id", groupId)
      .eq("membership_status", "active")
      .in("user_id", deselectedActiveIds);

    if (deleteError) {
      revalidatePath("/admin/studies/groups");
      revalidatePath("/admin/studies");
      redirect(`/admin/studies/groups?issue=partial&group=${encodeURIComponent(groupId)}`);
    }
  }

  revalidatePath("/admin/studies/groups");
  revalidatePath("/admin/studies");
  redirect(`/admin/studies/groups?saved=${encodeURIComponent(groupId)}&count=${memberIds.size}`);
}

export async function archiveStudyGroup(formData: FormData) {
  await requireAdmin();
  const db = createAdminClient();
  const groupId = text(formData, "group_id");
  if (!groupId) throw new Error("Missing group.");

  const { error } = await db
    .from("study_groups")
    .update({ status: "archived", updated_at: new Date().toISOString() })
    .eq("id", groupId);

  if (error) throw new Error(error.message);
  revalidatePath("/admin/studies/groups");
}
