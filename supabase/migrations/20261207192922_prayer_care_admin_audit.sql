-- Record staff workflow changes without copying prayer text or contact details.
do $migration$
begin
  if to_regclass('public.prayer_requests') is null
     or to_regclass('public.profiles') is null then
    raise notice 'Skipping prayer audit workflow: required tables are not present.';
    return;
  end if;

  execute $ddl$
    create table if not exists public.prayer_request_admin_audit (
      id uuid primary key default gen_random_uuid(),
      prayer_request_id uuid not null,
      actor_user_id uuid references auth.users(id) on delete set null,
      action text not null,
      changed_fields text[] not null default '{}',
      previous_state jsonb not null default '{}',
      next_state jsonb not null default '{}',
      created_at timestamptz not null default now()
    )
  $ddl$;

  execute 'create index if not exists prayer_request_admin_audit_request_idx on public.prayer_request_admin_audit (prayer_request_id, created_at desc)';
  execute 'alter table public.prayer_request_admin_audit enable row level security';
  execute 'revoke all on table public.prayer_request_admin_audit from public, anon, authenticated';
  execute 'grant select, insert on table public.prayer_request_admin_audit to service_role';

  execute $function$
    create or replace function public.admin_update_prayer_request_with_audit(
      p_request_id uuid,
      p_actor_user_id uuid,
      p_changes jsonb
    )
    returns jsonb
    language plpgsql
    security definer
    set search_path = ''
    as $body$
    declare
      v_before public.prayer_requests%rowtype;
      v_after public.prayer_requests%rowtype;
      v_before_state jsonb;
      v_after_state jsonb;
      v_changed_fields text[];
      v_invalid_field text;
      v_action text;
      v_audit_id uuid;
      v_audit_created_at timestamptz;
    begin
      if not exists (
        select 1 from public.profiles p
        where p.id = p_actor_user_id and p.role = 'admin' and p.is_active is true
      ) then
        raise exception 'Administrator access is required' using errcode = '42501';
      end if;

      if p_changes is null or jsonb_typeof(p_changes) <> 'object' or p_changes = '{}'::jsonb then
        raise exception 'A non-empty change object is required' using errcode = '22023';
      end if;

      select key into v_invalid_field
      from jsonb_object_keys(p_changes) as keys(key)
      where key not in ('status', 'answered', 'moderation_status', 'flagged', 'is_public', 'is_anonymous')
      limit 1;
      if v_invalid_field is not null then
        raise exception 'Field is not available in the audited prayer workflow' using errcode = '22023';
      end if;

      if p_changes ? 'status' and (jsonb_typeof(p_changes->'status') <> 'string' or p_changes->>'status' not in ('Submitted', 'Reviewed', 'Resolved', 'Closed', 'Escalated', 'Withdrawn')) then
        raise exception 'Invalid prayer workflow status' using errcode = '22023';
      end if;
      if p_changes ? 'moderation_status' and (jsonb_typeof(p_changes->'moderation_status') <> 'string' or p_changes->>'moderation_status' not in ('approved', 'pending', 'rejected')) then
        raise exception 'Invalid moderation status' using errcode = '22023';
      end if;
      if exists (
        select 1 from jsonb_object_keys(p_changes) as keys(key)
        where key in ('answered', 'flagged', 'is_public', 'is_anonymous')
          and jsonb_typeof(p_changes->key) <> 'boolean'
      ) then
        raise exception 'Workflow flags must be boolean values' using errcode = '22023';
      end if;

      select * into v_before
      from public.prayer_requests
      where id = p_request_id
      for update;
      if not found then
        raise exception 'Prayer request not found' using errcode = 'P0002';
      end if;

      v_before_state := jsonb_build_object(
        'status', v_before.status,
        'answered', v_before.answered,
        'moderation_status', v_before.moderation_status,
        'flagged', v_before.flagged,
        'is_public', v_before.is_public,
        'is_anonymous', v_before.is_anonymous
      );

      update public.prayer_requests r set
        status = case when p_changes ? 'status' then p_changes->>'status' else r.status end,
        answered = case when p_changes ? 'answered' then (p_changes->>'answered')::boolean else r.answered end,
        moderation_status = case when p_changes ? 'moderation_status' then p_changes->>'moderation_status' else r.moderation_status end,
        flagged = case when p_changes ? 'flagged' then (p_changes->>'flagged')::boolean else r.flagged end,
        is_public = case when p_changes ? 'is_public' then (p_changes->>'is_public')::boolean else r.is_public end,
        is_anonymous = case when p_changes ? 'is_anonymous' then (p_changes->>'is_anonymous')::boolean else r.is_anonymous end,
        flag_reason = case
          when p_changes ? 'flagged' and (p_changes->>'flagged')::boolean then 'Flagged for review by an administrator.'
          when p_changes ? 'flagged' then null
          else r.flag_reason
        end
      where r.id = p_request_id
      returning * into v_after;

      v_after_state := jsonb_build_object(
        'status', v_after.status,
        'answered', v_after.answered,
        'moderation_status', v_after.moderation_status,
        'flagged', v_after.flagged,
        'is_public', v_after.is_public,
        'is_anonymous', v_after.is_anonymous
      );

      select coalesce(array_agg(key order by key), '{}') into v_changed_fields
      from jsonb_object_keys(v_before_state) as keys(key)
      where v_before_state->key is distinct from v_after_state->key;

      if cardinality(v_changed_fields) = 0 then
        return jsonb_build_object(
          'success', true,
          'changed', false,
          'request', jsonb_build_object(
            'id', v_after.id, 'status', v_after.status, 'answered', v_after.answered,
            'moderation_status', v_after.moderation_status, 'flagged', v_after.flagged,
            'is_public', v_after.is_public, 'is_anonymous', v_after.is_anonymous
          )
        );
      end if;

      v_action := case
        when p_changes->>'moderation_status' = 'approved' then 'approved'
        when p_changes->>'moderation_status' = 'rejected' then 'denied'
        when p_changes->>'flagged' = 'true' then 'flagged'
        when p_changes->>'answered' = 'true' or p_changes->>'status' = 'Resolved' then 'marked_answered'
        when p_changes ? 'status' then 'status_changed'
        else 'updated'
      end;

      insert into public.prayer_request_admin_audit (
        prayer_request_id, actor_user_id, action, changed_fields, previous_state, next_state
      ) values (
        p_request_id, p_actor_user_id, v_action, v_changed_fields, v_before_state, v_after_state
      ) returning id, created_at into v_audit_id, v_audit_created_at;

      return jsonb_build_object(
        'success', true,
        'changed', true,
        'request', jsonb_build_object(
          'id', v_after.id, 'status', v_after.status, 'answered', v_after.answered,
          'moderation_status', v_after.moderation_status, 'flagged', v_after.flagged,
          'is_public', v_after.is_public, 'is_anonymous', v_after.is_anonymous
        ),
        'audit', jsonb_build_object(
          'id', v_audit_id, 'action', v_action, 'changed_fields', v_changed_fields,
          'previous_state', v_before_state, 'next_state', v_after_state,
          'created_at', v_audit_created_at, 'actor_user_id', p_actor_user_id
        )
      );
    end;
    $body$
  $function$;

  execute $function$
    create or replace function public.admin_delete_prayer_request_with_audit(
      p_request_id uuid,
      p_actor_user_id uuid
    )
    returns boolean
    language plpgsql
    security definer
    set search_path = ''
    as $body$
    declare
      v_request public.prayer_requests%rowtype;
    begin
      if not exists (
        select 1 from public.profiles p
        where p.id = p_actor_user_id and p.role = 'admin' and p.is_active is true
      ) then
        raise exception 'Administrator access is required' using errcode = '42501';
      end if;

      select * into v_request
      from public.prayer_requests
      where id = p_request_id
      for update;
      if not found then
        return false;
      end if;

      insert into public.prayer_request_admin_audit (
        prayer_request_id, actor_user_id, action, changed_fields, previous_state, next_state
      ) values (
        p_request_id, p_actor_user_id, 'deleted', array['deleted'],
        jsonb_build_object(
          'status', v_request.status, 'answered', v_request.answered,
          'moderation_status', v_request.moderation_status, 'flagged', v_request.flagged,
          'is_public', v_request.is_public, 'is_anonymous', v_request.is_anonymous
        ),
        jsonb_build_object('deleted', true)
      );

      delete from public.prayer_requests where id = p_request_id;
      return true;
    end;
    $body$
  $function$;

  execute 'revoke all on function public.admin_update_prayer_request_with_audit(uuid, uuid, jsonb) from public, anon, authenticated';
  execute 'grant execute on function public.admin_update_prayer_request_with_audit(uuid, uuid, jsonb) to service_role';
  execute 'revoke all on function public.admin_delete_prayer_request_with_audit(uuid, uuid) from public, anon, authenticated';
  execute 'grant execute on function public.admin_delete_prayer_request_with_audit(uuid, uuid) to service_role';
end;
$migration$;
