import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import SettingsClient from "@/components/SettingsClient";
import MemberPageHeader from "@/components/MemberPageHeader";

const DEFAULT_SETTINGS = {
  email_notifications: true,
  prayer_reaction_notifications: true,
  praise_reaction_notifications: true,
  testimony_reaction_notifications: true,
  default_anonymous: false,
  giving_impact_emails: true,
  campaign_emails: true,
  annual_giving_report_email: true,
};

export default async function SettingsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=%2Fsettings");

  const { data: existing, error: existingError } = await supabase
    .from("user_settings")
    .select("email_notifications, prayer_reaction_notifications, praise_reaction_notifications, testimony_reaction_notifications, default_anonymous, giving_impact_emails, campaign_emails, annual_giving_report_email")
    .eq("user_id", user.id)
    .single();

  if (existingError && existingError.code !== "PGRST116") throw existingError;

  let settings = existing;
  if (!settings) {
    const { data: created, error: createError } = await supabase
      .from("user_settings")
      .insert({ user_id: user.id })
      .select("email_notifications, prayer_reaction_notifications, praise_reaction_notifications, testimony_reaction_notifications, default_anonymous, giving_impact_emails, campaign_emails, annual_giving_report_email")
      .single();
    if (createError) throw createError;
    settings = created;
  }

  return (
      <main className="lfp-page">
      <MemberPageHeader eyebrow="Preferences" title="Choose how the platform supports you." description="Manage notification preferences and default privacy choices for your account." />

      <div className="lfp-shell py-8 sm:py-10">
        <section className="overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-xl">
          <SettingsClient initialSettings={settings ?? DEFAULT_SETTINGS} />
        </section>
      </div>
    </main>
  );
}
