alter table public.ministry_content
  add column if not exists audience_scope text not null default 'all_members',
  add column if not exists audience_group_id uuid references public.study_groups(id) on delete restrict;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'ministry_content_audience_scope_check'
      and conrelid = 'public.ministry_content'::regclass
  ) then
    alter table public.ministry_content
      add constraint ministry_content_audience_scope_check
      check (audience_scope in ('all_members','ministry_members','ministry_leaders','study_group','assigned_members'));
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'ministry_content_audience_group_check'
      and conrelid = 'public.ministry_content'::regclass
  ) then
    alter table public.ministry_content
      add constraint ministry_content_audience_group_check
      check ((audience_scope = 'study_group' and audience_group_id is not null) or (audience_scope <> 'study_group' and audience_group_id is null));
  end if;
end;
$$;

create table if not exists public.ministry_content_assignments (
  content_id uuid not null references public.ministry_content(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  assignment_label text not null default 'Assigned' check (char_length(assignment_label) between 1 and 80),
  assigned_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (content_id,user_id)
);
create index if not exists ministry_content_assignments_user_idx
  on public.ministry_content_assignments(user_id,created_at desc);
alter table public.ministry_content_assignments enable row level security;
grant select on public.ministry_content_assignments to authenticated;
grant select,insert,update,delete on public.ministry_content to authenticated;
grant select on public.ministry_memberships to authenticated;

create or replace function public.can_manage_ministry_content(p_user_id uuid,p_content_id uuid)
returns boolean language sql stable security definer set search_path='' as $$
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

create or replace function public.can_read_ministry_content(p_user_id uuid,p_content_id uuid)
returns boolean language sql stable security definer set search_path='' as $$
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

drop policy if exists "members read published ministry content" on public.ministry_content;
drop policy if exists "admins insert ministry content" on public.ministry_content;
drop policy if exists "admins update ministry content" on public.ministry_content;
drop policy if exists "admins delete ministry content" on public.ministry_content;
drop policy if exists "leaders manage ministry content" on public.ministry_content;
create policy "members read authorized ministry content"
  on public.ministry_content for select to authenticated
  using (public.can_read_ministry_content(auth.uid(),id));

create policy "active ministry managers manage ministry content"
  on public.ministry_content for all to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id=auth.uid() and p.is_active=true
        and (p.role='admin' or exists (
          select 1 from public.ministry_memberships m
          where m.user_id=auth.uid() and m.ministry_slug=ministry_content.ministry_slug and m.membership_role='leader'
        ))
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id=auth.uid() and p.is_active=true
        and (p.role='admin' or exists (
          select 1 from public.ministry_memberships m
          where m.user_id=auth.uid() and m.ministry_slug=ministry_content.ministry_slug and m.membership_role='leader'
        ))
    )
  );

create policy "members read own ministry content assignments"
  on public.ministry_content_assignments for select to authenticated
  using (user_id=auth.uid() or public.can_manage_ministry_content(auth.uid(),content_id));

create or replace function public.list_ministry_content_assignment_candidates(p_ministry_slug text)
returns table(user_id uuid,display_name text,membership_role text)
language plpgsql stable security definer set search_path='' as $$
begin
  if not exists (
    select 1 from public.profiles p
    where p.id=auth.uid() and p.is_active=true
      and (p.role='admin' or exists (
        select 1 from public.ministry_memberships m
        where m.user_id=auth.uid() and m.ministry_slug=p_ministry_slug and m.membership_role='leader'
      ))
  ) then
    raise exception 'Ministry management access required';
  end if;

  return query
    select m.user_id,coalesce(nullif(trim(p.full_name),''),'L&F member'),m.membership_role
    from public.ministry_memberships m
    join public.profiles p on p.id=m.user_id and p.is_active=true
    where m.ministry_slug=p_ministry_slug
    order by (m.membership_role='leader') desc,coalesce(nullif(trim(p.full_name),''),'L&F member');
end;
$$;

create or replace function public.list_ministry_content_groups(p_ministry_slug text)
returns table(group_id uuid,group_name text)
language plpgsql stable security definer set search_path='' as $$
begin
  if not exists (
    select 1 from public.profiles p
    where p.id=auth.uid() and p.is_active=true
      and (p.role='admin' or exists (
        select 1 from public.ministry_memberships m
        where m.user_id=auth.uid() and m.ministry_slug=p_ministry_slug and m.membership_role='leader'
      ))
  ) then
    raise exception 'Ministry management access required';
  end if;

  return query
    select g.id,g.name from public.study_groups g
    where g.ministry_slug=p_ministry_slug and g.status='active'
    order by g.name;
end;
$$;

create or replace function public.set_ministry_content_audience(
  p_content_id uuid,
  p_audience_scope text,
  p_group_id uuid default null,
  p_user_ids uuid[] default '{}',
  p_assignment_label text default 'Assigned'
) returns void language plpgsql security definer set search_path='' as $$
declare
  v_ministry_slug text;
  v_user_id uuid;
  v_label text := nullif(trim(p_assignment_label),'');
begin
  select c.ministry_slug into v_ministry_slug
  from public.ministry_content c where c.id=p_content_id;
  if v_ministry_slug is null then raise exception 'Ministry content not found'; end if;
  if not public.can_manage_ministry_content(auth.uid(),p_content_id) then
    raise exception 'Ministry management access required';
  end if;
  if p_audience_scope not in ('all_members','ministry_members','ministry_leaders','study_group','assigned_members') then
    raise exception 'Choose a valid audience';
  end if;
  if p_audience_scope='study_group' then
    if p_group_id is null or not exists (
      select 1 from public.study_groups g where g.id=p_group_id and g.ministry_slug=v_ministry_slug and g.status='active'
    ) then raise exception 'Choose an active group in this ministry'; end if;
  elsif p_group_id is not null then
    raise exception 'A study group can only be set for a group audience';
  end if;
  if p_audience_scope='assigned_members' and coalesce(cardinality(p_user_ids),0)=0 then
    raise exception 'Assign this item to at least one ministry member';
  end if;
  if char_length(coalesce(v_label,'')) not between 1 and 80 then
    raise exception 'Assignment label must be between 1 and 80 characters';
  end if;

  foreach v_user_id in array coalesce(p_user_ids,'{}'::uuid[]) loop
    if not exists (
      select 1 from public.ministry_memberships m
      join public.profiles p on p.id=m.user_id and p.is_active=true
      where m.ministry_slug=v_ministry_slug and m.user_id=v_user_id
    ) then raise exception 'Assignments must be made to active members of this ministry'; end if;
  end loop;

  update public.ministry_content
  set audience_scope=p_audience_scope,audience_group_id=p_group_id,updated_at=now()
  where id=p_content_id;

  delete from public.ministry_content_assignments where content_id=p_content_id;
  insert into public.ministry_content_assignments(content_id,user_id,assignment_label,assigned_by)
  select p_content_id,assigned.user_id,v_label,auth.uid()
  from (select distinct unnest(coalesce(p_user_ids,'{}'::uuid[])) as user_id) assigned;
end;
$$;

revoke all on function public.can_manage_ministry_content(uuid,uuid) from public,anon;
revoke all on function public.can_read_ministry_content(uuid,uuid) from public,anon;
revoke all on function public.list_ministry_content_assignment_candidates(text) from public,anon;
revoke all on function public.list_ministry_content_groups(text) from public,anon;
revoke all on function public.set_ministry_content_audience(uuid,text,uuid,uuid[],text) from public,anon;
grant execute on function public.can_manage_ministry_content(uuid,uuid) to authenticated;
grant execute on function public.can_read_ministry_content(uuid,uuid) to authenticated;
grant execute on function public.list_ministry_content_assignment_candidates(text) to authenticated;
grant execute on function public.list_ministry_content_groups(text) to authenticated;
grant execute on function public.set_ministry_content_audience(uuid,text,uuid,uuid[],text) to authenticated;
