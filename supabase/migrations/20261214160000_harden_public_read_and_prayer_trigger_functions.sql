-- Keep public read RPC behavior while preventing public-schema function shadowing.
-- Prayer notifications are emitted only by the table trigger, not direct RPC calls.
begin;
set local lock_timeout = '5s';

alter function public.get_published_ministry_stories(integer, text) set search_path = '';
alter function public.get_verified_ministry_impact_updates(integer) set search_path = '';

revoke all on function public.notify_admins_of_prayer_request() from public, anon, authenticated, service_role;

commit;
