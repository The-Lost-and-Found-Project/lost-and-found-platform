import { checkArtworkAgePilot } from "@/lib/account/lfp-artwork-age-pilot";
import { createClient } from "@/lib/supabase/server";
import { getEffectiveRole } from "@/lib/effective-role";
import { isConfiguredOwner } from "@/lib/owner-access";
import { mayReviewArtwork } from "./artwork-library.mjs";

import { outreachAllowed, outreachAvailable } from "./access.mjs";

export const artworkColumns = "id,sha256,mime,bytes,width,height,title,alt_text,category,status,rights_confirmed,created_by,approved_by,approved_at";
export const artworkId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

async function artworkIdentity() {
  if (!outreachAvailable(process.env.LFP_OUTREACH_ARTWORK_ENABLED)) return null;
  const client = await createClient();
  const { data: { user }, error: authError } = await client.auth.getUser();
  if (authError || !user || !outreachAllowed(process.env.LFP_OUTREACH_ARTWORK_ENABLED, user)) return null;
  const { data: profile, error } = await client.from("profiles").select("role,preview_role,is_active").eq("id",user.id).maybeSingle();
  if (error || profile?.is_active !== true) return null;
  return { id: user.id, active: true, authenticated: true,
    effectiveRole: getEffectiveRole(profile.role, profile.preview_role), configuredOwner: isConfiguredOwner(user) };
}

export type ArtworkActor = NonNullable<Awaited<ReturnType<typeof artworkIdentity>>>;

export async function artworkAccess(): Promise<
  { state: "allowed"; actor: ArtworkActor } |
  { state: "unavailable" | "confirmation_required"; actor?: never }
> {
  const actor = await artworkIdentity();
  if (!actor) return { state: "unavailable" };
  const state = await checkArtworkAgePilot(actor.id);
  return state === "allowed" ? { state, actor } : { state };
}

export async function artworkActor() {
  const access = await artworkAccess();
  return access.state === "allowed" ? access.actor : null;
}

export function canInspectArtworkDraft(actor: ArtworkActor, createdBy: unknown) {
  return mayReviewArtwork(actor) || (actor.effectiveRole === "admin" && actor.id === createdBy);
}
export function readArtworkRow(row: Record<string, unknown>) {
  return { id: row.id, sha256: row.sha256, mime: row.mime, bytes: row.bytes, width: row.width,
    height: row.height, title: row.title, altText: row.alt_text, category: row.category, status: row.status,
    rightsConfirmed: row.rights_confirmed, approvedBy: row.approved_by, approvedAt: row.approved_at };
}
export function sameOriginArtworkWrite(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site") return false;
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    const target = new URL(request.url);
    if (origin === target.origin) return true;
    // Next can normalize the request URL hostname to localhost. Use the
    // actual HTTP Host, never a caller-supplied forwarded host, for that case.
    const requestHost = request.headers.get("host");
    const source = new URL(origin);
    const protocol = process.env.VERCEL_ENV === "production" ? "https:" : target.protocol;
    return source.origin === origin && source.protocol === protocol &&
      requestHost !== null && source.host === requestHost.toLowerCase();
  } catch { return false; }
}
