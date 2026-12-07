import test from "node:test";
import assert from "node:assert/strict";
import { createOutreachDraft, transitionOutreachDraft, hasCurrentApproval, OUTREACH_CATEGORIES } from "../lib/social-outreach/workflow.mjs";
const now = "2026-12-07T18:00:00.000Z";
const actor = { id: "admin", active: true, effectiveRole: "admin" };
const reviewer = { ...actor, id: "owner", canApprove: true };
const content = { category: OUTREACH_CATEGORIES[0], facebook: true, instagram: true, facebookCaption: "Public encouragement", instagramCaption: "Public encouragement", scheduledAt: null };
const create = (overrides={}) => createOutreachDraft({ id:"draft-1", actor, now, content, ...overrides });
const step = (record, action, overrides={}) => transitionOutreachDraft({ record, expectedRevision:record.revision, action, actor, now, ...overrides });
const inReview = () => step(create().record, "submit").record;

test("only active effective admins can create or transition", () => {
  for (const a of [null, {...actor, active:false}, {...actor, effectiveRole:"member"}, {...actor,effectiveRole:"supervisor"}]) {
    assert.equal(create({actor:a}).reason, "forbidden");
    assert.equal(step(create().record, "submit", {actor:a}).reason, "forbidden");
  }
});
test("incomplete drafts can be saved but cannot enter review", () => {
  const draft = create({content:{...content, facebook:false, instagram:false}}).record;
  assert.equal(draft.status,"draft");
  assert.equal(step(draft,"submit").reason,"not_ready");
  assert.equal(create({content:{...content,instagramCaption:"x".repeat(2201)}}).ok,false);
});
test("submission, approval and revision snapshot", () => {
  const draft = create().record;
  const submitted = step(draft,"submit").record;
  assert.equal(submitted.status,"in_review");
  assert.equal(step(submitted,"approve").reason,"approval_forbidden");
  const approved = step(submitted,"approve",{actor:reviewer}).record;
  assert.equal(approved.approval.approvedBy,"owner");
  assert.equal(approved.revision,3);
  assert.equal(hasCurrentApproval(approved),true);
  assert.equal(hasCurrentApproval({...approved,content:{...approved.content,facebookCaption:"changed"}}),false);
  assert.equal(hasCurrentApproval({...approved,revision:4}),false);
  assert.equal(step(approved,"approve",{actor:reviewer}).ok,false);
});
test("edits invalidate approval and require resubmission", () => {
  const approved = step(inReview(),"approve",{actor:reviewer}).record;
  const edited = step(approved,"edit",{content:{...content,instagram:false}}).record;
  assert.equal(edited.status,"draft");
  assert.equal(edited.approval,null);
  assert.equal(hasCurrentApproval(edited),false);
  assert.equal(step(edited,"approve",{actor:reviewer}).ok,false);
});
test("concurrent edits cannot overwrite a newer revision", () => {
  const submitted = inReview();
  assert.equal(step(submitted,"edit",{expectedRevision:1,content}).reason,"stale_revision");
});
test("reviewers can request changes, authors cannot approve or override", () => {
  const submitted = inReview();
  assert.equal(step(submitted,"request_changes").reason,"approval_forbidden");
  const returned = step(submitted,"request_changes",{actor:reviewer}).record;
  assert.equal(returned.status,"changes_requested");
  assert.equal(step(returned,"submit").record.status,"in_review");
  assert.equal(step(returned,"publish",{actor:reviewer}).reason,"invalid_transition");
});
test("scheduled content requires a valid future UTC time at review and approval", () => {
  assert.equal(create({content:{...content,scheduledAt:"tomorrow"}}).ok,false);
  const past = create({content:{...content,scheduledAt:"2026-12-06T18:00:00.000Z"}}).record;
  assert.equal(step(past,"submit").reason,"not_ready");
  const future = create({content:{...content,scheduledAt:"2026-12-08T18:00:00.000Z"}}).record;
  const submitted = step(future,"submit").record;
  assert.equal(step(submitted,"approve",{actor:reviewer,now:"2026-12-08T18:00:00.000Z"}).reason,"not_ready");
});
