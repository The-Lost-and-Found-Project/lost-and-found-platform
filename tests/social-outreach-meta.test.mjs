import test from "node:test";
import assert from "node:assert/strict";
import {checkMetaConnection} from "../lib/social-outreach/meta-check.mjs";
import {MINISTRY_PAGE_ID,ORGANIC_PUBLISHING_SCOPES} from "../lib/social-outreach/policy.mjs";
const config={version:"v27.0",appId:"123",appToken:"app-token-fixture",pageToken:"page-token-fixture",expectedInstagramId:"456"};
const token={is_valid:true,app_id:"123",type:"PAGE",profile_id:MINISTRY_PAGE_ID,expires_at:0,data_access_expires_at:0,scopes:ORGANIC_PUBLISHING_SCOPES};
const page={id:MINISTRY_PAGE_ID,instagram_business_account:{id:"456",username:"lostandfoundproject26"}};
function fake(first=token,second=page){const calls=[];return {calls,fetchImpl:async(url,options)=>{calls.push({url,options});return {ok:true,json:async()=>calls.length===1?{data:first}:second}}};}
test("checks fixed Meta host with read-only requests and does not enable publishing",async()=>{
 const f=fake();const result=await checkMetaConnection(config,f);
 assert.deepEqual(result,{ok:true,publishingEnabled:false,reason:"read_only_checks_passed"});
 assert.equal(f.calls.length,2);
 assert.ok(f.calls.every(c=>c.url.origin==="https://graph.facebook.com"&&c.options.method==="GET"&&c.options.redirect==="error"));
 assert.doesNotMatch(JSON.stringify(result),/token-fixture/);
});
test("missing configuration does not call Meta",async()=>{const f=fake();assert.equal((await checkMetaConnection({},f)).reason,"configuration_incomplete");assert.equal(f.calls.length,0);});
test("rejects wrong token, expired token, missing scope and wrong target before asset lookup",async()=>{
 for(const [changes,reason] of [[{profile_id:"999"},"token_identity_mismatch"],[{app_id:"999"},"token_identity_mismatch"],[{expires_at:1},"token_expired_or_unverified"],[{scopes:[]},"missing_permissions"],[{granular_scopes:[{scope:"pages_manage_posts",target_ids:["999"]}]},"wrong_permission_target"]]){
  const f=fake({...token,...changes});const result=await checkMetaConnection(config,f);assert.equal(result.reason,reason);assert.equal(f.calls.length,1);
 }
});
test("wrong Instagram identity and API errors fail closed without leaking errors",async()=>{
 const f=fake(token,{...page,instagram_business_account:{id:"456",username:"dodson_chad"}});
 assert.equal((await checkMetaConnection(config,f)).reason,"wrong_instagram_username");
 const result=await checkMetaConnection(config,{fetchImpl:async()=>{throw Error("secret token")}});assert.equal(result.reason,"graph_check_failed");assert.doesNotMatch(JSON.stringify(result),/secret token/);
});
