-- RLS limits rows to the signed-in participant (or an admin), while this
-- table privilege allows the member Gatherings page to query assignments.
grant select on table public.study_session_participants to authenticated;
