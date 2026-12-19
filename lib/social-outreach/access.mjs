// Server-side configuration only. "pilot" never falls back to all members.
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function outreachAvailable(mode) {
  return mode === "true" || mode === "pilot";
}

export function outreachAllowed(mode, user, configuredIds = process.env.LFP_OUTREACH_PILOT_USER_IDS) {
  if (!user || user.is_anonymous || typeof user.id !== "string" || !uuid.test(user.id)) return false;
  if (mode === "true") return true;
  if (mode !== "pilot" || typeof configuredIds !== "string") return false;
  const ids = configuredIds.split(",").map(id => id.trim().toLowerCase());
  if (ids.length > 10 || ids.some(id => !uuid.test(id))) return false;
  return ids.includes(user.id.toLowerCase());
}

// An explicit artwork list does not widen the separate outreach-drafts pilot.
export function artworkOutreachAllowed(user, env = process.env) {
  const mode = env.LFP_OUTREACH_ARTWORK_ENABLED;
  const artworkIds = env.LFP_OUTREACH_ARTWORK_PILOT_USER_IDS;
  if (artworkIds !== undefined && mode !== "pilot") return false;
  return outreachAllowed(mode, user, artworkIds ?? env.LFP_OUTREACH_PILOT_USER_IDS ?? null);
}
