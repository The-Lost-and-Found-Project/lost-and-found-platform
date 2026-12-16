import Image from "next/image";
import Link from "next/link";
import {readAvailableRecaps} from "@/lib/lf-live/recap-availability";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { readAssignedDailyPath } from "@/lib/studies/daily-path-server";
import PushPrompt from "@/components/PushPrompt";
import { ministryPortals } from "@/lib/ministry-hub";
import { getMarriageCouple } from "@/lib/marriage-couple";
import { bimahHomeHref } from "@/lib/bimah-links";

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
return <main className="lfp-page lfp-home-redesign">
  <section className="lfp-home-hero">
   <div className="lfp-home-shell">
    <div className="lfp-home-welcome">
     <p className="lfp-home-kicker">A place to grow and belong</p>
     <h1>Good to see you, {firstName}.</h1>
     <p>Grow in Scripture, make room for prayer, and find people to walk with. Start anywhere; we’ll help you pick up where you left off.</p>
     <Link href={bimahHomeHref()} className="lfp-home-primary"><span aria-hidden="true">▤</span> Open Bimah <span aria-hidden="true">→</span></Link>
    </div>
    <figure className="lfp-home-art"><div className="lfp-home-photo"><Image src="/images/lfp-faith-grows-community.webp" alt="Friends reading Scripture and sharing together in a living room" fill priority sizes="(max-width: 640px) 100vw, 40vw" className="object-cover"/></div><figcaption className="lfp-home-art-caption">Faith grows in community.</figcaption></figure>
   </div>
  </section>
  <section className="lfp-home-shell lfp-home-content">
   <section aria-label="Learning Lab and assessments" className="mb-6 grid gap-3 sm:grid-cols-2">
    <HomePathway href="/learn" label="Learning Lab" detail="Practice Scripture, build study skills, and explore faith tools." icon="study" tone="blue"/>
    <HomePathway href="/learn/assessments" label="Spiritual gifts &amp; relationship quizzes" detail="Start a private reflection. Answers aren’t saved." icon="community" tone="mint"/>
   </section>
   <PushPrompt/>
   {availableRecaps.some(row=>Date.parse(row.published_at)>=nowMs-14*86400000)&&<Link href="/account/meeting-history" className="lfp-home-recap"><span>Recent meeting recaps are available. Revisit Scripture and next steps.</span><span aria-hidden="true">→</span></Link>}
   <div className="lfp-home-section-head"><div><p className="lfp-home-kicker">Your next step</p><h2>Keep walking forward</h2></div></div>
   <div className="lfp-home-feature-grid">
    <Link href={featuredPath?`/study-path/${featuredPath.session.id}/${featuredPath.nextDay}`:nextStep.href} className="lfp-home-feature">
     <span className="lfp-home-feature-icon" aria-hidden="true">✦</span><span className="lfp-home-card-kicker">{featuredPath?"Your study path":"A place to begin"}</span>
     <h3>{featuredPath?`${featuredPath.study?.title} · Day ${featuredPath.nextDay}`:nextStep.title}</h3><p>{featuredPath?"Continue your study from where you left off.":nextStep.copy}</p>
     <span className="lfp-home-text-link">{featuredPath?"Continue today’s study":nextStep.action}<span aria-hidden="true">→</span></span>
    </Link>
    <div className="lfp-home-side-stack">
     <p className="lfp-home-kicker">Coming up</p>
     <Link href="/events" className="lfp-home-row"><span className="lfp-home-row-icon" aria-hidden="true">▦</span><span><small>Next gathering</small><strong>{nextSession?nextStudy?.title||"Your study gathering":nextGathering?.title||"Browse upcoming gatherings"}</strong><span>{nextSession?formatEastern(nextSession.scheduled_start)+" ET":nextGathering?formatEastern(nextGathering.starts_at)+" ET":"See invitations and ministry events."}</span></span><b aria-hidden="true">→</b></Link>
     <Link href={prayerRequestCount?"/prayer/my-requests":"/prayer/submit"} className="lfp-home-row"><span className="lfp-home-row-icon coral" aria-hidden="true">♡</span><span><small>Prayer &amp; care</small><strong>{prayerRequestCount?"Return to your prayer journey":"Share what’s on your heart"}</strong><span>{prayerRequestCount?"Review your requests and note what happened next.":"Ask for prayer or carry a need with the community."}</span></span><b aria-hidden="true">→</b></Link>
    </div>
   </div>
   <div className="lfp-home-explore-head"><div><p className="lfp-home-kicker">Find your place</p><h2>Explore L&amp;F</h2></div><Link href="/discover" className="lfp-home-text-link">See all <span aria-hidden="true">→</span></Link></div>
   <div className="lfp-home-pathways">
    <HomePathway href="/studies" label="Learn together" detail="Browse Bible studies and guided learning." icon="study" tone="blue"/>
    <HomePathway href="/prayer" label="Pray &amp; care" detail="Share a request or support someone in prayer." icon="prayer" tone="coral"/>
    <HomePathway href="/community" label="Community" detail="Share encouragement and walk with others." icon="community" tone="mint"/>
    <HomePathway href="/ministries" label="Ministry spaces" detail="Find people and ways to serve." icon="find" tone="gold"/>
   </div>
   {(marriageCouple||followedPortals.length>0||!nextStudy)&&<section className="lfp-home-connections" aria-label="Your ministry connections">
    {marriageCouple&&<Link href="/marriage-journey" className="lfp-home-row"><span className="lfp-home-row-icon" aria-hidden="true">✳</span><span><small>Assigned to you</small><strong>One Flesh, One Foundation</strong><span>Continue your marriage discipleship journey.</span></span><b aria-hidden="true">→</b></Link>}
    {followedPortals.length>0&&<div className="lfp-home-spaces"><div><p className="lfp-home-kicker">Where you belong</p><h2>Your ministry spaces</h2></div><div>{followedPortals.slice(0,3).map(ministry=><Link key={ministry.slug} href={`/ministries/${ministry.slug}`}>{ministry.title}<span aria-hidden="true">→</span></Link>)}</div></div>}
    {!followedPortals.length&&!nextStudy&&<Link href="/ministries" className="lfp-home-row"><span className="lfp-home-row-icon" aria-hidden="true">⌂</span><span><small>Find a place to belong</small><strong>Explore ministries built around Scripture and real relationships.</strong></span><b aria-hidden="true">→</b></Link>}
   </section>}
  </section>
 </main>;
}

type HomePathIconName="scripture"|"study"|"prayer"|"gathering"|"find"|"community";
function HomePathway({href,label,detail,icon,tone}:{href:string;label:string;detail:string;icon:HomePathIconName;tone:"blue"|"coral"|"mint"|"gold"}){
 return <Link href={href} className={`lfp-home-pathway ${tone}`}><span className="lfp-home-pathway-icon"><HomePathIcon name={icon}/></span><span className="lfp-home-pathway-copy"><strong>{label}</strong><span>{detail}</span></span><span className="lfp-home-pathway-arrow" aria-hidden="true">→</span></Link>;
}

function HomePathIcon({name}:{name:HomePathIconName}){
 const common={viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:1.7,strokeLinecap:"round" as const,strokeLinejoin:"round" as const,className:"h-7 w-7"};
 return <svg {...common} aria-hidden="true">{name==="scripture"?<><path d="M3.5 5.5c3.2-.9 6.1-.4 8.5 1.4v13c-2.4-1.8-5.3-2.3-8.5-1.4z"/><path d="M20.5 5.5c-3.2-.9-6.1-.4-8.5 1.4v13c2.4-1.8 5.3-2.3 8.5-1.4z"/><path d="M6.5 9h2M6.5 12h2M15.5 9h2M15.5 12h2"/></>:name==="study"?<><circle cx="10.8" cy="10.8" r="7.2"/><path d="m16.1 16.1 4.4 4.4M10.8 7v7.5M7 10.8h7.5"/></>:name==="prayer"?<><path d="M12 20.2s-7.8-4.6-7.8-10.1A4.2 4.2 0 0 1 12 7.4a4.2 4.2 0 0 1 7.8 2.7c0 5.5-7.8 10.1-7.8 10.1Z"/><path d="M12 7.4v9.8M8.7 11.2h6.6"/></>:name==="gathering"?<><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18M7 14h3M14 14h3M7 17h3"/></>:name==="find"?<><path d="M3 20.5h18M5 20.5V10l7-5 7 5v10.5M9 20.5v-6h6v6M9 10.5h.01M15 10.5h.01"/></>:<><circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.4 2.7-5.8 6-5.8s6 2.4 6 5.8M16 5.4a3.2 3.2 0 0 1 0 6.2M17 14.3c2.4.4 4 2.4 4 5.7"/></>}</svg>;
}
