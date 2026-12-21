-- Keep public read RPC behavior while preventing public-schema function shadowing.
-- These RPCs may be provisioned outside the fresh migration baseline. Harden
-- each exact signature when present, without blocking a clean database reset.
-- Prayer notifications are emitted only by the table trigger, not direct RPC calls.
begin;
set local lock_timeout = '5s';

do $hardening$
begin
  if to_regprocedure('public.get_published_ministry_stories(integer,text)') is not null then
    execute 'alter function public.get_published_ministry_stories(integer, text) set search_path = ''''';
  end if;
  if to_regprocedure('public.get_verified_ministry_impact_updates(integer)') is not null then
    execute 'alter function public.get_verified_ministry_impact_updates(integer) set search_path = ''''';
  end if;
end
$hardening$;

revoke all on function public.notify_admins_of_prayer_request() from public, anon, authenticated, service_role;

commit;
