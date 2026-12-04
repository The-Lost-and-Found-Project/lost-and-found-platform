-- RLS policies scope scheduled sessions to participants, facilitators, and
-- admins, and studies to published rows and admins. Restore the table
-- privileges required for those signed-in queries.
grant select on table public.study_sessions to authenticated;
grant select on table public.bible_studies to authenticated;
