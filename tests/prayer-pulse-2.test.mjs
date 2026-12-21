import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root=process.cwd();
const source=(...parts)=>readFile(path.join(root,...parts),"utf8");

test("Community Prayer Pulse brings prayer praise and testimony together",async()=>{const community=await source("app","community","page.tsx");assert.match(community,/Prayer Pulse/);assert.match(community,/PrayerWallTicker/);assert.match(community,/PraiseTicker/);assert.match(community,/TestimonyTicker/);assert.match(community,/Prayer can become praise/);assert.match(community,/Presence over performance/)});

test("Prayer Pulse keeps participation out of popularity metrics and enforces interaction limits",async()=>{
 const [community,wall,prayer,praise,testimony,praiseSchema,testimonySchema]=await Promise.all([
  source("app","community","page.tsx"),source("components","PrayerWallTicker.tsx"),
  source("app","api","prayer-activities","route.ts"),source("app","api","praise-loves","route.ts"),
  source("app","api","testimony-encouragements","route.ts"),
  source("supabase","migrations","20260817000243_add_unique_praise_loves.sql"),
  source("supabase","migrations","20260817203000_add_safe_community_reactions.sql")
 ]);
 assert.match(community,/not popularity metrics/);
 assert.match(wall,/retryKeys.current.get\(requestId\) \?\? crypto.randomUUID\(\)/);
 assert.match(wall,/retryKeys.current.delete\(requestId\)/);
 assert.match(prayer,/client_request_id: clientRequestId/);
 for(const route of [prayer,praise,testimony]) assert.match(route,/if \(.*is_own\) \{[\s\S]{0,200}status: 403/);
 assert.match(praiseSchema,/unique \(praise_report_id, user_id\)/);
 assert.match(testimonySchema,/unique \(testimony_id, user_id\)/);
});

test("dedicated prayer page preserves repeated intentional prayer",async()=>{const prayer=await source("app","prayer","page.tsx");assert.match(prayer,/Prayer is an action, not a reaction/);assert.match(prayer,/You can return and pray again/);assert.match(prayer,/<PrayerWallTicker pageMode/)});
