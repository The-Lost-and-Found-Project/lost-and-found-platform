import test from "node:test";
import assert from "node:assert/strict";
import { bimahHomeHref,bimahScriptureHref,bimahStudyHref } from "../lib/bimah-links.ts";
function destination(href) {
  const link=new URL(href,"https://app.lostandfoundproject.org");
  assert.equal(link.pathname,"/auth/emmaus");
  return new URL(link.searchParams.get("next"),"https://emmaus.lostandfoundproject.org");
}
test("Bimah shortcuts preserve Home, exact verse and full passage as separate destinations",()=>{
 assert.equal(destination(bimahHomeHref()).pathname,"/study");
 const verse=destination(bimahScriptureHref("Luke 15:11"));
 assert.equal(verse.pathname,"/study/bible");
 assert.deepEqual(Object.fromEntries(verse.searchParams),{book:"Luke",chapter:"15",verse:"11"});
 const passage=destination(bimahStudyHref("Luke 15:11–32"));
 assert.equal(passage.pathname,"/study/emmaus");
 assert.deepEqual(Object.fromEntries(passage.searchParams),{book:"Luke",chapter:"15",verse:"11",endVerse:"32"});
 assert.equal(bimahScriptureHref("not a Bible passage"),null);
});
