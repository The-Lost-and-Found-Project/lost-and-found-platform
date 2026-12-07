\set ON_ERROR_STOP on
create role anon;
create role authenticated;
create role service_role bypassrls;
create schema auth;
create table auth.users(id uuid primary key);
create table public.study_sessions(id uuid primary key);
create table public.study_session_breakout_rooms(session_id uuid,id uuid,primary key(session_id,id));
\i docs/live-communication-messages-schema-candidate.sql
insert into auth.users values ('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002'),('00000000-0000-0000-0000-000000000003');
insert into public.study_sessions values ('00000000-0000-0000-0000-000000000004'),('00000000-0000-0000-0000-000000000005');
insert into public.study_session_breakout_rooms values ('00000000-0000-0000-0000-000000000004','00000000-0000-0000-0000-000000000006');
set role service_role;
do $$ declare h uuid:='00000000-0000-0000-0000-000000000001'; a uuid:='00000000-0000-0000-0000-000000000002'; b uuid:='00000000-0000-0000-0000-000000000003'; s uuid:='00000000-0000-0000-0000-000000000004'; other uuid:='00000000-0000-0000-0000-000000000005'; room uuid:='00000000-0000-0000-0000-000000000006'; begin
 insert into public.study_session_room_chat(session_id,room_id,author_id,body) values(s,null,a,'Main'),(s,room,b,'Breakout');
 begin insert into public.study_session_room_chat(session_id,room_id,author_id,body) values(other,room,a,'Wrong session');raise exception 'cross-session room allowed';exception when foreign_key_violation then null;end;
 update public.study_session_room_chat set removed_at=now(),removed_by=h where session_id=s and room_id is null;
 if (select count(*) from public.study_session_room_chat where removed_at is not null)<>1 then raise exception 'moderation scope wrong';end if;
 begin update public.study_session_room_chat set body='changed';raise exception 'room message mutation allowed';exception when insufficient_privilege then null;end;
 insert into public.study_session_direct_contact(session_id,host_id,attendee_id,author_id,body) values(s,h,a,a,'Private'),(s,h,a,h,'Reply'),(s,h,b,b,'Another thread');
 begin insert into public.study_session_direct_contact(session_id,host_id,attendee_id,author_id,body) values(s,h,a,b,'Invalid author');raise exception 'third party author accepted';exception when check_violation then null;end;
 update public.study_session_direct_contact set read_at=now() where session_id=s and host_id=h and attendee_id=a and author_id<>h;
 if (select count(*) from public.study_session_direct_contact where read_at is not null)<>1 then raise exception 'read scope incorrect';end if;
 begin update public.study_session_direct_contact set body='changed';raise exception 'message mutation allowed';exception when insufficient_privilege then null;end;
end $$;
reset role;
set role authenticated;
do $$ begin
 begin perform 1 from public.study_session_direct_contact;raise exception 'direct private read allowed';exception when insufficient_privilege then null;end;
 begin perform 1 from public.study_session_room_chat;raise exception 'direct room read allowed';exception when insufficient_privilege then null;end;
end $$;
reset role;
set role anon;
do $$ begin
 begin perform 1 from public.study_session_direct_contact;raise exception 'anon private read allowed';exception when insufficient_privilege then null;end;
end $$;
reset role;
select 'communication message storage checks passed' as result;
