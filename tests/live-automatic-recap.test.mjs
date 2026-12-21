import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {buildSharedRecap,formatLegacySharedRecap} from "../lib/lf-live/recap-draft.mjs";
import {normalizeRecap} from "../lib/lf-live/recap-policy.mjs";

const material=[
 {post_type:"scripture",scripture_reference:"James 1:5",title:"Wisdom",body:"Ask God for wisdom."},
 {post_type:"announcement",title:"Teaching",body:"Read the text in context."},
 {post_type:"question",title:"Where do we need wisdom?"},
 {post_type:"resource",title:"Study handout"},
 {post_type:"private_note",body:"PRIVATE"},
 {post_type:"direct_message",body:"PRIVATE CHAT"},
 {post_type:"transcript",body:"UNCONSENTED WORDS"},
];
test("automatic recap uses only allowlisted materials with factual grouping and no invented commitments",()=>{
 const result=buildSharedRecap([...material,material[0]]);
 assert.equal(result.included,4);
 assert.equal(result.omitted,0);
 assert.equal(result.content.scripture,"James 1:5\nWisdom\nAsk God for wisdom.");
 assert.equal(result.content.highlights,"Teaching\nRead the text in context.");
 assert.equal(result.content.discussion,"Where do we need wisdom?");
 assert.equal(result.content.resources,"Study handout");
 assert.equal(result.content.application,"");
 assert.equal(result.content.nextSteps,"");
 assert.deepEqual(normalizeRecap(result.content),result.content);
 assert.doesNotMatch(formatLegacySharedRecap(result).body,/PRIVATE|UNCONSENTED/);
 assert.match(formatLegacySharedRecap(result).body,/Discussion prompts shared \(not a transcript\)/);
});
test("empty and invalid sources produce no fabricated recap",()=>{
 const result=buildSharedRecap([null,{}, {post_type:"toString",body:"No"}, {post_type:"question",title:" "}]);
 assert.equal(result.included,0);
 assert.equal(formatLegacySharedRecap(result).body,"");
});
test("oversized items are flagged without slicing an incomplete quote or overflowing limits",()=>{
 const result=buildSharedRecap([{post_type:"scripture",body:"X".repeat(4001)}, {post_type:"announcement",body:"A".repeat(8000)}, {post_type:"question",body:"Q".repeat(5000)}, {post_type:"resource",body:"R".repeat(4000)}]);
 assert.equal(result.omitted,1);
 assert.equal(result.content.scripture,"");
 assert.ok(normalizeRecap(result.content));
 const legacy=formatLegacySharedRecap(result);
 assert.ok(legacy.body.length<=12000);
 assert.ok(legacy.omitted>result.omitted);
});
const file=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("both recap routes generate only on requested ended host drafts, without overwriting published or saved recaps",()=>{
 const structured=file("app/api/live/session/[sessionId]/recap/route.ts");
 const legacy=file("app/api/live/session/[sessionId]/communications/route.ts");
 assert.match(structured,/if\(!ctx\.ended\)return reply/);
 assert.match(structured,/if\(ctx\.host&&!data\)/);
 assert.match(structured,/revision:0,status:"draft"/);
 assert.match(structured,/body.confirmPublic!==true/);
 assert.match(legacy,/if\(ctx\.facilitator&&!data\)/);
 assert.match(legacy,/if \(!ctx\.session\.live_ended_at \|\| ctx\.session\.status !== "completed"\)/);
 assert.match(legacy,/suggestedDraft:sourceError\?"":draft.body/);
 for (const code of [structured,legacy]) {
   const sources=code.slice(code.indexOf("const sharedSources="),code.indexOf('if(request.nextUrl.searchParams.get("sources")'));
   assert.match(sources,/study_session_live_posts/);
   assert.match(sources,/\.eq\("session_id",sessionId\)/);
   assert.match(sources,/\.eq\("author_user_id",ctx\.(?:userId|user.id)\)\.eq\("is_published",true\)/);
   assert.match(sources,/\["scripture","resource","question","announcement"\]/);
   assert.doesNotMatch(sources,/study_session_live_messages|study_session_direct_contact|study_session_member_notes|study_session_personal_notes|transcript|recording/);
 }
});
test("automatic private drafts are not posted by either client on load",()=>{
 const legacy=file("components/LiveMeetingRecap.tsx"),structured=file("components/MeetingRecap.tsx");
 assert.match(legacy,/facilitator && !result.recap \? result.suggestedDraft/);
 assert.match(legacy,/window.confirm\("Share this recap with attendees/);
 assert.match(structured,/data.autoDraft\?\.status/);
 assert.match(structured,/window.confirm\("Share this saved recap with meeting attendees/);
});
test("history includes completed hosted or attended legacy sessions without enabling unified communications",()=>{
 const history=file("app/account/meeting-history/page.tsx"),legacy=file("app/api/live/session/[sessionId]/communications/route.ts");
 assert.match(history,/s.status==="completed"&&!!s.live_ended_at&&\(attended.has\(s.id\)\|\|isMeetingHost\(s,user.id\)\)/);
 assert.match(history,/legacyIds=sessions.filter\(row=>!communicationEnabled\(row.id\)\)/);
 assert.match(history,/\.select\("session_id"\)\.in\("session_id",legacyIds\)/);
 assert.match(history,/<LiveMeetingRecap/);
 assert.match(legacy,/if \(communicationEnabled\(sessionId\)\) return null/);
 assert.match(legacy,/access\(sessionId, channel === "recap"\)/);
 assert.match(legacy,/!ctx.facilitator && !ctx.attended/);
});
