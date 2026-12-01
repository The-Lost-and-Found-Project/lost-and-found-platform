-- Allow L&F Live to start as a general meeting, then attach a study in-room.
alter table public.study_sessions
  alter column bible_study_id drop not null,
  alter column ministry_slug drop not null,
  add column if not exists meeting_type text not null default 'study',
  add column if not exists meeting_title text;

alter table public.study_sessions
  drop constraint if exists study_sessions_meeting_type_check;

alter table public.study_sessions
  add constraint study_sessions_meeting_type_check
  check (meeting_type in ('study','general'));

comment on column public.study_sessions.meeting_type is
  'Study sessions can begin with a Bible study or as a general meeting and attach a study later.';
