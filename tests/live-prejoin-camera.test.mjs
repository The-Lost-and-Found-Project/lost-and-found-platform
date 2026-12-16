import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {openLocalCameraPreview,stopLocalCameraPreview} from "../lib/lf-live/prejoin-camera.mjs";
test("preview requests only selected video and never audio",async()=>{
 const stream={getTracks:()=>[]};
 const media={async getUserMedia(options){assert.deepEqual(options,{audio:false,video:{deviceId:{exact:"cam"}}});return stream}};
 assert.equal(await openLocalCameraPreview(media,"cam",new AbortController().signal),stream);
});
test("late approval after cancel, camera change, join, or unmount releases every track",async()=>{
 let resolve,stopped=0;
 const request=new Promise(r=>resolve=r);
 const controller=new AbortController();
 const pending=openLocalCameraPreview({getUserMedia:()=>request},"",controller.signal);
 controller.abort();
 resolve({getTracks:()=>[{stop:()=>stopped++},{stop:()=>stopped++}]});
 assert.equal(await pending,null);assert.equal(stopped,2);
});
test("pre-cancelled request never opens camera; stop releases an active track",async()=>{
 const controller=new AbortController();controller.abort();
 assert.equal(await openLocalCameraPreview({getUserMedia(){assert.fail("camera opened")}},"",controller.signal),null);
 let stopped=0;stopLocalCameraPreview({getTracks:()=>[{stop:()=>stopped++}]});assert.equal(stopped,1);
});
test("the lobby has an explicit preview action, accessible status and a safe-area mobile Join bar",()=>{
 const src=readFileSync(new URL("../components/LfLiveRoom.tsx",import.meta.url),"utf8");
 const css=readFileSync(new URL("../components/LfLiveLobby.module.css",import.meta.url),"utf8");
 const picker=src.slice(src.indexOf("function PreJoinDeviceSetup"),src.indexOf("function AudioVideoSetup"));
 assert.match(picker,/onClick=\{\(\)=>void togglePreview\(\)\}/);
 assert.match(picker,/muted autoPlay playsInline/);
 assert.match(picker,/role="status" aria-live="polite"/);
 assert.match(picker,/async function join\(\)\{[\s\S]*?stopPreview\(\);setJoining\(true\)/);
 assert.match(picker,/mounted\.current=false;checkRef\.current\?\.abort\(\);releasePreview\(\)/);
 assert.match(css,/\.actions\{position:fixed/);
 assert.match(css,/safe-area-inset-bottom/);
 assert.match(css,/@media\(min-width:900px\)[\s\S]*\.actions\{position:static/);
});
