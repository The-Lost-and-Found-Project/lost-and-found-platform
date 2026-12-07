import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import StudyPresentation from "@/components/StudyPresentation";
import { audienceSlides } from "@/lib/studies/audience-slides.mjs";

export const dynamic = "force-dynamic";

export default async function PresentationAudiencePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/studies/" + id + "/present/view");

  const { data: profile, error: profileError } = await supabase.from("profiles").select("is_active").eq("id", user.id).maybeSingle();
  if (profileError || profile?.is_active !== true) notFound();
  const db = createAdminClient();
  const { data: study } = await db
    .from("bible_studies")
    .select("id,title,subtitle,slides,is_published")
    .eq("id", id)
    .maybeSingle();
  if (!study || !study.is_published) notFound();

  const slides = audienceSlides(study.slides);
  return <StudyPresentation title={study.title} subtitle={study.subtitle} slides={slides} roomId={study.id} mode="audience" />;
}
