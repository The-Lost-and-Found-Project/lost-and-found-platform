import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getEffectiveRole } from "@/lib/effective-role";
import OutreachDraftQueue from "@/components/OutreachDraftQueue";

import { outreachAllowed, outreachAvailable } from "@/lib/social-outreach/access.mjs";

export default async function SocialOutreachPage() {
  if (!outreachAvailable(process.env.LFP_OUTREACH_DRAFTS_ENABLED)) notFound();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=%2Fadmin%2Foutreach");
  if (!outreachAllowed(process.env.LFP_OUTREACH_DRAFTS_ENABLED, user)) notFound();
  const { data: profile, error } = await supabase.from("profiles")
    .select("role, preview_role, is_active").eq("id", user.id).maybeSingle();
  if (error || profile?.is_active !== true || getEffectiveRole(profile.role, profile.preview_role) !== "admin") {
    redirect("/dashboard");
  }
  return <OutreachDraftQueue showArtwork={outreachAllowed(process.env.LFP_OUTREACH_ARTWORK_ENABLED, user)} />;
}
