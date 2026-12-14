import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const source = (...parts) => readFile(path.join(root, ...parts), "utf8");

test("push delivery remains tracked and visible to administrators", async () => {
  const [migration, restriction, retry, webhook, cron, admin, push] = await Promise.all([
    source("supabase", "migrations", "20260810195945_harden_notification_delivery.sql"),
    source("supabase", "migrations", "20260810201500_restrict_notification_delivery_health.sql"),
    source("supabase", "migrations", "20261124113000_add_notification_push_retry_claims.sql"),
    source("app", "api", "webhooks", "notification-created", "route.ts"),
    source("app", "api", "cron", "push-delivery", "route.ts"),
    source("components", "AdminCommandCenter.tsx"),
    source("lib", "push", "send.ts"),
  ]);
  assert.match(migration, /push_status text/);
  assert.match(migration, /notifications_push_attention_idx/);
  assert.match(retry, /claim_notification_push_delivery/);
  assert.match(retry, /push_next_attempt_at/);
  assert.match(retry, /push_delivered_subscription_ids/);
  assert.match(retry, /push_delivery_uncertain/);
  assert.match(retry, /requeue_uncertain_notification_push/);
  assert.match(retry, /power\(2/);
  assert.match(retry, /grant execute[\s\S]*to service_role/);
  assert.match(webhook, /queued: true/);
  assert.doesNotMatch(webhook, /sendPushToUser/);
  assert.match(cron, /eq\("push_delivery_uncertain", false\)/);
  assert.match(push, /pendingSubscriptions = subs\.filter/);
  assert.match(push, /deliveredSubscriptionIds/);
  assert.match(admin, /Notification delivery issues/);
  assert.match(restriction, /grant execute[\s\S]*to service_role/);
  assert.match(restriction, /revoke all[\s\S]*from authenticated/);
});

test("uncertain pushes stop automatic retries and require an audited admin decision", async () => {
  const [migration, actions, page, dashboard, bundle] = await Promise.all([
    source("supabase", "migrations", "20261124113000_add_notification_push_retry_claims.sql"),
    source("app", "admin", "notifications", "actions.ts"),
    source("app", "admin", "notifications", "page.tsx"),
    source("app", "admin", "page.tsx"),
    source("scripts", "print-targeted-release-bundle.mjs"),
  ]);
  assert.match(migration, /push_delivery_uncertain = true/);
  assert.match(migration, /not n\.push_delivery_uncertain/);
  assert.match(migration, /notification_push_reconciliations/);
  assert.match(migration, /uncertain_count/);
  assert.match(actions, /await requireAdmin\(\)/);
  assert.match(actions, /confirmDuplicateRisk !== "yes"/);
  assert.match(actions, /requeue_uncertain_notification_push/);
  assert.match(page, /select\("id, push_attempted_at, push_attempt_count"\)/);
  assert.doesNotMatch(page, /select\("id, user_id[^)]*push_delivery_uncertain/);
  assert.match(dashboard, /uncertain_count/);
  assert.match(bundle, /notification_push_reconciliations/);
});

test("prayer notifications now lead members to their own request list", async () => {
  const migration = await source("supabase", "migrations", "20260817005006_retire_prayer_care_architecture.sql");
  assert.match(migration, /'\/prayer\/my-requests'/);
  assert.match(migration, /Someone in the community prayed with you/);
  assert.doesNotMatch(migration, /left\(new\.request_text/);
});

test("legacy assignment notification endpoints are explicitly retired", async () => {
  for (const parts of [
    ["app", "api", "notify-assignment", "route.ts"],
    ["app", "api", "notify-prayer-edit", "route.ts"],
    ["app", "api", "notify-prayer-care-application", "route.ts"],
  ]) {
    const route = await source(...parts);
    assert.match(route, /retiredPrayerCareResponse/);
    assert.doesNotMatch(route, /sendPushToUser|resend\.emails\.send/);
  }
  const helper = await source("lib", "retired-prayer-care.ts");
  assert.match(helper, /status: 410/);
});

test("unused direct-email endpoints are retired to protect delivery credits", async () => {
  for (const parts of [
    ["app", "api", "notify-prayer-request", "route.ts"],
    ["app", "api", "notify-new-request-admin", "route.ts"],
    ["app", "api", "notify-new-praise-admin", "route.ts"],
  ]) {
    const route = await source(...parts);
    assert.match(route, /retiredEmailResponse/);
    assert.doesNotMatch(route, /Resend|emails\.send/);
  }
  const helper = await source("lib", "retired-email.ts");
  assert.match(helper, /status: 410/);
});

test("active repository-controlled emails use current Community language and escaped names", async () => {
  const [welcome, denied, html, config, confirmation, recovery, standard] = await Promise.all([
    source("app", "api", "send-welcome-email", "route.ts"),
    source("app", "api", "notify-content-denied", "route.ts"),
    source("lib", "email", "html.ts"),
    source("supabase", "config.toml"),
    source("supabase", "templates", "confirmation.html"),
    source("supabase", "templates", "recovery.html"),
    source("docs", "community-email-standard.md"),
  ]);
  assert.match(welcome, /Discover studies, gatherings, ministries, and trusted resources|Go deeper in Emmaus/);
  assert.match(welcome, /\$\{SITE_URL\}\/discover/);
  assert.doesNotMatch(welcome, /\$\{SITE_URL\}\/apps|Future Apps|Explore future L&amp;F apps/);
  assert.doesNotMatch(welcome, /our care team|Track your own journey/);
  assert.match(welcome, /escapeEmailHtml/);
  assert.match(denied, /escapeEmailHtml/);
  assert.match(welcome, /renderLfpEmail/);
  assert.match(welcome, /text,/);
  assert.match(denied, /renderLfpEmail/);
  assert.match(denied, /text,/);
  assert.match(html, /replaceAll\("<", "&lt;"\)/);
  assert.match(html, /Pray\. Praise\. Testify\./);
  assert.match(config, /\[auth\.email\.template\.confirmation\]/);
  assert.match(config, /\[auth\.email\.template\.recovery\]/);
  assert.match(confirmation, /token_hash=\{\{ \.TokenHash \}\}&type=email/);
  assert.match(recovery, /\/recover-account#token_hash=\{\{ \.TokenHash \}\}/);
  assert.match(recovery, /\{\{ \.Token \}\}/);
  assert.doesNotMatch(recovery, /ConfirmationURL/);
  assert.doesNotMatch(`${welcome}\n${denied}\n${confirmation}\n${recovery}`, /our care team|Prayer Care Member|Prayer Journey|assigned to you/i);
  assert.match(standard, /Updating repository files alone does not change the\s+hosted templates/);
});

test("notification list explains meaningful community updates and retains legacy history", async () => {
  const [notifications, page] = await Promise.all([
    source("components", "NotificationsClient.tsx"),
    source("app", "notifications", "page.tsx"),
  ]);
  assert.match(notifications, /Legacy notice/);
  assert.match(notifications, /Open Prayer/);
  assert.match(notifications, /Important moderation and account updates/);
  assert.match(notifications, /role="group" aria-label="Notification view"/);
  assert.match(notifications, /h-11 w-11/);
  assert.match(page, /inline-flex min-h-11 items-center/);
});

test("retired scheduled work no longer consumes recurring invocations", async () => {
  const [config, staleCron] = await Promise.all([
    source("vercel.json"),
    source("app", "api", "cron", "notify-stale-assignments", "route.ts"),
  ]);
  assert.doesNotMatch(config, /notify-stale-assignments|publish-devotion-week|weekly-digest/);
  assert.match(config, /archive-stale-requests/);
  assert.match(staleCron, /retired: true/);
});

test("prayer moderation updates no longer assign or reassign members", async () => {
  const [adminUpdate, dashboard] = await Promise.all([
    source("app", "api", "admin", "prayer-requests", "update", "route.ts"),
    source("components", "AdminPrayerDashboardClient.tsx"),
  ]);
  assert.doesNotMatch(adminUpdate, /assigned_to|notifyPrayerEscalation/);
  assert.doesNotMatch(dashboard, /careTeam|Assignee|assigned_to/);
  assert.match(dashboard, /Requests are not assigned to individual members/);
});
