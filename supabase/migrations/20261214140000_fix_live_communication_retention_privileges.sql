-- Give the server-only service role the narrow table privileges required by the invoker cleanup function.
-- Published recaps and account-owned notes are not purged by this job.
begin;
set local lock_timeout = '5s';

create or replace function public.purge_live_communication_after_retention()
returns jsonb
language plpgsql volatile security invoker set search_path=''
as $function$
declare
 cutoff timestamptz := statement_timestamp()-interval '90 days';
 batch_count integer;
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
  delete from public.study_session_recaps r using (
   select r0.session_id from public.study_session_recaps r0
   join public.study_sessions ss on ss.id=r0.session_id
   where r0.status='draft' and r0.updated_at<cutoff
    and ss.live_ended_at is not null and ss.live_ended_at<cutoff
   order by r0.updated_at,r0.session_id limit 5000
  ) expired where r.session_id=expired.session_id;
  get diagnostics batch_count=row_count;
  recap_draft_count:=recap_draft_count+batch_count;
  exit when batch_count<5000 or recap_draft_count>=50000;
 end loop;

 delete from public.notifications n
 where n.type='live_meeting_recap'
  and (n.link like '/account/meeting-history?session=%')
  and not exists(
   select 1 from public.study_sessions ss
   join public.study_session_recaps r on r.session_id=ss.id and r.status='published'
   where n.link='/account/meeting-history?session='||ss.id::text
  );
 get diagnostics recap_notification_count=row_count;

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

commit;
