import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();

test("My Path dashboard is a personal starting place with a single primary step", async () => {
  const dashboard = await readFile(path.join(root, "app", "dashboard", "page.tsx"), "utf8");
  assert.match(dashboard, /My Path/);
  assert.match(dashboard, /Your next faithful step/);
  assert.match(dashboard, /Next gathering/);
  assert.match(dashboard, /Prayer to revisit/);
  assert.match(dashboard, /study-path/);
  assert.doesNotMatch(dashboard, /Open Scripture in Emmaus/);
  assert.doesNotMatch(dashboard, /Open Learning Lab/);
  assert.match(dashboard, /content_progress/);
  assert.match(dashboard, /memory_verse_progress/);
  assert.match(dashboard, /content_catalog/);
  assert.match(dashboard, /prayer_requests/);
});
