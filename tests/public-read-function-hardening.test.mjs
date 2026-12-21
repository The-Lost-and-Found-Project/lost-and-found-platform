import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("public read RPC hardening is conditional on exact deployed signatures", async () => {
  const migration = await readFile(new URL("../supabase/migrations/20261214160000_harden_public_read_and_prayer_trigger_functions.sql", import.meta.url), "utf8");
  assert.match(migration, /to_regprocedure\('public\.get_published_ministry_stories\(integer,text\)'\)/i);
  assert.match(migration, /to_regprocedure\('public\.get_verified_ministry_impact_updates\(integer\)'\)/i);
  assert.match(migration, /execute 'alter function public\.get_published_ministry_stories\(integer, text\) set search_path = ''{4}'/i);
  assert.match(migration, /execute 'alter function public\.get_verified_ministry_impact_updates\(integer\) set search_path = ''{4}'/i);
  assert.match(migration, /revoke all on function public\.notify_admins_of_prayer_request\(\) from public, anon, authenticated, service_role/i);
  assert.doesNotMatch(migration, /grant execute/i);
});
