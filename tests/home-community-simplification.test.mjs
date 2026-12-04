import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const read=(path)=>fs.readFileSync(path,"utf8");

test("Home is a personal starting place with one primary action and two contextual next steps",()=>{
 const home=read("app/dashboard/page.tsx");
 assert.match(home,/Your next faithful step/);
 assert.match(home,/Next gathering/);
 assert.match(home,/Prayer to revisit/);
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
