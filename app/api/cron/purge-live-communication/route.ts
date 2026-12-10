import {NextRequest,NextResponse} from "next/server";
import {createAdminClient} from "@/lib/supabase/admin";

export const dynamic="force-dynamic";
export const maxDuration=60;

export async function GET(request:NextRequest){
 const cronSecret = process.env.CRON_SECRET;
 const authHeader = request.headers.get("authorization");
 if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) return NextResponse.json({error:"Unauthorized"},{status:401});
 if(process.env.LFP_LIVE_COMMUNICATION_RETENTION_ENABLED!=="true")return NextResponse.json({success:true,skipped:true,reason:"Retention cleanup is disabled."},{headers:{"Cache-Control":"no-store"}});
 try{
  const admin=createAdminClient();
  const {data,error}=await admin.rpc("purge_live_communication_after_retention");
  if(error)throw error;
  return NextResponse.json({success:true,...(data&&typeof data==="object"?data:{result:data})},{headers:{"Cache-Control":"no-store"}});
 }catch(error){
  console.error("purge-live-communication error:",error);
  return NextResponse.json({error:"Could not complete live communication cleanup."},{status:500,headers:{"Cache-Control":"no-store"}});
 }
}
