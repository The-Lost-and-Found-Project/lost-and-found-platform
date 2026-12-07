import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();

test("Home exposes clear pathways and a contextual primary next step", async () => {
  const dashboard = await readFile(path.join(root, "app", "dashboard", "page.tsx"), "utf8");
  assert.match(dashboard, /home-pathways-title/);
  assert.match(dashboard, /href="\/studies" label="Learning Center"/);
  assert.match(dashboard, /A next step for today/);
  assert.match(dashboard, /Next gathering/);
  assert.match(dashboard, /Prayer &amp; care/);
  assert.match(dashboard, /study-path/);
  assert.doesNotMatch(dashboard, /Open Scripture in Emmaus/);
  assert.doesNotMatch(dashboard, /Open Learning Lab/);
  assert.match(dashboard, /content_progress/);
  assert.match(dashboard, /memory_verse_progress/);
  assert.match(dashboard, /content_catalog/);
  assert.match(dashboard, /prayer_requests/);
});
