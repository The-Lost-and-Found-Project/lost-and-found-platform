import Link from "next/link";
import {readAvailableRecaps} from "@/lib/lf-live/recap-availability";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { readAssignedDailyPath } from "@/lib/studies/daily-path-server";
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
 const availableRecaps=await readAvailableRecaps();
 const now=new Date();
 const nowIso=now.toISOString();
 const nowMs=now.getTime();
 const [{data:profile},{data:memberships},{data:nextGathering},{data:progressRows},{count:memoryDue},{data:liveAssignments},{data:marriageAssignment},{count:prayerRequestCount}]=await Promise.all([
  supabase.from("profiles").select("full_name").eq("id",user.id).single(),
  supabase.from("ministry_memberships").select("ministry_slug,membership_role").eq("user_id",user.id),
  supabase.from("ministry_content").select("id,ministry_slug,title,summary,starts_at,location").eq("is_published",true).eq("content_type","gathering").gte("starts_at",nowIso).order("starts_at",{ascending:true}).limit(1).maybeSingle(),
  supabase.from("content_progress").select("status,progress_percent,updated_at,content_catalog(title,slug,content_type,provenance)").eq("user_id",user.id).neq("status","completed").order("updated_at",{ascending:false}).limit(4),
  supabase.from("memory_verse_progress").select("verse_id",{count:"exact",head:true}).eq("user_id",user.id).lte("next_review_at",nowIso),
  supabase.from("study_session_participants").select("study_session_id,study_sessions(id,scheduled_start,status,daily_path_released_at,google_meeting_uri,ministry_slug,bible_studies(id,title))").eq("user_id",user.id).order("assigned_at",{ascending:false}).limit(12),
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
 const pathEntries=await Promise.all(assigned.filter((session:any)=>session.daily_path_released_at).map(async(session:any)=>[session.id,await readAssignedDailyPath(session.id)] as const));
 const pathById=new Map(pathEntries);
 const dailyPaths=assigned.map((session:any)=>{const study=Array.isArray(session.bible_studies)?session.bible_studies[0]:session.bible_studies;const path=pathById.get(session.id);if(!path)return null;const {total,unlocked}=path;const completed=new Set((dailyProgress||[]).filter((progress:any)=>progress.study_session_id===session.id&&progress.completed_at).map((progress:any)=>progress.day_number));let nextDay=1;for(let day=1;day<=unlocked;day++){if(!completed.has(day)){nextDay=day;break}nextDay=Math.min(unlocked,day+1)}return{session,study,total,unlocked,completed:completed.size,nextDay}}).filter(Boolean) as any[];
 const featuredPath=dailyPaths[0];
 const nextSession=upcoming[0];
 const nextStudy=nextSession?(Array.isArray(nextSession.bible_studies)?nextSession.bible_studies[0]:nextSession.bible_studies):null;
 const followed=new Set((memberships??[]).map((membership:any)=>membership.ministry_slug));
 const followedPortals=ministryPortals.filter(ministry=>followed.has(ministry.slug));
 const marriageCouple=marriageAssignment?await getMarriageCouple(supabase,user.id):null;
 return <main className="lfp-page">
  <section className="relative overflow-hidden border-b border-slate-200/80 bg-[#f7f6f1]">
   <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-blue-700 via-cyan-500 to-amber-400" aria-hidden="true"/>
   <div className="lfp-shell py-9 sm:py-12">
    <p className="lfp-eyebrow">Your home in L&amp;F</p>
    <h1 className="mt-3 max-w-4xl text-4xl font-black tracking-[-.045em] text-slate-950 sm:text-6xl">Good to see you, {firstName}.</h1>
    <p className="mt-4 max-w-3xl text-lg leading-8 text-slate-600">Grow in Scripture, make room for prayer, and find people to walk with. Start anywhere; we’ll help you pick up where you left off.</p>

    <section className="mt-9" aria-labelledby="home-pathways-title">
     <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-300 pb-3">
      <div><p className="lfp-eyebrow">Explore</p><h2 id="home-pathways-title" className="mt-1 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">What would you like to do?</h2></div>
      <Link href="/more" className="mb-1 inline-flex items-center gap-2 text-sm font-black text-blue-800 hover:text-blue-950">See every area <span aria-hidden="true">→</span></Link>
     </div>
     <nav aria-label="Explore the member site" className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
      <HomePathway href="/auth/emmaus?next=/study/bible" label="Read the Bible" detail="Open Bimah and continue reading Scripture." icon="scripture"/>
      <HomePathway href="/studies" label="Learning Center" detail="Browse Bible studies, guided paths, and learning resources." icon="study"/>
      <HomePathway href="/prayer" label="Pray and care" detail="Share a request or support someone in prayer." icon="prayer"/>
      <HomePathway href="/events" label="Join a gathering" detail="See invitations, meetings, and ministry events." icon="gathering"/>
      <HomePathway href="/discover" label="Find your place" detail="Explore ministries and ways to connect." icon="find"/>
      <HomePathway href="/community" label="Walk with others" detail="Share encouragement and stay connected." icon="community"/>
     </nav>
    </section>
   </div>
  </section>

  <section className="lfp-shell py-8 sm:py-10" aria-labelledby="home-next-title">
   <PushPrompt/>
   {availableRecaps.some(row=>Date.parse(row.published_at)>=nowMs-14*86400000)&&<Link href="/account/meeting-history" className="mb-5 flex items-center justify-between gap-3 border-b border-slate-200 py-3 text-sm font-semibold text-blue-800"><span>Recent meeting recaps are available. Revisit Scripture and next steps.</span><span aria-hidden="true">→</span></Link>}
   <div className="grid gap-10 lg:grid-cols-[1.15fr_.85fr] lg:gap-16">
    <div>
     <p className="lfp-eyebrow">Pick up where you left off</p>
     <h2 id="home-next-title" className="mt-2 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">A next step for today</h2>
     <Link href={featuredPath?`/study-path/${featuredPath.session.id}/${featuredPath.nextDay}`:nextStep.href} className="group mt-5 block border-l-4 border-amber-400 py-1 pl-5 transition hover:border-blue-700 sm:pl-6">
      <p className="text-xs font-black uppercase tracking-[.15em] text-blue-800">{featuredPath?"Your study path":"A place to begin"}</p>
      <h3 className="mt-2 text-xl font-black text-slate-950 sm:text-2xl">{featuredPath?`${featuredPath.study?.title} · Day ${featuredPath.nextDay}`:nextStep.title}</h3>
      <p className="mt-2 max-w-xl leading-7 text-slate-600">{featuredPath?"Continue your study from where you left off.":nextStep.copy}</p>
      <span className="mt-3 inline-flex items-center font-black text-blue-800">{featuredPath?"Continue today’s study":nextStep.action}<span aria-hidden="true" className="ml-2 transition group-hover:translate-x-1">→</span></span>
     </Link>
    </div>

    <div className="border-t border-slate-300 lg:border-l lg:border-t-0 lg:pl-8">
     <p className="lfp-eyebrow pt-5 lg:pt-0">Coming up</p>
     <Link href="/events" className="group flex items-start justify-between gap-4 border-b border-slate-200 py-4">
      <span><span className="block text-xs font-black uppercase tracking-wide text-slate-500">Next gathering</span><span className="mt-1 block font-black text-slate-950">{nextSession?nextStudy?.title||"Your study gathering":nextGathering?.title||"Browse upcoming gatherings"}</span><span className="mt-1 block text-sm text-slate-600">{nextSession?formatEastern(nextSession.scheduled_start)+" ET":nextGathering?formatEastern(nextGathering.starts_at)+" ET":"See invitations and ministry events."}</span></span><span aria-hidden="true" className="mt-2 font-black text-blue-800 transition group-hover:translate-x-1">→</span>
     </Link>
     <Link href={prayerRequestCount?"/prayer/my-requests":"/prayer/submit"} className="group flex items-start justify-between gap-4 border-b border-slate-200 py-4">
      <span><span className="block text-xs font-black uppercase tracking-wide text-slate-500">Prayer &amp; care</span><span className="mt-1 block font-black text-slate-950">{prayerRequestCount?"Return to your prayer journey":"Share what’s on your heart"}</span><span className="mt-1 block text-sm leading-6 text-slate-600">{prayerRequestCount?"Review your requests and note what happened next.":"Ask for prayer or carry a need with the community."}</span></span><span aria-hidden="true" className="mt-2 font-black text-blue-800 transition group-hover:translate-x-1">→</span>
     </Link>
    </div>
   </div>

   {(marriageCouple||followedPortals.length>0||!nextStudy)&&<section className="mt-10 border-t border-slate-300 pt-6" aria-label="Your ministry connections">
    {marriageCouple&&<Link href="/marriage-journey" className="group flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 py-4"><span><span className="block text-xs font-black uppercase tracking-[.15em] text-indigo-700">Assigned to you</span><span className="mt-1 block text-lg font-black text-slate-950">One Flesh, One Foundation</span><span className="mt-1 block text-sm text-slate-600">Continue your marriage discipleship journey.</span></span><span className="font-black text-indigo-700">Continue →</span></Link>}
    {followedPortals.length>0&&<div className="flex flex-wrap items-center justify-between gap-4 py-4"><div><p className="text-xs font-black uppercase tracking-[.15em] text-blue-800">Where you belong</p><h2 className="mt-1 text-lg font-black text-slate-950">Your ministry spaces</h2></div><div className="flex flex-wrap gap-x-5 gap-y-2">{followedPortals.slice(0,3).map(ministry=><Link key={ministry.slug} href={`/ministries/${ministry.slug}`} className="font-black text-blue-800 underline decoration-blue-300 underline-offset-4 hover:text-blue-950">{ministry.title}</Link>)}</div></div>}
    {!followedPortals.length&&!nextStudy&&<Link href="/ministries" className="group flex flex-wrap items-center justify-between gap-3 py-4"><span><span className="block text-xs font-black uppercase tracking-[.15em] text-blue-800">Find a place to belong</span><span className="mt-1 block font-bold text-slate-950">Explore ministries built around Scripture and real relationships.</span></span><span className="font-black text-blue-800">Explore ministries →</span></Link>}
   </section>}
  </section>
 </main>;
}

type HomePathIconName="scripture"|"study"|"prayer"|"gathering"|"find"|"community";
function HomePathway({href,label,detail,icon}:{href:string;label:string;detail:string;icon:HomePathIconName}){
 return <Link href={href} className="group flex min-h-[6.25rem] items-start gap-3 border-b border-slate-200 py-4 transition-colors hover:bg-white/65 sm:px-2">
  <span className="mt-0.5 shrink-0 text-blue-800"><HomePathIcon name={icon}/></span>
  <span className="min-w-0 flex-1"><span className="flex items-center justify-between gap-3"><span className="font-black text-slate-950 group-hover:text-blue-900">{label}</span><span aria-hidden="true" className="text-blue-800 transition group-hover:translate-x-1">→</span></span><span className="mt-1 block text-sm leading-6 text-slate-600">{detail}</span></span>
 </Link>;
}

function HomePathIcon({name}:{name:HomePathIconName}){
 const common={viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:1.7,strokeLinecap:"round" as const,strokeLinejoin:"round" as const,className:"h-7 w-7"};
 return <svg {...common} aria-hidden="true">{name==="scripture"?<><path d="M3.5 5.5c3.2-.9 6.1-.4 8.5 1.4v13c-2.4-1.8-5.3-2.3-8.5-1.4z"/><path d="M20.5 5.5c-3.2-.9-6.1-.4-8.5 1.4v13c2.4-1.8 5.3-2.3 8.5-1.4z"/><path d="M6.5 9h2M6.5 12h2M15.5 9h2M15.5 12h2"/></>:name==="study"?<><circle cx="10.8" cy="10.8" r="7.2"/><path d="m16.1 16.1 4.4 4.4M10.8 7v7.5M7 10.8h7.5"/></>:name==="prayer"?<><path d="M12 20.2s-7.8-4.6-7.8-10.1A4.2 4.2 0 0 1 12 7.4a4.2 4.2 0 0 1 7.8 2.7c0 5.5-7.8 10.1-7.8 10.1Z"/><path d="M12 7.4v9.8M8.7 11.2h6.6"/></>:name==="gathering"?<><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18M7 14h3M14 14h3M7 17h3"/></>:name==="find"?<><path d="M3 20.5h18M5 20.5V10l7-5 7 5v10.5M9 20.5v-6h6v6M9 10.5h.01M15 10.5h.01"/></>:<><circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.4 2.7-5.8 6-5.8s6 2.4 6 5.8M16 5.4a3.2 3.2 0 0 1 0 6.2M17 14.3c2.4.4 4 2.4 4 5.7"/></>}</svg>;
}
