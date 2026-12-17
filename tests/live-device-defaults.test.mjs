import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {MEETING_DEVICE_KEY,readDeviceDefaults,saveDeviceDefaults,availableDevices,joinDeviceOptions} from "../lib/lf-live/device-defaults.mjs";
const memory = () => {const state=new Map();return {getItem:key=>state.get(key)??null,setItem:(key,value)=>state.set(key,value)}};
const inventory=[{kind:"audioinput",deviceId:"usb-mic"},{kind:"videoinput",deviceId:"wide-camera"},{kind:"audiooutput",deviceId:"headphones"},{kind:"audioinput",deviceId:"built-in"}];
const selected={mic:"usb-mic",camera:"wide-camera",speaker:"headphones"};
test("explicit defaults reload for a different meeting on the same browser",()=>{
 const local=memory();
 assert.equal(saveDeviceDefaults(selected,local),true);
 assert.deepEqual(availableDevices(readDeviceDefaults(local),inventory),selected);
 assert.deepEqual(joinDeviceOptions(readDeviceDefaults(local)),{audioSource:"usb-mic",videoSource:"wide-camera"});
 assert.deepEqual(readDeviceDefaults(memory()),{mic:"",camera:"",speaker:""});
});
test("unplugged devices use system defaults without deleting the saved preference",()=>{
 const local=memory();saveDeviceDefaults(selected,local);
 assert.deepEqual(availableDevices(readDeviceDefaults(local),[{kind:"audiooutput",deviceId:"usb-mic"},inventory[3]]),{mic:"",camera:"",speaker:""});
 assert.deepEqual(joinDeviceOptions(availableDevices(readDeviceDefaults(local),[])),{});
 assert.deepEqual(availableDevices(readDeviceDefaults(local),inventory),selected);
});
test("explicit system defaults replace prior choices; malformed and denied storage are harmless",()=>{
 const local=memory();saveDeviceDefaults(selected,local);saveDeviceDefaults({mic:"default"},local);
 assert.deepEqual(readDeviceDefaults(local),{mic:"",camera:"",speaker:""});
 local.setItem(MEETING_DEVICE_KEY,"{");
 assert.deepEqual(readDeviceDefaults(local),{mic:"",camera:"",speaker:""});
 const denied={getItem(){throw Error("denied")},setItem(){throw Error("denied")}};
 assert.deepEqual(readDeviceDefaults(denied),{mic:"",camera:"",speaker:""});
 assert.equal(saveDeviceDefaults(selected,denied),false);
});
const room=readFileSync(new URL("../components/LfLiveRoom.tsx",import.meta.url),"utf8");
test("device defaults leave prejoin muted and carry input choices across room changes",()=>{
 assert.match(room,/startAudioOff:true,startVideoOff:true,\.\.\.joinDeviceOptions\(devices\)/);
 assert.equal((room.match(/joinDeviceOptions\(preferredDevices\)/g)||[]).length,2);
 assert.match(room,/aria-controls=\{devicesOpen\?"lf-live-open-device-settings"/);
 assert.match(room,/setSinkId\(speaker\)/);
});
test("a share replaces the teaching card and can fill the stage without cropping",()=>{
 assert.match(room,/!sharedScreen&&\(mode==="gather"/);
 assert.match(room,/sharedScreen\?"flex min-h-0 flex-1 flex-col overflow-hidden"/);
 assert.match(room,/object-contain/);
 assert.match(room,/requestFullscreen/);
 assert.match(room,/p.local\?null:p.tracks\?\.screenAudio/);
});
