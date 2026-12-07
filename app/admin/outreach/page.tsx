import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getEffectiveRole } from "@/lib/effective-role";
import SocialOutreachComposer from "@/components/SocialOutreachComposer";
import OutreachDraftQueue from "@/components/OutreachDraftQueue";

export default async function SocialOutreachPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=%2Fadmin%2Foutreach");
  const { data: profile, error } = await supabase.from("profiles")
    .select("role, preview_role, is_active").eq("id", user.id).maybeSingle();
  if (error || profile?.is_active !== true || getEffectiveRole(profile.role, profile.preview_role) !== "admin") {
    redirect("/dashboard");
  }
  return <><SocialOutreachComposer />{process.env.LFP_OUTREACH_DRAFTS_ENABLED === "true" && <OutreachDraftQueue />}</>;
}
