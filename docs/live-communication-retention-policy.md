# L&F Live communication retention policy

Effective on production deployment of migration `20261209210000_live_communication_retention.sql`.

## Retention periods

- **Room chat:** eligible for deletion 90 days after the meeting's `live_ended_at` timestamp and removed in the next weekly cleanup run.
- **Private attendee-to-facilitator messages:** eligible for deletion 90 days after `live_ended_at` and removed in the next weekly cleanup run.
- **Unpublished recap drafts:** delete after both the meeting ended and the draft was last updated at least 90 days ago. The 90-day inactivity window gives a facilitator time to resume a draft.
- **Published recaps:** retain while the meeting record and recap author account exist. Withdrawing a recap turns it back into a private draft; it becomes eligible for deletion 90 days after the last edit if the meeting ended more than 90 days ago.
- **Personal meeting notes and facilitator notes:** retain until the owner deletes them, the account is deleted, or the meeting is deleted. They are private study records, not meeting communications, so the 90-day cleanup does not remove them.
- **Recap alerts:** delete when the corresponding published recap or meeting no longer exists. Otherwise they remain under the member's normal notification controls.

## Deletion and execution

Deleting a member account cascades that member's L&F Live communication data. Deleting a meeting cascades its room chat, private contact messages, personal notes, facilitator notes and recap. No content is copied into a separate archive by this policy.

A protected Vercel cron runs the cleanup weekly on Sunday at 08:00 UTC. It remains inactive until `LFP_LIVE_COMMUNICATION_RETENTION_ENABLED=true` is set after the migration is applied; before that, it returns a successful skipped response. The database routine deletes in batches of at most 5,000 rows and caps each table at 50,000 rows per run; any backlog is handled by later runs. It deletes only rows attached to sessions with a recorded `live_ended_at` older than the cutoff. It never deletes data from an active or not-yet-ended meeting.

The cleanup is limited to L&F Live communication data and recap alerts. It does not send email or push notifications and does not change the two-session communication rollout allowlist.
