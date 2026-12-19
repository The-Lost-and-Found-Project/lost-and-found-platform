import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { LFP_ADULT_ATTESTATION_VERSION } from "@/lib/account/lfp-member-eligibility.mjs";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type ArtworkAgePilotResult = "allowed" | "confirmation_required" | "unavailable";

// Call only after verifying a signed-in, active, already-authorized artwork user.
// This optional pilot is not a role grant or a general L&F membership decision.
export async function checkArtworkAgePilot(userId: string): Promise<ArtworkAgePilotResult> {
  const pilotId = process.env.LFP_ARTWORK_AGE_PILOT_USER_ID;
  if (process.env.LFP_ARTWORK_AGE_PILOT_ENABLED !== "true" ||
    !pilotId || !uuid.test(pilotId) || pilotId !== userId) return "allowed";

  if (process.env.LFP_AGE_CONFIRMATION_INTAKE_ENABLED !== "true") return "unavailable";
  try {
    const { data, error } = await createAdminClient().from("lfp_adult_admission_receipts")
      .select("admission_basis").eq("user_id", userId)
      .eq("policy_version", LFP_ADULT_ATTESTATION_VERSION).maybeSingle();
    if (error) return "unavailable";
    if (!data) return "confirmation_required";
    return data.admission_basis === "adult-self-attested" ||
      data.admission_basis === "existing-membership-reviewed" ? "allowed" : "unavailable";
  } catch {
    return "unavailable";
  }
}
