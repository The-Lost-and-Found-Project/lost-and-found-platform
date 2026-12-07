begin;
set local lock_timeout = '5s';
-- live-personal-notes-schema-candidate.sql
-- Review candidate only, deliberately not a deployable migration.

create table public.study_session_personal_notes (
 session_id uuid not null references public.study_sessions(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 body text not null default '' check (char_length(body)<=20000),
 revision integer not null default 1 check (revision>0),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 primary key(session_id,user_id)
);
create index personal_notes_by_user on public.study_session_personal_notes(user_id,updated_at desc);
alter table public.study_session_personal_notes enable row level security;
revoke all on public.study_session_personal_notes from public,anon,authenticated,service_role;
grant select,insert,update,delete on public.study_session_personal_notes to service_role;
comment on table public.study_session_personal_notes is 'Private account-owned meeting notes; only authenticated server routes may access these, scoped to verified user ID. Never include in chat or recaps.';

-- live-communication-messages-schema-candidate.sql
-- Candidate only. Not in deployment migration directory.

create table public.study_session_room_chat (
 id uuid primary key default gen_random_uuid(),
 session_id uuid not null references public.study_sessions(id) on delete cascade,
 room_id uuid,
 author_id uuid not null references auth.users(id) on delete cascade,
 body text not null check(char_length(btrim(body)) between 1 and 2000),
 created_at timestamptz not null default clock_timestamp(),
 removed_at timestamptz,
 removed_by uuid references auth.users(id) on delete set null,
 check(removed_at is not null or removed_by is null),
 foreign key(session_id,room_id) references public.study_session_breakout_rooms(session_id,id) on delete cascade
);
create index room_chat_scope on public.study_session_room_chat(session_id,room_id,created_at desc,id);
create table public.study_session_direct_contact (
 id uuid primary key default gen_random_uuid(),
 session_id uuid not null references public.study_sessions(id) on delete cascade,
 host_id uuid not null references auth.users(id) on delete cascade,
 attendee_id uuid not null references auth.users(id) on delete cascade,
 author_id uuid not null references auth.users(id) on delete cascade,
 body text not null check(char_length(btrim(body)) between 1 and 2000),
 created_at timestamptz not null default clock_timestamp(),
 read_at timestamptz,
 check(host_id<>attendee_id),
 check(author_id in(host_id,attendee_id))
);
create index direct_contact_scope on public.study_session_direct_contact(session_id,host_id,attendee_id,created_at desc,id);
alter table public.study_session_room_chat enable row level security;
alter table public.study_session_direct_contact enable row level security;
revoke all on public.study_session_room_chat,public.study_session_direct_contact from public,anon,authenticated,service_role;
grant select,insert on public.study_session_room_chat to service_role;
grant update(removed_at,removed_by) on public.study_session_room_chat to service_role;
grant select,insert on public.study_session_direct_contact to service_role;
grant update(read_at) on public.study_session_direct_contact to service_role;

-- live-meeting-recap-schema-candidate.sql
-- Review candidate only. Do not deploy from docs/.

create table public.study_session_recaps (
 session_id uuid primary key references public.study_sessions(id) on delete cascade,
 author_id uuid not null references auth.users(id) on delete cascade,
 revision integer not null default 1 check(revision>0),
 status text not null default 'draft' check(status in ('draft','published')),
 content jsonb not null check(jsonb_typeof(content)='object' and octet_length(content::text)<=60000),
 updated_at timestamptz not null default now(),
 published_at timestamptz,
 check((status='published')=(published_at is not null))
);
alter table public.study_session_recaps enable row level security;
revoke all on public.study_session_recaps from public,anon,authenticated,service_role;
grant select,insert,update on public.study_session_recaps to service_role;
comment on table public.study_session_recaps is 'Host-authored, explicitly approved meeting follow-up. No automatic private message or note imports.';

-- live-room-chat-atomic-candidate.sql
-- Review candidate only; apply after message storage candidate in isolated database.
-- Single SQL statement: room/attendance authorization and message action share a snapshot.

create function public.live_room_chat_operation(p_session uuid,p_user uuid,p_room uuid,p_action text,p_body text default null,p_message uuid default null)
returns jsonb
language sql volatile security invoker set search_path = ''
as $function$
 with access_scope as materialized (
  select ss.id,coalesce(ss.facilitator_user_id,ss.created_by)=p_user as host,br.id as room_id
  from public.study_sessions ss
  join public.profiles pr on pr.id=p_user and pr.is_active
  join public.study_session_live_presence lp on lp.session_id=ss.id and lp.user_id=p_user
     and lp.left_at is null and lp.last_seen_at>=statement_timestamp()-interval '2 minutes'
  left join public.study_session_breakout_assignments ba on ba.session_id=ss.id and ba.user_id=p_user
  left join public.study_session_breakout_rooms br on br.session_id=ss.id and br.id=ba.room_id and br.is_active
  where ss.id=p_session and ss.status='live' and ss.live_ended_at is null
   and coalesce(ss.facilitator_user_id,ss.created_by) is not null
   and (coalesce(ss.facilitator_user_id,ss.created_by)=p_user or exists (
     select 1 from public.study_session_participants sp where sp.study_session_id=ss.id and sp.user_id=p_user))
 ),
 authorized as materialized (
  select * from access_scope where room_id is not distinct from p_room
 ),
 sent as (
  insert into public.study_session_room_chat(session_id,room_id,author_id,body)
  select id,room_id,p_user,btrim(p_body) from authorized
  where p_action='send' and char_length(btrim(p_body)) between 1 and 2000
  returning id
 ),
 removed as (
  update public.study_session_room_chat m set removed_at=statement_timestamp(),removed_by=p_user
  from authorized a
  where p_action='remove' and a.host and m.session_id=a.id and m.room_id is not distinct from a.room_id
   and m.id=p_message and m.removed_at is null
  returning m.id
 ),
 visible as (
  select m.id,m.body,m.created_at,m.author_id
  from authorized a join public.study_session_room_chat m on m.session_id=a.id and m.room_id is not distinct from a.room_id
  where p_action='read' and m.removed_at is null
  order by m.created_at desc,m.id desc limit 100
 )
 select case
  when not exists(select 1 from access_scope) then jsonb_build_object('status',403)
  when not exists(select 1 from authorized) then jsonb_build_object('status',409)
  when p_action='read' then jsonb_build_object('status',200,'host',(select host from authorized),'roomId',p_room,'messages',
   coalesce((select jsonb_agg(jsonb_build_object('id',v.id,'body',v.body,'createdAt',v.created_at,'mine',v.author_id=p_user,'name',coalesce(nullif(pr.full_name,''),'Member')) order by v.created_at,v.id)
    from visible v left join public.profiles pr on pr.id=v.author_id),'[]'::jsonb))
  when p_action='send' and exists(select 1 from sent) then jsonb_build_object('status',201,'ok',true)
  when p_action='remove' and not (select host from authorized) then jsonb_build_object('status',403)
  when p_action='remove' and exists(select 1 from removed) then jsonb_build_object('status',200,'ok',true)
  when p_action='remove' then jsonb_build_object('status',404)
  else jsonb_build_object('status',400)
 end;
$function$;
revoke all on function public.live_room_chat_operation(uuid,uuid,uuid,text,text,uuid) from public,anon,authenticated,service_role;
grant execute on function public.live_room_chat_operation(uuid,uuid,uuid,text,text,uuid) to service_role;

-- live-recap-availability-candidate.sql
-- Candidate only; requires recap storage candidate first. No outbound notifications.

create function public.live_available_recaps(p_user uuid)
returns table(session_id uuid,published_at timestamptz,revision integer)
language sql stable security invoker set search_path=''
as $function$
 select r.session_id,r.published_at,r.revision
 from public.study_session_recaps r
 join public.study_sessions ss on ss.id=r.session_id
 join public.profiles pr on pr.id=p_user and pr.is_active
 where r.status='published' and r.published_at is not null
 and ss.status='completed' and ss.live_ended_at is not null
 and (coalesce(ss.facilitator_user_id,ss.created_by)=p_user or exists(
  select 1 from public.study_session_live_presence lp where lp.session_id=ss.id and lp.user_id=p_user))
 order by r.published_at desc,r.session_id
 limit 100;
$function$;
revoke all on function public.live_available_recaps(uuid) from public,anon,authenticated,service_role;
grant execute on function public.live_available_recaps(uuid) to service_role;
commit;
