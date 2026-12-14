-- The RSVP RPC already scopes updates to the authenticated invitee.
-- Keep its behavior and role grants while removing public from resolution.
begin;
set local lock_timeout = '5s';

alter function public.respond_to_study_session(uuid, text) set search_path = '';

commit;
