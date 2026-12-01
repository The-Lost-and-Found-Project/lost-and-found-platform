-- Facilitator-managed Daily rooms for L&F Live breakout sessions.
-- Room and assignment data is available only through authenticated server routes.
create table if not exists public.study_session_breakout_rooms (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.study_sessions(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 80),
  daily_room_name text not null unique,
  allow_self_select boolean not null default true,
  is_active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (session_id, id)
);

create index if not exists study_session_breakout_rooms_active_idx
  on public.study_session_breakout_rooms(session_id, is_active, created_at);
create unique index if not exists study_session_breakout_rooms_active_name_idx
  on public.study_session_breakout_rooms(session_id, lower(display_name))
  where is_active;

create table if not exists public.study_session_breakout_assignments (
  session_id uuid not null references public.study_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  room_id uuid,
  assigned_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (session_id, user_id),
  foreign key (session_id, room_id)
    references public.study_session_breakout_rooms(session_id, id)
    on delete set null (room_id)
);

create index if not exists study_session_breakout_assignments_room_idx
  on public.study_session_breakout_assignments(session_id, room_id);

alter table public.study_session_breakout_rooms enable row level security;
alter table public.study_session_breakout_assignments enable row level security;

revoke all on public.study_session_breakout_rooms from public, anon, authenticated;
revoke all on public.study_session_breakout_assignments from public, anon, authenticated;
grant all on public.study_session_breakout_rooms to service_role;
grant all on public.study_session_breakout_assignments to service_role;

comment on table public.study_session_breakout_rooms is
  'Private Daily room registry for facilitator-controlled L&F Live breakouts.';
comment on table public.study_session_breakout_assignments is
  'Private participant room choices and facilitator assignments for an L&F Live session.';
