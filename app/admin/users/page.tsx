import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import AdminUsersClient from "@/components/AdminUsersClient";
import { getEffectiveRole } from "@/lib/effective-role";

export default async function AdminUsersPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){ const params=await searchParams; const initialQuery=typeof params.q==="string"?params.q:"";
 const supabase=await createClient();const{data:{user}}=await supabase.auth.getUser();if(!user)redirect("/login?next=%2Fadmin%2Fusers");
 const{data:profile}=await supabase.from("profiles").select("role,preview_role,is_active").eq("id",user.id).single();const effectiveRole=getEffectiveRole(profile?.role,profile?.preview_role);if(profile?.is_active!==true||effectiveRole!=="admin")redirect("/dashboard");
 const db=createAdminClient();const[{data:users},{data:supervision}]=await Promise.all([db.from("profiles").select("id,full_name,email,role,is_active,created_at").order("created_at",{ascending:false}),db.from("facilitator_supervision").select("supervisor_user_id,facilitator_user_id")]);
 return <AdminUsersClient users={users??[]} currentUserId={user.id} supervision={supervision??[]} initialQuery={initialQuery}/>;
}
