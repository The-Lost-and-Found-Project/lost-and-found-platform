import {test} from "node:test";
import assert from "node:assert/strict";
import {createHmac} from "node:crypto";
import {readFileSync} from "node:fs";
import {pilotAccess,pilotToken} from "../lib/lf-live/100ms-pilot-policy.mjs";
import {parsePilotSummary,SYNTHETIC_SUMMARY} from "../lib/lf-live/100ms-summary.mjs";
const now=Date.UTC(2026,11,19,5,0);
const env={VERCEL_ENV:"preview",NODE_ENV:"production",LFP_100MS_PILOT_ENABLED:"true",LFP_100MS_PILOT_ISOLATED:"true",NEXT_PUBLIC_SUPABASE_URL:"https://synthetic-pilot.supabase.co",LFP_100MS_PILOT_EXPIRES_AT:new Date(now+600000).toISOString(),LFP_100MS_PILOT_USER_IDS:"host,guest,assigned",LFP_100MS_PILOT_HOST_IDS:"host,outsider",LFP_100MS_PILOT_BREAKOUT_USER_IDS:"assigned",LFP_100MS_APP_ACCESS_KEY:"fake-key",LFP_100MS_APP_SECRET:"fake-secret",LFP_100MS_PILOT_MAIN_ROOM_ID:"a".repeat(24),LFP_100MS_PILOT_BREAKOUT_ROOM_ID:"b".repeat(24)};
test("production and disabled deployments cannot access pilot",()=>{
 for(const change of [{VERCEL_ENV:"production"},{VERCEL_ENV:"",NODE_ENV:"production"},{LFP_100MS_PILOT_ENABLED:"false"},{LFP_100MS_PILOT_ISOLATED:"false"},{NEXT_PUBLIC_SUPABASE_URL:"https://lsxaadzyonvvdbzewpql.supabase.co"},{NEXT_PUBLIC_SUPABASE_URL:"https://mnrwybmsalvnyloquvan.supabase.co"},{LFP_100MS_PILOT_EXPIRES_AT:new Date(now-1).toISOString()},{LFP_100MS_PILOT_EXPIRES_AT:new Date(now+86400001).toISOString()}])assert.equal(pilotAccess({...env,...change},"host",now),null);
 assert.ok(pilotAccess({...env,VERCEL_ENV:"",NODE_ENV:"development"},"host",now));
});
test("only allowlisted testers, and no role or room from client",()=>{
 assert.equal(pilotAccess(env,"outsider",now),null);
 assert.equal(pilotAccess(env,"other",now),null);
 assert.equal(pilotToken(env,"guest","breakout",now),null);
 assert.equal(pilotToken(env,"host","arbitrary",now),null);
 assert.ok(pilotToken(env,"assigned","breakout",now));
});
test("distinct dedicated rooms and credentials required",()=>{
 for(const change of [{LFP_100MS_PILOT_BREAKOUT_ROOM_ID:env.LFP_100MS_PILOT_MAIN_ROOM_ID},{LFP_100MS_APP_SECRET:""},{LFP_100MS_PILOT_MAIN_ROOM_ID:"room"}]){
 assert.equal(pilotAccess({...env,...change},"host",now).configured,false);
 assert.equal(pilotToken({...env,...change},"host","main",now),null);
 }
});
test("JWT uses server role, dedicated room, short expiration and HS256 signature",()=>{
 for(const [id,room,role,target] of [["host","breakout","pilot-host",env.LFP_100MS_PILOT_BREAKOUT_ROOM_ID],["guest","main","pilot-participant",env.LFP_100MS_PILOT_MAIN_ROOM_ID]]){
 const {token}=pilotToken(env,id,room,now);
 const [a,b,c]=token.split(".");
 const claims=JSON.parse(Buffer.from(b,"base64url").toString());
 assert.equal(claims.role,role);assert.equal(claims.room_id,target);assert.equal(claims.user_id,id);
 assert.equal(claims.exp,now/1000+300);assert.equal(claims.type,"app");assert.equal(claims.version,2);
 assert.equal(c,createHmac("sha256",env.LFP_100MS_APP_SECRET).update(a+"."+b).digest("base64url"));
 assert.ok(!token.includes(env.LFP_100MS_APP_SECRET));
 }
});
test("provider summary maps only recognized fields and excludes speaker metadata",()=>{
 const sample=structuredClone(SYNTHETIC_SUMMARY);
 sample.summary.sections.push({title:"Speakers",format:"bullets",bullets:["Private name"]});
 const draft=parsePilotSummary(sample);
 assert.match(draft.discussion,/Luke 15/);assert.match(draft.nextSteps,/Read Luke/);
 assert.ok(!JSON.stringify(draft).includes("Private name"));
});
test("malformed, oversized or empty summaries rejected",()=>{
 for(const input of [null,{summary:{sections:[]}},{summary:{sections:[{title:"Agenda",format:"bullets",bullets:[42]}]}},{summary:{sections:[{title:"Short Summary",format:"paragraph",paragraph:"a".repeat(5001)}]}},{summary:{sections:[{title:"Agenda",format:"paragraph",paragraph:"a"},{title:"Agenda",format:"paragraph",paragraph:"b"}]}}])assert.throws(()=>parsePilotSummary(input));
});
test("pilot uses private route and no recording or publish API",()=>{
 const ui=readFileSync(new URL("../components/HundredMsPilot.tsx",import.meta.url),"utf8");
 assert.match(ui,/\/api\/live\/100ms-pilot\/token/);
 assert.match(ui,/isAudioMuted:true,isVideoMuted:true/);
 assert.match(ui,/setLocalAudioEnabled\(false\).*setLocalVideoEnabled\(false\).*leave\(\)/);
 assert.doesNotMatch(ui,/startRecording|startRTMP|startHLS|\/recap\/publish|localStorage\.setItem/);
 const normal=readFileSync(new URL("../app/api/live/session/[sessionId]/route.ts",import.meta.url),"utf8");
 assert.match(normal,/createDailyMeetingToken/);assert.doesNotMatch(normal,/100ms/);
});
