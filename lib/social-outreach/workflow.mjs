import { validateOutreachCaptions } from "./policy.mjs";
import { validDraftArtwork } from "./artwork-library.mjs";
import { validMediaManifest, snapshotMedia } from "./media.mjs";

// Domain model only. The server must supply authenticated actor identity, role,
// clock, current persisted revision and verified destination configuration.
// Never treat client-supplied approval records as authorization to publish.
export const OUTREACH_CATEGORIES = Object.freeze([
  "Scripture & encouragement", "Biblical teaching", "Prayer encouragement",
  "Marriage & relationships", "Public ministry announcement", "Bimah resources",
]);

function reject(reason) { return { ok: false, reason }; }
function isActor(actor) {
  return actor?.active === true && actor?.effectiveRole === "admin" &&
    typeof actor.id === "string" && actor.id.trim() !== "";
}
function iso(value) {
  return typeof value === "string" && Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString() === value;
}
// Manual review reference only: never fetch this URL or treat it as approved media.
export function validDesignReference(value) {
  return value === "" || (typeof value === "string" && (
    /^https:\/\/canva\.link\/[a-zA-Z0-9]{8,64}$/.test(value) ||
    /^https:\/\/www\.canva\.com\/design\/[a-zA-Z0-9_-]{8,32}\/[a-zA-Z0-9_-]{8,80}\/(?:view|edit)$/.test(value)
  ));
}
function validContent(content) {
  if (!content || !OUTREACH_CATEGORIES.includes(content.category)) return false;
  if (typeof content.facebook !== "boolean" || typeof content.instagram !== "boolean") return false;
  if (typeof content.facebookCaption !== "string" || typeof content.instagramCaption !== "string") return false;
  if (content.facebookCaption.length > 63000 || content.instagramCaption.length > 2200) return false;
  if (content.scheduledAt !== null && !iso(content.scheduledAt)) return false;
  if (content.artwork !== undefined && !validDraftArtwork(content.artwork)) return false;
  if (content.designReference !== undefined && !validDesignReference(content.designReference)) return false;
  if (content.media !== undefined && !validMediaManifest(content.media)) return false;
  return true;
}
function snapshot(content) {
  return {
    category: content.category,
    facebook: content.facebook,
    instagram: content.instagram,
    facebookCaption: content.facebookCaption,
    instagramCaption: content.instagramCaption,
    scheduledAt: content.scheduledAt,
    ...(content.artwork === undefined ? {} : { artwork: { id: content.artwork.id, sha256: content.artwork.sha256 } }),
    ...(content.designReference === undefined ? {} : { designReference: content.designReference }),
    ...(content.media === undefined ? {} : { media: snapshotMedia(content.media) }),
  };
}
function validForReview(content, now) {
  return validateOutreachCaptions(content).ok &&
    (content.scheduledAt === null || Date.parse(content.scheduledAt) > Date.parse(now));
}
function validRecord(record) {
  return record && typeof record.id === "string" && record.id.length > 0 &&
    Number.isSafeInteger(record.revision) && record.revision > 0 &&
    ["draft", "in_review", "approved", "changes_requested"].includes(record.status) &&
    validContent(record.content);
}

export function createOutreachDraft({ id, content, actor, now } = {}) {
  if (!isActor(actor)) return reject("forbidden");
  if (typeof id !== "string" || !id.trim() || !iso(now) || !validContent(content)) return reject("invalid_draft");
  return { ok: true, record: { id, revision: 1, status: "draft", content: snapshot(content), createdBy: actor.id, updatedBy: actor.id, updatedAt: now, approval: null } };
}

export function transitionOutreachDraft({ record, expectedRevision, action, content, actor, now } = {}) {
  if (!isActor(actor)) return reject("forbidden");
  if (!validRecord(record) || !iso(now) || record.revision >= Number.MAX_SAFE_INTEGER) return reject("invalid_record");
  if (expectedRevision !== record.revision) return reject("stale_revision");
  const next = { ...record, content: snapshot(record.content), revision: record.revision + 1, updatedAt: now, updatedBy: actor.id };
  switch (action) {
    case "edit":
      if (!validContent(content)) return reject("invalid_content");
      next.content = snapshot(content);
      next.status = "draft";
      next.approval = null;
      break;
    case "submit":
      if (!["draft", "changes_requested"].includes(record.status)) return reject("invalid_transition");
      if (!validForReview(record.content, now)) return reject("not_ready");
      next.status = "in_review";
      next.approval = null;
      break;
    case "approve":
      if (actor.canApprove !== true) return reject("approval_forbidden");
      if (record.status !== "in_review") return reject("invalid_transition");
      if (!validForReview(record.content, now)) return reject("not_ready");
      next.status = "approved";
      next.approval = { revision: next.revision, approvedBy: actor.id, approvedAt: now, content: snapshot(record.content) };
      break;
    case "request_changes":
      if (actor.canApprove !== true) return reject("approval_forbidden");
      if (!["in_review", "approved"].includes(record.status)) return reject("invalid_transition");
      next.status = "changes_requested";
      next.approval = null;
      break;
    default:
      return reject("invalid_transition");
  }
  return { ok: true, record: next };
}

// Approval is not publishing permission. Media, Meta authorization, account
// checks and delivery controls are separate, mandatory server-side gates.
export function hasCurrentApproval(record) {
  if (!validRecord(record) || record.status !== "approved" || record.approval?.revision !== record.revision ||
      !record.approval.approvedBy || !iso(record.approval.approvedAt) || !validContent(record.approval.content)) return false;
  return JSON.stringify(snapshot(record.content)) === JSON.stringify(snapshot(record.approval.content));
}
