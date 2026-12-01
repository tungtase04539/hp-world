# NPCR1 — NPC runtime invariants and v2 tour entry

Pinned base: `5c8a6a010fbb23303f19b54172d42fa51818f2c4`. Branch: `mac/NPCR1`. Native arm64 Mac, Google Chrome 157.0.8103.51, ANGLE Metal / Apple M5 Ultra. The stale local `noibo` ref was not used.

Part A is committed as `554af67daaf8f3329cac6e59481d30b3a258c387` (`Sửa vị trí chờ NPC80 và quyền sở hữu chỗ đứng NPC4`). Part B is a separate commit titled `Bỏ thẻ chọn xuất thân khỏi ảnh tour QA v2`, containing the QA-only cleanup and this report. [Final commit IDs](/Users/macstudio/hp-world-work/jobs-out/NPCR1/evidence/commits.json).

## Reproduction and causes

Before production edits, the unchanged diagnostic on the pinned base, with `HPW_QA_EXTRA='&qaTier=3&v2=1&server=off'`, exited **1** under gpulock/Metal. It reproduced both unreachable slots at `(58,14)` and `(100,14)` and `NPC4.invalid=["street:1134"]`, with no JS errors. [Original stdout](/Users/macstudio/hp-world-work/jobs-out/NPCR1/evidence/base-tier3-v21-diag/stdout.log), [exit and exact command](/Users/macstudio/hp-world-work/jobs-out/NPCR1/evidence/base-tier3-v21-diag/exit.json).

1. The old padding expression `x=10+2*i,z=14` really produces those two coordinates. Tier 3 allocates 80 pool slots; tier 1 allocates 24, so slots 24 and 45 are absent there. Padded slots now use the existing guide anchor, checked by `world.findFree` for dry ground and collision clearance. Every slot remains in the diagnostic; no check or pool capacity was removed. [Placement](/Users/macstudio/hp-world-work/macq/wt/NPCR1/js/npcs.js:133), [world validation](/Users/macstudio/hp-world-work/macq/wt/NPCR1/js/world.js:771).
2. `street:1134` is **an authored NPC actor ID**, whose suffix indexes `scene.userData.npc4PropsPeople`; it is not a generated map street ID. [ID construction](/Users/macstudio/hp-world-work/macq/wt/NPCR1/js/npc4.js:183), [actor ID](/Users/macstudio/hp-world-work/macq/wt/NPCR1/js/npc4.js:225), [unchanged safety check](/Users/macstudio/hp-world-work/macq/wt/NPCR1/js/npc4.js:932).

The base probe found `street:1134` at `(108.71980363271584,18.07023191678817)`. It passes the actual terrain, water, footprint, collision, corridor and road predicates without reservations. NPC4 subsequently snaps the hidden pool slot `npc80_slot_48` from `(106,14)` to `(110.24264068711929,18.242640687119284)`, moving its four-metre reservation to about **1.533 m** from that already-created resident. This creates the invalid placement. The snapping pass runs after authored placement. [Measured base facts](/Users/macstudio/hp-world-work/jobs-out/NPCR1/evidence/base-probe.json), [snapping pass](/Users/macstudio/hp-world-work/macq/wt/NPCR1/js/npc4.js:233).

NPC4 now filters out NPC80 pool refs before creating reservations, snapping named residents or borrowing their rigs. This fixes the ownership error: NPC80 already assigns pool positions and renders its own rigs, while reserving its NPC4 share through the mutable budget. Legacy named NPCs retain their existing NPC4 path. [Fix](/Users/macstudio/hp-world-work/macq/wt/NPCR1/js/npc4.js:50), [existing pool allocation and budget contract](/Users/macstudio/hp-world-work/macq/wt/NPCR1/js/npc80/index.js:94), [existing rig rendering](/Users/macstudio/hp-world-work/macq/wt/NPCR1/js/npc80/index.js:135).

No stale/out-of-range `ROADS_DT` assignment or v2 street renumbering caused this failure. `js/mapdata.js` and all diagnostic predicates remain byte-identical to the pinned base. [Source hashes](/Users/macstudio/hp-world-work/jobs-out/NPCR1/evidence/source-hashes.json).

## Failing-first regressions

[New Node tests](/Users/macstudio/hp-world-work/macq/wt/NPCR1/tests/npcr1_runtime_invariants.test.mjs) use real `buildNPCs` and `createNpc4`, with minimal world/catalog fixtures and no browser or GLB decoding. The reachability test executes the unchanged `main.js` diagnostic method itself, including its original probes, collision resolution, heights and playable-disc test. It checks every pool slot and preserves the tier capacity. The NPC4 fixture preserves the measured reservation-collision geometry with one authored resident, validates its authored index and checks the real `npc4.check()` after construction for every tier and both v2 states.

- Pinned base: **6 pass / 6 fail**. Tiers 2/3 fail with exactly the two unreachable IDs/coordinates; all four v2-on NPC4 fixtures fail with `invalid=["street:0"]`, the minimized equivalent of `street:1134`. [Behavioral red output](/Users/macstudio/hp-world-work/jobs-out/NPCR1/evidence/base-regressions-invariants/stdout.log).
- Fixed: **12 pass / 0 fail / 0 skip**. [Green output](/Users/macstudio/hp-world-work/jobs-out/NPCR1/evidence/fixed-regressions/stdout.log). These 12 tests also passed in the selected run, as did the existing G12 real-boot tests for all four tiers and flag-off behavior.

Earlier harness setup attempts are retained in the evidence directory but are not counted as behavioral failing-first proof.

## Required runtime checks

All browser tools used their original `openGame` and gpulock with the Mac Metal preload, fresh contexts, pinned quality, and `server=off`. No software GPU option was used. The loopback static server served worktree files with the local immutable asset pin `0120be106238e95d8db230ce960061a1defa15ec` as the fallback for missing full/lite assets.

| Requested / actual tier | v2 | Unchanged diag exit | JS errors | HTTP errors | Raw stdout |
|---|---|---|---|---|---|
| 1 / 1 | 0 | 0 | 0 | 0 | [T1 v2=0](/Users/macstudio/hp-world-work/jobs-out/NPCR1/evidence/fixed-tier1-v20-diag/stdout.log) |
| 1 / 1 | 1 | 0 | 0 | 0 | [T1 v2=1](/Users/macstudio/hp-world-work/jobs-out/NPCR1/evidence/fixed-tier1-v21-diag/stdout.log) |
| 3 / 3 | 0 | 0 | 0 | 0 | [T3 v2=0](/Users/macstudio/hp-world-work/jobs-out/NPCR1/evidence/fixed-tier3-v20-diag/stdout.log) |
| 3 / 3 | 1 | 0 | 0 | 0 | [T3 v2=1](/Users/macstudio/hp-world-work/jobs-out/NPCR1/evidence/fixed-tier3-v21-diag/stdout.log) |

Each diagnostic prints ANGLE Metal / Apple M5 Ultra and `TẤT CẢ THỰC THỂ OK — 0 lỗi JS`. [Machine-readable runtime summary](/Users/macstudio/hp-world-work/jobs-out/NPCR1/evidence/runtime-summary.json).

`node tools/waterbfs.mjs` exited **0**, with **5/5** reachable destinations: Cửa sông Cấm, Bến Nghiêng Đồ Sơn, Hòn Dấu, Bến Cát Bà and Vịnh Lan Hạ. [Raw output](/Users/macstudio/hp-world-work/jobs-out/NPCR1/evidence/waterbfs/stdout.log).

## Part B — tour only

`openGame` starts the game and `cleanUI()` hides older title/HUD elements; neither hides the separately mounted `.v2-origin-layer`. Tour now adds a page-local, persistent stylesheet after that cleanup, covering late-mounted origin panels too. It neither chooses an origin nor changes a saved journey or product UI. [QA-only change](/Users/macstudio/hp-world-work/macq/wt/NPCR1/tools/tour.mjs:17).

Tier 3 / v2=1 tour completed **27 captures**, exit **0**, **NO JS ERRORS**. [Original output](/Users/macstudio/hp-world-work/jobs-out/NPCR1/evidence/fixed-tier3-v21-tour/stdout.log), [original images](/Users/macstudio/hp-world-work/jobs-out/NPCR1/evidence/fixed-tier3-v21-tour/screenshots).

All 27 captures were reviewed through three nearest-neighbour contact sheets; day/night Opera and aerial originals were also inspected. The origin card is absent. The aerial image remains mostly white/obscured and the needs HUD remains visible; those separate rendering/cleanup limitations are retained, without claiming a general visual-quality fix. [Contact-sheet map](/Users/macstudio/hp-world-work/jobs-out/NPCR1/evidence/fixed-tier3-v21-tour/contact-index.json).

## Selected tests and base/env comparison

Required command:

```sh
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 5c8a6a010fbb23303f19b54172d42fa51818f2c4 --run
```

Literal result:

```text
TEST_SELECT pass=2799 fail=28 files=223 ms=1063124 skip=19
```

The selector chose **223/1334 files, full=no**. Adding this report preserves exactly the same selected file set. The full suite was not run. All 12 new NPCR1 tests passed. [Raw selected output](/Users/macstudio/hp-world-work/jobs-out/NPCR1/evidence/selected-tests/stdout.log), [selection](/Users/macstudio/hp-world-work/jobs-out/NPCR1/evidence/selection-with-report.json).

All ten failing files were run again on the candidate and on the exact pinned base in this worktree. The base had no tracked diff; afterward `mac/NPCR1` and the saved tour change were restored. Each side produced **56 pass / 28 fail / 0 skip**, with the same 28 failing test identities and diagnostics. [Base state](/Users/macstudio/hp-world-work/jobs-out/NPCR1/evidence/base-control-state.json), [complete comparison](/Users/macstudio/hp-world-work/jobs-out/NPCR1/evidence/base-env-comparison.json).

| Classification | Existing test file | Failures | Matching base cause |
|---|---|---:|---|
| base/env | `tests/e10_hermetic_census.test.mjs` | 1 | The same two missing external-input declarations: NPC5 NK1b and NX117 talk lifecycle. |
| base/env | `tests/npc4_gpulock.test.mjs` | 1 | Mac compatibility polling is 250 ms; the test expects the original 3000 ms default. |
| base/env | `tests/nx87_overlap_fixture_contract.test.mjs` | 5 | Linux `prctl` is unavailable on Darwin. |
| base/env | `tests/v2/i1e_activation.test.mjs` | 1 | Linux `/proc` process census is unavailable. |
| base/env | `tests/v2/nx07_migration_scope.test.mjs` | 2 | The NX75 supervisor explicitly requires Linux `/proc` and `prctl`. |
| base/env | `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | The same unsupported supervisor/startup assertions on Darwin. |
| base/env | `tests/v2/nx76_phone_fixture_ownership.test.mjs` | 8 | The same NX08 shared-fixture startup exits 1. |
| base/env | `tests/pages/build_pages.test.mjs` | 2 | The same existing release-source refusals, including the stubbed dry-run check. |
| base/env | `tests/pages/glb_parts.test.mjs` | 1 | The same existing release-source refusals. |
| base/env | `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 3 | `/proc`-based fixture tracking cannot verify the input/helper and append barriers. |

Comparison retains full raw records. It normalizes generated scratch paths and volatile fixture PID/time/TAP-hash fields. The three release-source assertions also contain 24 existing diagnostic locations shifted by the inserted lines: `npc4.js` +3 and `npcs.js` +4. Every location was mapped through an unchanged source line to the pinned base; there were **zero unmapped/new locations**. All refusal text and remaining fixture fields match. No test assertion or release gate was changed.

The already-failed I1e fixture left two detached timer helpers because its Linux census cannot run. Only those verified owned process groups were reaped, allowing the original selector to finish and retain its failure. The paired controls performed the same cleanup on both revisions. [Original owned-helper cleanup](/Users/macstudio/hp-world-work/jobs-out/NPCR1/evidence/selected-fixture-cleanup.json), [candidate registered control](/Users/macstudio/hp-world-work/jobs-out/NPCR1/evidence/candidate-env-registered/exit.json), [base registered control](/Users/macstudio/hp-world-work/jobs-out/NPCR1/evidence/base-env-registered/exit.json).

## Scope and cleanup

Changes are limited to `js/npcs.js`, `js/npc4.js`, the new regression file, `tools/tour.mjs`, and this report. `tools/diag.mjs`, `js/main.js`, `js/mapdata.js`, `tools/waterbfs.mjs`, launch/gpulock and `KNOWLEDGE.md` remain unchanged. Lessons are recorded here because the job allowlist keeps `KNOWLEDGE.md` read-only.

The owned loopback server was closed after capture. Its temporary full/lite asset export was checked against all **2798 pinned file sizes** and removed; original logs, images and water debug output are retained. [Server cleanup](/Users/macstudio/hp-world-work/jobs-out/NPCR1/evidence/server-cleanup.json), [asset validation/cleanup](/Users/macstudio/hp-world-work/jobs-out/NPCR1/evidence/assets-setup-cleanup.json), [evidence inventory](/Users/macstudio/hp-world-work/jobs-out/NPCR1/evidence/inventory.json).

No push, deployment, production server restart, credential access or child agents. Release-tool tests used their committed stub and temporary fixtures. The GO verdict concerns the NPCR1 fixes and their new tests; Linux CI retains responsibility for rerunning the existing base/env cases after merge.

STATUS: GO
