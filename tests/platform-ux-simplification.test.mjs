import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const source = (...parts) => readFile(path.join(root, ...parts), "utf8");

test("community previews use a consistent two-line pattern with accessible full views", async () => {
  const [prayers,praise,ticker,testimonies,card,detail,prayerPage,praisePage,testimonyPage,landing]=await Promise.all([source("components","PrayerWallTicker.tsx"),source("components","PraiseTicker.tsx"),source("components","TickerScroll.tsx"),source("components","TestimonyTicker.tsx"),source("components","CommunityTickerCard.tsx"),source("components","CommunityDetailDialog.tsx"),source("app","prayer","page.tsx"),source("app","praise","page.tsx"),source("app","testimonies","page.tsx"),source("app","page.tsx")]);
  assert.match(prayers,/\.limit\(12\)/); assert.match(prayers,/<TickerScroll heightClass="h-64" autoScroll=\{!pageMode\}>/); assert.match(prayers,/Open Prayer/); assert.match(card,/aria-hidden=\{isDuplicate/); assert.match(card,/tabIndex=\{isDuplicate \? -1 : 0\}/); assert.match(ticker,/prefers-reduced-motion: reduce/); assert.match(ticker,/pointerenter/); assert.match(ticker,/pointerleave/); assert.match(testimonies,/\.limit\(3\)/); assert.match(testimonies,/showAll/); assert.match(testimonies,/<TickerScroll heightClass="h-64" autoScroll=\{!pageMode\}>/); assert.match(praise,/<TickerScroll heightClass="h-64" autoScroll=\{!pageMode\}>/); assert.match(praise,/showAll/);
  for(const text of [prayers,praise,testimonies]) assert.doesNotMatch(text,/setInterval\(/);
  assert.match(card,/line-clamp-2/); assert.match(card,/Open full \$\{label\}/); assert.match(detail,/aria-modal="true"/); assert.match(detail,/z-\[100\]/); assert.match(detail,/overflow-y-auto/); assert.match(detail,/event\.key === "Escape"/); assert.match(detail,/previouslyFocused\?\.focus\(\)/); assert.match(prayerPage,/<PrayerWallTicker pageMode/); assert.match(praisePage,/<PraiseTicker pageMode/); assert.match(testimonyPage,/<TestimonyTicker pageMode/);
  for(const component of ["PrayerWallTicker","PraiseTicker","TestimonyTicker"]) assert.doesNotMatch(landing,new RegExp(component));
});

test("members manage their own prayer requests without an assignment workflow", async()=>{const[page,client]=await Promise.all([source("app","prayer","my-requests","page.tsx"),source("components","MyPrayerRequestsClient.tsx")]);assert.match(page,/My Prayer Requests/);assert.match(client,/"edit" \| "resolve" \| "withdraw"/);assert.doesNotMatch(client,/assigned_to|careTeam|prayer partner/i)});

test("admin navigation keeps only active destinations without horizontal scrolling",async()=>{const navigation=await source("components","BottomNav.tsx");assert.match(navigation,/grid-cols-5/);assert.doesNotMatch(navigation,/\/admin\/applications/);assert.doesNotMatch(navigation,/overflow-x-auto/)});

test("user join dates are deterministic during hydration",async()=>{const users=await source("components","AdminUsersClient.tsx");assert.match(users,/formatJoinedDate/);assert.doesNotMatch(users,/new Date\(member\.created_at\)\.toLocaleDateString/)});

test("admin prayer care separates member and public visitor requests and keeps review filtering",async()=>{
 const [requests,distribution,legacy,admin,care]=await Promise.all([source("components","AdminPrayerDashboardClient.tsx"),source("lib","prayer-distribution.ts"),source("app","admin","prayer-review","page.tsx"),source("app","admin","prayer-care","page.tsx"),source("components","AdminPrayerCareClient.tsx")]);
 assert.match(requests,/request\.status === "Submitted"/);assert.match(requests,/request\.status === "Escalated"/);assert.match(requests,/needsPrayerExposure\(request\)/);
 assert.match(distribution,/request\.prayer_count <= 1/);assert.match(distribution,/request\.is_public === true/);
 assert.match(legacy,/redirect\("\/admin\/prayer-care"\)/);
 assert.match(admin,/auth\.getUser\(\)/);assert.match(admin,/profile\?\.is_active !== true/);assert.match(admin,/getEffectiveRole\(profile.role, profile.preview_role\) !== "admin"/);
 assert.ok(admin.indexOf('getEffectiveRole(profile.role, profile.preview_role) !== "admin"')<admin.indexOf("const admin = createAdminClient()"));
 assert.match(admin,/\.not\("user_id", "is", null\)/);assert.match(admin,/\.is\("user_id", null\)\.eq\("is_public", true\)/);
 assert.match(care,/view === "attention" && !item.flagged && item.moderation_status !== "pending"/);
 assert.match(care,/view === "members" && item.user_id === null/);assert.match(care,/view === "visitors" && item.user_id !== null/);
 assert.doesNotMatch(requests,/Needs Reassignment/);
});

test("Prayer Pulse shows newest active requests without public vanity counts",async()=>{const[page,ticker,distribution]=await Promise.all([source("app","prayer","page.tsx"),source("components","PrayerWallTicker.tsx"),source("lib","prayer-distribution.ts")]);assert.match(ticker,/\.not\("status", "in", CLOSED_PRAYER_STATUS_FILTER\)/);assert.doesNotMatch(ticker,/\.order\("prayer_count"/);assert.match(ticker,/\.order\("created_at", \{ ascending: false \}\)/);assert.match(page,/Prayer pulse/);assert.match(page,/Needs being carried now/);assert.match(ticker,/prayerSupportLabel/);assert.match(page,/<PrayerWallTicker pageMode/);assert.match(distribution,/Waiting for prayer/);assert.match(distribution,/Someone is carrying this in prayer/);assert.match(distribution,/People are carrying this in prayer/)});

test("shared navigation and prayer-request actions remain accessible and touch friendly",async()=>{const[header,backButton,notifications,account,requests]=await Promise.all([source("components","Header.tsx"),source("components","BackButton.tsx"),source("components","NotificationBell.tsx"),source("components","AuthControls.tsx"),source("components","MyPrayerRequestsClient.tsx")]);assert.match(header,/aria-label="Send feedback"/);assert.match(header,/h-10 w-10/);assert.match(backButton,/h-11 w-11/);assert.match(notifications,/h-11 w-11/);assert.match(account,/h-11 w-11/);assert.match(requests,/lfp-button/);assert.match(requests,/Mark Answered/)});

test("community centers presence, prayer, praise, and testimony",async()=>{const community=await source("app","community","page.tsx");assert.match(community,/Presence over performance/);assert.match(community,/Prayer → Praise → Testimony/);assert.match(community,/Every contribution is about care and encouragement, not a score/)});

test("More lists each personal and mission support destination once",async()=>{const more=await source("app","more","page.tsx");for(const route of ["/profile","/prayer/my-requests","/notifications","/settings","/account","/about","/feedback","/support"])assert.ok(more.includes(`href:"${route}"`),`missing More destination ${route}`);assert.equal((more.match(/href:"\/profile"/g)||[]).length,1);assert.equal((more.match(/href:"\/notifications"/g)||[]).length,1);assert.equal((more.match(/<ShareButton\s*\/>/g)||[]).length,1);assert.doesNotMatch(more,/Edit profile/)});

test("admin command center routes its priority signals to distinct workflows",async()=>{const[admin,center]=await Promise.all([source("app","admin","page.tsx"),source("components","AdminCommandCenter.tsx")]);assert.match(admin,/AdminCommandCenter/);assert.match(center,/href:\s*"\/admin\/prayer-care"/);for(const label of ["Visitor prayer submissions","Community review","Notification delivery issues","Answered prayers"])assert.ok(center.includes(label),`missing priority signal: ${label}`);const hrefs=[...center.matchAll(/href:\s*"([^"]+)"/g)].map(match=>match[1]);assert.ok(hrefs.length>=3,"expected the three priority signals plus their direct destinations");assert.equal(new Set(hrefs).size,hrefs.length,"priority signals should not repeat workflow links")});

test("prayer administration exposes explicit attention and all-request views",async()=>{const requests=await source("components","AdminPrayerDashboardClient.tsx");assert.match(requests,/aria-label="Request queue"/);assert.match(requests,/Attention \(\{attentionCount\}\)/);assert.match(requests,/All \(\{requests\.length\}\)/);assert.match(requests,/setAttentionOnly\(false\)/);assert.match(requests,/statusFilter === "All"/);assert.match(requests,/role="status"/)});
