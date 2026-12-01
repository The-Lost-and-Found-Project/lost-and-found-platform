# Privileged database function audit — 2026-12-01

Scope: read-only review of Supabase Production project `lsxaadzyonvvdbzewpql`, the public-schema `SECURITY DEFINER` advisory set, the relevant RLS policies, and repository callers. This is an evidence-based triage, not a penetration-test certification.

## Current findings

- Supabase reports no critical security findings. After the remediation below, its security checks report four anonymous-callable and fifteen authenticated-callable `SECURITY DEFINER` function signatures. The four public ministry/giving queries are intentionally callable without sign-in; their definitions return only active, approved, or verified content and bound result sizes where applicable.
- The checked identity helpers `has_active_marriage_couple(uid)`, `has_locked_group_response(uid,...)`, `is_daily_path_day_unlocked(uid,...)`, `is_lfp_admin(uid)`, and `is_study_group_facilitator(uid,...)` bind the supplied identity to `auth.uid()`. The November 12 findings for these signatures were stale against the current Production definitions.
- `is_active_administered_study_group_member(uid,sid)` was different: its definer body accepted any user ID, while the same function was needed by RLS to check a response author's group membership. Migration `20261201193500_isolate_study_group_membership_helper.sql` is applied in Production. Postflight confirms the public wrapper runs as invoker, anonymous execution is revoked, the policy-only definer lives in `study_security`, and the response policy uses that private helper for author eligibility. The SQL group-response isolation suite should still be run against a local database before the next database release.
- `rare_prayer_member_is_assignable(target_user_id)` can report whether another account meets prayer assignment eligibility. No caller was found in this repository. Because the database also contains Rare Network tables and may have consumers in another app, identify its cross-app callers before restricting it.
- Supabase Auth leaked-password protection remains disabled. Enable it after confirming the setting and its behavior for new passwords.
- RLS is enabled without policies on eighteen tables. These deny access through ordinary API roles by default; confirm each table is intentionally server-only or retired.

## Performance findings

The current Supabase advisor reports 179 RLS initialization-plan warnings, 104 tables with multiple permissive policies, and one duplicate index on `rare_content_media`. These are not evidence of an access leak. Prioritize them using query timings and the intended access model; avoid mass policy rewrites.

## Release gates

1. Confirm the group-response migration against the exact Production policy definitions and verify both a member and an outsider with synthetic identities.
2. Trace `rare_prayer_member_is_assignable` across the Rare Network app before changing its visibility.
3. Re-run Supabase security and performance checks after approved changes.
4. Keep migration history reconciliation narrow. Never bulk replay or rewrite hosted migration history.
