import assert from "node:assert/strict";
import { test } from "node:test";
import { decideLfpMemberAdmission as decide, LFP_ADULT_ATTESTATION_VERSION as version } from "../lib/account/lfp-member-eligibility.mjs";

const visitor = {surface:"lfp-membership", verifiedIdentityId:"fixture-member"};
const attestation = {identityId:"fixture-member",isAdult:true,version};
const existing = {identityId:"fixture-member",status:"active",admissionBasis:"grandfathered-approved-member"};

for (const [name, args, result] of [
  ["Bimah is outside this membership decision", {surface:"bimah"}, "not-applicable"],
  ["public reading is outside this membership decision", {surface:"public-reading"}, "not-applicable"],
  ["unknown product context fails closed", {surface:"unknown"}, "deny"],
  ["signed-out L&F applicant must sign in", {verifiedIdentityId:undefined}, "sign-in"],
  ["shared identity without L&F evidence needs an attestation", {}, "needs-attestation"],
  ["existing approved L&F membership is preserved", {membership:existing}, "allow-existing"],
  ["an active account without a migration basis is not an existing L&F member", {membership:{...existing,admissionBasis:undefined}}, "needs-attestation"],
  ["an adult may proceed", {attestation}, "allow-adult"],
  ["an under-18 attestation is declined", {attestation:{...attestation,isAdult:false}}, "deny"],
  ["an old policy version requires a new attestation", {attestation:{...attestation,version:"stale"}}, "needs-attestation"],
  ["an invalid attestation result is declined", {attestation:{...attestation,isAdult:"true"}}, "deny"],
  ["another user's attestation cannot be accepted", {attestation:{...attestation,identityId:"fixture-other"}}, "deny"],
  ["another user's membership cannot be accepted", {membership:{...existing,identityId:"fixture-other"},attestation}, "deny"],
  ["suspended members cannot regain access with an attestation", {membership:{...existing,status:"suspended"},attestation}, "deny"],
  ["revoked members cannot regain access with an attestation", {membership:{...existing,status:"revoked"},attestation}, "deny"],
]) test(name, () => assert.equal(decide({...visitor,...args}),result));
