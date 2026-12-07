import "server-only";
import {createClient} from "@/lib/supabase/server";
import {createAdminClient} from "@/lib/supabase/admin";

export type AvailableRecap={session_id:string;published_at:string;revision:number};
export async function readAvailableRecaps():Promise<AvailableRecap[]>{
 if(process.env.LFP_LIVE_COMMUNICATION_ENABLED!=="true")return [];
 const auth=await createClient();const {data:{user},error}=await auth.auth.getUser();
 if(error||!user)return [];
 const {data,error:readError}=await createAdminClient().rpc("live_available_recaps",{p_user:user.id});
 if(readError||!Array.isArray(data))return [];
 return data.filter((row):row is AvailableRecap=>typeof row.session_id==="string"&&typeof row.published_at==="string"&&Number.isSafeInteger(row.revision));
}
