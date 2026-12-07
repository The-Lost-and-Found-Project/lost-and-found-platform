import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
test("participant gallery modes are local UI controls with a stable media tree",()=>{
 const room=fs.readFileSync("components/LfLiveRoom.tsx","utf8");
 const panel=fs.readFileSync("components/LiveParticipantGallery.tsx","utf8");
 const css=fs.readFileSync("app/globals.css","utf8");
 assert.match(room,/useState<GalleryMode>\("top"\)/);
 assert.match(room,/<LiveParticipantGallery mode=\{galleryMode\}/);
 assert.doesNotMatch(room,/key=\{galleryMode\}/);
 assert.match(panel,/\{children\}/);
 assert.match(panel,/setPointerCapture/);
 assert.match(panel,/onLostPointerCapture/);
 assert.match(panel,/e\.stopPropagation\(\)/);
 assert.match(css,/data-gallery-panel="hidden"\] \{ display:none/);
 assert.match(css,/data-gallery-panel="float"/);
 assert.match(css,/data-gallery-mode="side"/);
});
