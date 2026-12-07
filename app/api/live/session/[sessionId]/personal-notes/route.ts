import {communicationEnabled} from "@/lib/lf-live/communication-rollout";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isMeetingHost } from "@/lib/lf-live/meeting-host.mjs";
export const dynamic = "force-dynamic";
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{"Cache-Control":"no-store"}});
async function access(sessionId:string){
 if(!communicationEnabled(sessionId))return null;
 const auth=await createClient();
 const {data:{user},error:authError}=await auth.auth.getUser();
 if(authError||!user)return null;
 const db=createAdminClient();
 const [profile,session,presence]=await Promise.all([
  db.from("profiles").select("is_active").eq("id",user.id).maybeSingle(),
  db.from("study_sessions").select("id,facilitator_user_id,created_by,status").eq("id",sessionId).maybeSingle(),
  db.from("study_session_live_presence").select("user_id").eq("session_id",sessionId).eq("user_id",user.id).maybeSingle()
 ]);
 if(profile.error||session.error||presence.error||profile.data?.is_active!==true||!session.data||session.data.status==="cancelled")return null;
 if(!presence.data&&!isMeetingHost(session.data,user.id))return null;
 return {db,userId:user.id};
}
export async function GET(_request:NextRequest,{params}:{params:Promise<{sessionId:string}>}){
 const {sessionId}=await params;const ctx=await access(sessionId);
 if(!ctx)return reply({error:"Notes unavailable."},403);
 const {data,error}=await ctx.db.from("study_session_personal_notes").select("body,revision,updated_at").eq("session_id",sessionId).eq("user_id",ctx.userId).maybeSingle();
 if(error)return reply({error:"Could not load notes."},503);
 return reply({note:data??{body:"",revision:0,updated_at:null}});
}
export async function PUT(request:NextRequest,{params}:{params:Promise<{sessionId:string}>}){
 const {sessionId}=await params;const ctx=await access(sessionId);
 if(!ctx)return reply({error:"Notes unavailable."},403);
 const body=await request.json().catch(()=>null);
 if(typeof body?.body!=="string"||body.body.length>20000||!Number.isSafeInteger(body.revision)||body.revision<0||body.revision>=2147483647)return reply({error:"Invalid note."},400);
 const next={body:body.body,revision:body.revision+1,updated_at:new Date().toISOString()};
 const table=ctx.db.from("study_session_personal_notes");
 const result=body.revision===0
  ?await table.insert({...next,session_id:sessionId,user_id:ctx.userId}).select("body,revision,updated_at").single()
  :await table.update(next).eq("session_id",sessionId).eq("user_id",ctx.userId).eq("revision",body.revision).select("body,revision,updated_at").maybeSingle();
 if(result.error?.code==="23505"||(!result.error&&!result.data))return reply({error:"Notes changed in another window. Copy your unsaved text before reloading."},409);
 if(result.error)return reply({error:"Could not save notes."},503);
 return reply({note:result.data});
}
