# Social Media & Outreach — foundation (#394)

This initial workspace is an admin-only, temporary caption composer and manual handoff. It has no database writes, access tokens, publishing endpoints, scheduled jobs, or automated Meta calls. The account labels indicate intended destinations, not verified API authorization.

## Meta authorization gate

- Use the official Meta developer dashboard and existing business portfolio. Confirm app ownership, available use cases, applicable restrictions, and whether Standard Access suffices for the organization's own assets. Resolve any restrictions via Meta support; do not create replacement accounts to evade enforcement.
- For Facebook Page publishing, the Page feed documentation requires a Page token and pages_manage_posts, pages_read_engagement, pages_show_list for CREATE_CONTENT. For Instagram, evaluate Instagram API with Facebook Login (instagram_basic, instagram_content_publish) versus Instagram Login (separate business scopes). Confirm exact scopes and current supported Graph API version in the app dashboard before implementing. Do not request advertising permissions.
- Verify that the returned Page ID and Instagram account ID match the explicitly authorized ministry assets. Never accept arbitrary client-supplied destination IDs. Do not connect personal accounts or unrelated businesses.
- Store credentials only in server-side secret storage; never commit, log, or return tokens to clients. Confirm expiry, revocation, least privilege and access-review requirements.

Official documentation: https://developers.facebook.com/docs/graph-api/reference/page/feed/ and https://developers.facebook.com/docs/instagram/platform/instagram-api/changelog/ and https://developers.facebook.com/docs/development/release/tech-providers/.

## Subsequent implementation

1. Add persistent drafts, approved media and immutable approval snapshots using existing role and database patterns, with RLS and negative tests. No live integration until authorization is verified.
2. Implement separate destination jobs and reconcile ambiguous API outcomes before retries; require explicit approval for the first live post and each approved content version.
3. Reuse calendar and public event data; add Bimah handoff only when translation redistribution rights permit.
4. Confirm no incremental paid capacity or subscriptions before rollout.

## Verification checklist

- Unauthenticated visitors redirect to login; inactive users, members, supervisors, facilitators and admins previewing lower roles redirect to dashboard.
- Admin can access the page from desktop and mobile menus, select destinations, customize captions and copy to clipboard. No selected destination or invalid caption disables copying.
- Long captions wrap without horizontal overflow. No media upload, draft persistence or automatic posting is implied.
- Verify source diff, lint, typecheck, build, browser interaction and role-negative tests before merge. Do not claim live connection until read-only API verification and approved test publication.

## Draft and review domain model (December 7)

`lib/social-outreach/workflow.mjs` implements a pure, tested state machine for draft, in_review, approved and changes_requested. This is not yet connected to a database or user interface. Server-provided active/effective admin identity is required; approval additionally needs a trusted server-derived reviewer entitlement. Owner-only approval is the conservative initial configuration until delegated outreach roles are explicitly defined. A save or edit increments the revision and invalidates prior approval. Approval snapshots the exact caption/category/destination/scheduled-time fields; any later change must require a fresh approval. A future media manifest must also be bound to the approval before media publishing is allowed.

### Persistence implementation contract (pending isolated database testing)

- Separate outreach draft records from private prayer/care and internal ministry content. Store UUID, version, status, author, last editor, timestamps, public captions, category, platform toggles, proposed UTC time; keep approval snapshot and reviewer server-written only. No direct authenticated client write grants to approval state or audit rows.
- Server actions re-read active profile and effective role on every operation, determine reviewer entitlement from server-owned configuration, validate input, and use a transactional compare-and-swap on expected revision. Restrict all read/write paths and RLS to authorized active admins; reject stale versions, never silently overwrite. Audit every transition with actor, version and event timestamp, without storing access tokens.
- Before queueing, require persisted current approval, approved public media manifest, verified immutable ministry destination IDs and required permissions; recheck all at dispatch. No worker or external publishing action exists yet. Proposed scheduling is not an execution trigger.
- Keep schema changes out of the production migration path until local database tests and the reviewed migration release gate are available. Local Docker was offline at the time of this batch; no production or shared database changes were attempted.

Targeted tests: `node --test tests/social-outreach.test.mjs tests/social-outreach-workflow.test.mjs` (12 passed on Mac against the exact branch files; full lint/typecheck/build and browser/DB tests still outstanding).

## Persistence implementation progress (December 7, subsequent batch)

- Candidate SQL in `docs/outreach-draft-schema-candidate.sql` is deliberately outside the deployment migration directory. It adds service-role-only draft/audit tables with RLS, constrained approval snapshots, and an invoker trigger that atomically records revisions. Native isolated PostgreSQL on the Mac passed positive transitions, stale/gap revision rejection, approval invalidation and rollback, audit integrity, and anonymous/authenticated permission denial. No hosted schema was modified. Full Supabase-specific integration testing and migration review are still required.
- `app/api/admin/outreach/drafts/route.ts` exposes draft list/create/update/review endpoints only when the server flag `LFP_OUTREACH_DRAFTS_ENABLED=true` is set. It rechecks active effective admin access, derives reviewer entitlement from configured Owner IDs, and uses compare-and-swap on revision. The UI queue is behind the same flag. Neither flag nor production settings were changed. Draft scheduling records a proposed time only. No publisher or Meta credentials are present.
- On the Mac, clean checkout at dcd0573: npm ci, full TypeScript check, targeted ESLint, and all 12 outreach Node tests passed. Browser and actual Supabase Data API integration tests remain outstanding. The existing December migration allowlist failure still blocks the repository's standard quality workflow. Do not merge or enable the feature until release review is complete.

## Calendar and Meta connection preflight

- Persistent workspace now replaces the temporary composer when the existing server flag is enabled. One editor supports saved captions, status filtering, previews, manual handoff of approved unchanged captions, and a monthly calendar in America/New_York. Calendar uses the currently loaded 100 recent drafts; it is not yet a complete paginated scheduling service. Proposed dates never trigger a post. Refresh and selection warn before discarding unsaved changes.
- Read-only operator utility `node scripts/check-outreach-meta.mjs` requires server-provided LFP_META_GRAPH_VERSION, LFP_META_APP_ID, LFP_META_APP_ACCESS_TOKEN, LFP_META_PAGE_ACCESS_TOKEN and LFP_META_INSTAGRAM_ID. No credentials are committed or requested in chat. It checks token/app/Page identity, expiry, candidate scopes and target restrictions, and exact linked Instagram identity. It uses fixed graph.facebook.com GET requests only and returns sanitized results; success never enables publishing. Strict metadata expectations may need adjustment against actual authorized Meta responses. Tests are mocked, not live. Meta official references: https://developers.facebook.com/docs/graph-api/reference/debug_token/ and https://www.postman.com/meta/instagram/documentation/6yqw8pt/instagram-api.
- Authorization prerequisite: open https://developers.facebook.com/apps/ under the existing ministry business and confirm whether a first-party Meta app already exists. Create or configure a legitimate ministry-owned app only if needed and permitted, use the Facebook Login publishing setup, verify the exact app ID, Page ID, Instagram numeric ID and supported Graph version. Grant minimum required permissions only through Meta's official screens; never grant access to personal or Rare accounts. App review or business verification may apply. Store secrets in the existing server secret mechanism only after authorization. Do not switch on publishing or run a live post without explicit approval.
- Clean checkout ec7a818 on Mac passed full TypeScript, targeted ESLint and 18/18 outreach tests. Browser, full production build, Supabase Data API integration, media upload/approval and live Meta preflight remain unverified. No hosted configuration or assets changed.

## Delivery planning and media safeguards (subsequent batch)

- Added `media.mjs` to validate and snapshot a conservative single JPEG image manifest (internal asset UUID, SHA-256 digest, dimensions, size, alt text and rights confirmation). These are initial local policy limits, not a claim of complete Meta media support. The approved draft revision now binds the media manifest. The HTTP draft route rejects client-submitted media metadata until authorized storage/upload and byte-level verification are implemented.
- Added `delivery.mjs` pure delivery planner and state machine. It requires explicit release, a current approval, due time, verified ministry identities and scopes, and approved image metadata for Instagram. Facebook text-only is supported by the model. Stable draft/revision/platform keys are designed for durable uniqueness; no database uniqueness or atomic worker lease is implemented yet. Each destination has independent status, with claim identity, capped retries only for known non-delivery, and reconciliation required for uncertain outcomes. No HTTP requests or live publisher are present. Future worker must check authoritative approval and release, acquire a durable claim transactionally, resolve and verify approved media bytes, revalidate Meta identity, and prevent duplicate dispatch across revisions and after crashes.
- Clean checkout 0c7237a on Mac passed 25/25 outreach tests, full TypeScript and targeted ESLint. Media upload, durable job storage, external API adapter, live authorization, browser tests, Supabase integration and release review remain pending. No production or Meta configuration changed.

## Durable delivery queue candidate

- `docs/outreach-delivery-schema-candidate.sql` stages a persistent delivery queue, one job per draft and platform, atomic enqueue under a draft lock, due-time claims via row locking, claim expiry to reconciliation (never automatic resend), independent completion/retry, remote post uniqueness and append-only status events with non-reusable claim IDs. Released draft revisions are frozen to prevent accidental repeat publishing after edits. This conservative release policy intentionally requires a new draft for a new campaign; cancellation and correction workflow still need design. Tables have RLS and only server-role grants; RPCs are security invoker and unavailable to anon/authenticated. Trusted server must validate owner release, active role, exact Instagram ID, approved media and actual delivery/reconciliation evidence before calling these functions. SQL alone does not verify Meta or owner identity. No runtime worker calls these functions yet.
- Repeatable isolated SQL checks in `docs/outreach-delivery-schema-checks.sql` run against a fresh native PostgreSQL cluster, not a shared or production database. On Mac checkout 21c1737, SQL checks and 25/25 outreach Node tests passed after correcting SQL dollar quoting. Checks cover duplicate enqueue, two distinct jobs, frozen released draft, wrong/expired claims, reconciliation, reuse rejection, audit protection and member/anon denial. Multi-session contention, hosted Supabase integration, scheduler and real Meta delivery remain untested. This is not a deployed migration; leave it outside migration directory pending full review and local Supabase validation.
