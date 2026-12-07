import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {audienceSlides} from "../lib/studies/audience-slides.mjs";
test("audience payload never carries private or unknown fields",()=>{
 assert.deepEqual(audienceSlides([{title:"Public",body:"Teaching",notes:"private",toolbox:[{facilitator_note:"private"}],unknown:"private",scripture:{notes:"private"}}]),[{title:"Public",body:"Teaching"}]);
 assert.deepEqual(audienceSlides(null),[]);
});
test("member study detail avoids direct raw slide reads and wildcard",()=>{
 const page=fs.readFileSync("app/studies/[id]/page.tsx","utf8");
 assert.doesNotMatch(page,/select\("\*"\)/);
 assert.match(page,/profile\?\.is_active !== true/);
 assert.match(page,/createAdminClient\(\)\.from\("bible_studies"\)\.select\("slides,devotional_cards"\)\.eq\("id", id\)\.eq\("is_published", true\)/);
});
test("legacy audience has server-side active profile and sanitized payload",()=>{
 const page=fs.readFileSync("app/studies/[id]/present/view/page.tsx","utf8");
 assert.match(page,/profile\?\.is_active !== true/);
 assert.match(page,/audienceSlides\(study.slides\)/);
});

test("Daily Path content is retrieved only by verified active assigned account after release",()=>{
 const source=fs.readFileSync("lib/studies/daily-path-server.ts","utf8");
 assert.match(source,/import "server-only"/);
 assert.match(source,/auth\.auth\.getUser\(\)/);
 assert.match(source,/\.eq\("user_id",user.id\)/);
 assert.match(source,/profile.data\?\.is_active!==true/);
 assert.match(source,/session.data.status==="cancelled"/);
 assert.match(source,/!session.data.daily_path_released_at/);
 assert.match(source,/!study\?\.is_published/);
 assert.match(source,/cards:cards.slice\(0,unlocked\)/);
 for(const file of ["app/dashboard/page.tsx","app/study-path/[sessionId]/[day]/page.tsx","app/study-path/[sessionId]/[day]/actions.ts"]){
  const consumer=fs.readFileSync(file,"utf8");
  assert.match(consumer,/readAssignedDailyPath\(/);
  assert.doesNotMatch(consumer,/devotional_cards/);
 }
});
