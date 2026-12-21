-- Candidate, not deployed. Run only with the existing retention schedule and gates.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '20s';

do $preflight$
begin
  if to_regnamespace('lfp_retention') is not null then
    raise exception 'Unexpected existing retention helper schema';
  end if;
  if to_regprocedure('public.purge_live_communication_after_retention()') is null
     or (select prosecdef from pg_proc where oid='public.purge_live_communication_after_retention()'::regprocedure)
     or not has_function_privilege('service_role','public.purge_live_communication_after_retention()','execute')
     or not has_table_privilege('service_role','public.study_session_room_chat','delete')
     or not has_table_privilege('service_role','public.study_session_direct_contact','delete')
     or has_table_privilege('service_role','public.study_session_recaps','delete') then
    raise exception 'Unexpected retention baseline; inspect before deployment';
  end if;
end;
$preflight$;


-- Keep the existing cron invoker role; do not give it general recap DELETE.
create schema lfp_retention;
revoke all on schema lfp_retention from public,anon,authenticated,service_role;
grant usage on schema lfp_retention to service_role;

create function lfp_retention.purge_expired_live_recap_batch()
returns table (draft_count integer, notice_count integer)
language sql volatile security definer set search_path=''
as $helper$
 with expired as materialized (
  select r.session_id
  from public.study_session_recaps r
  join public.study_sessions ss on ss.id=r.session_id
  where r.status='draft' and r.updated_at<statement_timestamp()-interval '90 days'
    and ss.live_ended_at<statement_timestamp()-interval '90 days'
  order by r.updated_at,r.session_id limit 5000
  for update of r skip locked
  for share of ss skip locked
 ), deleted as (
  delete from public.study_session_recaps r
  using expired e
  where r.session_id=e.session_id and r.status='draft'
    and r.updated_at<statement_timestamp()-interval '90 days'
  returning r.session_id
 ), removed_notices as (
  delete from public.notifications n
  using deleted d
  where n.type='live_meeting_recap'
    and n.link='/account/meeting-history?session='||d.session_id::text
  returning 1
 )
 select (select count(*)::int from deleted), (select count(*)::int from removed_notices);
$helper$;
revoke all on function lfp_retention.purge_expired_live_recap_batch() from public,anon,authenticated,service_role;
grant execute on function lfp_retention.purge_expired_live_recap_batch() to service_role;



create or replace function public.purge_live_communication_after_retention()
returns jsonb
language plpgsql volatile security invoker set search_path=''
as $function$
declare
 cutoff timestamptz := statement_timestamp()-interval '90 days';
 batch_count integer;
 notice_count integer;
 room_chat_count integer := 0;
 direct_contact_count integer := 0;
 recap_draft_count integer := 0;
 recap_notification_count integer := 0;
begin
 loop
  delete from public.study_session_room_chat m using (
   select c.id from public.study_session_room_chat c
   join public.study_sessions ss on ss.id=c.session_id
   where ss.live_ended_at is not null and ss.live_ended_at<cutoff
   order by c.created_at,c.id limit 5000
  ) expired where m.id=expired.id;
  get diagnostics batch_count=row_count;
  room_chat_count:=room_chat_count+batch_count;
  exit when batch_count<5000 or room_chat_count>=50000;
 end loop;

 loop
  delete from public.study_session_direct_contact m using (
   select c.id from public.study_session_direct_contact c
   join public.study_sessions ss on ss.id=c.session_id
   where ss.live_ended_at is not null and ss.live_ended_at<cutoff
   order by c.created_at,c.id limit 5000
  ) expired where m.id=expired.id;
  get diagnostics batch_count=row_count;
  direct_contact_count:=direct_contact_count+batch_count;
  exit when batch_count<5000 or direct_contact_count>=50000;
 end loop;

 loop
  select b.draft_count,b.notice_count into batch_count,notice_count
  from lfp_retention.purge_expired_live_recap_batch() b;
  recap_draft_count:=recap_draft_count+batch_count;
  recap_notification_count:=recap_notification_count+notice_count;
  exit when batch_count<5000 or recap_draft_count>=50000;
 end loop;

 return jsonb_build_object(
  'cutoff',cutoff,
  'roomChatDeleted',room_chat_count,
  'directContactDeleted',direct_contact_count,
  'draftRecapsDeleted',recap_draft_count,
  'staleRecapNotificationsDeleted',recap_notification_count
 );
end;
$function$;

revoke all on function public.purge_live_communication_after_retention() from public,anon,authenticated,service_role;
grant execute on function public.purge_live_communication_after_retention() to service_role;
comment on function public.purge_live_communication_after_retention() is 'Deletes L&F Live room chat, private contact messages and inactive recap drafts 90 days after the meeting ends; preserves published recaps and personal notes.';

grant delete on table public.study_session_room_chat,public.study_session_direct_contact to service_role;


do $verify$
declare
  helper regprocedure := 'lfp_retention.purge_expired_live_recap_batch()'::regprocedure;
  route regprocedure := 'public.purge_live_communication_after_retention()'::regprocedure;
begin
  if not has_function_privilege('service_role',helper,'execute')
     or not has_schema_privilege('service_role','lfp_retention','usage')
     or has_schema_privilege('anon','lfp_retention','usage')
     or has_schema_privilege('authenticated','lfp_retention','usage')
     or has_function_privilege('anon',helper,'execute')
     or has_function_privilege('authenticated',helper,'execute')
     or not has_function_privilege('service_role',route,'execute')
     or has_function_privilege('anon',route,'execute')
     or has_function_privilege('authenticated',route,'execute')
     or not (select prosecdef from pg_proc where oid=helper)
     or (select prosecdef from pg_proc where oid=route)
     or has_table_privilege('service_role','public.study_session_recaps','delete') then
    raise exception 'Retention callable scope is broader or different than expected';
  end if;
end;
$verify$;

commit;
