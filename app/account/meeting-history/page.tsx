import {communicationEnabled} from "@/lib/lf-live/communication-rollout";
import Link from "next/link";
import {readAvailableRecaps} from "@/lib/lf-live/recap-availability";
import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {createAdminClient} from "@/lib/supabase/admin";
import {isMeetingHost} from "@/lib/lf-live/meeting-host.mjs";
import PersonalMeetingNotes from "@/components/PersonalMeetingNotes";
import MeetingRecap from "@/components/MeetingRecap";
import LiveMeetingRecap from "@/components/LiveMeetingRecap";
export const dynamic="force-dynamic";
export default async function MeetingHistoryPage({searchParams}:{searchParams:Promise<{session?:string;warning?:string}>}){
 const {session,warning}=await searchParams;
 const auth=await createClient();const {data:{user}}=await auth.auth.getUser();
 if(!user)redirect("/login?next=%2Faccount%2Fmeeting-history");
 const db=createAdminClient();const {data:profile,error:profileError}=await db.from("profiles").select("is_active").eq("id",user.id).maybeSingle();
 if(profileError||profile?.is_active!==true)redirect("/account");
 const [notes,presence,led,created]=await Promise.all([
  db.from("study_session_personal_notes").select("session_id,updated_at").eq("user_id",user.id).order("updated_at",{ascending:false}).limit(100),
  db.from("study_session_live_presence").select("session_id,last_seen_at").eq("user_id",user.id).order("last_seen_at",{ascending:false}).limit(100),
  db.from("study_sessions").select("id").eq("facilitator_user_id",user.id).eq("status","completed").not("live_ended_at","is",null).order("live_ended_at",{ascending:false}).limit(100),
  db.from("study_sessions").select("id").eq("created_by",user.id).is("facilitator_user_id",null).eq("status","completed").not("live_ended_at","is",null).order("live_ended_at",{ascending:false}).limit(100)
 ]);
 const ids=[...new Set([...(notes.data??[]).map(n=>n.session_id),...(presence.data??[]).map(n=>n.session_id),...(led.data??[]).map(n=>n.id),...(created.data??[]).map(n=>n.id)])];
 const result=ids.length?await db.from("study_sessions").select("id,meeting_title,facilitator_user_id,created_by,status,live_ended_at,bible_studies(title)").in("id",ids).neq("status","cancelled").order("live_ended_at",{ascending:false,nullsFirst:false}):{data:[],error:null};
 const attended=new Set((presence.data??[]).map(p=>p.session_id));
 const ownNotes=new Set((notes.data??[]).map(n=>n.session_id));
 const sessions=(result.data??[]).filter(s=>communicationEnabled(s.id)?(ownNotes.has(s.id)||attended.has(s.id)||isMeetingHost(s,user.id)):(s.status==="completed"&&!!s.live_ended_at&&(attended.has(s.id)||isMeetingHost(s,user.id))));
 const available=await readAvailableRecaps();
 const legacyIds=sessions.filter(row=>!communicationEnabled(row.id)).map(row=>row.id);
 // This lookup returns only approved legacy recap IDs for the user’s authenticated, attended/hosted meetings.
 const legacyRecaps=legacyIds.length?await db.from("study_session_live_recaps").select("session_id").in("session_id",legacyIds):{data:[],error:null};
 const recapIds=new Set([...available.map(row=>row.session_id),...(legacyRecaps.data??[]).map(row=>row.session_id)]);
 const selected=sessions.find(s=>s.id===session);
 // An explicitly requested completed meeting can be opened even outside
 // the bounded recent list, after separately verifying current ownership/attendance.
 const extra=typeof session==="string"&&/^[0-9a-f-]{36}$/i.test(session)&&!selected?await db.from("study_sessions").select("id,meeting_title,facilitator_user_id,created_by,status,live_ended_at,bible_studies(title)").eq("id",session).maybeSingle():null;
 const extraPresence=extra?.data?await db.from("study_session_live_presence").select("user_id").eq("session_id",extra.data.id).eq("user_id",user.id).maybeSingle():null;
 const chosen=selected??(extra?.data&&extra.data.status!=="cancelled"&&(communicationEnabled(extra.data.id)||(extra.data.status==="completed"&&!!extra.data.live_ended_at))&&(isMeetingHost(extra.data,user.id)||(!extraPresence?.error&&extraPresence?.data))?extra.data:null);
 function title(row:NonNullable<typeof result.data>[number]){
  const study=Array.isArray(row.bible_studies)?row.bible_studies[0]:row.bible_studies;
  return row.meeting_title||study?.title||"Meeting";
 }
 const error=notes.error||presence.error||led.error||created.error||result.error||legacyRecaps.error;
 return <main className="mx-auto max-w-4xl space-y-4 p-4 sm:p-6">
  <Link href="/account" className="text-sm font-bold underline">Return to account</Link><h1 className="text-2xl font-bold">Meeting history</h1>
  <p className="text-sm">Review meetings you attended or hosted and facilitator-approved recaps. Personal notes appear for meetings that support the new communications workspace. Showing up to 100 recent entries per source.</p>
  {warning==="room-close"&&<p role="alert">The meeting ended, but video-room cleanup needs follow-up.</p>}
  {error&&<p role="alert">Some meeting history could not be loaded.</p>}
  {!error&&!sessions.length&&<p>No meeting history yet.</p>}
  <div className="divide-y">{sessions.map(row=><Link key={row.id} className="block py-3 text-sm font-semibold" href={"/account/meeting-history?session="+row.id}>{title(row)}<span className="block text-xs font-normal">{row.live_ended_at?new Date(row.live_ended_at).toLocaleDateString("en-US",{timeZone:"America/New_York"}):"Not ended"}{recapIds.has(row.id)?" · Recap available":""}{ownNotes.has(row.id)?" · Saved notes":""}{isMeetingHost(row,user.id)?" · Host":""}</span></Link>)}</div>
  {chosen&&(communicationEnabled(chosen.id)?<div className="space-y-5 rounded-lg bg-[#0c1b2c] p-4 text-white"><h2 className="font-bold">{title(chosen)}</h2><MeetingRecap key={"recap:"+chosen.id} sessionId={chosen.id}/><div className="border-t border-white/15 pt-4"><PersonalMeetingNotes key={chosen.id} sessionId={chosen.id}/></div></div>:<div><h2 className="text-xl font-bold">{title(chosen)}</h2><LiveMeetingRecap key={chosen.id} sessionId={chosen.id} facilitator={isMeetingHost(chosen,user.id)}/></div>)}
 </main>
}
