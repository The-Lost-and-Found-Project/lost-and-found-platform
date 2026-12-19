import { artworkOutreachAllowed, outreachAllowed } from "../lib/social-outreach/access.mjs";
import assert from "node:assert/strict";
import { test } from "node:test";
import { isAgePilotIntakeOpen, mayUseAgePilotIntake, selectedArtworkAgePilotIds } from "../lib/account/lfp-age-pilot-scope.mjs";

const ids = Array.from({length:3},(_,i)=>`00000000-0000-4000-8000-00000000000${i+1}`);
const [first,second,third]=ids;
const scopes={
  LFP_ARTWORK_AGE_PILOT_ENABLED:"true", LFP_AGE_CONFIRMATION_INTAKE_ENABLED:"true",
  LFP_ARTWORK_AGE_PILOT_USER_IDS:`${first},${second}`,
  LFP_OUTREACH_ARTWORK_ENABLED:"pilot", LFP_OUTREACH_PILOT_USER_IDS:`${first},${second}`,
};
const user=id=>({id,email_confirmed_at:"yes"});
test("only both exact verified participants have access in the isolated artwork pilot",()=>{
  assert.deepEqual(selectedArtworkAgePilotIds(scopes),[first,second]);
  assert.equal(mayUseAgePilotIntake(user(first),scopes),true);
  assert.equal(mayUseAgePilotIntake(user(second),scopes),true);
  assert.equal(mayUseAgePilotIntake(user(third),{...scopes,LFP_OUTREACH_PILOT_USER_IDS:ids.join(",")}),false);
  assert.equal(mayUseAgePilotIntake(user(second),{...scopes,LFP_OUTREACH_PILOT_USER_IDS:first}),false);
  assert.equal(mayUseAgePilotIntake(user(first),{...scopes,LFP_OUTREACH_ARTWORK_ENABLED:"true"}),false);
  assert.equal(mayUseAgePilotIntake({...user(first),is_anonymous:true},scopes),false);
  assert.equal(mayUseAgePilotIntake({id:first},scopes),false);
});
test("duplicate, malformed, excessive or missing pilot scope admits nobody",()=>{
  for(const invalid of [`${first},${first}`,`${first},${second},${third}`,`${first},bad`,"",undefined]){
    const env={...scopes,LFP_ARTWORK_AGE_PILOT_USER_IDS:invalid};
    assert.equal(isAgePilotIntakeOpen(env),false);
    assert.equal(mayUseAgePilotIntake(user(first),env),false);
  }
});

test("separate artwork allowlist does not expose the outreach-draft queue",()=>{
  const env={...scopes,LFP_OUTREACH_PILOT_USER_IDS:first,LFP_OUTREACH_ARTWORK_PILOT_USER_IDS:`${first},${second}`};
  assert.equal(artworkOutreachAllowed(user(second),env),true);
  assert.equal(outreachAllowed("pilot",user(second),env.LFP_OUTREACH_PILOT_USER_IDS),false);
  assert.equal(mayUseAgePilotIntake(user(second),env),true);
  assert.equal(artworkOutreachAllowed(user(third),env),false);
  assert.equal(artworkOutreachAllowed(user(first),{...env,LFP_OUTREACH_ARTWORK_PILOT_USER_IDS:""}),false);
  assert.equal(artworkOutreachAllowed(user(first),{...env,LFP_OUTREACH_ARTWORK_ENABLED:"true"}),false);
});
