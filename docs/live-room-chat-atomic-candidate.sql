-- Review candidate only; apply after message storage candidate in isolated database.
-- Single SQL statement: room/attendance authorization and message action share a snapshot.
begin;
create function public.live_room_chat_operation(p_session uuid,p_user uuid,p_room uuid,p_action text,p_body text default null,p_message uuid default null)
returns jsonb
language sql volatile security invoker set search_path = ''
as $function$
 with access_scope as materialized (
  select ss.id,coalesce(ss.facilitator_user_id,ss.created_by)=p_user as host,br.id as room_id
  from public.study_sessions ss
  join public.profiles pr on pr.id=p_user and pr.is_active
  join public.study_session_live_presence lp on lp.session_id=ss.id and lp.user_id=p_user
     and lp.left_at is null and lp.last_seen_at>=statement_timestamp()-interval '2 minutes'
  left join public.study_session_breakout_assignments ba on ba.session_id=ss.id and ba.user_id=p_user
  left join public.study_session_breakout_rooms br on br.session_id=ss.id and br.id=ba.room_id and br.is_active
  where ss.id=p_session and ss.status='live' and ss.live_ended_at is null
   and coalesce(ss.facilitator_user_id,ss.created_by) is not null
   and (coalesce(ss.facilitator_user_id,ss.created_by)=p_user or exists (
     select 1 from public.study_session_participants sp where sp.study_session_id=ss.id and sp.user_id=p_user))
 ),
 authorized as materialized (
  select * from access_scope where room_id is not distinct from p_room
 ),
 sent as (
  insert into public.study_session_room_chat(session_id,room_id,author_id,body)
  select id,room_id,p_user,btrim(p_body) from authorized
  where p_action='send' and char_length(btrim(p_body)) between 1 and 2000
  returning id
 ),
 removed as (
  update public.study_session_room_chat m set removed_at=statement_timestamp(),removed_by=p_user
  from authorized a
  where p_action='remove' and a.host and m.session_id=a.id and m.room_id is not distinct from a.room_id
   and m.id=p_message and m.removed_at is null
  returning m.id
 ),
 visible as (
  select m.id,m.body,m.created_at,m.author_id
  from authorized a join public.study_session_room_chat m on m.session_id=a.id and m.room_id is not distinct from a.room_id
  where p_action='read' and m.removed_at is null
  order by m.created_at desc,m.id desc limit 100
 )
 select case
  when not exists(select 1 from access_scope) then jsonb_build_object('status',403)
  when not exists(select 1 from authorized) then jsonb_build_object('status',409)
  when p_action='read' then jsonb_build_object('status',200,'host',(select host from authorized),'roomId',p_room,'messages',
   coalesce((select jsonb_agg(jsonb_build_object('id',v.id,'body',v.body,'createdAt',v.created_at,'mine',v.author_id=p_user,'name',coalesce(nullif(pr.full_name,''),'Member')) order by v.created_at,v.id)
    from visible v left join public.profiles pr on pr.id=v.author_id),'[]'::jsonb))
  when p_action='send' and exists(select 1 from sent) then jsonb_build_object('status',201,'ok',true)
  when p_action='remove' and not (select host from authorized) then jsonb_build_object('status',403)
  when p_action='remove' and exists(select 1 from removed) then jsonb_build_object('status',200,'ok',true)
  when p_action='remove' then jsonb_build_object('status',404)
  else jsonb_build_object('status',400)
 end;
$function$;
revoke all on function public.live_room_chat_operation(uuid,uuid,uuid,text,text,uuid) from public,anon,authenticated,service_role;
grant execute on function public.live_room_chat_operation(uuid,uuid,uuid,text,text,uuid) to service_role;
commit;
