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
