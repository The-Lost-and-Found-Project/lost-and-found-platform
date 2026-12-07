import {NextRequest,NextResponse} from "next/server";
import {liveCommunicationContext,currentChatRoom} from "@/lib/lf-live/communication-access";
import {cleanMeetingMessage,roomMatches} from "@/lib/lf-live/communication-policy.mjs";
export const dynamic="force-dynamic";
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"no-store"}});
export async function GET(request:NextRequest,{params}:{params:Promise<{sessionId:string}>}){
 const {sessionId}=await params;const ctx=await liveCommunicationContext(sessionId);
 if(!ctx)return reply({error:"Meeting chat unavailable."},403);
 try{
  const roomId=await currentChatRoom(ctx);
  const expected=request.nextUrl.searchParams.get("room");
  if(!roomMatches(expected==="main"?null:expected??undefined,roomId))return reply({error:"Room changed. Reconnect before reading chat."},409);
  let query=ctx.db.from("study_session_room_chat").select("id,author_id,body,created_at").eq("session_id",sessionId).is("removed_at",null);
  query=roomId?query.eq("room_id",roomId):query.is("room_id",null);
  const {data,error}=await query.order("created_at",{ascending:false}).order("id",{ascending:false}).limit(100);
  if(error)throw Error("Chat unavailable");
  const ids=[...new Set((data??[]).map(row=>row.author_id))];
  const names=ids.length?await ctx.db.from("profiles").select("id,full_name").in("id",ids):{data:[],error:null};
  if(names.error)throw Error("Names unavailable");
  const byId=new Map((names.data??[]).map(p=>[p.id,p.full_name||"Member"]));
  return reply({roomId,host:ctx.host,messages:(data??[]).reverse().map(row=>({id:row.id,body:row.body,createdAt:row.created_at,mine:row.author_id===ctx.userId,name:byId.get(row.author_id)||"Member"}))});
 }catch{return reply({error:"Could not load room chat."},503);}
}
export async function POST(request:NextRequest,{params}:{params:Promise<{sessionId:string}>}){
 const {sessionId}=await params;const ctx=await liveCommunicationContext(sessionId);
 if(!ctx)return reply({error:"Meeting chat unavailable."},403);
 const body=await request.json().catch(()=>null);
 const message=cleanMeetingMessage(body?.body);
 if(!message)return reply({error:"Enter a message of 1–2000 characters."},400);
 try{
  const roomId=await currentChatRoom(ctx);
  if(!roomMatches(body?.roomId,roomId))return reply({error:"Room changed. Message not sent."},409);
  const {error}=await ctx.db.from("study_session_room_chat").insert({session_id:sessionId,room_id:roomId,author_id:ctx.userId,body:message});
  if(error)throw Error("Send failed");return reply({ok:true},201);
 }catch{return reply({error:"Could not send message."},503);}
}

export async function DELETE(request:NextRequest,{params}:{params:Promise<{sessionId:string}>}){
 const {sessionId}=await params;const ctx=await liveCommunicationContext(sessionId);
 if(!ctx?.host)return reply({error:"Only the host may moderate room chat."},403);
 const body=await request.json().catch(()=>null);
 if(typeof body?.id!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.id))return reply({error:"Invalid message."},400);
 try{
  const roomId=await currentChatRoom(ctx);
  if(!roomMatches(body.roomId,roomId))return reply({error:"Room changed. Message not removed."},409);
  let query=ctx.db.from("study_session_room_chat").update({removed_at:new Date().toISOString(),removed_by:ctx.userId}).eq("session_id",sessionId).eq("id",body.id).is("removed_at",null);
  query=roomId?query.eq("room_id",roomId):query.is("room_id",null);
  const {data,error}=await query.select("id").maybeSingle();
  if(error)return reply({error:"Could not remove message."},503);
  return data?reply({ok:true}):reply({error:"Message unavailable."},404);
 }catch{return reply({error:"Could not remove message."},503)}
}
