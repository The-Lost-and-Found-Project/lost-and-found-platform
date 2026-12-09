-- Release candidate only. Do not deploy from docs/.
-- Server-only persistence. Every request must independently verify active admin
-- identity and reviewer entitlement before accessing the service-role client.
begin;

create table public.outreach_drafts (
  id uuid primary key,
  revision integer not null check (revision > 0),
  status text not null check (status in ('draft','in_review','approved','changes_requested')),
  content jsonb not null check (jsonb_typeof(content) = 'object'),
  created_by uuid not null,
  updated_by uuid not null,
  updated_at timestamptz not null,
  approval jsonb,
  constraint outreach_approval_shape check (
    (status <> 'approved' and approval is null)
    or (status = 'approved' and approval is not null
      and jsonb_typeof(approval) = 'object'
      and approval ?& array['revision','approvedBy','approvedAt','content']
      and approval->'revision' = to_jsonb(revision)
      and approval->'content' = content
      and jsonb_typeof(approval->'approvedBy') = 'string'
      and jsonb_typeof(approval->'approvedAt') = 'string')
  )
);
create index outreach_drafts_queue_idx on public.outreach_drafts(status, updated_at desc, id);

create table public.outreach_draft_audit (
  draft_id uuid not null references public.outreach_drafts(id) on delete restrict,
  revision integer not null,
  status text not null,
  actor_id uuid not null,
  changed_at timestamptz not null,
  primary key (draft_id, revision)
);

alter table public.outreach_drafts enable row level security;
alter table public.outreach_draft_audit enable row level security;
revoke all on public.outreach_drafts, public.outreach_draft_audit from public, anon, authenticated, service_role;
grant select, insert, update on public.outreach_drafts to service_role;
grant select, insert on public.outreach_draft_audit to service_role;

-- SECURITY INVOKER: no escalation. The service role alone may write draft rows.
-- The audit insert is in the same transaction as the draft mutation.
create function public.outreach_record_revision() returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.revision <> 1 or new.status <> 'draft' or new.created_by <> new.updated_by then
      raise exception 'invalid initial outreach draft';
    end if;
  else
    if new.id <> old.id or new.created_by <> old.created_by or new.revision <> old.revision + 1 then
      raise exception 'invalid outreach revision';
    end if;
    if new.status <> 'draft' and new.content is distinct from old.content then
      raise exception 'review transition cannot change content';
    end if;
    if new.status = 'in_review' and old.status not in ('draft','changes_requested') then
      raise exception 'invalid review transition';
    end if;
    if new.status = 'approved' and old.status <> 'in_review' then
      raise exception 'invalid approval transition';
    end if;
    if new.status = 'changes_requested' and old.status not in ('in_review','approved') then
      raise exception 'invalid change request transition';
    end if;
  end if;
  insert into public.outreach_draft_audit(draft_id,revision,status,actor_id,changed_at)
  values(new.id,new.revision,new.status,new.updated_by,new.updated_at);
  return new;
end;
$$;
revoke all on function public.outreach_record_revision() from public, anon, authenticated;
grant execute on function public.outreach_record_revision() to service_role;
create trigger outreach_revision_audit after insert or update on public.outreach_drafts
for each row execute function public.outreach_record_revision();
commit;
