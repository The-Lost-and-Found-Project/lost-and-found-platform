import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getEffectiveRole } from "@/lib/effective-role";
import { isConfiguredOwner } from "@/lib/owner-access";
import { createOutreachDraft, transitionOutreachDraft } from "@/lib/social-outreach/workflow.mjs";

export const dynamic = "force-dynamic";

const columns = "id,revision,status,content,created_by,updated_by,updated_at,approval";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const reply = (body: unknown, status = 200) => NextResponse.json(body, {
  status, headers: { "Cache-Control": "no-store" },
});

async function authorize() {
  // Feature is intentionally disabled until the reviewed schema is deployed.
  if (process.env.LFP_OUTREACH_DRAFTS_ENABLED !== "true") return null;
  const client = await createClient();
  const { data: { user }, error: authError } = await client.auth.getUser();
  if (authError || !user) return null;
  const { data: profile, error } = await client.from("profiles")
    .select("role,preview_role,is_active").eq("id", user.id).maybeSingle();
  if (error || profile?.is_active !== true ||
      getEffectiveRole(profile.role, profile.preview_role) !== "admin") return null;
  return { id: user.id, active: true, effectiveRole: "admin", canApprove: isConfiguredOwner(user) };
}

// Explicit mapping keeps actor identities and revisions on the server.
function fromRow(row: Record<string, unknown>) {
  return { id: row.id, revision: row.revision, status: row.status, content: row.content,
    createdBy: row.created_by, updatedBy: row.updated_by,
    updatedAt: row.updated_at, approval: row.approval };
}
function toRow(record: Record<string, unknown>) {
  return { id: record.id, revision: record.revision, status: record.status, content: record.content,
    created_by: record.createdBy, updated_by: record.updatedBy,
    updated_at: record.updatedAt, approval: record.approval };
}

export async function GET() {
  const actor = await authorize();
  if (!actor) return reply({ error: "unavailable" }, 403);
  const db = createAdminClient();
  const { data, error } = await db.from("outreach_drafts").select(columns)
    .order("updated_at", { ascending: false }).order("id").limit(100);
  if (error) return reply({ error: "storage_unavailable" }, 503);
  return reply({ records: (data ?? []).map(fromRow), canApprove: actor.canApprove });
}

export async function POST(request: Request) {
  const actor = await authorize();
  if (!actor) return reply({ error: "unavailable" }, 403);
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return reply({ error: "invalid_content_type" }, 415);
  }
  let body;
  try {
    const text = await request.text();
    if (text.length > 150000) return reply({ error: "request_too_large" }, 413);
    body = JSON.parse(text);
  } catch { return reply({ error: "invalid_json" }, 400); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return reply({ error: "invalid_request" }, 400);
  const db = createAdminClient();
  const now = new Date().toISOString();
  if (body.action === "create") {
    const result = createOutreachDraft({ id: randomUUID(), content: body.content, actor, now });
    if (!result.ok || !result.record) return reply({ error: result.reason }, 400);
    const { data, error } = await db.from("outreach_drafts").insert(toRow(result.record))
      .select(columns).single();
    if (error || !data) return reply({ error: "storage_unavailable" }, 503);
    return reply({ record: fromRow(data) }, 201);
  }
  if (!["edit", "submit", "approve", "request_changes"].includes(body.action) ||
      typeof body.id !== "string" || !uuid.test(body.id) ||
      !Number.isSafeInteger(body.expectedRevision) || body.expectedRevision < 1) {
    return reply({ error: "invalid_request" }, 400);
  }
  const { data: current, error: readError } = await db.from("outreach_drafts").select(columns)
    .eq("id", body.id).maybeSingle();
  if (readError) return reply({ error: "storage_unavailable" }, 503);
  if (!current) return reply({ error: "not_found" }, 404);
  const result = transitionOutreachDraft({ record: fromRow(current), expectedRevision: body.expectedRevision,
    action: body.action, content: body.content, actor, now });
  if (!result.ok || !result.record) return reply({ error: result.reason },
    result.reason === "stale_revision" ? 409 : result.reason === "approval_forbidden" ? 403 : 400);
  const { data, error } = await db.from("outreach_drafts").update(toRow(result.record))
    .eq("id", body.id).eq("revision", body.expectedRevision).select(columns).maybeSingle();
  if (error) return reply({ error: "storage_unavailable" }, 503);
  if (!data) return reply({ error: "stale_revision" }, 409);
  return reply({ record: fromRow(data) });
}
