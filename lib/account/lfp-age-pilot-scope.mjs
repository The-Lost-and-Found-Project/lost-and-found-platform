// This module is used only by server pages and route handlers. The verified
// Auth user and server environment are the only sources for the pilot decision.
import { artworkOutreachAllowed } from "../social-outreach/access.mjs";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function selectedArtworkAgePilotIds(env = process.env) {
  if (env.LFP_ARTWORK_AGE_PILOT_ENABLED !== "true" ||
      typeof env.LFP_ARTWORK_AGE_PILOT_USER_IDS !== "string") return [];
  const ids = env.LFP_ARTWORK_AGE_PILOT_USER_IDS.split(",").map(id => id.trim());
  return ids.length <= 2 && ids.every(id => uuid.test(id)) && new Set(ids).size === ids.length ? ids : [];
}

export function isAgePilotIntakeOpen(env = process.env) {
  return env.LFP_AGE_CONFIRMATION_INTAKE_ENABLED === "true" && selectedArtworkAgePilotIds(env).length > 0;
}

export function mayUseAgePilotIntake(user, env = process.env) {
  return isAgePilotIntakeOpen(env) && selectedArtworkAgePilotIds(env).includes(user?.id)
    && Boolean(user.email_confirmed_at) && env.LFP_OUTREACH_ARTWORK_ENABLED === "pilot"
    && artworkOutreachAllowed(user, env);
}
