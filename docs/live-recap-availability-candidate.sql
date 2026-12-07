-- Candidate only; requires recap storage candidate first. No outbound notifications.
begin;
create function public.live_available_recaps(p_user uuid)
returns table(session_id uuid,published_at timestamptz,revision integer)
language sql stable security invoker set search_path=''
as $function$
 select r.session_id,r.published_at,r.revision
 from public.study_session_recaps r
 join public.study_sessions ss on ss.id=r.session_id
 join public.profiles pr on pr.id=p_user and pr.is_active
 where r.status='published' and r.published_at is not null
 and ss.status='completed' and ss.live_ended_at is not null
 and (coalesce(ss.facilitator_user_id,ss.created_by)=p_user or exists(
  select 1 from public.study_session_live_presence lp where lp.session_id=ss.id and lp.user_id=p_user))
 order by r.published_at desc,r.session_id
 limit 100;
$function$;
revoke all on function public.live_available_recaps(uuid) from public,anon,authenticated,service_role;
grant execute on function public.live_available_recaps(uuid) to service_role;
commit;
