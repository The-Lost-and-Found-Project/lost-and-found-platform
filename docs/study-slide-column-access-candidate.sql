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
commit;
