import {NextRequest,NextResponse} from "next/server";
import {liveCommunicationContext,type CommunicationContext} from "@/lib/lf-live/communication-access";
import {cleanMeetingMessage} from "@/lib/lf-live/communication-policy.mjs";
export const dynamic="force-dynamic";
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"no-store"}});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const validRoom=(room:unknown):room is string|null=>room===null||(typeof room==="string"&&uuid.test(room));
type MessageCursor={createdAt:string;id:string};
async function operate(ctx:CommunicationContext,room:string|null,action:"read"|"send"|"remove",body:string|null=null,messageId:string|null=null,cursor:MessageCursor|null=null){
 const {data,error}=await ctx.db.rpc("live_room_chat_operation",{p_session:ctx.sessionId,p_user:ctx.userId,p_room:room,p_action:action,p_body:body,p_message:messageId,p_before_created_at:cursor?.createdAt??null,p_before_id:cursor?.id??null});
 if(error||!data)return reply({error:"Room chat unavailable."},503);
 const status=Number(data.status);
 if(status===403)return reply({error:"Meeting chat access denied."},403);
 if(status===409)return reply({error:"Room changed. Reconnect before continuing."},409);
 if(status===404)return reply({error:"Message unavailable."},404);
 if(status===400)return reply({error:"Invalid chat operation."},400);
 if(status!==200&&status!==201)return reply({error:"Room chat unavailable."},503);
 return reply(data,status);
}
export async function GET(request:NextRequest,{params}:{params:Promise<{sessionId:string}>}){
 const {sessionId}=await params;const ctx=await liveCommunicationContext(sessionId);
 if(!ctx)return reply({error:"Meeting chat unavailable."},403);
 const expected=request.nextUrl.searchParams.get("room");
 if(expected===null)return reply({error:"Room required."},400);
 const room=expected==="main"?null:expected;
 if(!validRoom(room))return reply({error:"Invalid room."},400);
 const beforeCreatedAt=request.nextUrl.searchParams.get("beforeCreatedAt"),beforeId=request.nextUrl.searchParams.get("beforeId");
 if((beforeCreatedAt===null)!==(beforeId===null)||beforeCreatedAt!==null&&(!Number.isFinite(Date.parse(beforeCreatedAt))||!uuid.test(beforeId??"")))return reply({error:"Invalid message cursor."},400);
 const cursor=beforeCreatedAt&&beforeId?{createdAt:new Date(beforeCreatedAt).toISOString(),id:beforeId}:null;
 return operate(ctx,room,"read",null,null,cursor);
}
export async function POST(request:NextRequest,{params}:{params:Promise<{sessionId:string}>}){
 const {sessionId}=await params;const ctx=await liveCommunicationContext(sessionId);
 if(!ctx)return reply({error:"Meeting chat unavailable."},403);
 const body=await request.json().catch(()=>null);
 const message=cleanMeetingMessage(body?.body);
 if(!message||!validRoom(body?.roomId))return reply({error:"Invalid room or message."},400);
 return operate(ctx,body.roomId,"send",message);
}
export async function DELETE(request:NextRequest,{params}:{params:Promise<{sessionId:string}>}){
 const {sessionId}=await params;const ctx=await liveCommunicationContext(sessionId);
 if(!ctx?.host)return reply({error:"Only the host may moderate room chat."},403);
 const body=await request.json().catch(()=>null);
 if(typeof body?.id!=="string"||!uuid.test(body.id)||!validRoom(body.roomId))return reply({error:"Invalid message or room."},400);
 return operate(ctx,body.roomId,"remove",null,body.id);
}
