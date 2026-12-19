import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { LFP_ADULT_ATTESTATION_VERSION } from "@/lib/account/lfp-member-eligibility.mjs";

import { isAgePilotIntakeOpen, selectedArtworkAgePilotIds } from "@/lib/account/lfp-age-pilot-scope.mjs";

export type ArtworkAgePilotResult = "allowed" | "confirmation_required" | "unavailable";

// Call only after verifying a signed-in, active, already-authorized artwork user.
// This optional pilot is not a role grant or a general L&F membership decision.
export async function checkArtworkAgePilot(userId: string): Promise<ArtworkAgePilotResult> {
  if (!selectedArtworkAgePilotIds().includes(userId)) return "allowed";
  if (!isAgePilotIntakeOpen()) return "unavailable";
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
