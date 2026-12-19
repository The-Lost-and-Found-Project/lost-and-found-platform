-- Review candidate only. Requires outreach-draft-schema-candidate.sql.
-- No scheduler or live dispatch. Service-role calls must be gated by verified
-- ministry identity, active owner authorization and authoritative media checks.
begin;
create table public.outreach_delivery_jobs (
  draft_id uuid not null references public.outreach_drafts(id) on delete restrict,
  revision integer not null check (revision > 0),
  platform text not null check (platform in ('facebook','instagram')),
  target_id text not null check (target_id ~ '^[1-9][0-9]*$'),
  content jsonb not null,
  released_by uuid not null,
  due_at timestamptz not null,
  status text not null default 'queued' check (status in ('queued','sending','published','failed','needs_reconciliation')),
  attempt integer not null default 0 check (attempt between 0 and 3),
  claim_id uuid,
  lease_until timestamptz,
  remote_id text,
  updated_at timestamptz not null default clock_timestamp(),
  primary key (draft_id,platform),
  check ((platform <> 'facebook') or target_id='981679648369965'),
  check ((status='sending')=(claim_id is not null and lease_until is not null)),
  check ((claim_id is null)=(lease_until is null)),
  check ((status='published')=(remote_id is not null)),
  check (remote_id is null or length(trim(remote_id))>0)
);
create unique index outreach_delivery_remote_unique on public.outreach_delivery_jobs(platform,remote_id) where remote_id is not null;
create index outreach_delivery_due_idx on public.outreach_delivery_jobs(due_at) where status='queued';
alter table public.outreach_delivery_jobs enable row level security;
revoke all on public.outreach_delivery_jobs from public,anon,authenticated,service_role;
grant select,insert,update on public.outreach_delivery_jobs to service_role;

-- Append-only event trail. A claim UUID can never be reused, even after
-- completion or expiry. This prevents late responses from an earlier claim
-- being accepted by a later attempt using the same ID.
create table public.outreach_delivery_events (
 event_id uuid primary key default gen_random_uuid(),
 draft_id uuid not null,
 platform text not null,
 previous_status text,
 status text not null,
 attempt integer not null,
 claim_id uuid,
 recorded_at timestamptz not null default clock_timestamp(),
 foreign key (draft_id,platform) references public.outreach_delivery_jobs(draft_id,platform) on delete restrict
);
create unique index outreach_delivery_claim_unique on public.outreach_delivery_events(claim_id) where status='sending';
alter table public.outreach_delivery_events enable row level security;
revoke all on public.outreach_delivery_events from public,anon,authenticated,service_role;
grant select,insert on public.outreach_delivery_events to service_role;
create function public.outreach_delivery_audit_event() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if tg_op='UPDATE' and new.status=old.status then return new; end if;
 insert into public.outreach_delivery_events(draft_id,platform,previous_status,status,attempt,claim_id)
 values(new.draft_id,new.platform,case when tg_op='UPDATE' then old.status else null end,new.status,new.attempt,new.claim_id);
 return new;
end $$;
revoke all on function public.outreach_delivery_audit_event() from public,anon,authenticated;
grant execute on function public.outreach_delivery_audit_event() to service_role;
create trigger outreach_delivery_audit after insert or update on public.outreach_delivery_jobs
for each row execute function public.outreach_delivery_audit_event();

-- Freeze any released draft. A new campaign must use a new draft, rather than
-- changing an already dispatched revision and accidentally resending it.
create function public.outreach_freeze_released_draft() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if exists(select 1 from public.outreach_delivery_jobs j where j.draft_id=old.id) then
   raise exception 'released outreach draft is immutable';
 end if;
 return new;
end $$;
create trigger outreach_freeze_released before update on public.outreach_drafts
for each row execute function public.outreach_freeze_released_draft();

create function public.outreach_enqueue(p_draft uuid,p_revision integer,p_owner uuid,p_instagram_id text)
returns integer language plpgsql security invoker set search_path='' as $$
declare d public.outreach_drafts%rowtype; n integer; due timestamptz;
begin
 if p_owner is null then raise exception 'release actor required'; end if;
 select * into d from public.outreach_drafts where id=p_draft for update;
 if not found or d.revision<>p_revision or d.status<>'approved' or d.approval->'content' is distinct from d.content then
   raise exception 'current approval required';
 end if;
 if exists(select 1 from public.outreach_delivery_jobs where draft_id=p_draft) then return 0; end if;
 if d.content->'facebook' is distinct from 'true'::jsonb and d.content->'instagram' is distinct from 'true'::jsonb then raise exception 'destination required'; end if;
 if d.content->'facebook'='true'::jsonb and coalesce(length(trim(d.content->>'facebookCaption')),0)=0 then raise exception 'facebook caption required'; end if;
 if d.content->'instagram'='true'::jsonb then
   if p_instagram_id is null or p_instagram_id !~ '^[1-9][0-9]*$' then raise exception 'instagram identity required'; end if;
   if coalesce(length(trim(d.content->>'instagramCaption')),0)=0 or length(d.content->>'instagramCaption')>2200 then raise exception 'instagram caption invalid'; end if;
   if jsonb_typeof(d.content->'media') is distinct from 'array' then raise exception 'instagram media required'; end if;
   if jsonb_array_length(d.content->'media')<>1 then raise exception 'instagram media required'; end if;
 end if;
 due:=coalesce((d.content->>'scheduledAt')::timestamptz,clock_timestamp());
 insert into public.outreach_delivery_jobs(draft_id,revision,platform,target_id,content,released_by,due_at)
 select d.id,d.revision,v.platform,v.target,d.content,p_owner,due from
 (values ('facebook','981679648369965'),('instagram',p_instagram_id)) v(platform,target)
 where d.content->v.platform='true'::jsonb;
 get diagnostics n=row_count;
 return n;
end $$;

-- No automatic reclaim after a lease expires: the original request could have
-- reached Meta. An expired lease is ambiguous and must be reconciled.
create function public.outreach_claim(p_claim uuid,p_seconds integer default 120)
returns setof public.outreach_delivery_jobs language plpgsql security invoker set search_path='' as $$
begin
 if p_claim is null or p_seconds is null or p_seconds not between 30 and 300 then raise exception 'invalid lease'; end if;
 update public.outreach_delivery_jobs set status='needs_reconciliation',claim_id=null,lease_until=null,updated_at=clock_timestamp()
 where status='sending' and lease_until<=clock_timestamp();
 return query
 with chosen as (
   select j.draft_id,j.platform from public.outreach_delivery_jobs j
   where j.status='queued' and j.attempt<3 and j.due_at<=clock_timestamp()
   order by j.due_at,j.draft_id,j.platform limit 1 for update skip locked
 )
 update public.outreach_delivery_jobs j set status='sending',attempt=j.attempt+1,claim_id=p_claim,
   lease_until=clock_timestamp()+make_interval(secs=>p_seconds),updated_at=clock_timestamp()
 from chosen c where j.draft_id=c.draft_id and j.platform=c.platform returning j.*;
end $$;

create function public.outreach_finish(p_draft uuid,p_platform text,p_claim uuid,p_outcome text,p_remote text default null)
returns boolean language plpgsql security invoker set search_path='' as $$
declare n integer;
begin
 if p_outcome is null or p_outcome not in ('published','failed','needs_reconciliation') then raise exception 'invalid outcome'; end if;
 if (p_outcome='published') is distinct from (p_remote is not null and length(trim(p_remote))>0) then raise exception 'invalid remote id'; end if;
 update public.outreach_delivery_jobs set status=p_outcome,remote_id=p_remote,claim_id=null,lease_until=null,updated_at=clock_timestamp()
 where draft_id=p_draft and platform=p_platform and status='sending' and claim_id=p_claim and lease_until>clock_timestamp();
 get diagnostics n=row_count; return n=1;
end $$;

-- Trusted server must verify owner role and actual non-delivery evidence before retry.
create function public.outreach_reconcile(p_draft uuid,p_platform text,p_resolution text,p_remote text default null)
returns boolean language plpgsql security invoker set search_path='' as $$
declare n integer;
begin
 if p_resolution is null or p_resolution not in ('published','failed','retry') then raise exception 'invalid resolution'; end if;
 if (p_resolution='published') is distinct from (p_remote is not null and length(trim(p_remote))>0) then raise exception 'invalid remote id'; end if;
 update public.outreach_delivery_jobs set status=case when p_resolution='retry' then 'queued' else p_resolution end,
 remote_id=p_remote,updated_at=clock_timestamp()
 where draft_id=p_draft and platform=p_platform and
 ((status='needs_reconciliation' and p_resolution in ('published','failed')) or (status='failed' and p_resolution='retry' and attempt<3));
 get diagnostics n=row_count; return n=1;
end $$;
revoke all on function public.outreach_freeze_released_draft(),public.outreach_enqueue(uuid,integer,uuid,text),public.outreach_claim(uuid,integer),public.outreach_finish(uuid,text,uuid,text,text),public.outreach_reconcile(uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.outreach_freeze_released_draft(),public.outreach_enqueue(uuid,integer,uuid,text),public.outreach_claim(uuid,integer),public.outreach_finish(uuid,text,uuid,text,text),public.outreach_reconcile(uuid,text,text,text) to service_role;
commit;
