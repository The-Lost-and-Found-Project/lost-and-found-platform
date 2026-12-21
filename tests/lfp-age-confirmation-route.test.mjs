import * as scope from "../lib/account/lfp-age-pilot-scope.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import { LFP_ADULT_ATTESTATION_VERSION as version } from "../lib/account/lfp-member-eligibility.mjs";

const endpoint = new URL("../app/api/account/lfp-age-confirmation/route.ts", import.meta.url);
const compiled = ts.transpileModule(readFileSync(endpoint, "utf8"), {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const origin = "https://app.lostandfoundproject.org";
const active = {id:"00000000-0000-4000-8000-000000000011",email_confirmed_at:"confirmed"};
const good = {version,confirmedAdult:true};

function setup({
  enabled="true", user=active, isActive=true, hasProfile=true, authError=null, profileError=null,
  storageError=null, throwError=false, settings={},
}={}) {
  const calls = {auth:0,profile:0,writes:[]};
  const exports = {};
  const env={LFP_AGE_CONFIRMATION_INTAKE_ENABLED:enabled,LFP_ARTWORK_AGE_PILOT_ENABLED:"true",
    LFP_ARTWORK_AGE_PILOT_USER_IDS:active.id,LFP_OUTREACH_ARTWORK_ENABLED:"pilot",LFP_OUTREACH_PILOT_USER_IDS:active.id,...settings};
  const deps = {
    "@/lib/account/lfp-age-pilot-scope.mjs":{isAgePilotIntakeOpen:()=>scope.isAgePilotIntakeOpen(env),
      mayUseAgePilotIntake:u=>scope.mayUseAgePilotIntake(u,env)},
    "@/lib/account/lfp-member-eligibility.mjs": {LFP_ADULT_ATTESTATION_VERSION:version},
    "@/lib/supabase/server": {createClient:async()=>({
      auth:{getUser:async()=>{calls.auth++; return {data:{user},error:authError};}},
      from(table){assert.equal(table,"profiles"); calls.profile++;return {
        select(columns){assert.equal(columns,"is_active");return this;},
        eq(key,value){assert.equal(key,"id");assert.equal(value,user.id);return this;},
        maybeSingle:async()=>({data:hasProfile?{is_active:isActive}:null,error:profileError}),
      };},
    })},
    "@/lib/supabase/admin":{createAdminClient:()=>({from(table){assert.equal(table,"lfp_adult_admission_receipts");return {
      upsert:async(row,opt)=>{calls.writes.push(JSON.parse(JSON.stringify({row,opt})));if(throwError) throw Error("provider secret fixture");return {error:storageError};},
    };}})},
  };
  runInNewContext(compiled, {exports,Response,URL,TextDecoder,process:{env:{LFP_AGE_CONFIRMATION_INTAKE_ENABLED:enabled}},
    require:name=>{assert.ok(Object.hasOwn(deps,name));return deps[name];}});
  const run = ({data=good, raw, site=origin, headers={}}={}) => exports.POST(new Request(site+"/api/account/lfp-age-confirmation",{
    method:"POST",headers:{origin,"content-type":"application/json",...headers},body:raw??JSON.stringify(data),
  }));
  return {calls,exports,run};
}
for(const [name,config,input,status,auth,profiles] of [
  ["feature off",{enabled:"false"},{},404,0,0],
  ["foreign host",{},{site:"https://bimah.example"},403,0,0],
  ["foreign host even with canonical Host",{},{site:"https://bimah.example",headers:{host:"app.lostandfoundproject.org"}},403,0,0],
  ["foreign forwarded host cannot replace Host",{},{site:"http://127.0.0.1:3000",headers:{host:"bimah.example","x-forwarded-host":"app.lostandfoundproject.org"}},403,0,0],
  ["canonical URL with conflicting Host",{},{headers:{host:"bimah.example"}},403,0,0],
  ["foreign origin",{},{headers:{origin:"https://bimah.example"}},403,0,0],
  ["cross-site context",{},{headers:{"sec-fetch-site":"cross-site"}},403,0,0],
  ["non-JSON",{},{headers:{"content-type":"text/plain"}},415,0,0],
  ["malformed JSON",{},{raw:"{"},400,0,0],
  ["oversize",{},{raw:" ".repeat(257)},400,0,0],
  ["missing consent",{},{data:{version}},400,0,0],
  ["declined",{},{data:{version,confirmedAdult:false}},400,0,0],
  ["expired policy",{},{data:{...good,version:"old"}},400,0,0],
  ["unexpected DOB field",{},{data:{...good,dob:"2000-01-01"}},400,0,0],
  ["unexpected identity field",{},{data:{...good,user_id:"someone-else"}},400,0,0],
  ["no pilot account",{settings:{LFP_ARTWORK_AGE_PILOT_USER_IDS:""}},{},404,0,0],
  ["intake on but enforcement off",{settings:{LFP_ARTWORK_AGE_PILOT_ENABLED:"false"}},{},404,0,0],
  ["other signed-in account",{user:{...active,id:"00000000-0000-4000-8000-000000000022"}},{},404,1,0],
  ["pilot no longer allowed artwork",{settings:{LFP_OUTREACH_PILOT_USER_IDS:"00000000-0000-4000-8000-000000000022"}},{},404,1,0],
  ["anonymous session",{user:{...active,is_anonymous:true}},{},404,1,0],
  ["signed out",{user:null},{},401,1,0],
  ["unconfirmed email",{user:{id:active.id}},{},401,1,0],
  ["auth lookup error",{authError:{}},{},401,1,0],
  ["inactive profile",{isActive:false},{},403,1,1],
  ["missing profile",{hasProfile:false},{},403,1,1],
  ["profile lookup failure",{profileError:{}},{},503,1,1],
]) test(name+" cannot write an age receipt",async()=>{
  const f=setup(config); const result=await f.run(input);
  assert.equal(result.status,status);
  assert.equal(result.headers.get("cache-control"),"private, no-store");
  assert.deepEqual(f.calls,{auth,profile:profiles,writes:[]});
});

test("positive confirmation uses only verified identity and fixed fields; writes are idempotent",async()=>{
  const f=setup();
  assert.equal(typeof f.exports.GET,"undefined");
  for(let i=0;i<2;i++){
    const result=await f.run();
    assert.equal(result.status,200);
    assert.deepEqual(await result.json(),{state:"confirmation_recorded"});
  }
  assert.equal(f.calls.writes.length,2);
  for(const {row,opt} of f.calls.writes){
    assert.deepEqual(row,{user_id:active.id,policy_version:version,admission_basis:"adult-self-attested"});
    assert.deepEqual(opt,{onConflict:"user_id,policy_version",ignoreDuplicates:true});
  }
});

for(const config of [{storageError:{message:"provider secret fixture"}},{throwError:true}]) {
  test("storage error stays unavailable and never leaks provider details",async()=>{
    const result=await setup(config).run();
    assert.equal(result.status,503);
    assert.deepEqual(await result.json(),{state:"unavailable"});
  });
}

test("canonical browser origin and Host survive a Next loopback request URL",async()=>{
  const result=await setup().run({site:"http://127.0.0.1:3000",headers:{host:"app.lostandfoundproject.org"}});
  assert.equal(result.status,200);
});
