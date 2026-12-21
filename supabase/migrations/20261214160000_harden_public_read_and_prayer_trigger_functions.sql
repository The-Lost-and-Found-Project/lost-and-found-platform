-- Keep public read RPC behavior while preventing public-schema function shadowing.
-- These RPCs and the notification trigger may be provisioned outside the fresh
-- migration baseline. Harden/revoke only when each exact signature is present.
begin;
set local lock_timeout = '5s';

do $hardening$
begin
  if to_regprocedure('public.get_published_ministry_stories(integer,text)') is not null then
    execute format('alter function public.get_published_ministry_stories(integer, text) set search_path = %L', '');
  end if;
  if to_regprocedure('public.get_verified_ministry_impact_updates(integer)') is not null then
    execute format('alter function public.get_verified_ministry_impact_updates(integer) set search_path = %L', '');
  end if;
  if to_regprocedure('public.notify_admins_of_prayer_request()') is not null then
    execute 'revoke all on function public.notify_admins_of_prayer_request() from public, anon, authenticated, service_role';
  end if;
end
$hardening$;

commit;
