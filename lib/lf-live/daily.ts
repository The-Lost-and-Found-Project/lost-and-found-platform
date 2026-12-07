import "server-only";

const DAILY_API_BASE = "https://api.daily.co/v1";
const ROOM_LIFETIME_SECONDS = 8 * 60 * 60;

type DailyRoom = {
  name: string;
  url?: string;
  config?: { exp?: number | null };
};

class DailyApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "DailyApiError";
  }
}

function apiKey() {
  const key = process.env.DAILY_API_KEY?.trim();
  if (!key) throw new Error("L&F Live is waiting for the Daily API key.");
  return key;
}

async function dailyFetch<T>(path: string, init: RequestInit = {}) {
  const response = await fetch(`${DAILY_API_BASE}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${apiKey()}`, "Content-Type": "application/json", ...(init.headers || {}) },
    cache: "no-store",
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new DailyApiError(body?.info || body?.error || `Daily request failed (${response.status}).`, response.status);
  }
  return body as T;
}

function roomUrl(name: string, providerUrl?: string) {
  return providerUrl || `https://${process.env.DAILY_DOMAIN || "lostandfoundproject"}.daily.co/${name}`;
}

function roomProperties(exp: number) {
  return {
    exp,
    eject_at_room_exp: true,
    enable_prejoin_ui: false,
    enable_screenshare: true,
    enable_chat: false,
    start_video_off: true,
    start_audio_off: true,
  };
}

function roomName(sessionId: string) {
  return `lf-${sessionId.replace(/-/g, "").slice(0, 24)}`;
}

function renewedRoomName(baseName: string) {
  const slot = Math.floor(Date.now() / (ROOM_LIFETIME_SECONDS * 1000));
  return `${baseName}-r${slot}`;
}

function isJoinable(room: DailyRoom, now = Math.floor(Date.now() / 1000)) {
  return room.config?.exp == null || room.config.exp > now;
}

async function getDailyRoom(name: string) {
  try {
    return await dailyFetch<DailyRoom>(`/rooms/${encodeURIComponent(name)}`);
  } catch (error) {
    if (error instanceof DailyApiError && error.status === 404) return null;
    throw error;
  }
}

async function createDailyRoom(name: string): Promise<DailyRoom> {
  const exp = Math.floor(Date.now() / 1000) + ROOM_LIFETIME_SECONDS;
  return dailyFetch<DailyRoom>("/rooms", {
    method: "POST",
    body: JSON.stringify({ name, privacy: "private", properties: roomProperties(exp) }),
  });
}

async function createOrGetDailyRoom(name: string) {
  try {
    return await createDailyRoom(name);
  } catch (createError) {
    // Two people can open a meeting at the same time. If one creates the room
    // first, the other request should reuse it instead of failing the join.
    const room = await getDailyRoom(name);
    if (room && isJoinable(room)) return room;
    throw createError;
  }
}

async function extendDailyRoom(room: DailyRoom) {
  const exp = Math.floor(Date.now() / 1000) + ROOM_LIFETIME_SECONDS;
  try {
    const updated = await dailyFetch<DailyRoom>(`/rooms/${encodeURIComponent(room.name)}`, {
      method: "POST",
      body: JSON.stringify({ properties: { exp } }),
    });
    return { ...room, ...updated, name: updated.name || room.name, url: updated.url || room.url };
  } catch (error) {
    // The room can expire between the GET and POST. The caller then rotates it.
    if (error instanceof DailyApiError && error.status === 404) return null;
    throw error;
  }
}

async function ensureNamedDailyRoom(baseName: string, existingName?: string | null) {
  const currentName = existingName || baseName;
  const current = await getDailyRoom(currentName);
  if (current && isJoinable(current)) {
    const extended = await extendDailyRoom(current);
    if (extended) return { name: extended.name, url: roomUrl(extended.name, extended.url) };
  }

  // Daily treats an expired room as deleted and will not let that room be
  // reused. A time-slot suffix gives the renewed room a fresh, stable name;
  // concurrent joins in the same slot will discover and reuse that room.
  const nextName = existingName || current ? renewedRoomName(baseName) : baseName;
  return createOrGetDailyRoom(nextName).then(room => ({ name: room.name, url: roomUrl(room.name, room.url) }));
}

export function isDailyConfigured() {
  return Boolean(process.env.DAILY_API_KEY?.trim());
}

export function breakoutDailyRoomName(sessionId: string, breakoutId: string) {
  return `lf-b-${sessionId.replace(/-/g, "").slice(0, 8)}-${breakoutId.replace(/-/g, "").slice(0, 16)}`;
}

export async function ensureDailyRoom(sessionId: string, existingRoom?: string | null) {
  return ensureNamedDailyRoom(roomName(sessionId), existingRoom);
}

export async function ensureDailyBreakoutRoom(sessionId: string, breakoutId: string, existingRoom?: string | null) {
  return ensureNamedDailyRoom(breakoutDailyRoomName(sessionId, breakoutId), existingRoom);
}

export async function createDailyBreakoutRoom(sessionId: string, breakoutId: string) {
  return ensureDailyBreakoutRoom(sessionId, breakoutId);
}

export async function createDailyMeetingToken(args: { roomName: string; userId: string; userName: string; owner: boolean }) {
  const exp = Math.floor(Date.now() / 1000) + ROOM_LIFETIME_SECONDS;
  const data = await dailyFetch<{ token: string }>("/meeting-tokens", {
    method: "POST",
    body: JSON.stringify({ properties: { room_name: args.roomName, user_id: args.userId, user_name: args.userName, is_owner: args.owner, enable_screenshare: args.owner, exp } }),
  });
  return data.token;
}

export async function closeDailyRoom(name: string) {
  if (!name || !isDailyConfigured()) return;
  try {
    await dailyFetch(`/rooms/${encodeURIComponent(name)}`, { method: "DELETE" });
  } catch (error) {
    console.error("Unable to close Daily room", { roomName: name, error: error instanceof Error ? error.message : String(error) });
    throw error;
  }
}
