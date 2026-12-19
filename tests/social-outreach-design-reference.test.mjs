import test from "node:test";
import assert from "node:assert/strict";
import {validDesignReference,createOutreachDraft,transitionOutreachDraft,hasCurrentApproval} from "../lib/social-outreach/workflow.mjs";
const reference="https://canva.link/tt5tqs1cudnsunb";
const content={category:"Scripture & encouragement",facebook:true,instagram:true,facebookCaption:"A new day.",instagramCaption:"A new day.",scheduledAt:null,designReference:reference};
const actor={id:"owner-fixture",active:true,effectiveRole:"admin",canApprove:true};
const now="2026-12-19T12:00:00.000Z";
const step=(record,action,extra={})=>transitionOutreachDraft({record,expectedRevision:record.revision,action,actor,now,...extra});
test("accepts only exact supported Canva reference shapes",()=>{
  assert.equal(validDesignReference(reference),true);
  assert.equal(validDesignReference("https://www.canva.com/design/DAHeJwcWw7Y/abcdefgh/edit"),true);
  for(const x of ["javascript:alert(1)","https://canva.link.evil.test/abcabcabc","https://canva.link@evil.test/abcabcabc","https://canva.link/abcabcabc?secret=1","https://canva.link/abcabcabc\n","http://canva.link/abcabcabc",{}]) assert.equal(validDesignReference(x),false);
});
test("saves artwork reference, snapshots it at approval and resets approval after reference edit",()=>{
  const d=createOutreachDraft({id:"draft-1",content,actor,now}).record;
  assert.equal(d?.content.designReference,reference);
  const reviewed=step(d,"submit").record;
  const approved=step(reviewed,"approve").record;
  assert.equal(approved.approval.content.designReference,reference);
  assert.equal(hasCurrentApproval(approved),true);
  assert.equal(hasCurrentApproval({...approved,content:{...approved.content,designReference:"https://canva.link/another123"}}),false);
  const edited=step(approved,"edit",{content:{...content,designReference:"https://canva.link/another123"}}).record;
  assert.equal(edited.status,"draft");
  assert.equal(edited.approval,null);
});
test("rejects an outside design link and keeps legacy drafts backward compatible",()=>{
  assert.equal(createOutreachDraft({id:"draft-1",content:{...content,designReference:"https://example.org"},actor,now}).reason,"invalid_draft");
  const legacy={...content}; delete legacy.designReference;
  const d=createOutreachDraft({id:"draft-1",content:legacy,actor,now}).record;
  assert.equal(hasCurrentApproval(step(step(d,"submit").record,"approve").record),true);
});

test("draft review snapshots the exact version of selected library artwork",()=>{
 const artwork={id:"10000000-0000-4000-8000-000000000001",sha256:"a".repeat(64)};
 const d=createOutreachDraft({id:"draft-1",content:{...content,artwork},actor,now}).record;
 const approved=step(step(d,"submit").record,"approve").record;
 assert.deepEqual(approved.approval.content.artwork,artwork);
 assert.equal(hasCurrentApproval({...approved,content:{...approved.content,artwork:{...artwork,sha256:"b".repeat(64)}}}),false);
 assert.equal(step(approved,"edit",{content}).record.approval,null);
});
