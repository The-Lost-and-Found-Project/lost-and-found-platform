# L&F Live — automatic editable recap

## Implemented no-provider-fee stage

- Both legacy and pilot recap endpoints generate an editable initial draft when the authenticated designated host opens an ended, completed meeting with no previously saved/published recap.
- Only host-authored, published room-wide Scripture, announcements, discussion prompts and resources are used. The source query is bounded to 50 posts; the draft respects existing field/body limits, flags omitted over-limit items, and deduplicates identical text.
- The draft does not infer spoken discussion, commitments, prayer requests or outcomes. The host can add these after reviewing what the room actually discussed. Existing saved or published recaps are not replaced.
- The initial suggestion is not a database write. Legacy edits stay in the editor until explicit share; the structured pilot retains its separate private-save and exact-snapshot publish controls. No automatic publication or attendee alerts occur through generation.
- Account → Meeting history includes completed legacy sessions only for verified hosts or people with recorded meeting presence. The existing unified communications rollout gate still controls its storage, private notes and structured recap features. Legacy approved recaps remain in their current table.
- No audio capture, recording, transcription, external AI call, or paid dependency is enabled.

## Spoken-conversation option (design, not activated)

Prefer a locally run transcription worker on the organization’s Apple Silicon Mac, using whisper.cpp or MLX Whisper. Benchmark on synthetic/consented example audio first. Source: https://github.com/ggml-org/whisper.cpp and https://github.com/ml-explore/mlx-examples/tree/main/whisper.

Proposed design:
1. Add server-verified meeting-level opt-in, a clear pre-join notice describing the use and storage, a persistent visual capture indicator, and explicit participant consent. If a participant declines, joins late, or withdraws consent, pause capture until the applicable consent requirements are satisfied; joining must remain possible without consent to transcription. Default off for all meetings, no private/breakout capture.
2. On a supported facilitator desktop, mix only consenting main-room speech tracks in a dedicated audio graph, avoid duplicated local playback, and run transcription locally with bounded chunks, reconnect handling, cancellation, and secure temporary storage. Browser support and performance need a real two-account test.
3. Feed the resulting transcript into a locally running summarizer, preserving Scripture references as spoken and distinguishing explicit decisions/actions from proposed discussion. Do not infer prayer requests for sharing. Show the host the source type, any incomplete transcript intervals, and editable structured draft.
4. Keep raw audio and unapproved transcript private; set a short documented retention deadline, delete temporary content after review or cancellation, and never publish raw audio or transcript automatically.
5. Prove consent, late joins, withdrawal, breakout isolation, host changes, device limitations, text accuracy, cost ceiling and cleanup with synthetic test audio before any live rollout.

If a cloud fallback is considered, use a single mixed main-room audio stream to avoid per-participant billing. Provider base-rate examples checked against public pricing (2026-12-19): AssemblyAI Universal-2 $0.15/hour (~$0.19 / 75 min), OpenAI gpt-transcribe $0.0045/min (~$0.34 / 75 min), Daily real-time $0.0059/unmuted participant-minute (~$4.43 for ten unmuted participants / 75 min). Extra storage, diarization, summarization, network/hosting, provider retention/terms and actual usage can change total cost. Do not enable paid transcription, external transfer of spoken content, or spending without explicit approval. Sources: https://www.assemblyai.com/pricing/, https://developers.openai.com/api/docs/pricing, https://www.daily.co/pricing/video-sdk/.

Cloud and local options are not interchangeable: local avoids per-minute transcription fees and keeps audio on controlled hardware, but requires the facilitator desktop or dedicated worker to stay online and an actual accuracy/performance benchmark. Cloud post-call is easier to support across devices but sends audio to a third party.
