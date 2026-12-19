-- Review candidate only. No storage bucket creation, public policy, or grants
-- to app users. Member access uses a server route that rechecks active status.
begin;
create table public.outreach_artwork (
  id uuid primary key,
  sha256 text not null check (length(sha256) = 64 and sha256 ~ '^[0-9a-f]+$'),
  mime text not null check (mime in ('image/jpeg','image/png')),
  bytes integer not null check (bytes between 1 and 8388608),
  width integer not null check (width between 320 and 4096),
  height integer not null check (height between 320 and 4096),
  title text not null check (char_length(title) between 1 and 120 and btrim(title) <> ''),
  alt_text text not null check (char_length(alt_text) between 1 and 500 and btrim(alt_text) <> ''),
  category text not null default 'encouragement' check (category in ('encouragement','scripture','memes')),
  status text not null default 'draft' check (status in ('draft','approved','archived')),
  rights_confirmed boolean not null default false,
  created_by uuid not null,
  created_at timestamptz not null default current_timestamp,
  approved_by uuid,
  approved_at timestamptz,
  check ((status = 'draft' and approved_by is null and approved_at is null) or
        (status = 'approved' and rights_confirmed and approved_by is not null and approved_at is not null) or
        (status = 'archived' and ((approved_by is null) = (approved_at is null))))
);
alter table public.outreach_artwork enable row level security;
revoke all on public.outreach_artwork from public, anon, authenticated, service_role;
grant select, insert, update on public.outreach_artwork to service_role;
create index outreach_artwork_library_idx on public.outreach_artwork(approved_at desc, id) where status = 'approved';

create function public.outreach_preserve_artwork_version() returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.status <> 'draft' then raise exception 'artwork must start in review'; end if;
    return new;
  end if;
  if row(new.id,new.sha256,new.mime,new.bytes,new.width,new.height,new.created_by,new.created_at)
    is distinct from row(old.id,old.sha256,old.mime,old.bytes,old.width,old.height,old.created_by,old.created_at)
  then raise exception 'replace artwork with a new draft'; end if;
  if old.status = 'archived' then raise exception 'archived artwork is read only'; end if;
  if old.status = 'approved' and
    (new.status not in ('approved','archived') or
    row(new.title,new.alt_text,new.category,new.rights_confirmed,new.approved_by,new.approved_at)
    is distinct from row(old.title,old.alt_text,old.category,old.rights_confirmed,old.approved_by,old.approved_at))
  then raise exception 'approved artwork can only be archived'; end if;
  if old.status = 'draft' and new.status <> 'draft' and row(new.title,new.alt_text,new.category)
    is distinct from row(old.title,old.alt_text,old.category) then raise exception 'review cannot change artwork copy'; end if;
  if old.status = 'draft' and new.status = 'archived' and (new.approved_at is not null or new.approved_by is not null)
  then raise exception 'unapproved artwork cannot gain approval through archive'; end if;
  return new;
end;
$$;
revoke all on function public.outreach_preserve_artwork_version() from public, anon, authenticated;
grant execute on function public.outreach_preserve_artwork_version() to service_role;
create trigger outreach_artwork_immutable_version before insert or update on public.outreach_artwork
for each row execute function public.outreach_preserve_artwork_version();
commit;
