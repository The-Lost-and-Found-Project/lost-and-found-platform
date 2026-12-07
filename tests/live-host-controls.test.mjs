import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { isMeetingHost } from "../lib/lf-live/meeting-host.mjs";
const read=path=>fs.readFileSync(path,"utf8");
const base="app/api/live/session/[sessionId]";
test("only the designated host can manage a meeting even when another user is an administrator",()=>{
 const session={facilitator_user_id:"host",created_by:"creator"};
 assert.equal(isMeetingHost(session,"host"),true);
 for(const id of ["creator","admin","member","supervisor",""])assert.equal(isMeetingHost(session,id),false);
 assert.equal(isMeetingHost({facilitator_user_id:null,created_by:"creator"},"creator"),true);
 assert.equal(isMeetingHost({facilitator_user_id:null,created_by:null},"admin"),false);
});
test("breakout creation and other management operations require server host",()=>{
 const source=read(base+"/breakouts/route.ts");
 assert.match(source,/const host = isMeetingHost\(session, user.id\)/);
 assert.match(source,/\["create", "assign", "toggle-choice", "close-all", "set-briefing"\]\.includes\(action\) && !ctx.host/);
 assert.match(source,/host: ctx.host/);
 assert.match(source,/!ctx.host && !candidate.allow_self_select/);
 assert.match(source,/owner: ctx.host/);
});
test("stage controls and resources require actual host on all server routes",()=>{
 for(const path of ["state","study","custom-slides","scripture","emmaus"]){
  const source=read(base+"/"+path+"/route.ts");
  assert.match(source,/isMeetingHost\(/);
  assert.match(source,/Meeting host access required/);
 }
 const join=read(base+"/route.ts");
 assert.match(join,/owner:host/);
 assert.match(join,/slides=host\?facilitatorSlides/);
 assert.match(join,/facilitator,supervisor,host/);
});
test("participant can see shared stage without stage controls or slide catalog",()=>{
 const room=read("components/LfLiveRoom.tsx");
 assert.match(room,/snapshot\?\.host===true/);
 assert.match(room,/\{data\?\.host&&<section id="lf-live-resources"/);
 assert.match(room,/\{data\?\.host&&<section aria-label="Presentation controls"/);
 assert.match(room,/function setSlide\(next:number\)\{if\(!data\?\.host\)return/);
 assert.match(room,/<StudyCard data=\{data\} slide=\{slide\}/);
 assert.doesNotMatch(room,/sendAppMessage\?\.\(\{type:"lfp-live-state"/);
 assert.match(room,/\/state[^\n]*cache:"no-store"/);
});
test("muted media uses neutral buttons and diagonal red icon slash",()=>{
 const room=read("components/LfLiveRoom.tsx");
 assert.match(room,/aria-pressed=\{mic\} className="[^"]*bg-white\/10[^"]*"[^>]*><LiveIcon name="mic" off=\{!mic\}/);
 assert.match(room,/aria-pressed=\{cam\} className="[^"]*bg-white\/10[^"]*"[^>]*><LiveIcon name="camera" off=\{!cam\}/);
 assert.match(room,/off&&<path d="M3 3L21 21" stroke="#f87171"/);
});
