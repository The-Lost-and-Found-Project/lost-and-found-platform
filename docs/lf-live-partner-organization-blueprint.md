# L&F Live partner organization blueprint

## Purpose

Extend L&F Live from an L&F study studio into a reusable, tenant-isolated meeting and teaching service for approved ministry partners. L&F remains the platform operator. Each participating organization receives a distinct portal, membership roster, meeting space, materials, and usage view within the L&F app.

This blueprint is a product and engineering plan, not approved bylaws, a partner contract, or a fee schedule. Do not charge an organization or represent a partner as approved until the governing documents, operating terms, and pricing have been reviewed and approved.

## Governance document review

The Drive copies reviewed are the [L&F bylaws PDF](https://drive.google.com/file/d/1w2mMl5dhr5c0U2Co-pnd9jeIifF8tJln/view), the [bylaws source DOCX](https://drive.google.com/file/d/1C8MR-x2sqt4iJkmfnD7OxEK5oEhpNqIV/view), the [North Carolina Articles PDF](https://drive.google.com/file/d/1bk5RLTIRMODo6TTpAzvT-2Wwq5R-mtlB/view), and the [North Carolina nonprofit legal packet](https://drive.google.com/file/d/1FGFybb7KZiom_4puWRitNm1_ulUMhvV_/view).

Initial findings for board and counsel review:

- The stated purposes—Christ-centered mentorship, discipleship, biblical teaching, recovery and restoration support, and community outreach—give a clear mission frame for a partner study service when its actual activities advance those purposes.
- The bylaws require all funds to serve the mission, put financial oversight with the Board and Treasurer, and require proposed bylaw amendments to be presented at least 30 days in advance and approved by a two-thirds Board vote. Any amendment or fee authorization should follow that process unless counsel confirms a different controlling rule.
- The Articles authorize reasonable compensation and distributions in furtherance of the stated purposes, but the copies reviewed do not expressly describe operating a shared technology service, serving outside ministry partners, or setting cost-recovery fees. They also do not show an express statement about whether the corporation will have members.
- The Articles PDF copy has blank execution fields, and the separate legal packet is labeled “New Formation – Not Yet Filed.” Those Drive copies therefore do not establish which Articles were ultimately filed or the corporation’s current state status. The official North Carolina record and the executed, filed Articles should be confirmed before relying on them. North Carolina says Articles are filed with the Secretary of State and that bylaws are not filed there; its nonprofit filing checklist includes a statement about whether the corporation will have members. See the [North Carolina filing requirements](https://www.sosnc.gov/manual/launching_a_business/nonprofit_corporation_requirements).
- The bylaws PDF states an adoption date of February 21, 2026, but its signature line is blank; the source DOCX still has blank adoption fields. Confirm the signed, board-adopted copy and retain it with the minutes.
- Cost recovery is not automatically tax-free just because proceeds support the mission. The IRS evaluates whether a regularly carried-on trade or business is substantially related to the exempt purpose, with separate unrelated-business-income rules. Have a nonprofit tax professional review the actual service and pricing model before recurring partner fees are set. See the [IRS unrelated business income overview](https://www.irs.gov/charities-non-profits/unrelated-business-income-defined).
- The current L&F public site says its programs are free to join. Keep any future fee at the partner-organization level, not as a participant charge for L&F members or study participants, unless the Board explicitly revises that ministry policy. See the [L&F program page](https://lostandfoundproject.org/).

Prepare a board packet—not a unilateral Drive edit—with (1) a proposed amendment or resolution authorizing a mission-aligned partner technology/meeting program and cost-recovery policy, (2) partner eligibility and access/suspension authority, (3) fee waivers and financial reporting, and (4) privacy, safeguarding, content rights, and service terms. Keep operational detail in board-approved policies and a separate partner agreement instead of overloading the bylaws. Treat the fee as off until board action, record verification, and professional review are complete.

## Current foundation and gaps

The current L&F Live code already supports:

- A custom Daily video room with participant tiles and an independently adjustable gallery share.
- A facilitator-controlled teaching stage, prepared study slides, and gather/teach/discuss modes.
- Bible chapter lookup, supported translation selection, and posting selected verses to the stage.
- Published Emmaus lookup for context, historical background, word studies, cross references, theology, and transitions.
- In-meeting custom slides with title, text, Scripture reference, discussion prompt, background, and a visual mark.
- Up to eight active breakout rooms, facilitator assignment, assignment to the main room, and participant self-selection when enabled.
- A private facilitator panel for prepared Emmaus material.
- Facilitator screen sharing to the teaching stage is deployed; new rooms use facilitator-only screen-share permissions.

The studio does not yet have an organization tenant model, an organization portal, organization-scoped roles, or usage metering and limits. Screen sharing and the private editable facilitator notebook are deployed for L&F meetings. Breakout room instructions and timers are the current meeting-studio improvement in progress. Rooms created before the screen-share change may need to be replaced. Recording, live transcription, polls, and collaborative whiteboarding are not part of the current studio implementation.

The organization tenancy design must be built before partner organizations can create or manage meetings. Current L&F role checks and service-role routes do not provide tenant isolation by themselves.

## Organization portal structure

### Partner-facing portal

- **Organization home:** organization identity, upcoming meetings, active studies, and approved announcements.
- **Study library:** organization-owned sessions and materials, plus any L&F/Emmaus materials explicitly made available to that organization.
- **Meetings:** scheduled sessions, invitations, attendance, and live-room entry.
- **People:** organization roster, pending join requests, facilitator assignments, and role management.
- **Resources:** slide decks, custom slides, Bible passages, approved Emmaus material, and downloadable handouts.
- **Organization settings:** name, slug, logo/color treatment, timezone, member approval, safety settings, and data-retention choices.
- **Usage:** meeting minutes, estimated provider consumption, plan allowance, and capped usage status.

Use an organization switcher for people belonging to more than one organization. Route shape can be `/organizations/[slug]`, with live rooms under that organization context. L&F-owned administration remains separate from partner organization administration.

### Roles

Keep organization roles separate from L&F global roles:

- **Organization owner:** accountable for the tenant, designated administrators, and settings.
- **Organization administrator:** manages that tenant's roster, studies, meetings, and organization-owned materials.
- **Facilitator:** runs assigned sessions, posts shared material, manages rooms, and sees private facilitator notes for assigned sessions.
- **Member:** joins meetings and uses participant tools.

Membership is scoped to one organization and can be pending, active, suspended, or removed. The same adult account may belong to multiple organizations without duplicating the account. Partner administrators must never gain L&F platform-admin access by virtue of their organization role.

## Tenant isolation requirements

Before partner access is enabled:

1. Create an explicit organization record for L&F and each partner tenant; do not treat a URL slug or `ministry_slug` as an authorization boundary.
2. Add an organization ID to meetings and every tenant-owned live object: room assignments, participant rosters, slide state, custom slides, polls, notes, attendance, and usage events.
3. Enforce membership and role checks in database policies and in every server route that uses a service-role client. Bind caller identity to `auth.uid()`; never accept an organization ID as proof of membership.
4. Use composite foreign keys/constraints where useful so a meeting, breakout room, participant assignment, and saved material cannot reference different organizations.
5. Make cross-organization resource sharing an explicit, revocable grant with source, license, and attribution metadata. Default to private.
6. Separate organization-owned content from L&F-owned Emmaus and study content. A partner may use shared materials only under an explicit permission/license setting.
7. Add audit events for membership changes, role changes, sharing, meeting access, exports, deletion, and usage adjustments.
8. Test tenant boundaries with synthetic users in at least two tenants before enabling partner enrollment or migrating production data.

Existing study sessions should be explicitly assigned to the L&F tenant during migration. Avoid a nullable tenant ID as the long-term model. Keep the migration additive and verify every affected query and policy before release.

## Studio capability roadmap

### Study-room essentials

- Keep gallery, shared teaching material, discussion, and private facilitator notes visible together with adjustable panels and useful saved layout preferences.
- Add an editable facilitator notebook per slide and session, clearly marked private, with autosave and a deliberate “show this to everyone” action.
- Save custom slides into an organization-owned deck when requested, while retaining an unsaved quick-slide option for in-meeting use.
- Add screen sharing only after explicit facilitator control, participant-visible sharing state, responsive/mobile behavior, and usage testing are in place.
- Improve breakout workflows with timers, broadcast instructions, room-level prompts, return-to-main controls, and a facilitator overview of room membership.

### Interactive study tools

- Scripture reading and passage posting, with translation/license information retained.
- Emmaus context, word studies, cross references, and teaching notes with attribution and a clear separation between published source material and facilitator notes.
- Discussion prompts, participant responses, Q&A queue, hand raising, reactions, polls, comprehension checks, and prayer prompts.
- Lesson templates, reusable slide decks, handouts, study agendas, and optional follow-up assignments.
- Attendance and participation summaries for facilitators; avoid turning spiritual growth into a score or ranking.

### Future opportunities

- Facilitator training rooms and organization onboarding.
- Couples, men’s, women’s, youth-adult safeguards permitting, and topic-based ministry sessions.
- Prayer gatherings with opt-in participation and clear privacy controls.
- Partner-hosted classes, workshops, conferences, and volunteer training.
- Optional captions/transcripts and recordings only after consent, retention, export, storage, and cost rules are approved. Keep recording off by default.
- Optional AI assistance for draft summaries or study preparation only if sources are visible, a human facilitator reviews the output, and it is never presented as Scripture or authoritative doctrine.

## Cost and fee model

Do not set a price from estimates alone. First record actual provider consumption for representative meetings, including participant-minutes, breakout-room use, screen sharing, storage, transcription, and any support/transaction costs. Give each tenant an in-app usage meter, included allowance, admin-set hard cap, and advance warning; do not allow surprise overages.

After the board and appropriate professional advisers review the operating model, a cost-recovery plan could use a modest monthly base amount with included usage and a clear, capped usage tier. Keep L&F's internal use distinct from partner billing, provide a waiver/scholarship path if approved, and make payment status changes auditable. Do not add payment collection until the organization is legally and operationally ready to receive and account for it.

## Governance and partner terms review

Use counsel and the board to review the actual bylaws and approve any needed amendment. Topics to bring to that review include:

- Authority to operate a technology/meeting service in furtherance of the nonprofit's stated purposes.
- Who may approve partners, set or waive cost-recovery fees, and suspend access.
- Partner eligibility, ministry alignment, and the fact that hosting does not necessarily imply endorsement.
- Ownership and permitted use of L&F, Emmaus, partner, and participant-created materials.
- Participant privacy, recording/transcription consent, retention, export, deletion, and incident response.
- Service availability, acceptable use, safeguarding expectations, cancellations, support, and dispute handling.
- Fee accounting, restricted/unrestricted treatment if applicable, refunds, waivers, and board reporting.
- Data-processing terms, user notices, brand use, liability allocation, and exit/migration obligations.

These are review topics, not prewritten legal language. Maintain a separate partner agreement and privacy/acceptable-use terms once counsel has reviewed them; do not attempt to fit all operational details into the bylaws.

## Recommended delivery sequence

1. Finish the meeting-room essentials, including a multi-device review of the gallery, private facilitator notes, screen share, room instructions, and timers.
2. Build and test the organization registry, L&F tenant mapping, organization membership roles, tenant-scoped meeting access, and audit events. Keep partner enrollment closed during this stage.
3. Add organization portal pages and tenant-owned study/slide libraries, then run isolation tests using synthetic organizations and users.
4. Add usage metering, hard limits, and an internal L&F cost dashboard before setting partner fees.
5. Complete board/counsel review, partner agreement, privacy terms, support process, and cost-recovery approval.
6. Pilot with one invited partner under a capped/no-overage plan, review actual cost and support workload, then decide whether to expand.

## Acceptance criteria for partner launch

- An organization admin can manage only their tenant's people, studies, decks, meetings, rooms, and usage.
- A user belonging to multiple tenants can switch portals without carrying authorization from one tenant into another.
- Every live API validates the meeting tenant and the user's active membership/role before privileged database access.
- RLS and synthetic-tenant tests show no cross-tenant reads, writes, room joins, slide posts, or data exports.
- Partner content is private by default; L&F/Emmaus content is shared only through explicit permission and attribution.
- Usage limits prevent unapproved cost overruns, and billing is disabled until governance approval.
- Users can understand recording, transcription, privacy, and content-sharing settings before joining a session.
