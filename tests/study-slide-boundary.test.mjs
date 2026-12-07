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
 assert.match(page,/createAdminClient\(\)\.from\("bible_studies"\)\.select\("slides"\)\.eq\("id", id\)\.eq\("is_published", true\)/);
});
test("legacy audience has server-side active profile and sanitized payload",()=>{
 const page=fs.readFileSync("app/studies/[id]/present/view/page.tsx","utf8");
 assert.match(page,/profile\?\.is_active !== true/);
 assert.match(page,/audienceSlides\(study.slides\)/);
});
