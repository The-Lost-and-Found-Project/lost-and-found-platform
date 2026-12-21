import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { createRequire } from "node:module";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

const nodeRequire = createRequire(import.meta.url);
const fixtures = ["/social-privacy", "/data-deletion"];
function renderRoute(path,effectiveDate=null) {
  let component;
  function load(relativePath) {
    const original = readFileSync(new URL(relativePath, import.meta.url), "utf8");
    const exports = {};
    const compiled = ts.transpileModule(original, { compilerOptions: {
      module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX,
    }}).outputText;
    runInNewContext(compiled, { exports,
      fetch: () => { throw new Error("Privacy page cannot make a provider request"); },
      require(name) {
        if (name === "../../components/SocialPrivacyPage") return component;
        if (name === "@/lib/lfp-privacy-publication.mjs") return {approvedLfpPrivacyDate:()=>effectiveDate};
        assert.equal(name,"react/jsx-runtime");
        return nodeRequire(name);
      },
    });
    return exports;
  }
  component = load("../components/SocialPrivacyPage.tsx");
  const page = load("../app" + path + "/page.tsx");
  return { html: () => renderToStaticMarkup(createElement(page.default)), metadata: page.metadata };
}

for (const path of fixtures) {
  test(path + " renders accessible contact and reciprocal policy navigation without network", () => {
    const { html, metadata } = renderRoute(path);
    const markup = html();
    assert.ok(metadata.title);
    assert.match(markup, /<main[^>]*>/);
    assert.equal((markup.match(/<h1\b/g) ?? []).length,1);
    assert.match(markup, /href="mailto:info@lostandfoundproject.org"/);
    const otherPath = path === fixtures[0] ? fixtures[1] : fixtures[0];
    assert.ok(markup.includes('href="' + otherPath + '"'));
    assert.doesNotMatch(markup,/<(?:script|iframe|form|input)\b/i);
    assert.match(markup,path === fixtures[0] ? /Direct publishing from the workspace is not enabled/ : /does not automatically remove outreach drafts/);
  });
}

test("public disclosures keep direct posting and deletion actions out of the pages", () => {
  const notice = renderRoute("/social-privacy").html();
  const instructions = renderRoute("/data-deletion").html();
  assert.match(notice,/does not cover every part of our ministry app/);
  assert.match(instructions,/href="\/account"/);
  assert.doesNotMatch(instructions,/\/api\/account\/delete-self/);
});

test("existing disclosure pages link to the full notice only once published",()=>{
  for (const path of fixtures){
    assert.doesNotMatch(renderRoute(path).html(),/href="\/privacy"/);
    assert.match(renderRoute(path,"2026-12-19").html(),/href="\/privacy"/);
  }
});

test("deletion instructions separate a Meta-only request from deleting the shared sign-in",()=>{
  const page=renderRoute("/data-deletion").html();
  assert.match(page,/you could lose access there/);
  assert.match(page,/Facebook- or Instagram-only request/);
  assert.match(page,/keeping your sign-in, email us instead/);
  assert.doesNotMatch(page,/\/api\/account\/delete-self/);
});
