import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read=(path)=>fs.readFileSync(path,"utf8");

test("Gatherings combines assigned sessions with the public ministry calendar",()=>{
 const page=read("app/events/page.tsx");
 assert.match(page,/login\?next=%2Fevents/);
 assert.match(page,/Your invitations/);
 assert.match(page,/study_session_participants/);
 assert.match(page,/Public gatherings/);
 assert.match(page,/Ministry Space/);
 assert.match(page,/Join L&F Live now|Open gathering/);
 assert.match(page,/Assigned gatherings could not be loaded/);
 assert.match(page,/We couldn’t load your assigned gatherings/);
});

test("scheduled sessions remain available to start shortly after their scheduled time",()=>{
 const page=read("app/admin/meetings/page.tsx");
 assert.match(page,/startGraceFloor = new Date\(now\.getTime\(\) - 4 \* 60 \* 60 \* 1000\)/);
 assert.match(page,/Ready to start/);
 assert.match(page,/Upcoming or ready to start/);
});

test("members can RSVP without receiving broad participant-table update access",()=>{
 const migration=read("supabase/migrations/20260929214000_study_session_rsvp.sql");
 const action=read("app/events/actions.ts");
 assert.match(migration,/rsvp_status/);
 assert.match(migration,/respond_to_study_session/);
 assert.match(migration,/security definer/);
 assert.match(migration,/where study_session_id = p_session_id[\s\S]*user_id = auth\.uid\(\)/);
 assert.match(migration,/grant execute on function public\.respond_to_study_session/);
 assert.doesNotMatch(migration,/create policy[\s\S]*for update[\s\S]*study_session_participants/i);
 assert.match(action,/supabase\.rpc\("respond_to_study_session"/);
 for(const status of ["going","maybe","declined"])assert.match(action,new RegExp(status));
});

test("Ministry Spaces expose the approved operating sections and personal gatherings",()=>{
 const page=read("app/ministries/[slug]/page.tsx");
 for(const section of ["Home","Updates","Gatherings","Resources","People"])assert.match(page,new RegExp(`>${section}<`));
 for(const id of ["home","updates","gatherings","resources","people"])assert.match(page,new RegExp(`id="${id}"`));
 assert.match(page,/No ministry updates are posted yet/);
 assert.match(page,/study_session_participants/);
 assert.match(page,/Assigned to you/);
 assert.match(page,/RSVP &amp; details/);
 assert.match(page,/Belonging is more than following a page/);
});

test("ending sessions remains separate from Daily Path release",()=>{
 const liveEnd=read("app/api/live/session/[sessionId]/end/route.ts");
 const actions=read("app/admin/studies/actions.ts");
 assert.doesNotMatch(liveEnd,/daily_path_released_at\s*:/);
 assert.match(actions,/export async function releaseDailyPath/);
 assert.match(actions,/export async function endStudySession/);
 const releaseBody=actions.slice(actions.indexOf("export async function releaseDailyPath"),actions.indexOf("export async function deleteStudy"));
 assert.match(releaseBody,/daily_path_released_at:now/);
 assert.doesNotMatch(releaseBody,/status:"completed"/);
 assert.doesNotMatch(releaseBody,/ended_at:now/);
});


test("published study pages do not expose unassigned live-session details or unreleased Daily Path cards",()=>{
 const page=read("app/studies/[id]/page.tsx");
 const migration=read("supabase/migrations/20260929223000_tighten_study_session_read_access.sql");
 assert.match(page,/study_session_participants/);
 assert.match(page,/Live access belongs to your assigned session/);
 assert.doesNotMatch(page,/google_meeting_uri/);
 assert.doesNotMatch(page,/7-Day Devotional Cards/);
 assert.match(page,/facilitator releases Daily Path/);
 assert.match(migration,/participants read assigned study sessions/);
 assert.match(migration,/sp\.user_id = auth\.uid\(\)/);
});


test("member study viewer never exposes facilitator presenter notes",()=>{
 const viewer=read("components/StudyViewer.tsx");
 assert.doesNotMatch(viewer,/Presenter mode/);
 assert.doesNotMatch(viewer,/Presenter note/);
 assert.doesNotMatch(viewer,/slide\.notes/);
});


test("live study invitations lead members to Gatherings instead of generic Home",()=>{
 const actions=read("app/admin/studies/actions.ts");
 const createBody=actions.slice(actions.indexOf("export async function createLiveSession"),actions.indexOf("async function assertSessionManager"));
 assert.match(createBody,/link:"\/events"/);
 assert.match(createBody,/push_status:"pending"/);
 const delivery=read("app/api/cron/push-delivery/route.ts");
 assert.match(delivery,/url: row.link \?\? undefined/);
 assert.doesNotMatch(createBody,/link:"\/dashboard"/);
});
