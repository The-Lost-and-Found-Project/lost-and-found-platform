import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { checkPrejoinConnection, CONNECTION_COPY } from "../lib/lf-live/prejoin-connection.mjs";
function mockCanvas(t, supported = true) {
  const prior = globalThis.document;
  const state = { stop: 0, paint: 0 };
  const track = {stop() {state.stop++;}};
  globalThis.document = {createElement(tag) {
    assert.equal(tag, "canvas");
    return {getContext: () => ({fillRect() {state.paint++;}}), ...(supported ? {captureStream: () => ({
      getVideoTracks: () => [track], getTracks: () => [track],
    })} : {})};
  }};
  t.after(() => { if (prior === undefined) delete globalThis.document; else globalThis.document = prior; });
  return {state, track};
}
test("tests relay with a synthetic video track and always stops it", async t => {
  const {state, track} = mockCanvas(t);
  let calls=0;
  const result=await checkPrejoinConnection({async testNetworkConnectivity(arg) {
    calls++;assert.equal(arg,track);assert.equal(state.paint,1);return {result:"passed"};
  }},new AbortController().signal);
  assert.equal(result,"passed");assert.equal(calls,1);assert.equal(state.stop,1);
});
test("failed relay is a join-anyway warning and does not leak the test track", async t => {
  const {state}=mockCanvas(t);
  assert.equal(await checkPrejoinConnection({async testNetworkConnectivity(){return {result:"failed"};}},new AbortController().signal),"failed");
  assert.match(CONNECTION_COPY.failed,/join anyway/i);
  assert.equal(state.stop,1);
});
test("unsupported capture keeps joining available without calling the SDK", async t => {
  mockCanvas(t,false);
  assert.equal(await checkPrejoinConnection({async testNetworkConnectivity(){assert.fail("unexpected network");}},new AbortController().signal),"unavailable");
});
test("SDK errors have a generic nonblocking result and the track is stopped", async t => {
  const {state}=mockCanvas(t);
  assert.equal(await checkPrejoinConnection({async testNetworkConnectivity(){throw new Error("private upstream details");}},new AbortController().signal),"unavailable");
  assert.equal(state.stop,1);
});
test("cancel aborts SDK work, settles the UI and disposes track even if SDK hangs", async t => {
  const {state}=mockCanvas(t);
  const controller=new AbortController();
  let aborted=0;
  const pending=checkPrejoinConnection({testNetworkConnectivity(){return new Promise(()=>{});},abortTestNetworkConnectivity(){aborted++;}},controller.signal);
  controller.abort();
  assert.equal(await pending,"aborted");assert.equal(aborted,1);assert.equal(state.stop,1);
});
test("an already cancelled check starts no SDK work", async () => {
  const controller=new AbortController();controller.abort();
  assert.equal(await checkPrejoinConnection({async testNetworkConnectivity(){assert.fail("should not run");}},controller.signal),"aborted");
});
test("the existing picker owns the opt-in action and retry, with camera/mic off at join", () => {
  const src=readFileSync(new URL("../components/LfLiveRoom.tsx",import.meta.url),"utf8");
  const picker=src.slice(src.indexOf("function PreJoinDeviceSetup"),src.indexOf("function AudioVideoSetup"));
  assert.match(picker,/Check connection/);
  assert.match(picker,/Cancel check/);
  assert.match(picker,/Retry joining with microphone and camera off/);
  assert.match(picker,/disabled=\{loading\|\|joining\|\|connection==="checking"\}/);
  assert.doesNotMatch(picker,/getUserMedia|startCamera/);
  assert.match(src,/startAudioOff:true,startVideoOff:true/);
});
