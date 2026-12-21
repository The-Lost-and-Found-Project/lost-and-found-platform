// Static, no-network release-file integrity guard. NEVER applies SQL.
// Supabase hosted history diverges from this repository: #181.
// Keep the release bundle allowlist narrow; do not automate a bulk db push.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync,readdirSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {dirname,join,resolve} from "node:path";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const directory=join(root,"supabase","migrations");
// The offline bundle contains only these nine reviewed candidate migrations.
const expected=[
["20261105170653_restrict_anon_emmaus_table_grants.sql","9bde78e0509c4185a16defffa79052c8c99e69fb73e1c8bedfe40eb934b176d0"],
["20261105173628_verify_donor_email_before_history_access.sql","03e722ef5cd709c397c1726642cf411815a231b5689a7c16a9d2b806497a8fec"],
["20261105174247_grant_authenticated_ministry_access.sql","5f47224f22e92e543e3bbe765b72a4b8948b597b37641f4ecfa213ac9ba7440d"],
["20261105182138_grant_authenticated_study_path_access.sql","b5598e63776610ca7ad6f993ea7585c567538b3959deb11b52ebdc79ec542069"],
["20261105195229_restrict_study_auth_helper_rpc_visibility.sql","694990ef7335d61f28426a7df8a6bcf010936a2eb567c0be653e102c611d16c6"],
["20261110153802_atomic_ministry_publication_notifications.sql","8fe0660acfc3c8e94dddb3a33467b3ab4f7b7e41cc4af79563d3b2c9ceb5f515"],
["20261110181936_restore_notifications_schema_baseline.sql","1664fa8b04b51fc47e08ef76f53b374c9d21270e7632e23dc633a615abf48478"],
["20261110194736_restrict_notification_member_update_columns.sql","b0797f2e9519bb9ad6c5b15387bcf3cf3b047866d9f2679212822a5a6f1b169c"],
["20261124113000_add_notification_push_retry_claims.sql","1632357bec2c481a57742dd0ac33fa90d6540b0e2012ca8c35e41366f2c5ea15"]
];
// Exact current-main migrations are recognized and hash-pinned, but never
// included in the nine-file targeted bundle. Any new migration or edit
// forces review rather than silently broadening the deployment scope.
const currentBase=[
["20261214160000_harden_public_read_and_prayer_trigger_functions.sql","db2d1b2bd5da35db10933d48ba0bbdd4f5d3a7f480d8d0c6c15d893def9cb2d1"],
["20261111182457_marriage_journey_private_progress.sql","49a03ddf4071ae1ffeb092ad9783600e54f7bc0db5d7d2beded4609f5da96bed"],
["20261111184730_marriage_mentor_consent.sql","2ee8724b5b46fa4025baeb40382a32d875014c3e3220b072591bb8fd8ceaf717"],
["20261111234134_marriage_journey_assignments.sql","cd9d60d80277f1dbfcd9819157943bbd8d2d58d9837b0d5c32376e00053dc3f7"],
["20261111235017_group_only_daily_path_discussions.sql","9d5ff4e82d4f43b0c4906d4c1f4e20f29f8bbf38376122aa0563fa4ae4728197"],
["20261112001027_marriage_couple_assignments.sql","3bfd3c45d06fa459051914a226755a14482a890760f208c921545e292d084981"],
["20261112013759_bind_rls_helpers_to_caller.sql","0745e57895e9d6d488cae3361785786df3b3d8bccd0264c35eccbbcf8f89fd85"],
["20261112014942_pin_trigger_search_paths.sql","d5675617c79690dc57cc7592973ade45e9b09f8fc092b0deb4a2c5782d668442"],
["20261112090000_harden_prayer_request_member_guard.sql","435e6f9d922d94a809a27487d774651b0ba97d916cc1629b838bb95f540a14a4"],
["20261112093000_harden_sensitive_table_anon_privileges.sql","7efa291e33eca6bfe6f4355a92d507f6c6738727bb928f8c3c0fbac8a3c21ec9"],
["20261112110000_live_study_interactive_feed.sql","7789d02c91cd1029b31c768258defd0b519b0565d15f56de4cd32913a84e122d"],
["20261124100000_disable_public_directory_rpc.sql","0f41c1294188c7c73e6050bbe1078d8a7ace2350ee67bb92b44d074612583ec3"],
["20261130211820_study_format.sql","9c35e6de1982c24c2db9ab13198463a81a437e540814e1b8eba857ffe75171a1"]
];
// December L&F Live schema changes are pinned separately from the November
// offline release bundle. They still require exact review before CI accepts them.
const liveStudio=[
["20261201180000_lf_live_custom_slide_state.sql","580da7da5ad76fa7469307dafe3ce9814bd2b0d6b2d3732f48c294db992b9856"],
["20261201190000_lf_live_breakout_rooms.sql","d5821791b004aac0597af1c911d2027c645573044b449a2fce6c70f5d9335432"],
["20261201212657_live_facilitator_private_notes.sql","633b8a459ce4696169c739b0326e122908defc7d0726688da8fd4b41cb0a4283"],
["20261201220630_lf_live_breakout_briefings.sql","344db9f8b8e425306a0594c942201ce8f9efc90c000980d05866508a0f34132e"],
["20261201225310_lf_live_general_meetings.sql","040d67dcf0d91b57d784b8f8cd5e0aeea57951adf8425bb932978b5bd92f3e77"],
["20261203221059_live_slide_templates.sql","1c8e9be4a53602c8c7263aef8ec1531630156ea7adfa2373c245f5cece1bbc92"],
["20261208203000_live_direct_contact_atomic.sql","9dc4fad3b5f717d14bdf0702c95a41a903706d9919e9f90ecce9179ef9b8886f"],
["20261209190000_live_communication_cursor_pagination.sql","8c33be4bf1a31c2a34dd6d155395ab32ba23ed10f8cd44099118032a75721c8f"],
["20261209200000_live_recap_notifications.sql","65ba5c3af45b1d3274ab1f7566b335075d50d6b00c63f4e51f7e83e11dded06e"],
["20261209210000_live_communication_retention.sql","cfd6f31a459ea893ef0f46f62bf84d8d3885f261d58139a5cf25ed88be3731da"],
["20261210001000_live_host_room_chat_observation.sql","bf0d813975ad244c809988c17996102108b357c08ea0a236384e4e943d87abf8"],
["20261210002000_live_slide_customization.sql","ce5bd8201ea5c0947fe508517217179f94cf1d10925376e8c2c4680e10b96587"],
["20261214140000_fix_live_communication_retention_privileges.sql","3855c3b574150c54363000adadea6151fbabb026a092dd22e8d6b76515be7838"]
];
const auditedFixes=[
 ["20261201193500_isolate_study_group_membership_helper.sql","3dc62b5569f616d1a1a717f7f1eb10a405d4f4681e48a4ed95444058444439df"],
 ["20261203190000_ministry_content_audiences_and_assignments.sql","c8d6fc6d7d893de252d64db4c81f0a76552dacf7665eb9962b551949a3531662"],
 ["20261203220000_isolate_ministry_content_policy_helpers.sql","512fd9f50513d67f594618318604fbf6dc81606b6bc80a516f2bb14d18a2b869"],
 ["20261214150000_restore_member_learning_progress_privileges.sql","c520648539ac37fdff3d776d6b939aad6d2087aac652ec02268b600daea54818"],
 ["20261214160000_harden_public_read_and_prayer_trigger_functions.sql","da7072784eab6617420b3984e3559e7b4a0a11c129188472c0b1e03cd55d14be"],
 ["20261214170000_harden_study_session_rsvp_search_path.sql","1574780bc8a15796eaafd8224039c04e1b3e1b037fef2d6bd38a8c0ef8d5923c"]
];
// #400: exact, already-hosted historical grants; NOT approved for reapplication.
// See docs/study-slide-boundary-review.md and PR #401 for follow-up restrictions.
const historicalStudyGrants=[
 ["20261204010000_restore_authenticated_study_participant_read.sql","5ba920b6d407dcb8258fe20ad26217afb07f74c802cb6d96521a50c0580ac77a"],
 ["20261204010500_restore_authenticated_study_surface_read.sql","c4df5ce3616f4e2f6070d3c7323cda72c1736a3b5cf7571850b435d52bf43f24"]
];
// Prayer-care alert already installed in production as 20261207191808.
// Historical source pin only; not part of the offline release bundle.
const historicalPrayerCare=[
 ["20261207191808_notify_admins_of_prayer_requests.sql","3e5aed35f6756427e316128d5718421525d51a538cc07956b985a15e0744647b"],
 ["20261207193203_prayer_care_admin_audit.sql","cf867a0caed85af16ae6d0c8aa8841656be1c57aac2c2e7e57cf98e6e6204110"]
];
// Already-hosted communications SQL (20261207195811); repository differs only in final semicolon/newline.
const historicalCommunications=[
 ["20261207200000_live_session_communications.sql","4453fb0cceede5be453f8230589f79744ef88b62c60fe3af46e579af573ee601"],
 ["20261207202223_live_communication_unified_storage.sql","add8e7ff2f9614ae1f60a3dc063dda33a3e6e47c1401d50b5de52af293683de2"]
];
// #182 is a separately reviewed prerequisite, never part of this bundle.
const prerequisite=[
 "20261110224156_restore_daily_path_release_gate.sql",
 "4bde447ba135721a60f9fbfe7bc40824d5bf40e31ed16a3d6d123bfe7579c6a0"
];
const actual=readdirSync(directory).filter(x=>/^202611\d{8}_.*\.sql$/.test(x)).sort();
const actualDecember=readdirSync(directory).filter(x=>/^202612\d{8}_.*\.sql$/.test(x)).sort();
const allowed=[...expected,...currentBase].map(x=>x[0]);
const allowedDecember=[...liveStudio,...auditedFixes,...historicalStudyGrants,...historicalPrayerCare,...historicalCommunications].map(x=>x[0]);
const hasPrerequisite=actual.includes(prerequisite[0]);
if(hasPrerequisite)allowed.push(prerequisite[0]);
assert.deepEqual(actual,allowed.sort(),"Unexpected November migration file or version. Review #181 and amend the allowlist before release.");
assert.deepEqual(actualDecember,allowedDecember.sort(),"Unexpected December migration file or version. Review the schema change before release.");
for(const [name,hash] of [...expected,...currentBase,...liveStudio,...auditedFixes,...historicalStudyGrants,...historicalPrayerCare,...historicalCommunications,...(hasPrerequisite?[prerequisite]:[])]){
 const actualHash=createHash("sha256").update(readFileSync(join(directory,name))).digest("hex");
 assert.equal(actualHash,hash,`Migration changed without review: ${name}. Re-review the SQL and update the manifest deliberately.`);
}
if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
 console.log("RELEASE SCOPE VALID: 9 reviewed release migrations, 12 pinned current-base migrations, 13 pinned L&F Live migrations, 6 pinned audit remediations, 2 pinned historical study grants, 2 pinned historical prayer-care migrations, and 2 pinned historical communications migrations match.");
 console.log("Only the 9 reviewed release migrations enter the offline bundle.");
 console.log("NO DATABASE ACTION TAKEN. Hosted history differs from repository (#181).");
 console.log("DO NOT run unrestricted 'supabase db push' against L&F Production.");
}
export {expected, currentBase, liveStudio, auditedFixes, historicalStudyGrants, historicalPrayerCare, historicalCommunications, directory};
