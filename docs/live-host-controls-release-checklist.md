# L&F Live host-controls release verification

Approved scope (#397): only the designated meeting host (creator fallback only when no facilitator is set) manages stage, presentation tools and breakout rooms. Attendees may view shared stage and enter authorized rooms. Neutral mic/camera controls display red diagonal slash when disabled.

Baseline after recovery release: main 0e08b5103d6b11b17a6ce2a9ed6205ed6701c897. Clean checkout of 9d7144ec92e8f74b1768ebeb3842ddaf97c16de8 passed release migration scope, all 316 Node regression tests and TypeScript. GitHub branch synchronization did not yet produce Quality/Browser smoke checks for that head; require fresh checks on this final revision before merging.

Release checklist:
- Confirm approved source changes only, no production schema changes or feature flag changes.
- Confirm no participants are actively present before deployment; a stale live session marker alone does not establish occupancy.
- Verify exact merge SHA is the production deployment and scan runtime error counts.
- In a controlled two-account meeting, confirm host creates/assigns/closes breakouts, shares slides, advances stage, and can mute/unmute; attendee sees shared stage without managing it. Test unrelated admin and participant direct POST denials. Check microphone/camera slash in both views.
- Check breakout transitions, late join and leave navigation, desktop and iPad. Server-poll propagation can take about five seconds.
- Communication workspace #399 stays disabled until independent storage and multi-account privacy validation. No new paid services.

Remaining: actual multi-account browser verification (existing hosted preview remains fail-closed until isolated staging), database column restriction rollout, and legacy presentation sync review. Do not characterize successful CI as live meeting testing.
