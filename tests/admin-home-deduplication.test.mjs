import assert from "node:assert/strict";
import fs from "node:fs";

const frame = fs.readFileSync("components/AppFrame.tsx", "utf8");
const page = fs.readFileSync("app/admin/page.tsx", "utf8");
const command = fs.readFileSync("components/AdminCommandCenter.tsx", "utf8");

assert.match(frame, /if\(admin\|\|focused\|\|emmausAuth\)return/);
assert.doesNotMatch(page, /Administration Center/);
assert.doesNotMatch(page, /AdminStat/);
assert.match(command, /Needs attention/);
assert.match(command, /Visitor prayer submissions/);
assert.match(command, /href:\s*"\/admin\/prayer-care"/);
assert.match(command, /Notification delivery issues/);
console.log("admin home de-duplication: ok");
