# Unified communication cutover

The existing main-branch communications feature is the compatibility path until LFP_LIVE_COMMUNICATION_ENABLED=true. When enabled, the unified MeetingCommunicationWorkspace replaces the old panel; the old API rejects requests and the old recap page redirects to account meeting history after verified attendance/host access. Keep the flag off until the checklist below is satisfied.

1. Verify all candidate schema objects, isolated checks, and actual hosted compatibility; do not run unrestricted db push.
2. Stop new legacy writes during a controlled cutover with no active meetings. Recheck exact counts in study_session_member_notes, study_session_live_messages and study_session_live_recaps. The initial read-only inventory was 0/0/0. This is not a permanent guarantee.
3. If any legacy rows exist, stop activation until reviewed transfer/access is complete. Preserve all legacy tables. Never infer breakout ownership for old messages. Never automatically publish legacy recap bodies or convert them into approved recap content. Preserve private note ownership and content; avoid overwriting existing revisions.
4. Verify all host, attendee, unrelated member and inactive-account paths with separate synthetic identities; verify tab switching, mobile, account history, recap approval, and room transitions.
5. Enable only after storage and permissions are verified; test old URLs and stale clients. Rollback must not strand new notes or republish withdrawn recaps. Feature activation remains a separate release step.

No production changes, automatic publishing or additional paid services are authorized by this document.
