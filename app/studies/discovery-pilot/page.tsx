import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { canManageStudies, getEffectiveRole } from "@/lib/effective-role";
import { JAMES_STUDY_TITLE } from "@/lib/studies/james-wisdom-study";

export const dynamic = "force-dynamic";

export default async function LegacyJamesStudyRoute() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/studies/james-wisdom-study");
  const { data: profile } = await supabase
    .from("profiles")
    .select("role,preview_role,is_active")
    .eq("id", user.id)
    .single();
  if (profile?.is_active !== true) notFound();
  if (!canManageStudies(getEffectiveRole(profile.role, profile.preview_role))) notFound();

  const db = createAdminClient();
  const { data: study } = await db
    .from("bible_studies")
    .select("id")
    .eq("title", JAMES_STUDY_TITLE)
    .eq("ministry_slug", "mens-study")
    .eq("is_published", true)
    .limit(1)
    .maybeSingle();
  if (!study) redirect("/admin/studies#james-study");
  redirect(`/studies/${study.id}/present`);
}
