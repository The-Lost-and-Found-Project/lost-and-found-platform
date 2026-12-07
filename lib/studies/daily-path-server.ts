import "server-only";
import {createAdminClient} from "@/lib/supabase/admin";
import {createClient} from "@/lib/supabase/server";
import {getUnlockedDailyPathDay} from "@/lib/daily-path-unlock";

// Authorization always uses the current verified account, not a caller-supplied user ID.
export async function readAssignedDailyPath(sessionId:string){
 const auth=await createClient();
 const {data:{user},error}=await auth.auth.getUser();
 if(error||!user)return null;
 const [profile,assignment,session]=await Promise.all([
  auth.from("profiles").select("is_active").eq("id",user.id).maybeSingle(),
  auth.from("study_session_participants").select("study_session_id").eq("study_session_id",sessionId).eq("user_id",user.id).maybeSingle(),
  auth.from("study_sessions").select("id,bible_study_id,scheduled_start,daily_path_released_at,status,group_id,facilitator_user_id,bible_studies(id,title,subtitle,is_published)").eq("id",sessionId).maybeSingle()
 ]);
 if(profile.error||assignment.error||session.error||profile.data?.is_active!==true||!assignment.data||!session.data||session.data.status==="cancelled"||!session.data.daily_path_released_at)return null;
 const study=Array.isArray(session.data.bible_studies)?session.data.bible_studies[0]:session.data.bible_studies;
 if(!study?.is_published||!session.data.bible_study_id)return null;
 const db=createAdminClient();
 const {data:raw,error:contentError}=await db.from("bible_studies").select("devotional_cards").eq("id",session.data.bible_study_id).eq("is_published",true).maybeSingle();
 if(contentError||!raw)return null;
 const cards=Array.isArray(raw.devotional_cards)?raw.devotional_cards:[];
 const total=Math.min(31,cards.length);
 const unlocked=getUnlockedDailyPathDay(session.data.daily_path_released_at,total);
 if(!unlocked)return null;
 // Only released days leave this helper. Never return future card content.
 return {session:session.data,study,total,unlocked,cards:cards.slice(0,unlocked)};
}
