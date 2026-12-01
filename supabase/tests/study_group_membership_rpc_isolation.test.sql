begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

select ok(not has_function_privilege('anon',
  'public.is_active_administered_study_group_member(uuid,uuid)','EXECUTE'),
  'anonymous users cannot call the membership helper');
select ok(has_function_privilege('authenticated',
  'public.is_active_administered_study_group_member(uuid,uuid)','EXECUTE'),
  'signed-in app users retain access to the caller-bound helper');
select ok(not (select prosecdef from pg_proc
  where oid='public.is_active_administered_study_group_member(uuid,uuid)'::regprocedure),
  'public helper runs with invoker rights');
select ok(position('uid = (select auth.uid())' in pg_get_functiondef(
  'public.is_active_administered_study_group_member(uuid,uuid)'::regprocedure)) > 0,
  'public helper binds membership checks to the signed-in user');
select ok(not has_function_privilege('anon',
  'study_security.is_active_administered_study_group_member(uuid,uuid)','EXECUTE'),
  'anonymous users cannot execute the policy-only membership helper');
select ok(has_function_privilege('authenticated',
  'study_security.is_active_administered_study_group_member(uuid,uuid)','EXECUTE'),
  'RLS can execute the policy-only helper for response authors');

select * from finish();
rollback;
