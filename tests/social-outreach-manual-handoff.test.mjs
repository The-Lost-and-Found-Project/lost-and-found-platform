import assert from "node:assert/strict";
import { test } from "node:test";
import { buildManualHandoff } from "../lib/social-outreach/manual-handoff.mjs";
import { createOutreachDraft, transitionOutreachDraft } from "../lib/social-outreach/workflow.mjs";

const actor={id:"fictional-editor",active:true,effectiveRole:"admin",canApprove:true};
const now="2026-12-19T20:00:00.000Z";
const content={category:"Scripture & encouragement",facebook:true,instagram:false,
  facebookCaption:"A genuine invitation.\nCome as you are.",instagramCaption:"Do not export this",scheduledAt:null};
function approved(input=content){
  const draft=createOutreachDraft({id:"fixture",content:input,actor,now}).record;
  const advance=(record,action)=>transitionOutreachDraft({record,action,expectedRevision:record.revision,actor,now}).record;
  return advance(advance(draft,"submit"),"approve");
}

test("exports the exact caption only for the selected approved destination and revision",()=>{
  const record=approved();
  const result=buildManualHandoff(record,record.revision);
  assert.deepEqual(result,{ok:true,revision:3,approvedAt:now,destinations:[{key:"facebook",caption:content.facebookCaption}],
    selection:null,visualNeedsReview:false});
  assert.equal(buildManualHandoff(record,1).reason,"stale_revision");
  for(const modified of [{...record,status:"in_review"},{...record,approval:null},
    {...record,content:{...record.content,facebookCaption:"Unreviewed revision"}},
    {...record,approval:{...record.approval,revision:2}}]){
    assert.equal(buildManualHandoff(modified,record.revision).ok,false);
  }
});
test("artwork selection binds a digest while a design reference never becomes approved visual media",()=>{
  const reference=approved({...content,designReference:"https://canva.link/12345678"});
  const result=buildManualHandoff(reference,reference.revision);
  assert.equal(result.visualNeedsReview,true);
  assert.doesNotMatch(JSON.stringify(result),/canva/);
  const attached={id:"00000000-0000-4000-8000-000000000001",sha256:"e".repeat(64)};
  const record=approved({...content,artwork:attached});
  assert.deepEqual(buildManualHandoff(record,record.revision).selection,attached);
});
