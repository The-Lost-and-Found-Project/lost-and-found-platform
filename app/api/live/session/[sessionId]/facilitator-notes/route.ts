import { NextRequest,NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getEffectiveRole } from "@/lib/effective-role";

const MAX_NOTE_LENGTH=20000;
const MAX_SLIDE_KEY_LENGTH=160;

async function facilitatorAccess(sessionId:string){
 const auth=await createClient();
 const{data:{user}}=await auth.auth.getUser();
 if(!user)return{error:NextResponse.json({error:"Not signed in"},{status:401})} as const;
 const db=createAdminClient();
 const[{data:profile},{data:session}]=await Promise.all([
  db.from("profiles").select("role,preview_role,is_active").eq("id",user.id).maybeSingle(),
  db.from("study_sessions").select("id,facilitator_user_id,created_by,status,live_ended_at").eq("id",sessionId).maybeSingle()
 ]);
 if(!profile?.is_active)return{error:NextResponse.json({error:"Your L&F account is not active."},{status:403})} as const;
 if(!session)return{error:NextResponse.json({error:"Study session not found."},{status:404})} as const;
 const role=getEffectiveRole(profile.role,profile.preview_role);
 const facilitator=role==="admin"||session.facilitator_user_id===user.id||(!session.facilitator_user_id&&session.created_by===user.id);
 if(!facilitator)return{error:NextResponse.json({error:"Facilitator access required."},{status:403})} as const;
 return{db,user,session} as const;
}

function readSlideKey(value:unknown){
 if(typeof value!=="string")return null;
 const key=value.trim();
 return key.length>0&&key.length<=MAX_SLIDE_KEY_LENGTH?key:null;
}

export async function GET(request:NextRequest,{params}:{params:Promise<{sessionId:string}>}){
 const{sessionId}=await params;
 const ctx=await facilitatorAccess(sessionId);
 if("error" in ctx)return ctx.error;
 const slideKey=readSlideKey(request.nextUrl.searchParams.get("slideKey"));
 if(!slideKey)return NextResponse.json({error:"A valid slide key is required."},{status:400});
 const{data,error}=await ctx.db.from("study_session_facilitator_notes").select("body,updated_at").eq("session_id",sessionId).eq("user_id",ctx.user.id).eq("slide_key",slideKey).maybeSingle();
 if(error)return NextResponse.json({error:"Could not load private teaching notes."},{status:500});
 return NextResponse.json({body:data?.body||"",updatedAt:data?.updated_at||null},{headers:{"Cache-Control":"no-store"}});
}

export async function PUT(request:NextRequest,{params}:{params:Promise<{sessionId:string}>}){
 const{sessionId}=await params;
 const ctx=await facilitatorAccess(sessionId);
 if("error" in ctx)return ctx.error;
 if(ctx.session.status==="completed"||ctx.session.status==="cancelled"||ctx.session.live_ended_at)return NextResponse.json({error:"This live study has ended. Notes are read-only."},{status:410});
 const body=await request.json().catch(()=>null);
 const slideKey=readSlideKey(body?.slideKey);
 if(!slideKey||typeof body?.body!=="string")return NextResponse.json({error:"A valid slide key and note are required."},{status:400});
 if(body.body.length>MAX_NOTE_LENGTH)return NextResponse.json({error:`Notes must be ${MAX_NOTE_LENGTH.toLocaleString()} characters or fewer.`},{status:413});
 const now=new Date().toISOString();
 const{error}=await ctx.db.from("study_session_facilitator_notes").upsert({session_id:sessionId,user_id:ctx.user.id,slide_key:slideKey,body:body.body,updated_at:now},{onConflict:"session_id,user_id,slide_key"});
 if(error)return NextResponse.json({error:"Could not save private teaching notes."},{status:500});
 return NextResponse.json({ok:true,updatedAt:now});
}
