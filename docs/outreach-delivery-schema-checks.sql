\set ON_ERROR_STOP on
create role anon;
create role authenticated;
create role service_role bypassrls;
\i docs/outreach-draft-schema-candidate.sql
\i docs/outreach-delivery-schema-candidate.sql
set role service_role;
insert into public.outreach_drafts values
('00000000-0000-0000-0000-000000000001',1,'draft','{"facebook":true,"instagram":true,"facebookCaption":"test","instagramCaption":"test","media":[{"assetId":"fixture"}]}','00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000002',now(),null);
update public.outreach_drafts set revision=2,status='in_review';
update public.outreach_drafts set revision=3,status='approved',approval=jsonb_build_object('revision',3,'approvedBy','owner','approvedAt','2026-12-07T18:00:00Z','content',content);
do $$ declare d uuid:='00000000-0000-0000-0000-000000000001'; owner uuid:='00000000-0000-0000-0000-000000000002'; a uuid:='00000000-0000-0000-0000-000000000003'; b uuid:='00000000-0000-0000-0000-000000000004'; j public.outreach_delivery_jobs%rowtype; begin
 if public.outreach_enqueue(d,3,owner,'123')<>2 then raise exception 'two jobs expected'; end if;
 if public.outreach_enqueue(d,3,owner,'123')<>0 then raise exception 'duplicate enqueue'; end if;
 begin update public.outreach_drafts set revision=4,status='draft',approval=null; raise exception 'edit was allowed'; exception when raise_exception then if sqlerrm<>'released outreach draft is immutable' then raise; end if; end;
 select * into j from public.outreach_claim(a,120);
 if j.platform<>'facebook' or j.attempt<>1 then raise exception 'first claim wrong'; end if;
 select * into j from public.outreach_claim(b,120);
 if j.platform<>'instagram' then raise exception 'second claim wrong'; end if;
 if exists(select 1 from public.outreach_claim(gen_random_uuid(),120)) then raise exception 'duplicate claim'; end if;
 if public.outreach_finish(d,'facebook',b,'published','fb') then raise exception 'wrong claim accepted'; end if;
 if not public.outreach_finish(d,'facebook',a,'published','fb') then raise exception 'finish failed'; end if;
 update public.outreach_delivery_jobs set lease_until=clock_timestamp()-interval '1 second' where platform='instagram';
 if public.outreach_finish(d,'instagram',b,'published','ig') then raise exception 'expired completion accepted'; end if;
 if exists(select 1 from public.outreach_claim(gen_random_uuid(),120)) then raise exception 'expired lease reclaimed'; end if;
 if (select status from public.outreach_delivery_jobs where platform='instagram')<>'needs_reconciliation' then raise exception 'expired lease not reconciled'; end if;
 if public.outreach_reconcile(d,'instagram','retry') then raise exception 'blind retry allowed'; end if;
 if not public.outreach_reconcile(d,'instagram','failed') then raise exception 'reconcile failed'; end if;
 if not public.outreach_reconcile(d,'instagram','retry') then raise exception 'retry failed'; end if;
 begin perform public.outreach_claim(b,120); raise exception 'reused claim accepted'; exception when unique_violation then null; end;
 b:=gen_random_uuid();
 select * into j from public.outreach_claim(b,120);
 if j.platform<>'instagram' or j.attempt<>2 then raise exception 'wrong retry'; end if;
 if not public.outreach_finish(d,'instagram',b,'published','ig') then raise exception 'retry finish failed'; end if;
 if public.outreach_reconcile(d,'facebook','retry') then raise exception 'published retry allowed'; end if;
 if (select count(*) from public.outreach_delivery_jobs where status='published')<>2 then raise exception 'final state wrong'; end if;
 if (select count(*) from public.outreach_delivery_events where status='sending')<>3 then raise exception 'claim audit wrong'; end if;
 begin delete from public.outreach_delivery_events; raise exception 'audit deletion allowed'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set role authenticated;
do $$ begin
 begin perform 1 from public.outreach_delivery_events; raise exception 'member audit read allowed'; exception when insufficient_privilege then null; end;
 begin perform 1 from public.outreach_delivery_jobs; raise exception 'member read allowed'; exception when insufficient_privilege then null; end;
 begin perform public.outreach_claim(gen_random_uuid(),120); raise exception 'member claim allowed'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set role anon;
do $$ begin
 begin perform public.outreach_reconcile(gen_random_uuid(),'facebook','retry'); raise exception 'anonymous reconcile allowed'; exception when insufficient_privilege then null; end;
end $$;
reset role;
select 'durable delivery queue checks passed' as result;
