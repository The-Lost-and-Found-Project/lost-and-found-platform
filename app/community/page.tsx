import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import PrayerWallTicker from "@/components/PrayerWallTicker";
import PraiseTicker from "@/components/PraiseTicker";
import TestimonyTicker from "@/components/TestimonyTicker";
import MemberPageHeader from "@/components/MemberPageHeader";

export default async function CommunityPage(){
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)redirect("/login?next=%2Fcommunity");
 return <main className="lfp-page lfp-community-redesign">
  <MemberPageHeader eyebrow="Community" title="Carry one another with prayer, praise, and testimony." description="A place to notice what people are carrying, celebrate God&apos;s faithfulness, and remember what He has done." />
  <div className="lfp-shell space-y-8 py-8 sm:py-10">
   <section className="lfp-community-section" aria-labelledby="community-life-title"><div className="lfp-community-heading"><p className="lfp-eyebrow">Prayer Pulse</p><h2 id="community-life-title" className="mt-2 text-2xl font-black text-slate-950">Care for one another in practical ways.</h2><p className="mt-2 max-w-3xl leading-7 text-slate-600">Prayer can become praise, and praise can become testimony. These are invitations to participate, not popularity metrics.</p></div><div className="lfp-community-pulses"><PulsePanel label="Prayer" copy="Open a request and pray intentionally."><PrayerWallTicker pageMode emptyMessage="No public prayer requests are waiting right now."/></PulsePanel><PulsePanel label="Praise" copy="Celebrate God’s faithfulness with someone."><PraiseTicker/></PulsePanel><PulsePanel label="Testimony" copy="Remember what God has done and encourage the person who shared it."><TestimonyTicker/></PulsePanel></div></section>
   <section className="lfp-community-connections">{[["Gatherings","Spend time together","See your invitations and upcoming ministry gatherings.","/events"],["Ministry spaces","Find a place to belong","Explore spaces centered on Scripture and real relationships.","/ministries"]].map(([label,title,copy,href])=><Link key={href} href={href} className="lfp-community-connection group flex items-center justify-between gap-4"><span><span className="block text-xs font-black uppercase tracking-[.15em] text-blue-700">{label}</span><span className="mt-1 block text-lg font-black text-slate-950">{title}</span><span className="mt-1 block text-sm text-slate-600">{copy}</span></span><span aria-hidden="true" className="text-blue-700 transition group-hover:translate-x-1">→</span></Link>)}</section>
   <aside className="lfp-community-principles sm:flex sm:items-center sm:justify-between sm:gap-6"><div><p className="text-xs font-black uppercase tracking-[.15em] text-blue-700">Presence over performance</p><h2 className="mt-2 text-xl font-black text-slate-950">Prayer → Praise → Testimony</h2></div><p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600 sm:mt-0">Prayer can be marked repeatedly. Praise can be loved once per member. Testimony can be encouraged once per member. These are signs of participation, not popularity measures. You cannot react to your own prayer, praise, or testimony. Future groups and connections should lead toward meaningful relationships, not another feed.</p></aside>
  </div>
 </main>;
}

function PulsePanel({label,copy,children}:{label:string;copy:string;children:React.ReactNode}){return <section className="lfp-community-panel min-w-0"><div className="pb-3"><h3 className="text-lg font-black text-slate-950">{label}</h3><p className="mt-1 text-sm leading-6 text-slate-500">{copy}</p></div><div className="lfp-community-feed">{children}</div></section>}
