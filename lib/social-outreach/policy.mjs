// Pure identity and draft checks. No Meta requests or tokens are handled here.
export const MINISTRY_PAGE_ID = "981679648369965";
export const MINISTRY_INSTAGRAM_USERNAME = "lostandfoundproject26";
export const ORGANIC_PUBLISHING_SCOPES = Object.freeze([
  "pages_show_list", "pages_read_engagement", "pages_manage_posts",
  "instagram_basic", "instagram_content_publish",
]);

const numericId = value => typeof value === "string" && /^[1-9][0-9]*$/.test(value);

// The expected Instagram ID must come from trusted, server-side owner configuration.
// Discovering a username alone is not enough to approve a destination.
export function verifyMinistryAssets({ pageId, instagramId, instagramUsername, expectedInstagramId } = {}) {
  if (pageId !== MINISTRY_PAGE_ID) return { ok: false, reason: "wrong_page" };
  if (!numericId(expectedInstagramId)) return { ok: false, reason: "instagram_id_not_configured" };
  if (instagramId !== expectedInstagramId || !numericId(instagramId)) return { ok: false, reason: "wrong_instagram_id" };
  if (typeof instagramUsername !== "string" || instagramUsername.toLowerCase() !== MINISTRY_INSTAGRAM_USERNAME) {
    return { ok: false, reason: "wrong_instagram_username" };
  }
  return { ok: true };
}

export function missingOrganicScopes(granted = []) {
  const scopes = new Set(Array.isArray(granted) ? granted : []);
  return ORGANIC_PUBLISHING_SCOPES.filter(scope => !scopes.has(scope));
}

export function validateOutreachCaptions({ facebook, instagram, facebookCaption, instagramCaption } = {}) {
  const errors = [];
  if (facebook !== true && instagram !== true) errors.push("destination_required");
  if (facebook === true && (typeof facebookCaption !== "string" || !facebookCaption.trim())) errors.push("facebook_caption_required");
  if (instagram === true) {
    if (typeof instagramCaption !== "string" || !instagramCaption.trim()) errors.push("instagram_caption_required");
    else if (instagramCaption.length > 2200) errors.push("instagram_caption_too_long");
  }
  return { ok: errors.length === 0, errors };
}
