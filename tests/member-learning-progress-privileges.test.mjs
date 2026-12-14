import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("member learning progress grants are narrow and retain own-row RLS", async () => {
  const migration = await readFile(new URL("../supabase/migrations/20261214150000_restore_member_learning_progress_privileges.sql", import.meta.url), "utf8");
  const content = await readFile(new URL("../supabase/migrations/20260912185500_create_content_catalog.sql", import.meta.url), "utf8");
  const memory = await readFile(new URL("../supabase/migrations/20260912195700_add_member_learning_modes.sql", import.meta.url), "utf8");
  assert.match(migration, /grant select, insert, update on table public\.content_progress, public\.memory_verse_progress to authenticated/i);
  assert.match(migration, /revoke all on table public\.content_progress, public\.memory_verse_progress from public, anon/i);
  assert.doesNotMatch(migration, /grant\s+[^;]*\bdelete\b/i);
  assert.match(content, /using \(user_id = auth\.uid\(\)\) with check \(user_id = auth\.uid\(\)\)/);
  assert.match(memory, /using \(user_id=auth\.uid\(\)\) with check \(user_id=auth\.uid\(\)\)/);
});
