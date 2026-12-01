import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import AdminCommandCenter from "@/components/AdminCommandCenter";
import { getEffectiveRole } from "@/lib/effective-role";
import { getStudyFormatLabel } from "@/lib/studies/study-format";

export default async function AdminPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=%2Fadmin");
  const { data: profile } = await supabase.from("profiles").select("full_name, role, preview_role, is_active").eq("id", user.id).single();
  const effectiveRole = getEffectiveRole(profile?.role, profile?.preview_role);
  if (profile?.is_active !== true || effectiveRole !== "admin") redirect("/dashboard");
  const deliveryClient = createAdminClient();
  const now = new Date().toISOString();
  const [deliveryResult, requestsResult, testimoniesResult, praiseReportsResult, contentScheduleResult, sessionScheduleResult] = await Promise.all([
    deliveryClient.rpc("get_notification_delivery_health"),
    supabase.from("prayer_requests").select("id, user_id, is_public, moderation_status, status, answered, flagged, prayer_count").order("created_at", { ascending: false }),
    supabase.from("testimonies").select("id, moderation_status"),
    supabase.from("praise_reports").select("id, moderation_status"),
    deliveryClient.from("ministry_content").select("id,title,content_type,starts_at,ends_at,is_published").not("starts_at", "is", null).gte("starts_at", now).eq("is_published", true).order("starts_at", { ascending: true }).limit(4),
    deliveryClient.from("study_sessions").select("id,bible_study_id,meeting_title,scheduled_start,scheduled_end,status").in("status", ["scheduled", "live"]).gte("scheduled_start", now).order("scheduled_start", { ascending: true }).limit(4),
  ]);
  const deliveryHealth = deliveryResult.data;
  const requestRows = requestsResult.data ?? [];
  const failedPushCount = deliveryHealth?.[0]?.failed_count ?? 0;
  const overduePushCount = deliveryHealth?.[0]?.pending_overdue_count ?? 0;
  const uncertainPushCount = deliveryHealth?.[0]?.uncertain_count ?? 0;
  const deliveryIssues = failedPushCount + overduePushCount + uncertainPushCount;
  const openRequests = requestRows.filter((request) => request.user_id === null && request.is_public && request.moderation_status === "pending").length;
  const pendingCommunityReviews = [
    ...(testimoniesResult.data ?? []),
    ...(praiseReportsResult.data ?? []),
  ].filter((item) => item.moderation_status === "pending").length;
  const answeredRequests = requestRows.filter((request) => request.answered || request.status === "Resolved").length;
  const scheduledSessions = sessionScheduleResult.data ?? [];
  const studyIds = [...new Set(scheduledSessions.flatMap((session) => session.bible_study_id ? [session.bible_study_id] : []))];
  const { data: studies } = studyIds.length
    ? await deliveryClient.from("bible_studies").select("id,title,study_format").in("id", studyIds)
    : { data: [] };
  const studyDetails = new Map((studies ?? []).map((study) => [study.id, { title: study.title, format: getStudyFormatLabel(study.study_format) }]));
  const upcomingSchedule = [
    ...(contentScheduleResult.data ?? []).map((item) => ({ id: `content-${item.id}`, title: item.title, startsAt: item.starts_at, href: "/admin/calendar", kind: item.content_type.replaceAll("_", " ") })),
    ...scheduledSessions.map((session) => {
      const study = session.bible_study_id ? studyDetails.get(session.bible_study_id) : null;
      return {
        id: `session-${session.id}`,
        title: study?.title ?? session.meeting_title ?? "L&F Live meeting",
        startsAt: session.scheduled_start,
        href: study ? `/admin/studies#session-${session.id}` : "/admin/meetings",
        kind: session.status === "live" ? "Live now" : study ? "Study session" : "General meeting",
        context: study?.format ?? "Open L&F Live",
      };
    }),
  ].sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime()).slice(0, 5);

  return (
    <main className="lfp-page">
      <AdminCommandCenter
        upcomingSchedule={upcomingSchedule}
        stats={{
          openPrayerRequests: openRequests,
          moderationAttention: pendingCommunityReviews,
          answeredPrayers: answeredRequests,
          notificationIssues: deliveryIssues,
        }}
      />
    </main>
  );
}
