// Storage and admin identity must be verified by the server. Never accept
// status, approval, storage keys or these actor claims from an upload form.
export const ARTWORK_LIBRARY_NAME = "Faith to Share";
export const ARTWORK_CATEGORIES = Object.freeze({
  encouragement: "Encouragement",
  scripture: "Scripture graphics",
  memes: "Bible Memes",
});
export function validArtworkCategory(value) {
  return typeof value === "string" && Object.hasOwn(ARTWORK_CATEGORIES,value);
}
export const ARTWORK_BUCKET = "outreach-artwork-private";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const digest = /^[0-9a-f]{64}$/;
const maxBytes = 8 * 1024 * 1024;
const types = Object.freeze({ "image/jpeg": "jpg", "image/png": "png" });

export function artworkObjectKey(asset) {
  const ext = Object.hasOwn(types, asset?.mime) ? types[asset.mime] : null;
  if (!ext || typeof asset.id !== "string" || !uuid.test(asset.id) ||
      typeof asset.sha256 !== "string" || !digest.test(asset.sha256)) return null;
  return `${asset.id}/${asset.sha256}.${ext}`;
}

export function validArtworkMetadata(asset) {
  return !!artworkObjectKey(asset) && Number.isSafeInteger(asset.bytes) &&
    asset.bytes > 0 && asset.bytes <= maxBytes &&
    [asset.width, asset.height].every(n => Number.isSafeInteger(n) && n >= 320 && n <= 4096) &&
    typeof asset.title === "string" && asset.title.trim().length > 0 && asset.title.length <= 120 &&
    typeof asset.altText === "string" && asset.altText.trim().length > 0 && asset.altText.length <= 500;
}

export function mayReviewArtwork(actor) {
  return actor?.active === true && actor?.effectiveRole === "admin" && actor?.configuredOwner === true;
}

// Signed-in active membership is the default audience, never anonymous access.
export function mayReadLibraryArtwork({ actor, asset } = {}) {
  return actor?.active === true && actor?.authenticated === true &&
    validArtworkMetadata(asset) && asset.status === "approved" &&
    asset.rightsConfirmed === true && typeof asset.approvedBy === "string" &&
    uuid.test(asset.approvedBy) && typeof asset.approvedAt === "string" &&
    Number.isFinite(Date.parse(asset.approvedAt));
}

export function libraryArtworkSummary({ actor, asset } = {}) {
  if (!mayReadLibraryArtwork({actor, asset})) return null;
  const { id, title, altText, width, height, mime } = asset;
  const category=validArtworkCategory(asset.category)?asset.category:"encouragement";
  return { id, title, altText, width, height, mime, category };
}

export function validDraftArtwork(artwork) {
  return !!artwork && typeof artwork.id === "string" && uuid.test(artwork.id) &&
    typeof artwork.sha256 === "string" && digest.test(artwork.sha256);
}
