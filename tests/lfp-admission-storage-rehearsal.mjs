import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

// Run only against a disposable PGlite database with fictional identities.
const pgliteModule = process.env.LFP_PGLITE_MODULE;
if (!pgliteModule) throw new Error("Point LFP_PGLITE_MODULE at a local PGlite module.");
const {PGlite} = await import(pathToFileURL(pgliteModule));
const db = new PGlite();
const adult = "00000000-0000-4000-8000-000000000001";
const other = "00000000-0000-4000-8000-000000000002";
const table = "public.lfp_adult_admission_receipts";
const version = "lfp-member-18-v1";
const insert = (id=adult, policy=version, basis="adult-self-attested") =>
  db.query(`insert into ${table}(user_id,policy_version,admission_basis) values ($1,$2,$3)`,[id,policy,basis]);
const count = async () => Number((await db.query(`select count(*) from ${table}`)).rows[0].count);
try {
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls; create schema auth;
    create table auth.users(id uuid primary key); insert into auth.users values ('${adult}'),('${other}');
    create table public.membership_canary(user_id uuid primary key references auth.users(id),kind text not null);
    insert into public.membership_canary values ('${other}','untouched-existing-participant');
    create table public.signup_canary(id uuid primary key references auth.users(id),source text not null);
    insert into public.signup_canary values ('${other}','shared-identity');
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;`);
  await db.exec(readFileSync(new URL("../docs/lfp-admission-storage-candidate.sql",import.meta.url),"utf8"));
  assert.equal(await count(),0);
  const reviewSql=readFileSync(new URL("../supabase/release/lfp_admission_receipts_postflight.sql",import.meta.url),"utf8");
  const {rows: [checks]}=await db.query(reviewSql);
  assert.equal(Object.keys(checks).length,6);
  assert.ok(Object.values(checks).every(v=>v===true));
  await db.exec("create publication fixture_schema_all for tables in schema public");
  const {rows: [published]}=await db.query(reviewSql);
  assert.equal(published.not_published,false);
  await db.exec("drop publication fixture_schema_all");
  for (const role of ["anon","authenticated"]) {
    await db.exec("set role " + role);
    await assert.rejects(() => count(), e => e.code === "42501");
    await assert.rejects(() => insert(), e => e.code === "42501");
    await db.exec("reset role");
  }
  await db.exec("set role service_role");
  await insert();
  assert.equal(await count(),1);
  await assert.rejects(() => insert(), e => e.code === "23505");
  await assert.rejects(() => insert(other,"bimah-v1"), e => e.code === "23514");
  await assert.rejects(() => insert(other,version,"declined"), e => e.code === "23514");
  await assert.rejects(() => insert("00000000-0000-4000-8000-000000000003"), e => e.code === "23503");
  await assert.rejects(() => db.query(`update ${table} set admission_basis = 'existing-membership-reviewed'`), e => e.code === "42501");
  await assert.rejects(() => db.query(`delete from ${table}`), e => e.code === "42501");
  await assert.rejects(() => db.exec(`truncate ${table}`), e => e.code === "42501");
  const cols = await db.query("select column_name from information_schema.columns where table_schema='public' and table_name='lfp_adult_admission_receipts' order by ordinal_position");
  assert.deepEqual(cols.rows.map(row=>row.column_name),["user_id","policy_version","admission_basis","recorded_at"]);
  await db.exec("reset role");
  await db.query("delete from auth.users where id=$1",[adult]);
  assert.equal(await count(),0);
  assert.equal(Number((await db.query("select count(*) from auth.users")).rows[0].count),1);
  assert.deepEqual((await db.query("select * from public.membership_canary")).rows,
    [{user_id:other,kind:"untouched-existing-participant"}]);
  assert.deepEqual((await db.query("select * from public.signup_canary")).rows,
    [{id:other,source:"shared-identity"}]);
  console.log("PASS: restrictive grants despite broad defaults, publication check, no backfill, role and identity boundaries, deletion cascade, and existing-row preservation.");
} finally {
  await db.close();
}
