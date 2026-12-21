import {boundedSharedRecapSources,RECAP_SOURCE_PAGE_SIZE,buildSharedRecap} from "@/lib/lf-live/recap-draft.mjs";
import {communicationEnabled} from "@/lib/lf-live/communication-rollout";
import {NextRequest,NextResponse} from "next/server";
import {createClient} from "@/lib/supabase/server";
import {createAdminClient} from "@/lib/supabase/admin";
import {isMeetingHost} from "@/lib/lf-live/meeting-host.mjs";
import {normalizeRecap,canReadRecap,hasRecapContent,RECAP_FIELDS} from "@/lib/lf-live/recap-policy.mjs";
export const dynamic="force-dynamic";
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{"Cache-Control":"no-store"}});
async function access(sessionId:string){
 if(!communicationEnabled(sessionId))return null;
 const auth=await createClient();const {data:{user},error}=await auth.auth.getUser();if(error||!user)return null;
 const db=createAdminClient();
 const [profile,session,presence]=await Promise.all([
  db.from("profiles").select("is_active").eq("id",user.id).maybeSingle(),
  db.from("study_sessions").select("id,facilitator_user_id,created_by,status,live_ended_at,meeting_title,bible_studies(title)").eq("id",sessionId).maybeSingle(),
  db.from("study_session_live_presence").select("user_id").eq("session_id",sessionId).eq("user_id",user.id).maybeSingle()
 ]);
 if(profile.error||session.error||presence.error||profile.data?.is_active!==true||!session.data||session.data.status==="cancelled")return null;
 const host=isMeetingHost(session.data,user.id),attended=!!presence.data;
 if(!host&&!attended)return null;
 return {db,userId:user.id,host,attended,ended:session.data.status==="completed"&&!!session.data.live_ended_at,session:session.data};
}
export async function GET(request:NextRequest,{params}:{params:Promise<{sessionId:string}>}){
 const {sessionId}=await params;const ctx=await access(sessionId);if(!ctx)return reply({error:"Recap unavailable."},403);
 if(!ctx.ended)return reply({host:ctx.host,ended:false,recap:null});
 const sharedSources=()=>ctx.db.from("study_session_live_posts").select("id,post_type,title,body,scripture_reference").eq("session_id",sessionId).eq("author_user_id",ctx.userId).eq("is_published",true).in("post_type",["scripture","resource","question","announcement"]).order("created_at",{ascending:false}).order("id",{ascending:false}).limit(RECAP_SOURCE_PAGE_SIZE+1);
 if(request.nextUrl.searchParams.get("sources")==="shared"){
  if(!ctx.host)return reply({error:"Only the host can select recap sources."},403);
  const {data,error}=await sharedSources();
  if(error)return reply({error:"Could not load shared materials."},503);
  const page=boundedSharedRecapSources(data);
  return reply({sources:page.sources,moreSourcesAvailable:page.moreAvailable});
 }
 let query=ctx.db.from("study_session_recaps").select("revision,status,content,updated_at,published_at").eq("session_id",sessionId);
 if(!ctx.host)query=query.eq("status","published");
 const {data,error}=await query.maybeSingle();if(error)return reply({error:"Could not load recap."},503);
 if(!canReadRecap({host:ctx.host,attended:ctx.attended,ended:ctx.ended,recordStatus:data?.status}))return reply({host:false,ended:true,recap:null});
 let notificationPending=false;
 if(ctx.host&&data?.status==="published"){
  const {error:notificationError}=await ctx.db.rpc("notify_live_meeting_recap",{p_session:sessionId,p_host:ctx.userId,p_revision:data.revision});
  notificationPending=!!notificationError;
 }
 const empty=Object.fromEntries(Object.keys(RECAP_FIELDS).map(key=>[key,""]));
 // Never replace a saved or published recap. Only an authenticated host of an ended meeting gets an automatic draft.
 if(ctx.host&&!data){
  const {data:sources,error:sourceError}=await sharedSources();
  const page=boundedSharedRecapSources(sources);
  const draft=buildSharedRecap(page.sources);
  return reply({host:true,ended:true,recap:{revision:0,status:"draft",content:sourceError?empty:draft.content},notificationPending:false,autoDraft:{status:sourceError?"unavailable":draft.included?"prepared":"empty",omitted:draft.omitted,moreSourcesAvailable:!sourceError&&page.moreAvailable}});
 }
 return reply({host:ctx.host,ended:true,recap:data??null,notificationPending});
}
export async function PUT(request:NextRequest,{params}:{params:Promise<{sessionId:string}>}){
 const {sessionId}=await params;const ctx=await access(sessionId);
 if(!ctx?.host||!ctx.ended)return reply({error:"Only the meeting host can prepare a recap after the meeting ends."},403);
 const body=await request.json().catch(()=>null);
 if(!Number.isSafeInteger(body?.revision)||body.revision<0||body.revision>=2147483647||!["save","publish","withdraw","notify"].includes(body?.action))return reply({error:"Invalid recap request."},400);
 const table=ctx.db.from("study_session_recaps");
 const now=new Date().toISOString();
 if(body.action==="notify"){
  const current=await table.select("revision,status,content,updated_at,published_at").eq("session_id",sessionId).eq("revision",body.revision).maybeSingle();
  if(current.error)return reply({error:"Could not verify the published recap."},503);
  if(current.data?.status!=="published")return reply({error:"Publish the recap before notifying attendees."},409);
  const {data:created,error}=await ctx.db.rpc("notify_live_meeting_recap",{p_session:sessionId,p_host:ctx.userId,p_revision:body.revision});
  if(error)return reply({error:"Could not notify attendees. The published recap remains available; retry in a moment."},503);
  return reply({recap:current.data,notificationPending:false,notificationsCreated:Number(created)||0});
 }
 const content=normalizeRecap(body.content);
 if(!content)return reply({error:"Invalid recap content."},400);
 if(body.action==="publish"&&(!hasRecapContent(content)||body.confirmPublic!==true||body.revision===0))return reply({error:"Save and review the recap before publishing."},400);
 if(body.action==="withdraw"&&body.revision===0)return reply({error:"No recap to withdraw."},400);
 // Published snapshots are immutable until explicitly withdrawn.
 if(body.action==="save"&&body.revision===0){
  const {data,error}=await table.insert({session_id:sessionId,author_id:ctx.userId,content,revision:1,status:"draft",updated_at:now}).select("revision,status,content,updated_at,published_at").single();
  if(error?.code==="23505")return reply({error:"Recap changed in another window."},409);
  return error?reply({error:"Could not save recap."},503):reply({recap:data});
 }
 const current=await table.select("status,content,revision").eq("session_id",sessionId).eq("revision",body.revision).maybeSingle();
 if(current.error)return reply({error:"Could not verify recap."},503);
 if(!current.data)return reply({error:"Recap changed in another window. Reload before continuing."},409);
 const previous=normalizeRecap(current.data.content);
 if(body.action==="publish"&&(current.data.status!=="draft"||JSON.stringify(previous)!==JSON.stringify(content)))return reply({error:"Publish only the exact saved draft."},409);
 if(body.action==="save"&&current.data.status!=="draft")return reply({error:"Withdraw the published recap before editing."},409);
 if(body.action==="withdraw"&&current.data.status!=="published")return reply({error:"Recap is not published."},409);
 const published=body.action==="publish";
 const {data,error}=await table.update({content:body.action==="save"?content:current.data.content,status:published?"published":"draft",published_at:published?now:null,revision:body.revision+1,updated_at:now}).eq("session_id",sessionId).eq("revision",body.revision).eq("status",current.data.status).select("revision,status,content,updated_at,published_at").maybeSingle();
 if(error)return reply({error:"Could not update recap."},503);
 if(!data)return reply({error:"Recap changed in another window."},409);
 let notificationPending=false;
 if(published){const {error:notificationError}=await ctx.db.rpc("notify_live_meeting_recap",{p_session:sessionId,p_host:ctx.userId,p_revision:data.revision});notificationPending=!!notificationError;}
 return reply({recap:data,notificationPending});
}
