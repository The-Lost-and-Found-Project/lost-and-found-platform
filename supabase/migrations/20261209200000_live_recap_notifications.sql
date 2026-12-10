-- Send one in-app attendee alert for each published meeting recap.
-- The recipient list comes only from verified live-presence records.
begin;
set local lock_timeout = '5s';

create unique index if not exists notifications_live_meeting_recap_unique
 on public.notifications(user_id,link)
 where type='live_meeting_recap' and link is not null;

create or replace function public.notify_live_meeting_recap(p_session uuid,p_host uuid,p_revision integer)
returns integer
language plpgsql volatile security invoker set search_path=''
as $function$
declare
 inserted_count integer;
begin
 if not exists(
  select 1 from public.study_sessions ss
  join public.study_session_recaps r on r.session_id=ss.id
  where ss.id=p_session and coalesce(ss.facilitator_user_id,ss.created_by)=p_host
   and ss.status='completed' and ss.live_ended_at is not null
   and r.status='published' and r.revision=p_revision
 ) then
  raise exception 'Published recap revision is unavailable';
 end if;

 insert into public.notifications(user_id,type,title,body,link,push_status)
 select distinct lp.user_id,'live_meeting_recap','Meeting recap is ready',
  'The facilitator shared a recap from '||coalesce(nullif(ss.meeting_title,''),nullif(bs.title,''),'your meeting')||'.',
  '/account/meeting-history?session='||p_session::text,'not_applicable'
 from public.study_session_live_presence lp
 join public.profiles p on p.id=lp.user_id and p.is_active
 join public.study_sessions ss on ss.id=lp.session_id
 left join public.bible_studies bs on bs.id=ss.bible_study_id
 where lp.session_id=p_session and lp.user_id<>p_host
 on conflict (user_id,link) where type='live_meeting_recap' do nothing;
 get diagnostics inserted_count=row_count;
 return inserted_count;
end;
$function$;

revoke all on function public.notify_live_meeting_recap(uuid,uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.notify_live_meeting_recap(uuid,uuid,integer) to service_role;
comment on function public.notify_live_meeting_recap(uuid,uuid,integer) is 'Idempotently notifies active attendees with recorded live presence when the host publishes a recap.';

commit;
