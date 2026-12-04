import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import FindDirectory from "@/components/FindDirectory";

export default async function DiscoverPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=%2Fdiscover");

  return <main className="lfp-page min-h-screen">
    <section className="border-b border-slate-200/80 bg-white/45">
      <div className="lfp-shell py-10 sm:py-14">
        <p className="lfp-eyebrow">Find</p>
        <h1 className="mt-2 max-w-4xl text-4xl font-black tracking-[-.045em] text-slate-950 sm:text-6xl">Where would you like to begin?</h1>
        <p className="mt-3 max-w-2xl text-base leading-7 text-slate-600">Choose the kind of next step you need. Search if you already know what you’re looking for.</p>
        <FindDirectory />
      </div>
    </section>
  </main>;
}
