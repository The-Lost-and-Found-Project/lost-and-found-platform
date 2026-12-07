-- Review candidate, not a production migration. Deploy compatible app code first.
begin;
revoke select on table public.bible_studies from authenticated;
revoke select (slides,devotional_cards) on public.bible_studies from public,anon,authenticated;
grant select (id,ministry_slug,title,subtitle,description,scripture_refs,meeting_url,downloadable_url,is_published,created_by,created_at,updated_at,study_format) on public.bible_studies to authenticated;
-- Fail closed if a role inheritance or another grant leaves raw slide access.
do $$
begin
 if has_column_privilege('authenticated','public.bible_studies','slides','SELECT') or has_column_privilege('anon','public.bible_studies','slides','SELECT') then
  raise exception 'Raw slide access still granted';
 end if;
 if has_column_privilege('authenticated','public.bible_studies','devotional_cards','SELECT') or has_column_privilege('anon','public.bible_studies','devotional_cards','SELECT') then
  raise exception 'Raw devotional access still granted';
 end if;
 if not has_column_privilege('service_role','public.bible_studies','slides','SELECT') or not has_column_privilege('service_role','public.bible_studies','devotional_cards','SELECT') then
  raise exception 'Server slide access missing';
 end if;
end $$;
-- Retain member scheduling/assignment fields and the existing Google join URI.
-- Internal room identifiers, organizer details and raw custom-slide state are server-only.
revoke select on table public.study_sessions from authenticated;
revoke select (google_space_name,google_meeting_code,google_organizer_email,live_room_name,live_custom_slide) on public.study_sessions from public,anon,authenticated;
grant select (id,bible_study_id,ministry_slug,facilitator_user_id,scheduled_start,scheduled_end,status,google_meeting_uri,created_by,created_at,updated_at,group_id,ended_at,daily_path_released_at,live_started_at,live_ended_at,live_provider,live_participant_minutes,live_slide_index,live_slide_updated_at,live_room_mode,meeting_type,meeting_title) on public.study_sessions to authenticated;
do $$
declare field text;
begin
 foreach field in array array['google_space_name','google_meeting_code','google_organizer_email','live_room_name','live_custom_slide'] loop
  if has_column_privilege('authenticated','public.study_sessions',field,'SELECT') or has_column_privilege('anon','public.study_sessions',field,'SELECT') then
   raise exception 'Internal meeting field still accessible: %',field;
  end if;
  if not has_column_privilege('service_role','public.study_sessions',field,'SELECT') then
   raise exception 'Server meeting field unavailable: %',field;
  end if;
 end loop;
end $$;
commit;
