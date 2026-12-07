// Meeting ownership is session-specific, never implied by a global role.
export function isMeetingHost(session, userId) {
  if (!session || typeof userId !== "string" || !userId) return false;
  const hostId = session.facilitator_user_id ?? session.created_by;
  return typeof hostId === "string" && hostId.length > 0 && hostId === userId;
}
