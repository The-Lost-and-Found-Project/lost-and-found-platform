\set ON_ERROR_STOP on
create role anon;
create role authenticated;
create role service_role bypassrls;
create table public.bible_studies(
 id uuid primary key,ministry_slug text,title text,subtitle text,description text,scripture_refs text[],devotional_cards jsonb,meeting_url text,downloadable_url text,is_published boolean,created_by uuid,created_at timestamptz,updated_at timestamptz,study_format text,slides jsonb
);
alter table public.bible_studies enable row level security;
create policy published_studies on public.bible_studies for select to authenticated using (is_published);
grant select on public.bible_studies to authenticated,service_role;
insert into public.bible_studies(id,title,is_published,slides) values('00000000-0000-0000-0000-000000000001','Published',true,'[{"title":"Visible","notes":"Private fixture"}]'),('00000000-0000-0000-0000-000000000002','Draft',false,'[]');
create table public.study_sessions(
 id uuid primary key,bible_study_id uuid,ministry_slug text,facilitator_user_id uuid,scheduled_start timestamptz,scheduled_end timestamptz,status text,google_meeting_uri text,created_by uuid,created_at timestamptz,updated_at timestamptz,group_id uuid,ended_at timestamptz,daily_path_released_at timestamptz,live_started_at timestamptz,live_ended_at timestamptz,live_provider text,live_participant_minutes integer,live_slide_index integer,live_slide_updated_at timestamptz,live_room_mode text,meeting_type text,meeting_title text,google_space_name text,google_meeting_code text,google_organizer_email text,live_room_name text,live_custom_slide jsonb
);
alter table public.study_sessions enable row level security;
create policy assigned_fixture on public.study_sessions for select to authenticated using (id='00000000-0000-0000-0000-000000000003');
grant select on public.study_sessions to authenticated,service_role;
insert into public.study_sessions(id,meeting_title,google_meeting_uri,google_organizer_email,live_room_name) values('00000000-0000-0000-0000-000000000003','Assigned fixture','https://example.invalid/join','fixture@example.invalid','fixture-room'),('00000000-0000-0000-0000-000000000004','Other fixture',null,null,null);
\i docs/study-slide-column-access-candidate.sql
set role authenticated;
do $$ begin
 if (select count(id) from public.bible_studies)<>1 then raise exception 'Published catalog visibility changed';end if;
 if (select title from public.bible_studies) <> 'Published' then raise exception 'Catalog read failed';end if;
 begin perform slides from public.bible_studies;raise exception 'Raw slides accessible';exception when insufficient_privilege then null;end;
 begin perform devotional_cards from public.bible_studies;raise exception 'Raw devotional cards accessible';exception when insufficient_privilege then null;end;
 if (select count(id) from public.study_sessions)<>1 then raise exception 'Meeting RLS visibility changed';end if;
 if (select google_meeting_uri from public.study_sessions) is null then raise exception 'Existing join link missing';end if;
 begin perform google_organizer_email from public.study_sessions;raise exception 'Organizer email accessible';exception when insufficient_privilege then null;end;
 begin perform live_room_name from public.study_sessions;raise exception 'Room identifier accessible';exception when insufficient_privilege then null;end;
 begin perform live_custom_slide from public.study_sessions;raise exception 'Raw custom slide accessible';exception when insufficient_privilege then null;end;
 begin perform * from public.bible_studies;raise exception 'Wildcard access allowed';exception when insufficient_privilege then null;end;
end $$;
reset role;
set role service_role;
do $$ begin
 if (select count(*) from public.study_sessions)<>2 then raise exception 'Server meeting read failed';end if;
 if (select count(*) from public.bible_studies where slides is not null)<>2 then raise exception 'Server read failed';end if;
end $$;
reset role;
select 'study slide boundary checks passed' as result;
