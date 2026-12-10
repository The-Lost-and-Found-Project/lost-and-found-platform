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
type MessageCursor={createdAt:string;id:string};
async function atomicOperation(ctx:CommunicationContext,action:"thread"|"inbox"|"unread"|"send"|"read_receipt",attendee:string|null=null,body:string|null=null,ids:string[]|null=null,cursor:MessageCursor|null=null){
 const {data,error}=await (ctx.db as any).rpc("live_direct_contact_operation",{
  p_session:ctx.sessionId,p_user:ctx.userId,p_expected_host:ctx.hostId,
  p_attendee:attendee,p_action:action,p_body:body,p_ids:ids,p_before_created_at:cursor?.createdAt??null,p_before_id:cursor?.id??null
 });
 if(error||!data||typeof data!=="object")return reply({error:"Private contact is unavailable."},503);
 const result=data as Record<string,unknown>,status=Number(result.status);
 if(!Number.isInteger(status)||status<200||status>599)return reply({error:"Private contact is unavailable."},503);
 const {status:_status,...payload}=result;
 if(status===403)return reply({error:"Conversation unavailable."},403);
 if(status===400)return reply({error:"Invalid private contact request."},400);
 return reply(payload,status);
}
export async function GET(request:NextRequest,{params}:{params:Promise<{sessionId:string}>}){
 const {sessionId}=await params;const ctx=await liveCommunicationContext(sessionId);
 if(!ctx)return reply({error:"Private contact unavailable."},403);
 if(process.env.LFP_LIVE_DIRECT_CONTACT_RPC_ENABLED==="true"){
  const summary=request.nextUrl.searchParams.get("summary")==="unread",attendee=request.nextUrl.searchParams.get("attendee");
  const beforeCreatedAt=request.nextUrl.searchParams.get("beforeCreatedAt"),beforeId=request.nextUrl.searchParams.get("beforeId");
  if((beforeCreatedAt===null)!==(beforeId===null)||beforeCreatedAt!==null&&(!Number.isFinite(Date.parse(beforeCreatedAt))||!uuid.test(beforeId??"")))return reply({error:"Invalid message cursor."},400);
  if(summary&&(beforeCreatedAt!==null||beforeId!==null))return reply({error:"A cursor is not valid for unread counts."},400);
  const cursor=beforeCreatedAt&&beforeId?{createdAt:new Date(beforeCreatedAt).toISOString(),id:beforeId}:null;
  return atomicOperation(ctx,summary?"unread":ctx.host&&!attendee?"inbox":"thread",attendee,null,null,cursor);
 }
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
 const beforeCreatedAt=request.nextUrl.searchParams.get("beforeCreatedAt"),beforeId=request.nextUrl.searchParams.get("beforeId");
 if((beforeCreatedAt===null)!==(beforeId===null)||beforeCreatedAt!==null&&(!Number.isFinite(Date.parse(beforeCreatedAt))||!uuid.test(beforeId??"")))return reply({error:"Invalid message cursor."},400);
 let messagesQuery=ctx.db.from("study_session_direct_contact").select("id,author_id,body,created_at,read_at").eq("session_id",sessionId).eq("host_id",scope.hostId).eq("attendee_id",scope.attendeeId);
 if(beforeCreatedAt&&beforeId)messagesQuery=messagesQuery.or(`created_at.lt.${new Date(beforeCreatedAt).toISOString()},and(created_at.eq.${new Date(beforeCreatedAt).toISOString()},id.lt.${beforeId})`);
 const {data,error}=await messagesQuery.order("created_at",{ascending:false}).order("id",{ascending:false}).limit(101);
 if(error)return reply({error:"Could not load conversation."},503);
 const page=(data??[]).slice(0,100),oldest=page.at(-1),hasMore=(data??[]).length>100;
 return reply({host:ctx.host,attendeeId:scope.attendeeId,messages:page.reverse().map(row=>({id:row.id,body:row.body,createdAt:row.created_at,mine:row.author_id===ctx.userId,unread:row.author_id!==ctx.userId&&!row.read_at})),hasMore,nextCursor:hasMore&&oldest?{createdAt:oldest.created_at,id:oldest.id}:null});
}
export async function POST(request:NextRequest,{params}:{params:Promise<{sessionId:string}>}){
 const {sessionId}=await params;const ctx=await liveCommunicationContext(sessionId);
 if(!ctx)return reply({error:"Private contact unavailable."},403);
 const body=await request.json().catch(()=>null);
 if(process.env.LFP_LIVE_DIRECT_CONTACT_RPC_ENABLED==="true"){
  if(!body||typeof body!=="object"||Array.isArray(body))return reply({error:"Invalid request."},400);
  if(body.action==="read"){
   const ids=Array.isArray(body.ids)?body.ids.filter((id:unknown)=>typeof id==="string"&&uuid.test(id)):[];
   if(!ids.length||ids.length>100)return reply({error:"Invalid message selection."},400);
   return atomicOperation(ctx,"read_receipt",typeof body.attendeeId==="string"?body.attendeeId:null,null,ids);
  }
  if(body.action!=="send")return reply({error:"Invalid request."},400);
  const message=cleanMeetingMessage(body.body);if(!message)return reply({error:"Enter a message of 1–2000 characters."},400);
  return atomicOperation(ctx,"send",typeof body.attendeeId==="string"?body.attendeeId:null,message);
 }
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
