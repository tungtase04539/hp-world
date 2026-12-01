# NQCOLLIDE1 — collision audit; runtime fix rejected

Pinned hotfix base: `afacd1b3fc1504a543594d09fec225326018984a`. Job branch: `mac/NQCOLLIDE1`. Date: 2026-11-18. The stale local `noibo` ref was not used.

**NO-GO for the requested collision hotfix.** The tested collision prototype cuts off J1, creates another pocket near S9 and can relocate a saved player into the disconnected J1 area. It also still permits one sampled upper-floor opening and does not reliably prevent stair pop-up. The task explicitly authorizes an audit plus NO-GO instead of a partial collision change; this delivery follows that fallback. No prototype runtime changes remain in the branch.

The final branch contains reproducible audit/capture tools, nine audit regression cases, this report and an append to KNOWLEDGE.md. All bytes under `js/`, `css/` and `server/` match the pinned base. There are no NPC, crowd, bot, camera-volume, interaction, server or visual changes. Nothing was pushed, deployed or released; production, Docker, credentials and other jobs were not touched. No child agents were used.

## What the runtime does

`js/lm/thptnq_campus.js` creates the visible campus, its terrace surfaces and 2D solids. `js/world.js:18963` installs landmark polygons through `lmSolid` / `lmPush`. `js/main.js:361` recognizes a high deck, and `resolveAll` then bypasses the 2D world solids. The deck's `pushOutBelow` hook still runs. Therefore adding another ordinary footprint alone does not block the upper floor. The separate camera-volume path does not supply player collision.

`tryMove` and `updatePlayerOnFoot` at `js/main.js:554` and `:566` also matter to recovery: the frame caps displacement after collision resolution and then performs vertical grounding. At 60 Hz an idle push is limited to 0.055 m. A hook that proposes a safe point several metres away is not an atomic relocation. Calling that hook in isolation would give a false recovery result.

The audit executes those production functions verbatim, including the cap, slide/substeps and grounding, with only actors, traffic, animation and audio stubbed. It records hashes of the executed source. It also uses the original polygon and circular collision resolvers from `world.js`.

The J1 roof uses the D7 roof reference (`js/lm/thptnq_campus.js:424`). In the rejected prototype, blocking both existing tall walls and the part of this roof with less than 1.9 m headroom disconnects J1. Removing either group reconnects J1 in the graph. That identifies a route compatibility problem in this prototype; it is not a proof that every possible collision-only design is impossible.

## Deliverables and evidence

Committed files:

- `tools/qa/nqcampus/cam_audit.mjs`: explicit start pose, blocked-seed rejection and optional height-aware player collision checked at both incoming and destination foot heights. Its default camera-audit start remains the yard.
- `tools/qa/nqcampus/collision_audit.mjs`: base/candidate graph comparison, per-zone loss, door/anchor/front-area checks, reverse reachability, actual-frame movement/recovery probes and optional barrier ablations.
- `tools/qa/nqcampus/collision_capture.mjs`: isolated localhost Chrome/Metal keyboard probes. `--base` serves two pinned runtime files; `--runtime-root` serves those two files from a separate prototype tree. Neither changes the working game's source.
- `tests/nqcollide1_audit.test.mjs`: self-registering Node audit regressions, plain and preload compatible.
- `KNOWLEDGE.md`: append only, with all original bytes preserved.
- `docs/NQCOLLIDE1_REPORT.md`: identical to `E/NQCOLLIDE1_REPORT.md` and the requested jobs-out report. The E copy is ignored and is not committed.

Canonical evidence lives in `/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE1`:

- [Final branch JSON](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE1/final-branch-audit.json) and `final-branch-audit.md`: base versus delivered runtime.
- `rejected-prototype-audit.json` and `rejected-prototype-audit.md`: base versus the rejected collision experiment, including ablations.
- `REJECTED_PROTOTYPE.patch`: **rejected diagnostic artifact; do not apply to a shipping tree**. SHA-256: `02dcb79f711c34681a2937f5ce5b7e9b14d839f1c0b9f0390b045dc5e70f9df9`.
- `native-base/` and `native-rejected-prototype/`: capture receipts and before/after PNGs for D7_7 and D8_7.
- `named-tests/results.json`, `reference-tests/results.json`, `final-audit-runs.json` and their logs.

## Reachability results

The graph uses 0.25 m spacing and a 0.44 m player radius, starting at the main gate. It follows the existing multi-level surface rule, checks eight neighbours without diagonal corner cutting, and separately reverses its directed edges to test return to the gate. It compares the same lattice keys before and after.

| Measure | Pinned base | Final delivered branch | Rejected prototype |
|---|---:|---:|---:|
| Reachable nodes | 169,649 | 169,649 | 116,949 |
| Baseline nodes removed | 0 | 0 | 52,700 |
| Removed nodes labelled public/protected | 0 | 0 | 3,926 |
| Previously reachable nodes still standable but disconnected | 0 | 0 | 2,604 |
| Reachable nodes with a return path to the gate | 169,649 | 169,649 | 116,931 |
| Newly non-returnable reachable nodes | 0 | 0 | 18 |
| Changed geometry buffers | — | 0 | 0 |

The final runtime is unchanged, so every zone has zero removed nodes and every previously valid anchor/exit neighbourhood keeps its previous graph membership. **This is preservation evidence, not evidence that shell collisions have been fixed:** all 12 sampled upper-floor shell entries remain possible in the delivered runtime.

The rejected prototype's two lost regions contain 2,507 J1 deck nodes (seed `x=-270.70, y=6.13, z=262.05`) and 97 nodes near the S9 lower stair in `g_D8` (seed `x=-207.95, y=2.08, z=308.55`). The 18 reachable-but-not-returnable nodes lie near D3 at ground level; all coordinates are in `returnToGate.newCannotReturn` in the JSON.

The table below lists every zone for the **rejected prototype**, not the delivered branch. Ground zones include both shell interior and nearby approach space; a zone label alone is not permission to remove all its nodes. Stair labels can also include ground under a flight. The protected count intentionally flags more than the expected low-clearance removals for review.

| Zone | Base | Rejected prototype | Removed | Disconnected |
|---|---:|---:|---:|---:|
| D3_south_steps | 49 | 49 | 0 | 0 |
| D4_loggia_0.08 | 640 | 640 | 0 | 0 |
| D6_upper_floor | 8524 | 8238 | 286 | 0 |
| D7_rooms2 | 5937 | 12 | 5925 | 0 |
| D7_veranda_0 | 1082 | 1082 | 0 | 0 |
| D7_veranda_1 | 1823 | 1671 | 152 | 0 |
| D8_rooms2 | 7139 | 0 | 7139 | 0 |
| D8_veranda_0 | 1096 | 1096 | 0 | 0 |
| D8_veranda_1 | 1868 | 1722 | 146 | 0 |
| D9 | 818 | 818 | 0 | 0 |
| detail_Y5_platform | 145 | 145 | 0 | 0 |
| detail_Y5_step | 17 | 17 | 0 | 0 |
| g_D1 | 8953 | 0 | 8953 | 0 |
| g_D3 | 3238 | 18 | 3220 | 0 |
| g_D6 | 7725 | 0 | 7725 | 0 |
| g_D7 | 5440 | 370 | 5070 | 0 |
| g_D8 | 6322 | 10 | 6312 | 97 |
| g_D9 | 652 | 393 | 259 | 0 |
| g_G1a | 88 | 88 | 0 | 0 |
| g_G1b | 88 | 88 | 0 | 0 |
| g_J1 | 2504 | 368 | 2136 | 0 |
| g_J2 | 2729 | 435 | 2294 | 0 |
| g_N1 | 1401 | 1401 | 0 | 0 |
| g_yard | 67226 | 67226 | 0 | 0 |
| J1_A3_steps | 55 | 39 | 16 | 0 |
| J1_deck | 2780 | 0 | 2780 | 2507 |
| J2_A3_steps | 54 | 54 | 0 | 0 |
| J2_deck | 3194 | 3057 | 137 | 0 |
| P1 | 1584 | 1584 | 0 | 0 |
| S1 | 164 | 164 | 0 | 0 |
| S2 | 420 | 376 | 44 | 0 |
| S6 | 262 | 262 | 0 | 0 |
| S7 | 222 | 222 | 0 | 0 |
| S8 | 399 | 344 | 55 | 0 |
| S9 | 379 | 328 | 51 | 0 |
| street | 24632 | 24632 | 0 | 0 |

D6 remains reachable by the surviving route in this final experiment, but that does not satisfy the independent requirement to preserve J1. The yard, both gate zones, street, stage P1 and bike shed retain their counts. Upper veranda nodes, J2 deck nodes and A3 steps also lose nodes and have not been certified as safe removals.

Graph-only ablations of the rejected prototype:

| Barrier set | Reachable total | J1 deck | D6 upper floor |
|---|---:|---:|---:|
| All proposed barriers | 116,949 | 0 | 8,238 |
| Remove tall-wall group | 120,238 | 2,609 | 8,483 |
| Remove J1 low-roof group | 119,659 | 2,656 | 8,276 |
| Remove under-stair group | 117,711 | 0 | 8,238 |

These are diagnostics, not suggested shipping configurations: removing a required barrier simply reintroduces a reported bug.

## Doors, anchors and saved positions

The audit enumerates the main/side gates, both gate walkways and their inner points, yard, stage, d1, D3, L1, L2, flagpole, photo corner, board, plant, both stalls, drum stand point and teacher spot. Stage's relative elevation is converted to the actual surface height. In the rejected prototype, d1/D3/L1/L2 point checks still pass, but 31 baseline nodes within 1.5 m of D3 and 12 in front of L2 are removed. All other enumerated front regions have zero removed nodes. Where no yaw is available, the front check conservatively uses the full 1.5 m circle.

The flagpole's exact centre is already occupied by its collider on the base, so its exact point check fails on both versions; its surrounding reachable nodes remain. This is a baseline occupied-prop observation, not a new regression or a test failure.

`doorExit` preserves the actual outdoor entry position. The controller returns to that stored position/floor; its fallback is SITE.d1. Therefore checking only three fixed door centres cannot prove exit safety. The audit enumerates baseline reachable positions satisfying the real prompt radius and floor checks:

| Door | Baseline possible exit nodes | Rejected prototype | Old exit nodes removed | Final branch |
|---|---:|---:|---:|---:|
| d1 | 688 | 556 | 132 | 688 |
| L1 | 1,606 | 990 | 616 | 1,606 |
| L2 | 1,111 | 385 | 726 | 1,111 |

The rejected prototype must relocate previously stored exits that lie in the newly solid area. That relocation has not been proven. The saved-position counterexample is concrete:

- Start inside D7: `(-269.373123, 6.13, 257.845551)`.
- After six seconds of actual idle update frames: `(-271.517231, 6.13, 258.338301)`.
- It moved 2.2 m and is outside the new solid, but is on **J1_deck outside the main component**.

The same frame harness finds pop-up at low points of S2 lower, S8 lower, S9 lower and D9 (measured clearance approximately 0.4075, 0.3363, 0.3363 and 0.2799 m). Added push-out volumes do not prevent the post-cap grounding step from lifting these saved positions onto the slab. The upper-flight samples have clearance at least 1.9 m and appropriately do not require the guard.

The rejected prototype blocks 11 of the 12 sampled upper-floor entries; D7_1 remains open. The two photographed GPU samples are among the 11 blocked cases. No claim is made that those two images prove every wall/opening.

## Native GPU diagnostic

Both versions were served from an ephemeral localhost port with `?server=off&qa=1`, external requests blocked, and Chrome launched through `node tools/qa/gpulock.mjs run -- ...`. Renderer: **ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)**. TIER 1, 1280×720, native Metal; no software renderer.

Each probe uses pose placement only to establish its initial veranda position, then real `KeyW` input for 1.6 seconds. Both D7_7 and D8_7 enter an empty shell on the base; both remain on the veranda in the rejected prototype. Both runs complete with **0 page errors and 0 HTTP errors**. Receipts include runtime hashes and measured endpoints.

Images in each capture directory are `D7_7-before.png`, `D7_7-after.png`, `D8_7-before.png`, `D8_7-after.png`. Compare the base and rejected-prototype `*-after.png` images for the two shell-entry demonstrations.

| Sample | Base after walking | Rejected prototype after walking |
|---|---|---|
| D7_7 | [Inside shell](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE1/native-base/D7_7-after.png) | [Stopped at wall](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE1/native-rejected-prototype/D7_7-after.png) |
| D8_7 | [Inside shell](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE1/native-base/D8_7-after.png) | [Stopped at wall](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE1/native-rejected-prototype/D8_7-after.png) |

**This was a two-point diagnostic, not the required acceptance tour.** Both full upper verandas, two stairs up/down, L1/L2 entry and exit, bike shed and J deck circuits were not completed as an accepted runtime tour. There is no phone acceptance claim. Final runtime/visual byte identity and prototype geometry-buffer identity are recorded separately.

## Tests and command selection

The task contains an earlier instruction to run `test_select --run`, followed by the more specific ORCHESTRATOR 18/11 instruction: “Do NOT run the 53-minute test selector: run only the tests named below plus tests that reference the files you change, one file at a time, plain and with --import ./tests/net/register.mjs”. The later instruction was followed. No full suite or selector command was run.

`TEST_SELECT NOT_RUN reason=ORCHESTRATOR_2026-11-18_named_and_referencing_tests_only`

That line records the instruction decision; it is **not output from a selector execution**. No selector wait or Darwin skip was treated as a failure.

Every file below passed individually with both `node --test <file>` and `node --import ./tests/net/register.mjs --test <file>`:

| Test file | Cases per mode | Plain | Preload |
|---|---:|---|---|
| tests/nqcam2_camera.test.mjs | 10 | PASS | PASS |
| tests/nqcam2_exit.test.mjs | 3 | PASS | PASS |
| tests/hff_nq_camera.test.mjs | 9 | PASS | PASS |
| tests/nq/hfh_door_entry.test.mjs | 5 | PASS | PASS |
| tests/nq/nq12_world.test.mjs | 13 | PASS | PASS |
| tests/nq/nq13_integration.test.mjs | 20 | PASS | PASS |
| tests/nq/nqa34_world.test.mjs | 5 | PASS | PASS |
| tests/nq/nqa5_yard_acts.test.mjs | 8 | PASS | PASS |
| tests/nq/nq06_ceremony.test.mjs | 18 | PASS | PASS |
| tests/gfx_gbrhffu_handoff.test.mjs | 1 | PASS | PASS |
| tests/a14_phone_icons.test.mjs | 9 | PASS | PASS |
| tests/solo_public.test.mjs | 10 | PASS | PASS |
| tests/repo_hygiene_evidence.test.mjs | 1 | PASS | PASS |
| tests/nqcollide1_audit.test.mjs | 9 | PASS | PASS |

The spec's root-level `tests/hfh_door_entry.test.mjs` does not exist; the existing file is `tests/nq/hfh_door_entry.test.mjs` above. Reference searches in `tests/` found the camera test and new audit test for the changed tools, plus the three KNOWLEDGE-related tests above. The NX07 fixture comment mentions KNOWLEDGE but is not a test file. Total: **121 cases per mode, 242 passing executions, no skipped or failed cases on the delivered branch**.

The new test starts by importing `./net/register.mjs`, then dynamically imports repo modules. Against the pinned base tool through `TEST_TARGET_ROOT`, it produces **5 expected failures and 4 passing controls in each mode**. The failures cover selecting the true gate component, refusing a blocked seed, applying height-aware collision on upper decks, checking incoming foot height and preserving an explicitly supplied upper-floor reference. Controls cover diagonal cuts, the real recovery speed cap, post-cap grounding and reverse reachability. These are fails-on-base regressions for the **audit**, not successful gameplay-fix regressions. The required collision/recovery gameplay acceptance remains unmet.

There were no existing-test failures needing base/env classification. All four changed/new ESM files passed `node --input-type=module --check < file`. `git diff --check` passed, runtime identity was checked against the pinned base, and the rejected patch was reverse-checked against its isolated snapshot.

## Test oracles updated

None. No old assertion, census fixture, hash pin or provenance oracle was changed.

## Incidental

None. The report is explicitly requested; KNOWLEDGE was appended without rewriting existing bytes or line endings.

## Reproduction

Run from the job worktree. These commands reconstruct **only isolated job scratch trees** from local git objects. The patch remains rejected; keep it out of a shipping worktree. Every long command has a timeout. The original scratch trees are removed after evidence collection.

```sh
NQC_BASE=afacd1b3fc1504a543594d09fec225326018984a
NQC_OUT=/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE1
NQC_TMP=/Users/macstudio/hp-world-work/tmp/NQCOLLIDE1
mkdir -p "$NQC_TMP/base" "$NQC_TMP/rejected-prototype" "$NQC_OUT/rerun"
timeout 180 git archive "$NQC_BASE" js content lib tools/qa/nqcampus tests/net | timeout 180 tar -x -C "$NQC_TMP/base"
timeout 180 cp -R "$NQC_TMP/base/." "$NQC_TMP/rejected-prototype/"
timeout 30 git -C "$NQC_TMP/rejected-prototype" apply "$NQC_OUT/REJECTED_PROTOTYPE.patch"
timeout 300 node tools/qa/nqcampus/collision_audit.mjs --base-root "$NQC_TMP/base" --out "$NQC_OUT/rerun/final.json"
timeout 300 node tools/qa/nqcampus/collision_audit.mjs --base-root "$NQC_TMP/base" --root "$NQC_TMP/rejected-prototype" --ablations --out "$NQC_OUT/rerun/rejected.json"
timeout 120 node --test tests/nqcollide1_audit.test.mjs
timeout 120 node --import ./tests/net/register.mjs --test tests/nqcollide1_audit.test.mjs
TEST_TARGET_ROOT="$NQC_TMP/base" timeout 120 node --test tests/nqcollide1_audit.test.mjs
TEST_TARGET_ROOT="$NQC_TMP/base" timeout 120 node --import ./tests/net/register.mjs --test tests/nqcollide1_audit.test.mjs
timeout 1500 node tools/qa/gpulock.mjs run -- node tools/qa/nqcampus/collision_capture.mjs --base "$NQC_BASE" --out "$NQC_OUT/rerun/native-base"
timeout 1500 node tools/qa/gpulock.mjs run -- node tools/qa/nqcampus/collision_capture.mjs --runtime-root "$NQC_TMP/rejected-prototype" --out "$NQC_OUT/rerun/native-rejected"
```

The two `TEST_TARGET_ROOT` commands intentionally exit 1 with five assertions failing. The GPU tool serves only the campus-builder and footprints overrides; all other runtime files must match the recorded base. Source hashes in the JSON receipts verify this experiment's inputs. The graph uses the optional experimental `playerVolumeIndex` hook when present; a future different collision API must be wired into the audit explicitly.

## Limits and work still required

This is a static sampled audit. Moving actors and seasonal prop collisions are excluded. Exact anchor collision and a nearby graph node (within one diagonal grid step) are reported separately; that proximity is not a continuous-path proof. Lost-region grouping uses four directed neighbours, not an exhaustive strongly-connected-component decomposition of every possible spawn surface. Reverse reachability is exact for the generated eight-neighbour graph. Pre-existing orphan surfaces and every possible continuous saved position are not certified.

A safe follow-up needs a J1/A3 route that remains usable while real walls and low roof clearance both block the player, with zero newly isolated or one-way regions. It also needs recovery tested through the complete frame loop, preserving the intended floor and landing in the main component for every newly invalid stored door exit and saved position. Finally it must close the remaining sampled opening, cover every stair and all required blocks, and complete the full real-input GPU tour. Existing passing camera and interaction tests do not substitute for those proofs. No runtime workaround that drops one of these requirements was retained.

STATUS: NO-GO: rejected collision prototype isolates J1 and an S9 pocket, creates one-way nodes, and cannot safely recover saved/exit positions or prevent stair pop-up; the delivered branch leaves the gameplay bug unchanged.
