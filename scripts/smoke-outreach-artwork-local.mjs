import assert from "node:assert/strict";
import {createServer,request as proxyRequest} from "node:http";
import {createServer as createTlsServer,request as tlsRequest} from "node:https";
import {spawn,execFileSync} from "node:child_process";
import {once} from "node:events";
import {createWriteStream, mkdtempSync, writeFileSync, readFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createHash,createHmac} from "node:crypto";
import sharp from "sharp";

// Synthetic HTTP backend only. No secrets, public routes or hosted Supabase.
const backend="http://127.0.0.1:3786", app="http://127.0.0.1:3787";
const fixtureDir=mkdtempSync(join(tmpdir(),"lf-outreach-smoke-"));
const fontFixture=join(fixtureDir,"fonts.cjs");
writeFileSync(fontFixture,`module.exports=new Proxy({},{get:()=>"@font-face{font-family:'Inter';font-style:normal;font-weight:100 900;src:local('Arial');}"});`);
const users=Object.fromEntries(["owner","staff","member","inactive","previewAdmin","outsideMember","outsideAdmin"].map((name,i)=>[name,{id:`10000000-0000-4000-8000-00000000000${i+1}`,aud:"authenticated",role:"authenticated",email:name+"@fixture.invalid",app_metadata:{provider:"email"},user_metadata:{},email_confirmed_at:"2026-01-01T00:00:00Z",created_at:"2026-01-01T00:00:00Z"}]));
const json64 = x=>Buffer.from(JSON.stringify(x)).toString("base64url");
const localSessions=new Map();
for(const [name,user] of Object.entries(users)){
 const expires_at=Math.floor(Date.now()/1000)+3600;
 const content=json64({alg:"HS256",typ:"JWT"})+"."+json64({sub:user.id,role:"authenticated",exp:expires_at,iat:expires_at-3600});
 const token=content+"."+createHmac("sha256","isolated-fixture-not-a-real-secret").update(content).digest("base64url");
 localSessions.set(token,{name,user,cookie:"sb-127-auth-token=base64-"+json64({access_token:token,refresh_token:"fixture-only",expires_at,user,token_type:"bearer",expires_in:3600})});
}
const rows={outreach_artwork:[],outreach_drafts:[]};
const ageSmoke=process.env.LFP_FIXTURE_AGE==="1";
const productionMode=process.env.LFP_FIXTURE_PRODUCTION==="1";
const ageReceipts=new Map();
let failReceipt=false;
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
 if(table==="lfp_adult_admission_receipts"&&ageSmoke){
  if(!privileged)return send(res,{message:"Fixture receipts are private"},403);
  if(req.method==="POST"){
   if(failReceipt)return send(res,{message:"Intentional fixture outage"},503);
   const item=JSON.parse(await body(req));
   assert.deepEqual(Object.keys(item).sort(),["admission_basis","policy_version","user_id"]);
   assert.equal(item.admission_basis,"adult-self-attested");
   ageReceipts.set(item.user_id+":"+item.policy_version,item);
   return send(res,[],201);
  }
  const key=url.searchParams.get("user_id")?.slice(3)+":"+url.searchParams.get("policy_version")?.slice(3);
  const receipt=ageReceipts.get(key);
  return send(res,receipt?[{admission_basis:receipt.admission_basis}]:[]);
 }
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
const fixtureEnv={PATH:process.env.PATH,HOME:fixtureDir,NODE_ENV:productionMode?"production":"development",NEXT_FONT_GOOGLE_MOCKED_RESPONSES:fontFixture,NEXT_TELEMETRY_DISABLED:"1",NEXT_PUBLIC_SUPABASE_URL:backend,NEXT_PUBLIC_SUPABASE_ANON_KEY:"fixture-public",SUPABASE_SERVICE_ROLE_KEY:"fixture-storage-service",LFP_OWNER_USER_IDS:users.owner.id,...(process.env.LFP_FIXTURE_POLICY==="1"?{LFP_APP_PRIVACY_PUBLISHED:"true",LFP_APP_PRIVACY_EFFECTIVE_DATE:"2026-12-19"}:{}),...(ageSmoke?{LFP_AGE_CONFIRMATION_INTAKE_ENABLED:"true",LFP_ARTWORK_AGE_PILOT_ENABLED:"true",LFP_ARTWORK_AGE_PILOT_USER_IDS:`${users.member.id},${users.previewAdmin.id}`}:{}),LFP_OUTREACH_ARTWORK_ENABLED:"pilot",LFP_OUTREACH_DRAFTS_ENABLED:"pilot",LFP_OUTREACH_PILOT_USER_IDS:(ageSmoke?["owner","staff"]:["owner","staff","member","inactive","previewAdmin"]).map(n=>users[n].id).join(","),...(ageSmoke?{LFP_OUTREACH_ARTWORK_PILOT_USER_IDS:["owner","staff","member","inactive","previewAdmin"].map(n=>users[n].id).join(",")}: {})};
const entry="node_modules/next/dist/bin/next";
if(productionMode&&process.env.LFP_FIXTURE_SKIP_BUILD!=="1"){
const build=spawn(process.execPath,[entry,"build","--webpack"],{env:fixtureEnv,stdio:["ignore","inherit","inherit"]});
const [buildStatus]=await once(build,"exit");
if(buildStatus!==0){server.close();throw new Error("Local production build failed");}
}
const mode=productionMode?["start"]:["dev","--webpack"];
const child=spawn(process.execPath,[entry,...mode,"--hostname","127.0.0.1","--port","3787"],{env:fixtureEnv,stdio:["ignore","pipe","pipe"]});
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
 if(process.env.LFP_FIXTURE_POLICY!==undefined){
 const active=process.env.LFP_FIXTURE_POLICY==="1";
 const privacy=await request("/privacy",null);
 const page=await privacy.text();
 const signup=await (await check("/signup",null,200)).text();
 const social=await (await check("/social-privacy",null,200)).text();
 const deletion=await (await check("/data-deletion",null,200)).text();
 if(active){
  assert.equal(privacy.status,200);
  assert.match(page,/limited Faith to Share pilot/);
  assert.doesNotMatch(page,/Internal release checklist|Evidence reviewed/);
  for(const html of [signup,social,deletion])assert.match(html,/href="\/privacy"/);
 }else{
  assert.ok([200,404].includes(privacy.status));
  assert.doesNotMatch(page,/limited Faith to Share pilot/);
  for(const html of [signup,social,deletion])assert.doesNotMatch(html,/href="\/privacy"/);
 }
 console.log("Privacy route and link checks passed:",active?"enabled":"disabled");
 }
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
 if(process.env.LFP_FIXTURE_DELETE_UI==="1"){
  assert.ok(browserBinary && productionMode,"Deletion UI rehearsal requires a local production-mode Chromium fixture");
  const {chromium,expect}=await import("@playwright/test");
  const browser=await chromium.launch({executablePath:browserBinary,args:["--no-proxy-server","--disable-background-networking","--host-resolver-rules=MAP * ~NOTFOUND"]});
  try {
   for(const viewport of [{width:390,height:844},{width:1360,height:900}]){
    let unexpectedDeletion=0;
    const context=await browser.newContext({baseURL:app,viewport,serviceWorkers:"block"});
    await context.route("**/*",async route=>{
      const u=new URL(route.request().url());
      if(u.pathname==="/api/account/delete-self"){unexpectedDeletion++;await route.abort();return;}
      if(u.origin!==app){await route.abort();return;}
      const request=route.request();
      const headers=await request.allHeaders();
      delete headers["accept-encoding"];
      const upstream=await fetch(u,{method:request.method(),headers,
        body:request.postDataBuffer()??undefined,redirect:"manual"});
      const mirrored=Object.fromEntries([...upstream.headers].filter(([name])=>
        !["transfer-encoding","content-encoding","content-length","connection"].includes(name)));
      await route.fulfill({status:upstream.status,headers:mirrored,body:Buffer.from(await upstream.arrayBuffer())});
    });
    const session=[...localSessions.values()].find(x=>x.name==="member");
    const [name,...value]=session.cookie.split("=");
    await context.addCookies([{name,value:value.join("="),url:app}]);
    const page=await context.newPage();
    await page.goto("/account",{waitUntil:"domcontentloaded"});
    await expect(page.getByRole("heading",{name:"Account",exact:true})).toBeVisible();
    if(process.env.LFP_FIXTURE_POLICY==="1"){
     await page.getByRole("link",{name:"L&F App Privacy Policy",exact:true}).click();
     await expect(page.getByRole("heading",{name:"L&F App Privacy Policy"})).toBeVisible();
     await expect(page.locator("time")).toHaveAttribute("datetime","2026-12-19");
     await page.goBack({waitUntil:"domcontentloaded"});
    }
    await page.getByRole("button",{name:"Delete My Account",exact:true}).click();
    const token=page.getByRole("textbox",{name:"Type DELETE to confirm."});
    const irreversible=page.getByRole("button",{name:"Permanently Delete My Account",exact:true});
    await expect(token).toHaveAccessibleDescription(/lose access to both L&F and Bimah/);
    await expect(page.getByRole("link",{name:"data deletion instructions"})).toHaveAttribute("href","/data-deletion");
    await expect(irreversible).toBeDisabled();
    await token.fill("delete");
    await expect(irreversible).toBeDisabled();
    await token.fill("DELETE");
    await expect(irreversible).toBeEnabled();
    await page.getByRole("button",{name:"Cancel",exact:true}).click();
    await expect(irreversible).toHaveCount(0);
    await page.getByRole("button",{name:"Delete My Account",exact:true}).click();
    await expect(token).toHaveValue("");
    await expect(irreversible).toBeDisabled();
    assert.equal(unexpectedDeletion,0);
    assert.ok(await page.locator("body").evaluate(b=>b.scrollWidth<=innerWidth));
    await context.close();
   }
   console.log("Deletion warning, confirmation and cancel passed on desktop and phone width; no deletion request was sent.");
  } finally { await browser.close(); }
 }
 const outsiderFind=await check("/discover","outsideMember",200);
 assert.doesNotMatch(await outsiderFind.text(),/href="\/outreach\/artwork"/);
 await check(route+"?scope=review","member",403);
 if(!ageSmoke){
  const dormant=await check("/api/account/lfp-age-confirmation","member",404,{
   method:"POST",headers:{origin:app,"content-type":"application/json"},
   body:JSON.stringify({version:"lfp-member-18-v1",confirmedAdult:true}),
  });
  assert.equal((await dormant.json()).state,"unavailable");
  const dormantPage=await request("/account/lfp-age-confirmation","member");
  assert.ok([200,404].includes(dormantPage.status));
  assert.doesNotMatch(await dormantPage.text(),/<h1[^>]*>Confirm your age for L(?:&amp;|&)F<\/h1>/);
  passes++;
 }

 const png=await sharp({create:{width:1080,height:1350,channels:3,background:"#eaaf5d"}}).png().toBuffer();
 const headers={origin:app,"content-type":"image/png","x-artwork-title":"Fixture graphic","x-artwork-alt":"An orange rectangle","x-artwork-rights":"confirmed","x-artwork-category":"memes"};
 const upload={method:"POST",body:png,headers};
 await check(route,"member",403,upload);
 await check(route,"previewAdmin",403,upload);
 await check(route,"staff",403,{...upload,headers:{...headers,origin:"https://other.fixture.invalid"}});
 const {id}=await (await check(route,"staff",201,upload)).json();
 if(ageSmoke) {
  await check(route,"member",403);
  await check(route+"/"+id+"?download=1","member",403);
 } else {
  const memberList=await (await check(route,"member",200)).json();
  assert.deepEqual(memberList.artwork,[]);
  await check(route+"/"+id+"?download=1","member",404);
 }
 await check(route+"/"+id+"?scope=review","owner",200);
 const item=(await (await check(route+"?scope=review","owner",200)).json()).artwork[0];
 const action={method:"PATCH",headers:{origin:app,"x-artwork-action":"approve","x-artwork-digest":item.sha256}};
 await check(route+"/"+id,"staff",403,action);
 await check(route+"/"+id,"owner",200,action);
 if(ageSmoke){
  assert.equal(ageReceipts.size,0);
  const canonical="https://app.lostandfoundproject.org";
  const key=join(fixtureDir,"key.pem"),cert=join(fixtureDir,"cert.pem");
  execFileSync("openssl",["req","-x509","-newkey","rsa:2048","-nodes","-keyout",key,"-out",cert,
    "-days","1","-subj","/CN=app.lostandfoundproject.org"],{stdio:"ignore"});
  const gateway=createTlsServer({key:readFileSync(key),cert:readFileSync(cert)},(req,res)=>{
   if(req.headers.host!=="app.lostandfoundproject.org"){res.writeHead(421);res.end();return;}
   const upstream=proxyRequest({hostname:"127.0.0.1",port:3787,path:req.url,method:req.method,
    headers:{...req.headers,"x-forwarded-proto":"https","x-forwarded-host":req.headers.host}},next=>{
    res.writeHead(next.statusCode,next.headers);next.pipe(res);
   });
   upstream.on("error",()=>{res.writeHead(502);res.end();});
   req.pipe(upstream);
  });
  gateway.listen(0,"127.0.0.1");await once(gateway,"listening");
  try{
   const confirmationPath="/api/account/lfp-age-confirmation";
   const postConfirmation=(confirmedAdult,origin=canonical,who="member")=>new Promise((resolve,reject)=>{
    const cookie=[...localSessions.values()].find(x=>x.name===who).cookie;
    const payload=JSON.stringify({version:"lfp-member-18-v1",confirmedAdult});
    const req=tlsRequest({hostname:"127.0.0.1",port:gateway.address().port,servername:"app.lostandfoundproject.org",
     rejectUnauthorized:false,path:confirmationPath,method:"POST",
     headers:{host:"app.lostandfoundproject.org",cookie,origin,"content-type":"application/json",
      "content-length":Buffer.byteLength(payload)}},async res=>resolve({status:res.statusCode,body:(await body(res)).toString()}));
    req.on("error",reject);req.end(payload);
   });
   assert.equal((await postConfirmation(true,"https://other.fixture.invalid")).status,403);
   assert.equal((await postConfirmation(false)).status,400);
   assert.equal((await postConfirmation(true,canonical,"staff")).status,404);
   assert.equal((await postConfirmation(true,canonical,"outsideMember")).status,404);
   assert.equal(ageReceipts.size,0);
   failReceipt=true;
   assert.equal((await postConfirmation(true)).status,503);
   failReceipt=false;
   const saved=await postConfirmation(true);
   assert.equal(saved.status,200,saved.body);
   assert.equal(ageReceipts.size,1);
   passes+=6;
   console.log("Age confirmation HTTPS: same-origin, decline, retry and receipt passed.");
   if(browserBinary&&productionMode){
   const {chromium}=await import("@playwright/test");
   const browser=await chromium.launch({executablePath:browserBinary,args:["--no-proxy-server","--disable-background-networking","--host-resolver-rules=MAP * ~NOTFOUND"]});
   try {
    ageReceipts.clear();
    const personas=[{who:"member",viewport:{width:390,height:844}},
      {who:"previewAdmin",viewport:{width:1360,height:900}}];
    for(const [index,{who,viewport}] of personas.entries()){

     const context=await browser.newContext({baseURL:canonical,viewport,acceptDownloads:true,serviceWorkers:"block"});
     // Fulfill every app request from the local TLS gateway. Chromium never
     // visits the production site, and anything outside this origin is blocked.
     await context.route("**/*",async route=>{
      const request=route.request(),url=new URL(request.url());
      if(url.origin!==canonical||url.pathname.startsWith("/_next/webpack-hmr")){await route.abort();return;}
      const headers=await request.allHeaders();
      delete headers["accept-encoding"];
      const result=await new Promise((resolve,reject)=>{
       const upstream=tlsRequest({hostname:"127.0.0.1",port:gateway.address().port,servername:url.hostname,
        rejectUnauthorized:false,path:url.pathname+url.search,method:request.method(),
        headers:{...headers,host:url.host}},async res=>resolve({status:res.statusCode,
         headers:Object.fromEntries(Object.entries(res.headers).filter(([name])=>name!=="transfer-encoding")
           .map(([name,value])=>[name,Array.isArray(value)?value.join("\n"):value])),body:await body(res)}));
       upstream.on("error",reject);upstream.end(request.postDataBuffer());
      });
      await route.fulfill(result);
     });
     const session=[...localSessions.values()].find(x=>x.name===who);
     const [name,...value]=session.cookie.split("=");
     await context.addCookies([{name,value:value.join("="),url:canonical}]);
     const page=await context.newPage();
     page.setDefaultTimeout(20_000);
     page.on("pageerror",error=>console.warn("Fixture browser:",error.message));
     page.on("response",res=>{if(res.status()>=400&&new URL(res.url()).pathname.startsWith("/api/outreach/"))console.warn("Fixture HTTP:",res.status(),new URL(res.url()).pathname);});
     await page.goto("/discover",{waitUntil:"domcontentloaded"});
     await page.getByRole("link",{name:"Faith to Share",exact:true}).click();
     await page.getByRole("heading",{name:"Confirm your age for L&F"}).waitFor();
     const save=page.getByRole("button",{name:"Save confirmation"});
     assert.equal(await save.isEnabled(),false);
     assert.equal(ageReceipts.size,index);
     await page.getByRole("checkbox").check();
     const {expect}=await import("@playwright/test");
     await expect(save).toBeEnabled();
     failReceipt=true;
     await save.click();
     await page.getByText("Your confirmation wasn’t saved. Please try again.").waitFor();
     assert.equal(ageReceipts.size,index);
     failReceipt=false;
     const [response]=await Promise.all([page.waitForResponse(r=>r.url().endsWith("/api/account/lfp-age-confirmation")),save.click()]);
     assert.equal(response.status(),200,await response.text());
     await page.getByRole("link",{name:"Return to Faith to Share"}).click();
     await page.getByRole("heading",{name:"Faith to Share",exact:true}).waitFor();
     await page.getByRole("button",{name:"Load approved graphics"}).click();
     await page.getByRole("img",{name:"An orange rectangle"}).waitFor();
     const [dl]=await Promise.all([page.waitForEvent("download"),page.getByRole("link",{name:"Download",exact:true}).click()]);
     assert.equal(createHash("sha256").update(readFileSync(await dl.path())).digest("hex"),item.sha256);
     assert.ok(await page.locator("body").evaluate(body=>body.scrollWidth<=innerWidth));
     assert.equal(ageReceipts.size,index+1);
     await context.close();
    }
    console.log("Age confirmation: signed-in desktop and mobile-width browser passed, including retry and private download.");
   }finally{await browser.close();}
   }
  }finally{gateway.closeAllConnections();gateway.close();}
 }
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
 if(browserBinary&&!ageSmoke&&process.env.LFP_FIXTURE_DELETE_UI!=="1") {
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
 if(process.env.LFP_FIXTURE_EMPTY_QUEUE==="1"){
  assert.ok(browserBinary&&productionMode);
  const {chromium,expect}=await import("@playwright/test");
  const browser=await chromium.launch({executablePath:browserBinary,args:["--no-proxy-server","--disable-background-networking","--host-resolver-rules=MAP * ~NOTFOUND"]});
  try {
   const context=await browser.newContext({baseURL:app,serviceWorkers:"block"});
   await context.route("**/*",async route=>{
    const request=route.request(),url=new URL(request.url());
    if(url.origin!==app||request.method()!=="GET"){await route.abort();return;}
    const headers=await request.allHeaders();delete headers["accept-encoding"];
    const response=await fetch(url,{headers,redirect:"manual"});
    const mirrored=Object.fromEntries([...response.headers].filter(([name])=>!["transfer-encoding","content-encoding","content-length","connection"].includes(name)));
    await route.fulfill({status:response.status,headers:mirrored,body:Buffer.from(await response.arrayBuffer())});
   });
   const session=[...localSessions.values()].find(x=>x.name==="owner");
   const [name,...value]=session.cookie.split("=");
   await context.addCookies([{name,value:value.join("="),url:app}]);
   const page=await context.newPage();
   await page.goto("/admin/outreach",{waitUntil:"domcontentloaded"});
   await expect(page.getByRole("link",{name:"Open Meta Business Suite",exact:true})).toHaveAttribute("href","https://business.facebook.com/");
   await expect(page.getByRole("link",{name:"Open Canva queue",exact:true})).toHaveAttribute("href","https://www.canva.com/planner");
   await page.getByRole("button",{name:"Load draft queue"}).click();
   await expect(page.getByRole("heading",{name:"No drafts yet"})).toBeVisible();
   await expect(page.getByText("Submit the saved draft for review. An owner approves it.",{exact:true})).toBeVisible();
   await page.getByText("Caption previews and manual handoff",{exact:true}).click();
   await expect(page.getByRole("button",{name:"Verify approved handoff"})).toBeDisabled();
   assert.equal(rows.outreach_drafts.length,0);
   await context.close();
   console.log("Empty outreach queue guidance and safe manual handoff entry verified in Chromium.");
  }finally{await browser.close();}
 }
 const d=(await (await check(draft,"staff",201,write({action:"create",artworkId:id,content:data}))).json()).record;
 assert.equal(d.content.artwork.sha256,item.sha256);
 const submitted=(await (await check(draft,"staff",200,write({action:"submit",id:d.id,expectedRevision:d.revision}))).json()).record;
 const approved=(await (await check(draft,"owner",200,write({action:"approve",id:d.id,expectedRevision:submitted.revision}))).json()).record;
 assert.equal(approved.approval.content.artwork.sha256,item.sha256);
 if(process.env.LFP_FIXTURE_MANUAL_HANDOFF==="1"){
   const handoff=draft+`?handoff=${d.id}&revision=${approved.revision}`;
   const stale=draft+`?handoff=${d.id}&revision=${submitted.revision}`;
   await check(stale,"owner",409);
   await check(handoff,"outsideAdmin",403);
   const exported=await check(handoff,"owner",200);
   assert.equal(exported.headers.get("cache-control"),"private, no-store");
   const packet=await exported.json();
   assert.deepEqual(packet.destinations,[{key:"facebook",caption:"Fixture caption"},{key:"instagram",caption:"Fixture caption"}]);
   assert.equal(packet.artworkPath,route+`/${id}?download=1`);
   assert.equal(Object.hasOwn(packet,"approval"),false);
   assert.equal(Object.hasOwn(packet,"selection"),false);
   if(browserBinary&&productionMode){
    const {chromium,expect}=await import("@playwright/test");
    const browser=await chromium.launch({executablePath:browserBinary,args:["--no-proxy-server","--disable-background-networking","--host-resolver-rules=MAP * ~NOTFOUND"]});
    try {
     for(const viewport of [{width:390,height:844},{width:1360,height:900}]){
      const context=await browser.newContext({baseURL:app,viewport,serviceWorkers:"block",
        permissions:["clipboard-read","clipboard-write"]});
      await context.route("**/*",async route=>{
       const request=route.request(),url=new URL(request.url());
       if(url.origin!==app||request.method()!=="GET"){await route.abort();return;}
       const headers=await request.allHeaders();
       delete headers["accept-encoding"];
       const upstream=await fetch(url,{method:"GET",headers,redirect:"manual"});
       const mirrored=Object.fromEntries([...upstream.headers].filter(([name])=>
         !["transfer-encoding","content-encoding","content-length","connection"].includes(name)));
       await route.fulfill({status:upstream.status,headers:mirrored,body:Buffer.from(await upstream.arrayBuffer())});
      });
      const session=[...localSessions.values()].find(x=>x.name==="owner");
      const [name,...value]=session.cookie.split("=");
      await context.addCookies([{name,value:value.join("="),url:app}]);
      const page=await context.newPage();
      await page.goto("/admin/outreach",{waitUntil:"domcontentloaded"});
      await page.getByRole("button",{name:"Load draft queue"}).click();
      await page.getByRole("button",{name:/Approved · revision .*Fixture caption/}).click();
      await page.getByText("Caption previews and manual handoff",{exact:true}).click();
      await page.getByRole("button",{name:"Verify approved handoff"}).click();
      await expect(page.getByText(/Verified approved revision/)).toBeVisible();
      await expect(page.getByRole("link",{name:"Download approved artwork"})).toHaveAttribute("href",packet.artworkPath);
      await page.getByRole("button",{name:"Copy approved Facebook caption"}).click();
      await expect(page.getByText("Approved caption copied. Nothing was posted.",{exact:true})).toBeVisible();
      assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),packet.destinations[0].caption);
      const fit=await page.getByText("Caption previews and manual handoff",{exact:true}).evaluate(e=>{const box=e.closest("details");return box.scrollWidth<=box.clientWidth+2;});
      assert.equal(fit,true,"handoff panel fits within its admin column");
      await context.close();
     }
     console.log("Approved Business Suite handoff passed in desktop and phone-width Chromium, without visiting Meta.");
    }finally{await browser.close();}
   }

 }

 await check(route+"/"+id,"owner",200,{...action,headers:{...action.headers,"x-artwork-action":"archive"}});
 await check(route+"/"+id+"?download=1","member",404);
 if(process.env.LFP_FIXTURE_MANUAL_HANDOFF==="1"){
   const withdrawn=await check(draft+`?handoff=${d.id}&revision=${approved.revision}`,"owner",409);
   assert.deepEqual(await withdrawn.json(),{error:"artwork_not_available"});
 }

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
