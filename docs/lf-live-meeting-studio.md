# L&F Live meeting studio

L&F Live keeps participant video and the shared teaching stage visible together. Each participant can adjust the gallery share for their own view; that setting is stored only in that browser. The facilitator controls the stage content for everyone.

## Facilitator tools

- Move between the prepared study slides, or show the gathering and discussion views.
- Search published Emmaus people, places, events, themes, doctrine, and language insights; share a result to the stage.
- Search a Bible chapter, choose from the supported translations, and post selected verses to the stage. The King James Version uses the Emmaus verified corpus when available; other supported translations use the existing Bible provider. Source and license information is returned with the passage.
- Browse Emmaus teaching notes, historical context, word studies, cross references, theology, and transitions; post an item to the stage.
- Create a custom slide during the meeting with a title, text, Scripture reference, discussion prompt, background, and graphic mark.
- Create up to eight active breakout rooms, assign participants to a room or the main room, and open or close participant self-selection by room.

## Room behavior

Breakout rooms are private Daily rooms created with the existing Daily API configuration. Participants can only receive a meeting token for their own room. Facilitators can assign members before they join; the assignment is applied when the member enters L&F Live. Participants can choose rooms that the facilitator has opened, and can return to the main room. The facilitator can close all rooms, returning assignments to the main room. Shared stage state is stored on the study session, so participants in different rooms see the same posted material.

## Release requirements

The breakout API depends on `20261201190000_lf_live_breakout_rooms.sql`. Apply and review that migration in the intended environment before enabling breakout-room operations there. The existing `20261201180000_lf_live_custom_slide_state.sql` migration supports the shared stage state. Neither migration is applied to Production as part of this implementation work. Daily credentials and domain configuration must already be present for live video and breakout rooms.

The implementation adds no video provider or recurring service. Existing L&F authentication, role checks, Daily integration, and Bible provider are reused.
