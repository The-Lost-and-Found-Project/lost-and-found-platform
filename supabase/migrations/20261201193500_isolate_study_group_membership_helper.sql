-- Keep the policy-only membership lookup out of PostgREST's exposed schemas.
-- The public RPC is retained for the app, but it can only answer for auth.uid().
create schema if not exists study_security;

revoke all on schema study_security from public, anon;
grant usage on schema study_security to authenticated, service_role;

create or replace function study_security.is_active_administered_study_group_member(
  target_user_id uuid,
  target_session_id uuid
) returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
    from public.study_sessions ss
    join public.study_groups g
      on g.id = ss.group_id
     and g.status = 'active'
    join public.study_group_members gm
      on gm.group_id = g.id
     and gm.user_id = target_user_id
     and gm.membership_status = 'active'
    join public.study_session_participants sp
      on sp.study_session_id = ss.id
     and sp.user_id = target_user_id
    where ss.id = target_session_id
      and ss.facilitator_user_id is not null
      and exists (
        select 1
        from public.study_group_members leader
        where leader.group_id = g.id
          and leader.user_id = ss.facilitator_user_id
          and leader.group_role = 'facilitator'
          and leader.membership_status = 'active'
      )
  );
$function$;

revoke all on function study_security.is_active_administered_study_group_member(uuid, uuid)
  from public, anon;
grant execute on function study_security.is_active_administered_study_group_member(uuid, uuid)
  to authenticated, service_role;

create or replace function public.is_active_administered_study_group_member(uid uuid, sid uuid)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $function$
  select uid = (select auth.uid())
    and study_security.is_active_administered_study_group_member(uid, sid);
$function$;

revoke all on function public.is_active_administered_study_group_member(uuid, uuid)
  from public, anon;
grant execute on function public.is_active_administered_study_group_member(uuid, uuid)
  to authenticated, service_role;

-- RLS still needs to validate another response author's membership. Call the
-- private helper only from policy evaluation; public RPC callers remain bound
-- to their own identity through the invoker-rights wrapper above.
drop policy if exists "participants read unlocked own or revealed group responses"
  on public.study_daily_responses;

create policy "participants read unlocked own or revealed group responses"
on public.study_daily_responses
for select to authenticated
using (
  (
    user_id = (select auth.uid())
    and public.is_daily_path_day_unlocked(
      (select auth.uid()), study_session_id, day_number
    )
  )
  or (
    response_type = 'group_response'
    and locked_at is not null
    and study_security.is_active_administered_study_group_member(
      user_id, study_session_id
    )
    and (
      (
        public.is_active_administered_study_group_member(
          (select auth.uid()), study_session_id
        )
        and public.is_daily_path_day_unlocked(
          (select auth.uid()), study_session_id, day_number
        )
        and public.has_locked_group_response(
          (select auth.uid()), study_session_id, day_number
        )
      )
      or exists (
        select 1
        from public.study_sessions ss
        where ss.id = study_daily_responses.study_session_id
          and ss.facilitator_user_id = (select auth.uid())
          and public.is_active_administered_study_group_member(
            (select auth.uid()), study_daily_responses.study_session_id
          )
      )
      or public.is_lfp_admin((select auth.uid()))
    )
  )
);
