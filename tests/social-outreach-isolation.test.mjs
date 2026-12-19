import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");

test("outreach page, navigation and draft endpoint use the same default-off flag", () => {
  const layout = read("app/admin/layout.tsx");
  const page = read("app/admin/outreach/page.tsx");
  const route = read("app/api/admin/outreach/drafts/route.ts");
  assert.match(layout, /isAdmin && outreachAllowed\(process.env.LFP_OUTREACH_DRAFTS_ENABLED, user\)/);
  assert.equal(layout.match(/showOutreach=\{showOutreach\}/g)?.length, 2);
  assert.match(page, /!outreachAvailable\(process.env.LFP_OUTREACH_DRAFTS_ENABLED\)\) notFound\(\)/);
  assert.match(page, /getEffectiveRole\(profile.role, profile.preview_role\) !== "admin"/);
  assert.match(route, /!outreachAllowed\(process.env.LFP_OUTREACH_DRAFTS_ENABLED, user\)\) return null/);
  assert.equal(route.match(/if \(!actor\) return reply\(\{ error: "unavailable" \}, 403\)/g)?.length, 2);
});

test("manual review has no publisher and cannot schedule or accept a client media manifest", () => {
  const route = read("app/api/admin/outreach/drafts/route.ts");
  const ui = read("components/OutreachDraftQueue.tsx");
  assert.match(route, /body.content\?\.scheduledAt !== null/);
  assert.match(route, /body.content\?\.media !== undefined/);
  assert.doesNotMatch(route, /graph\.facebook|business\.facebook|fetch\(/);
  assert.doesNotMatch(ui, /datetime-local|Schedule post|Publish now/);
  assert.match(ui, /Open Meta Business Suite/);
  assert.match(ui, /const canPrepare=selected\?\.status==="approved"&&!dirty/);
  assert.match(ui, /disabled=\{!canPrepare\}/);
  assert.match(ui, /const ready=await getHandoff\(\);/);
  assert.match(route, /buildManualHandoff\(data\?fromRow\(data\):null,revision\)/);
});
