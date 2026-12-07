import Link from "next/link";
import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {createAdminClient} from "@/lib/supabase/admin";
import PersonalMeetingNotes from "@/components/PersonalMeetingNotes";
export const dynamic="force-dynamic";
export default async function MeetingHistoryPage({searchParams}:{searchParams:Promise<{session?:string}>}){
 if(process.env.LFP_LIVE_COMMUNICATION_ENABLED!=="true")redirect("/account");
 const auth=await createClient();const {data:{user}}=await auth.auth.getUser();
 if(!user)redirect("/login?next=%2Faccount%2Fmeeting-history");
 const db=createAdminClient();const {data:profile,error:profileError}=await db.from("profiles").select("is_active").eq("id",user.id).maybeSingle();
 if(profileError||profile?.is_active!==true)redirect("/account");
 const {data,error}=await db.from("study_session_personal_notes").select("session_id,updated_at,study_sessions(meeting_title,bible_studies(title))").eq("user_id",user.id).order("updated_at",{ascending:false}).limit(100);
 const {session}=await searchParams;
 const selected=data?.find(note=>note.session_id===session);
 function title(note:NonNullable<typeof data>[number]){
  const row=Array.isArray(note.study_sessions)?note.study_sessions[0]:note.study_sessions;
  const study=Array.isArray(row?.bible_studies)?row.bible_studies[0]:row?.bible_studies;
  return row?.meeting_title||study?.title||"Meeting notes";
 }
 return <main className="mx-auto max-w-4xl space-y-4 p-4 sm:p-6"><Link href="/account" className="text-sm font-bold underline">Return to account</Link><h1 className="text-2xl font-bold">My meeting notes</h1><p className="text-sm">Your saved notes from L&amp;F Live. Only you can view or edit them. Showing up to 100 recently updated entries.</p>{error&&<p role="alert">Could not load meeting notes.</p>}{!error&&!data?.length&&<p>No saved meeting notes yet.</p>}<div className="divide-y">{data?.map(note=><Link key={note.session_id} className="block py-3 text-sm font-semibold" href={"/account/meeting-history?session="+note.session_id}>{title(note)} <span className="block text-xs font-normal">{new Date(note.updated_at).toLocaleDateString("en-US",{timeZone:"America/New_York"})}</span></Link>)}</div>{selected&&<div className="rounded-lg bg-[#0c1b2c] p-4 text-white"><h2 className="mb-3 font-bold">{title(selected)}</h2><PersonalMeetingNotes key={selected.session_id} sessionId={selected.session_id}/></div>}</main>
}
