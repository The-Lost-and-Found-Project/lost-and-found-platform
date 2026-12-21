import * as scope from "../lib/account/lfp-age-pilot-scope.mjs";
import assert from "node:assert/strict";
import * as crypto from "node:crypto";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import sharp from "sharp";
import * as eligibility from "../lib/account/lfp-member-eligibility.mjs";
import * as library from "../lib/social-outreach/artwork-library.mjs";
import * as access from "../lib/social-outreach/access.mjs";

// Run with LFP_PGLITE_MODULE pointing to a local PGlite install. No provider calls.
const { PGlite } = await import(pathToFileURL(process.env.LFP_PGLITE_MODULE));
const db = new PGlite();
const pilot = "00000000-0000-4000-8000-000000000011";
const other = "00000000-0000-4000-8000-000000000022";
const outsider = "00000000-0000-4000-8000-000000000033";
const assetId = "00000000-0000-4000-8000-000000000044";
const origin = "https://app.lostandfoundproject.org";
const version = eligibility.LFP_ADULT_ATTESTATION_VERSION;
const table = "public.lfp_adult_admission_receipts";
const env = {
  LFP_AGE_CONFIRMATION_INTAKE_ENABLED: "true",
  LFP_ARTWORK_AGE_PILOT_ENABLED: "true",
  LFP_ARTWORK_AGE_PILOT_USER_IDS: pilot,
  LFP_OUTREACH_ARTWORK_ENABLED: "pilot",
  LFP_OUTREACH_PILOT_USER_IDS: `${pilot},${other}`,
};
const image = await sharp({ create: { width: 320, height: 320, channels: 3, background: "#155e75" } }).png().toBuffer();
const row = {id:assetId,sha256:crypto.createHash("sha256").update(image).digest("hex"),mime:"image/png",
  bytes:image.length,width:320,height:320,title:"Fictional test art",alt_text:"A teal square",
  category:"encouragement",status:"approved",rights_confirmed:true,approved_by:other,approved_at:"2026-12-19T00:00:00Z"};
let user = pilot, active = true, objects = 0, catalog = 0, storageAvailable = true;
const supabase = {createClient:async()=>({
  auth:{getUser:async()=>({data:{user:user?{id:user,email_confirmed_at:"fixture"}:null}})},
  from(name){
    assert.equal(name,"profiles");
    return {select(){return this;},eq(key,id){assert.equal(key,"id");assert.equal(id,user);return this;},
      maybeSingle:async()=>({data:{role:"member",is_active:active}})};
  },
})};
const admin = {createAdminClient:()=>({
  from(name){
    const filters = {};
    const query = {select(){return this;},eq(k,v){filters[k]=v;return this;},order(){return this;}};
    if(name==="lfp_adult_admission_receipts") return {...query,
      async maybeSingle(){
        if(!storageAvailable) return {error:Error("simulated storage disruption")};
        assert.deepEqual(Object.keys(filters).sort(),["policy_version","user_id"]);
        const result=await db.query(`select admission_basis from ${table} where user_id=$1 and policy_version=$2`,
          [filters.user_id,filters.policy_version]);
        return {data:result.rows[0]??null};
      },
      async upsert(receipt,opts){
        assert.equal(opts.onConflict,"user_id,policy_version");
        assert.equal(opts.ignoreDuplicates,true);
        await db.query(`insert into ${table}(user_id,policy_version,admission_basis) values ($1,$2,$3)
          on conflict (user_id,policy_version) do nothing`,[receipt.user_id,receipt.policy_version,receipt.admission_basis]);
        return {};
      },
    };
    assert.equal(name,"outreach_artwork");
    catalog++;
    return {...query,async range(){assert.equal(filters.status,"approved");return {data:[row]};},
      async maybeSingle(){return {data:filters.id===row.id?row:null};}};
  },
  storage:{from(bucket){
    assert.equal(bucket,library.ARTWORK_BUCKET);
    return {async download(key){objects++;assert.equal(key,`${assetId}/${row.sha256}.png`);return {data:new Blob([image])};}};
  }},
})};
function load(path,deps) {
  const source=readFileSync(new URL(path,import.meta.url),"utf8");
  const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,
    target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
  const exports={};
  runInNewContext(code,{exports,Response,URL,TextDecoder,Uint8Array,process:{env},
    require:name=>{assert.ok(Object.hasOwn(deps,name),name);return deps[name];}});
  return exports;
}
try {
  await db.exec("create role anon; create role authenticated; create role service_role bypassrls; create schema auth; create table auth.users(id uuid primary key)");
  for(const id of [pilot,other,outsider]) await db.query("insert into auth.users values ($1)",[id]);
  await db.exec(readFileSync(new URL("../docs/lfp-admission-storage-candidate.sql",import.meta.url),"utf8"));
  await db.exec("set role service_role");
  const base={"@/lib/account/lfp-age-pilot-scope.mjs":{selectedArtworkAgePilotIds:()=>scope.selectedArtworkAgePilotIds(env),
    isAgePilotIntakeOpen:()=>scope.isAgePilotIntakeOpen(env),mayUseAgePilotIntake:u=>scope.mayUseAgePilotIntake(u,env)},"@/lib/supabase/server":supabase,"@/lib/supabase/admin":admin,"@/lib/account/lfp-member-eligibility.mjs":eligibility};
  const check=load("../lib/account/lfp-artwork-age-pilot.ts",{...base,"server-only":{}});
  const actors=load("../lib/social-outreach/artwork-server.ts",{
    ...base,"@/lib/account/lfp-artwork-age-pilot":check,
    "@/lib/effective-role":{getEffectiveRole:r=>r},"@/lib/owner-access":{isConfiguredOwner:()=>false},
    "./artwork-library.mjs":library,"./access.mjs":{...access,artworkOutreachAllowed:u=>access.artworkOutreachAllowed(u,env)},
  });
  const routeDeps={...base,"node:crypto":crypto,"next/server":{NextResponse:{json:Response.json}},
    "@/lib/social-outreach/artwork-server":actors,"@/lib/social-outreach/artwork-library.mjs":library,
    "@/lib/social-outreach/artwork-bytes.mjs":{}};
  const listing=load("../app/api/outreach/artwork/route.ts",routeDeps).GET;
  const asset=load("../app/api/outreach/artwork/[id]/route.ts",routeDeps).GET;
  const {POST}=load("../app/api/account/lfp-age-confirmation/route.ts",base);
  const jsx=(type,props)=>({type,props});
  const ui={...base,"react/jsx-runtime":{jsx,jsxs:jsx},
    "next/navigation":{redirect:path=>{throw Error(path);},notFound:()=>{throw Error("not found");}}};
  const page=load("../app/outreach/artwork/page.tsx",{...routeDeps,...ui,
    "@/components/OutreachArtworkLibrary":{default:"ArtworkLibrary"},"@/lib/social-outreach/access.mjs":access}).default;
  const confirmPage=load("../app/account/lfp-age-confirmation/page.tsx",{...ui,
    "next/link":{default:"Link"},"@/components/LfpAgeConfirmationForm":{LfpAgeConfirmationForm:"AgeForm"}}).default;
  const submit=(confirmedAdult=true)=>POST(new Request(`${origin}/api/account/lfp-age-confirmation`,{
    method:"POST",headers:{origin,"content-type":"application/json"},
    body:JSON.stringify({version,confirmedAdult}),
  }));
  const list=()=>listing(new Request(`${origin}/api/outreach/artwork`));
  const download=()=>asset(new Request(`${origin}/api/outreach/artwork/${assetId}?download=1`),{params:Promise.resolve({id:assetId})});
  const receiptCount=async()=>Number((await db.query(`select count(*) from ${table}`)).rows[0].count);
  await assert.rejects(page(),{message:"/account/lfp-age-confirmation?from=artwork"});
  const form=(await confirmPage({searchParams:Promise.resolve({from:"artwork"})})).props.children[2];
  assert.equal(form.type,"AgeForm");
  assert.equal(form.props.returnToArtwork,true);
  assert.equal((await confirmPage({searchParams:Promise.resolve({from:"https://untrusted.example"})})).props.children[2].props.returnToArtwork,false);
  assert.equal((await list()).status,403);
  assert.equal((await download()).status,403);
  assert.equal(catalog+objects,0);
  assert.equal((await submit(false)).status,400);
  assert.equal(await receiptCount(),0);
  for(const response of await Promise.all([submit(),submit()])) {
    assert.equal(response.status,200);
    assert.equal((await response.json()).state,"confirmation_recorded");
  }
  assert.equal(await receiptCount(),1);
  assert.equal((await page()).props.children[0].props.children,"Faith to Share");
  const listed=(await (await list()).json()).artwork;
  assert.equal(listed.length,1);
  assert.equal(listed[0].title,row.title);
  assert.equal(Object.hasOwn(listed[0],"created_by"),false);
  const result=await download();
  assert.equal(result.status,200);
  assert.equal(result.headers.get("cache-control"),"private, no-store");
  assert.match(result.headers.get("content-disposition"),/^attachment/);
  assert.deepEqual(Buffer.from(await result.arrayBuffer()),image);
  assert.equal(objects,1);

  storageAvailable=false;
  assert.equal((await list()).status,403);
  assert.equal((await download()).status,403);
  user=other;
  assert.equal((await list()).status,200,"other existing permitted member is unaffected");
  assert.equal((await submit()).status,404,"other allowed artwork members cannot submit");
  await assert.rejects(confirmPage({searchParams:Promise.resolve({})}),{message:"not found"});
  user=outsider;
  assert.equal((await submit()).status,404,"a person outside the artwork pilot cannot submit");
  assert.equal(await receiptCount(),1);
  assert.equal((await list()).status,403);
  user=null;
  assert.equal((await submit()).status,401);
  user=pilot;
  active=false;
  assert.equal((await download()).status,403);
  assert.equal((await submit()).status,403);
  assert.equal(objects,1);
  storageAvailable=true;
  active=true;
  env.LFP_ARTWORK_AGE_PILOT_USER_IDS=other;
  user=other;
  assert.equal((await list()).status,403,"a newly selected account doesn't inherit any other receipt");
  console.log("PASS: redirect, intake, idempotent real receipt, return, authorized list and file, separate identity, outage and rollback isolation");
} finally {
  await db.close();
}
