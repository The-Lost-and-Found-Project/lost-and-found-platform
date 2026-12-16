import assert from "node:assert/strict";
import test from "node:test";
import {readFile} from "node:fs/promises";
const src=path=>readFile(new URL("../"+path,import.meta.url),"utf8");
test("Members can open Learning Lab and the private reflections straight from Home",async()=>{
 const page=await src("app/dashboard/page.tsx");
 const nav=page.slice(page.indexOf('aria-label="Learning Lab and assessments"'),page.indexOf("<PushPrompt/>"));
 assert.match(nav,/href="\/learn" label="Learning Lab"/);
 assert.match(nav,/href="\/learn\/assessments" label="Spiritual gifts/);
 assert.match(page,/href="\/studies" label="Learn together"/);
});
test("The Explore tab offers Learning Lab and reflection links without search",async()=>{
 const menu=await src("components/BottomNav.tsx");
 const explore=await src("components/FindDirectory.tsx");
 assert.match(menu,/href: "\/discover", label: "Explore"/);
 assert.match(explore,/!normalized && <nav aria-label="Learning shortcuts"/);
 assert.match(explore,/<Link href="\/learn"/);
 assert.match(explore,/<Link href="\/learn\/assessments"/);
 assert.match(explore,/love language assessment quiz/);
});
