import assert from "node:assert/strict";
import {createServer} from "node:http";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {createWriteStream, mkdtempSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createHash,createHmac} from "node:crypto";
import sharp from "sharp";

// Synthetic HTTP backend only. No secrets, public routes or hosted Supabase.
const backend="http://127.0.0.1:3786", app="http://127.0.0.1:3787";
const fixtureDir=mkdtempSync(join(tmpdir(),"lf-outreach-smoke-"));
const fontFixture=join(fixtureDir,"fonts.cjs");
writeFileSync(fontFixture,`module.exports=new Proxy({},{get:()=>"@font-face{font-family:'Inter';font-style:normal;font-weight:100 900;src:local('Arial');}"});`);
const users=Object.fromEntries(["owner","staff","member","inactive","previewAdmin","outsideMember","outsideAdmin"].map((name,i)=>[name,{id:`10000000-0000-4000-8000-00000000000${i+1}`,aud:"authenticated",role:"authenticated",email:name+"@fixture.invalid",app_metadata:{provider:"email"},user_metadata:{},created_at:"2026-01-01T00:00:00Z"}]));
const json64 = x=>Buffer.from(JSON.stringify(x)).toString("base64url");
const localSessions=new Map();
for(const [name,user] of Object.entries(users)){
 const expires_at=Math.floor(Date.now()/1000)+3600;
 const content=json64({alg:"HS256",typ:"JWT"})+"."+json64({sub:user.id,role:"authenticated",exp:expires_at,iat:expires_at-3600});
 const token=content+"."+createHmac("sha256","isolated-fixture-not-a-real-secret").update(content).digest("base64url");
 localSessions.set(token,{name,user,cookie:"sb-127-auth-token=base64-"+json64({access_token:token,refresh_token:"fixture-only",expires_at,user,token_type:"bearer",expires_in:3600})});
}
const rows={outreach_artwork:[],outreach_drafts:[]};
const browserBinary=process.env.LFP_FIXTURE_CHROMIUM;
const objects=new Map();
let storageWrites=0, authCalls=0;
const send=(res,body,status=200)=>{res.writeHead(status,{"Content-Type":"application/json"});res.end(JSON.stringify(body));};
async function body(req){const chunks=[];for await(const chunk of req)chunks.push(chunk);return Buffer.concat(chunks);}
const server=createServer(async(req,res)=>{
 try{
 const url=new URL(req.url,backend), path=url.pathname, header=req.headers.authorization??"";
 const session=localSessions.get(header.replace(/^Bearer /i,""));
 const privileged=header==="Bearer fixture-storage-service";
 if(path==="/auth/v1/user"){authCalls++;return session?send(res,session.user):send(res,{msg:"No fixture user"},401);}
 if(path.startsWith("/storage/v1/object/")){
  if(!privileged)return send(res,{message:"Fixture storage is private"},403);
  const key=path.replace(/^\/storage\/v1\/object\/(?:authenticated\/)?/,"");
  if(!key.startsWith("outreach-artwork-private/"))return send(res,{message:"Unexpected bucket"},400);
  if(req.method==="POST"){
   if(objects.has(key)||req.headers["x-upsert"]!=="false")return send(res,{message:"Immutable fixture key"},409);
   objects.set(key,{bytes:await body(req),mime:req.headers["content-type"]});storageWrites++;return send(res,{Key:key,Id:"fixture"});
  }
  const x=objects.get(key);if(!x)return send(res,{message:"Missing fixture"},404);
  res.writeHead(200,{"Content-Type":x.mime});return res.end(x.bytes);
 }
 if(path==="/rest/v1/profiles"){
  if(!session)return send(res,null,401);
  const n=session.name;
  const p={is_active:n!=="inactive",role:["owner","staff","previewAdmin","outsideAdmin"].includes(n)?"admin":"member",preview_role:n==="previewAdmin"?"member":null,display_name:n};
  return send(res,req.headers.accept?.includes("object+")?p:[p]);
 }
 const table=path.replace(/^\/rest\/v1\//,"");
 if(!rows[table]){
  if(path.startsWith("/rest/v1/"))return send(res,[]);
  return send(res,{message:"unhandled fixture path"},404);
 }
 if(!privileged)return send(res,{message:"Fixture table is private"},403);
 const match=row=>[...url.searchParams].every(([key,v])=>v.startsWith("eq.")?String(row[key])===v.slice(3):v.startsWith("in.(")?v.slice(4,-1).split(",").includes(row[key]):true);
 let rr=rows[table].filter(match);
 if(req.method==="POST"){
  const item=JSON.parse(await body(req));
  const draft={status:"draft",category:"encouragement",created_at:new Date().toISOString(),approved_by:null,approved_at:null,...item};
  rows[table].push(draft);rr=[draft];
 }else if(req.method==="PATCH"){const change=JSON.parse(await body(req));rr=rr.map(row=>Object.assign(row,change));}
 if(req.headers.accept?.includes("object+"))return rr.length===1?send(res,rr[0]):send(res,{code:"PGRST116",details:"The result contains 0 rows",message:"No rows"},406);
 return send(res,rr);
 }catch(e){console.error(e);send(res,{message:"Fixture unexpected error"},500);}
});
server.listen(3786,"127.0.0.1");await once(server,"listening");
const child=spawn(process.execPath,["node_modules/next/dist/bin/next","dev","--webpack","--hostname","127.0.0.1","--port","3787"],{env:{PATH:process.env.PATH,HOME:fixtureDir,NODE_ENV:"development",NEXT_FONT_GOOGLE_MOCKED_RESPONSES:fontFixture,NEXT_TELEMETRY_DISABLED:"1",NEXT_PUBLIC_SUPABASE_URL:backend,NEXT_PUBLIC_SUPABASE_ANON_KEY:"fixture-public",SUPABASE_SERVICE_ROLE_KEY:"fixture-storage-service",LFP_OWNER_USER_IDS:users.owner.id,LFP_OUTREACH_ARTWORK_ENABLED:"pilot",LFP_OUTREACH_DRAFTS_ENABLED:"pilot",LFP_OUTREACH_PILOT_USER_IDS:["owner","staff","member","inactive","previewAdmin"].map(n=>users[n].id).join(",")},stdio:["ignore","pipe","pipe"]});
const log=createWriteStream(join(fixtureDir,"next.log"));
child.stdout.pipe(log);child.stderr.pipe(log);
const request=async (p,who,o={})=>{
 const cookie=[...localSessions.values()].find(x=>x.name===who)?.cookie;
 return fetch(app+p,{...o,redirect:"manual",headers:{...(cookie?{cookie}:{}),...o.headers},signal:AbortSignal.timeout(90000)});
};
let passes=0;
const check=async(p,who,want,o={})=>{
 const r=await request(p,who,o);
 if(r.status!==want)throw new Error(`${who} ${o.method??"GET"} ${p} expected ${want}, got ${r.status}: ${(await r.text()).slice(0,450)}`);
 passes++;return r;
};
const route="/api/outreach/artwork";
try{
 for(let i=0;i<45;i++){try{await fetch(app+"/api/outreach/artwork", { signal:AbortSignal.timeout(2500) });break;}catch{await new Promise(r=>setTimeout(r,750));}}
 await check("/outreach/artwork",null,307);
 await check(route,null,403);
 await check(route,"inactive",403);
 await check(route,"outsideMember",403);
 await check(route+"?scope=review","outsideAdmin",403);
 await check("/api/admin/outreach/drafts","outsideAdmin",403);
 // Next may stream a not-found page with HTTP 200 after headers are sent.
 const deniedPage=await request("/outreach/artwork","outsideMember");
 assert.ok([200,404].includes(deniedPage.status));
 const deniedHtml=await deniedPage.text();
 assert.match(deniedHtml,/<meta name="robots" content="noindex"/);
 assert.doesNotMatch(deniedHtml,/<h1[^>]*>Faith to Share<\/h1>/);
 passes++;
 const outsiderFind=await check("/discover","outsideMember",200);
 assert.doesNotMatch(await outsiderFind.text(),/href="\/outreach\/artwork"/);
 await check(route+"?scope=review","member",403);
 const png=await sharp({create:{width:1080,height:1350,channels:3,background:"#eaaf5d"}}).png().toBuffer();
 const headers={origin:app,"content-type":"image/png","x-artwork-title":"Fixture graphic","x-artwork-alt":"An orange rectangle","x-artwork-rights":"confirmed","x-artwork-category":"memes"};
 const upload={method:"POST",body:png,headers};
 await check(route,"member",403,upload);
 await check(route,"previewAdmin",403,upload);
 await check(route,"staff",403,{...upload,headers:{...headers,origin:"https://other.fixture.invalid"}});
 const {id}=await (await check(route,"staff",201,upload)).json();
 const memberList=await (await check(route,"member",200)).json();
 assert.deepEqual(memberList.artwork,[]);
 await check(route+"/"+id+"?download=1","member",404);
 await check(route+"/"+id+"?scope=review","owner",200);
 const item=(await (await check(route+"?scope=review","owner",200)).json()).artwork[0];
 const action={method:"PATCH",headers:{origin:app,"x-artwork-action":"approve","x-artwork-digest":item.sha256}};
 await check(route+"/"+id,"staff",403,action);
 await check(route+"/"+id,"owner",200,action);
 const visible=(await (await check(route,"member",200)).json()).artwork;
 assert.equal(visible[0].id,id);assert.equal(visible[0].sha256,undefined);
 await check(route+"/"+id+"?download=1","outsideMember",403);
 await check(route+"/"+id+"?scope=review","outsideAdmin",403);
 const file=await check(route+"/"+id+"?download=1","member",200);
 assert.match(file.headers.get("content-disposition"),/^attachment;/);
 assert.equal(createHash("sha256").update(new Uint8Array(await file.arrayBuffer())).digest("hex"),item.sha256);
 const memes=(await (await check(route+"?category=memes","member",200)).json()).artwork;
 assert.equal(memes[0].id,id);
 const scripture=(await (await check(route+"?category=scripture","member",200)).json()).artwork;
 assert.deepEqual(scripture,[]);
 if(browserBinary) {
  const {chromium}=await import("@playwright/test");
  const browser=await chromium.launch({executablePath:browserBinary,args:["--no-sandbox","--disable-dev-shm-usage","--no-zygote"]});
  try {
   for(const viewport of [{width:1360,height:900},{width:390,height:844}]) {
    const context=await browser.newContext({baseURL:app,viewport,acceptDownloads:true});
    const session=[...localSessions.values()].find(x=>x.name==="member");
    const [cookieName,...cookieValue]=session.cookie.split("=");
    await context.addCookies([{name:cookieName,value:cookieValue.join("="),url:app}]);
    const page=await context.newPage();
    await page.goto("/discover");
    await page.getByRole("link",{name:"Faith to Share",exact:true}).click();
    await page.getByRole("heading",{name:"Faith to Share",exact:true}).waitFor();
    await page.getByLabel("Category").selectOption("memes");
    await page.getByRole("img",{name:"An orange rectangle"}).waitFor();
    assert.ok(await page.getByRole("img",{name:"An orange rectangle"}).evaluate(async img=>{await img.decode();return img.complete&&img.naturalWidth>0;}));
    assert.ok(await page.locator("body").evaluate(body=>body.scrollWidth<=innerWidth));
    const [dl]=await Promise.all([page.waitForEvent("download"),page.getByRole("link",{name:"Download",exact:true}).click()]);
    assert.match(dl.suggestedFilename(),/^lf-artwork-.*\.png$/);
    await page.getByLabel("Category").selectOption("scripture");
    await page.getByText("No approved graphics yet.").waitFor();
    await context.close();
   }
   console.log("Verified Find → Faith to Share, category filtering, artwork and downloads in desktop and phone-width Chromium.");
  } finally {await browser.close();}
 }
 const draft="/api/admin/outreach/drafts";
 const data={category:"Scripture & encouragement",facebook:true,instagram:true,facebookCaption:"Fixture caption",instagramCaption:"Fixture caption",scheduledAt:null};
 const write=(payload)=>({method:"POST",headers:{origin:app,"content-type":"application/json"},body:JSON.stringify(payload)});
 const d=(await (await check(draft,"staff",201,write({action:"create",artworkId:id,content:data}))).json()).record;
 assert.equal(d.content.artwork.sha256,item.sha256);
 const submitted=(await (await check(draft,"staff",200,write({action:"submit",id:d.id,expectedRevision:d.revision}))).json()).record;
 const approved=(await (await check(draft,"owner",200,write({action:"approve",id:d.id,expectedRevision:submitted.revision}))).json()).record;
 assert.equal(approved.approval.content.artwork.sha256,item.sha256);
 await check(route+"/"+id,"owner",200,{...action,headers:{...action.headers,"x-artwork-action":"archive"}});
 await check(route+"/"+id+"?download=1","member",404);
 const empty=(await (await check(route,"member",200)).json()).artwork;
 assert.deepEqual(empty,[]);
 await check(draft,"staff",409,write({action:"create",artworkId:id,content:data}));
 assert.equal(storageWrites,1);
 assert.ok(authCalls>0);
 console.log(`Passed ${passes} HTTP checks with isolated synthetic Auth/Data/Storage fixtures; one private upload, no external requests or posts.`);
}catch(error){
 console.error("Local fixture log:",join(fixtureDir,"next.log"));
 throw error;
}finally{
 child.kill();server.closeAllConnections();server.close();log.end();
}
