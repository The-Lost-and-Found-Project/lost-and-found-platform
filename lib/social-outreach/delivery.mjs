import {hasCurrentApproval} from "./workflow.mjs";
import {verifyMinistryAssets,missingOrganicScopes,validateOutreachCaptions,MINISTRY_PAGE_ID} from "./policy.mjs";
import {validMediaManifest,snapshotMedia} from "./media.mjs";

// Pure planning and simulated delivery bookkeeping. No HTTP, credentials,
// storage, or dispatch. Future server must load authoritative records and
// acquire a durable atomic lease before any external request.
const no=reason=>({ok:false,reason});
const validTime=value=>typeof value==="string"&&Number.isFinite(Date.parse(value));
export function planOutreachDelivery({record,connection,explicitRelease,now}={}){
 if(explicitRelease!==true)return no("release_not_authorized");
 if(!hasCurrentApproval(record)||!validateOutreachCaptions(record.content).ok)return no("approval_required");
 if(!validTime(now))return no("invalid_clock");
 if(record.content.scheduledAt&&Date.parse(record.content.scheduledAt)>Date.parse(now))return no("not_due");
 if(connection?.verified!==true||!verifyMinistryAssets(connection).ok||missingOrganicScopes(connection.scopes).length)return no("connection_not_verified");
 const media=record.content.media??[];
 if(!validMediaManifest(media))return no("invalid_media");
 if(record.content.instagram&&media.length!==1)return no("instagram_image_required");
 // A future storage resolver must verify the immutable bytes against this
 // digest and independently authorize public delivery before dispatch.
 const destinations=[];
 if(record.content.facebook)destinations.push(["facebook",MINISTRY_PAGE_ID,record.content.facebookCaption]);
 if(record.content.instagram)destinations.push(["instagram",connection.expectedInstagramId,record.content.instagramCaption]);
 const jobs=destinations.map(([platform,targetId,caption])=>({
  key:record.id+":"+record.revision+":"+platform,
  draftId:record.id,revision:record.revision,platform,targetId,caption,media:snapshotMedia(media),
  status:"queued",attempt:0,remoteId:null,claimId:null,
 }));
 return {ok:true,jobs};
}

export function transitionDelivery(job,event={}){
 if(!job||!Number.isSafeInteger(job.attempt)||job.attempt<0)return no("invalid_job");
 const ok=changes=>({ok:true,job:{...job,...changes}});
 const validClaim=typeof event.claimId==="string"&&event.claimId.length>0;
 const currentClaim=validClaim&&event.claimId===job.claimId;
 switch(event.type){
 case "claim":
   if(job.status!=="queued"||!validClaim||job.attempt>=3)return no("not_claimable");
   return ok({status:"sending",attempt:job.attempt+1,claimId:event.claimId});
 case "sent":
   if(job.status!=="sending"||!currentClaim||typeof event.remoteId!=="string"||!event.remoteId.trim())return no("invalid_completion");
   return ok({status:"published",remoteId:event.remoteId,claimId:null});
 case "definitely_not_sent":
   if(job.status!=="sending"||!currentClaim)return no("invalid_completion");
   return ok({status:"failed",claimId:null});
 case "ambiguous":
   if(job.status!=="sending"||!currentClaim)return no("invalid_completion");
   return ok({status:"needs_reconciliation",claimId:null});
 case "reconcile_published":
   if(job.status!=="needs_reconciliation"||event.ownerVerified!==true||typeof event.remoteId!=="string"||!event.remoteId.trim())return no("reconciliation_required");
   return ok({status:"published",remoteId:event.remoteId});
 case "reconcile_not_sent":
   if(job.status!=="needs_reconciliation"||event.ownerVerified!==true)return no("reconciliation_required");
   return ok({status:"failed"});
 case "retry":
   if(job.status!=="failed"||event.ownerVerified!==true||job.attempt>=3)return no("retry_not_allowed");
   return ok({status:"queued"});
 default:return no("invalid_event");
 }
}
