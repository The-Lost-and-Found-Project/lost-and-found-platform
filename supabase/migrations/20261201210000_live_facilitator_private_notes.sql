create table if not exists public.study_session_facilitator_notes (
  session_id uuid not null references public.study_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  slide_key text not null check (char_length(slide_key) between 1 and 160),
  body text not null default '' check (char_length(body) <= 20000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (session_id, user_id, slide_key)
);

create index if not exists study_session_facilitator_notes_user_idx
  on public.study_session_facilitator_notes(user_id, updated_at desc);

alter table public.study_session_facilitator_notes enable row level security;
revoke all on public.study_session_facilitator_notes from public, anon, authenticated;
grant all on public.study_session_facilitator_notes to service_role;

comment on table public.study_session_facilitator_notes is
  'Private per-facilitator notes for L&F Live sessions. Access is mediated by facilitator-authenticated server routes; notes are never published to the shared stage.';
