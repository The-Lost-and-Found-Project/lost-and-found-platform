import { hasCurrentApproval } from "./workflow.mjs";

const unavailable = { ok:false, reason:"handoff_unavailable" };
const stale = { ok:false, reason:"stale_revision" };

export function buildManualHandoff(record, expectedRevision) {
  if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 1 || !record) return unavailable;
  if (record.revision !== expectedRevision) return stale;
  if (!hasCurrentApproval(record)) return unavailable;
  const content=record.approval.content;
  if (content.scheduledAt !== null || content.media !== undefined) return unavailable;
  return { ok:true, revision:record.revision, approvedAt:record.approval.approvedAt,
    destinations:[
      ...(content.facebook ? [{ key:"facebook", caption:content.facebookCaption }] : []),
      ...(content.instagram ? [{ key:"instagram", caption:content.instagramCaption }] : []),
    ],
    // Kept server-side until the current private library item is rechecked.
    selection:content.artwork??null,
    visualNeedsReview: !content.artwork && (content.instagram || Boolean(content.designReference)),
  };
}
