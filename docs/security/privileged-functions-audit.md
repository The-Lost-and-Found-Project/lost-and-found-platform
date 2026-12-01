# Privileged database function audit — 2026-12-01

Scope: review of Supabase Production project `lsxaadzyonvvdbzewpql`, the public-schema `SECURITY DEFINER` advisory set, relevant RLS policies, and L&F/Rare Network repository callers. This is an evidence-based triage, not a penetration-test certification.

## Product and infrastructure boundary

L&F and Rare Network are separate products and code repositories. They currently share a Supabase Production project and some authentication/database infrastructure as a temporary arrangement. Rare Network is to move to its own nonprofit accounts and infrastructure once those are established. Until that migration, treat every Rare Network table, function, and performance finding below as shared-infrastructure inventory: do not change Rare-owned behavior through an L&F release. Any temporary security mitigation that affects Rare Network must be coordinated in its repository and release. At separation, inventory and move its Auth/users, data, policies, functions, triggers, secrets, storage, and integrations; verify each app against its own project before retiring shared references.

## Current findings

- Supabase reports no critical security findings. Its current security checks report four anonymous-callable and fifteen authenticated-callable `SECURITY DEFINER` function signatures. The four public ministry/giving queries are intentionally callable without sign-in; their definitions return only active, approved, or verified content and bound result sizes where applicable.
- The checked identity helpers `has_active_marriage_couple(uid)`, `has_locked_group_response(uid,...)`, `is_daily_path_day_unlocked(uid,...)`, `is_lfp_admin(uid)`, and `is_study_group_facilitator(uid,...)` bind the supplied identity to `auth.uid()`. The November 12 findings for these signatures were stale against the current Production definitions.
- `is_active_administered_study_group_member(uid,sid)` was different: its definer body accepted any user ID, while the same function was needed by RLS to check a response author's group membership. Migration `20261201193500_isolate_study_group_membership_helper.sql` is applied in Production. Postflight confirms the public wrapper runs as invoker, anonymous execution is revoked, the policy-only definer lives in `study_security`, and the response policy uses that private helper for author eligibility. The SQL group-response isolation suite should still be run against a local database before the next L&F database release.
- `rare_prayer_member_is_assignable(target_user_id)` is a Rare Network function. Cross-repository search confirmed callers in its House of Prayer dashboard, prayer admin flows, and assignment trigger. The dashboard and user flows call it through server-side service clients; however, the function also grants `EXECUTE` to all authenticated users and accepts an arbitrary target ID. That leaves a direct RPC path for signed-in users to probe another account's prayer-team eligibility. This is a Rare Network issue, not an L&F cleanup item. Track it with the Rare Network owner and address it in that product's release while preserving its server-side uses and trigger behavior; do not revoke or alter it through an L&F migration.
- Supabase Auth leaked-password protection remains disabled for the shared project. The available Supabase connector does not expose an Auth configuration update. Include the setting in the shared-project security review and verify it in Auth settings; reassess the configuration after Rare Network has its own project.
- RLS is enabled without policies on eighteen tables. These deny access through ordinary API roles by default. The list includes L&F live meeting runtime tables and breakout-room tables, which are intentionally granted only to `service_role`; their app routes enforce user/session authorization server-side before using the admin client. The remaining tables should be reviewed by product ownership before adding policies.

## Performance findings

The current Supabase advisor reports 156 unindexed foreign keys, 179 RLS initialization-plan warnings, 104 multiple-permissive-policy warnings, 70 unused-index notices, one duplicate-index warning on `rare_content_media`, and one informational Auth connection-allocation setting. These totals describe the shared project; they must not be treated as L&F-only debt. The two `rare_content_media` indexes are identical on `(content_item_id, sort_order)`. These findings are not proof of an access leak. Prioritize by product ownership, query timings, and intended access; do not mass-rewrite policies or drop indexes based on advisor output alone.

## Release gates

1. Before the next L&F database release, run the group-response isolation SQL suite against a local database and verify a member and an outsider using synthetic identities.
2. Keep Rare Network function and schema changes in the Rare Network release path; coordinate any shared-project security mitigation with that owner.
3. Include leaked-password protection in the shared-project security review and verify the setting in Supabase Auth.
4. Review no-policy tables and performance findings by product ownership and actual usage; make narrow, measured changes only.
5. Re-run Supabase security and performance checks after approved changes.
6. Keep migration history reconciliation narrow. Never bulk replay or rewrite hosted migration history.
