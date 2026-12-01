-- Add lightweight facilitator instructions and timers to each private breakout room.
alter table public.study_session_breakout_rooms
  add column if not exists instructions text not null default '',
  add column if not exists timer_ends_at timestamptz;

alter table public.study_session_breakout_rooms
  add constraint study_session_breakout_rooms_instructions_length
  check (char_length(instructions) <= 600);

comment on column public.study_session_breakout_rooms.instructions is
  'Facilitator-authored prompt shared with participants assigned to or choosing this breakout room.';
comment on column public.study_session_breakout_rooms.timer_ends_at is
  'Optional facilitator-set breakout countdown deadline; null means no timer.';
