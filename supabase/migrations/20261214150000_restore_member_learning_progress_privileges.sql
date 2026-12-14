-- Restore the narrow client privileges used by L&F dashboard and learning flows.
-- Existing RLS policies continue to limit each member to their own progress rows.
begin;
set local lock_timeout = '5s';

revoke all on table public.content_progress, public.memory_verse_progress from public, anon;
grant select, insert, update on table public.content_progress, public.memory_verse_progress to authenticated;

commit;
