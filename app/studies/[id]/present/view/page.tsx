import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import StudyPresentation from "@/components/StudyPresentation";

export const dynamic = "force-dynamic";

export default async function PresentationAudiencePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/studies/" + id + "/present/view");

  const db = createAdminClient();
  const { data: study } = await db
    .from("bible_studies")
    .select("id,title,subtitle,slides,is_published")
    .eq("id", id)
    .maybeSingle();
  if (!study || !study.is_published) notFound();

  const slides = Array.isArray(study.slides) ? study.slides : [];
  return <StudyPresentation title={study.title} subtitle={study.subtitle} slides={slides} roomId={study.id} mode="audience" />;
}
