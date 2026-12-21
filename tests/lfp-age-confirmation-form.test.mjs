import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import { LFP_ADULT_ATTESTATION_VERSION as version } from "../lib/account/lfp-member-eligibility.mjs";

const jsx = (type,props) => ({type,props});
function load(path, deps, globals={}) {
  const source=readFileSync(new URL(path,import.meta.url),"utf8");
  const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,
    target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;
  const exports={};
  const map={...deps,"react/jsx-runtime":{jsx,jsxs:jsx}};
  runInNewContext(code,{exports,...globals,require:name=>{assert.ok(Object.hasOwn(map,name),name);return map[name];}});
  return exports;
}
function elems(node) {
  if (node == null || typeof node !== "object") return [];
  if (Array.isArray(node)) return node.flatMap(elems);
  return [node,...elems(node.props?.children)];
}
const prevent={preventDefault(){}};

function setupForm(response, props = {}) {
  const values=[]; const refs=[]; const calls=[];
  let statePos=0, refPos=0;
  const react={
    useSyncExternalStore(_subscribe,getSnapshot){return getSnapshot();},
    useState(initial){
      const slot=statePos++;
      if (!(slot in values)) values[slot]=initial;
      return [values[slot],value=>{values[slot]=value;}];
    },
    useRef(initial){
      const slot=refPos++;
      return refs[slot] ??= {current:initial};
    },
  };
  const {LfpAgeConfirmationForm}=load("../components/LfpAgeConfirmationForm.tsx",{
    react,"@/lib/account/lfp-member-eligibility.mjs":{LFP_ADULT_ATTESTATION_VERSION:version},
  },{fetch:async (...args)=>{calls.push(args);return response();}});
  const render=()=>{statePos=0;refPos=0;return elems(LfpAgeConfirmationForm(props));};
  const el=type=>render().find(x=>x.type===type);
  const optIn=()=>el("input").props.onChange({currentTarget:{checked:true}});
  const submit=()=>el("form").props.onSubmit(prevent);
  return {render,el,optIn,submit,calls};
}

test("only sends a positive confirmation, with no birth date or identity, and prevents duplicate submits",async()=>{
  let finish;
  const f=setupForm(()=>new Promise(resolve=>{finish=resolve;}));
  assert.equal(f.el("button").props.disabled,true);
  await f.submit();
  assert.equal(f.calls.length,0);
  f.optIn();
  const pending=f.submit();
  await f.submit();
  assert.equal(f.calls.length,1);
  const [[url,opts]]=f.calls;
  assert.equal(url,"/api/account/lfp-age-confirmation");
  assert.equal(opts.credentials,"same-origin");
  assert.equal(opts.redirect,"error");
  assert.deepEqual(JSON.parse(opts.body),{version,confirmedAdult:true});
  assert.equal(f.el("button").props.disabled,true);
  finish({ok:true,status:200,json:async()=>({state:"confirmation_recorded"})});
  await pending;
  assert.equal(f.render().find(x=>x.props?.role==="status").props.children,"Your confirmation was saved.");
  await f.submit();
  assert.equal(f.calls.length,1);
});

test("expired sign-in supplies a safe, fixed re-entry link",async()=>{
  const f=setupForm(()=>({ok:false,status:401}));
  f.optIn(); await f.submit();
  assert.equal(f.el("a").props.href,"/login?next=%2Faccount%2Flfp-age-confirmation");
  assert.ok(f.render().some(x=>x.props?.role==="alert"));
});

for(const [name,response] of [
  ["service unavailable",()=>({ok:false,status:503})],
  ["unexpected server success",()=>({ok:true,status:200,json:async()=>({state:"unknown"})})],
  ["network failure",()=>{throw Error("private detail");}],
]) test(name+" never reports a saved receipt",async()=>{
  const f=setupForm(response);f.optIn();await f.submit();
  assert.equal(f.render().find(x=>x.props?.role==="alert").props.children,"Your confirmation wasn’t saved. Please try again.");
  assert.equal(f.el("button").props.disabled,false);
});

for(const [name,flag,user,active,plan,authCalls] of [
  ["off","false",{email_confirmed_at:"yes"},true,"not found",0],
  ["signed out","true",null,true,"/login?next=%2Faccount%2Flfp-age-confirmation",1],
  ["unconfirmed","true",{id:"a"},true,"/login?next=%2Faccount%2Flfp-age-confirmation",1],
  ["inactive","true",{id:"a",email_confirmed_at:"yes"},false,"not found",1],
  ["active","true",{id:"a",email_confirmed_at:"yes"},true,"form",1],
  ["outside pilot","true",{id:"b",email_confirmed_at:"yes"},true,"not found",1],
]) test("page "+name+" respects intake boundaries",async()=>{
  let calls=0;
  const {default:Page}=load("../app/account/lfp-age-confirmation/page.tsx",{
    "@/lib/account/lfp-age-pilot-scope.mjs":{isAgePilotIntakeOpen:()=>flag==="true",mayUseAgePilotIntake:u=>u.id==="a"},
    "next/link":{__esModule:true,default:"link-fixture"},
    "next/navigation":{notFound:()=>{throw Error("not found");},redirect:url=>{throw Error(url);}},
    "@/lib/supabase/server":{createClient:async()=>({auth:{getUser:async()=>{calls++;return {data:{user}};}},
      from(table){assert.equal(table,"profiles");return {
        select(){return this;},eq(key,id){assert.equal(key,"id");assert.equal(id,user.id);return this;},
        maybeSingle:async()=>({data:{is_active:active}}),
      };}})},
    "@/components/LfpAgeConfirmationForm":{LfpAgeConfirmationForm:"form-fixture"},
  },{process:{env:{LFP_AGE_CONFIRMATION_INTAKE_ENABLED:flag}}});
  if (plan==="form") assert.ok(elems(await Page({searchParams:Promise.resolve({})})).some(x=>x.type==="form-fixture"));
  else await assert.rejects(Page({searchParams:Promise.resolve({})}),e=>e.message===plan);
  assert.equal(calls,authCalls);
});

test("artwork confirmation links back only after success and preserves the path after sign-in",async()=>{
  const props={returnToArtwork:true};
  const success=setupForm(()=>({ok:true,status:200,json:async()=>({state:"confirmation_recorded"})}),props);
  assert.equal(success.el("a"),undefined);
  success.optIn(); await success.submit();
  assert.equal(success.el("a").props.href,"/outreach/artwork");
  const expired=setupForm(()=>({ok:false,status:401}),props);
  expired.optIn(); await expired.submit();
  assert.equal(new URL(expired.el("a").props.href,"https://fixture.test").searchParams.get("next"),
    "/account/lfp-age-confirmation?from=artwork");
});
