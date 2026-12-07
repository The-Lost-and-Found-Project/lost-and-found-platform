import { getEffectiveRole } from "@/lib/effective-role";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest) {
  let requestId = "";
  try {
    const body = await request.json();
    requestId = typeof body?.requestId === "string" ? body.requestId : "";
  } catch {
    return NextResponse.json({ error: "A valid prayer request is required." }, { status: 400 });
  }
  if (!UUID_PATTERN.test(requestId)) {
    return NextResponse.json({ error: "A valid prayer request is required." }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not authenticated." }, { status: 401 });

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, preview_role, is_active")
    .eq("id", user.id)
    .maybeSingle();
  if (profileError) return NextResponse.json({ error: "Unable to verify administrator access." }, { status: 500 });
  if (profile?.is_active !== true || getEffectiveRole(profile.role, profile.preview_role) !== "admin") {
    return NextResponse.json({ error: "Admins only." }, { status: 403 });
  }

  const admin = createAdminClient();
  const { data, error } = await admin.rpc("admin_delete_prayer_request_with_audit", {
    p_request_id: requestId,
    p_actor_user_id: user.id,
  });
  if (error) {
    const status = error.code === "42501" ? 403 : 500;
    if (status === 500) console.error("Audited prayer request delete failed", { code: error.code, message: error.message });
    return NextResponse.json({ error: status === 403 ? "Admins only." : "The request could not be removed." }, { status });
  }
  if (data !== true) return NextResponse.json({ error: "Prayer request not found." }, { status: 404 });
  return NextResponse.json({ success: true, audited: true });
}
