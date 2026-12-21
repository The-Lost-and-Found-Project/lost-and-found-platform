// Reference admission decision. Use only with server-owned membership and
// attestation records. This module does not wire or change authorization.
export const LFP_ADULT_ATTESTATION_VERSION = "lfp-member-18-v1";
const outcomes = Object.freeze({
  notApplicable: "not-applicable",
  signIn: "sign-in",
  allowExisting: "allow-existing",
  allowAdult: "allow-adult",
  needsAttestation: "needs-attestation",
  deny: "deny",
});

export function decideLfpMemberAdmission({ surface, verifiedIdentityId, membership, attestation } = {}) {
  if (surface === "public-reading" || surface === "bimah") return outcomes.notApplicable;
  if (surface !== "lfp-membership") return outcomes.deny;
  if (typeof verifiedIdentityId !== "string" || verifiedIdentityId.length === 0) return outcomes.signIn;

  if (membership != null) {
    if (membership.identityId !== verifiedIdentityId) return outcomes.deny;
    if (membership.status === "suspended" || membership.status === "revoked") return outcomes.deny;
    if (membership.status === "active" && membership.admissionBasis === "grandfathered-approved-member") {
      return outcomes.allowExisting;
    }
  }

  if (attestation == null) return outcomes.needsAttestation;
  if (attestation.identityId !== verifiedIdentityId || typeof attestation.isAdult !== "boolean") return outcomes.deny;
  if (attestation.version !== LFP_ADULT_ATTESTATION_VERSION) return outcomes.needsAttestation;
  return attestation.isAdult ? outcomes.allowAdult : outcomes.deny;
}
