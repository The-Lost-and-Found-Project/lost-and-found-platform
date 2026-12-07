import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
test("approved compact layout defaults on independently of communications storage rollout",()=>{
 const room=fs.readFileSync("components/LfLiveRoom.tsx","utf8");
 const page=fs.readFileSync("app/live/[sessionId]/page.tsx","utf8");
 assert.match(room,/compactLayout=true/);
 assert.match(room,/const compactWorkspace=compactLayout\|\|communicationEnabled/);
 assert.match(page,/compactLayout=\{process.env.LFP_LIVE_COMPACT_LAYOUT_DISABLED!=="true"\}/);
 assert.match(page,/communicationEnabled=\{communicationEnabled\(sessionId\)\}/);
 assert.match(room,/communicationEnabled\?<MeetingCommunicationWorkspace/);
 assert.match(room,/hidden=\{legacyView!=="communication"\}[^\n]*<LiveCommunicationsPanel/);
 assert.match(room,/hidden=\{legacyView!=="prompts"\}[^\n]*<LiveFeedPanel/);
 assert.match(room,/data.host&&<div hidden=\{legacyView!=="teaching"\}/);
 assert.match(room,/!compactWorkspace&&\(!communicationEnabled&&<div id="lf-live-communications"/);
 assert.match(room,/!compactWorkspace&&!communicationEnabled&&data\?\.host&&<aside id="lf-live-private-notes"/);
});
