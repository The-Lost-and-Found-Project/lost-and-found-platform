import {communicationEnabled} from "@/lib/lf-live/communication-rollout";
import {createClient} from "@/lib/supabase/server";
import {createAdminClient} from "@/lib/supabase/admin";
export async function liveCommunicationContext(sessionId:string){
 if(!communicationEnabled(sessionId))return null;
 const auth=await createClient();const {data:{user},error}=await auth.auth.getUser();
 if(error||!user)return null;
 const db=createAdminClient();
 const [profile,session,presence]=await Promise.all([
  db.from("profiles").select("is_active,full_name").eq("id",user.id).maybeSingle(),
  db.from("study_sessions").select("id,facilitator_user_id,created_by,status,live_ended_at").eq("id",sessionId).maybeSingle(),
  db.from("study_session_live_presence").select("user_id,last_seen_at,left_at").eq("session_id",sessionId).eq("user_id",user.id).maybeSingle()
 ]);
 if(profile.error||session.error||presence.error||profile.data?.is_active!==true||!session.data||session.data.live_ended_at||session.data.status!=="live"||!presence.data||presence.data.left_at||Date.parse(presence.data.last_seen_at)<Date.now()-120000)return null;
 const hostId=session.data.facilitator_user_id??session.data.created_by;
 if(!hostId)return null;
 const host=user.id===hostId;
 if(!host){
  const participant=await db.from("study_session_participants").select("user_id").eq("study_session_id",sessionId).eq("user_id",user.id).maybeSingle();
  if(participant.error||!participant.data)return null;
 }
 return {db,userId:user.id,hostId,host,sessionId};
}
export type CommunicationContext=NonNullable<Awaited<ReturnType<typeof liveCommunicationContext>>>;
export async function currentChatRoom(ctx:CommunicationContext){
 const assignment=await ctx.db.from("study_session_breakout_assignments").select("room_id").eq("session_id",ctx.sessionId).eq("user_id",ctx.userId).maybeSingle();
 if(assignment.error)throw Error("Room assignment unavailable");
 if(!assignment.data?.room_id)return null;
 const room=await ctx.db.from("study_session_breakout_rooms").select("id").eq("session_id",ctx.sessionId).eq("id",assignment.data.room_id).eq("is_active",true).maybeSingle();
 if(room.error)throw Error("Room unavailable");
 return room.data?.id??null;
}
