alter table public.bible_studies
  add column study_format text
  check (
    study_format is null
    or study_format = any (array[
      'live_video_discussion',
      'prerecorded_video',
      'reading_discussion',
      'self_paced'
    ])
  );

comment on column public.bible_studies.study_format is
  'How members participate in this study. Null means the format has not been reviewed.';

update public.bible_studies
set study_format = 'live_video_discussion'
where study_format is null
  and title = 'Where Do I Find Wisdom?'
  and subtitle = 'James 1:5–8 · Live video discussion';
