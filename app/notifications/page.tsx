import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import NotificationsClient from "@/components/NotificationsClient";
import MemberPageHeader from "@/components/MemberPageHeader";

export default async function NotificationsPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login?next=%2Fnotifications");

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("full_name")
    .eq("id", user.id)
    .single();

  const { data: notifications, error: notificationsError } = await supabase
    .from("notifications")
    .select("id, type, title, body, link, read_at, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(100);

  if (profileError) throw profileError;
  if (notificationsError) throw notificationsError;

  const notificationRows = notifications ?? [];
  const firstName = profile?.full_name?.trim().split(" ")[0] || "friend";

  return (
    <main className="lfp-page">
      <MemberPageHeader eyebrow="Notifications" title={`Notifications for ${firstName}`} description="Priority care actions stay separate from routine ministry updates." />

      <div className="lfp-shell py-7 sm:py-10">
        <section className="overflow-hidden rounded-[2rem] border border-slate-200 bg-white/92 p-5 shadow-xl sm:p-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl font-black text-slate-950">Recent updates</h2>
            <Link
              href="/settings"
              className="inline-flex min-h-11 items-center text-sm font-bold text-indigo-700 hover:text-indigo-600"
            >
              Notification settings →
            </Link>
          </div>
          <NotificationsClient initialNotifications={notificationRows} />
        </section>
      </div>
    </main>
  );
}
