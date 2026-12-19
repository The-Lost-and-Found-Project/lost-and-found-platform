import test from "node:test";
import assert from "node:assert/strict";
import {createOutreachDraft,transitionOutreachDraft,hasCurrentApproval,OUTREACH_CATEGORIES} from "../lib/social-outreach/workflow.mjs";
import {validMediaManifest} from "../lib/social-outreach/media.mjs";
import {planOutreachDelivery,transitionDelivery} from "../lib/social-outreach/delivery.mjs";
import {MINISTRY_PAGE_ID,ORGANIC_PUBLISHING_SCOPES} from "../lib/social-outreach/policy.mjs";
const now="2026-12-07T18:00:00.000Z";
const actor={id:"owner",active:true,effectiveRole:"admin",canApprove:true};
const image={assetId:"00000000-0000-0000-0000-000000000001",sha256:"a".repeat(64),mime:"image/jpeg",bytes:1000,width:1080,height:1080,altText:"Scripture graphic",rightsConfirmed:true};
const connection={verified:true,pageId:MINISTRY_PAGE_ID,instagramId:"123",expectedInstagramId:"123",instagramUsername:"lostandfoundproject26",scopes:ORGANIC_PUBLISHING_SCOPES};
const content={category:OUTREACH_CATEGORIES[0],facebook:true,instagram:true,facebookCaption:"Public encouragement",instagramCaption:"Public encouragement",scheduledAt:null,media:[image]};
function approved(changes={}){let record=createOutreachDraft({id:"draft",content:{...content,...changes},actor,now}).record;for(const action of ["submit","approve"])record=transitionOutreachDraft({record,expectedRevision:record.revision,action,actor,now}).record;return record;}
function plan(record=approved(),overrides={}){return planOutreachDelivery({record,connection,explicitRelease:true,now,...overrides});}
function step(job,type,extra={}){return transitionDelivery(job,{type,...extra});}
test("media restricts format, dimensions, rights and immutable asset digest",()=>{
 assert.equal(validMediaManifest([image]),true);
 for(const patch of [{mime:"image/png"},{width:50},{height:2000},{bytes:0},{sha256:"fake"},{rightsConfirmed:false},{assetId:"https://example.com/image.jpg"}])assert.equal(validMediaManifest([{...image,...patch}]),false);
 assert.equal(validMediaManifest([image,image]),false);
});
test("approval binds image manifest and changes invalidate exact revision",()=>{
 const record=approved();assert.equal(hasCurrentApproval(record),true);
 assert.equal(hasCurrentApproval({...record,content:{...record.content,media:[{...image,sha256:"b".repeat(64)}]}}),false);
 const edited=transitionOutreachDraft({record,expectedRevision:record.revision,action:"edit",content:{...content,media:[]},actor,now}).record;
 assert.equal(edited.approval,null);
});
test("delivery refuses missing explicit release, wrong account, missing scopes, missing media or future schedule",()=>{
 assert.equal(plan(approved(),{explicitRelease:false}).reason,"release_not_authorized");
 assert.equal(plan(approved(),{connection:{...connection,instagramUsername:"dodson_chad"}}).reason,"connection_not_verified");
 assert.equal(plan(approved(),{connection:{...connection,scopes:[]}}).reason,"connection_not_verified");
 assert.equal(plan(approved({media:[]})).reason,"instagram_image_required");
 assert.equal(plan(approved({scheduledAt:"2026-12-08T18:00:00.000Z"})).reason,"not_due");
 assert.equal(plan({...approved(),status:"draft"}).reason,"approval_required");
});
test("separate destinations have stable keys and independently tracked results",()=>{
 const a=plan();assert.equal(a.ok,true);assert.equal(a.jobs.length,2);
 assert.deepEqual(a.jobs.map(j=>j.key),plan().jobs.map(j=>j.key));
 const fb=step(a.jobs[0],"claim",{claimId:"fb1"}).job;
 const ig=step(a.jobs[1],"claim",{claimId:"ig1"}).job;
 assert.equal(step(fb,"claim",{claimId:"fb2"}).ok,false);
 const sent=step(fb,"sent",{claimId:"fb1",remoteId:"facebook_post"}).job;
 const failed=step(ig,"definitely_not_sent",{claimId:"ig1"}).job;
 assert.equal(sent.status,"published");assert.equal(failed.status,"failed");
 assert.equal(step(sent,"retry",{ownerVerified:true}).ok,false);
 assert.equal(step(failed,"retry",{ownerVerified:true}).job.status,"queued");
});
test("unknown outcomes require reconciliation, never blind retry",()=>{
 const job=step(plan().jobs[0],"claim",{claimId:"claim1"}).job;
 assert.equal(step(job,"sent",{claimId:"stale",remoteId:"id"}).ok,false);
 const unknown=step(job,"ambiguous",{claimId:"claim1"}).job;
 assert.equal(step(unknown,"retry",{ownerVerified:true}).ok,false);
 assert.equal(step(unknown,"reconcile_not_sent").ok,false);
 const reconciled=step(unknown,"reconcile_published",{ownerVerified:true,remoteId:"existing"}).job;
 assert.equal(reconciled.status,"published");
 assert.equal(reconciled.remoteId,"existing");
});
test("retry requires owner verification and is capped",()=>{
 let job=plan().jobs[0];
 for(let i=1;i<=3;i++){
  job=step(job,"claim",{claimId:"attempt"+i}).job;
  job=step(job,"definitely_not_sent",{claimId:"attempt"+i}).job;
  assert.equal(step(job,"retry").ok,false);
  if(i<3)job=step(job,"retry",{ownerVerified:true}).job;
 }
 assert.equal(step(job,"retry",{ownerVerified:true}).ok,false);
});
test("Facebook-only text works without media after authorized connection",()=>{
 const result=plan(approved({instagram:false,media:[]}));
 assert.equal(result.ok,true);assert.equal(result.jobs.length,1);assert.equal(result.jobs[0].platform,"facebook");
});
