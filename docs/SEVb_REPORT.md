# SEVb — street-event NPC shelter

The shelter effect now selects each NPC's authored wet anchor and route whenever its current schedule block is in an affected zone. The implementation and its new tests are complete. Acceptance is **NO-GO** because a required regression needs two count-only fixture updates outside the authorized write set.

Base: `5a3d75c049b1d2fd84a0b33dcd1f362f6671fd99`. Branch: `mac/SEVb`. Implementation commit: `eb1d0897241bb0b04617cb255216d0fa097bd130`. The final report commit is recorded separately in `E/commit.json`; `E` denotes the job's supplied evidence directory. No comparison uses the local `noibo` ref.

## Design and behavior

`createStreetShelter({events,world_v2})` takes an immutable copy of the two real tables, validates all eight zones through `streetScheduleForDay`, and rejects invalid rules or seed with `TypeError`. Its frozen `zonesAt({day,hourFloat})` result contains sorted active shelter zones. Activity is half-open, `startHour <= hourFloat < endHour`, and the private FIFO cache retains at most four game days. Invalid time, including throwing properties, produces `TypeError`. There is no wall clock, random source, fetch or timer in this module.

`npcStateAt` accepts a duck-typed source without importing the new module. It validates an indexed snapshot of at most eight distinct zones, then selects wet data using global rain OR membership of the **current block's** `place.zone`. Invalid sources fail through `NPC_STATE_UNAVAILABLE`, even during global rain. A custom iterator cannot hide invalid stored entries; that review case first failed behaviorally in `E/validation-red.log` and passes in the final tests. The sole successful-state shape addition is `wet:boolean`; all 80,000 absent-source comparisons preserve every base field, with equal SHA-256 digests in `E/without-shelter.json`.

The client owns one validated source for its state queries, render slots, solo relationship backend and meeting getter. It reads the two additional tables alongside the existing anchors and paths, and only becomes ready after source validation. Server default loaders create the same source from real content. Injected content that omits shelter retains its prior behavior. Food proof cloning copies parsed geometry separately from the functional source.

Meetings evaluate each candidate's planned block and day, including next-day windows, and use that state's actual anchor. The reminder still reads exactly the existing two geometry URLs. Shelter changes use the same immediate pure time-dependent selection as the G12 global-rain flip.

## Caller census

The pre-edit pinned-base grep captured 338 hits with a decision per hit in `E/census.txt`. The expanded read-count finding below is appended there. Every changed path is inside WRITE_SET or the two explicit incidental allowances.

| Caller | Decision and reason |
| --- | --- |
| `js/shared/v2/npc_schedule.js` | Changed: validate the source and select wet anchor/route; publish `wet`. |
| `npcsNear` in the same file | Unchanged: already forwards the complete options object. |
| `js/npc80/index.js` | Changed: parallel table reads, readiness validation, all three state call sites, solo backend, `streetShelter()`. |
| `js/npc80/schedule.js` | Changed: forward `options.shelter`. |
| `js/v2/solo/npc.js` | Changed: talk latency samples, public state and gift composition share the source. |
| `js/v2/solo/npc_gift.js` | Changed: both gift proximity samples receive the source. |
| `js/v2/solo/food_proofs.js` | Changed: food/teacher presence uses the injected source. |
| `js/v2/npc_meet.js` | Changed: planned-state anchor selection and reminder proximity use the source getter; no new fetch. |
| `js/phone/npc_contacts.js` | Changed: inject the supplied port or world's NPC80 source getter. |
| `js/shared/v2/world/street_help.js` | Changed: cache a source per `data.tables` and validate routes using `state.wet`. |
| `js/shared/v2/story/npc_targets.js` | Changed: pass shelter in direct mode; supplied snapshot remains authoritative. |
| `server/src/api/npc.js` | Changed: default real-content shelter source; existing v2 gate and lazy load remain. |
| `server/src/game/npc_rel.js` | Changed: state and existing latency policy use the source and resolved wet flag. |
| `server/src/game/v2/food_proofs.js` | Changed: default source and injected-source support; preserve immutable geometry. |
| `server/src/game/quest3_world.js` | Changed: default source load and story target forwarding. |
| `server/src/game/v2/npc_gift.js` | Unchanged: already calls the source-aware `npcState` provided by `npc_rel`. |
| `js/shared/v2/npc80/vendor.js` | Unchanged: deliberate dry vendor/catalog geometry. |
| `js/v2/integration/ports.js` | Unchanged: content validation deliberately exercises both global-weather modes. |
| `server/scripts/route_census.mjs` | Unchanged: route inventory uses its deliberate dry geometry oracle; no route change. |
| `tools/qa/npcm_identity.mjs` | Unchanged: diagnostic oracle and fixed off-shelter instants. |
| `js/npcs.js`, street-event/world integrations | Unchanged: existing feature gates and lifecycle own activation. |
| `tests/v2/g12_client.test.mjs` | Incidental only: three fetch counts change from 83 to 85. |
| `tools/qa/i1d_fixtures.mjs` | Incidental only: two real `prepared.tables` rows added to the strict NPC content map. |
| `tests/v2/nx175_meet.test.mjs` | Unchanged: its two-URL whitelist continues to pass. |
| `tests/v2/fixtures/nx42/registration_probe.mjs:50–51` | Unchanged, **required scope blocker**: both counts pin 83; required table reads yield 85. |

## Validation

Every long command used the job-owned deadline helper, with detached child process groups and ownership checks before timeout signaling. The BASE-only I1e replay timed out after its Linux-only `/proc` scan failed. The same selected candidate fixture required cleanup of its two verified live descendants; its original failure remains in the log. The broad selector's deadline lost transient PIDs during group checks, so its expired server coordinator was stopped only after a fresh individual ancestry/cwd check. The full suite was not run. Exact command arguments, cwd and exits are retained in `E/*.exit.json`; raw logs remain alongside them.

| Gate | Result | Evidence |
| --- | --- | --- |
| A0 guidance and base contracts | PASS, exit 0; all 14 required/forbidden checks match the pinned base | `requires.json`; repository `CLAUDE.md` and relevant `KNOWLEDGE.md` sections read |
| A1 caller/fixture census | FAIL: newly discovered NX42 count-only edit is outside the allowed set | `census.txt`, `census-raw.txt`, `regression-v2.log`, `base-nx42.log` |
| A2 base red | Expected exit 1, 0 pass / 2 fail / 0 skip | `base-red.tap`, `base-red.exit.json` |
| A2 final with register | PASS, exit 0, 16 pass / 0 fail / 0 skip | `final.tap`, `final.exit.json` |
| A2 plain Node, self-registering | PASS, exit 0, 16 pass / 0 fail / 0 skip | `plain.log`, `plain.exit.json` |
| A3 deterministic midpoints | PASS: all 39 shelter occurrences across days 0–9 and eight zones; 3,120/3,120 client/solo/default-server states equal, 100%; 274 NPC position moves | `witness.json` |
| Absent-source base parity | PASS: 80 NPCs × 500 instants × 2 weather modes = 80,000 equal base states after removing `wet` | `without-shelter.json` |
| A4 named v2 regressions | Exit 1, 233 pass / 1 fail / 0 skip on both runs; failure is the owned NX42 read-count consequence | `regression-v2-final.log`, `regression-v2-final.exit.json` |
| A4 hermetic and GDD checks | PASS, exit 0, 31 pass / 0 fail / 0 skip | `regression-hermetic.log`, `regression-hermetic.exit.json` |
| A4 named server regressions | PASS, exit 0, 110 pass / 0 fail / 0 skip | `regression-server.log`, `regression-server.exit.json` |
| A4 content i18n | PASS, exit 0 | `i18n-content.log`, `i18n-content.exit.json` |
| A4 JS i18n | base/env, exit 1 on both trees: identical 9,149 findings after normalizing source offsets and inspected-file count | `i18n-comparison.json`, `i18n-js.log`, `base-i18n-js.log` |
| A4 brand check | PASS, exit 0 | `brand.log`, `brand.exit.json` |
| A4 broad selector | Exit 124; `full=false`, 541/1,588 files selected; server group interrupted. Footer is authentic but does not certify completion of those 541 files | `selection.json`, `selected.log`, `selected.exit.json`, `base-comparison.json`, `expired-selector-cleanup.json` |
| A4 narrowed selector after timeout | Exit 1; `full=false`, 43 files completed, 602 pass / 15 fail / 10 inherited skips; 14 failures reproduce on BASE, one is the NX42 scope blocker | `narrow-selection.json`, `selected-narrow.log`, `selected-narrow.exit.json`, `narrow-base-comparison.json` |
| A4 post-commit NX111 check | PASS, exit 0, 1 pass / 0 fail / 0 skip; newly committed module is available through `HEAD` | `nx111-after-commit.log`, `nx111-after-commit.exit.json` |
| A4 detached BASE cleanup | Pending confirmation under MAC HOST RULES: orphaned fixture pair prevents the requested cleanup sequence | `base-orphan-proof.json`; confirmation requested for PIDs 46481/46483 |
| A5 GPU / diag / waterbfs / tour | N/A, assigned to the laptop gate; no visual or owner approval claimed | No GPU validation was performed |
| A6 scope / provides / whitespace | PASS, exit 0: allowed paths only, all five Provides match, no whitespace errors | `scope.json`, `incidental.diff`, `diff-stat.txt` |

The first base failure is exactly `SEVb npc.n77_chi_loan stayed at npc.n77_chi_loan.a0 during k8.1.1`; the server base failure is `NPC_TOO_FAR !== ok at the wet point`. The candidate accepts that wet point and rejects the dry point with global weather false. Other-zone NPCs, equal dry/wet blocks, global rain, malformed sources, planned meetings, default food loaders, story targets, pooled rendering and off-shelter street help are covered by the new file.

The broad runner printed `TEST_SELECT pass=4300 fail=36 files=541 ms=2822051 skip=18` after its interrupted server child exited. The file count is its planned selection. The completed footer records comprise 33 reproduced base/env assertion failures and the one NX42 scope blocker; aggregate parent failures and the interrupted server group account for the runner's remaining failure count. Base comparisons match the test name, assertion line and primary diagnostic. Five dynamic DOM/temp/controller payloads differ beyond normalized paths; their full diagnostic hashes and original logs are retained, without claiming byte-identical payloads. The indexed-array validation review change was followed by fresh focused tests and the complete named v2 regression command. The narrowed run covers that final source tree.

The broad server phase also observed two pre-existing failures (`/work` and `/proc`), reproduced in `base-env-i1a-i1e-server.log`. A pre-commit NX111 run could not obtain the newly staged module through `git show HEAD`; `nx111-after-commit.log` records the follow-up against the implementation commit.

The second and final selector run narrowed to five named files: the new SEVb regression, G12 schedule/client/server and NX42 story targets. Its dependency selection completed all 43 files with `full=false` and printed `TEST_SELECT pass=602 fail=15 files=43 ms=599758 skip=10`. The CLI reports `base=files` for this explicit filter; the supplied pinned `--base` argument and original broad selection remain recorded. All 16 SEVb tests pass in that run. `narrow-base-comparison.json` accounts for every failure: 14 base/env and the same one NX42 blocker. There are exactly two selector `--run` attempts.

The named NX42 regression passes on a detached pinned-base worktree and fails on the candidate with `85 !== 83`. It is **not** classified as base/env. The implementation must read both tables; changing loader behavior to evade this count would hide the required I/O. The remaining required fix is an owner-authorized expansion of the incidental allowance:

```diff
--- a/tests/v2/fixtures/nx42/registration_probe.mjs
+++ b/tests/v2/fixtures/nx42/registration_probe.mjs
@@
-  assert.equal(globalThis.nx42Reads.length, 83);
-  assert.equal(new Set(globalThis.nx42Reads).size, 83);
+  assert.equal(globalThis.nx42Reads.length, 85);
+  assert.equal(new Set(globalThis.nx42Reads).size, 85);
```

This patch is supplied for review only and is not applied. Required assertions remain intact. The detached BASE worktree is retained pending confirmation to stop BASE I1e fixture PIDs 46481/46483. Both cwd and the first process's open fixture log identify this job, but the parent is now PID 1, so its live ancestry cannot satisfy the binding host rule. No signal has been sent to that pair. The user confirmation request and `E/base-orphan-proof.json` document the cleanup block; removing the worktree is deferred until that action is resolved.

## Gaps and integration handoff

Umbrellas and visual rain remain a separate presentation gap: the NPC simulation now shelters deterministically, but this change adds no umbrella renderer, local rain particles or visual acceptance evidence. G12 flip parity is retained: the position immediately recomputes from the current time and wet route, with no interpolation or transition state. Players, shop demand, taxi delay and candle decoration remain outside this task. There are no new routes, wire fields, database tables, migrations, content keys or UI strings; only the local successful NPC state adds `wet`.

The read-only trace files are preserved. Apply the following producer/test field update to the existing `street_event_shelter` row once acceptance is cleared; retain its current `id`, `gdd`, `promise` and `consumer` fields:

```json
{
  "id": "street_event_shelter",
  "producer": {
    "file": "js/shared/v2/npc80/shelter.js",
    "pattern": "effects\\.shelter===true"
  },
  "test": {
    "file": "tests/v2/sevb_shelter.test.mjs",
    "pattern": "SEVb shelter event moves zone NPCs to their wet anchors"
  }
}
```

## SEVb (2026-11-13)

Use the authored wet route as the single simulation decision and propagate its resolved `wet` flag to route validators. Reconstructing wetness from global weather alone makes local event authority disagree with rendering. A source holding functions must stay outside `structuredClone` of parsed geometry. Future meeting windows need their actual game day, not today's day reused with another hour. Fetch censuses must also search custom counters such as `nx42Reads`, beyond generic `fetches.length`; a required extra read can expose an out-of-scope fixture pin even when all behavioral tests pass. On a shared Mac, check Linux-only process collectors before spawning and retain PID/parent/cwd ownership records from launch. `KNOWLEDGE.md` remains read-only; this section is the append-ready lesson.

STATUS: NO-GO: required 83-to-85 read-count updates in tests/v2/fixtures/nx42/registration_probe.mjs:50-51 are outside WRITE_SET/Incidental.
