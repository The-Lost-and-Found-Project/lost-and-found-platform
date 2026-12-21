import { isAgePilotIntakeOpen, mayUseAgePilotIntake } from "@/lib/account/lfp-age-pilot-scope.mjs";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { LfpAgeConfirmationForm } from "@/components/LfpAgeConfirmationForm";

export const dynamic = "force-dynamic";

export default async function AgeConfirmationPage({ searchParams }: {
  searchParams: Promise<{ from?: string | string[] }>;
}) {
  if (!isAgePilotIntakeOpen()) notFound();
  const returnToArtwork = (await searchParams).from === "artwork";
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user || !user.email_confirmed_at) {
    const destination = returnToArtwork ? "/account/lfp-age-confirmation?from=artwork" : "/account/lfp-age-confirmation";
    redirect(`/login?next=${encodeURIComponent(destination)}`);
  }
  if (!mayUseAgePilotIntake(user)) notFound();
  const { data: profile, error: profileError } = await supabase.from("profiles")
    .select("is_active").eq("id", user.id).maybeSingle();
  if (profileError || profile?.is_active !== true) notFound();

  return (
    <section className="mx-auto max-w-xl px-5 py-10" aria-labelledby="lfp-age-heading">
      <h1 id="lfp-age-heading" className="text-3xl font-bold">Confirm your age for L&amp;F</h1>
      <p className="mt-3 text-slate-700">This Faith to Share pilot is for people 18 and older. We don’t ask for your date of birth or ID.</p>
      <LfpAgeConfirmationForm returnToArtwork={returnToArtwork} />
      <p className="mt-6">
        <Link className="underline underline-offset-4" href="/account">Return to your account</Link>
      </p>
    </section>
  );
}
