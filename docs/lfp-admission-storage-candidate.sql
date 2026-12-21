-- Review and local rehearsal only. Do not apply from docs/.
-- Stores positive L&F decisions; does not read or move existing memberships.
begin;
create table public.lfp_adult_admission_receipts (
  user_id uuid not null references auth.users(id) on delete cascade,
  policy_version text not null check (policy_version ~ '^lfp-member-18-v[1-9][0-9]*$'),
  admission_basis text not null check (admission_basis in ('adult-self-attested','existing-membership-reviewed')),
  recorded_at timestamptz not null default now(),
  primary key (user_id, policy_version)
);
alter table public.lfp_adult_admission_receipts enable row level security;
revoke all on table public.lfp_adult_admission_receipts from public, anon, authenticated, service_role;
grant select, insert on table public.lfp_adult_admission_receipts to service_role;
-- No grant for client roles and no client policy. A server-only operation
-- must verify the session, active L&F status, and applicable policy version.
-- A receipt neither grants a ministry role nor overrides suspension.
commit;
