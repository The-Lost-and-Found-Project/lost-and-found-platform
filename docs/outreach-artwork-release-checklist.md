# Outreach artwork library readiness (draft only)
- A separate, default-off server flag controls the member library, private review calls, and draft picker. Turning it off stops app-mediated reads and writes. No publisher, scheduler, external API credentials, or hosted configuration is part of this change.
- The member route is Find → Faith to Share, visible only to an active signed-in member. The staff route is Administration → Social Media & Outreach (requires both draft and artwork flags).
- Before isolated integration, provision only the named private bucket in the isolated test Supabase project with a 3 MiB limit and MIME allowlist image/jpeg and image/png. Do not create a public bucket, add policies for anon or authenticated, or apply candidate SQL by remote db push. Verify no existing broad Storage policy grants access to this bucket. Uploads do not overwrite. If storage succeeds but row creation is uncertain, the orphan is unreachable through app routes; reconcile it by reviewed operator procedure rather than automatic deletion.
- Rehearse member, admin, owner and anonymous using synthetic fixtures: no anonymous/inactive listing, no preview of a private draft by another non-owner, approval requires configured owner plus rights acknowledgement, member download only for exact approved bytes, archive blocks new app downloads, approved asset can be reused in a private draft without touching Meta. An archived design cannot newly enter review or become approved inside a draft.
- Metadata is stripped by decoding and re-encoding in the server runtime. The stored approved file identity never changes; replacing the image starts over as a new draft. Downloadable images can be copied outside L&F, so review the sharing rights before making a graphic available.
- Draft-tool approval and member-library approval do not grant authority to post. Nothing in this feature sends to Meta.

### Restricted signed-in pilot

- Leave the release off by default. For a restricted pilot only, set both
  server-side feature switches to the exact value `pilot` and configure
  `LFP_OUTREACH_PILOT_USER_IDS` with confirmed test-account IDs (up to 10;
  malformed lists deny access). Do not use `true` for the pilot.
- Verify an approved owner, an active member in the pilot, and a signed-in
  member outside it. Check Find, direct page navigation, list and download,
  and that non-pilot staff cannot use the review queue. Inactive accounts
  remain blocked even if listed; pilot membership doesn't grant admin rights.
- Use synthetic artwork only during rehearsals. Do not post, schedule,
  upload real creative, or open the library to all members as part of QA.
- To close the pilot set both flags off and verify with the same sessions.
