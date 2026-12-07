-- Review candidate only. Do not deploy from docs/.
begin;
create table public.study_session_recaps (
 session_id uuid primary key references public.study_sessions(id) on delete cascade,
 author_id uuid not null references auth.users(id) on delete cascade,
 revision integer not null default 1 check(revision>0),
 status text not null default 'draft' check(status in ('draft','published')),
 content jsonb not null check(jsonb_typeof(content)='object' and octet_length(content::text)<=60000),
 updated_at timestamptz not null default now(),
 published_at timestamptz,
 check((status='published')=(published_at is not null))
);
alter table public.study_session_recaps enable row level security;
revoke all on public.study_session_recaps from public,anon,authenticated,service_role;
grant select,insert,update on public.study_session_recaps to service_role;
comment on table public.study_session_recaps is 'Host-authored, explicitly approved meeting follow-up. No automatic private message or note imports.';
commit;
