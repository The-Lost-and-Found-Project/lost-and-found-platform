// Run only on a new, disposable local DB explicitly named lfp_retention_fixture.
// This runner verifies real independent sessions; the embedded unit test cannot.
import {spawn,spawnSync} from 'node:child_process';
import {once} from 'node:events';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const input=process.env.LFP_RETENTION_DISPOSABLE_DB_URL;
const url=new URL(input??'postgresql://invalid.invalid');
if (!['postgresql:','postgres:'].includes(url.protocol)||
    !['127.0.0.1','localhost','[::1]'].includes(url.hostname)||
    url.pathname!=='/lfp_retention_fixture'||url.search||url.hash||
    process.env.LFP_RETENTION_DISPOSABLE!=='yes') throw Error('Use a new explicitly designated loopback fixture database.');
const args=['-X','-qAt','-v','ON_ERROR_STOP=1','--dbname',input];
const env={...process.env,PGCONNECT_TIMEOUT:'4',PGOPTIONS:'-c statement_timeout=5000 -c application_name=lfp-retention-fixture'};
function sql(source) {
 const r=spawnSync('psql',args,{input:source,encoding:'utf8',timeout:7000,env});
 if(r.error||r.status!==0)throw Error('Disposable fixture SQL did not complete: '+(r.stderr??'').slice(-480));
 return r.stdout.trim();
}
assert.equal(sql("select count(*) from pg_roles where rolname in ('service_role','anon','authenticated');"),'3','requires existing disposable runner roles');
assert.equal(sql(`select current_database()||':'||(select count(*) from pg_tables where schemaname='public');`),'lfp_retention_fixture:0','requires a clean disposable DB');
sql(`
-- Supabase's local cluster already owns these cluster-wide roles. Do not
-- create or change roles in the cluster from a throwaway database.
create table public.study_sessions(id text primary key,live_ended_at timestamptz);
create table public.study_session_room_chat(id int primary key,session_id text,created_at timestamptz);
create table public.study_session_direct_contact(id int primary key,session_id text,created_at timestamptz);
create table public.study_session_recaps(session_id text primary key,status text,updated_at timestamptz);
create table public.notifications(id int primary key,type text,link text);
grant select on public.study_session_room_chat,public.study_session_direct_contact,public.study_sessions to service_role;
insert into public.study_sessions values ('locked-draft',now()-interval '120 days'),('locked-meeting',now()-interval '120 days'),('normal',now()-interval '120 days');
insert into public.study_session_recaps select id,'draft',now()-interval '110 days' from public.study_sessions;
insert into public.notifications values
 (1,'live_meeting_recap','/account/meeting-history?session=locked-draft'),
 (2,'live_meeting_recap','/account/meeting-history?session=locked-meeting'),
 (3,'live_meeting_recap','/account/meeting-history?session=normal');
`+readFileSync(new URL('./candidate.sql',import.meta.url),'utf8'));
let err='',out='';
const a=spawn('psql',args,{env,stdio:['pipe','pipe','pipe']});
const done=once(a,'exit');
let ready;
const locked=new Promise((resolve,reject)=>{
 ready=setTimeout(()=>reject(Error('Fixture editor never acquired its row locks')),5000);
 a.stdout.setEncoding('utf8').on('data',chunk=>{out+=chunk;if(out.includes('locks-held')){clearTimeout(ready);resolve()}});
 a.stderr.setEncoding('utf8').on('data',chunk=>{err+=chunk});
 a.on('error',reject);
});
a.stdin.write(`begin;
update public.study_session_recaps set status='published',updated_at=now() where session_id='locked-draft';
update public.study_sessions set live_ended_at=null where id='locked-meeting';
select 'locks-held';
`);
try {
 await locked;
 const first=JSON.parse(sql("set role service_role; select public.purge_live_communication_after_retention();"));
 assert.equal(first.draftRecapsDeleted,1);
 assert.equal(first.staleRecapNotificationsDeleted,1);
 a.stdin.end('commit;\n');
 const [exit]=await done;
 assert.equal(exit,0,err);
 const second=JSON.parse(sql("set role service_role; select public.purge_live_communication_after_retention();"));
 assert.equal(second.draftRecapsDeleted,0);
 assert.equal(second.staleRecapNotificationsDeleted,0);
 assert.equal(sql("select string_agg(session_id||':'||status,',' order by session_id) from public.study_session_recaps;"),'locked-draft:published,locked-meeting:draft');
 assert.equal(sql("select string_agg(id::text,',' order by id) from public.notifications;"),'1,2');
 console.log('PASS native independent sessions: editing and reopening preserve drafts/notices while unrelated old material can be removed.');
} finally {
 clearTimeout(ready);
 if(a.exitCode===null){a.stdin.end();a.kill('SIGTERM');}
}
