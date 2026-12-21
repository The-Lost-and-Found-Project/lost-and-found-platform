import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {buildSharedRecap,formatLegacySharedRecap,boundedSharedRecapSources} from "../lib/lf-live/recap-draft.mjs";
const earlier=new Date("2026-12-21T12:00:00Z").toISOString();
const later=new Date("2026-12-21T13:00:00Z").toISOString();
const source=(id,type,title,created_at=earlier,extra={})=>({
 id:String(id).padStart(3,"0"),post_type:type,title,created_at,
 session_id:"test-meeting",author_user_id:"test-host",is_published:true,...extra
});
const published=[
 source(1,"scripture","Opening reading"),
 ...Array.from({length:49},(_,i)=>source(i+2,"resource","R"+(i+2))),
 source(51,"announcement","Closing action",later),
];
const records=[
 ...published,source(52,"announcement","Draft marker",later,{is_published:false}),
 source(53,"announcement","Other meeting",later,{session_id:"other"}),
 source(54,"announcement","Other author",later,{author_user_id:"other"}),
 source(55,"private-note","Private note",later),
];
const requestFilter=(code,ctx,sessionId)=>{
 const expression=code.match(/const sharedSources=\(\)=>(.*);/)[1];
 return Function("ctx","sessionId","RECAP_SOURCE_PAGE_SIZE","return "+expression)(ctx,sessionId,50);
};
function fake(){
 let rows=records.slice().reverse(),order=[];
 const q={select(){return this},eq(k,v){rows=rows.filter(x=>x[k]===v);return this},in(k,v){rows=rows.filter(x=>v.includes(x[k]));return this},order(k,{ascending}){order.push([k,ascending]);return this},limit(n){
 assert.equal(n,51);
 return rows.sort((a,b)=>{for(const[k,asc]of order){const d=String(a[k]).localeCompare(String(b[k]));if(d)return asc?d:-d}return 0;}).slice(0,n)
 }};
 return {from(table){assert.equal(table,"study_session_live_posts");return q}};
}
const route=p=>readFileSync(new URL("../app/api/live/session/[sessionId]/"+p+"/route.ts", import.meta.url),"utf8");
const [legacy,structured]=["communications","recap"].map(path=>boundedSharedRecapSources(requestFilter(route(path),{db:fake(),user:{id:"test-host"},userId:"test-host"},"test-meeting")));
assert.deepEqual(legacy,structured);
assert.equal(legacy.sources.length,50);assert.equal(legacy.moreAvailable,true);
assert.equal(legacy.sources[0].title,"R2");assert.equal(legacy.sources.at(-1).title,"Closing action");
const data=buildSharedRecap(legacy.sources);
assert.equal(data.omitted,0);assert.match(data.content.highlights,/Closing action/);
assert.doesNotMatch(formatLegacySharedRecap(data).body,/Opening reading|Private note|Other meeting|Other author|Draft marker/);
for(const mode of ["communications","recap"]){
 const src=route(mode);
 assert.match(src,/moreSourcesAvailable:!sourceError&&page.moreAvailable/);
 assert.match(src,/sources:page.sources,moreSourcesAvailable:page.moreAvailable/);
}
assert.equal(boundedSharedRecapSources(published.slice(0,50)).moreAvailable,false);
console.log("PASS: same deterministic subset in both routes, latest action kept, old source omission disclosed, and out-of-scope material excluded.");
