import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");

test("James study content is published as a live-video discussion study", () => {
  const content = read("lib/studies/james-wisdom-study.ts");
  for (const id of ["remember", "read", "observe", "pairs", "group", "clarify", "respond", "preview"])
    assert.match(content, new RegExp('id:"' + id + '"'));
  assert.match(content, /James 1:5–8/);
  assert.match(content, /Live video discussion/);
  assert.match(content, /not a prerecorded video lesson/);
  assert.doesNotMatch(content, /leaderNotes|privateAnswers|versesFullText/);
});

test("James study publishing creates one canonical published study with facilitator-only notes", () => {
  const src = read("app/admin/studies/actions.ts");
  assert.match(src, /publishJamesStudy/);
  assert.match(src, /requireAdmin\(\)/);
  assert.match(src, /is_published:true/);
  assert.match(src, /JAMES_STUDY_LEADER_NOTES/);
  assert.match(src, /Discussion-first pilot/);
});

test("former facilitator URL redirects into the canonical study presentation", () => {
  const src = read("app/studies/discovery-pilot/page.tsx");
  assert.match(src, /auth\.getUser\(\)/);
  assert.match(src, /canManageStudies/);
  assert.match(src, /is_published/);
  assert.match(src, /redirect\(`\/studies\/\$\{study\.id\}\/present`\)/);
});

test("former projector URL redirects to the published participant study", () => {
  const src = read("app/studies/discovery-pilot/projector/page.tsx");
  assert.match(src, /auth\.getUser\(\)/);
  assert.match(src, /is_published/);
  assert.match(src, /redirect\(`\/studies\/\$\{study\.id\}`\)/);
  assert.doesNotMatch(src, /james-wisdom-leader-notes|leaderNotes/);
});

test("L&F Live removes facilitator notes from participant payloads", () => {
  const src = read("lib/studies/live-content.ts");
  assert.match(src, /export function participantSlides/);
  assert.match(src, /"notes"/);
  assert.match(src, /"timing_notes"/);
  assert.match(read("app/api/live/session/[sessionId]/route.ts"), /participantSlides\(study\?\.slides\)/);
});
