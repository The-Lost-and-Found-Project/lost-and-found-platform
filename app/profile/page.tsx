import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ProfileClient from "@/components/ProfileClient";
import MemberPageHeader from "@/components/MemberPageHeader";

export default async function ProfilePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login?next=%2Fprofile");

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select(
      "full_name, avatar_url, favorite_scripture, date_of_salvation, date_of_baptism, role, preview_role"
    )
    .eq("id", user.id)
    .single();

  if (profileError) throw profileError;

  const firstName = profile?.full_name?.trim().split(" ")[0] || "friend";

  return (
    <main className="lfp-page">
      <MemberPageHeader eyebrow="Profile" title={`Your story matters, ${firstName}.`} description="Manage the personal details and faith milestones that shape your experience across The Lost and Found Project." />

      <div className="lfp-shell py-10 sm:py-14">
        <section className="overflow-hidden rounded-[2rem] border border-slate-200 bg-white/92 shadow-xl">
          <ProfileClient
            email={user.email ?? ""}
            initialFullName={profile?.full_name ?? ""}
            initialAvatarUrl={profile?.avatar_url ?? ""}
            initialFavoriteScripture={profile?.favorite_scripture ?? ""}
            initialDateOfSalvation={profile?.date_of_salvation ?? ""}
            initialDateOfBaptism={profile?.date_of_baptism ?? ""}
            isRealAdmin={profile?.role === "admin"}
            initialPreviewRole={profile?.preview_role ?? ""}
          />
        </section>
      </div>
    </main>
  );
}
