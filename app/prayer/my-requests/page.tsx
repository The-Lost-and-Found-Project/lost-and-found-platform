import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import MyPrayerRequestsClient from "@/components/MyPrayerRequestsClient";
import MemberPageHeader from "@/components/MemberPageHeader";

export default async function MyPrayerRequestsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/prayer/my-requests");

  const [{ data: requests }, { data: categories }] = await Promise.all([
    supabase
      .from("prayer_requests")
      .select("id, created_at, request_text, status, category_id, is_public, is_anonymous, moderation_status, answered, answered_update, archived, prayer_count")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    supabase.from("prayer_categories").select("id, name").order("sort_order"),
  ]);

  return (
    <main className="lfp-page">
      <MemberPageHeader eyebrow="Prayer" title="My Prayer Requests" description="Review what you have shared, make an update, or mark a prayer answered. Your requests are never assigned to another member." actions={<><Link href="/prayer/submit" className="lfp-button lfp-button-primary">Ask for prayer</Link><Link href="/prayer" className="lfp-button lfp-button-secondary">Prayer community</Link></>} />

      <div className="lfp-shell py-10 sm:py-14">
        <MyPrayerRequestsClient requests={requests ?? []} categories={categories ?? []} />
      </div>
    </main>
  );
}
