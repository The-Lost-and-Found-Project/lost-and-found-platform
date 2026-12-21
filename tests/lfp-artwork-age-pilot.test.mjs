import * as scope from "../lib/account/lfp-age-pilot-scope.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import { LFP_ADULT_ATTESTATION_VERSION as version } from "../lib/account/lfp-member-eligibility.mjs";

const pilot = "00000000-0000-4000-8000-000000000011";
const other = "00000000-0000-4000-8000-000000000022";
const defaultEnv = {LFP_ARTWORK_AGE_PILOT_ENABLED:"true",LFP_ARTWORK_AGE_PILOT_USER_IDS:pilot,LFP_AGE_CONFIRMATION_INTAKE_ENABLED:"true",LFP_OUTREACH_ARTWORK_ENABLED:"pilot"};

function load(path,deps,env=defaultEnv) {
  const source=readFileSync(new URL(path,import.meta.url),"utf8");
  const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,
    target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;
  const exports={};
  runInNewContext(code,{exports,Response,URL,process:{env},require:name=>{assert.ok(Object.hasOwn(deps,name),name);return deps[name];}});
  return exports;
}

function receipt({env={},error,throws=false,basis="adult-self-attested"}={}) {
  let calls=0;
  const settings={...defaultEnv,...env};
  const {checkArtworkAgePilot}=load("../lib/account/lfp-artwork-age-pilot.ts",{
    "server-only":{},
    "@/lib/account/lfp-age-pilot-scope.mjs":{selectedArtworkAgePilotIds:()=>scope.selectedArtworkAgePilotIds(settings),
      isAgePilotIntakeOpen:()=>scope.isAgePilotIntakeOpen(settings)},
    "@/lib/account/lfp-member-eligibility.mjs":{LFP_ADULT_ATTESTATION_VERSION:version},
    "@/lib/supabase/admin":{createAdminClient:()=>{calls++;if(throws)throw Error("provider detail");
      return {from(table){assert.equal(table,"lfp_adult_admission_receipts");return {
        select(columns){assert.equal(columns,"admission_basis");return this;},
        eq(column,value){assert.equal(value,{user_id:pilot,policy_version:version}[column]);return this;},
        maybeSingle:async()=>({data:basis==null?null:{admission_basis:basis},error}),
      };}};}},
  },{...defaultEnv,...env});
  return {checkArtworkAgePilot,count:()=>calls};
}
for (const [name,options,id,expected,calls] of [
  ["flag off",{env:{LFP_ARTWORK_AGE_PILOT_ENABLED:"false"}},pilot,"allowed",0],
  ["no configured cohort",{env:{LFP_ARTWORK_AGE_PILOT_USER_IDS:""}},pilot,"allowed",0],
  ["another approved artwork member is not affected",{},other,"allowed",0],
  ["pilot without intake stays unavailable",{env:{LFP_AGE_CONFIRMATION_INTAKE_ENABLED:"false"}},pilot,"unavailable",0],
  ["no receipt",{basis:null},pilot,"confirmation_required",1],
  ["self-attested current receipt",{},pilot,"allowed",1],
  ["reviewed existing member receipt",{basis:"existing-membership-reviewed"},pilot,"allowed",1],
  ["unknown receipt state",{basis:"unexpected"},pilot,"unavailable",1],
  ["storage error",{error:{}},pilot,"unavailable",1],
  ["client error",{throws:true},pilot,"unavailable",1],
]) test(name,async()=>{
  const f=receipt(options);
  assert.equal(await f.checkArtworkAgePilot(id),expected);
  assert.equal(f.count(),calls);
});

function artwork({userId=pilot,active=true,enabled=true,permitted=true,...options}={}) {
  const f=receipt(options);
  const actors=load("../lib/social-outreach/artwork-server.ts",{
    "@/lib/account/lfp-artwork-age-pilot":{checkArtworkAgePilot:f.checkArtworkAgePilot},
    "@/lib/supabase/server":{createClient:async()=>({
      auth:{getUser:async()=>({data:{user:userId?{id:userId}:null}})},
      from:()=>({select(){return this;},eq(){return this;},maybeSingle:async()=>({data:{role:"admin",is_active:active}})}),
    })},
    "@/lib/effective-role":{getEffectiveRole:r=>r},"@/lib/owner-access":{isConfiguredOwner:()=>true},
    "./artwork-library.mjs":{mayReviewArtwork:()=>true},
    "./access.mjs":{outreachAvailable:()=>enabled,artworkOutreachAllowed:()=>permitted},
  });
  return {actors,count:f.count};
}
for (const option of [{userId:null},{active:false},{enabled:false},{permitted:false}]) {
  test("prior authorization remains required "+JSON.stringify(option),async()=>{
    const {actors,count}=artwork(option);
    assert.equal(await actors.artworkActor(),null);
    assert.equal(count(),0);
  });
}
test("artwork page requests confirmation only for the authorized pilot",async()=>{
  const {actors}=artwork({basis:null});
  const jsx=(type,props)=>({type,props});
  const {default:Page}=load("../app/outreach/artwork/page.tsx",{
    "react/jsx-runtime":{jsx,jsxs:jsx},
    "next/navigation":{redirect:path=>{throw Error(path);}}, "@/lib/supabase/server":{},
    "@/lib/social-outreach/artwork-server":actors,
    "@/lib/social-outreach/artwork-library.mjs":{ARTWORK_LIBRARY_NAME:"Faith to Share"},
    "@/components/OutreachArtworkLibrary":{},"@/lib/social-outreach/access.mjs":{outreachAvailable:()=>true},
  });
  await assert.rejects(Page(),e=>e.message==="/account/lfp-age-confirmation?from=artwork");
});

test("artwork listing and downloads are denied before any artwork data access when confirmation is missing",async()=>{
  const {actors}=artwork({basis:null});
  for (const path of ["../app/api/outreach/artwork/route.ts","../app/api/outreach/artwork/[id]/route.ts"]) {
    const {GET}=load(path,{
      "node:crypto":{},
      "next/server":{NextResponse:{json:(body,opts)=>Response.json(body,opts)}},
      "@/lib/supabase/admin":{createAdminClient:()=>{throw Error("cannot read artwork before membership check");}},
      "@/lib/social-outreach/artwork-server":actors,"@/lib/social-outreach/artwork-library.mjs":{},"@/lib/social-outreach/artwork-bytes.mjs":{},
    });
    const res=await GET(new Request("https://app.example.test/fixture"),{params:Promise.resolve({id:pilot})});
    assert.equal(res.status,403);
    assert.equal(res.headers.get("cache-control"),"private, no-store");
  }
});
