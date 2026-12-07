import { NextRequest,NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getEffectiveRole } from "@/lib/effective-role";
import { isMeetingHost } from "@/lib/lf-live/meeting-host.mjs";
import { createDailyMeetingToken,ensureDailyBreakoutRoom,ensureDailyRoom,isDailyConfigured } from "@/lib/lf-live/daily";
import { facilitatorSlides,participantSlides } from "@/lib/studies/live-content";

export const dynamic="force-dynamic";

export async function POST(_request:NextRequest,{params}:{params:Promise<{sessionId:string}>}){
 try{
  const{sessionId}=await params;const s=await createClient();const{data:{user}}=await s.auth.getUser();if(!user)return NextResponse.json({error:"Not signed in"},{status:401});
  const db=createAdminClient();const[{data:profile},{data:session},{data:participant}]=await Promise.all([
   db.from("profiles").select("full_name,email,role,preview_role,is_active").eq("id",user.id).maybeSingle(),
   db.from("study_sessions").select("id,bible_study_id,meeting_type,meeting_title,group_id,facilitator_user_id,created_by,status,live_provider,live_room_name,live_started_at,live_ended_at,bible_studies(title,subtitle,slides)").eq("id",sessionId).maybeSingle(),
   db.from("study_session_participants").select("study_session_id").eq("study_session_id",sessionId).eq("user_id",user.id).maybeSingle()
  ]);
  if(!profile?.is_active)return NextResponse.json({error:"Your L&F account is not active."},{status:403});if(!session)return NextResponse.json({error:"Live study not found."},{status:404});if(session.status==="completed"||session.status==="cancelled"||session.live_ended_at)return NextResponse.json({error:"This live study has ended."},{status:410});
  const role=getEffectiveRole(profile.role,profile.preview_role);let supervisor=false;if(role==="supervisor"&&session.facilitator_user_id){const{data}=await db.from("facilitator_supervision").select("facilitator_user_id").eq("supervisor_user_id",user.id).eq("facilitator_user_id",session.facilitator_user_id).maybeSingle();supervisor=Boolean(data);}
  const host=isMeetingHost(session,user.id);const facilitator=role==="admin"||host;if(!participant&&!facilitator&&!supervisor)return NextResponse.json({error:"You are not assigned to this live study."},{status:403});
  const{data:breakoutAssignment}=await db.from("study_session_breakout_assignments").select("room_id").eq("session_id",sessionId).eq("user_id",user.id).maybeSingle();
  let breakoutRoom:null|{id:string;daily_room_name:string}=null;
  if(breakoutAssignment?.room_id){const{data}=await db.from("study_session_breakout_rooms").select("id,daily_room_name").eq("session_id",sessionId).eq("id",breakoutAssignment.room_id).eq("is_active",true).maybeSingle();breakoutRoom=data;}
  const study:any=Array.isArray((session as any).bible_studies)?(session as any).bible_studies[0]:(session as any).bible_studies;
  // Supervisors can observe the room, but private teaching material remains facilitator/admin-only.
  const slides=host?facilitatorSlides(study?.slides):participantSlides(study?.slides);
  const title=study?.title||session.meeting_title||"L&F Live meeting";
  const meetingType=session.bible_study_id?"study":session.meeting_type||"general";
  if(!isDailyConfigured())return NextResponse.json({configured:false,sessionId,studyId:session.bible_study_id||undefined,meetingType,title,subtitle:study?.subtitle||null,slides,facilitator,supervisor,host,message:"L&F Live is built and waiting for the Daily API key. Google Meet remains available as fallback."});
  const room=breakoutRoom?await ensureDailyBreakoutRoom(sessionId,breakoutRoom.id,breakoutRoom.daily_room_name):await ensureDailyRoom(sessionId,session.live_provider==="daily"?session.live_room_name:null);if(!breakoutRoom&&(session.live_provider!=="daily"||session.live_room_name!==room.name)){await db.from("study_sessions").update({live_provider:"daily",live_room_name:room.name,updated_at:new Date().toISOString()}).eq("id",sessionId);}if(breakoutRoom&&breakoutRoom.daily_room_name!==room.name){await db.from("study_session_breakout_rooms").update({daily_room_name:room.name}).eq("session_id",sessionId).eq("id",breakoutRoom.id);}
  const token=await createDailyMeetingToken({roomName:room.name,userId:user.id,userName:profile.full_name||profile.email||"L&F member",owner:host});
  return NextResponse.json({configured:true,sessionId,studyId:session.bible_study_id||undefined,meetingType,roomUrl:room.url,roomId:breakoutRoom?.id||null,token,title,subtitle:study?.subtitle||null,slides,facilitator,supervisor,host});
 }catch(error){console.error("L&F Live join failed",error);return NextResponse.json({error:error instanceof Error?error.message:"Unable to join L&F Live."},{status:500});}
}
