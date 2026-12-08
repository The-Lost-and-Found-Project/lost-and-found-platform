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
\i supabase/migrations/20261207202223_live_communication_unified_storage.sql
grant select on public.profiles,public.study_sessions,public.study_session_live_presence,public.study_session_participants to service_role;
\i docs/live-direct-contact-atomic-candidate.sql
do $$
declare r text;
begin
 foreach r in array array['anon','authenticated'] loop
  if has_function_privilege(r,'public.live_direct_contact_operation(uuid,uuid,uuid,uuid,text,text,uuid[])','execute') then raise exception 'client can call private RPC: %',r;end if;
 end loop;
 if not has_function_privilege('service_role','public.live_direct_contact_operation(uuid,uuid,uuid,uuid,text,text,uuid[])','execute') then raise exception 'service access missing';end if;
end $$;
insert into auth.users select ('00000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid from generate_series(1,4) i;
insert into public.profiles select id,true,'Synthetic member' from auth.users;
insert into public.study_sessions values('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001','live',null);
insert into public.study_session_participants select '10000000-0000-4000-8000-000000000001',id from auth.users where id<>'00000000-0000-4000-8000-000000000004';
insert into public.study_session_live_presence select '10000000-0000-4000-8000-000000000001',id,now(),null from auth.users;
set role service_role;
do $$
declare s uuid:='10000000-0000-4000-8000-000000000001';h uuid:='00000000-0000-4000-8000-000000000001';a uuid:='00000000-0000-4000-8000-000000000002';b uuid:='00000000-0000-4000-8000-000000000003';o uuid:='00000000-0000-4000-8000-000000000004';x jsonb;mid uuid;
begin
 if (public.live_direct_contact_operation(s,o,h,null,'unread')->>'status')::int<>403 then raise exception 'outsider';end if;
 if (public.live_direct_contact_operation(s,h,h,a,'thread')->>'status')::int<>403 then raise exception 'unsolicited thread';end if;
 if (public.live_direct_contact_operation(s,a,h,null,'send','private A')->>'status')::int<>201 then raise exception 'send';end if;
 if (public.live_direct_contact_operation(s,b,h,a,'thread')->>'status')::int<>403 then raise exception 'cross attendee';end if;
 x:=public.live_direct_contact_operation(s,h,h,a,'thread');
 if x->'messages'->0->>'body'<>'private A' then raise exception 'host message';end if;
 if (public.live_direct_contact_operation(s,h,h,null,'unread')->>'unread')::int<>1 then raise exception 'unread';end if;
 x:=public.live_direct_contact_operation(s,h,h,null,'inbox');
 if jsonb_array_length(x->'threads')<>1 then raise exception 'inbox';end if;
 mid:=(public.live_direct_contact_operation(s,h,h,a,'thread')->'messages'->0->>'id')::uuid;
 perform public.live_direct_contact_operation(s,a,h,null,'read_receipt',null,array[mid]);
 if (public.live_direct_contact_operation(s,h,h,null,'unread')->>'unread')::int<>1 then raise exception 'sender read receipt';end if;
 perform public.live_direct_contact_operation(s,h,h,a,'read_receipt',null,array[mid]);
 if (public.live_direct_contact_operation(s,h,h,null,'unread')->>'unread')::int<>0 then raise exception 'recipient receipt';end if;
 if (public.live_direct_contact_operation(s,h,h,a,'send','reply')->>'status')::int<>201 then raise exception 'host reply';end if;
 x:=public.live_direct_contact_operation(s,a,h,null,'thread');
 if jsonb_array_length(x->'messages')<>2 then raise exception 'reply history';end if;
end $$;
reset role;
delete from public.study_session_participants where user_id='00000000-0000-4000-8000-000000000002';
set role service_role;
do $$
declare s uuid:='10000000-0000-4000-8000-000000000001';h uuid:='00000000-0000-4000-8000-000000000001';a uuid:='00000000-0000-4000-8000-000000000002';
begin
 if (public.live_direct_contact_operation(s,a,h,null,'thread')->>'status')::int<>403 then raise exception 'removed attendee access';end if;
 if (public.live_direct_contact_operation(s,h,h,a,'thread')->>'status')::int<>403 then raise exception 'removed thread access';end if;
 if jsonb_array_length(public.live_direct_contact_operation(s,h,h,null,'inbox')->'threads')<>0 then raise exception 'removed thread inbox';end if;
end $$;
reset role;
update public.study_sessions set facilitator_user_id='00000000-0000-4000-8000-000000000003';
set role service_role;
do $$
declare s uuid:='10000000-0000-4000-8000-000000000001';h uuid:='00000000-0000-4000-8000-000000000001';b uuid:='00000000-0000-4000-8000-000000000003';
begin
 if (public.live_direct_contact_operation(s,h,h,null,'unread')->>'status')::int<>403 then raise exception 'stale host snapshot';end if;
 if jsonb_array_length(public.live_direct_contact_operation(s,b,b,null,'inbox')->'threads')<>0 then raise exception 'replacement host inbox';end if;
end $$;
reset role;
select 'DIRECT CONTACT ATOMIC CANDIDATE PASS' as result;

