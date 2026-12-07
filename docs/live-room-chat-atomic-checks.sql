\set ON_ERROR_STOP on
create role anon;
create role authenticated;
create role service_role bypassrls;
create schema auth;
create table auth.users(id uuid primary key);
create table public.profiles(id uuid primary key,is_active boolean,full_name text);
create table public.study_sessions(id uuid primary key,facilitator_user_id uuid,created_by uuid,status text,live_ended_at timestamptz);
create table public.study_session_live_presence(session_id uuid,user_id uuid,last_seen_at timestamptz,left_at timestamptz,primary key(session_id,user_id));
create table public.study_session_participants(study_session_id uuid,user_id uuid,primary key(study_session_id,user_id));
\i supabase/migrations/20261201190000_lf_live_breakout_rooms.sql
grant select on public.profiles,public.study_sessions,public.study_session_live_presence,public.study_session_participants to service_role;
\i docs/live-communication-messages-schema-candidate.sql
\i docs/live-room-chat-atomic-candidate.sql
insert into auth.users select ('00000000-0000-0000-0000-00000000000'||i)::uuid from generate_series(1,4) i;
insert into public.profiles select id,true,'Fixture' from auth.users;
insert into public.study_sessions values('00000000-0000-0000-0000-000000000010','00000000-0000-0000-0000-000000000001',null,'live',null);
insert into public.study_session_live_presence select '00000000-0000-0000-0000-000000000010',id,now(),null from auth.users;
insert into public.study_session_participants select '00000000-0000-0000-0000-000000000010',id from auth.users where id in ('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000003');
insert into public.study_session_breakout_rooms(id,session_id,display_name,daily_room_name) values('00000000-0000-0000-0000-000000000011','00000000-0000-0000-0000-000000000010','A','fixture-a'),('00000000-0000-0000-0000-000000000012','00000000-0000-0000-0000-000000000010','B','fixture-b');
insert into public.study_session_breakout_assignments(session_id,user_id,room_id) values('00000000-0000-0000-0000-000000000010','00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000011'),('00000000-0000-0000-0000-000000000010','00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000012');
set role service_role;
do $$
declare s uuid:='00000000-0000-0000-0000-000000000010'; h uuid:='00000000-0000-0000-0000-000000000001'; a uuid:='00000000-0000-0000-0000-000000000002'; b uuid:='00000000-0000-0000-0000-000000000003'; outsider uuid:='00000000-0000-0000-0000-000000000004'; ra uuid:='00000000-0000-0000-0000-000000000011'; rb uuid:='00000000-0000-0000-0000-000000000012'; m uuid; result jsonb;
begin
 if (public.live_room_chat_operation(s,a,ra,'send','A only')->>'status')::int<>201 then raise exception 'send denied';end if;
 if (public.live_room_chat_operation(s,a,rb,'send','wrong room')->>'status')::int<>409 then raise exception 'cross room send';end if;
 if (public.live_room_chat_operation(s,b,ra,'read')->>'status')::int<>409 then raise exception 'cross room read';end if;
 if (public.live_room_chat_operation(s,outsider,null,'read')->>'status')::int<>403 then raise exception 'unassigned observer read';end if;
 result:=public.live_room_chat_operation(s,b,rb,'read');
 if jsonb_array_length(result->'messages')<>0 then raise exception 'cross room payload';end if;
 result:=public.live_room_chat_operation(s,a,ra,'read');
 m:=(result->'messages'->0->>'id')::uuid;
 if m is null then raise exception 'message missing';end if;
 if (public.live_room_chat_operation(s,a,ra,'remove',null,m)->>'status')::int<>403 then raise exception 'member removal';end if;
 if (public.live_room_chat_operation(s,h,ra,'remove',null,m)->>'status')::int<>409 then raise exception 'host wrong room removal';end if;
 insert into public.study_session_breakout_assignments(session_id,user_id,room_id) values(s,h,ra);
 if (public.live_room_chat_operation(s,h,ra,'remove',null,m)->>'status')::int<>200 then raise exception 'host removal failed';end if;
 if jsonb_array_length(public.live_room_chat_operation(s,a,ra,'read')->'messages')<>0 then raise exception 'removed message visible';end if;
 update public.study_session_breakout_assignments set room_id=rb where session_id=s and user_id=a;
 if (public.live_room_chat_operation(s,a,ra,'send','stale')->>'status')::int<>409 then raise exception 'stale room accepted';end if;
 if (public.live_room_chat_operation(s,a,rb,'send','new room')->>'status')::int<>201 then raise exception 'new room denied';end if;
end $$;
reset role;
update public.study_sessions set status='completed',live_ended_at=now();
set role service_role;
do $$ begin
 if (public.live_room_chat_operation('00000000-0000-0000-0000-000000000010','00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000012','read')->>'status')::int<>403 then raise exception 'ended meeting read';end if;
end $$;
reset role;
set role authenticated;
do $$ begin
 begin perform public.live_room_chat_operation(null,null,null,'read');raise exception 'authenticated RPC allowed';exception when insufficient_privilege then null;end;
end $$;
reset role;
select 'atomic room chat checks passed' as result;
