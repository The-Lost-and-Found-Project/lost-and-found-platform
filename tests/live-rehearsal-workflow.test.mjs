import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
const file=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const api=file("app/api/live/session/[sessionId]/communications/route.ts");
const legacy=file("components/LiveCommunicationsPanel.tsx"), modern=file("components/MeetingCommunicationWorkspace.tsx"), stage=file("components/LfLiveRoom.tsx");
test("legacy alerts authorize presence and room scope and return no message content",()=>{
 const section=api.slice(api.indexOf("// A legacy room feed"),api.indexOf("  const directQuery"));
 assert.match(api,/!ctx.present \|\| ctx.session.status!=="live"/);
 assert.match(section,/assignment\?\.room_id/);
 assert.match(section,/select\("id"\)/);
 assert.doesNotMatch(section,/body|full_name|email/);
 assert.match(section,/eq\("recipient_user_id",ctx.user.id\)/);
 assert.match(section,/incoming.eq\("sender_user_id",facilitatorId\)/);
});
test("legacy renders sender names and ticks both alert scopes regardless of selected view",()=>{
 assert.match(legacy,/channel=alerts/);assert.match(legacy,/\["room","privateChat"\]/);
 assert.match(legacy,/message.mine\?"You":message.senderName/);
 assert.match(legacy,/if\(!previous\)continue/);
 assert.match(legacy,/New private chat message/);
 assert.match(legacy,/Only the two of you can read it/);
});
test("enabled workspace keeps room chat polling and does not switch tab on arrival",()=>{
 assert.match(modern,/active onActivity=\{notifyChat\}/);
 assert.match(modern,/previous!==null&&data\.unread>previous/);
 assert.doesNotMatch(modern,/notifyChat=useCallback\(\(message:string\)=>\{setTab/);
 assert.match(modern,/Prompts & polls/);
 assert.match(modern,/useEffect\(\(\)=>\{if\(chatJump\)/);
});
test("Gather prioritizes video and host study and direct slide navigation are reachable",()=>{
 assert.match(stage,/gathering=mode==="gather"&&!sharedScreen/);
 assert.match(stage,/focus=\{videoFocus\}/);
 assert.match(stage,/\{!gathering&&<section/);
 assert.match(stage,/Load a study/);assert.match(stage,/Search published studies/);
 assert.match(stage,/onSelect=\{setSlide\} facilitator compact/);
 assert.match(stage,/role="img" aria-label="Raised hand"/);
 assert.match(stage,/LiveIcon name="mic" off=\{!mic\}/);
});
test("recap drafts use only published facilitator-selected source types and require approval",()=>{
 const query=api.slice(api.indexOf('get("sources")==="shared"'),api.indexOf('const { data, error } = await ctx.db.from("study_session_live_recaps")'));
 assert.match(query,/!ctx.facilitator/);
 assert.match(query,/eq\("author_user_id",ctx.user.id\)\.eq\("is_published",true\)/);
 assert.doesNotMatch(query,/live_messages|member_notes|transcript|recording/);
 const recap=file("components/LiveMeetingRecap.tsx");
 assert.match(recap,/Build draft from shared material/);
 assert.match(recap,/window.confirm\("Share this recap with attendees/);
});
