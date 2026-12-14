import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("study RSVP RPC keeps its caller-scoped behavior with an empty search path", async () => {
  const migration = await readFile(new URL("../supabase/migrations/20261214170000_harden_study_session_rsvp_search_path.sql", import.meta.url), "utf8");
  assert.match(migration, /alter function public\.respond_to_study_session\(uuid, text\) set search_path = ''/i);
  assert.doesNotMatch(migration, /^\s*(?:revoke|grant)\b/im);
});
