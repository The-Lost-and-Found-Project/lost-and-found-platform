import assert from "node:assert/strict";
import test from "node:test";
import { outreachAllowed, outreachAvailable } from "../lib/social-outreach/access.mjs";

const id = "10000000-0000-4000-8000-000000000001";
const outsider = "10000000-0000-4000-8000-000000000002";

test("pilot checks a bounded list of signed-in IDs and fails closed on misconfiguration", () => {
  assert.equal(outreachAllowed("pilot", {id}, " " + id + " "), true);
  assert.equal(outreachAllowed("pilot", {id: outsider}, id), false);
  assert.equal(outreachAllowed("pilot", {id, is_anonymous:true}, id), false);
  for (const invalid of ["", " ", "*", id + ",", id + ",invalid", Array(11).fill(id).join(",")]) {
    assert.equal(outreachAllowed("pilot", {id}, invalid), false);
  }
});
test("default-off and member launch are separate from pilot mode", () => {
  for (const mode of [undefined,"","false","TRUE","pilto"]) {
    assert.equal(outreachAvailable(mode), false);
    assert.equal(outreachAllowed(mode, {id}, id), false);
  }
  assert.equal(outreachAvailable("pilot"), true);
  assert.equal(outreachAllowed("true", {id:outsider}, ""), true);
  assert.equal(outreachAllowed("true", null, id), false);
});
