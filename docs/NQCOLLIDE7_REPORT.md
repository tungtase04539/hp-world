# NQCOLLIDE7 report

## Release decision

**NO-GO.** FACT A's shell-band defect is repaired, re-baked and passes the structural collision gates. It is not approved to ship: the mandatory 200-seed paired controller still loses to collision OFF in S8/up/follow (170 vs 171) and S8/down/fixed (137 vs 140). FACT B is **NOT DONE**. Two campus-scoped tangent-slide trials were rejected because they did not meet the per-cell completion and stall thresholds. Neither movement trial is in the branch.

This decision comes from this deliverable's acceptance failures, not the unrelated base/environment regression failures listed below. A higher aggregate completion count is not a substitute for the required per-cell parity.

| Task item | Delivered state |
| --- | --- |
| 1: shell gap | Implementation, certificate, bake, all-stair audit and regressions complete; fallback release acceptance fails two A/B cells |
| 2: edge slide | NOT DONE; both tested implementations rejected and removed |
| 3: full gate | Required tests green in both modes; schema-6 full audit correctly red |
| 4: packaged browser acceptance | Measured results below; natural-route acceptance is red |

- Worktree/branch: `/Users/macstudio/hp-world-work/macq/wt/NQCOLLIDE7` / `mac/NQCOLLIDE7`.
- Pinned base: `b0bb8aeb9a4d0ac1beb2d89dd211c50c661defcb`; no stale noibo comparison or rebase.
- Runtime commit: `f9d8d2b1c` (Vietnamese commit message). QA/source-bound package gate commits: `30da4ff44`, `0f1770f2a`, `8451bdca4`. Report-only commits may follow; all 17 packaged runtime seams are hashed against committed sources.
- Native arm64 macOS, Apple M5 Ultra, Chrome ANGLE Metal through gpulock. Phone results are touch emulation at qaTier=1, not physical-phone performance measurements.
- No push, deployment, release, production access, or child agents.

## FACT A: cause, repair and geometry proof

D7/D8 room shells stopped at foot height 4.8 m and resumed at 5.9 m. An upper-flight body could enter the shell footprint through that vertical opening, then become unable to change tread when descending into the lower shell. The fix adds `_shell_stairband` volumes over exactly that missing band, with the same stairwell cuts as the upper shell. Drawn geometry is unchanged.

The independent removal certificate now treats those room footprints continuously through the stair band. Sweep eligibility therefore excludes the body-wall overlap consistently with the new runtime solids. The existing bake tool regenerated all 597 safe points against BOTH pinned-base and branch navigation graphs; no baked coordinate was edited by hand. In particular `(-259.7, 5.388333, 255.8)` is replaced by `(-260.95, 5.388333, 256.05)`.

The shell audit covers all 18 authored stair/step surfaces, including S1/S2/S6/S7/S8/S9, both J/A3 approaches, D3, D9 and Y5. No other adjacent shell has the same internal vertical-band opening. Every audited surface passes:

| Surface | Test columns | Band gaps |
| --- | --- | --- |
| J1_A3_steps | 18 | 0 |
| J2_A3_steps | 18 | 0 |
| D3_south_steps | 9 | 0 |
| D9 | 288 | 0 |
| S2_lower | 36 | 0 |
| S2_upper | 36 | 0 |
| S2_landing | 3 | 0 |
| S8_lower | 36 | 0 |
| S8_upper | 36 | 0 |
| S8_landing | 3 | 0 |
| S9_lower | 36 | 0 |
| S9_upper | 36 | 0 |
| S9_landing | 3 | 0 |
| S1 | 15 | 0 |
| S6 | 15 | 0 |
| S7 | 15 | 0 |
| detail_Y5_platform | 3 | 0 |
| detail_Y5_step | 3 | 0 |

The lattice now rejects a state when every unrescued attempt fails to change tread height, even when sideways movement is possible. Actual overlapping flat-deck support at J/A3 is distinguished from tread support. An existing Y5 sampling error was corrected: additional radius-offset samples must remain within the authored 0.30 m step width.

- Lattice: 22,517 starts, 6,039,200 real production movement frames, 0 all-direction stuck states, 0 tread locks, 0 rescue starts/moves, 0 random-walk escapes.
- Point-count reconciliation: 22,938 old samples minus 361 newly excluded shell/body overlaps minus 60 invalid out-of-width Y5 samples = 22,517.
- Ground-side under-stair guard: 1,208 points, 0 failures.
- Graph: 119,497 base nodes / 119,473 branch nodes; 24 certified removals, 0 protected removals, 0 newly disconnected nodes, 0 disconnected standable nodes.
- Safe points: 597, all valid. Mesh/buffer geometry hash unchanged. Existing wall and outside-campus movement probes pass.

Files: `js/lm/thptnq_campus.js`, `collision_certificate.mjs`, `collision_stairs.mjs`, `collision_manifest.mjs`, `collision_audit.mjs` under `tools/qa/nqcampus/`, plus the new natural-controller and package proofs. `KNOWLEDGE.md` is append-only. `js/main.js` and `js/footprints.js` are byte-identical to the pinned base; main remains exactly 1,798 lines.

## FACT A: full before/after A/B

Fresh Mac replay of the supplied controller: 200 seeds in each stair/direction/yaw/collision cell, 30 s deadline, eight quantised input directions, seeded sideways taps, fixed yaw or lagging mouse-look yaw. Each matrix contains 4,800 runs (2,400 ON/OFF pairs). Both TIER 1 and TIER 3 produce the same final counts. OFF removes only `landmarkCollision`; unchanged drop/parapet guards remain active.

Counts are out of 200. Stall counts refer to episodes over 1 s; multiple episodes may occur in one run. Edge classification prioritises the actual drop-guard refusal over solids beneath the drop. Full exact poses, blockers, seeds and timing are in the JSON artifacts.

| Stair | Direction | Yaw | Base ON | Base OFF | Final ON | Final OFF | Final ON % | ON stalled runs | Edge episodes | Wall episodes | Other/guard | Rescues |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| S9 | up | fixed | 135 | 131 | 135 | 131 | 67.5% | 100 | 457 | 5 | 10 | 0 |
| S9 | up | follow | 164 | 163 | 164 | 163 | 82.0% | 67 | 304 | 0 | 0 | 0 |
| S9 | down | fixed | 132 | 139 | 139 | 139 | 69.5% | 77 | 229 | 0 | 5 | 0 |
| S9 | down | follow | 198 | 200 | 200 | 200 | 100.0% | 45 | 47 | 0 | 0 | 0 |
| S8 | up | fixed | 123 | 121 | 123 | 121 | 61.5% | 105 | 479 | 0 | 7 | 0 |
| S8 | up | follow | 170 | 171 | 170 | 171 | 85.0% | 53 | 237 | 0 | 1 | 0 |
| S8 | down | fixed | 127 | 140 | 137 | 140 | 68.5% | 88 | 273 | 0 | 6 | 0 |
| S8 | down | follow | 199 | 200 | 200 | 200 | 100.0% | 44 | 52 | 0 | 0 | 0 |
| S2 | up | fixed | 190 | 190 | 190 | 190 | 95.0% | 64 | 118 | 3 | 1 | 0 |
| S2 | up | follow | 200 | 200 | 200 | 200 | 100.0% | 7 | 8 | 0 | 0 | 0 |
| S2 | down | fixed | 183 | 195 | 196 | 195 | 98.0% | 59 | 107 | 0 | 1 | 0 |
| S2 | down | follow | 199 | 200 | 200 | 200 | 100.0% | 1 | 1 | 0 | 0 | 0 |

Aggregate ON improves from 2,020/2,400 to 2,054/2,400; OFF is 2,050/2,400. Both S8 deficits remain a release failure. The repaired shell wedges disappear, but unchanged inner-edge drop refusals still dominate. Source-bound final proofs: `ab-final-200.json`, `ab-final-t1-200.json`; fresh pinned baseline: `ab-base-native-200.json`.

## FACT B: NOT DONE

The old x-only/z-only slide cannot follow a skewed tread edge. A trial helper projected the refused movement onto the supporting campus terrace's local axes, only inside the campus ring and only after a drop refusal. Every attempted candidate was rechecked by the existing wall, water, drop and parapet guards. One variant tried projection before the axis fallbacks; another tried it after useful axis fallbacks.

Both trials improved climbs, but natural corner cutting at the U-turn still produced prolonged slot-edge stalls during descent. Neither safely meets completion >=97% in EVERY cell and zero non-wall stalls >1 s. The trials were removed completely; there is no separate FACT B runtime commit to ship accidentally. The two patches and their full matrices are retained as rejected evidence only.

| Stair | Direction | Yaw | Shell-only ON | First ON | First OFF | Last ON | Last OFF | First non-wall stalls | Last non-wall stalls |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| S9 | up | fixed | 135 | 200 | 192 | 200 | 192 | 61 | 55 |
| S9 | up | follow | 164 | 200 | 200 | 200 | 200 | 2 | 5 |
| S9 | down | fixed | 139 | 141 | 142 | 143 | 142 | 300 | 302 |
| S9 | down | follow | 200 | 200 | 200 | 199 | 199 | 2 | 6 |
| S8 | up | fixed | 123 | 199 | 192 | 199 | 192 | 70 | 44 |
| S8 | up | follow | 170 | 200 | 200 | 200 | 200 | 1 | 4 |
| S8 | down | fixed | 137 | 132 | 136 | 139 | 143 | 328 | 268 |
| S8 | down | follow | 200 | 200 | 200 | 198 | 198 | 1 | 2 |
| S2 | up | fixed | 190 | 199 | 199 | 191 | 191 | 28 | 44 |
| S2 | up | follow | 200 | 200 | 200 | 200 | 200 | 2 | 0 |
| S2 | down | fixed | 196 | 166 | 162 | 199 | 198 | 197 | 6 |
| S2 | down | follow | 200 | 187 | 186 | 200 | 200 | 4 | 0 |

Evidence: `edge-slide-trial.patch`, `ab-slide-200.json`, `edge-slide-fallback-trial.patch`, `ab-fallback-200.json`. All trial cell counts are out of 200. A separate shell-trimming experiment was also rejected because it introduced seven disconnected standable islands and extra wall wedges (`ab-trim-200.json`, `trim-runtime.log`); it is not delivered.

Since FACT B is withheld, movement/drop-guard code outside the campus is unchanged. No general slide behaviour or camera code is introduced. The unchanged drop guards and ledges are not waived by the shell repair.

## Gates and exact commands

Commands run from the worktree; all long commands have explicit deadlines. Test scratch uses `/Users/macstudio/hp-world-work/tmp/NQCOLLIDE7`. Evidence lives under ignored `E/` and is copied to the named job output, never committed as an evidence directory.

```sh
timeout 120 node tools/qa/nqcampus/collision_bake.mjs --base-root E/base --out E/bake-final.json --write
timeout 600 node tools/qa/nqcampus/collision_natural_stairs.mjs --seeds 200 --out E/ab-final-200.json --require-safe
HP_TIER=1 timeout 600 node tools/qa/nqcampus/collision_natural_stairs.mjs --seeds 200 --out E/ab-final-t1-200.json --require-safe
HP_TIER=1 TMPDIR=/Users/macstudio/hp-world-work/tmp/NQCOLLIDE7 timeout 1200 node tools/qa/nqcampus/collision_audit.mjs --base-root E/base --out E/final-audit-t1.json --frames --require-safe --capture-base E/browser-base --capture-branch E/browser-final --capture-stairs E/browser-stairs --natural-proof E/ab-final-t1-200.json
```

The full schema-6 audit exits 2, correctly failing only `natural_controller_regression` with the two S8 cell deficits. Exact output:

```text
NQCOLLIDE3_AUDIT {"base":119497,"branch":119473,"removed":24,"protectedRemoved":0,"disconnected":0,"geometryUnchanged":true,"safe":false,"failures":["natural_controller_regression"]}
```

The initial default-TIER-3 audit also detected a T1 native-receipt tier mismatch. It was rerun with matching HP_TIER=1; the source-bound natural-controller failure above is the final audit verdict.

Required files ran individually in BOTH modes:

```sh
timeout 300 node --test <file>
timeout 300 node --import ./tests/net/register.mjs --test <file>
```

`tests/nqcollide3_certificate.test.mjs`, `tests/nqcollide3_runtime.test.mjs`, `tests/nqcollide4_merge.test.mjs`, `tests/nqcollide6_stairs.test.mjs`, `tests/nqcollide7_natural_stairs.test.mjs`, `tests/nqcollide7_package.test.mjs`: PASS in both modes. The direct-reference list (`direct-tests.txt`) contains 14 files / 28 runs, all exit 0 (`direct-tests.tsv`). The final new natural test has 8 pass / 0 fail; the same test against TEST_TARGET_ROOT=E/base has 1 pass / 7 fail in both modes. The package regression is also green on branch / red on base in both modes. New tests self-register on their first statement and dynamically import repository modules afterwards.

```sh
TEST_TARGET_ROOT=E/base timeout 300 node --test tests/nqcollide7_natural_stairs.test.mjs
TEST_TARGET_ROOT=E/base timeout 300 node --import ./tests/net/register.mjs --test tests/nqcollide7_natural_stairs.test.mjs
TEST_TARGET_ROOT=E/base timeout 300 node --test tests/nqcollide7_package.test.mjs
TEST_TARGET_ROOT=E/base timeout 300 node --import ./tests/net/register.mjs --test tests/nqcollide7_package.test.mjs
node --input-type=module --check < <changed-js-or-mjs-file>
```

## Packaged browser proof

The public package is built with deployment disabled and served only on an ephemeral loopback port. No source fallback is permitted when `--dist` is set. `collision_package.mjs` verifies the exact release transforms and served bytes of all 17 runtime seams against Git at the package commit. Early T1 receipts use runtime commit f9d8d2b1c, the full PC natural matrix uses 30da4ff44, and the phone and PC wall/tour captures use 0f1770f2a. The final code package is rebuilt at 8451bdca4 and checked again with walls, tours, doors, parapets and the three repro poses (`browser-final-code`). All have identical runtime bytes (`final-source-equivalence.json`). Package version/manifest evidence is retained.

```sh
HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false timeout 1200 node tools/deploy_pages.mjs --project phocang --commit HEAD --dry-run --out E/dist
HPW_NO_DEPLOY=1 timeout 4500 node tools/qa/gpulock.mjs run --timeout-sec 4200 -- node tools/qa/nqcampus/collision_capture.mjs --dist E/dist --out E/browser-natural-t3-full --tier 3 --natural-only --natural-seeds 10 --parapets --require-safe --tmp-root /Users/macstudio/hp-world-work/tmp/NQCOLLIDE7
HPW_NO_DEPLOY=1 timeout 4500 node tools/qa/gpulock.mjs run --timeout-sec 4200 -- node tools/qa/nqcampus/collision_capture.mjs --dist E/dist --out E/browser-natural-phone --tier 1 --phone --natural-only --natural-seeds 10 --parapets --require-safe --tmp-root /Users/macstudio/hp-world-work/tmp/NQCOLLIDE7
HPW_NO_DEPLOY=1 timeout 1200 node tools/qa/gpulock.mjs run --timeout-sec 1100 -- node tools/qa/nqcampus/collision_capture.mjs --dist E/dist --out E/browser-final-t3 --tier 3 --tour --repros --parapets --tmp-root /Users/macstudio/hp-world-work/tmp/NQCOLLIDE7
HPW_NO_DEPLOY=1 timeout 1200 node tools/qa/gpulock.mjs run --timeout-sec 1100 -- node tools/qa/nqcampus/collision_capture.mjs --dist E/dist --out E/browser-final-code --tier 3 --tour --repros --parapets --tmp-root /Users/macstudio/hp-world-work/tmp/NQCOLLIDE7
HPW_NO_DEPLOY=1 timeout 900 node tools/qa/gpulock.mjs run --timeout-sec 800 -- node E/safari_boot.mjs
```

The dry-run writes 4,605 files / 1,369 MB and returns 2 because the deliberately disabled wrangler executable reports logged out at `whoami`; no upload occurs. Both pinned-base and branch build plans have zero planner errors (`build-plan-ab.json`). Chrome consumes the package's actual JS/CSS/assets; the Safari attempt and its result are recorded separately below.

| Capture | Complete | Result | Parapets | Page errors | HTTP errors | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| Pinned base / T1 | True | 12 wall pushes, 10 tours, L1=True, L2=True | - | 0 | 0 | browser-base/capture.json |
| Shell fix / T1 | True | 12 wall pushes, 10 tours, L1=True, L2=True | - | 0 | 0 | browser-final/capture.json |
| Edge routes / T1 | True | 12/12 deliberate edge routes | 2/2 | 0 | 0 | browser-stairs/capture.json |
| Natural PC / T3 | True | 121/132 finish; 113/132 meet all route thresholds | 2/2 | 0 | 0 | browser-natural-t3-full/capture.json |
| Natural phone / T1 | True | 126/132 finish; 118/132 meet all route thresholds | 2/2 | 0 | 0 | browser-natural-phone/capture.json |
| Walls/doors PC / T3 | True | 12 wall pushes, 10 tours, L1=True, L2=True; non-repro rescues=0 | 2/2 | 0 | 0 | browser-final-t3/capture.json |
| Final code package / T3 | True | 12 wall pushes, 10 tours, L1=True, L2=True; non-repro rescues=0 | 2/2 | 0 | 0 | browser-final-code/capture.json |

Natural routes use real Playwright keyboard and mouse events on PC, and real CDP touch events through the existing virtual joystick on phone (eight direction choices, 50/60 radius, walk mode). Poses are set only at route starts. Mouse-look yaw is applied by drag events, not by writing the movement vector. The exact sampled input, position, yaw and wrapped rescue count are saved per frame sample. Natural-route pass means reached within 30 s, max stall <=1 s, and no walking rescue.

| Device | Stair | Direction | Yaw | Runs | Finished | All thresholds | Max stall s | Placement rescues | Walking rescues |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Natural PC / T3 | S1 | down | fixed | 1 | 1 | 1 | 0.000 | 0 | 0 |
| Natural PC / T3 | S1 | down | follow | 1 | 1 | 1 | 0.008 | 0 | 0 |
| Natural PC / T3 | S1 | up | fixed | 1 | 1 | 1 | 0.000 | 0 | 0 |
| Natural PC / T3 | S1 | up | follow | 1 | 1 | 1 | 0.000 | 0 | 0 |
| Natural PC / T3 | S2 | down | fixed | 10 | 10 | 10 | 0.453 | 0 | 0 |
| Natural PC / T3 | S2 | down | follow | 10 | 10 | 10 | 0.337 | 0 | 0 |
| Natural PC / T3 | S2 | up | fixed | 10 | 8 | 8 | 7.218 | 0 | 0 |
| Natural PC / T3 | S2 | up | follow | 10 | 10 | 10 | 0.129 | 0 | 0 |
| Natural PC / T3 | S6 | down | fixed | 1 | 1 | 1 | 0.000 | 0 | 0 |
| Natural PC / T3 | S6 | down | follow | 1 | 1 | 1 | 0.000 | 0 | 0 |
| Natural PC / T3 | S6 | up | fixed | 1 | 1 | 1 | 0.000 | 0 | 0 |
| Natural PC / T3 | S6 | up | follow | 1 | 1 | 1 | 0.000 | 0 | 0 |
| Natural PC / T3 | S7 | down | fixed | 1 | 1 | 1 | 0.000 | 0 | 0 |
| Natural PC / T3 | S7 | down | follow | 1 | 1 | 1 | 0.005 | 0 | 0 |
| Natural PC / T3 | S7 | up | fixed | 1 | 1 | 1 | 0.001 | 0 | 0 |
| Natural PC / T3 | S7 | up | follow | 1 | 1 | 1 | 0.000 | 0 | 0 |
| Natural PC / T3 | S8 | down | fixed | 10 | 10 | 9 | 1.105 | 0 | 0 |
| Natural PC / T3 | S8 | down | follow | 10 | 10 | 10 | 0.203 | 0 | 0 |
| Natural PC / T3 | S8 | up | fixed | 10 | 6 | 5 | 5.756 | 0 | 0 |
| Natural PC / T3 | S8 | up | follow | 10 | 10 | 9 | 1.138 | 0 | 0 |
| Natural PC / T3 | S9 | down | fixed | 10 | 10 | 8 | 3.375 | 0 | 0 |
| Natural PC / T3 | S9 | down | follow | 10 | 10 | 10 | 0.401 | 0 | 0 |
| Natural PC / T3 | S9 | up | fixed | 10 | 6 | 4 | 7.179 | 0 | 0 |
| Natural PC / T3 | S9 | up | follow | 10 | 9 | 8 | 7.687 | 0 | 0 |
| Natural phone / T1 | S1 | down | fixed | 1 | 1 | 1 | 0.037 | 0 | 0 |
| Natural phone / T1 | S1 | down | follow | 1 | 1 | 1 | 0.000 | 0 | 0 |
| Natural phone / T1 | S1 | up | fixed | 1 | 1 | 1 | 0.038 | 0 | 0 |
| Natural phone / T1 | S1 | up | follow | 1 | 1 | 1 | 0.001 | 0 | 0 |
| Natural phone / T1 | S2 | down | fixed | 10 | 10 | 10 | 0.385 | 0 | 0 |
| Natural phone / T1 | S2 | down | follow | 10 | 10 | 10 | 0.296 | 0 | 0 |
| Natural phone / T1 | S2 | up | fixed | 10 | 7 | 7 | 7.821 | 0 | 0 |
| Natural phone / T1 | S2 | up | follow | 10 | 10 | 10 | 0.384 | 0 | 0 |
| Natural phone / T1 | S6 | down | fixed | 1 | 1 | 1 | 0.038 | 0 | 0 |
| Natural phone / T1 | S6 | down | follow | 1 | 1 | 1 | 0.000 | 0 | 0 |
| Natural phone / T1 | S6 | up | fixed | 1 | 1 | 1 | 0.037 | 0 | 0 |
| Natural phone / T1 | S6 | up | follow | 1 | 1 | 1 | 0.001 | 0 | 0 |
| Natural phone / T1 | S7 | down | fixed | 1 | 1 | 1 | 0.038 | 0 | 0 |
| Natural phone / T1 | S7 | down | follow | 1 | 1 | 1 | 0.001 | 0 | 0 |
| Natural phone / T1 | S7 | up | fixed | 1 | 1 | 1 | 0.038 | 0 | 0 |
| Natural phone / T1 | S7 | up | follow | 1 | 1 | 1 | 0.000 | 0 | 0 |
| Natural phone / T1 | S8 | down | fixed | 10 | 10 | 10 | 0.189 | 0 | 0 |
| Natural phone / T1 | S8 | down | follow | 10 | 10 | 10 | 0.200 | 0 | 0 |
| Natural phone / T1 | S8 | up | fixed | 10 | 9 | 7 | 6.152 | 0 | 0 |
| Natural phone / T1 | S8 | up | follow | 10 | 9 | 8 | 7.105 | 0 | 0 |
| Natural phone / T1 | S9 | down | fixed | 10 | 10 | 9 | 4.601 | 0 | 0 |
| Natural phone / T1 | S9 | down | follow | 10 | 10 | 10 | 0.401 | 0 | 0 |
| Natural phone / T1 | S9 | up | fixed | 10 | 9 | 8 | 9.550 | 0 | 0 |
| Natural phone / T1 | S9 | up | follow | 10 | 10 | 7 | 7.066 | 0 | 0 |

The first T3 natural capture stopped after 28 routes because the Mac gpulock CLI defaults to a 300-second child timeout even when the outer timeout is longer. It is retained as incomplete evidence (`browser-natural-t3`) and superseded by `browser-natural-t3-full` with `--timeout-sec 4200`.

**Safari boot: NOT DONE.** Error: {"error":"session not created","message":"Could not create a session: The Safari instance is already paired with another WebDriver session.","stacktrace":""} No page was opened, so the empty error arrays are not a zero-error boot proof. The other session was left untouched; only this job's driver was closed after its ownership/cwd check. Evidence: `safari/capture.json` and retained `safari-busy-*` attempts.

Exact supplied repro poses (unrounded; rounding can move the body inside a neighbouring solid), real held keys at yaw zero, two seconds:

| Pose | Keys | Base distance m | Final distance m | Final height change m | Initial placement rescues | Walking rescues |
| --- | --- | --- | --- | --- | --- | --- |
| S9_shell | KeyS+KeyD | 0.000 | 2.882 | -0.860 | 1 | 0 |
| S2_shell | KeyW+KeyA | 0.000 | 2.969 | -0.593 | 1 | 0 |
| S9_edge | KeyS | 0.000 | 0.000 | 0.000 | 0 | 0 |

Both FACT A saved poses become invalid under the continuous shell and each triggers one initial same-height recovery, after which walking advances about 2.9 m along the descent with zero further rescues. This is recorded explicitly; those intentionally invalid saved starts do not have a global zero-rescue count. The FACT B pose still moves zero metres. Before/after PNGs are in `browser-base-exact` and `browser-final`.

## Regression selector

Required command (90-minute deadline; full suite not requested):

```sh
timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base b0bb8aeb9a4d0ac1beb2d89dd211c50c661defcb --run
```

```text
TEST_SELECT_INFO base=b0bb8aeb9a4d0ac1beb2d89dd211c50c661defcb changed=9 selected=698/2163 full=no graph_ms=606 parsed=5938 reparsed=0
TEST_SELECT pass=7740 fail=35 files=697 ms=4631272 skip=24
```

The slot wait was 2 ms and is not a failure. The selector completes in 77.2 minutes with 35 failing assertions across 17 files, all accounted for by the pinned-base replays below; 697 files run after the one documented Darwin skip. The final code preview selects 702/2164 across 12 changed files, still full=no (`selector-code-preview.stderr`). Adding this report selects the same 702 files across 13 changes (`selector-report-preview.stderr`). Its four additional files were run separately in both modes: e9_xq_labels, gfx_gbrhffu_handoff, nqcollide7_package, solo_public (`supp-tests.tsv`). Plain e9 fails from its pre-existing missing self-registration; preload passes. No full suite was run.

Selector failed-file lines:

```text
TEST_SELECT_FAILED server/test/i1a_economy.test.js
TEST_SELECT_FAILED server/test/i1e_internal.test.js
TEST_SELECT_FAILED server/test/m4_settle.test.js
TEST_SELECT_FAILED server/test/nx140_gateway_seq_fuzz.test.js
TEST_SELECT_FAILED tests/centralstrip_integration.test.mjs
TEST_SELECT_FAILED tests/cvhflag1_runtime.test.mjs
TEST_SELECT_FAILED tests/gfx_xb5bsl_slices.test.mjs
TEST_SELECT_FAILED tests/gfx_xb9_mapping.test.mjs
TEST_SELECT_FAILED tests/lm/cifix105_oracles.test.mjs
TEST_SELECT_FAILED tests/nq/nqoe_cert.test.mjs
TEST_SELECT_FAILED tests/nqo/nqoc_build.test.mjs
TEST_SELECT_FAILED tests/nx86_mackit_negative_fixture.test.mjs
TEST_SELECT_FAILED tests/pages/build_pages.test.mjs
TEST_SELECT_FAILED tests/v2/i1e_activation.test.mjs
TEST_SELECT_FAILED tests/v2/nx07_migration_scope.test.mjs
TEST_SELECT_FAILED tests/v2/nx75_migration_fixture_lifetime.test.mjs
TEST_SELECT_FAILED tests/v2/nx76_phone_fixture_ownership.test.mjs
```

Base/environment classifications are supported by fresh pinned-base replays, not assumed from unrelated failures:

| Test | Same failure on pinned base / Mac | Evidence |
| --- | --- | --- |
| centralstrip_integration | Whole-scene triangle cap, T1 and T3 | base-centralstrip_integration-plain/preload.log |
| lm/cifix105_oracles | Same central-strip triangle assertion, both tiers | base-cifix105_oracles-plain.log |
| cvhflag1_runtime | Outside-CVH js/world.js byte pin | base-cvhflag1_runtime-plain/preload.log |
| gfx_xb5bsl_slices | Exact dispatch-tape hash differs on arm64 | base-gfx_xb5bsl_slices-preload.log |
| gfx_xb9_mapping | Missing mapping thptnq:thptnq:stucco | base-gfx_xb9_mapping-preload.log |
| nx86_mackit_negative_fixture | Four Linux subreaper/prctl fixtures fail on Darwin | base-nx86_mackit_negative_fixture-preload.log |
| i1e_activation | ENOENT scandir /proc; asynchronous fixture remains alive | base-i1e-timeout.log |
| nx07_migration_scope | Two target wrappers explicitly require Linux /proc and prctl | base-nx07_migration_scope-preload.log |
| nx75_migration_fixture_lifetime | Four Linux-only supervisor/fixture lifetime failures | base-nx75_migration_fixture_lifetime-preload.log |
| nx76_phone_fixture_ownership | Eight cases cannot start missing /opt/box/game-shot.mjs | base-nx76_phone_fixture_ownership-preload.log |
| pages/build_pages | Existing CDE artwork pin: 10,650 bytes vs 42,648; replayed unchanged line 263 with asset and ledger read at pinned base | base-build-pages-art-pin.log; build-pages-plan-head.log |
| nq/nqoe_cert | Unchanged nq_hs_female asset hash differs from the existing literal certificate | base-nqoe_cert-plain.log |
| nqo/nqoc_build | Existing CPU skinning harness lacks remoteSoleMatrices | base-nqoc_build-plain.log |
| server/i1a_economy | Durable fixture hard-codes missing /work scratch root | base-i1a_economy-plain.log |
| server/i1e_internal | Reads Linux /proc/self/task/.../children | base-i1e_internal-plain.log |
| server/m4_settle | Existing reward-cap assertion: 12,000 vs 10,000 | base-m4_settle-plain.log |
| server/nx140_gateway_seq_fuzz | Same three fixture failures; seeded run reaches child-rss-ceiling on arm64 Node 24 | base-nx140_gateway_seq_fuzz-plain.log |
| e9_xq_labels, supplemental plain only | Cannot resolve three without registration | base-e9_xq_labels-plain.log |
| fix2fu_watchdog | TEST_SELECT_DARWIN_SKIP, documented /proc-only watchdog | test-select.log |

The selector's I1e fixture required cleanup of this session's own stranded descendants after the /proc error. PID ancestry, creation identity and worktree cwd were recorded in `owned-test-processes.json`, `owned-test-cleanup.json`, and `owned-base-cleanup.json`. No process from another job was signalled. The incomplete initial baseline I1e snapshot was not used as evidence; the replay was repeated with the required pinned server imports, producing the same /proc error. Likewise, a baseline preload e9 font failure from an incomplete asset snapshot is not used to classify the branch's plain import error. This job's scratch directory was removed after the selector and browser jobs exited (`scratch-cleanup.json`); retained package/evidence directories remain under this worktree and the named job output.

## Test oracles updated

None. No pre-existing assertion, hash pin or census snapshot was changed. The new schema and lattice regressions are separate NQCOLLIDE7 tests. Incidental edits: none.

## Human spot-checks and remaining work

- Keep campus collision held from release until both losing A/B cells are resolved and the complete native natural-route matrix passes. Manual approval does not waive these failures.
- Diagnose the remaining U-turn/slot-edge stalls before another movement change; re-run >=97% per-cell and zero non-wall-stall gates with collision ON/OFF.
- Repeat sloppy ascents/descents on actual phone hardware and Safari after any eventual FACT B fix; touch emulation does not establish physical-device performance.
- Recheck floor-2/3 verandas, parapets, upper stair slots, the yard platform, L1/L2 entry/exit, and saved-position recovery on the orchestrator's combined sibling-job build.
- Visually inspect the retained repro and route screenshots, especially the initial recovery of the two newly invalid saved poses and existing camera occlusion during descent. No camera fix is included here.

STATUS: NO-GO: FACT A fallback fails two required per-cell ON/OFF comparisons; FACT B and natural-browser stair-stall acceptance remain unmet.
