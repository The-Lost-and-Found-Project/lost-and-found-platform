import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { JAMES_STUDY_TITLE } from "@/lib/studies/james-wisdom-study";

export const dynamic = "force-dynamic";

export default async function LegacyJamesStudyProjectorRoute() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/studies/james-wisdom-study/projector");

  const db = createAdminClient();
  const { data: study } = await db
    .from("bible_studies")
    .select("id")
    .eq("title", JAMES_STUDY_TITLE)
    .eq("ministry_slug", "mens-study")
    .eq("is_published", true)
    .limit(1)
    .maybeSingle();
  if (!study) redirect("/studies");
  redirect(`/studies/${study.id}`);
}
