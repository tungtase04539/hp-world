# NQCOLLIDE2 — collision prototype rejected by the no-trap gate

Pinned hotfix base: `cebe77f81901141eff417876f2d059bac93a0ebd`. Branch: `mac/NQCOLLIDE2`. Date: 2026-11-18. No diff, rebase or merge used the stale `noibo` ref.

**NO-GO for the gameplay hotfix.** The prototype blocks the twelve sampled upper-floor entries and makes the rescue atomic, but J1 remains disconnected. One of twenty rescued players lands immediately on that isolated deck. Two additional pockets remain under the S8/S9 landing areas. The task's hard safety fallback was applied: **all runtime changes were removed**. This is an audit/tools delivery, not a collision fix.

Every tracked byte under `js/`, `css/` and `server/` matches the pinned base. `js/main.js` still has exactly 1798 lines; `updateCamera` was never edited. No hash pin, content table, NPC, server, installer, camera volume or visual mesh change is delivered. Nothing was pushed, deployed or released. No child agents, production resources, credentials or other jobs' processes were used.

## Delivered files

- `tools/qa/nqcampus/collision_audit.mjs`: measures wall pressure for three seconds, records one-frame recovery, steers three stairs up/down using the production movement functions, compares three non-campus control traces, reports all reachable-but-not-returnable nodes and rejects incomplete safety evidence. `--frames` enables the extended proof; `--require-safe` exits 2 when the gameplay gate fails.
- `tools/qa/nqcampus/collision_capture.mjs`: A/B overrides all eight permitted runtime seams, including `main.js` and the interior controller. The earlier two-file overlay would measure a hybrid after a core movement change. Runtime hashes are recorded; the git read buffer accommodates `world.js`. Optional `--tmp-root` confines browser scratch to this job, after acquiring the host GPU lease.
- `tests/nqcollide2_proof.test.mjs`: eight self-registering Node regressions, compatible with plain and preload execution.
- `KNOWLEDGE.md`: append only; all 6,371,727 original bytes are preserved.
- This report: `docs/NQCOLLIDE2_REPORT.md`, identical to ignored `E/NQCOLLIDE2_REPORT.md` and `/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE2/NQCOLLIDE2_REPORT.md`.

## What was tested and rejected

The isolated experiment added campus-owned `playerSolids` with explicit vertical ranges to the existing terrace plan. A generic index in footprints read the live plans. Three movement-line changes applied the volumes on high decks, checked incoming/destination foot heights and ran recovery before `x0` and the frame displacement cap. A marked controller addition ran recovery after restoring the outdoor exit pose. None of these runtime additions remain in the branch.

The experiment retained veranda and stair approaches, the S2 rear-yard passage and the L1 doorway recess. It closed ground shells, upper D7/D8 shells, low stair/ramp regions and the actual low J1 roof strip. The static geometry buffers remained identical. The recovery searched a 0.25 m lattice for the nearest collision-free point within 0.1 m of the original foot height. That last rule was insufficient: **nearest free space is not necessarily in the gate component**.

The preserved patch is **REJECTED — do not apply to a shipping tree**:

- [REJECTED_RUNTIME.patch](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE2/REJECTED_RUNTIME.patch), SHA-256 `6a8d6729c89ad2af7fdcabc68d1f856eae224eede8d0c74bb333ed8ae2fb2988`.
- [Runtime snapshot manifest](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE2/rejected-runtime-manifest.json); `rejected-runtime/` contains the eight runtime files used by the GPU A/B capture. Only four differ from base.
- [Rejected prototype audit JSON](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE2/rejected-prototype-audit.json) and [zone table](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE2/rejected-prototype-audit.md).
- [Delivered-branch audit JSON](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE2/final-branch-audit.json), [zone table](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE2/final-branch-audit.md) and [validation receipt](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE2/final-validation.json).

## Hard safety gate

Both graphs use the same 0.25 m lattice, 0.44 m radius and main-gate seed. Eight directed neighbours are checked without diagonal corner cutting; a separate reverse traversal proves return to the gate. The harness executes `resolveAll`, `tryMove` and `updatePlayerOnFoot` from the selected runtime source, including the cap, sliding and vertical grounding. It records their source hashes. Moving traffic/NPCs and seasonal props are excluded from the static graph.

| Measure | Pinned base | Rejected prototype | Delivered branch |
|---|---:|---:|---:|
| Gate-reachable nodes | 169,649 | 114,631 | 169,649 |
| Removed base nodes | 0 | 55,018 | 0 |
| Removed nodes marked public by zone | 0 | 5,833 | 0 |
| Previously reachable, still standable, disconnected | 0 | 2,297 | 0 |
| Reachable nodes unable to return to gate | 0 | 0 | 0 |
| Sampled upper shell entries still possible (3 s each) | 12/12 | 0/12 | 12/12 |
| S2/S8/S9 real-frame up/down routes completed | 6/6 | 6/6 | 6/6 |
| Newly blocked starts recovered in one frame to gate component | N/A | 19/20 | N/A |
| Geometry buffers changed | — | 0 | 0 |

The public-zone count is conservative: it also includes nodes near allowed low-roof/under-stair removals. These removals have not been certified against the exceptions, and the gate does not silently waive them. Independently of that classification, the disconnected J1 component and failed rescue are decisive failures.

The rejected prototype leaves three surviving isolated regions:

| Region | Nodes | Exact seed (x, y, z) |
|---|---:|---|
| J1 deck | 2227 | (-270.95, 6.13, 262.55) |
| Ground pocket by S8 landing, g_D7 | 34 | (-222.95, 2.08, 245.30) |
| Ground pocket by S9 landing, g_D8 | 36 | (-205.95, 2.08, 311.55) |

All current door/interaction approach points except the already occupied flagpole centre remain individually reachable. However, four of the 68 baseline nodes within the drum's 1.5 m front region are removed. All other enumerated interaction fronts lose zero nodes. The flagpole centre is blocked by its existing prop on both versions; surrounding access is preserved.

Every zone below describes the **rejected prototype**. In the delivered branch, every zone has its base count and zero removed/disconnected nodes.

| Zone | Base | Rejected prototype | Removed | Still standable but disconnected |
|---|---:|---:|---:|---:|
| D3_south_steps | 49 | 49 | 0 | 0 |
| D4_loggia_0.08 | 640 | 640 | 0 | 0 |
| D6_upper_floor | 8524 | 7601 | 923 | 0 |
| D7_rooms2 | 5937 | 0 | 5937 | 0 |
| D7_veranda_0 | 1082 | 1055 | 27 | 0 |
| D7_veranda_1 | 1823 | 1480 | 343 | 0 |
| D8_rooms2 | 7139 | 0 | 7139 | 0 |
| D8_veranda_0 | 1096 | 1074 | 22 | 0 |
| D8_veranda_1 | 1868 | 1495 | 373 | 0 |
| D9 | 818 | 728 | 90 | 0 |
| J1_A3_steps | 55 | 27 | 28 | 0 |
| J1_deck | 2780 | 0 | 2780 | 2227 |
| J2_A3_steps | 54 | 54 | 0 | 0 |
| J2_deck | 3194 | 2774 | 420 | 0 |
| P1 | 1584 | 1584 | 0 | 0 |
| S1 | 164 | 164 | 0 | 0 |
| S2 | 420 | 305 | 115 | 0 |
| S6 | 262 | 262 | 0 | 0 |
| S7 | 222 | 222 | 0 | 0 |
| S8 | 399 | 284 | 115 | 0 |
| S9 | 379 | 284 | 95 | 0 |
| detail_Y5_platform | 145 | 145 | 0 | 0 |
| detail_Y5_step | 17 | 17 | 0 | 0 |
| g_D1 | 8953 | 0 | 8953 | 0 |
| g_D3 | 3238 | 74 | 3164 | 0 |
| g_D6 | 7725 | 0 | 7725 | 0 |
| g_D7 | 5440 | 192 | 5248 | 34 |
| g_D8 | 6322 | 10 | 6312 | 36 |
| g_D9 | 652 | 355 | 297 | 0 |
| g_G1a | 88 | 88 | 0 | 0 |
| g_G1b | 88 | 88 | 0 | 0 |
| g_J1 | 2504 | 251 | 2253 | 0 |
| g_J2 | 2729 | 275 | 2454 | 0 |
| g_N1 | 1401 | 1401 | 0 | 0 |
| g_yard | 67226 | 67043 | 183 | 0 |
| street | 24632 | 24610 | 22 | 0 |

J1 geometry is the unresolved route constraint: the D7 end wall closes one approach, while the low J1 roof strip and lightwell close the approach near A3. The experiment does not provide a certified legal lane through that junction. Graph ablations confirm the conflict; neither ablation is an acceptable fix because it removes a required barrier group:

| Barrier set | Gate-reachable nodes | J1 deck | D6 upper floor |
|---|---:|---:|---:|
| all | 114631 | 0 | 7601 |
| without_walls | 118422 | 2545 | 8439 |
| without_low_roof | 117118 | 2395 | 7665 |
| without_under_stairs | 115513 | 0 | 7601 |

[Plan diagnostic](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE2/j1-plan.png) shows the existing floor/lightwell, wall and low-roof arrangement. No doorway, roof lift or extra bridge was invented in the delivered model.

## Atomic rescue and interior exits

The extended proof uses **20 distinct, initially blocked shell positions**: twelve upper D7/D8 samples and eight ground samples spread across D1/D3/D6/D7/D8/J1/J2. Every endpoint is measured after exactly one 1/60 s production update, before any further idle frames.

The decisive counterexample is:

- Start inside D7: `(-269.3731234457727, 6.13, 257.84555090305844)`.
- After one frame: `(-272, 6.13, 258)` — a 2.631413 m atomic relocation.
- Same floor, no remaining solid overlap, **outside the gate component and unable to return**.

The other 19 samples pass same-floor, collision and forward/reverse component checks. This does not prove all possible saved/spawn/exit positions safe.

The door controller stores the actual entry pose; exits are not limited to three door centres. Graph enumeration of all baseline prompt/floor-eligible lattice positions shows why exhaustive exit recovery is still needed:

| Door | Base possible stored exit nodes | Candidate reachable nodes | Old exit nodes removed |
|---|---:|---:|---:|
| d1 | 688 | 556 | 132 |
| L1 | 1606 | 934 | 672 |
| L2 | 1111 | 332 | 779 |

The delivered branch preserves every baseline exit node. L1/L2 interaction and controller regressions pass in both Node modes, but the prototype's full set of removed exit poses was not replayed through rescue and the real controller. That acceptance item is NOT DONE.

## Non-campus controls

Three deterministic non-campus fixture routes execute the production movement functions, with campus volume registration absent. All 960 recorded frames are byte-identical between base and prototype. These cover a street, a raised deck and a low slab; they are controlled movement fixtures, not a full-city route survey.

| Control route | Frames | Base and candidate SHA-256 |
|---|---:|---|
| street | 320 | `a62147a7741e00ec39aad5184383b8cceeb8fd5ccf77fc0f5ea905e31dea35ec` |
| raised_deck | 320 | `70729503231fbc085f55aa1d7f0e6544b354c1983a9d779b993709eec6913544` |
| low_slab | 320 | `990af8714619806f199aa26a1898fc40ec838ff9028791d4ea6af48b8c4621b8` |

Existing stadium/deck, ride, NPC collision and rejoin fixtures also passed. The delivered runtime's full byte identity provides the stronger final isolation result.

## Native GPU evidence

Two before/after keyboard probes ran in isolated localhost Chrome through `node tools/qa/gpulock.mjs run -- ...`. Renderer: **ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)**; TIER 1, 1280×720. Both runs have **0 page errors and 0 HTTP errors**. The eight served runtime hashes match the audit's base/candidate hashes.

Each probe places only its initial veranda pose, then holds real `KeyW` for three seconds. Both base probes enter the empty shell; both prototype probes stop at the wall. All four after-images were visually inspected.

| Spot | Base after walking | Rejected prototype after walking |
|---|---|---|
| D7_7 | [Inside shell](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE2/native-base/D7_7-after.png) | [Stopped at wall](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE2/native-rejected-prototype/D7_7-after.png) |
| D8_7 | [Inside shell](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE2/native-base/D8_7-after.png) | [Stopped at wall](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE2/native-rejected-prototype/D8_7-after.png) |

Receipts: [base](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE2/native-base/capture.json), [rejected prototype](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE2/native-rejected-prototype/capture.json). Initial-pose PNGs are in the same directories. These are diagnostic screenshots of a rejected experiment, **not a complete acceptance tour**. The full keyboard tour through both stairs, L1/L2 entry/exit, J1↔D6 and the bike shed is NOT DONE; no Safari or phone acceptance is claimed.

## Tests and instruction precedence

The earlier host paragraph requests `test_select --run`; the later task-specific ORCHESTRATOR paragraph explicitly says “Do NOT run the 53-minute test selector or the full suite” and instead requires named/referencing tests individually in both modes. The later instruction was followed. No selector or full-suite command ran.

`TEST_SELECT NOT_RUN reason=ORCHESTRATOR_2026-11-18_named_and_referencing_tests_only`

This is the recorded instruction decision, **not output from a selector execution**. No slot wait or Darwin skip was treated as a failure.

Final validation: **23 files, 46 distinct file/mode combinations, 446 passing cases, 0 failures, 0 skips**. The final proof test was rerun after adding its separate one-way endpoint assertion (16 additional passing executions); raw logs therefore contain 462 passing final-phase case executions. Every file ran separately as `node --test <file>` and `node --import ./tests/net/register.mjs --test <file>`, with a 600 s per-file timeout and job-owned scratch directories.

| Test file | Cases per mode | Plain | Preload |
|---|---:|---|---|
| `tests/a14_phone_icons.test.mjs` | 9 | PASS | PASS |
| `tests/gfx_gbrhffu_handoff.test.mjs` | 1 | PASS | PASS |
| `tests/gfx_patch_audit.test.mjs` | 27 | PASS | PASS |
| `tests/hff_nq_camera.test.mjs` | 9 | PASS | PASS |
| `tests/ltstada_stadium.test.mjs` | 12 | PASS | PASS |
| `tests/ltstadb_seat.test.mjs` | 8 | PASS | PASS |
| `tests/net/mounted_rejoin_spawn.test.mjs` | 4 | PASS | PASS |
| `tests/net/takeover_rejoin_snap.test.mjs` | 4 | PASS | PASS |
| `tests/npcr1_runtime_invariants.test.mjs` | 12 | PASS | PASS |
| `tests/nq/hfh_door_entry.test.mjs` | 5 | PASS | PASS |
| `tests/nq/nq01_controller.test.mjs` | 22 | PASS | PASS |
| `tests/nq/nq06_ceremony.test.mjs` | 18 | PASS | PASS |
| `tests/nq/nq12_world.test.mjs` | 13 | PASS | PASS |
| `tests/nq/nq13_integration.test.mjs` | 20 | PASS | PASS |
| `tests/nq/nqa34_world.test.mjs` | 5 | PASS | PASS |
| `tests/nq/nqa5_yard_acts.test.mjs` | 8 | PASS | PASS |
| `tests/nqcam2_camera.test.mjs` | 10 | PASS | PASS |
| `tests/nqcam2_exit.test.mjs` | 3 | PASS | PASS |
| `tests/nqcollide1_audit.test.mjs` | 9 | PASS | PASS |
| `tests/nqcollide2_proof.test.mjs` | 8 | PASS | PASS |
| `tests/repo_hygiene_evidence.test.mjs` | 1 | PASS | PASS |
| `tests/solo_public.test.mjs` | 10 | PASS | PASS |
| `tests/tutorial3_ride.test.mjs` | 5 | PASS | PASS |

The required named list is fully included. Reference searches for the changed tools and KNOWLEDGE found the audit/proof tests plus `a14_phone_icons`, `solo_public` and `gfx_gbrhffu_handoff`; the evidence hygiene test was also run. Movement/fixture tests referencing the main movement path were retained as controls despite runtime restoration. The prototype separately passed 404 test-case executions (19 files, both modes). Green unit/fixture tests did not override the failed safety gate.

The new proof regressions are **8/8 red on the pinned base tools and 8/8 green on the branch**, in both modes. They detect a speed-capped pseudo-rescue, a free but disconnected endpoint, a reachable-but-nonreturnable endpoint, flight pop-up, public-node loss, a newly introduced one-way trap, duplicate/incomplete proof samples, route teleport shortcuts and an incomplete A/B overlay manifest. These are fails-on-base regressions for the audit tooling; no gameplay fix is claimed.

Evidence: `prototype-tests/results.json`, `final-tests/results.json`, `final-extra/results.json`, `fails-on-base/results.json` and their per-file logs in the job output directory. There were **no existing-test failures requiring base/env classification**.

All three delivered ESM files passed `node --input-type=module --check < file`; `git diff --check` passed. Runtime identity, 1798 main lines, append-only KNOWLEDGE bytes and capture/audit source-hash equality are recorded in `final-validation.json`. A fresh isolated rebuild from the rejected patch reproduced all graph, recovery, stair, ablation and trace measurements and all runtime hashes (`replay-rejected.json`, expected exit 2). The final gameplay audit deliberately exits **2** with `--require-safe`: its unchanged runtime still permits all twelve sampled upper shell entries, has no newly blocked rescue samples and lacks the remaining full acceptance proofs. Zero removed nodes in that final audit is preservation evidence only.

## Test oracles updated

None. No assertion, hash pin, provenance fixture or count snapshot was changed.

## Incidental

None. The report and KNOWLEDGE append are explicitly requested. `E/` is ignored and is not committed.

## Acceptance items not delivered

| Requested item | Result |
|---|---|
| Height-aware upper wall/shell collision | NOT DONE in delivered runtime; twelve-point prototype demonstration only. |
| Close all seven ground shells while retaining real entries | NOT DONE; prototype data rejected, full six-spots-per-block/floor matrix incomplete. |
| Under-stair/ramp exclusion without pop-up | NOT DONE; sampled flight checks improved, two landing pockets remain. |
| Low J1 roof exclusion with a legal J1↔D6 lane | FAILED; J1 is disconnected. |
| Atomic rescue into the nearest same-floor main component | FAILED; 1/20 sampled rescues lands on isolated J1. All exit/anchor/spawn cases remain uncertified. |
| Full native keyboard acceptance tour | NOT DONE after the hard safety failure. |

## Reproduction

Use only isolated job scratch trees and the pinned commit. The temporary trees used for the runs are removed after validation; retained evidence stays in jobs-out. The rejected patch must never be applied to a shipping worktree.

```sh
# From the NQCOLLIDE2 worktree; create two empty job-owned scratch directories.
mkdir -p /Users/macstudio/hp-world-work/tmp/NQCOLLIDE2/base
mkdir -p /Users/macstudio/hp-world-work/tmp/NQCOLLIDE2/candidate
timeout 120 zsh -c 'set -o pipefail; git archive cebe77f81901141eff417876f2d059bac93a0ebd js lib content tests/net tools/qa/nqcampus | tar -x -C /Users/macstudio/hp-world-work/tmp/NQCOLLIDE2/base'
timeout 120 zsh -c 'set -o pipefail; git archive cebe77f81901141eff417876f2d059bac93a0ebd js lib content tests/net tools/qa/nqcampus | tar -x -C /Users/macstudio/hp-world-work/tmp/NQCOLLIDE2/candidate'
timeout 30 git -C /Users/macstudio/hp-world-work/tmp/NQCOLLIDE2/candidate apply /Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE2/REJECTED_RUNTIME.patch
HPW_NO_DEPLOY=1 timeout 600 node tools/qa/nqcampus/collision_audit.mjs --base-root /Users/macstudio/hp-world-work/tmp/NQCOLLIDE2/base --root /Users/macstudio/hp-world-work/tmp/NQCOLLIDE2/candidate --out /Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE2/replay-rejected.json --frames --ablations --require-safe
# Expected exit: 2 (NO-GO). Omit --root to audit the delivered, unchanged runtime.
HPW_NO_DEPLOY=1 timeout 1200 node tools/qa/gpulock.mjs run -- node tools/qa/nqcampus/collision_capture.mjs --runtime-root /Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE2/rejected-runtime --out /Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE2/replay-native --tmp-root /Users/macstudio/hp-world-work/tmp/NQCOLLIDE2/browser
TEST_TARGET_ROOT=/Users/macstudio/hp-world-work/tmp/NQCOLLIDE2/base timeout 120 node --test tests/nqcollide2_proof.test.mjs
TEST_TARGET_ROOT=/Users/macstudio/hp-world-work/tmp/NQCOLLIDE2/base timeout 120 node --import ./tests/net/register.mjs --test tests/nqcollide2_proof.test.mjs
# Expected: eight audit-regression failures per base mode.
```

STATUS: NO-GO: J1 remains disconnected and atomic rescue can place a player on its isolated deck.
