import { RECAP_FIELDS } from "./recap-policy.mjs";

export const RECAP_SOURCE_PAGE_SIZE = 50;

/** Rows arrive newest-first with an ID tie-break; bring retained ones back into meeting order.
 * The extra row signals earlier material without exposing or storing it.
 * @template T
 * @param {T[]|null|undefined} rows
 */
export function boundedSharedRecapSources(rows) {
  return {
    sources: (rows ?? []).slice(0, RECAP_SOURCE_PAGE_SIZE).reverse(),
    moreAvailable: (rows?.length ?? 0) > RECAP_SOURCE_PAGE_SIZE,
  };
}

const SOURCE_FIELDS = Object.freeze({
  scripture: "scripture",
  announcement: "highlights",
  question: "discussion",
  resource: "resources",
});
const labels = {
  scripture: "Scripture shared",
  highlights: "Teaching highlights and announcements",
  discussion: "Discussion prompts shared (not a transcript)",
  resources: "Shared resources",
  application: "Putting Scripture into practice",
  nextSteps: "Next steps",
};

/** Convert explicitly public meeting materials into a factual, non-AI recap draft.
 * The caller must first enforce meeting/host/published-source authorization.
 * @param {Array<{post_type?: string|null,title?: string|null,body?: string|null,scripture_reference?: string|null}>} sources
 */
export function buildSharedRecap(sources) {
  const content = Object.fromEntries(Object.keys(RECAP_FIELDS).map(key => [key, ""]));
  const seen = new Set();
  let included = 0, omitted = 0;
  for (const source of sources) {
    if (!source || !Object.hasOwn(SOURCE_FIELDS, source.post_type ?? "")) continue;
    const key = SOURCE_FIELDS[source.post_type];
    const block = [...new Set([source.scripture_reference, source.title, source.body]
      .filter(value => typeof value === "string" && value.trim())
      .map(value => value.trim()))].join("\n");
    if (!block || seen.has(key + "\n" + block)) continue;
    seen.add(key + "\n" + block);
    const next = [content[key], block].filter(Boolean).join("\n\n");
    if (next.length > RECAP_FIELDS[key]) { omitted++; continue; }
    content[key] = next;
    included++;
  }
  return { content, included, omitted };
}

/** @param {ReturnType<typeof buildSharedRecap>} draft */
export function formatLegacySharedRecap(draft) {
  const sections = [];
  let omittedSections = 0;
  for (const [key, label] of Object.entries(labels)) {
    if (!draft.content[key]) continue;
    const entry = label + "\n" + draft.content[key];
    if ([...sections, entry].join("\n\n").length <= 12000) sections.push(entry);
    else omittedSections++;
  }
  return { body: sections.join("\n\n"), omitted: draft.omitted + omittedSections };
}
