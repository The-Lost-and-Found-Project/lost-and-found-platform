import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read=(path)=>fs.readFileSync(path,"utf8");

test("both sign-in doors expose password recovery while preserving destination",()=>{
 const login=read("app/login/page.tsx");
 const emmaus=read("app/emmaus/login/page.tsx");
 assert.match(login,/Forgot password\?/);
 assert.match(login,/\/forgot-password\?next=/);
 assert.match(emmaus,/Forgot password\?/);
 assert.match(emmaus,/\/forgot-password\?next=/);
 assert.match(emmaus,/\/auth\/emmaus\?next=/);
});

test("password recovery uses the fragment-token verifier and separate signup callback",()=>{
 const forgot=read("app/forgot-password/page.tsx");
 const recovery=read("app/recover-account/page.tsx");
 const confirmation=read("app/auth/confirm/route.ts");
 assert.match(forgot,/resetPasswordForEmail/);
 assert.match(forgot,/\/recover-account/);
 assert.match(recovery,/verifyOtp\(\{ token_hash: tokenHash, type: "recovery" \}\)/);
 assert.match(recovery,/verifyOtp\(\{ email: email\.trim\(\), token: code\.trim\(\), type: "recovery" \}\)/);
 assert.doesNotMatch(confirmation,/send-welcome-email/);
});

test("reset completion updates the canonical password and returns to a safe destination",()=>{
 const reset=read("app/reset-password/page.tsx");
 assert.match(reset,/updateUser\(\{password\}\)/);
 assert.match(reset,/minLength=\{10\}/);
 assert.match(reset,/window\.location\.replace\(safeNext\(\)\)/);
 assert.match(reset,/startsWith\("\/"\)/);
 assert.match(reset,/startsWith\("\/\/"\)/);
});

test("signed-in account reset also uses the dedicated recovery callback",()=>{
 const account=read("components/AccountClient.tsx");
 assert.match(account,/resetPasswordForEmail/);
 assert.match(account,/\/auth\/recovery\?next=/);
 assert.match(account,/\/reset-password\?next=%2Faccount/);
});
