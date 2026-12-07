-- Review candidate only, deliberately not a deployable migration.
begin;
create table public.study_session_personal_notes (
 session_id uuid not null references public.study_sessions(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 body text not null default '' check (char_length(body)<=20000),
 revision integer not null default 1 check (revision>0),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 primary key(session_id,user_id)
);
create index personal_notes_by_user on public.study_session_personal_notes(user_id,updated_at desc);
alter table public.study_session_personal_notes enable row level security;
revoke all on public.study_session_personal_notes from public,anon,authenticated,service_role;
grant select,insert,update,delete on public.study_session_personal_notes to service_role;
comment on table public.study_session_personal_notes is 'Private account-owned meeting notes; only authenticated server routes may access these, scoped to verified user ID. Never include in chat or recaps.';
commit;
