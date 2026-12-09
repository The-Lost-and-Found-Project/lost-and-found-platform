begin;
set local lock_timeout = '5s';

-- Atomic facilitator-to-participant authorization and message operations.
-- Activate the API path only after this migration is verified.
create function public.live_direct_contact_operation(p_session uuid,p_user uuid,p_expected_host uuid,p_attendee uuid,p_action text,p_body text default null,p_ids uuid[] default null)
returns jsonb
language sql volatile security invoker set search_path=''
as $function$
 with access_scope as materialized (
  select ss.id,coalesce(ss.facilitator_user_id,ss.created_by) as host_id,
   coalesce(ss.facilitator_user_id,ss.created_by)=p_user as host
  from public.study_sessions ss
  join public.profiles pr on pr.id=p_user and pr.is_active
  join public.profiles hp on hp.id=coalesce(ss.facilitator_user_id,ss.created_by) and hp.is_active
  join public.study_session_live_presence lp on lp.session_id=ss.id and lp.user_id=p_user
    and lp.left_at is null and lp.last_seen_at>=statement_timestamp()-interval '2 minutes'
  where ss.id=p_session and ss.status='live' and ss.live_ended_at is null
    and coalesce(ss.facilitator_user_id,ss.created_by)=p_expected_host
    and (coalesce(ss.facilitator_user_id,ss.created_by)=p_user or exists(
      select 1 from public.study_session_participants sp where sp.study_session_id=ss.id and sp.user_id=p_user))
 ), eligible as materialized (
  select a.id,a.host_id,a.host,sp.user_id as attendee_id,coalesce(nullif(pr.full_name,''),'Member') as name
  from access_scope a
  join public.study_session_participants sp on sp.study_session_id=a.id and sp.user_id<>a.host_id
  join public.profiles pr on pr.id=sp.user_id and pr.is_active
  where a.host or sp.user_id=p_user
 ), scoped as materialized (
  select e.* from eligible e
  where (not e.host and (p_attendee is null or p_attendee=p_user))
    or (e.host and p_attendee=e.attendee_id and exists(
       select 1 from public.study_session_direct_contact m
       where m.session_id=e.id and m.host_id=e.host_id and m.attendee_id=e.attendee_id))
 ), sent as (
  insert into public.study_session_direct_contact(session_id,host_id,attendee_id,author_id,body)
  select id,host_id,attendee_id,p_user,btrim(p_body) from scoped
  where p_action='send' and char_length(btrim(p_body)) between 1 and 2000
  returning id
 ), marked as (
  update public.study_session_direct_contact m set read_at=statement_timestamp()
  from scoped e
  where p_action='read_receipt' and cardinality(p_ids) between 1 and 100
   and m.session_id=e.id and m.host_id=e.host_id and m.attendee_id=e.attendee_id
   and m.author_id<>p_user and m.read_at is null and m.id=any(p_ids)
  returning m.id
 ), recent as (
  select m.id,m.author_id,m.body,m.created_at,m.read_at
  from scoped e join public.study_session_direct_contact m
    on m.session_id=e.id and m.host_id=e.host_id and m.attendee_id=e.attendee_id
  where p_action='thread'
  order by m.created_at desc,m.id desc limit 100
 ), inbox_latest as (
  select distinct on (e.attendee_id) m.id,m.attendee_id,m.created_at,e.name
  from eligible e join public.study_session_direct_contact m
    on m.session_id=e.id and m.host_id=e.host_id and m.attendee_id=e.attendee_id
  where e.host and p_action='inbox'
  order by e.attendee_id,m.created_at desc,m.id desc
 ), inbox_recent as (
  select id,attendee_id,created_at,name
  from inbox_latest
  order by created_at desc,attendee_id
  limit 500
 ), inbox_threads as (
  select ir.attendee_id,ir.name,max(ir.created_at) as latest
  from inbox_recent ir group by ir.attendee_id,ir.name
 ), unread_counts as (
  select e.attendee_id,count(*) as unread
  from eligible e join public.study_session_direct_contact m
    on m.session_id=e.id and m.host_id=e.host_id and m.attendee_id=e.attendee_id
  where p_action in ('unread','inbox') and m.author_id<>p_user and m.read_at is null
  group by e.attendee_id
 )
 select case
  when not exists(select 1 from access_scope) then jsonb_build_object('status',403)
  when p_action='unread' then jsonb_build_object('status',200,'unread',coalesce((select sum(unread) from unread_counts),0))
  when p_action='inbox' and (select host from access_scope) then jsonb_build_object('status',200,'host',true,
    'threads',coalesce((select jsonb_agg(jsonb_build_object('id',i.attendee_id,'name',i.name,'unread',coalesce(u.unread,0)) order by i.latest desc,i.attendee_id) from inbox_threads i left join unread_counts u using(attendee_id)),'[]'::jsonb),
    'limited',(select count(*) from inbox_recent)=500)
  when not exists(select 1 from scoped) then jsonb_build_object('status',403)
  when p_action='thread' then jsonb_build_object('status',200,'host',(select host from scoped),'attendeeId',(select attendee_id from scoped),
    'messages',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'body',r.body,'createdAt',r.created_at,'mine',r.author_id=p_user,'unread',r.author_id<>p_user and r.read_at is null) order by r.created_at,r.id) from recent r),'[]'::jsonb))
  when p_action='send' and exists(select 1 from sent) then jsonb_build_object('status',201,'ok',true)
  when p_action='read_receipt' and cardinality(p_ids) between 1 and 100 then jsonb_build_object('status',200,'ok',true)
  else jsonb_build_object('status',400)
 end;
$function$;
revoke all on function public.live_direct_contact_operation(uuid,uuid,uuid,uuid,text,text,uuid[]) from public,anon,authenticated,service_role;
grant execute on function public.live_direct_contact_operation(uuid,uuid,uuid,uuid,text,text,uuid[]) to service_role;

comment on function public.live_direct_contact_operation(uuid,uuid,uuid,uuid,text,text,uuid[])
 is 'Atomic authorization and operations for one facilitator-to-participant private conversation.';

commit;
