-- Keep policy-only authorization checks outside PostgREST's exposed public schema.
create schema if not exists ministry_content_security;
revoke all on schema ministry_content_security from public, anon;
grant usage on schema ministry_content_security to authenticated, service_role;

create or replace function ministry_content_security.can_manage_ministry_content(
  p_user_id uuid,
  p_content_id uuid
) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.ministry_content c
    join public.profiles p on p.id=p_user_id and p.is_active=true
    where c.id=p_content_id and p_user_id=auth.uid()
      and (
        p.role='admin'
        or exists (
          select 1 from public.ministry_memberships m
          where m.user_id=p_user_id and m.ministry_slug=c.ministry_slug and m.membership_role='leader'
        )
      )
  );
$$;

create or replace function ministry_content_security.can_read_ministry_content(
  p_user_id uuid,
  p_content_id uuid
) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.ministry_content c
    join public.profiles p on p.id=p_user_id and p.is_active=true
    where c.id=p_content_id and p_user_id=auth.uid()
      and (
        p.role='admin'
        or c.created_by=p_user_id
        or exists (
          select 1 from public.ministry_content_assignments a
          where a.content_id=c.id and a.user_id=p_user_id
        )
        or (
          c.is_published
          and (
            c.audience_scope='all_members'
            or (c.audience_scope='ministry_members' and exists (
              select 1 from public.ministry_memberships m
              where m.user_id=p_user_id and m.ministry_slug=c.ministry_slug
            ))
            or (c.audience_scope='ministry_leaders' and exists (
              select 1 from public.ministry_memberships m
              where m.user_id=p_user_id and m.ministry_slug=c.ministry_slug and m.membership_role='leader'
            ))
            or (c.audience_scope='study_group' and exists (
              select 1 from public.study_groups g
              join public.study_group_members gm on gm.group_id=g.id
              where g.id=c.audience_group_id and g.ministry_slug=c.ministry_slug and g.status='active'
                and gm.user_id=p_user_id and gm.membership_status='active'
            ))
            or (c.audience_scope='assigned_members' and exists (
              select 1 from public.ministry_content_assignments a
              where a.content_id=c.id and a.user_id=p_user_id
            ))
          )
        )
      )
  );
$$;

revoke all on function ministry_content_security.can_manage_ministry_content(uuid,uuid) from public,anon;
revoke all on function ministry_content_security.can_read_ministry_content(uuid,uuid) from public,anon;
grant execute on function ministry_content_security.can_manage_ministry_content(uuid,uuid) to authenticated;
grant execute on function ministry_content_security.can_read_ministry_content(uuid,uuid) to authenticated;

-- Retain the app-facing signatures as invoker-rights, caller-bound wrappers.
create or replace function public.can_manage_ministry_content(p_user_id uuid,p_content_id uuid)
returns boolean language sql stable security invoker set search_path='' as $$
  select p_user_id=(select auth.uid())
    and ministry_content_security.can_manage_ministry_content(p_user_id,p_content_id);
$$;

create or replace function public.can_read_ministry_content(p_user_id uuid,p_content_id uuid)
returns boolean language sql stable security invoker set search_path='' as $$
  select p_user_id=(select auth.uid())
    and ministry_content_security.can_read_ministry_content(p_user_id,p_content_id);
$$;

revoke all on function public.can_manage_ministry_content(uuid,uuid) from public,anon;
revoke all on function public.can_read_ministry_content(uuid,uuid) from public,anon;
grant execute on function public.can_manage_ministry_content(uuid,uuid) to authenticated;
grant execute on function public.can_read_ministry_content(uuid,uuid) to authenticated;

drop policy if exists "members read authorized ministry content" on public.ministry_content;
create policy "members read authorized ministry content"
  on public.ministry_content for select to authenticated
  using (ministry_content_security.can_read_ministry_content(auth.uid(),id));

drop policy if exists "members read own ministry content assignments" on public.ministry_content_assignments;
create policy "members read own ministry content assignments"
  on public.ministry_content_assignments for select to authenticated
  using (user_id=auth.uid() or ministry_content_security.can_manage_ministry_content(auth.uid(),content_id));
