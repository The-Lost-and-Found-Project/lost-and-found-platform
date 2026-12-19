import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ARTWORK_LIBRARY_NAME } from "@/lib/social-outreach/artwork-library.mjs";
import FindDirectory from "@/components/FindDirectory";

import { outreachAllowed } from "@/lib/social-outreach/access.mjs";

export default async function DiscoverPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=%2Fdiscover");

  const showArtwork = outreachAllowed(process.env.LFP_OUTREACH_ARTWORK_ENABLED, user) &&
    (await supabase.from("profiles").select("is_active").eq("id",user.id).maybeSingle()).data?.is_active === true;

  return <main className="lfp-page min-h-screen">
    <section className="border-b border-slate-200/80 bg-white/45">
      <div className="lfp-shell py-10 sm:py-14">
        <p className="lfp-eyebrow">Find</p>
        <h1 className="mt-2 max-w-4xl text-4xl font-black tracking-[-.045em] text-slate-950 sm:text-6xl">Where would you like to begin?</h1>
        <p className="mt-3 max-w-2xl text-base leading-7 text-slate-600">Choose the kind of next step you need. Search if you already know what you’re looking for.</p>
        <FindDirectory />
        {showArtwork&&<Link href="/outreach/artwork" className="mt-5 inline-block rounded-lg border bg-white px-4 py-3 font-bold">{ARTWORK_LIBRARY_NAME}</Link>}
      </div>
    </section>
  </main>;
}
