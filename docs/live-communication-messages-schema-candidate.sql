-- Candidate only. Not in deployment migration directory.
begin;
create table public.study_session_room_chat (
 id uuid primary key default gen_random_uuid(),
 session_id uuid not null references public.study_sessions(id) on delete cascade,
 room_id uuid,
 author_id uuid not null references auth.users(id) on delete cascade,
 body text not null check(char_length(btrim(body)) between 1 and 2000),
 created_at timestamptz not null default clock_timestamp(),
 removed_at timestamptz,
 removed_by uuid references auth.users(id) on delete set null,
 check(removed_at is not null or removed_by is null),
 foreign key(session_id,room_id) references public.study_session_breakout_rooms(session_id,id) on delete cascade
);
create index room_chat_scope on public.study_session_room_chat(session_id,room_id,created_at desc,id);
create table public.study_session_direct_contact (
 id uuid primary key default gen_random_uuid(),
 session_id uuid not null references public.study_sessions(id) on delete cascade,
 host_id uuid not null references auth.users(id) on delete cascade,
 attendee_id uuid not null references auth.users(id) on delete cascade,
 author_id uuid not null references auth.users(id) on delete cascade,
 body text not null check(char_length(btrim(body)) between 1 and 2000),
 created_at timestamptz not null default clock_timestamp(),
 read_at timestamptz,
 check(host_id<>attendee_id),
 check(author_id in(host_id,attendee_id))
);
create index direct_contact_scope on public.study_session_direct_contact(session_id,host_id,attendee_id,created_at desc,id);
alter table public.study_session_room_chat enable row level security;
alter table public.study_session_direct_contact enable row level security;
revoke all on public.study_session_room_chat,public.study_session_direct_contact from public,anon,authenticated,service_role;
grant select,insert on public.study_session_room_chat to service_role;
grant update(removed_at,removed_by) on public.study_session_room_chat to service_role;
grant select,insert on public.study_session_direct_contact to service_role;
grant update(read_at) on public.study_session_direct_contact to service_role;
commit;
