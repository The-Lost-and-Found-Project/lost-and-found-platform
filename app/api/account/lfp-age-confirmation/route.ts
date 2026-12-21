import { isAgePilotIntakeOpen, mayUseAgePilotIntake } from "@/lib/account/lfp-age-pilot-scope.mjs";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { LFP_ADULT_ATTESTATION_VERSION } from "@/lib/account/lfp-member-eligibility.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const lfpOrigin = "https://app.lostandfoundproject.org";
const maxBytes = 256;

function reply(status: number, state: string) {
  return Response.json({ state }, {
    status, headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" },
  });
}

async function readConfirmation(request: Request): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) return null;
  try {
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let size = 0;
    let raw = "";
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > maxBytes) {
        await reader.cancel().catch(() => undefined);
        return null;
      }
      raw += decoder.decode(chunk.value, { stream: true });
    }
    return JSON.parse(raw + decoder.decode());
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

export async function POST(request: Request) {
  if (!isAgePilotIntakeOpen()) return reply(404, "unavailable");
  // Next may expose the loopback address in request.url behind the host proxy.
  // Require the canonical browser Origin and never use X-Forwarded-Host.
  const requestUrl = new URL(request.url);
  const requestHost = request.headers.get("host");
  const canonicalHost = new URL(lfpOrigin).host;
  const hostMatches = requestHost?.toLowerCase() === canonicalHost;
  const isLoopback = ["localhost", "127.0.0.1", "[::1]"].includes(requestUrl.hostname);
  const isCanonicalTarget = (requestUrl.origin === lfpOrigin && (requestHost === null || hostMatches))
    || (isLoopback && hostMatches);
  if (request.headers.get("origin") !== lfpOrigin || !isCanonicalTarget ||
    request.headers.get("sec-fetch-site") === "cross-site") return reply(403, "unavailable");

  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return reply(415, "invalid_confirmation");
  }
  const input = await readConfirmation(request);
  if (!input || typeof input !== "object" || Array.isArray(input)
    || Object.keys(input).length !== 2 || !("version" in input) || !("confirmedAdult" in input)
    || input.version !== LFP_ADULT_ATTESTATION_VERSION || input.confirmedAdult !== true) {
    return reply(400, "invalid_confirmation");
  }

  try {
    const supabase = await createClient();
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user || !user.email_confirmed_at) return reply(401, "sign_in_required");
    if (!mayUseAgePilotIntake(user)) return reply(404, "unavailable");
    const { data: profile, error: profileError } = await supabase.from("profiles")
      .select("is_active").eq("id", user.id).maybeSingle();
    if (profileError) return reply(503, "unavailable");
    if (profile?.is_active !== true) return reply(403, "unavailable");

    const { error: storageError } = await createAdminClient().from("lfp_adult_admission_receipts")
      .upsert({
        user_id: user.id,
        policy_version: LFP_ADULT_ATTESTATION_VERSION,
        admission_basis: "adult-self-attested",
      }, { onConflict: "user_id,policy_version", ignoreDuplicates: true });

    if (storageError) return reply(503, "unavailable");
    return reply(200, "confirmation_recorded");
  } catch {
    // A provider error can contain request details. Do not reflect or log it.
    return reply(503, "unavailable");
  }
}
