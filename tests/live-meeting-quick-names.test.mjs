import assert from "node:assert/strict";
import test from "node:test";
import {readFile} from "node:fs/promises";

test("Meeting quick names autofill the existing editable title without starting a meeting",async()=>{
 const source=await readFile(new URL("../components/GeneralMeetingLauncher.tsx",import.meta.url),"utf8");
 assert.match(source,/value=\{meetingTitle\} onChange=\{\(event\) => setMeetingTitle\(event.target.value\)\}/);
 assert.match(source,/name="meeting_title" maxLength=\{100\}/);
 assert.match(source,/MEETING_NAME_PRESETS\.map\(\(preset\) => \(\s*<button\s+key=\{preset\}\s+type="button"\s+aria-pressed=\{meetingTitle === preset\}\s+onClick=\{\(\) => setMeetingTitle\(preset\)\}/);
 const list=source.match(/const MEETING_NAME_PRESETS = (\[.*?\]) as const/)?.[1];
 assert.ok(list);
 const presets=JSON.parse(list);
 assert.equal(new Set(presets).size,6);
 assert.ok(presets.every(p=>p.trim()===p && p.length<=100));
 assert.ok(presets.includes("The Hearth")&&presets.includes("Men’s Forge"));
 assert.match(source,/<form action=\{startGeneralMeeting\}/);
});
