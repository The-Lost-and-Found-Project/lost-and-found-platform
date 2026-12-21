import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("optional functions are hardened only when the exact signature exists", async () => {
  const sql = await readFile(new URL("../supabase/migrations/20261214160000_harden_public_read_and_prayer_trigger_functions.sql",import.meta.url),"utf8");
  for (const [signature, command] of [
    ["public.get_published_ministry_stories(integer,text)", "execute format('alter function public.get_published_ministry_stories(integer, text) set search_path = %L', '');"],
    ["public.get_verified_ministry_impact_updates(integer)", "execute format('alter function public.get_verified_ministry_impact_updates(integer) set search_path = %L', '');"],
    ["public.notify_admins_of_prayer_request()", "execute 'revoke all on function public.notify_admins_of_prayer_request() from public, anon, authenticated, service_role';"],
  ]) assert.ok(sql.includes(`if to_regprocedure('${signature}') is not null then\n    ${command}\n  end if;`), signature);
});
