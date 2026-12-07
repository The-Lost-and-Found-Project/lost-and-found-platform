\set ON_ERROR_STOP on
create role anon;
create role authenticated;
create role service_role bypassrls;
create schema auth;
create table auth.users(id uuid primary key);
create table public.study_sessions(id uuid primary key);
\i docs/live-personal-notes-schema-candidate.sql
insert into auth.users values ('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002');
insert into public.study_sessions values ('00000000-0000-0000-0000-000000000003');
set role service_role;
insert into public.study_session_personal_notes(session_id,user_id,body) values ('00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000001','first'),('00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000002','second');
do $$ declare n integer; begin
 update public.study_session_personal_notes set body='updated',revision=2 where user_id='00000000-0000-0000-0000-000000000001' and revision=1;
 get diagnostics n=row_count; if n<>1 then raise exception 'initial revision update failed'; end if;
 update public.study_session_personal_notes set body='stale',revision=2 where user_id='00000000-0000-0000-0000-000000000001' and revision=1;
 get diagnostics n=row_count; if n<>0 then raise exception 'stale revision accepted'; end if;
 if (select body from public.study_session_personal_notes where user_id='00000000-0000-0000-0000-000000000002')<>'second' then raise exception 'cross-user mutation'; end if;
end $$;
reset role;
set role authenticated;
do $$ begin
 begin perform 1 from public.study_session_personal_notes; raise exception 'member direct read allowed'; exception when insufficient_privilege then null; end;
 begin update public.study_session_personal_notes set body='bad'; raise exception 'member direct write allowed'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set role anon;
do $$ begin
 begin perform 1 from public.study_session_personal_notes; raise exception 'anon direct read allowed'; exception when insufficient_privilege then null; end;
end $$;
reset role;
delete from auth.users where id='00000000-0000-0000-0000-000000000001';
do $$ begin
 if (select count(*) from public.study_session_personal_notes)<>1 then raise exception 'account deletion cascade failed'; end if;
end $$;
select 'personal meeting notes storage checks passed' as result;
