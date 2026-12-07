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
\i docs/study-slide-column-access-candidate.sql
set role authenticated;
do $$ begin
 if (select count(id) from public.bible_studies)<>1 then raise exception 'Published catalog visibility changed';end if;
 if (select title from public.bible_studies) <> 'Published' then raise exception 'Catalog read failed';end if;
 begin perform slides from public.bible_studies;raise exception 'Raw slides accessible';exception when insufficient_privilege then null;end;
 begin perform devotional_cards from public.bible_studies;raise exception 'Raw devotional cards accessible';exception when insufficient_privilege then null;end;
 begin perform * from public.bible_studies;raise exception 'Wildcard access allowed';exception when insufficient_privilege then null;end;
end $$;
reset role;
set role service_role;
do $$ begin
 if (select count(*) from public.bible_studies where slides is not null)<>2 then raise exception 'Server read failed';end if;
end $$;
reset role;
select 'study slide boundary checks passed' as result;
