// Synthetic full-stack meeting API acceptance; real local Auth and PostgREST.
// Strict localhost guards; never inspect or write to hosted ministry systems.
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as pause } from "node:timers/promises";
import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const proc = spawnSync("supabase", ["status", "-o", "env"], {
  cwd: root, encoding: "utf8", timeout: 15_000,
});
if (proc.status !== 0) throw new Error("Disposable local Supabase must be running.");
const env = Object.fromEntries(proc.stdout.split(/\r?\n/).filter((s) => /^[A-Z_]+=/.test(s)).map((s) => {
  const i = s.indexOf("=");
  return [s.slice(0, i), s.slice(i + 1).replace(/^["']|["']$/g, "")];
}));
const api = new URL(env.API_URL || "");
const db = new URL(env.DB_URL || "");
if (api.protocol !== "http:" || !["localhost","127.0.0.1"].includes(api.hostname)
  || api.port !== "54321" || api.pathname !== "/"
  || !["postgres:","postgresql:"].includes(db.protocol)
  || !["localhost","127.0.0.1"].includes(db.hostname)
  || db.port !== "54322" || db.pathname !== "/postgres") {
  throw new Error("Refusing a non-disposable Supabase backend.");
}
assert.ok(env.ANON_KEY && env.SERVICE_ROLE_KEY, "Missing disposable Supabase credentials");
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const service = createClient(env.API_URL, env.SERVICE_ROLE_KEY, options);
const pass = "LocalHttp-" + randomUUID() + "!9";
const nonce = randomUUID().slice(0, 10);
const emails = ["host","alice","bob","outsider"].map(role=>"lfp-live-"+nonce+"-"+role+"@example.test");
const ids = [], sessions = [], studies = [];
let server;
let logs = "";
let assertions = 0;
function check(value, msg) {
  assert.ok(value, msg);
  assertions++;
  console.log("PASS " + msg);
}
function execSql(sql) {
  const x = spawnSync("psql", ["-X","-q","-v","ON_ERROR_STOP=1","-d",env.DB_URL], {
    input: sql, encoding: "utf8", timeout: 15_000,
  });
  if (x.status !== 0) throw new Error("Local fixture SQL failed: " + (x.stderr || "").slice(-1000));
}
async function insertOne(table, payload) {
  const { data, error } = await service.from(table).insert(payload).select("id").single();
  if (error) throw new Error("Local " + table + " fixture failed: " + error.message);
  return data.id;
}
async function loginCookie(email) {
  const jar = new Map();
  const ssr = createServerClient(env.API_URL, env.ANON_KEY, {
    cookies: {
      getAll: () => Array.from(jar, ([name, value]) => ({ name, value })),
      setAll: (items) => items.forEach(({ name, value }) => jar.set(name, value)),
    },
  });
  const { error } = await ssr.auth.signInWithPassword({ email, password: pass });
  if (error) throw new Error("Local synthetic SSR login failed: " + error.message);
  check(jar.size > 0, "SSR authentication issued a local session cookie");
  return Array.from(jar, ([name, value]) =>
    encodeURIComponent(name) + "=" + encodeURIComponent(value)).join("; ");
}
const origin = "http://127.0.0.1:39878";
async function request(path, cookie = "") {
  const response = await fetch(origin + path, {
    redirect: "manual", headers: cookie ? { Cookie: cookie } : {},
    signal: AbortSignal.timeout(20_000),
  });
  return { status: response.status, location: response.headers.get("location") || "",
    text: await response.text() };
}
async function awaitServer() {
  for (let n = 0; n < 120; n++) {
    if (server.exitCode !== null) break;
    try {
      const r = await fetch(origin + "/", { redirect: "manual", signal: AbortSignal.timeout(2_000) });
      await r.body?.cancel();
      return;
    } catch { await pause(350); }
  }
  throw new Error("Local Next.js server did not start: " + logs.slice(-1600));
}
async function operation(path,cookie="",method="GET",body){
 const response=await fetch(origin+path,{method,redirect:"manual",headers:{...(cookie?{Cookie:cookie}:{}),...(body===undefined?{}:{"Content-Type":"application/json"})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(30_000)});
 const data=await response.json().catch(()=>null);
 return {status:response.status,data};
}
async function expect(path,cookie,method,body,status,label){
 const result=await operation(path,cookie,method,body);
 check(result.status===status,label+" (expected "+status+", received "+result.status+")");
 return result.data;
}
async function insert(table,payload){
 const {error}=await service.from(table).insert(payload);if(error)throw Error("Local fixture "+table+": "+error.message);
}
async function update(table,payload,match){
 const {error}=await service.from(table).update(payload).match(match);if(error)throw Error("Local fixture "+table+": "+error.message);
}
try {
 for(const email of emails){
  const {data,error}=await service.auth.admin.createUser({email,password:pass,email_confirm:true});
  if(error)throw Error("Synthetic user setup: "+error.message);
  ids.push(data.user.id);
 }
 const [host,alice,bob,outsider]=ids;
 // Only existing fixture tables need setup grants on this disposable baseline.
 // Do not grant any new communication table or RPC access: their real migration
 // grants are part of the test.
 execSql("grant select,insert,update,delete on public.study_sessions,public.study_session_participants,public.study_session_live_presence to service_role; update public.profiles set is_active=true where id in ("+ids.map(id=>"'"+id+"'").join(",")+");");
 const session=await insertOne("study_sessions",{meeting_type:"general",meeting_title:"Synthetic live communication",ministry_slug:"hearth",scheduled_start:new Date().toISOString(),status:"live",live_started_at:new Date().toISOString(),created_by:host,facilitator_user_id:host});sessions.push(session);
 await insert("study_session_participants",[host,alice,bob].map(user_id=>({study_session_id:session,user_id})));
 await insert("study_session_live_presence",[host,alice,bob].map(user_id=>({session_id:session,user_id})));
 const room=await insertOne("study_session_breakout_rooms",{session_id:session,display_name:"Synthetic breakout",daily_room_name:"synthetic-"+nonce,created_by:host});
 const [h,a,b,o]=await Promise.all(emails.map(loginCookie));
 try{const existing=await fetch(origin+"/",{signal:AbortSignal.timeout(750)});await existing.body?.cancel();throw Error("Local HTTP test port is already occupied")}catch(error){if(error.message==="Local HTTP test port is already occupied")throw error}
 server=spawn(process.execPath,["node_modules/next/dist/bin/next","dev","-p","39878","-H","127.0.0.1"],{cwd:root,env:{...process.env,VERCEL_ENV:"development",NEXT_PUBLIC_SUPABASE_URL:env.API_URL,NEXT_PUBLIC_SUPABASE_ANON_KEY:env.ANON_KEY,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:env.ANON_KEY,SUPABASE_SERVICE_ROLE_KEY:env.SERVICE_ROLE_KEY,LFP_LIVE_COMMUNICATION_ENABLED:"false",LFP_LIVE_COMMUNICATION_TEST_SESSIONS:session,RESEND_API_KEY:"",DAILY_API_KEY:"",DAILY_DOMAIN:"",ZEFFY_API_KEY:"",OPENAI_API_KEY:"",TURNSTILE_SECRET_KEY:"",VAPID_PRIVATE_KEY:"",CRON_SECRET:"",INTERNAL_API_SECRET:""},stdio:["ignore","pipe","pipe"]});
 for(const stream of [server.stdout,server.stderr]){stream.setEncoding("utf8");stream.on("data",s=>{logs=(logs+s).slice(-3000)})}
 await awaitServer();
 const base="/api/live/session/"+session;
 const chat=base+"/room-chat",contact=base+"/direct-contact",notes=base+"/personal-notes",recap=base+"/recap";
 for(const path of [chat+"?room=main",contact,notes,recap]){await expect(path,"","GET",undefined,403,"Anonymous denied "+path.split("/").at(-1));await expect(path,o,"GET",undefined,403,"Unassigned user denied "+path.split("/").at(-1))}
 await expect(chat,a,"POST",{body:"Synthetic main chat",roomId:null},201,"Attendee posts to main room");
 let read=await expect(chat+"?room=main",b,"GET",undefined,200,"Second attendee reads shared main room");
 check(read.messages.some(m=>m.body==="Synthetic main chat"),"Shared message reaches another authorized participant");
 await expect(chat,b,"DELETE",{id:read.messages[0].id,roomId:null},403,"Attendee cannot moderate");
 await expect(chat,h,"DELETE",{id:read.messages[0].id,roomId:null},200,"Host can moderate current room");
 read=await expect(chat+"?room=main",b,"GET",undefined,200,"Read after moderation");
 check(!read.messages.some(m=>m.body==="Synthetic main chat"),"Removed message is no longer visible");
 await insert("study_session_breakout_assignments",{session_id:session,user_id:alice,room_id:room,assigned_by:host});
 await expect(chat+"?room=main",a,"GET",undefined,409,"Moved participant cannot continue reading old room");
 await expect(chat,a,"POST",{body:"Synthetic breakout only",roomId:room},201,"Moved participant posts in assigned breakout");
 await expect(chat+"?room="+room,b,"GET",undefined,409,"Main room participant cannot read breakout");
 // The host can read one selected active breakout's chat; writes remain room-scoped.
 const hostBreakout=await expect(chat+"?room="+room,h,"GET",undefined,200,"Host can read the selected active breakout chat");
 check(hostBreakout.messages.some(m=>m.body==="Synthetic breakout only"),"Host sees message from the selected breakout");
 await expect(chat,h,"POST",{body:"Synthetic host write should be blocked",roomId:room},409,"Host cannot post to an unjoined breakout");
 const hostMain=await expect(chat+"?room=main",h,"GET",undefined,200,"Host can return to the main chat without changing rooms");
 check(!hostMain.messages.some(m=>m.body==="Synthetic breakout only"),"Main chat does not aggregate breakout messages");
 read=await expect(chat+"?room=main",b,"GET",undefined,200,"Main room remains readable");
 check(!read.messages.some(m=>m.body==="Synthetic breakout only"),"Breakout chat is isolated");
 await expect(contact,a,"POST",{body:"Synthetic private Alice"},201,"Attendee contacts assigned host");
 await expect(contact+"?attendee="+alice,b,"GET",undefined,403,"Second attendee cannot read Alice thread");
 read=await expect(contact,b,"GET",undefined,200,"Second attendee reads own thread");
 check(!read.messages.some(m=>m.body==="Synthetic private Alice"),"Private message never appears in second attendee inbox");
 read=await expect(contact+"?attendee="+alice,h,"GET",undefined,200,"Assigned host reads Alice thread");
 check(read.messages.some(m=>m.body==="Synthetic private Alice"),"Host receives direct message");
 await expect(contact,h,"POST",{attendeeId:alice,body:"Synthetic host reply"},201,"Host replies to existing thread");
 read=await expect(contact,a,"GET",undefined,200,"Alice reads her thread");
 check(read.messages.some(m=>m.body==="Synthetic host reply"),"Reply reaches intended attendee");
 const replyId=read.messages.find(m=>m.body==="Synthetic host reply").id;
 const incoming=await expect(contact+"?summary=unread",a,"GET",undefined,200,"Alice sees unread reply count");
 check(incoming.unread===1,"Exactly one incoming unread reply");
 await expect(contact,b,"POST",{action:"read",ids:[replyId]},200,"Unrelated read receipt is a scoped no-op");
 const preserved=await expect(contact+"?summary=unread",a,"GET",undefined,200,"Alice unread count after unrelated read receipt");
 check(preserved.unread===1,"Another attendee cannot mark Alice's message read");
 await expect(contact,a,"POST",{action:"read",ids:[replyId]},200,"Alice marks own received message read");
 const cleared=await expect(contact+"?summary=unread",a,"GET",undefined,200,"Alice unread count after own read receipt");
 check(cleared.unread===0,"Read receipt clears only intended conversation");
 await update("study_session_live_presence",{last_seen_at:new Date(Date.now()-300000).toISOString()},{session_id:session,user_id:bob});
 await expect(chat+"?room=main",b,"GET",undefined,403,"Stale presence cannot access room chat");
 await expect(contact,b,"GET",undefined,403,"Stale presence cannot access private contact");
 await update("study_session_live_presence",{last_seen_at:new Date().toISOString()},{session_id:session,user_id:bob});
 await update("study_sessions",{facilitator_user_id:bob},{id:session});
 await expect(contact+"?attendee="+alice,b,"GET",undefined,403,"Replacement host cannot open former host private thread");
 const newHostInbox=await expect(contact,b,"GET",undefined,200,"Replacement host opens own inbox");
 check(newHostInbox.threads.length===0,"Former host conversations do not appear in replacement host inbox");
 await expect(contact,b,"POST",{attendeeId:alice,body:"Unsolicited host contact"},403,"Replacement host cannot initiate private thread");
 await expect(contact,a,"POST",{body:"Synthetic message to replacement host"},201,"Attendee can initiate fresh thread with replacement host");
 const newHost=await expect(contact+"?attendee="+alice,b,"GET",undefined,200,"Replacement host reads new attendee-initiated conversation");
 check(newHost.messages.length===1&&newHost.messages[0].body==="Synthetic message to replacement host","New thread contains no former host messages");
 await expect(contact+"?attendee="+alice,h,"GET",undefined,403,"Former host cannot read Alice thread after reassignment");
 await update("study_sessions",{facilitator_user_id:host},{id:session});
 execSql("update public.profiles set is_active=false where id='"+alice+"';");
 await expect(chat+"?room="+room,a,"GET",undefined,403,"Inactive account denied chat");
 await expect(contact,a,"GET",undefined,403,"Inactive account denied private contact");
 await expect(notes,a,"GET",undefined,403,"Inactive account denied personal notes");
 await expect(recap,a,"GET",undefined,403,"Inactive account denied recap");
 execSql("update public.profiles set is_active=true where id='"+alice+"';");
 execSql("delete from public.study_session_participants where study_session_id='"+session+"' and user_id='"+alice+"';");
 await expect(chat+"?room="+room,a,"GET",undefined,403,"Removed participant loses room chat access");
 await expect(contact,a,"GET",undefined,403,"Removed participant loses direct contact access");
 await insert("study_session_participants",{study_session_id:session,user_id:alice});
 await expect(notes,a,"PUT",{body:"Synthetic private notes A",revision:0},200,"Alice saves private notes");
 await expect(notes,a,"PUT",{body:"Stale edit",revision:0},409,"Stale note revision rejected");
 read=await expect(notes,b,"GET",undefined,200,"Bob reads own notes");
 check(read.note.body==="","Bob cannot read Alice notes");
 read=await expect(notes,h,"GET",undefined,200,"Host reads own notes");
 check(read.note.body==="","Host cannot read attendee private notes");
 const content={scripture:"James 1:2-4",highlights:"Synthetic public recap",discussion:"",resources:"",application:"",nextSteps:""};
 await expect(recap,h,"PUT",{action:"save",revision:0,content},403,"Recap cannot be edited during live meeting");
 await update("study_sessions",{status:"completed",live_ended_at:new Date().toISOString()},{id:session});
 await expect(chat+"?room=main",b,"GET",undefined,403,"Ended meeting chat is closed");
 await expect(contact,a,"GET",undefined,403,"Ended meeting private contact is closed");
 read=await expect(notes,a,"GET",undefined,200,"Private notes stay available after meeting");
 check(read.note.body==="Synthetic private notes A","Saved private note is retained");
 // Real signed-in route checks in the disposable CI database. Nothing is saved or shared by opening the suggestion.
 // Hosted Production has service-role SELECT on this table. Mirror that existing read ACL
 // only inside the disposable local runner, and seed rows through its fixture connection.
 check(/^[0-9a-f-]{36}$/i.test(session)&&/^[0-9a-f-]{36}$/i.test(host),"Fixture identifiers are generated UUIDs");
 execSql("grant select on public.study_session_live_posts to service_role; "
   +"insert into public.study_session_live_posts(session_id,author_user_id,post_type,title,scripture_reference,is_published) values "
   +"('"+session+"','"+host+"','scripture','CI opening reading','James 1:2-4',true),"
   +"('"+session+"','"+host+"','announcement','CI shared closing action',null,true),"
   +"('"+session+"','"+host+"','announcement','CI unpublished marker',null,false);");
 read=await expect(recap,h,"GET",undefined,200,"Host opens private automatic recap suggestion");
 check(read.autoDraft?.status==="prepared"&&read.recap?.revision===0&&read.recap?.status==="draft","Suggestion has not been saved");
 check(read.recap.content.scripture.includes("CI opening reading")&&read.recap.content.highlights.includes("CI shared closing action"),"Suggestion uses published host material");
 check(!JSON.stringify(read).includes("CI unpublished marker")&&!JSON.stringify(read).includes("Synthetic private notes A"),"Unpublished material and private notes stay excluded");
 read=await expect(recap,a,"GET",undefined,200,"Attendee opens recap before host approval");
 check(read.recap===null,"Attendee never sees the unsaved host suggestion");
 const autoRow=await service.from("study_session_recaps").select("session_id").eq("session_id",session).maybeSingle();
 check(!autoRow.error&&autoRow.data===null,"Opening the automatic recap did not write a record");
 await expect(recap,a,"PUT",{action:"save",revision:0,content},403,"Attendee cannot create recap");
 await expect(recap,h,"PUT",{action:"save",revision:0,content},200,"Host saves recap draft");
 read=await expect(recap,b,"GET",undefined,200,"Attendee checks unpublished recap");
 check(read.recap===null,"Draft stays private");
 await expect(recap,h,"PUT",{action:"publish",revision:1,content},400,"Publication requires explicit confirmation");
 await expect(recap,h,"PUT",{action:"publish",revision:1,content:{...content,highlights:"Changed after review"},confirmPublic:true},409,"Changed draft cannot bypass review");
 await expect(recap,h,"PUT",{action:"publish",revision:1,content,confirmPublic:true},200,"Host publishes exact approved draft");
 read=await expect(recap,b,"GET",undefined,200,"Attendee reads published recap");
 check(read.recap.content.highlights==="Synthetic public recap"&&!JSON.stringify(read).includes("Synthetic private"),"Published recap contains only approved content");
 await expect(recap,o,"GET",undefined,403,"Non-attendee cannot read recap");
 await expect(recap,h,"PUT",{action:"withdraw",revision:2,content},200,"Host withdraws recap");
 read=await expect(recap,b,"GET",undefined,200,"Attendee checks withdrawn recap");
 check(read.recap===null,"Withdrawal hides recap from attendee");
 console.log("LOCAL LIVE COMMUNICATION HTTP PASS: "+assertions+" checks");
}finally{
 if(server){server.kill("SIGTERM");await pause(400);if(server.exitCode===null)server.kill("SIGKILL")}
 for(const id of sessions.reverse()){const {error}=await service.from("study_sessions").delete().eq("id",id);if(error)console.warn("Local cleanup: "+error.message)}
 for(const id of ids)await service.auth.admin.deleteUser(id);
}
