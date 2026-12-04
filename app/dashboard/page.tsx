import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import PushPrompt from "@/components/PushPrompt";
import { ministryPortals } from "@/lib/ministry-hub";
import { getMarriageCouple } from "@/lib/marriage-couple";

type ProgressRow={status:string|null;progress_percent:number|null;updated_at:string|null;content_catalog:{title:string;slug:string;content_type:string;provenance:string}|{title:string;slug:string;content_type:string;provenance:string}[]|null};
function catalogFor(row:ProgressRow){return Array.isArray(row.content_catalog)?row.content_catalog[0]:row.content_catalog}
function formatEastern(value:string){return new Intl.DateTimeFormat("en-US",{dateStyle:"medium",timeStyle:"short",timeZone:"America/New_York"}).format(new Date(value));}

export default async function DashboardPage(){
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)redirect("/login?next=%2Fdashboard");
 const now=new Date();
 const nowIso=now.toISOString();
 const nowMs=now.getTime();
 const [{data:profile},{data:memberships},{data:nextGathering},{data:progressRows},{count:memoryDue},{data:liveAssignments},{data:marriageAssignment},{count:prayerRequestCount}]=await Promise.all([
  supabase.from("profiles").select("full_name").eq("id",user.id).single(),
  supabase.from("ministry_memberships").select("ministry_slug,membership_role").eq("user_id",user.id),
  supabase.from("ministry_content").select("id,ministry_slug,title,summary,starts_at,location").eq("is_published",true).eq("content_type","gathering").gte("starts_at",nowIso).order("starts_at",{ascending:true}).limit(1).maybeSingle(),
  supabase.from("content_progress").select("status,progress_percent,updated_at,content_catalog(title,slug,content_type,provenance)").eq("user_id",user.id).neq("status","completed").order("updated_at",{ascending:false}).limit(4),
  supabase.from("memory_verse_progress").select("verse_id",{count:"exact",head:true}).eq("user_id",user.id).lte("next_review_at",nowIso),
  supabase.from("study_session_participants").select("study_session_id,study_sessions(id,scheduled_start,status,daily_path_released_at,google_meeting_uri,ministry_slug,bible_studies(id,title,devotional_cards))").eq("user_id",user.id).order("assigned_at",{ascending:false}).limit(12),
  supabase.from("marriage_journey_assignments").select("user_id").eq("user_id",user.id).is("revoked_at",null).maybeSingle(),
  supabase.from("prayer_requests").select("id",{count:"exact",head:true}).eq("user_id",user.id).eq("archived",false),
 ]);
 const assigned=(liveAssignments??[]).map((assignment:any)=>Array.isArray(assignment.study_sessions)?assignment.study_sessions[0]:assignment.study_sessions).filter((session:any)=>session&&session.status!=="cancelled");
 const sessionIds=assigned.map((session:any)=>session.id);
 const {data:dailyProgress}=sessionIds.length?await supabase.from("study_daily_progress").select("study_session_id,day_number,completed_at").eq("user_id",user.id).in("study_session_id",sessionIds):{data:[] as any[]};
 const activeRows=(progressRows??[]) as ProgressRow[];
 const firstActive=activeRows.find(row=>Boolean(catalogFor(row)));
 const firstActiveContent=firstActive?catalogFor(firstActive):null;
 const dueCount=memoryDue??0;
 const firstName=profile?.full_name?.trim().split(" ")[0]||"friend";
 const nextStep=firstActiveContent?{title:firstActiveContent.title,href:`/library/${firstActiveContent.slug}`,copy:"Continue what you already started.",action:"Continue study"}:dueCount>0?{title:`${dueCount} memory verse${dueCount===1?" is":"s are"} due`,href:"/memory",copy:"A short review keeps Scripture close.",action:"Review verses"}:{title:"Find your next faithful step",href:"/discover",copy:"Study, pray, learn, or connect with your ministry space.",action:"Find a next step"};
 const upcoming=assigned.filter((session:any)=>["scheduled","live"].includes(session.status)&&new Date(session.scheduled_start).getTime()>=nowMs-4*60*60*1000).sort((a:any,b:any)=>+new Date(a.scheduled_start)-+new Date(b.scheduled_start));
 const dailyPaths=assigned.map((session:any)=>{const study=Array.isArray(session.bible_studies)?session.bible_studies[0]:session.bible_studies;const cards=Array.isArray(study?.devotional_cards)?study.devotional_cards:[];if(!cards.length||!session.daily_path_released_at)return null;const release=new Date(session.daily_path_released_at);const unlocked=Math.min(cards.length,Math.max(1,Math.floor((nowMs-release.getTime())/86400000)+1));const completed=new Set((dailyProgress||[]).filter((progress:any)=>progress.study_session_id===session.id&&progress.completed_at).map((progress:any)=>progress.day_number));let nextDay=1;for(let day=1;day<=unlocked;day++){if(!completed.has(day)){nextDay=day;break}nextDay=Math.min(unlocked,day+1)}return{session,study,total:cards.length,unlocked,completed:completed.size,nextDay}}).filter(Boolean) as any[];
 const featuredPath=dailyPaths[0];
 const nextSession=upcoming[0];
 const nextStudy=nextSession?(Array.isArray(nextSession.bible_studies)?nextSession.bible_studies[0]:nextSession.bible_studies):null;
 const followed=new Set((memberships??[]).map((membership:any)=>membership.ministry_slug));
 const followedPortals=ministryPortals.filter(ministry=>followed.has(ministry.slug));
 const marriageCouple=marriageAssignment?await getMarriageCouple(supabase,user.id):null;
 return <main className="lfp-page">
  <section className="border-b border-slate-200/70 bg-white/35">
   <div className="lfp-shell py-9 sm:py-12">
    <p className="lfp-eyebrow">My Path</p>
    <div className="mt-3 grid gap-6 lg:grid-cols-[1fr_.85fr] lg:items-center">
     <div><h1 className="max-w-3xl text-4xl font-black tracking-[-.045em] text-slate-950 sm:text-6xl">Good to see you, {firstName}.</h1><p className="mt-4 max-w-xl text-lg leading-8 text-slate-600">Continue with what matters today.</p></div>
     <Link href={featuredPath?`/study-path/${featuredPath.session.id}/${featuredPath.nextDay}`:nextStep.href} className="group rounded-[1.8rem] bg-slate-950 p-6 text-white shadow-xl transition hover:bg-slate-900 sm:p-7">
      <p className="text-[11px] font-black uppercase tracking-[.17em] text-sky-300">Your next faithful step</p>
      <h2 className="mt-2 text-2xl font-black">{featuredPath?`${featuredPath.study?.title} · Day ${featuredPath.nextDay}`:nextStep.title}</h2>
      <p className="mt-2 text-sm leading-6 text-slate-300">{featuredPath?"Continue your study from where you left off.":nextStep.copy}</p>
      <span className="mt-4 inline-flex font-black text-sky-300">{featuredPath?"Continue today’s study":nextStep.action}<span aria-hidden="true" className="ml-2 transition group-hover:translate-x-1">→</span></span>
     </Link>
    </div>
    <div className="mt-6 grid gap-3 md:grid-cols-2">
     <Link href="/events" className="group flex min-h-28 items-center gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-200 hover:shadow-md">
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-blue-700"><CalendarIcon/></span>
      <span className="min-w-0 flex-1"><span className="block text-xs font-black uppercase tracking-[.15em] text-blue-700">Next gathering</span><span className="mt-1 block font-black text-slate-950">{nextSession?nextStudy?.title||"Your study gathering":nextGathering?.title||"See upcoming gatherings"}</span><span className="mt-1 block text-sm text-slate-600">{nextSession?formatEastern(nextSession.scheduled_start)+" ET":nextGathering?formatEastern(nextGathering.starts_at)+" ET":"Check your invitations and ministry calendar."}</span></span><span aria-hidden="true" className="text-blue-700 transition group-hover:translate-x-1">→</span>
     </Link>
     <Link href={prayerRequestCount?"/prayer/my-requests":"/prayer/submit"} className="group flex min-h-28 items-center gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-200 hover:shadow-md">
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-blue-700"><PrayerIcon/></span>
      <span className="min-w-0 flex-1"><span className="block text-xs font-black uppercase tracking-[.15em] text-blue-700">{prayerRequestCount?"Prayer to revisit":"Prayer & care"}</span><span className="mt-1 block font-black text-slate-950">{prayerRequestCount?"My prayer journey":"Share what’s on your heart"}</span><span className="mt-1 block text-sm text-slate-600">{prayerRequestCount?"Review your requests and record what happened next.":"Ask for prayer or carry a need with the community."}</span></span><span aria-hidden="true" className="text-blue-700 transition group-hover:translate-x-1">→</span>
     </Link>
    </div>
   </div>
  </section>
  <div className="lfp-shell space-y-5 py-6 sm:py-8">
   <PushPrompt/>
   {marriageCouple&&<Link href="/marriage-journey" className="group flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-indigo-100 bg-indigo-50/70 p-5"><span><span className="block text-xs font-black uppercase tracking-[.15em] text-indigo-700">Assigned to you</span><span className="mt-1 block text-lg font-black text-slate-950">One Flesh, One Foundation</span><span className="mt-1 block text-sm text-slate-600">Continue your marriage discipleship journey.</span></span><span className="font-black text-indigo-700">Continue →</span></Link>}
   {followedPortals.length>0&&<section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-5"><div><p className="text-xs font-black uppercase tracking-[.15em] text-blue-700">Where you belong</p><h2 className="mt-1 text-lg font-black text-slate-950">Your ministry spaces</h2></div><div className="flex flex-wrap gap-2">{followedPortals.slice(0,3).map(ministry=><Link key={ministry.slug} href={`/ministries/${ministry.slug}`} className="lfp-button lfp-button-secondary">{ministry.title}</Link>)}</div></section>}
   {!followedPortals.length&&!nextStudy&&<section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-blue-100 bg-blue-50/70 p-5"><div><p className="text-xs font-black uppercase tracking-[.15em] text-blue-700">Find a place to belong</p><p className="mt-1 font-bold text-slate-950">Explore ministries built around Scripture and real relationships.</p></div><Link href="/ministries" className="lfp-button lfp-button-secondary">Explore ministries</Link></section>}
  </div>
 </main>;
}

function CalendarIcon(){return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-6 w-6"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></svg>}
function PrayerIcon(){return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-6 w-6"><path d="M12 20.2s-7.8-4.6-7.8-10.1A4.2 4.2 0 0 1 12 7.4a4.2 4.2 0 0 1 7.8 2.7c0 5.5-7.8 10.1-7.8 10.1Z"/><path d="M12 7.4v9.8M8.7 11.2h6.6"/></svg>}
