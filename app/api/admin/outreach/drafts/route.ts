import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getEffectiveRole } from "@/lib/effective-role";
import { isConfiguredOwner } from "@/lib/owner-access";
import { mayReadLibraryArtwork } from "@/lib/social-outreach/artwork-library.mjs";
import { artworkActor, artworkColumns, artworkId, readArtworkRow, sameOriginArtworkWrite } from "@/lib/social-outreach/artwork-server";
import { buildManualHandoff } from "@/lib/social-outreach/manual-handoff.mjs";
import { createOutreachDraft, transitionOutreachDraft } from "@/lib/social-outreach/workflow.mjs";

import { artworkOutreachAllowed, outreachAllowed, outreachAvailable } from "@/lib/social-outreach/access.mjs";

export const dynamic = "force-dynamic";

const columns = "id,revision,status,content,created_by,updated_by,updated_at,approval";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const reply = (body: unknown, status = 200) => NextResponse.json(body, {
  status, headers: { "Cache-Control": "private, no-store" },
});

async function authorize() {
  // Feature is intentionally disabled until the reviewed schema is deployed.
  if (!outreachAvailable(process.env.LFP_OUTREACH_DRAFTS_ENABLED)) return null;
  const client = await createClient();
  const { data: { user }, error: authError } = await client.auth.getUser();
  if (authError || !user || !outreachAllowed(process.env.LFP_OUTREACH_DRAFTS_ENABLED, user)) return null;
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

export async function GET(request: Request) {
  const actor = await authorize();
  if (!actor) return reply({ error: "unavailable" }, 403);
  const db = createAdminClient();
  const params=new URL(request.url).searchParams;
  if (params.has("handoff")) {
    const id=params.get("handoff")??"";
    const rawRevision=params.get("revision")??"";
    const revision=Number(rawRevision);
    if (!uuid.test(id)||!/^\d{1,16}$/.test(rawRevision)||!Number.isSafeInteger(revision)||revision<1||
        params.getAll("handoff").length!==1||params.getAll("revision").length!==1) return reply({error:"invalid_request"},400);
    const {data,error}=await db.from("outreach_drafts").select(columns).eq("id",id).maybeSingle();
    if(error)return reply({error:"storage_unavailable"},503);
    const handoff=buildManualHandoff(data?fromRow(data):null,revision);
    if("reason" in handoff)return reply({error:handoff.reason},409);
    const {selection,visualNeedsReview,destinations,approvedAt}=handoff;
    let artworkPath:null|string=null;
    if(selection){
      const artworkUser=await artworkActor();
      if(!artworkUser||artworkUser.id!==actor.id)return reply({error:"artwork_not_available"},409);
      const {data:artwork,error:assetError}=await db.from("outreach_artwork").select(artworkColumns)
        .eq("id",selection.id).maybeSingle();
      if(assetError)return reply({error:"storage_unavailable"},503);
      if(!artwork||artwork.sha256!==selection.sha256||
        !mayReadLibraryArtwork({actor:artworkUser,asset:readArtworkRow(artwork)}))return reply({error:"artwork_not_available"},409);
      artworkPath=`/api/outreach/artwork/${selection.id}?download=1`;
    }
    return reply({revision,approvedAt,destinations,artworkPath,visualNeedsReview});
  }
  const { data, error } = await db.from("outreach_drafts").select(columns)
    .order("updated_at", { ascending: false }).order("id").limit(100);
  if (error) return reply({ error: "storage_unavailable" }, 503);
  return reply({ records: (data ?? []).map(fromRow), canApprove: actor.canApprove });
}

export async function POST(request: Request) {
  const actor = await authorize();
  if (!actor) return reply({ error: "unavailable" }, 403);
  if (!sameOriginArtworkWrite(request)) return reply({ error: "unavailable" }, 403);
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
  // Media metadata must eventually be generated by an authorized storage resolver,
  // not accepted from a client. Uploads are not implemented yet.
  if ((body.action === "create" || body.action === "edit") && body.content?.media !== undefined) {
    return reply({ error: "media_upload_not_enabled" }, 400);
  }
  if ((body.action === "create" || body.action === "edit") && body.content?.scheduledAt !== null) {
    return reply({ error: "scheduling_not_enabled" }, 400);
  }
  const db = createAdminClient();
  const now = new Date().toISOString();
  // A client can choose an ID, but only authoritative approved storage metadata
  // can enter the immutable draft approval snapshot.
  async function getArtwork(id: unknown) {
    if (!artworkOutreachAllowed({id: actor?.id}) || typeof id !== "string" || !artworkId.test(id)) return null;
    const { data, error } = await db.from("outreach_artwork").select(artworkColumns).eq("id",id).maybeSingle();
    if (error || !data || !mayReadLibraryArtwork({
      actor:{authenticated:true,active:actor?.active===true},asset:readArtworkRow(data),
    })) return null;
    return {id:data.id,sha256:data.sha256};
  }
  if (body.action === "create" || body.action === "edit") {
    if (body.content?.artwork !== undefined) return reply({ error:"invalid_artwork" },400);
    if (body.artworkId !== null && body.artworkId !== undefined) {
      const artwork=await getArtwork(body.artworkId);
      if (!artwork || !body.content || typeof body.content !== "object") return reply({error:"artwork_not_available"},409);
      body.content={...body.content,artwork};
    }
  }
  if (body.action === "create") {
    const result = createOutreachDraft({ id: randomUUID(), content: body.content, actor, now });
    if ("reason" in result) return reply({ error: result.reason }, 400);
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
  if ((body.action==="submit" || body.action==="approve") && current.content?.artwork) {
    const asset=await getArtwork(current.content.artwork.id);
    if (!asset || asset.sha256!==current.content.artwork.sha256) return reply({error:"artwork_not_available"},409);
  }
  const result = transitionOutreachDraft({ record: fromRow(current), expectedRevision: body.expectedRevision,
    action: body.action, content: body.content, actor, now });
  if ("reason" in result) return reply({ error: result.reason },
    result.reason === "stale_revision" ? 409 : result.reason === "approval_forbidden" ? 403 : 400);
  const { data, error } = await db.from("outreach_drafts").update(toRow(result.record))
    .eq("id", body.id).eq("revision", body.expectedRevision).select(columns).maybeSingle();
  if (error) return reply({ error: "storage_unavailable" }, 503);
  if (!data) return reply({ error: "stale_revision" }, 409);
  return reply({ record: fromRow(data) });
}
