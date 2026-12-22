import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

// Next resolves extensionless imports; plain Node needs help.
registerHooks({ resolve(specifier, context, next) {
  try { return next(specifier, context); } catch (error) { if (specifier.startsWith(".")) return next(`${specifier}.ts`, context); throw error; }
} });
const { getBibleChapter } = await import("../lib/emmaus/bible/provider.ts");

test("NLT chapters split into verses at API.Bible's [number] markers", async (t) => {
  const { fetch } = globalThis, key = process.env.API_BIBLE_KEY;
  t.after(() => { globalThis.fetch = fetch; if (key === undefined) delete process.env.API_BIBLE_KEY; else process.env.API_BIBLE_KEY = key; });
  process.env.API_BIBLE_KEY = "test";
  // Placeholder words, not Scripture.
  globalThis.fetch = async (url) => ({ ok: true, json: async () => {
    const path = new URL(url).pathname;
    if (path.endsWith("/bibles")) return { data: [{ id: "x", abbreviation: "NLT", name: "New Living Translation" }] };
    if (path.endsWith("/books")) return { data: [{ id: "LUK", name: "Luke" }] };
    return { data: { content: "[1] Sample one. [2] Sample two." } };
  } });
  const { verses } = await getBibleChapter({ translation: "NLT", book: "Luke", chapter: 15 });
  assert.deepEqual(verses.map(({ number, text }) => [number, text]), [[1, "Sample one."], [2, "Sample two."]]);
});
