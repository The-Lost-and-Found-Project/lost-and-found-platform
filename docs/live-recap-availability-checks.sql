\set ON_ERROR_STOP on
create role anon;
create role authenticated;
create role service_role bypassrls;
create schema auth;
create table auth.users(id uuid primary key);
create table public.profiles(id uuid primary key,is_active boolean);
create table public.study_sessions(id uuid primary key,facilitator_user_id uuid,created_by uuid,status text,live_ended_at timestamptz);
create table public.study_session_live_presence(session_id uuid,user_id uuid,primary key(session_id,user_id));
grant select on public.profiles,public.study_sessions,public.study_session_live_presence to service_role;
\i docs/live-meeting-recap-schema-candidate.sql
\i docs/live-recap-availability-candidate.sql
insert into auth.users select ('00000000-0000-0000-0000-00000000000'||i)::uuid from generate_series(1,4) i;
insert into public.profiles select id,id<>'00000000-0000-0000-0000-000000000004'::uuid from auth.users;
insert into public.study_sessions select ('00000000-0000-0000-0000-00000000001'||i)::uuid,'00000000-0000-0000-0000-000000000001',null,case when i=3 then 'live' else 'completed' end,case when i=3 then null else now() end from generate_series(1,4) i;
insert into public.study_session_live_presence select id,'00000000-0000-0000-0000-000000000002' from public.study_sessions where id<>'00000000-0000-0000-0000-000000000014';
insert into public.study_session_live_presence select id,'00000000-0000-0000-0000-000000000004' from public.study_sessions;
insert into public.study_session_recaps(session_id,author_id,status,content,published_at) select id,facilitator_user_id,case when id='00000000-0000-0000-0000-000000000012' then 'draft' else 'published' end,'{"scripture":"fixture"}',case when id='00000000-0000-0000-0000-000000000012' then null else now() end from public.study_sessions;
set role service_role;
do $$ begin
 if (select count(*) from public.live_available_recaps('00000000-0000-0000-0000-000000000001'))<>2 then raise exception 'host scope';end if;
 if (select count(*) from public.live_available_recaps('00000000-0000-0000-0000-000000000002'))<>1 then raise exception 'attendee scope';end if;
 if (select count(*) from public.live_available_recaps('00000000-0000-0000-0000-000000000003'))<>0 then raise exception 'outsider scope';end if;
 if (select count(*) from public.live_available_recaps('00000000-0000-0000-0000-000000000004'))<>0 then raise exception 'inactive scope';end if;
 update public.study_session_recaps set status='draft',published_at=null where session_id='00000000-0000-0000-0000-000000000011';
 if (select count(*) from public.live_available_recaps('00000000-0000-0000-0000-000000000002'))<>0 then raise exception 'withdrawn recap visible';end if;
end $$;
reset role;
set role authenticated;
do $$ begin
 begin perform public.live_available_recaps(null);raise exception 'client RPC access allowed';exception when insufficient_privilege then null;end;
end $$;
reset role;
select 'recap availability checks passed' as result;
