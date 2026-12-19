-- Read-only; run after separately authorized schema installation with both flags off.
-- No account records, receipt rows, or credentials are selected.
select
  c.relrowsecurity as row_security_enabled,
  not exists (select 1 from pg_policy p where p.polrelid = c.oid) as no_client_policies,
  not exists (
    select 1 from pg_publication p
    where p.puballtables
       or exists (select 1 from pg_publication_rel pr where pr.prpubid=p.oid and pr.prrelid=c.oid)
       or exists (select 1 from pg_publication_namespace pn where pn.pnpubid=p.oid and pn.pnnspid=c.relnamespace)
  ) as not_published,
  not exists (
    select 1 from unnest(array['anon','authenticated']) as r(role_name)
    cross join unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER','MAINTAIN']) as k(privilege_name)
    where has_table_privilege(r.role_name,c.oid,k.privilege_name)
  ) and not exists (
    select 1 from unnest(array['anon','authenticated']) as r(role_name)
    cross join unnest(array['SELECT','INSERT','UPDATE','REFERENCES']) as k(privilege_name)
    where has_any_column_privilege(r.role_name,c.oid,k.privilege_name)
  ) as client_roles_denied,
  has_table_privilege('service_role',c.oid,'SELECT')
    and has_table_privilege('service_role',c.oid,'INSERT')
    and not exists (
      select 1 from unnest(array['UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER','MAINTAIN']) as k(privilege_name)
      where has_table_privilege('service_role',c.oid,k.privilege_name)
    ) as backend_can_read_and_append_only,
  exists (
    select 1 from pg_constraint fk
    where fk.conrelid=c.oid and fk.contype='f' and fk.confrelid='auth.users'::regclass and fk.confdeltype='c'
  ) as identity_delete_cascades
from pg_class c where c.oid=to_regclass('public.lfp_adult_admission_receipts');
-- Expect one row, all columns TRUE. No row means the table was not installed.
