import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { expected, currentBase, liveStudio, auditedFixes, historicalStudyGrants, historicalPrayerCare, historicalCommunications } from "../scripts/check-release-migration-scope.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const prerequisite = "20261110224156_restore_daily_path_release_gate.sql";

function withFixture(fn) {
  const tmp = mkdtempSync(join(tmpdir(), "lfp-release-scope-"));
  const migrationDir = join(tmp, "supabase", "migrations");
  const scriptDir = join(tmp, "scripts");
  try {
    mkdirSync(migrationDir, { recursive: true });
    mkdirSync(scriptDir, { recursive: true });
    copyFileSync(join(root, "scripts", "check-release-migration-scope.mjs"),
      join(scriptDir, "check-release-migration-scope.mjs"));
    for (const [name] of [...expected, ...currentBase, ...liveStudio, ...auditedFixes, ...historicalStudyGrants, ...historicalPrayerCare, ...historicalCommunications]) {
      copyFileSync(join(root, "supabase", "migrations", name), join(migrationDir, name));
    }
    return fn(tmp, migrationDir);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

function runCheck(cwd) {
  return spawnSync(process.execPath, ["scripts/check-release-migration-scope.mjs"], {
    cwd, encoding: "utf8", timeout: 10000,
  });
}

test("the exact reviewed release and pinned current-base migrations pass the scope guard", () => {
  withFixture((cwd) => assert.equal(runCheck(cwd).status, 0));
});

test("new or edited December migrations require an exact pinned checksum", () => {
  withFixture((cwd, dir) => {
    writeFileSync(join(dir, "20261201999999_unreviewed.sql"), "SELECT 1;\n");
    const added = runCheck(cwd);
    assert.notEqual(added.status, 0);
    assert.match(added.stderr, /Unexpected December migration/);

    rmSync(join(dir, "20261201999999_unreviewed.sql"));
    writeFileSync(join(dir, liveStudio[1][0]), "-- altered breakout schema\n");
    const altered = runCheck(cwd);
    assert.notEqual(altered.status, 0);
    assert.match(altered.stderr, /Migration changed without review/);
  });
});

test("a corrupted or substituted #182 corrective migration is always rejected", () => {
  withFixture((cwd, dir) => {
    writeFileSync(join(dir, prerequisite), "-- counterfeit correction\n");
    const result = runCheck(cwd);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Migration changed without review/);
  });
});

test("unrelated November SQL is still rejected even when eight hashes match", () => {
  withFixture((cwd, dir) => {
    writeFileSync(join(dir, "20261110999999_unreviewed.sql"), "SELECT 1;\n");
    const result = runCheck(cwd);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Unexpected November migration file or version/);
  });
});

test("a real #182 merge file is accepted only if its reviewed checksum matches", () => {
  const source = join(root, "supabase", "migrations", prerequisite);
  if (!existsSync(source)) return; // This file joins the merge tree after PR #183.
  withFixture((cwd, dir) => {
    copyFileSync(source, join(dir, prerequisite));
    assert.equal(runCheck(cwd).status, 0);
  });
});

test("historical study grants are pinned but never enter the nine-file release bundle", () => {
 assert.equal(expected.length, 9);
 assert.equal(historicalStudyGrants.length, 2);
 for (const [name] of historicalStudyGrants) assert.ok(!expected.some(([file]) => file===name));
 withFixture((cwd,dir)=>{
  writeFileSync(join(dir,historicalStudyGrants[0][0]),"-- altered grant\n");
  const result=runCheck(cwd);
  assert.notEqual(result.status,0);
  assert.match(result.stderr,/Migration changed without review/);
 });
});

test("historical prayer care migration is pinned and excluded from the offline release",()=>{
 assert.equal(expected.length,9);
 assert.equal(historicalPrayerCare.length,2);
 for(const [file] of historicalPrayerCare)assert.ok(!expected.some(([name])=>name===file));
 for(const [file] of historicalPrayerCare)withFixture((cwd,dir)=>{
  writeFileSync(join(dir,file),"-- altered notification trigger\n");
  const result=runCheck(cwd);
  assert.notEqual(result.status,0);
  assert.match(result.stderr,/Migration changed without review/);
 });
});

test("historical communications migration is pinned outside release bundle",()=>{
 assert.equal(expected.length,9);
 assert.equal(historicalCommunications.length,2);
 for(const [file] of historicalCommunications)assert.ok(!expected.some(([name])=>name===file));
 for(const [file] of historicalCommunications)withFixture((cwd,dir)=>{
  writeFileSync(join(dir,file),"-- altered communications SQL\n");
  const result=runCheck(cwd);
  assert.notEqual(result.status,0);
  assert.match(result.stderr,/Migration changed without review/);
 });
});
