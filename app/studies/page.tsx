import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ministryPortals } from "@/lib/ministry-hub";
import { getStudyFormatLabel } from "@/lib/studies/study-format";
import MemberPageHeader from "@/components/MemberPageHeader";
import { bimahHomeHref } from "@/lib/bimah-links";

export default async function StudiesPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/studies");

  const { data: studies } = await supabase
    .from("bible_studies")
    .select("id,title,subtitle,description,study_format,ministry_slug,scripture_refs,created_at")
    .eq("is_published", true)
    .order("created_at", { ascending: false });

  return (
    <main className="lfp-page pb-24">
      <MemberPageHeader
        eyebrow="Study & Grow"
        title="Bible studies for the road ahead."
        description="Explore L&F studies, open Bimah for deeper Scripture discovery, and return to your group’s gathering when it’s time to walk together."
        actions={
          <>
            <Link href={bimahHomeHref()} className="lfp-button lfp-button-primary">Open Bimah →</Link>
            <Link href="/library" className="lfp-button lfp-button-secondary">Browse the Library</Link>
            <Link href="/dashboard" className="inline-flex min-h-11 items-center px-1 text-sm font-black text-blue-800 hover:text-blue-950">← My Home</Link>
          </>
        }
      />
      <section className="lfp-shell py-8 sm:py-10" aria-labelledby="published-studies-title">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-300 pb-3">
          <div>
            <p className="lfp-eyebrow">L&amp;F studies</p>
            <h2 id="published-studies-title" className="mt-1 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">Choose a study</h2>
          </div>
          {studies?.length ? <span className="mb-1 text-sm font-bold text-slate-500">{studies.length} available</span> : null}
        </div>

        {studies?.length ? (
          <div className="mt-5 grid gap-4">
            {studies.map((study) => {
              const ministry = ministryPortals.find((item) => item.slug === study.ministry_slug);
              const format = getStudyFormatLabel(study.study_format);
              return (
                <Link key={study.id} href={`/studies/${study.id}`} className="group grid gap-4 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md sm:p-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:gap-8">
                  <span>
                    <span className="block text-xs font-black uppercase tracking-[.15em] text-blue-800">{ministry?.title || "L&F Bible Study"}</span>
                    <span className="mt-1 block text-xl font-black text-slate-950 group-hover:text-blue-900 sm:text-2xl">{study.title}</span>
                    {study.subtitle && <span className="mt-1 block font-bold text-slate-500">{study.subtitle}</span>}
                    {study.description && <span className="mt-2 block max-w-4xl leading-7 text-slate-600">{study.description}</span>}
                  </span>
                  <span className="flex flex-wrap items-center gap-3 md:justify-end">
                    <span className="inline-flex rounded-full bg-blue-50 px-3 py-1 text-xs font-black text-blue-800">
                      {format ?? "Guided study"}
                    </span>
                    <span className="font-black text-blue-800 transition group-hover:translate-x-1">Open study →</span>
                  </span>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="border-b border-slate-200 py-8">
            <h3 className="text-xl font-black text-slate-950">The study room is ready.</h3>
            <p className="mt-2 max-w-2xl leading-7 text-slate-600">Published L&amp;F Bible studies will appear here with presentation, discussion, journaling, live-meeting, and devotional tools.</p>
            <Link href="/library" className="mt-4 inline-flex font-black text-blue-800">Explore the Library →</Link>
          </div>
        )}
      </section>
    </main>
  );
}
