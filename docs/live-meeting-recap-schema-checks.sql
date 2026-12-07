\set ON_ERROR_STOP on
create role anon;
create role authenticated;
create role service_role bypassrls;
create schema auth;
create table auth.users(id uuid primary key);
create table public.study_sessions(id uuid primary key);
\i docs/live-meeting-recap-schema-candidate.sql
insert into auth.users values ('00000000-0000-0000-0000-000000000001');
insert into public.study_sessions values ('00000000-0000-0000-0000-000000000002');
set role service_role;
insert into public.study_session_recaps(session_id,author_id,content) values('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000001','{"scripture":"James 1"}');
do $$ declare n integer; begin
 begin update public.study_session_recaps set status='published';raise exception 'publication timestamp missing';exception when check_violation then null;end;
 update public.study_session_recaps set status='published',published_at=now(),revision=2 where revision=1 and status='draft';
 get diagnostics n=row_count;if n<>1 then raise exception 'publish failed';end if;
 update public.study_session_recaps set content='{}',revision=2 where revision=1 and status='draft';
 get diagnostics n=row_count;if n<>0 then raise exception 'stale revision accepted';end if;
 update public.study_session_recaps set status='draft',published_at=null,revision=3 where revision=2 and status='published';
 get diagnostics n=row_count;if n<>1 then raise exception 'withdraw failed';end if;
end $$;
reset role;
set role authenticated;
do $$ begin
 begin perform 1 from public.study_session_recaps;raise exception 'direct recap read allowed';exception when insufficient_privilege then null;end;
 begin update public.study_session_recaps set status='published';raise exception 'direct recap write allowed';exception when insufficient_privilege then null;end;
end $$;
reset role;
set role anon;
do $$ begin
 begin perform 1 from public.study_session_recaps;raise exception 'anon recap read allowed';exception when insufficient_privilege then null;end;
end $$;
reset role;
select 'recap storage checks passed' as result;
