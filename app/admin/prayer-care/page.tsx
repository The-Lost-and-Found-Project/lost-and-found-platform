import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getEffectiveRole } from "@/lib/effective-role";
import AdminPrayerCareClient from "@/components/AdminPrayerCareClient";

export default async function AdminPrayerCarePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=%2Fadmin%2Fprayer-care");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, preview_role, is_active")
    .eq("id", user.id)
    .maybeSingle();
  if (profile?.is_active !== true || getEffectiveRole(profile.role, profile.preview_role) !== "admin") {
    redirect("/dashboard");
  }

  const admin = createAdminClient();
  const columns = "id,user_id,name,request_text,created_at,status,answered,is_public,is_anonymous,moderation_status,flagged";
  const [memberRequests, visitorRequests] = await Promise.all([
    admin.from("prayer_requests").select(columns).not("user_id", "is", null).order("created_at", { ascending: false }).limit(250),
    admin.from("prayer_requests").select(columns).is("user_id", null).eq("is_public", true).order("created_at", { ascending: false }).limit(250),
  ]);

  if (memberRequests.error || visitorRequests.error) {
    console.error("Internal prayer care queue load failed", memberRequests.error ?? visitorRequests.error);
    return (
      <div className="mx-auto max-w-4xl rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm font-semibold text-rose-900" role="alert">
        The prayer care queue could not be loaded. Please try again later.
      </div>
    );
  }

  const requests = [...(memberRequests.data ?? []), ...(visitorRequests.data ?? [])]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  const requestIds = requests.map((request) => request.id);
  const auditResult = requestIds.length
    ? await admin.from("prayer_request_admin_audit")
        .select("id,prayer_request_id,actor_user_id,action,changed_fields,previous_state,next_state,created_at")
        .in("prayer_request_id", requestIds)
        .order("created_at", { ascending: false })
        .limit(1000)
    : { data: [], error: null };
  const auditReady = !auditResult.error;
  if (auditResult.error) console.error("Prayer audit history is not available yet", auditResult.error.message);

  const auditRows = auditResult.data ?? [];
  const actorIds = [...new Set(auditRows.flatMap((row) => row.actor_user_id ? [row.actor_user_id] : []))];
  const actorsResult = actorIds.length
    ? await admin.from("profiles").select("id,full_name").in("id", actorIds)
    : { data: [] };
  const actorNames = new Map((actorsResult.data ?? []).map((actor) => [actor.id, actor.full_name || "Administrator"]));
  const activityByRequest = new Map<string, Array<{
    id: string;
    action: string;
    changed_fields: string[];
    previous_state: Record<string, unknown>;
    next_state: Record<string, unknown>;
    created_at: string;
    actor_name: string;
  }>>();
  for (const row of auditRows) {
    const events = activityByRequest.get(row.prayer_request_id) ?? [];
    events.push({
      id: row.id,
      action: row.action,
      changed_fields: row.changed_fields ?? [],
      previous_state: row.previous_state ?? {},
      next_state: row.next_state ?? {},
      created_at: row.created_at,
      actor_name: row.actor_user_id ? actorNames.get(row.actor_user_id) ?? "Administrator" : "Former administrator",
    });
    activityByRequest.set(row.prayer_request_id, events);
  }

  const requestsWithActivity = requests.map((request) => ({
    ...request,
    activity: activityByRequest.get(request.id) ?? [],
  }));

  return <AdminPrayerCareClient requests={requestsWithActivity} auditReady={auditReady} />;
}
