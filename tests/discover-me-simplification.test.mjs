import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const read=(path)=>fs.readFileSync(path,"utf8");

test("Find starts with four clear destinations and keeps specialist routes searchable",()=>{
 const page=read("app/discover/page.tsx");
 assert.match(page,/login\?next=%2Fdiscover/);
 assert.match(page,/Where would you like to begin/);
 const directory=read("components/FindDirectory.tsx");
 for(const category of ["Scripture & studies","Prayer & care","People & gatherings","My account"])assert.ok(directory.includes(category),`missing category ${category}`);
 assert.match(directory,/Search studies, prayer, gatherings/);
 assert.match(directory,/href: bimahHomeHref\(\), label: "Bimah app"/);
 assert.match(directory,/Learning Lab/);
 assert.doesNotMatch(page,/Fresh around L&F/);
 assert.doesNotMatch(page,/Ministry updates and gatherings/);
 assert.doesNotMatch(page,/My Path is becoming/);
 assert.doesNotMatch(directory,/Study leadership/);
 assert.doesNotMatch(directory,/Ministry leadership/);
});

test("Find removes duplicated Home and account shortcuts",()=>{
 const directory=read("components/FindDirectory.tsx");
 assert.doesNotMatch(directory,/label:"Home"/);
 assert.doesNotMatch(directory,/Notifications.*Your account/);
 assert.match(directory,/Profile & preferences/);
});

test("Me is personal and account-focused instead of duplicating primary navigation",()=>{
 const page=read("app/more/page.tsx");
 assert.match(page,/login\?next=%2Fmore/);
 assert.match(page,/My prayer journey/);
 assert.match(page,/Notifications/);
 assert.match(page,/Preferences/);
 assert.match(page,/Account & security/);
 assert.match(page,/Feedback/);
 assert.doesNotMatch(page,/Explore & participate/);
 assert.doesNotMatch(page,/label:"Discover"/);
 assert.doesNotMatch(page,/label:"Community"/);
 assert.doesNotMatch(page,/label:"Gatherings"/);
});
