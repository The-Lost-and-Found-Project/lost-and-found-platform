import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {contactThread,roomMatches,cleanMeetingMessage} from "../lib/lf-live/communication-policy.mjs";
const read=p=>fs.readFileSync(p,"utf8");
test("attendee can contact only their session host, no arbitrary participant DM",()=>{
 const context={userId:"a",hostId:"host",attended:true};
 assert.deepEqual(contactThread(context),{hostId:"host",attendeeId:"a"});
 assert.equal(contactThread({...context,requestedAttendeeId:"b"}),null);
 assert.equal(contactThread({...context,attended:false}),null);
});
test("host can reply only to existing attendee thread",()=>{
 const context={userId:"host",hostId:"host",attended:true,requestedAttendeeId:"a"};
 assert.equal(contactThread(context),null);
 assert.deepEqual(contactThread({...context,existingThread:true}),{hostId:"host",attendeeId:"a"});
 assert.equal(contactThread({...context,existingThread:true,requestedAttendeeId:"host"}),null);
});
test("room scope must match current assignment and message limits",()=>{
 assert.equal(roomMatches(null,null),true);
 assert.equal(roomMatches("room-a","room-b"),false);
 assert.equal(roomMatches(undefined,null),false);
 assert.equal(roomMatches("room-a","room-a"),true);
 assert.equal(cleanMeetingMessage(" hello "),"hello");
 assert.equal(cleanMeetingMessage(" "),null);
 assert.equal(cleanMeetingMessage("a".repeat(2001)),null);
});
test("API scopes chat by verified session room, private messages by host and attendee",()=>{
 const base="app/api/live/session/[sessionId]";
 const chat=read(base+"/room-chat/route.ts"),direct=read(base+"/direct-contact/route.ts"),access=read("lib/lf-live/communication-access.ts");
 assert.match(access,/auth\.auth\.getUser\(\)/);
 assert.match(access,/study_session_live_presence/);
 assert.match(access,/study_session_participants/);
 assert.match(access,/session\.data\.status!=="live"/);
 assert.match(chat,/rpc\("live_room_chat_operation"/);
 assert.match(chat,/p_user:ctx.userId,p_room:room/);
 assert.match(chat,/validRoom\(body\?\.roomId\)/);
 assert.match(direct,/\.eq\("host_id",scope\.hostId\)\.eq\("attendee_id",scope\.attendeeId\)/);
 assert.match(direct,/\.neq\("author_id",ctx\.userId\)/);
 assert.match(direct,/author_id:ctx\.userId/);
 assert.doesNotMatch(direct,/body\.hostId|body\.authorId/);
});
test("message tables isolated and client roles denied",()=>{
 const sql=read("docs/live-communication-messages-schema-candidate.sql");
 assert.match(sql,/create table public\.study_session_room_chat/);
 assert.match(sql,/create table public\.study_session_direct_contact/);
 assert.match(sql,/check\(author_id in\(host_id,attendee_id\)\)/);
 assert.match(sql,/foreign key\(session_id,room_id\)/);
 assert.match(sql,/revoke all .*anon,authenticated/);
});

test("moderation checks host identity and current room and excludes removed messages",()=>{
 const chat=read("app/api/live/session/[sessionId]/room-chat/route.ts");
 const moderation=chat.slice(chat.indexOf("export async function DELETE"));
 assert.match(moderation,/if\(!ctx\?\.host\)/);
 assert.match(moderation,/operate\(ctx,body.roomId,"remove",null,body.id\)/);
 const sql=read("docs/live-room-chat-atomic-candidate.sql");
 assert.match(sql,/room_id is not distinct from p_room/);
 assert.match(sql,/p_action=\x27remove\x27 and a.host/);
 assert.match(sql,/m.session_id=a.id and m.room_id is not distinct from a.room_id/);
 assert.match(sql,/m.removed_at is null/);
 assert.match(sql,/security invoker/);
 assert.match(sql,/revoke all on function .* from public,anon,authenticated,service_role/);
});

test("unread indicator is recipient-scoped, count-only and works outside contact tab",()=>{
 const api=read("app/api/live/session/[sessionId]/direct-contact/route.ts");
 const summary=api.slice(api.indexOf('get("summary")==="unread"'),api.indexOf('const requested=request.nextUrl'));
 assert.match(summary,/select\("id",\{count:"exact",head:true\}\)/);
 assert.match(summary,/\.eq\("session_id",sessionId\)\.eq\("host_id",ctx.hostId\)\.neq\("author_id",ctx.userId\)\.is\("read_at",null\)/);
 assert.match(summary,/if\(!ctx.host\)query=query.eq\("attendee_id",ctx.userId\)/);
 assert.match(summary,/return reply\(\{unread:count\}\)/);
 assert.doesNotMatch(summary,/select\("body|update\(/);
 const ui=read("components/MeetingCommunicationWorkspace.tsx");
 assert.match(ui,/direct-contact\?summary=unread/);
 assert.match(ui,/document.visibilityState==="hidden"/);
 assert.match(ui,/window.setInterval\(\(\)=>void refresh\(\),10000\)/);
 assert.match(ui,/unread private messages/);
 assert.match(ui,/controller.abort\(\)/);
});
