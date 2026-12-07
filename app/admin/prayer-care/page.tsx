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

  return <AdminPrayerCareClient requests={requests} />;
}
