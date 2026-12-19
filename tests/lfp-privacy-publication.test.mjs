import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import { approvedLfpPrivacyDate } from "../lib/lfp-privacy-publication.mjs";

const read=path=>readFileSync(new URL(path,import.meta.url),"utf8");
const now=new Date("2026-12-19T16:00:00Z");
const published={LFP_APP_PRIVACY_PUBLISHED:"true",LFP_APP_PRIVACY_EFFECTIVE_DATE:"2026-12-19"};
test("privacy publication explicitly requires approval and a valid, nonfuture date",()=>{
  assert.equal(approvedLfpPrivacyDate({},now),null);
  assert.equal(approvedLfpPrivacyDate({...published,LFP_APP_PRIVACY_PUBLISHED:"false"},now),null);
  for(const date of [undefined,"2026-02-30","2026-12-20","2026-12-19T00:00:00Z"," "])
    assert.equal(approvedLfpPrivacyDate({...published,LFP_APP_PRIVACY_EFFECTIVE_DATE:date},now),null);
  assert.equal(approvedLfpPrivacyDate(published,now),"2026-12-19");
});
test("unapproved route returns not found and never serializes the policy",()=>{
  const code=ts.transpileModule(read("../app/privacy/page.tsx"),{compilerOptions:{module:ts.ModuleKind.CommonJS,
    jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;
  const exports={}; const jsx=(type,props)=>({type,props});
  let date=null;
  const deps={"react/jsx-runtime":{jsx,jsxs:jsx},"next/navigation":{notFound:()=>{throw Error("NOT_FOUND");}},
    "@/components/SocialPrivacyPage":{SocialPrivacyPage:"PolicyPage"},"@/lib/lfp-privacy-publication.mjs":{approvedLfpPrivacyDate:()=>date},
    "./policy-draft.json":JSON.parse(read("../app/privacy/policy-draft.json"))};
  runInNewContext(code,{exports,require:name=>{assert.ok(Object.hasOwn(deps,name),name);return deps[name];}});
  assert.throws(exports.default,{message:"NOT_FOUND"});
  assert.equal(exports.generateMetadata().robots.index,false);
  date="2026-12-19";
  const rendered=JSON.stringify(exports.default());
  assert.match(rendered,/L&F App Privacy Policy/);
  assert.match(rendered,/mailto:info@lostandfoundproject.org/);
  assert.doesNotMatch(rendered,/\[info@lostandfoundproject\.org\]\(mailto:/);
  assert.match(rendered,/data-deletion/);
  assert.match(rendered,/social-privacy/);
  assert.match(rendered,/limited Faith to Share pilot/);
  assert.doesNotMatch(rendered,/Internal release checklist|Chad|Crissy|Review draft/);
});
