import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import PrayerWallTicker from "@/components/PrayerWallTicker";
import PraiseTicker from "@/components/PraiseTicker";
import TestimonyTicker from "@/components/TestimonyTicker";

export default async function CommunityPage(){
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)redirect("/login?next=%2Fcommunity");
 return <main className="lfp-page">
  <section className="border-b border-slate-200/80 bg-white/45"><div className="lfp-shell py-10 sm:py-14"><p className="lfp-eyebrow">Community</p><h1 className="mt-2 max-w-4xl text-4xl font-black tracking-[-.045em] text-slate-950 sm:text-6xl">Carry one another with prayer, praise, and testimony.</h1><p className="mt-4 max-w-3xl text-lg leading-8 text-slate-600">A place to notice what people are carrying, celebrate God&apos;s faithfulness, and remember what He has done.</p></div></section>
  <div className="lfp-shell space-y-8 py-8 sm:py-10">
   <section aria-labelledby="community-life-title"><div className="mb-5"><p className="lfp-eyebrow">Prayer Pulse</p><h2 id="community-life-title" className="mt-2 text-2xl font-black text-slate-950">Care for one another in practical ways.</h2><p className="mt-2 max-w-3xl leading-7 text-slate-600">Prayer can become praise, and praise can become testimony. These are invitations to participate, not popularity metrics.</p></div><div className="grid gap-4 lg:grid-cols-3"><PulsePanel label="Prayer" copy="Open a request and pray intentionally."><PrayerWallTicker pageMode emptyMessage="No public prayer requests are waiting right now."/></PulsePanel><PulsePanel label="Praise" copy="Celebrate God’s faithfulness with someone."><PraiseTicker/></PulsePanel><PulsePanel label="Testimony" copy="Remember what God has done and encourage the person who shared it."><TestimonyTicker/></PulsePanel></div></section>
   <section className="grid gap-4 md:grid-cols-2"><Link href="/events" className="group flex items-center justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-5 transition hover:border-blue-200 hover:shadow-md"><span><span className="block text-xs font-black uppercase tracking-[.15em] text-blue-700">Gatherings</span><span className="mt-1 block text-lg font-black text-slate-950">Spend time together</span><span className="mt-1 block text-sm text-slate-600">See your invitations and upcoming ministry gatherings.</span></span><span aria-hidden="true" className="text-blue-700 transition group-hover:translate-x-1">→</span></Link><Link href="/ministries" className="group flex items-center justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-5 transition hover:border-blue-200 hover:shadow-md"><span><span className="block text-xs font-black uppercase tracking-[.15em] text-blue-700">Ministry spaces</span><span className="mt-1 block text-lg font-black text-slate-950">Find a place to belong</span><span className="mt-1 block text-sm text-slate-600">Explore spaces centered on Scripture and real relationships.</span></span><span aria-hidden="true" className="text-blue-700 transition group-hover:translate-x-1">→</span></Link></section>
   <aside className="rounded-3xl bg-slate-950 p-5 text-white sm:flex sm:items-center sm:justify-between sm:gap-6"><div><p className="text-xs font-black uppercase tracking-[.15em] text-sky-300">Presence over performance</p><h2 className="mt-2 text-xl font-black">Prayer → Praise → Testimony</h2></div><p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300 sm:mt-0">Prayer can be marked repeatedly. Praise can be loved once per member. Testimony can be encouraged once per member. These are signs of participation, not popularity measures. You cannot react to your own prayer, praise, or testimony. Future groups and connections should lead toward meaningful relationships, not another feed.</p></aside>
  </div>
 </main>;
}

function PulsePanel({label,copy,children}:{label:string;copy:string;children:React.ReactNode}){return <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm"><div className="px-2 pb-3"><h3 className="text-lg font-black text-slate-950">{label}</h3><p className="mt-1 text-sm leading-6 text-slate-500">{copy}</p></div><div className="max-h-72 overflow-hidden">{children}</div></section>}
