import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (...parts) => readFile(new URL(`../${parts.join("/")}`, import.meta.url), "utf8");

test("live communication cleanup executes with owner rights without broad table DELETE grants", async () => {
  const migration = await read("supabase", "migrations", "20261214140000_fix_live_communication_retention_privileges.sql");
  assert.match(migration, /security invoker set search_path=''/);
  assert.match(migration, /grant delete on table public\.study_session_room_chat,public\.study_session_direct_contact to service_role/);
  assert.match(migration, /revoke all on function public\.purge_live_communication_after_retention\(\) from public,anon,authenticated,service_role/);
  assert.match(migration, /grant execute on function public\.purge_live_communication_after_retention\(\) to service_role/);
  assert.doesNotMatch(migration, /grant delete on public\.study_session_recaps/i);
});

test("stale VAPID subscriptions are removed and silently refreshed for returning members", async () => {
  const [sender, prompt, client] = await Promise.all([
    read("lib", "push", "send.ts"),
    read("components", "PushPrompt.tsx"),
    read("lib", "push", "client.ts"),
  ]);
  assert.match(sender, /VapidPkHashMismatch/);
  assert.match(sender, /push_subscriptions"\)\.delete\(\)\.eq\("id", sub\.id\)/);
  assert.ok(prompt.indexOf("ensureCurrentPushSubscription()") < prompt.indexOf("if (localStorage.getItem(DISMISSED_KEY)) return"));
  assert.match(client, /sameKey\(currentKey, expectedKey\)/);
  assert.match(client, /pushManager\.subscribe/);
});
