import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { canManageStudies, getEffectiveRole } from "@/lib/effective-role";

export const dynamic = "force-dynamic";

export default async function PresentationStudioPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=%2Fadmin%2Fstudies%2Fstudio");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role,preview_role,is_active")
    .eq("id", user.id)
    .maybeSingle();
  const role = getEffectiveRole(profile?.role, profile?.preview_role);
  if (profile?.is_active !== true || !canManageStudies(role)) redirect("/dashboard");

  const db = createAdminClient();
  const { data: studies } = await db
    .from("bible_studies")
    .select("id,title,subtitle,study_format,slides,is_published,updated_at")
    .eq("is_published", true)
    .order("updated_at", { ascending: false });

  return (
    <main className="lfp-page pb-24">
      <div className="lfp-shell py-8 sm:py-10">
        <Link
          href="/admin/studies"
          className="inline-flex items-center gap-2 text-sm font-black text-[#536449] hover:text-[#3f4d37]"
        >
          <span aria-hidden="true">←</span> Study Publishing
        </Link>

        <section className="mt-6 overflow-hidden rounded-[2rem] bg-[#111827] p-6 text-white shadow-xl sm:p-9">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div className="max-w-3xl">
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-amber-300">
                L&amp;F Presentation Studio
              </p>
              <h1 className="mt-3 text-4xl font-black tracking-tight sm:text-6xl">
                Build the room before you lead it.
              </h1>
              <p className="mt-4 max-w-2xl text-base leading-7 text-slate-300 sm:text-lg">
                Prepare Bible studies and ministry gatherings on a desktop or laptop,
                then use the live presenter on any screen. Phones stay focused on
                navigation, notes, and live control.
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 text-sm text-slate-300 sm:max-w-xs">
              <p className="font-black text-white">Recommended workflow</p>
              <p className="mt-2 leading-6">Prepare → preview → open presenter → share only the slide output.</p>
            </div>
          </div>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              href="/admin/studies#builder"
              className="rounded-xl bg-amber-300 px-4 py-2.5 text-sm font-black text-slate-950 hover:bg-amber-200"
            >
              Create a study
            </Link>
            <Link
              href="/admin/studies"
              className="rounded-xl border border-white/20 bg-white/5 px-4 py-2.5 text-sm font-black text-white hover:bg-white/10"
            >
              Schedule a gathering
            </Link>
          </div>
        </section>

        <section className="mt-10">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#dedacf] pb-4">
            <div>
              <p className="lfp-eyebrow">Published presentations</p>
              <h2 className="mt-1 text-3xl font-black text-[#20241f]">Ready to present</h2>
            </div>
            <p className="text-sm font-semibold text-[#77786f]">
              {studies?.length ?? 0} published {(studies?.length ?? 0) === 1 ? "study" : "studies"}
            </p>
          </div>

          <div className="mt-5 grid gap-4 lg:grid-cols-2">
            {!studies?.length && (
              <div className="rounded-2xl border border-dashed border-[#c9c6bc] bg-white p-6 text-sm font-semibold text-[#77786f]">
                Publish a study from Study Publishing and it will appear here.
              </div>
            )}
            {studies?.map((study) => {
              const slideCount = Array.isArray(study.slides) ? study.slides.length : 0;
              return (
                <article
                  key={study.id}
                  className="rounded-[1.7rem] border border-[#dedacf] bg-white p-6 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[#6b765d]">
                        {study.study_format?.replaceAll("_", " ") || "Bible study"}
                      </p>
                      <h3 className="mt-2 text-2xl font-black tracking-tight text-[#20241f]">
                        {study.title}
                      </h3>
                      {study.subtitle && (
                        <p className="mt-1 text-sm font-semibold text-[#62645c]">{study.subtitle}</p>
                      )}
                    </div>
                    <span className="rounded-full bg-[#e9ece5] px-3 py-1 text-xs font-black text-[#536449]">
                      {slideCount} {slideCount === 1 ? "slide" : "slides"}
                    </span>
                  </div>
                  <div className="mt-6 flex flex-wrap gap-2">
                    <Link
                      href={`/studies/${study.id}/present`}
                      target="_blank"
                      className="rounded-xl bg-[#20241f] px-4 py-2.5 text-sm font-black text-white hover:bg-black"
                    >
                      Open presenter
                    </Link>
                    <Link
                      href={`/studies/${study.id}`}
                      className="rounded-xl border border-[#d9d5cb] bg-white px-4 py-2.5 text-sm font-black text-[#41463e] hover:bg-[#f7f5ef]"
                    >
                      View study
                    </Link>
                    <Link
                      href={"/studies/" + study.id + "/present/view"}
                      target="_blank"
                      className="rounded-xl border border-[#d9d5cb] bg-white px-4 py-2.5 text-sm font-black text-[#41463e] hover:bg-[#f7f5ef]"
                    >
                      Audience view
                    </Link>
                    <Link
                      href={"/studies/" + study.id + "/present/remote"}
                      target="_blank"
                      className="rounded-xl border border-[#d9d5cb] bg-white px-4 py-2.5 text-sm font-black text-[#41463e] hover:bg-[#f7f5ef]"
                    >
                      Phone remote
                    </Link>
                    <Link
                      href={`/admin/studies#study-${study.id}`}
                      className="rounded-xl border border-[#d9d5cb] bg-white px-4 py-2.5 text-sm font-black text-[#41463e] hover:bg-[#f7f5ef]"
                    >
                      Edit study
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </main>
  );
}
