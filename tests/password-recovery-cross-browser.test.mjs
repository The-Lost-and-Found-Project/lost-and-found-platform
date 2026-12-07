import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const page=readFileSync("app/recover-account/page.tsx","utf8");
const template=readFileSync("docs/auth/recovery-email-template.html","utf8");
const legacy=readFileSync("app/auth/recovery/route.ts","utf8");
const forgot=readFileSync("app/forgot-password/page.tsx","utf8");
test("recovery email supports fragment link and manual one-time code",()=>{
 assert.match(template,/https:\/\/app\.lostandfoundproject\.org\/recover-account#token_hash=\{\{ \.TokenHash \}\}/);
 assert.match(template,/\{\{ \.Token \}\}/);
 assert.doesNotMatch(template,/ConfirmationURL/);
});
test("recovery is verified only on explicit form submission",()=>{
 const effect=page.slice(page.indexOf("useEffect(() =>"),page.indexOf("async function verify"));
 assert.doesNotMatch(effect,/verifyOtp|exchangeCodeForSession/);
 assert.match(effect,/replaceState/);
 assert.match(page,/onSubmit=\{verify\}/);
 assert.match(page,/verifyOtp\(\{ token_hash: tokenHash, type: "recovery" \}\)/);
 assert.match(page,/verifyOtp\(\{ email: email\.trim\(\), token: code\.trim\(\), type: "recovery" \}\)/);
});
test("failed verification cannot navigate using existing auth session",()=>{
 assert.match(page,/if \(result\.error \|\| !result\.data\.session \|\| !result\.data\.user\)/);
 assert.ok(page.indexOf("if (result.error")<page.indexOf('window.location.replace("/reset-password")'));
});
test("legacy recovery remains supported and explains missing verifier",()=>{
 assert.match(legacy,/exchangeCodeForSession\(code\)/);
 assert.match(legacy,/pkce_code_verifier_not_found/);
 assert.match(forgot,/original browser recovery session was not found/);
 assert.match(forgot,/href="\/recover-account"/);
});
