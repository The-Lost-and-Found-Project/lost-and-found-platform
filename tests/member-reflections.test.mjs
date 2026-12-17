import assert from "node:assert/strict";
import test from "node:test";
import {readFile} from "node:fs/promises";
import {reflections,scoreReflection} from "../lib/member-reflections.mjs";
for(const [key,reflection] of Object.entries(reflections)){
 test(key+" reflection has equal coverage and unique questions",()=>{
  assert.equal(reflection.questions.length,60);
  assert.equal(new Set(reflection.questions.map(q=>q.prompt)).size,60);
  assert.equal(new Set(reflection.questions.map(q=>q.id)).size,reflection.questions.length);
  for(const theme of Object.keys(reflection.themes))assert.equal(reflection.questions.filter(q=>q.theme===theme).length,60/Object.keys(reflection.themes).length);
 });
 test(key+" results require all valid answers, preserve ties, and do not overstate low scores",()=>{
  const answers=Object.fromEntries(reflection.questions.map(q=>[q.id,1]));
  const q=reflection.questions[0];
  assert.equal(scoreReflection(reflection,{...answers,[q.id]:5}),null);
  assert.equal(scoreReflection(reflection,{}),null);
  const low=scoreReflection(reflection,answers);
  assert.equal(low.even,true);assert.equal(low.insufficientSignal,true);
  for(const item of reflection.questions)if(item.theme===q.theme)answers[item.id]=4;
  const scored=scoreReflection(reflection,answers);
  assert.deepEqual(scored.leaders.map(x=>x.key),[q.theme]);
  assert.equal(scored.leaders[0].score,4);
  const other=Object.keys(reflection.themes)[1];
  for(const item of reflection.questions)if(item.theme===other)answers[item.id]=4;
  assert.deepEqual(scoreReflection(reflection,answers).leaders.map(x=>x.key),[q.theme,other]);
  const skipped=Object.fromEntries(reflection.questions.map(x=>[x.id,0]));
  const insufficient=scoreReflection(reflection,skipped);
  assert.equal(insufficient.skipped,60);
  assert.equal(insufficient.enoughCoverage,false);
  assert.equal(insufficient.unscored.length,Object.keys(reflection.themes).length);
  const sparse={...skipped,[q.id]:4};
  assert.deepEqual(scoreReflection(reflection,sparse).leaders,[]);
  for(const item of reflection.questions)if(item.theme===q.theme)sparse[item.id]=4;
  assert.equal(scoreReflection(reflection,sparse).scores[0].score,4);
  assert.deepEqual(scoreReflection(reflection,sparse).leaders,[]);
  const oneSkipped={...answers,[q.id]:0};
  const onlyReal=scoreReflection(reflection,oneSkipped);
  assert.equal(onlyReal.skipped,1);
  assert.equal(onlyReal.scores.find(x=>x.key===q.theme).score,4);

 });
}
test("Member quizzes are protected and do not store answers or embed the branded quiz",async()=>{
 const page=await readFile(new URL("../app/learn/assessments/page.tsx",import.meta.url),"utf8");
 const client=await readFile(new URL("../components/MemberReflections.tsx",import.meta.url),"utf8");
 const learn=await readFile(new URL("../app/learn/page.tsx",import.meta.url),"utf8");
 assert.match(page,/auth\.getUser\(\)/);
 assert.match(page,/if\(!user\)redirect\("\/login\?next=%2Flearn%2Fassessments"\)/);
 assert.match(page,/href="https:\/\/5lovelanguages\.com\/quizzes\/love-language\/"/);
 assert.match(learn,/href="\/learn\/assessments"/);
 assert.doesNotMatch(page,/<iframe|dataLayer/);
 assert.doesNotMatch(client,/localStorage|sessionStorage|fetch\(|supabase|dataLayer|sendBeacon/);
});

test("Browser history restoration clears any retained reflection and shared-device copy points to Clear",async()=>{
 const client=await readFile(new URL("../components/MemberReflections.tsx",import.meta.url),"utf8");
 const page=await readFile(new URL("../app/learn/assessments/page.tsx",import.meta.url),"utf8");
 assert.match(client,/if\(!event.persisted\)return;\s*setKind\(null\);setIndex\(0\);setAnswers\(\{\}\);setShowResults\(false\)/);
 assert.match(client,/window.addEventListener\("pageshow",clearRestoredReflection\)/);
 assert.match(client,/window.removeEventListener\("pageshow",clearRestoredReflection\)/);
 assert.match(client,/onClick=\{\(\)=>open\(null\)\}>Clear answers<\/button>/);
 assert.match(page,/On a shared device, choose Clear answers before leaving/);
 assert.doesNotMatch(client,/visibilitychange/);
});

