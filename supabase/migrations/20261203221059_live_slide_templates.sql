create table if not exists public.live_slide_templates (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  scripture text not null default '' check (char_length(scripture) <= 240),
  body text not null default '' check (char_length(body) <= 4000),
  discussion text not null default '' check (char_length(discussion) <= 1200),
  theme text not null default 'paper' check (theme in ('paper', 'night', 'olive', 'gold')),
  visual text not null default 'none' check (visual in ('none', 'cross', 'path', 'open-book')),
  content_hash text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  unique (created_by, content_hash)
);

create index if not exists live_slide_templates_active_updated_idx
  on public.live_slide_templates (updated_at desc)
  where archived_at is null;

alter table public.live_slide_templates enable row level security;

grant select, insert, update on public.live_slide_templates to service_role;

comment on table public.live_slide_templates is
  'Reusable facilitator-created slides for L&F Live; access is mediated by authenticated session routes.';
