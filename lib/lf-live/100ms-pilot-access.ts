import "server-only";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { pilotAccess, pilotWindow } from "./100ms-pilot-policy.mjs";

export async function getPilotAccess() {
  if (!pilotWindow(process.env)) return null;
  const {data:{user}} = await (await createClient()).auth.getUser();
  if (!user) return null;
  const access = pilotAccess(process.env, user.id);
  if (!access) return null;
  const {data:profile,error} = await createAdminClient().from("profiles").select("is_active").eq("id",user.id).maybeSingle();
  if (error || !profile?.is_active) return null;
  // Avoid publishing real names or email addresses to this pilot.
  return { ...access, userId:user.id, displayName:access.host ? "Pilot facilitator" : "Pilot tester" };
}
