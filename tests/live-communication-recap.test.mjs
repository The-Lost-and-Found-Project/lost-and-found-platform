import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {normalizeRecap,canReadRecap,hasRecapContent,RECAP_FIELDS} from "../lib/lf-live/recap-policy.mjs";
const empty=Object.fromEntries(Object.keys(RECAP_FIELDS).map(k=>[k,""]));
test("recap accepts only approved public content fields",()=>{
 assert.deepEqual(normalizeRecap({...empty,scripture:" James 1:2–4 "}),{...empty,scripture:"James 1:2–4"});
 assert.equal(normalizeRecap({...empty,privateNotes:"secret"}),null);
 assert.equal(normalizeRecap({...empty,directMessages:[]}),null);
 assert.equal(normalizeRecap({...empty,scripture:"x".repeat(4001)}),null);
 assert.equal(hasRecapContent(empty),false);
 assert.equal(hasRecapContent({...empty,application:"Trust Christ"}),true);
});
test("only host can see draft and only attended members see published recap after end",()=>{
 for(const ended of [false,true])for(const host of [false,true])for(const attended of [false,true])for(const recordStatus of ["draft","published",undefined])assert.equal(canReadRecap({ended,host,attended,recordStatus}),ended&&(host||(attended&&recordStatus==="published")));
});
test("recap route uses authenticated identity and optimistic exact approval",()=>{
 const api=fs.readFileSync("app/api/live/session/[sessionId]/recap/route.ts","utf8");
 assert.match(api,/isMeetingHost\(session.data,user.id\)/);
 assert.match(api,/study_session_live_presence/);
 assert.match(api,/if\(!ctx.host\)query=query.eq\("status","published"\)/);
 assert.match(api,/if\(!ctx\?\.host\|\|!ctx.ended\)/);
 assert.match(api,/JSON.stringify\(previous\)!==JSON.stringify\(content\)/);
 assert.match(api,/body.confirmPublic!==true/);
 assert.match(api,/\.eq\("revision",body.revision\)/);
 assert.doesNotMatch(api,/study_session_personal_notes|study_session_direct_contact|study_session_facilitator_notes|study_session_room_chat/);
});
test("history and end flow preserve access checks",()=>{
 const history=fs.readFileSync("app/account/meeting-history/page.tsx","utf8");
 const room=fs.readFileSync("components/LfLiveRoom.tsx","utf8");
 assert.match(history,/study_session_live_presence/);
 assert.match(history,/\.eq\("user_id",user.id\)/);
 assert.match(history,/isMeetingHost\(extra.data,user.id\)/);
 assert.match(room,/communicationEnabled&&data\?\.host\?`\/account\/meeting-history/);
});

test("recap source selector offers only host-authored published meeting-wide materials",()=>{
 const api=fs.readFileSync("app/api/live/session/[sessionId]/recap/route.ts","utf8");
 assert.match(api,/if\(!ctx.host\)return reply\(\{error:"Only the host can select recap sources."/);
 assert.match(api,/\.eq\("author_user_id",ctx.userId\)\.eq\("is_published",true\)\.in\("post_type",\["scripture","resource","question","announcement"\]\)/);
 const ui=fs.readFileSync("components/MeetingRecap.tsx","utf8");
 assert.match(ui,/onClick=\{\(\)=>addSource\(source\)\}/);
 assert.match(ui,/initial private draft uses your published Scripture/);
});

test("recap availability exposes metadata only to verified active hosts and attendees",()=>{
 const sql=fs.readFileSync("docs/live-recap-availability-candidate.sql","utf8");
 assert.match(sql,/returns table\(session_id uuid,published_at timestamptz,revision integer\)/);
 assert.match(sql,/r.status='published'/);
 assert.match(sql,/ss.status='completed'/);
 assert.match(sql,/pr.id=p_user and pr.is_active/);
 assert.match(sql,/lp.session_id=ss.id and lp.user_id=p_user/);
 assert.match(sql,/revoke all on function .* from public,anon,authenticated,service_role/);
 const helper=fs.readFileSync("lib/lf-live/recap-availability.ts","utf8");
 assert.match(helper,/import "server-only"/);
 assert.match(helper,/auth.auth.getUser\(\)/);
 assert.match(helper,/p_user:user.id/);
 for(const page of ["app/account/page.tsx","app/account/meeting-history/page.tsx","app/dashboard/page.tsx"])assert.match(fs.readFileSync(page,"utf8"),/await readAvailableRecaps\(\)/);
});
