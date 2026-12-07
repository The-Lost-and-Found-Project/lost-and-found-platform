create table if not exists public.study_session_member_notes (
  session_id uuid not null references public.study_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null default '' check (char_length(body) <= 20000),
  updated_at timestamptz not null default now(),
  primary key (session_id, user_id)
);

create table if not exists public.study_session_live_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.study_sessions(id) on delete cascade,
  sender_user_id uuid not null references auth.users(id) on delete cascade,
  recipient_user_id uuid references auth.users(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index if not exists study_session_live_messages_room_idx
  on public.study_session_live_messages(session_id, created_at desc) where recipient_user_id is null;
create index if not exists study_session_live_messages_direct_idx
  on public.study_session_live_messages(session_id, sender_user_id, recipient_user_id, created_at desc) where recipient_user_id is not null;

create table if not exists public.study_session_live_recaps (
  session_id uuid primary key references public.study_sessions(id) on delete cascade,
  author_user_id uuid not null references auth.users(id) on delete cascade,
  body text not null default '' check (char_length(body) <= 12000),
  updated_at timestamptz not null default now()
);

alter table public.study_session_member_notes enable row level security;
alter table public.study_session_live_messages enable row level security;
alter table public.study_session_live_recaps enable row level security;
revoke all on public.study_session_member_notes, public.study_session_live_messages, public.study_session_live_recaps from public, anon, authenticated;
grant all on public.study_session_member_notes, public.study_session_live_messages, public.study_session_live_recaps to service_role;

comment on table public.study_session_member_notes is 'Private meeting notes owned by one member and readable only through that member authenticated API.';
comment on table public.study_session_live_messages is 'Meeting room chat and private participant-to-facilitator messages, authorized by server routes.';
comment on table public.study_session_live_recaps is 'Facilitator-authored meeting recap shared with enrolled participants after the meeting ends.';
