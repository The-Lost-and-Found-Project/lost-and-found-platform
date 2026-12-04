import assert from "node:assert/strict";
import fs from "node:fs";

const admin = fs.readFileSync("app/admin/page.tsx", "utf8");
const adminHeader = fs.readFileSync("components/AdminHeaderActions.tsx", "utf8");
assert.match(admin, /select\("full_name, role, preview_role, is_active"\)/);
assert.match(admin, /profile\?\.is_active !== true \|\| effectiveRole !== "admin"/);
assert.match(adminHeader, /href="\/dashboard"[^>]*>Member site<\/Link>/);
console.log("admin command center active guard: ok");
