# L&F Live meeting studio

L&F Live keeps participant video and the shared teaching stage visible together. Each participant can adjust the gallery share for their own view; that setting is stored only in that browser. The facilitator controls the stage content for everyone.

## Facilitator tools

- Move between the prepared study slides, or show the gathering and discussion views.
- Search published Emmaus people, places, events, themes, doctrine, and language insights; share a result to the stage.
- Search a Bible chapter, choose from the supported translations, and post selected verses to the stage. The King James Version uses the Emmaus verified corpus when available; other supported translations use the existing Bible provider. Source and license information is returned with the passage.
- Browse Emmaus teaching notes, historical context, word studies, cross references, theology, and transitions; post an item to the stage.
- A private editable teaching-notes panel per facilitator and slide is in active implementation. It will stay separate from the shared stage and participant discussion.
- Facilitators can share a screen to the teaching stage; the participant gallery and posted study material remain available. Screen-share permission is attached to facilitator tokens, and participant tokens do not grant it.
- Create a custom slide during the meeting with a title, text, Scripture reference, discussion prompt, background, and graphic mark.
- Create up to eight active breakout rooms, assign participants to a room or the main room, and open or close participant self-selection by room.

## Room behavior

Breakout rooms are private Daily rooms created with the existing Daily API configuration. Participants can only receive a meeting token for their own room. Facilitators can assign members before they join; the assignment is applied when the member enters L&F Live. Participants can choose rooms that the facilitator has opened, and can return to the main room. The facilitator can close all rooms, returning assignments to the main room. Shared stage state is stored on the study session, so participants in different rooms see the same posted material.

## Release requirements

The custom-slide and breakout migrations (`20261201180000_lf_live_custom_slide_state.sql` and `20261201190000_lf_live_breakout_rooms.sql`) are already applied to Production. Screen sharing and the private facilitator notebook are in the current feature branch and require its review and release steps. The notebook also requires the additional `20261201210000_live_facilitator_private_notes.sql` migration before it is released. New Daily rooms are configured for screen sharing; rooms created before the screen-share change may need to be replaced before sharing works. Keep the release migration allowlist in sync, and do not use an unrestricted `supabase db push` against Production. Daily credentials and domain configuration must already be present for live video and breakout rooms.

The implementation adds no video provider or recurring service. Existing L&F authentication, role checks, Daily integration, and Bible provider are reused.
