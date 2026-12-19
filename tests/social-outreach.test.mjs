import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { MINISTRY_PAGE_ID, MINISTRY_INSTAGRAM_USERNAME, ORGANIC_PUBLISHING_SCOPES, verifyMinistryAssets, missingOrganicScopes, validateOutreachCaptions } from "../lib/social-outreach/policy.mjs";

const fixture = { pageId: MINISTRY_PAGE_ID, instagramId: "1234567890", expectedInstagramId: "1234567890", instagramUsername: MINISTRY_INSTAGRAM_USERNAME };

test("identity verification accepts only the configured ministry pair", () => {
  assert.deepEqual(verifyMinistryAssets(fixture), { ok: true });
  for (const changes of [
    { pageId: "425534304135759" },
    { instagramUsername: "dodson_chad" },
    { instagramId: "999" },
    { expectedInstagramId: undefined },
    { expectedInstagramId: "not-a-number", instagramId: "not-a-number" },
    { instagramUsername: undefined },
  ]) assert.equal(verifyMinistryAssets({ ...fixture, ...changes }).ok, false);
  assert.equal(verifyMinistryAssets().ok, false);
});

test("organic scopes do not grant ads or messaging; incomplete grants fail validation", () => {
  assert.deepEqual(missingOrganicScopes(ORGANIC_PUBLISHING_SCOPES), []);
  assert.deepEqual(missingOrganicScopes(["pages_show_list"]), ORGANIC_PUBLISHING_SCOPES.slice(1));
  assert.equal(missingOrganicScopes().length, ORGANIC_PUBLISHING_SCOPES.length);
  assert.equal(ORGANIC_PUBLISHING_SCOPES.some(scope => /ads|messaging|comments/.test(scope)), false);
});

test("caption checks cover both destinations, empty input and length boundaries", () => {
  const base = { facebook: true, instagram: true, facebookCaption: "Scripture", instagramCaption: "Encouragement" };
  assert.equal(validateOutreachCaptions(base).ok, true);
  assert.equal(validateOutreachCaptions({ ...base, facebook: false, instagram: false }).ok, false);
  assert.equal(validateOutreachCaptions({ ...base, facebookCaption: " " }).ok, false);
  assert.equal(validateOutreachCaptions({ ...base, instagramCaption: "x".repeat(2200) }).ok, true);
  assert.equal(validateOutreachCaptions({ ...base, instagramCaption: "x".repeat(2201) }).ok, false);
  assert.equal(validateOutreachCaptions({ ...base, instagram: false, instagramCaption: "" }).ok, true);
  assert.equal(validateOutreachCaptions({ ...base, facebook: false, facebookCaption: "" }).ok, true);
});

test("outreach route uses server-side active effective admin guard", async () => {
  const page = await readFile("app/admin/outreach/page.tsx", "utf8");
  assert.match(page, /auth\.getUser\(\)/);
  assert.match(page, /if \(!user\) redirect\(/);
  assert.match(page, /profile\?\.is_active !== true/);
  assert.match(page, /getEffectiveRole\(profile\.role, profile\.preview_role\) !== "admin"/);
  assert.match(page, /redirect\("\/dashboard"\)/);
});

test("both admin menus link to outreach and composer stays manual", async () => {
  for (const path of ["components/AdminSectionNav.tsx", "components/AdminHeaderActions.tsx"]) {
    const nav = await readFile(path, "utf8");
    assert.match(nav, /href: "\/admin\/outreach"/);
  }
  const composer = await readFile("components/SocialOutreachComposer.tsx", "utf8");
  assert.match(composer, /Manual handoff only/);
  assert.match(composer, /navigator\.clipboard\.writeText/);
  assert.doesNotMatch(composer, /\bfetch\s*\(|graph\.facebook\.com|access_token/);
});
