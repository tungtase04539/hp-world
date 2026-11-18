# NQCOLLIDE5 - Final integration collision safety gate

Pinned integration base: `54d210c19fb966d39e2cbbb269c08a30d0cc8dd7`. Collision comparison base: `57cb59fe3c602c21d1eb1fe8c75a18487340520d`, as in NQCOLLIDE3. Job branch: `mac/NQCOLLIDE5`. Date: 19/11/2026 ICT.

**The complete NQCOLLIDE3 gate and the extended merged-tree gate both exit 0.** All fresh native receipts match this integration runtime. The NQCOLLIDE3 solids remain enabled. Runtime, CSS and content remain byte-identical to the pinned integration base; no gameplay fix or fallback disable was needed. `js/main.js` remains exactly 1,798 lines. [Scope and runtime hashes](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE5/scope-proof.json).

## Gate table

| Measurement | Final result |
|---|---:|
| Base gate nodes | 171,860 |
| Branch gate nodes / all standable nodes | 119,470 / 119,470 |
| Removed nodes, including closed shell interiors | 52,390 |
| Raw removed public-by-zone nodes | 3,299 |
| Public removals without allowed geometric witnesses | 0 |
| Standable disconnected nodes | 0 |
| One-way nodes | 0 |
| Baked safe points passing on base and branch | 597/597 |
| Upper wall probes, 180 production frames each | 12/12 blocked |
| Additional wall pressure samples across 12 block/floor groups | 75/75 pass |
| S2/S8/S9 up and down, production movement | 6/6 pass |
| Atomic rescue, 20 ground + 20 D7 upper + 20 D8 upper | 60/60 pass |
| Original room-entry/exit eligible lattice poses | 3,405/3,405 pass |
| Non-campus control traces | 3/3 byte-identical, 960 total frames |

The original 0.25 m grid, 0.44 m graph radius, eight-neighbour movement, reverse reachability and 1 m boundary apron are unchanged. J1/D6 and the drum keep their 1.2 m lanes. All interaction fronts remain reachable; the already documented occupied flagpole-centre exception retains all 47 approach nodes. Geometry buffers are unchanged.

The room census covers d1: 688, L1: 1,606, L2: 1,111 eligible poses. The 132/676/781 old invalid poses recover legally, and the default exit passes. These recoveries are distinct from the supplemental legal L1/L2 exit checks, which require zero rescues.

Original gate: [final-original-gate.log](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE5/final-original-gate.log) and [final-original-gate.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE5/final-original-gate.json). Extended gate: [final-audit.log](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE5/final-audit.log) and [final-audit.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE5/final-audit.json). Raw non-campus trace pairs and hashes: [control-traces/comparison.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE5/control-traces/comparison.json).

```text
NQCOLLIDE3_AUDIT {"base":171860,"branch":119470,"removed":52390,"protectedRemoved":0,"disconnected":0,"geometryUnchanged":true,"safe":true,"failures":[]}
```

## Fresh native Chrome / Metal receipts

Every receipt was generated in this job using `node tools/qa/gpulock.mjs run -- ...`, headless Chrome, TIER 1, 1280 x 720, renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. Servers bind ephemeral loopback ports with `server=off`; external requests are blocked. The historical comparison overlays the eight original collision runtime seams from 57cb59, exactly as the NQCOLLIDE3/4 tool specifies. Branch captures serve this merged runtime.

| Receipt | Complete | Tier | Page / HTTP errors |
|---|---:|---:|---:|
| [native-base/capture.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE5/native-base/capture.json) | yes | 1 | 0 / 0 |
| [native-branch/capture.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE5/native-branch/capture.json) | yes | 1 | 0 / 0 |
| [native-base/boundary/capture.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE5/native-base/boundary/capture.json) | yes | 1 | 0 / 0 |
| [native-branch/boundary/capture.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE5/native-branch/boundary/capture.json) | yes | 1 | 0 / 0 |
| [native-merge/capture.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE5/native-merge/capture.json) | yes | 1 | 0 / 0 |

Receipt checksums: [native-receipts.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE5/native-receipts.json). Both full tours complete 12 wall pushes, all six S2/S8/S9 up/down routes, J1 to D6 and back, bike shed and drum approach (10/10 routes), and real E/Escape entry/exit for L1 and L2. Both boundary receipts complete the gate-to-west-boundary walk. Only route starts are placed; subsequent travel uses production keyboard and pointer input, with no intermediate teleport.

The original gate verifies the eight collision-source hashes, four original native receipts and wall screenshots. The supplemental receipt binds all 17 merged runtime files. Exactly 15 match the NQCOLLIDE4 runtime; `js/lm/place_signs.js` and `js/nq/glue/install.js` differ. Replaying the old NQCOLLIDE4 receipt against this head is rejected for precisely those two hashes: [stale-prior-receipt.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE5/stale-prior-receipt.json). No old receipt is used as current proof.

## Two floor-2 wall spots

All eight originals were opened and inspected. The merged before/after pairs show the player remaining on the veranda after three seconds of forward keyboard pressure. Historical after images show the old wall crossing. [Image hashes and inspection record](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE5/wall-images.json).

| Spot | Historical before | Historical after | Merged before | Merged after |
|---|---|---|---|---|
| D7_7 | [native-base before](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE5/native-base/D7_7-before.png) | [native-base after](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE5/native-base/D7_7-after.png) | [native-branch before](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE5/native-branch/D7_7-before.png) | [native-branch after](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE5/native-branch/D7_7-after.png) |
| D8_7 | [native-base before](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE5/native-base/D8_7-before.png) | [native-base after](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE5/native-base/D8_7-after.png) | [native-branch before](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE5/native-branch/D8_7-before.png) | [native-branch after](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE5/native-branch/D8_7-after.png) |

## Merge-specific checks

| Check | Result |
|---|---|
| School landmark sign | 19,344 live mesh surface samples at <=0.1 m spacing; zero inside player solids |
| L1/L2 door plaques | 1,404 live mesh samples; zero inside player solids |
| Safe points versus sign posts | 597/597 unchanged by actual pushFromSignPosts at player radius 0.45 m |
| Camera metadata | 94 authored volumes; removing them and injecting overlapping camera-only volumes gives byte-identical player traces |
| Legal verandas, Node | D7/D8 x floors 1/2 x 20 distinct points, each 0.5 m from a wall, 200 frames each: 16,000 frames, 0 rescues |
| Legal verandas, native | Same 80 points x 200 live frames: 16,000 frames, 0 rescues |
| FBSALUTE / NQSYNC1 beside a solid wall | Real N key: flag salute clip -1 and salute bit; show clap clip 3; 200 frames per phase, 0 rescues |
| Legal interior exits | Real L1/L2 E/Escape: legal landing and endpoint at 2.08/6.13 m; 200 frames after each exit, 0 rescues; Node controller proof also passes |

Extra-check data: [merge-checks.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE5/merge-checks.json). Native action images: [salute](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE5/native-merge/wall-flag.png) and [applause](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE5/native-merge/wall-show.png). The QA clock selects the ceremony and changes phase between observations; movement, keys, animation and actors run normally.

NQCAM3 explicitly left experimental yard-tree canopy work NOT DONE and removed it. This runtime has 15 authored plants with their existing colliders and no new canopy-camera implementation. The check covers all camera metadata actually present and the deliberately overlapping camera-only injection; it does not claim to enable unfinished canopy work.

Legal exit details: L1 landing {"x": -264.9143881363247, "y": 2.08, "z": 259.72609156624833}, end {"x": -264.9143881363247, "y": 2.08, "z": 259.72609156624833}, rescues 0; L2 landing {"x": -218.6903864761732, "y": 6.13, "z": 306.80642977416755}, end {"x": -218.6903864761732, "y": 6.13, "z": 306.80642977416755}, rescues 0.

## QA correction and new regression

No runtime defect was found. A negative-control check exposed one inherited QA acceptance bug: two passing Node exit rows could repeat L1 and omit L2, or omit/shorten the observation duration. `collision_merge_checks.mjs` now requires separate L1 and L2 rows, each 200 frames with zero rescues. The change only tightens receipt acceptance; no movement, camera, sign, salute, content or CSS code changes.

`tests/nqcollide5_receipts.test.mjs` first self-loads the register, keeps a complete positive control, and rejects duplicate L1, 199-frame L2 and missing-duration L2 records. It fails against the pinned 54d210c19 checkout in both modes with the duplicate-L1 assertion, and passes on the branch in both modes. [new-regression-proof.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE5/new-regression-proof.json); [new-base-checkout-plain.log](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE5/new-base-checkout-plain.log); [new-base-checkout-preload.log](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE5/new-base-checkout-preload.log); [new-plain.log](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE5/new-plain.log); [new-preload.log](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE5/new-preload.log).

KNOWLEDGE.md is append-only and every earlier byte is preserved. Both changed/new ESM files pass `node --input-type=module --check < file`; `git diff --check` passes. [syntax-checks.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE5/syntax-checks.json).

## Regression results

All 21 targeted collision, camera, sign, interior, ceremony and hygiene files pass individually in plain and register-preload modes (42 file/mode runs). The three direct KNOWLEDGE.md reference tests also pass in both modes (6 runs). [regressions.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE5/regressions.json) and [reference-tests.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE5/reference-tests.json). Additional final-report checks and selector coverage are recorded in [selection-coverage.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE5/selection-coverage.json).

The required selector ran with the pinned integration base, concurrency 1 and a 90-minute timeout. It selected 97 of 2,158 files, full=no; one existing Darwin quarantine left 96 runnable files. Existing selected browser tests ran headless. No full suite was run; SELECTOR_FULL_SKIPPED was unnecessary.

```text
TEST_SELECT pass=1187 fail=13 files=96 ms=1181387 skip=18
```

[Full selector log](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE5/test-select.log); [Initial selection](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE5/selection-current.json); [Final selection](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE5/selection-final.json).

## Base/env results

Every remaining selector failure reproduces on the exact pinned 54d210c19 base with the same failed case names and substantive error. These tests remain unchanged. [base-env-comparison.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE5/base-env-comparison.json).

| File | Mode | Matching base failure |
|---|---|---|
| `tests/nx86_mackit_negative_fixture.test.mjs` | preload | 4 cases: Darwin has no prctl symbol |
| `tests/v2/i1e_activation.test.mjs` | preload | 1 case: Linux /proc is unavailable |
| `tests/v2/nx07_migration_scope.test.mjs` | preload | 2 cases: NX75 supervisor requires Linux |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | preload | 4 cases: Linux-only supervisor and missing startup checkpoint |
| `tests/pages/build_pages.test.mjs` | plain | 1 case: existing image-size pin: 10650 versus 42648 bytes |
| `tests/nqo/nqoc_build.test.mjs` | plain | 1 case: pre-existing CPU-skinning extraction error |

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is the existing Linux /proc quarantine. The asset-size pin and CPU-skinning extraction failure are pre-existing base failures, not platform claims. Linux CI owns the platform reruns.

The I1e /proc error leaked two interval fixtures per run. Only the four literal fixture PIDs from this session were stopped, leaf before parent, after fresh ancestry, start-time and cwd checks. The original test failures remain in the logs. [Ownership and cleanup record](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE5/i1e-literal-cleanup.json).

## Reproduction

Commands and exit codes are retained in [native-runs.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE5/native-runs.json) and [gate-runs.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE5/gate-runs.json). The first historical tour used the same capture command as native-branch with `--base 57cb59fe3c602c21d1eb1fe8c75a18487340520d` and output `native-base`.

```sh
NQCOLLIDE5_OUT=/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE5
NQCOLLIDE5_BASE=/Users/macstudio/hp-world-work/tmp/NQCOLLIDE5/base
timeout 180 git worktree add --detach "$NQCOLLIDE5_BASE" 57cb59fe3c602c21d1eb1fe8c75a18487340520d
HPW_NO_DEPLOY=1 HP_TIER=1 timeout 600 node tools/qa/nqcampus/collision_audit.mjs --base-root "$NQCOLLIDE5_BASE" --out "$NQCOLLIDE5_OUT/final-audit.json" --frames --capture-base "$NQCOLLIDE5_OUT/native-base" --capture-branch "$NQCOLLIDE5_OUT/native-branch" --merge-proof "$NQCOLLIDE5_OUT/merge-checks.json" --require-safe
# Omit --merge-proof for the original NQCOLLIDE3 gate.
HPW_NO_DEPLOY=1 TMPDIR=/Users/macstudio/hp-world-work/tmp/NQCOLLIDE5 timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 54d210c19fb966d39e2cbbb269c08a30d0cc8dd7 --run --concurrency 1
```

## Test oracles updated

None. No existing test assertion or runtime hash pin changed.

## Incidental

None. The report is explicitly requested; KNOWLEDGE.md is an allowed append.

## Handoff and limits

All runtime bytes remain identical to the pinned integration head. The static graph proof and actual native actor observations retain the original scope; no universal moving-actor, TIER 3 or performance claim is made. The accepted J1/A3 cosmetic headroom issue is unchanged. No fallback disabling solids was delivered.

Only the current job branch is committed. No push, deployment, release, production access, Docker operation, sudo, credential/auth-home access, child agent or stash was used. Owned baseline checkouts and test scratch are removed after validation. Evidence stays outside Git; the docs/, ignored E/ and jobs-out report copies are byte-identical. [handoff-check.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE5/handoff-check.json) and [cleanup.json](/Users/macstudio/hp-world-work/jobs-out/NQCOLLIDE5/cleanup.json).

Report finalized 2026-11-18T21:56:31.561784+00:00; elapsed 22.7 minutes from task start.

STATUS: GO
