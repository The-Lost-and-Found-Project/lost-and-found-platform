import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ministryPortals } from "@/lib/ministry-hub";
import { getStudyFormatLabel } from "@/lib/studies/study-format";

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
      <section className="bg-slate-950 text-white">
        <div className="lfp-shell py-14 sm:py-20">
          <p className="text-xs font-black uppercase tracking-[.2em] text-amber-300">The Lost and Found Project</p>
          <h1 className="mt-3 text-4xl font-black sm:text-6xl">Bible Studies</h1>
          <p className="mt-4 max-w-3xl text-lg leading-8 text-slate-300">Teach, discuss, journal and dig deeper into Scripture without leaving the L&amp;F ministry experience.</p>
          <a href="/auth/emmaus?next=/study" className="mt-7 inline-flex rounded-xl bg-amber-300 px-5 py-3 font-black text-slate-950">Open Emmaus</a>
        </div>
      </section>
      <div className="lfp-shell py-10">
        <div className="grid gap-5 md:grid-cols-2">
          {studies?.length ? studies.map((study) => {
            const ministry = ministryPortals.find((item) => item.slug === study.ministry_slug);
            const format = getStudyFormatLabel(study.study_format);
            return (
              <Link key={study.id} href={`/studies/${study.id}`} className="lfp-card p-6">
                <p className="text-xs font-black uppercase tracking-widest text-indigo-700">{ministry?.title || "L&F Bible Study"}</p>
                <h2 className="mt-2 text-2xl font-black">{study.title}</h2>
                {study.subtitle && <p className="mt-1 font-bold text-slate-500">{study.subtitle}</p>}
                <span className={`mt-3 inline-flex rounded-full px-3 py-1 text-xs font-black ${format ? "bg-indigo-50 text-indigo-800" : "bg-amber-50 text-amber-900"}`}>
                  {format ?? "Format not set"}
                </span>
                {study.description && <p className="mt-3 leading-7 text-slate-600">{study.description}</p>}
                <p className="mt-5 font-black text-indigo-700">Open study →</p>
              </Link>
            );
          }) : (
            <div className="lfp-card p-8 md:col-span-2">
              <h2 className="text-2xl font-black">The study room is ready.</h2>
              <p className="mt-3 text-slate-600">Published L&amp;F Bible studies will appear here with presentation, discussion, journaling, live-meeting and devotional tools.</p>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
