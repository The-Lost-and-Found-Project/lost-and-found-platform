import { createHmac, randomUUID } from "node:crypto";

const ids = (value = "") => new Set(value.split(",").map(x => x.trim()).filter(Boolean));
/** Disabled outside local development or explicitly non-production Vercel preview. */
export function pilotWindow(env, now = Date.now()) {
  const preview = env.VERCEL_ENV === "preview" || (!env.VERCEL_ENV && env.NODE_ENV === "development");
  if (env.LFP_100MS_PILOT_ISOLATED !== "true") return null;
  try {
    const url = new URL(env.NEXT_PUBLIC_SUPABASE_URL || "");
    const reserved = new Set(["lsxaadzyonvvdbzewpql","mlsxnknanhyhqxebrfwz","abqakvjrtshslvnddinl","mnrwybmsalvnyloquvan","iypbqzoudnamjsrmairh"]);
    const local = !env.VERCEL_ENV && env.NODE_ENV === "development" && ["127.0.0.1","localhost","[::1]"].includes(url.hostname) && url.protocol === "http:";
    const isolatedHost = url.protocol === "https:" && /^[a-z0-9-]+\.supabase\.co$/.test(url.hostname) && !reserved.has(url.hostname.split(".")[0]) && url.port === "";
    if ((!local && !isolatedHost) || url.username || url.password || url.pathname !== "/" || url.search || url.hash) return null;
  } catch { return null; }
  const expires = Date.parse(env.LFP_100MS_PILOT_EXPIRES_AT || "");
  if (!preview || env.LFP_100MS_PILOT_ENABLED !== "true" || !Number.isFinite(expires) || expires <= now || expires - now > 24*60*60*1000) return null;
  return expires;
}
export function pilotAccess(env, userId, now = Date.now()) {
  const expires = pilotWindow(env, now);
  if (!expires) return null;
  if (!userId || !ids(env.LFP_100MS_PILOT_USER_IDS).has(userId)) return null;
  const host = ids(env.LFP_100MS_PILOT_HOST_IDS).has(userId);
  const breakout = host || ids(env.LFP_100MS_PILOT_BREAKOUT_USER_IDS).has(userId);
  const valid = value => typeof value === "string" && /^[a-f0-9]{24}$/i.test(value);
  const main = env.LFP_100MS_PILOT_MAIN_ROOM_ID;
  const secondary = env.LFP_100MS_PILOT_BREAKOUT_ROOM_ID;
  const configured = Boolean(env.LFP_100MS_APP_ACCESS_KEY && env.LFP_100MS_APP_SECRET && valid(main) && valid(secondary) && main !== secondary);
  return { host, breakout, configured, expires };
}
export function pilotToken(env, userId, room, now = Date.now()) {
  const access = pilotAccess(env, userId, now);
  if (!access?.configured || !["main", "breakout"].includes(room) || (room === "breakout" && !access.breakout)) return null;
  const iat = Math.floor(now / 1000);
  const exp = Math.min(iat + 300, Math.floor(access.expires / 1000));
  if (exp <= iat) return null;
  const role = access.host ? "pilot-host" : "pilot-participant";
  const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const header = encode({ alg: "HS256", typ: "JWT" });
  const body = encode({ access_key: env.LFP_100MS_APP_ACCESS_KEY, room_id: room === "main" ? env.LFP_100MS_PILOT_MAIN_ROOM_ID : env.LFP_100MS_PILOT_BREAKOUT_ROOM_ID, user_id: userId, role, type: "app", version: 2, iat, nbf: iat, exp, jti: randomUUID() });
  const signature = createHmac("sha256", env.LFP_100MS_APP_SECRET).update(header+"."+body).digest("base64url");
  return { token: header+"."+body+"."+signature, expiresAt: access.expires, host: access.host };
}
