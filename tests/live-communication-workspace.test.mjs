import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const read=p=>fs.readFileSync(p,"utf8");
test("personal notes use verified account identity and meeting attendance",()=>{
 const api=read("app/api/live/session/[sessionId]/personal-notes/route.ts");
 assert.match(api,/auth\.auth\.getUser\(\)/);
 assert.match(api,/study_session_live_presence/);
 assert.match(api,/!presence\.data&&!isMeetingHost/);
 assert.match(api,/\.eq\("user_id",ctx\.userId\)/);
 assert.match(api,/user_id:ctx\.userId/);
 assert.match(api,/\.eq\("revision",body\.revision\)/);
 assert.match(api,/23505/);
 assert.doesNotMatch(api,/body\.userId/);
});
test("private notes are separate, server-only and cascade on account removal",()=>{
 const sql=read("docs/live-personal-notes-schema-candidate.sql");
 assert.match(sql,/references auth\.users\(id\) on delete cascade/);
 assert.match(sql,/enable row level security/);
 assert.match(sql,/revoke all .*anon,authenticated/);
 assert.match(sql,/primary key\(session_id,user_id\)/);
});
test("workspace preserves notes between tab changes and hides facilitator tab from attendees",()=>{
 const ui=read("components/MeetingCommunicationWorkspace.tsx");
 assert.match(ui,/host&&<div/);
 assert.match(ui,/hidden=\{selected!=="personal"\}/);
 assert.match(ui,/facilitator=\{host\}/);
 assert.match(ui,/MeetingDirectContact/);
 assert.match(ui,/MeetingRoomChat/);
 const history=read("app/account/meeting-history/page.tsx");
 assert.match(history,/\.eq\("user_id",user.id\)/);
 assert.match(history,/sessions\.find\(s=>s.id===session\)/);
});

test("unified workspace and legacy communication path are mutually exclusive",()=>{
 const room=read("components/LfLiveRoom.tsx");
 assert.match(room,/communicationEnabled\?<MeetingCommunicationWorkspace/);
 assert.match(room,/!communicationEnabled&&<div id="lf-live-communications"><LiveCommunicationsPanel/);
 const api=read("app/api/live/session/[sessionId]/communications/route.ts");
 assert.match(api,/if \(communicationEnabled\(sessionId\)\) return null/);
 const oldRecap=read("app/live/[sessionId]/recap/page.tsx");
 assert.match(oldRecap,/isMeetingHost\(session,user.id\)/);
 assert.match(oldRecap,/if\(communicationEnabled\(sessionId\)\)redirect\(\x60\/account\/meeting-history\?session=/);
});

test("session pilot applies consistently to new and legacy routes",()=>{
 const rollout=read("lib/lf-live/communication-rollout.ts");
 assert.match(rollout,/import "server-only"/);
 assert.match(rollout,/LFP_LIVE_COMMUNICATION_TEST_SESSIONS/);
 assert.match(rollout,/uuid.test\(sessionId\)/);
 for(const p of ["app/live/[sessionId]/page.tsx","app/live/[sessionId]/recap/page.tsx","app/api/live/session/[sessionId]/communications/route.ts","app/api/live/session/[sessionId]/personal-notes/route.ts","app/api/live/session/[sessionId]/recap/route.ts","lib/lf-live/communication-access.ts"])assert.match(read(p),/communicationEnabled\(sessionId\)/);
 assert.match(read("app/account/meeting-history/page.tsx"),/communicationEnabled\(s.id\)/);
});
