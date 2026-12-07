import { getEffectiveRole } from "@/lib/effective-role";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ALLOWED_FIELDS = ["status", "answered", "moderation_status", "flagged", "is_public", "is_anonymous"];
const ALLOWED_STATUSES = ["Submitted", "Reviewed", "Resolved", "Closed", "Escalated", "Withdrawn"];
const ALLOWED_MODERATION = ["approved", "pending", "rejected"];

export async function POST(request: NextRequest) {
  let body: { requestId?: unknown; changes?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Please review the request and try again." }, { status: 400 });
  }

  const requestId = typeof body?.requestId === "string" ? body.requestId : "";
  const changes = body?.changes;
  if (!UUID_PATTERN.test(requestId) || !changes || typeof changes !== "object" || Array.isArray(changes)) {
    return NextResponse.json({ error: "A valid request and changes are required." }, { status: 400 });
  }

  const changeSet = changes as Record<string, unknown>;
  const keys = Object.keys(changeSet);
  if (!keys.length || keys.some((key) => !ALLOWED_FIELDS.includes(key))) {
    return NextResponse.json({ error: "Only audited workflow fields can be changed here." }, { status: 400 });
  }
  if (changeSet.status !== undefined && (typeof changeSet.status !== "string" || !ALLOWED_STATUSES.includes(changeSet.status))) {
    return NextResponse.json({ error: "Invalid prayer workflow status." }, { status: 400 });
  }
  if (changeSet.moderation_status !== undefined && (typeof changeSet.moderation_status !== "string" || !ALLOWED_MODERATION.includes(changeSet.moderation_status))) {
    return NextResponse.json({ error: "Invalid review decision." }, { status: 400 });
  }
  if (keys.some((key) => ["answered", "flagged", "is_public", "is_anonymous"].includes(key) && typeof changeSet[key] !== "boolean")) {
    return NextResponse.json({ error: "Workflow switches must be true or false." }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not authenticated." }, { status: 401 });

  const { data: callerProfile, error: profileError } = await supabase
    .from("profiles")
    .select("role, preview_role, is_active")
    .eq("id", user.id)
    .maybeSingle();
  if (profileError) return NextResponse.json({ error: "Unable to verify administrator access." }, { status: 500 });
  if (callerProfile?.is_active !== true || getEffectiveRole(callerProfile.role, callerProfile.preview_role) !== "admin") {
    return NextResponse.json({ error: "Admins only." }, { status: 403 });
  }

  const admin = createAdminClient();
  const { data, error } = await admin.rpc("admin_update_prayer_request_with_audit", {
    p_request_id: requestId,
    p_actor_user_id: user.id,
    p_changes: changeSet,
  });
  if (error) {
    const status = error.code === "P0002" ? 404 : error.code === "42501" ? 403 : error.code === "22023" ? 400 : 500;
    if (status === 500) console.error("Audited prayer request update failed", { code: error.code, message: error.message });
    return NextResponse.json({ error: status === 404 ? "Prayer request not found." : status === 403 ? "Admins only." : status === 400 ? "The requested workflow change is invalid." : "The request could not be updated." }, { status });
  }

  return NextResponse.json(data);
}
