import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { canManageStudies, getEffectiveRole } from "@/lib/effective-role";
import PresentationRemote from "@/components/PresentationRemote";

export const dynamic = "force-dynamic";

export default async function PresentationRemotePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/studies/" + id + "/present/remote");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role,preview_role,is_active")
    .eq("id", user.id)
    .maybeSingle();
  const role = getEffectiveRole(profile?.role, profile?.preview_role);
  if (profile?.is_active !== true || !canManageStudies(role)) redirect("/studies/" + id);

  const db = createAdminClient();
  const { data: study } = await db
    .from("bible_studies")
    .select("id,title,slides,is_published")
    .eq("id", id)
    .maybeSingle();
  if (!study || !study.is_published) notFound();

  const slides = Array.isArray(study.slides) ? study.slides : [];
  return <PresentationRemote title={study.title} roomId={study.id} slideCount={slides.length} />;
}
