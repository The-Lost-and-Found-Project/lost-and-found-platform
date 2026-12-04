import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import PrayerWallTicker from "@/components/PrayerWallTicker";

export default async function Prayer() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (user) return <MemberPrayerPage />;
  return <PublicPrayerPage />;
}

function MemberPrayerPage() {
  return <main className="lfp-page">
    <section className="border-b border-slate-200/80 bg-white/45">
      <div className="lfp-shell py-10 sm:py-14">
        <p className="lfp-eyebrow">Prayer</p>
        <h1 className="mt-2 max-w-4xl text-4xl font-black tracking-[-.045em] text-slate-950 sm:text-6xl">Bring what’s on your heart.</h1>
        <p className="mt-4 max-w-2xl text-lg leading-8 text-slate-600">Share a need, pray with someone, or return to see what happened next. Prayer is an invitation to come before God and carry one another.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/prayer/submit" className="lfp-button lfp-button-primary">Ask for prayer</Link>
          <Link href="/prayer/my-requests" className="lfp-button lfp-button-secondary">My requests</Link>
        </div>
      </div>
    </section>
    <div className="lfp-shell grid gap-6 py-8 sm:py-10 lg:grid-cols-[minmax(0,1.25fr)_minmax(18rem,.75fr)]">
      <section>
        <p className="lfp-eyebrow">Prayer pulse</p>
        <h2 className="mt-2 text-3xl font-black text-slate-950">Needs being carried now</h2>
        <p className="mb-5 mt-2 max-w-2xl leading-7 text-slate-600">Open a request, pray intentionally, and let someone know they are being carried.</p>
        <PrayerWallTicker pageMode emptyMessage="No public prayer requests are waiting right now. You can still share a request or return to your prayer journey." />
      </section>
      <aside className="space-y-4">
        <div className="lfp-card p-6">
          <p className="text-xs font-black uppercase tracking-[.16em] text-blue-700">How prayer works here</p>
          <h2 className="mt-3 text-xl font-black text-slate-950">Prayer is an action, not a reaction.</h2>
          <p className="mt-3 text-sm leading-6 text-slate-600">When you mark that you prayed, it represents an intentional moment. You can return and pray again when a need stays on your heart.</p>
          <Link href="/prayer/my-requests" className="mt-4 inline-flex font-black text-blue-700">My prayer journey →</Link>
        </div>
        <div className="rounded-3xl bg-slate-950 p-6 text-white">
          <p className="text-xs font-black uppercase tracking-[.16em] text-sky-300">Prayer → Praise → Testimony</p>
          <p className="mt-3 text-sm leading-6 text-slate-300">When God answers, gives endurance, or works in an unexpected way, you can share what happened next.</p>
          <Link href="/testimonies/submit" className="mt-4 inline-flex font-black text-sky-300">Share your story →</Link>
        </div>
        <div className="rounded-3xl border border-amber-200 bg-amber-50 p-5">
          <h2 className="text-sm font-black text-amber-950">Need immediate help?</h2>
          <p className="mt-2 text-sm leading-6 text-amber-900">The L&amp;F prayer community is not an emergency response service. If someone is in immediate danger, contact local emergency services.</p>
          <Link href="/directory" className="mt-3 inline-flex text-sm font-black text-blue-800">Find resources →</Link>
        </div>
      </aside>
    </div>
  </main>;
}

function PublicPrayerPage() {
  return <main className="overflow-hidden">
    <section className="relative bg-gradient-to-br from-emerald-50 via-white to-sky-50"><div aria-hidden className="lfp-grid absolute inset-0 opacity-50"/><div className="lfp-shell relative py-20 sm:py-28"><p className="lfp-eyebrow">Prayer</p><h1 className="mt-4 max-w-5xl text-5xl font-black leading-[.98] tracking-[-.05em] text-slate-950 sm:text-7xl">You don&apos;t have to carry it alone.</h1><p className="mt-6 max-w-3xl text-xl leading-8 text-slate-600">Bring what is heavy. Pray for someone else. Return when God moves. Prayer is not content to consume; it is an invitation to come before God and carry one another.</p><div className="mt-8 flex flex-wrap gap-3"><Link href="/login?next=%2Fprayer%2Fsubmit" className="lfp-button lfp-button-primary">Ask for Prayer →</Link><Link href="/login" className="lfp-button lfp-button-secondary">Open L&amp;F App</Link></div></div></section>
    <section className="lfp-shell py-16 sm:py-24"><div className="grid gap-8 lg:grid-cols-[.75fr_1.25fr]"><aside className="space-y-5"><div className="lfp-card p-7"><p className="text-xs font-black uppercase tracking-[.16em] text-emerald-700">How prayer works here</p><h2 className="mt-3 text-2xl font-black">Prayer is an action, not a reaction.</h2><p className="mt-3 leading-7 text-slate-600">When a signed-in member marks that they prayed, it should represent an intentional moment of prayer. You can return and pray again because real life rarely resolves in one moment.</p></div><div className="rounded-[2rem] bg-slate-950 p-7 text-white"><p className="text-xs font-black uppercase tracking-[.16em] text-sky-300">Prayer → Praise → Testimony</p><h2 className="mt-3 text-2xl font-black">Don&apos;t lose the rest of the story.</h2><p className="mt-3 leading-7 text-slate-300">When God answers, changes circumstances, gives endurance, or works in an unexpected way, L&amp;F can help preserve what happened next.</p><Link href="/stories" className="mt-5 inline-flex font-black text-sky-300">Read stories →</Link></div><div className="lfp-card p-7"><p className="text-xs font-black uppercase tracking-[.16em] text-rose-700">Immediate danger?</p><p className="mt-3 leading-7 text-slate-600">The L&amp;F prayer community is not an emergency response service. If someone is in immediate danger, contact local emergency services or an appropriate crisis resource.</p><Link href="/directory" className="mt-4 inline-flex font-black text-blue-700">Find resources →</Link></div></aside><section><p className="lfp-eyebrow">Prayer pulse</p><h2 className="mt-3 text-3xl font-black">Needs being carried now</h2><p className="mt-3 mb-6 leading-7 text-slate-600">Public prayer activity can be viewed here. Sign in to participate, submit a request, or manage your own prayer activity.</p><PrayerWallTicker pageMode emptyMessage="No public prayer requests are waiting right now."/></section></div></section>
  </main>;
}
