import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const read=(path)=>fs.readFileSync(path,"utf8");

test("Home has visible pathways, a primary next step and contextual follow-ups",()=>{
 const home=read("app/dashboard/page.tsx");
 assert.match(home,/Keep walking forward/);
 assert.match(home,/featuredPath\s*\?[\s\S]*nextStep\.href/);
 assert.match(home,/Next gathering/);
 assert.match(home,/Prayer &amp; care/);
 assert.match(home,/className="lfp-home-pathways"/);
 assert.match(home,/href="\/studies" label="Learn together"/);
 assert.match(home,/study-path/);
 assert.match(home,/prayer_requests/);
 assert.doesNotMatch(home,/Study Leadership/);
 assert.doesNotMatch(home,/Open Scripture in Emmaus/);
 assert.doesNotMatch(home,/Open Learning Lab/);

});

test("primary member destinations stay visible in the shared bottom navigation",()=>{
 const navigation=read("components/BottomNav.tsx");
 for(const destination of ["/dashboard","/discover","/prayer","/events","/community","/more"])assert.ok(navigation.includes(destination),`missing member route ${destination}`);
});

test("Community has one participation pulse instead of repeated Prayer Praise Testimony menus",()=>{
 const community=read("app/community/page.tsx");
 assert.match(community,/Prayer/);
 assert.match(community,/Gatherings/);
 assert.match(community,/Ministry spaces/);
 assert.match(community,/Presence over performance/);
 assert.doesNotMatch(community,/Act now/);
 assert.doesNotMatch(community,/const spaces=/);
 assert.doesNotMatch(community,/const communityActions=/);
});
