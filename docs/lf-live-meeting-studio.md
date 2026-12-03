# L&F Live meeting studio

L&F Live keeps participant video and the shared teaching stage visible together. Each participant can adjust the gallery share for their own view; that setting is stored only in that browser. The facilitator controls the stage content for everyone.

From a study's presentation controls, facilitators can open an existing scheduled L&F Live session for that study. If no session exists, the presentation links directly to the scheduler with that study selected so the facilitator can choose its group and participant roster. The live studio brings the participant gallery, shared teaching stage, and meeting controls together. The separate audience link remains a slide-only view for displays that do not join the video meeting.

Administrators can start an unplanned general meeting from the admin header or Gatherings & sessions. A general room does not need a study or saved group. The organizer can invite active L&F members, then launch any published live video discussion study from the room. The study's slides and facilitator materials load into the same meeting, and all connected participants follow the stage change. General meeting history stays in Gatherings & sessions; study sessions stay in Study Publishing.

## Facilitator tools

- Move between the prepared study slides, or show the gathering and discussion views.
- Search published Emmaus people, places, events, themes, doctrine, and language insights; share a result to the stage.
- Search a Bible chapter, choose from the supported translations, and post selected verses to the stage. The King James Version uses the Emmaus verified corpus when available; other supported translations use the existing Bible provider. Source and license information is returned with the passage.
- Browse Emmaus teaching notes, historical context, word studies, cross references, theology, and transitions; post an item to the stage.
- A private editable teaching-notes panel is available per facilitator and slide. It stays separate from the shared stage and participant discussion.
- Facilitators can share a screen to the teaching stage; the participant gallery and posted study material remain available. Screen-share permission is attached to facilitator tokens, and participant tokens do not grant it.
- Create a custom slide during the meeting with a title, text, Scripture reference, discussion prompt, background, and graphic mark.
- Create up to eight active breakout rooms, assign participants to a room or the main room, and open or close participant self-selection by room.
- Add room-specific discussion instructions and a shared countdown timer, with a facilitator overview of assigned and online participants.

## Room behavior

Breakout rooms are private Daily rooms created with the existing Daily API configuration. Participants can only receive a meeting token for their own room. Facilitators can assign members before they join; the assignment is applied when the member enters L&F Live. Participants can choose rooms that the facilitator has opened, and can return to the main room. The facilitator can close all rooms, returning assignments to the main room. Shared stage state is stored on the study session, so participants in different rooms see the same posted material.

## Release requirements

The breakout-briefings migration adds room instructions and countdown timers; those controls require that migration to be released. The general-meeting migration makes a session's study optional and adds an explicit meeting type and title; it must be applied before the general-meeting launcher is used in Production. Keep the release migration allowlist in sync, and do not use an unrestricted `supabase db push` against Production. Daily credentials and domain configuration must already be present for live video and breakout rooms.

The implementation adds no video provider or recurring service. Existing L&F authentication, role checks, Daily integration, and Bible provider are reused.
