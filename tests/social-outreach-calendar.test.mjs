import test from "node:test";
import assert from "node:assert/strict";
import {outreachDateKey,outreachMonthDays} from "../lib/social-outreach/calendar.mjs";
test("calendar groups UTC instants by ministry Eastern date including DST",()=>{
 assert.equal(outreachDateKey("2026-12-08T02:00:00Z","America/New_York"),"2026-12-07");
 assert.equal(outreachDateKey("2026-07-08T03:59:00Z","America/New_York"),"2026-07-07");
 assert.equal(outreachDateKey("2026-07-08T04:00:00Z","America/New_York"),"2026-07-08");
 assert.equal(outreachDateKey(null,"America/New_York"),null);
});
test("calendar handles month starts and leap years",()=>{
 assert.deepEqual(outreachMonthDays(2026,12).slice(0,3),[null,null,"2026-12-01"]);
 assert.equal(outreachMonthDays(2028,2).at(-1),"2028-02-29");
 assert.equal(outreachMonthDays(2027,2).at(-1),"2027-02-28");
 assert.throws(()=>outreachMonthDays(2026,13));
});
