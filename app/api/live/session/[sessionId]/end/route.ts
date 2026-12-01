import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getEffectiveRole } from "@/lib/effective-role";
import { closeDailyRoom } from "@/lib/lf-live/daily";

export async function POST(_request:Request,{params}:{params:Promise<{sessionId:string}>}){
 const{sessionId}=await params;const s=await createClient();const{data:{user}}=await s.auth.getUser();if(!user)return NextResponse.json({error:"Not signed in"},{status:401});const db=createAdminClient();
 const[{data:p},{data:ss}]=await Promise.all([db.from("profiles").select("role,preview_role").eq("id",user.id).maybeSingle(),db.from("study_sessions").select("id,bible_study_id,facilitator_user_id,created_by,live_started_at,live_ended_at,live_room_name").eq("id",sessionId).maybeSingle()]);
 if(!ss)return NextResponse.json({error:"Not found"},{status:404});const role=getEffectiveRole(p?.role,p?.preview_role);const facilitator=role==="admin"||ss.facilitator_user_id===user.id||(!ss.facilitator_user_id&&ss.created_by===user.id);if(!facilitator)return NextResponse.json({error:"Facilitator access required"},{status:403});if(ss.live_ended_at)return NextResponse.json({ok:true,alreadyEnded:true});
 const now=new Date();const[{data:presence},{data:breakoutRooms}]=await Promise.all([db.from("study_session_live_presence").select("joined_at,last_seen_at,left_at").eq("session_id",sessionId),db.from("study_session_breakout_rooms").select("daily_room_name").eq("session_id",sessionId).eq("is_active",true)]);let participantMinutes=0;for(const row of presence||[]){const start=new Date(row.joined_at).getTime();const end=new Date(row.left_at||row.last_seen_at||now.toISOString()).getTime();if(Number.isFinite(start)&&Number.isFinite(end)&&end>start)participantMinutes+=Math.ceil((end-start)/60000);}const ended=now.toISOString();
 const{error}=await db.from("study_sessions").update({live_ended_at:ended,live_participant_minutes:participantMinutes,status:"completed",ended_at:ended,updated_at:ended}).eq("id",sessionId);if(error)return NextResponse.json({error:error.message},{status:500});
 let roomClosed=true;if(ss.live_room_name){try{await closeDailyRoom(ss.live_room_name)}catch{roomClosed=false}}let breakoutRoomsClosed=0;for(const room of breakoutRooms||[]){try{await closeDailyRoom(room.daily_room_name);breakoutRoomsClosed+=1}catch{roomClosed=false}}await db.from("study_session_breakout_assignments").update({room_id:null,assigned_by:user.id,updated_at:ended}).eq("session_id",sessionId);await db.from("study_session_breakout_rooms").update({is_active:false,allow_self_select:false}).eq("session_id",sessionId).eq("is_active",true);
 return NextResponse.json({ok:true,participantMinutes,roomClosed,breakoutRoomsClosed});
}
