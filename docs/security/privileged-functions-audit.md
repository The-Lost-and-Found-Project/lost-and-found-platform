# Privileged database function audit — 2026-12-01

Scope: review of Supabase Production project `lsxaadzyonvvdbzewpql`, the public-schema `SECURITY DEFINER` advisory set, relevant RLS policies, and L&F/Rare Network repository callers. This is an evidence-based triage, not a penetration-test certification.

## Current findings

- Supabase reports no critical security findings. Its current security checks report four anonymous-callable and fifteen authenticated-callable `SECURITY DEFINER` function signatures. The four public ministry/giving queries are intentionally callable without sign-in; their definitions return only active, approved, or verified content and bound result sizes where applicable.
- The checked identity helpers `has_active_marriage_couple(uid)`, `has_locked_group_response(uid,...)`, `is_daily_path_day_unlocked(uid,...)`, `is_lfp_admin(uid)`, and `is_study_group_facilitator(uid,...)` bind the supplied identity to `auth.uid()`. The November 12 findings for these signatures were stale against the current Production definitions.
- `is_active_administered_study_group_member(uid,sid)` was different: its definer body accepted any user ID, while the same function was needed by RLS to check a response author's group membership. Migration `20261201193500_isolate_study_group_membership_helper.sql` is applied in Production. Postflight confirms the public wrapper runs as invoker, anonymous execution is revoked, the policy-only definer lives in `study_security`, and the response policy uses that private helper for author eligibility. The SQL group-response isolation suite should still be run against a local database before the next database release.
- `rare_prayer_member_is_assignable(target_user_id)` is shared with Rare Network. Cross-repository search confirmed callers in its House of Prayer dashboard, prayer admin flows, and assignment trigger. The dashboard and user flows call it through server-side service clients; however, the function also grants `EXECUTE` to all authenticated users and accepts an arbitrary target ID. That leaves a direct RPC path for signed-in users to probe another account's prayer-team eligibility. Remediation belongs with the Rare Network app/database owners: preserve its server-side uses and trigger behavior while binding the exposed caller-facing path to the current user or moving privileged checks behind a private helper. Do not revoke the function outright because Rare Network uses it.
- Supabase Auth leaked-password protection remains disabled. The available Supabase connector does not expose an Auth configuration update, so this setting still needs to be enabled in the project Auth settings and verified there.
- RLS is enabled without policies on eighteen tables. These deny access through ordinary API roles by default. The list includes L&F live meeting runtime tables and breakout-room tables, which are intentionally granted only to `service_role`; their app routes enforce user/session authorization server-side before using the admin client. The remaining tables should be reviewed for server-only or retired status before adding policies.

## Performance findings

The current Supabase advisor reports 156 unindexed foreign keys, 179 RLS initialization-plan warnings, 104 multiple-permissive-policy warnings, 70 unused-index notices, one duplicate-index warning on `rare_content_media`, and one informational Auth connection-allocation setting. The two `rare_content_media` indexes are identical on `(content_item_id, sort_order)`. These findings are not proof of an access leak. The index findings and shared Rare Network objects need coordinated ownership review; prioritize warnings using query timings and the intended access model, and avoid mass policy rewrites or dropping indexes based on advisor output alone.

## Release gates

1. Before the next database release, run the group-response isolation SQL suite against a local database and verify a member and an outsider using synthetic identities.
2. Coordinate a caller-bound remediation for `rare_prayer_member_is_assignable` with the Rare Network release so existing server-side and trigger paths continue to work.
3. Enable and verify leaked-password protection in Supabase Auth settings.
4. Review the no-policy tables and performance findings by ownership and actual usage; make narrow, measured changes only.
5. Re-run Supabase security and performance checks after approved changes.
6. Keep migration history reconciliation narrow. Never bulk replay or rewrite hosted migration history.
