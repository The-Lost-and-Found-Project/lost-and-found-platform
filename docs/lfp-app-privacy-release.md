# L&F App Privacy Policy: release checklist

Local candidate only. The app-wide draft policy is a separate approval from the two-person Faith to Share pilot. Do not treat this file or its tests as authorization to publish.

- Review the current private policy text, especially the shared-account delete warning, sensitive prayer and care content, recording configuration, eligible 90-day Live cleanup, rights requests and retention limits. Do not promise universal data erasure or an app-wide enforced age check.
- The public route strips the private draft banner, names and review checklist. It is not shown or linked unless `LFP_APP_PRIVACY_PUBLISHED=true` and `LFP_APP_PRIVACY_EFFECTIVE_DATE` is an agreed calendar date on or before publication in UTC. No such settings are enabled by this change.
- The planned locations are `/privacy`, the public footer, L&F signup and Account, and links from the existing social privacy and data deletion pages. No separate Bimah page, consent checkbox, data collection, or auth changes.
- After explicit approval, publish the final text with its effective date; verify the canonical signed-out route and links before proposing that URL for Meta. Keep the separate social notice and data deletion instructions intact. This does not turn on direct publishing or grant any Meta permissions.

## Account deletion review matrix

| Record | Verified behavior | Owner follow-up before making broader promises |
| --- | --- | --- |
| L&F sign-in identity | Self-delete removes the shared Auth user after server-side identity and last-admin checks. A shared login can no longer be used for Bimah. | Account dialog must state the impact before the irreversible click. Do not create an actual delete request to verify this. |
| Faith to Share age confirmation | The production receipt record is linked to the user by a verified delete cascade. | Scope this statement to the active receipt database. Do not extend it to backups or other records. |
| Bimah notes, community contributions and care | The self-delete handler is not a cross-product cleanup job; category-specific database behavior is not fully inventoried. | Confirm which records cascade, remain, or need manual review and which communications preserve other participants' rights. |
| Artwork files, draft approvals and outreach audit | Verified outreach identifiers have no Auth-user deletion foreign key. Archiving artwork is not deletion. | Review private objects and rows separately; confirm legitimate record retention and a scoped request process. |
| Donations and provider records | The handler does not contact Zeffy or other processors on deletion. | Do not say it cancels recurring gifts or clears donor or provider records. Coordinate a scoped request with authorized staff. |
| Service logs and backups | No single retention period has been verified for the app. Database backups and file storage have different lifecycles. | Verify provider settings and what erasure can mean for backups before adding a promise or deadline. |
| Meta-only requests | The approved hosted instructions point to the existing privacy inbox; direct publishing is not live. The Meta deletion setting was verified saved as an instructions URL. | Don't route these requests to shared sign-in deletion. Before a future live integration, confirm that the selected Meta review path still accepts instructions and verify exactly what the app receives and can delete. |

### Cutover and rollback
1. Confirm the exact approved Library policy text and actual publication-day effective date. Recheck GitHub main and the live alias before building; the known app code baseline for this candidate is `764f787c9e37798ff740865e41d7190b24eb5f97`. Production includes the separately authorized two-account age pilot; preserve its environment settings through the new deployment.
2. Add only the two publication settings to **Production** after explicit approval. Release on the existing no-preview path. Do not change database schema, account deletion behavior, storage access or social publishing settings. Never use a real account deletion request as a smoke check.
3. Require the canonical app URL to serve the exact published notice signed out; check title, effective date, contact, footer, signup and existing reciprocal links. Verify Account with a test fixture without submitting deletion, plus a signed-out denial at the private artwork route. The policy must not disclose pilot participant names or include drafting notes.
4. If publication is wrong, turn off the publication switch and restore the last verified app build if necessary; the previous two hosted privacy/deletion disclosures remain available. Only after the canonical public URL is verified should any separately authorized Meta change refer to it.

Rehearsal: run `LFP_FIXTURE_POLICY=1 LFP_FIXTURE_DELETE_UI=1 LFP_FIXTURE_PRODUCTION=1 LFP_FIXTURE_CHROMIUM=/path/to/chromium node scripts/smoke-outreach-artwork-local.mjs`. Browser run used fictional signed-in sessions and intercepts/blocks any deletion request. Desktop and phone-width runs passed the linked policy page, shared-login warning, incorrect word rejection and cancellation clearing the typed confirmation. The enabled-state HTTP suite passed 37 checks; disabled-state separately confirmed the privacy page and links remain unavailable.
