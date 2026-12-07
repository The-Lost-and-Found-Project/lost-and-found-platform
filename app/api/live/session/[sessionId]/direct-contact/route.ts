import {NextRequest,NextResponse} from "next/server";
import {liveCommunicationContext, type CommunicationContext} from "@/lib/lf-live/communication-access";
import {contactThread,cleanMeetingMessage} from "@/lib/lf-live/communication-policy.mjs";
export const dynamic="force-dynamic";
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"no-store"}});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
async function thread(ctx:CommunicationContext,requested:string|null){
 if(!ctx.host)return contactThread({userId:ctx.userId,hostId:ctx.hostId,requestedAttendeeId:requested,attended:true});
 if(!requested||!uuid.test(requested))return null;
 const [p,existing]=await Promise.all([
  ctx.db.from("study_session_participants").select("user_id").eq("study_session_id",ctx.sessionId).eq("user_id",requested).maybeSingle(),
  ctx.db.from("study_session_direct_contact").select("id").eq("session_id",ctx.sessionId).eq("host_id",ctx.hostId).eq("attendee_id",requested).limit(1)
 ]);
 if(p.error||existing.error)return null;
 return contactThread({userId:ctx.userId,hostId:ctx.hostId,requestedAttendeeId:requested,attended:!!p.data,existingThread:!!existing.data?.length});
}
export async function GET(request:NextRequest,{params}:{params:Promise<{sessionId:string}>}){
 const {sessionId}=await params;const ctx=await liveCommunicationContext(sessionId);
 if(!ctx)return reply({error:"Private contact unavailable."},403);
 if(request.nextUrl.searchParams.get("summary")==="unread"){
  // Count only incoming unread messages in the current verified host/attendee scope.
  let query=ctx.db.from("study_session_direct_contact").select("id",{count:"exact",head:true}).eq("session_id",sessionId).eq("host_id",ctx.hostId).neq("author_id",ctx.userId).is("read_at",null);
  if(!ctx.host)query=query.eq("attendee_id",ctx.userId);
  const {count,error}=await query;
  if(error||count===null)return reply({error:"Unread count unavailable."},503);
  return reply({unread:count});
 }
 const requested=request.nextUrl.searchParams.get("attendee");
 if(ctx.host&&!requested){
  const {data,error}=await ctx.db.from("study_session_direct_contact").select("attendee_id,author_id,read_at,created_at").eq("session_id",sessionId).eq("host_id",ctx.hostId).order("created_at",{ascending:false}).limit(500);
  if(error)return reply({error:"Could not load conversations."},503);
  const counts=new Map<string,number>();
  for(const row of data??[])counts.set(row.attendee_id,(counts.get(row.attendee_id)??0)+(row.author_id!==ctx.userId&&!row.read_at?1:0));
  const ids=[...counts.keys()];
  const names=ids.length?await ctx.db.from("profiles").select("id,full_name").in("id",ids):{data:[],error:null};
  if(names.error)return reply({error:"Could not load conversations."},503);
  const map=new Map((names.data??[]).map(p=>[p.id,p.full_name||"Member"]));
  return reply({host:true,threads:ids.map(id=>({id,name:map.get(id)||"Member",unread:counts.get(id)??0})),limited:(data?.length??0)===500});
 }
 const scope=await thread(ctx,requested);if(!scope)return reply({error:"Conversation unavailable."},403);
 const {data,error}=await ctx.db.from("study_session_direct_contact").select("id,author_id,body,created_at,read_at").eq("session_id",sessionId).eq("host_id",scope.hostId).eq("attendee_id",scope.attendeeId).order("created_at",{ascending:false}).order("id",{ascending:false}).limit(100);
 if(error)return reply({error:"Could not load conversation."},503);
 return reply({host:ctx.host,attendeeId:scope.attendeeId,messages:(data??[]).reverse().map(row=>({id:row.id,body:row.body,createdAt:row.created_at,mine:row.author_id===ctx.userId,unread:row.author_id!==ctx.userId&&!row.read_at}))});
}
export async function POST(request:NextRequest,{params}:{params:Promise<{sessionId:string}>}){
 const {sessionId}=await params;const ctx=await liveCommunicationContext(sessionId);
 if(!ctx)return reply({error:"Private contact unavailable."},403);
 const body=await request.json().catch(()=>null);
 const scope=await thread(ctx,typeof body?.attendeeId==="string"?body.attendeeId:null);
 if(!scope)return reply({error:"Conversation unavailable."},403);
 if(body?.action==="read"){
  const ids=Array.isArray(body.ids)?body.ids.filter((id:unknown)=>typeof id==="string"&&uuid.test(id)):null;
  if(!ids?.length||ids.length>100)return reply({error:"Invalid message selection."},400);
  const {error}=await ctx.db.from("study_session_direct_contact").update({read_at:new Date().toISOString()}).eq("session_id",sessionId).eq("host_id",scope.hostId).eq("attendee_id",scope.attendeeId).neq("author_id",ctx.userId).is("read_at",null).in("id",ids);
  return error?reply({error:"Could not mark as read."},503):reply({ok:true});
 }
 const message=cleanMeetingMessage(body?.body);if(!message)return reply({error:"Enter a message of 1–2000 characters."},400);
 const {error}=await ctx.db.from("study_session_direct_contact").insert({session_id:sessionId,host_id:scope.hostId,attendee_id:scope.attendeeId,author_id:ctx.userId,body:message});
 return error?reply({error:"Could not send private message."},503):reply({ok:true},201);
}
