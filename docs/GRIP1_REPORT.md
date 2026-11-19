# GRIP1 - natural held-object grips

Base: `10255deea7747c9a38a3835b22cfe9310b126c1b`. Branch: `mac/GRIP1`.

Stage A is published. Full and lite N1 now enclose the drumstick with curled fingers and thumb, retain the note-frame head-centre contact, and cannot produce the former hand plank. Classroom/yard chalk, fishing rod and kite reel/line also use object-specific grips. Final packaged evidence covers male/female on tier 3 full and touch/qaTier=1 lite, with 0 page errors.

## Commits and film handoff

1. Stage A first: `a7af8d003d80f5406c5b6a22997386275709b5af`, 19/11/2026 17:37:56 +07 - normalized weights, full/lite drum grip, source GPU proof and initial film handoff.
2. Stage B: `0155d79d39b962ab15a07a0d610781097b4aaa3d` - chalk, rod, kite, hand normals, shorter-arm stance and object alignment.
3. Drum proportions: `d686ad0c01f887e7271aa239d0488737b4cb4a5b` - measured hand-dependent butt length, 25-degree contact wrist cock, smaller-hand fixtures and packaged QA measurements.

4. Chalk contact: `fe3a635b28762a75dcd8439b6a75d455b8e4a0be` - index/middle adduction, rear contact through maximum chalk slide, and an actual hand-to-chalk surface-gap gate.

The final report commit also strengthens the short-arm regression fixture. The packaged production runtime is exactly commit `fe3a635b28762a75dcd8439b6a75d455b8e4a0be`.

- Full patch: `/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/grip.patch`.
- Incremental patch for crews that already applied Stage A: `/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/grip-update.patch`.
- `grip.READY` is written last; `GRIP_NOTE.txt` records both handoffs. Original Stage A note is retained in `jobs-out/GRIP1/StageA.READY.txt`.
- Full patch applies on top of `gesture-final.patch + drum.patch`; the pinned base already includes both. Both patches pass `git apply --cached --check` against isolated indexes of their exact starting commits (pinned base and Stage A). Apply one patch, not both.
- Film API remains `drum.tick()` after `rig.tickN1()`/animation. Other production controllers apply their grips internally. Standalone holders may use `createGripDriver(rig, side, {radius, pinch})` and `apply(worldPalm, worldHandleDirection)` after animation. `release()` restores geometry; the holder also ends its owned hold with `rig.setHold(null)` at exit.

## Cause and implementation

The full shared N1 GLB stores normalized Uint8 skin weights. `gripMorph` read `skinWeight.array` directly, treating encoded 255 as weight 255 instead of 1. It multiplied metre-space morph deltas by 255. The float-weight lite body did not have this error. This is a weight-accessor error, not a meshopt vertex-order mismatch. Both shipped skeletons have wrist joints but no finger/thumb bone chains.

The only N1 runtime change uses `skinIndex.getComponent()` and `skinWeight.getComponent()` at morph construction. A provenance test reverses exactly that hunk and recovers every byte of the pinned base N1 source.

`js/nq/shared/grip.js` adds a continuous wrist-space cylindrical curl, thumb closure and pinch variant. It owns a cloned geometry only while holding an object, updates normals only for moved hand vertices, caps the active hand radius at 0.119 m, and restores shared geometry on release or LOD replacement. It aligns the curl axis with the actual object and solves the wrist while preserving palm contact. The original GLBs are unchanged.

- Drum: hammer grip, thumb-side exit, back of hand outward, 7 cm of butt exposed for both hand sizes. A two-bone elbow-circle calculation targets a 25-degree contact wrist cock. Tip length remains 0.60 m. The normal anticipation, hit and rebound timing is retained. Shorter arms approach slightly closer while the drum's target stays fixed.
- Chalk: 6 mm pinch, index/middle fingertips close toward the thumb, remaining fingers curl, and the tip leads. At least 2 cm of chalk stays behind the pinch centre even at the short arm's slide limit. The yard adapter converts through its rotated board frame into the real rig's world frame.
- Rod: both hands close around the handle with opposite supporting-hand roll. N1 contacts move forward clear of the torso; casting, floating and reeling keep both palms on the rod axis.
- Kite: both wrists are posed after the existing body/head/launch hold. The reel's wooden axle ends extend from +/-0.135 m to +/-0.245 m and the reel shifts outward so the fist fits outside its rims. Winding, rims, triangle count and draw count are unchanged.

## Packaged GPU evidence

Build command, executed with the code commit at HEAD:

```sh
HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false timeout 1200 node tools/deploy_pages.mjs --project phocang --commit HEAD --dry-run --out E/dist
```

The artifact contains 4,622 files / 1,369.1 MB; `E/dist/version.json` names `fe3a635b28762a75dcd8439b6a75d455b8e4a0be`. The command returns 2 because the explicitly supplied `/usr/bin/false whoami` reports no login; artifact assembly completes. No real Wrangler, authentication or deployment is used. The before package is independently built from the pinned base in `E/dist-base` (4,621 files).

Capture command:

```sh
GRIP1_DIST=E/dist GRIP1_BASE_DIST=E/dist-base GRIP1_OBJECTS=1 GRIP1_GENDERS=male,female timeout 1200 node tools/qa/gpulock.mjs run -- node tools/qa/trong1/grip1_capture.mjs /Users/macstudio/hp-world-work/jobs-out/GRIP_SHARED
```

Actual packaged production modules, N1 GLBs and object controllers run in an isolated scene on native headless Chrome, ANGLE Metal / Apple M5 Ultra. Full/lite are asserted from `n1Status()`. Tier 1 also uses mobile/touch browser settings; evidence resolution is 1100x850 for inspection. Camera distance is 1 m from the hand. Eight before/after contexts produce 72 PNGs and 0 page errors. There is no source overlay in the packaged before/after run.

All images, including female variants and both hands, are linked in [GRIP1_EVIDENCE.md](/Users/macstudio/hp-world-work/jobs-out/GRIP_SHARED/GRIP1_EVIDENCE.md). [GRIP1_MANIFEST.json](/Users/macstudio/hp-world-work/jobs-out/GRIP_SHARED/GRIP1_MANIFEST.json) gives SHA256 for every PNG. Raw measurements: [dist-capture.json](/Users/macstudio/hp-world-work/jobs-out/GRIP_SHARED/dist-capture.json).

| View (male) | Tier 3 before | Tier 3 after | Tier 1 before | Tier 1 after |
| --- | --- | --- | --- | --- |
| Drum wind-up | [PNG](/Users/macstudio/hp-world-work/jobs-out/GRIP_SHARED/dist_before_t3_drum_windup.png) | [PNG](/Users/macstudio/hp-world-work/jobs-out/GRIP_SHARED/dist_after_t3_drum_windup.png) | [PNG](/Users/macstudio/hp-world-work/jobs-out/GRIP_SHARED/dist_before_t1_drum_windup.png) | [PNG](/Users/macstudio/hp-world-work/jobs-out/GRIP_SHARED/dist_after_t1_drum_windup.png) |
| Drum contact | [PNG](/Users/macstudio/hp-world-work/jobs-out/GRIP_SHARED/dist_before_t3_drum_contact.png) | [PNG](/Users/macstudio/hp-world-work/jobs-out/GRIP_SHARED/dist_after_t3_drum_contact.png) | [PNG](/Users/macstudio/hp-world-work/jobs-out/GRIP_SHARED/dist_before_t1_drum_contact.png) | [PNG](/Users/macstudio/hp-world-work/jobs-out/GRIP_SHARED/dist_after_t1_drum_contact.png) |
| Drum rebound | [PNG](/Users/macstudio/hp-world-work/jobs-out/GRIP_SHARED/dist_before_t3_drum_rebound.png) | [PNG](/Users/macstudio/hp-world-work/jobs-out/GRIP_SHARED/dist_after_t3_drum_rebound.png) | [PNG](/Users/macstudio/hp-world-work/jobs-out/GRIP_SHARED/dist_before_t1_drum_rebound.png) | [PNG](/Users/macstudio/hp-world-work/jobs-out/GRIP_SHARED/dist_after_t1_drum_rebound.png) |
| Classroom chalk | [PNG](/Users/macstudio/hp-world-work/jobs-out/GRIP_SHARED/dist_before_t3_chalk_classroom_R.png) | [PNG](/Users/macstudio/hp-world-work/jobs-out/GRIP_SHARED/dist_after_t3_chalk_classroom_R.png) | [PNG](/Users/macstudio/hp-world-work/jobs-out/GRIP_SHARED/dist_before_t1_chalk_classroom_R.png) | [PNG](/Users/macstudio/hp-world-work/jobs-out/GRIP_SHARED/dist_after_t1_chalk_classroom_R.png) |
| Yard-board chalk | [PNG](/Users/macstudio/hp-world-work/jobs-out/GRIP_SHARED/dist_before_t3_chalk_yard_R.png) | [PNG](/Users/macstudio/hp-world-work/jobs-out/GRIP_SHARED/dist_after_t3_chalk_yard_R.png) | [PNG](/Users/macstudio/hp-world-work/jobs-out/GRIP_SHARED/dist_before_t1_chalk_yard_R.png) | [PNG](/Users/macstudio/hp-world-work/jobs-out/GRIP_SHARED/dist_after_t1_chalk_yard_R.png) |
| Rod right hand | [PNG](/Users/macstudio/hp-world-work/jobs-out/GRIP_SHARED/dist_before_t3_fishing_R.png) | [PNG](/Users/macstudio/hp-world-work/jobs-out/GRIP_SHARED/dist_after_t3_fishing_R.png) | [PNG](/Users/macstudio/hp-world-work/jobs-out/GRIP_SHARED/dist_before_t1_fishing_R.png) | [PNG](/Users/macstudio/hp-world-work/jobs-out/GRIP_SHARED/dist_after_t1_fishing_R.png) |
| Rod supporting hand | [PNG](/Users/macstudio/hp-world-work/jobs-out/GRIP_SHARED/dist_before_t3_fishing_L.png) | [PNG](/Users/macstudio/hp-world-work/jobs-out/GRIP_SHARED/dist_after_t3_fishing_L.png) | [PNG](/Users/macstudio/hp-world-work/jobs-out/GRIP_SHARED/dist_before_t1_fishing_L.png) | [PNG](/Users/macstudio/hp-world-work/jobs-out/GRIP_SHARED/dist_after_t1_fishing_L.png) |
| Kite reel | [PNG](/Users/macstudio/hp-world-work/jobs-out/GRIP_SHARED/dist_before_t3_kite_R.png) | [PNG](/Users/macstudio/hp-world-work/jobs-out/GRIP_SHARED/dist_after_t3_kite_R.png) | [PNG](/Users/macstudio/hp-world-work/jobs-out/GRIP_SHARED/dist_before_t1_kite_R.png) | [PNG](/Users/macstudio/hp-world-work/jobs-out/GRIP_SHARED/dist_after_t1_kite_R.png) |
| Kite line | [PNG](/Users/macstudio/hp-world-work/jobs-out/GRIP_SHARED/dist_before_t3_kite_L.png) | [PNG](/Users/macstudio/hp-world-work/jobs-out/GRIP_SHARED/dist_after_t3_kite_L.png) | [PNG](/Users/macstudio/hp-world-work/jobs-out/GRIP_SHARED/dist_before_t1_kite_L.png) | [PNG](/Users/macstudio/hp-world-work/jobs-out/GRIP_SHARED/dist_after_t1_kite_L.png) |

## Measurements

| Tier / body | Max hand radius (cm) | Drum axis / palm (cm) | Tip error at contact (mm) | Contact wrist (degrees) | Visible butt (cm) |
| --- | ---: | ---: | ---: | ---: | ---: |
| T3 / male | 11.90002 | 0.0 | 0.00002132 | 24.99995 | 7.00000 |
| T3 / female | 11.24094 | 0.0 | 0.00001962 | 25.00001 | 7.00000 |
| T1 / male | 11.90001 | 0.0 | 0.00000295 | 25.00000 | 7.00000 |
| T1 / female | 11.21040 | 0.0 | 0.00006336 | 24.99998 | 7.00000 |

The drumstick axis passes through the measured palm centre: 0 cm perpendicular distance in all 12 packaged after frames, below the 1.2 cm gate. Active hand vertices stay within 11.90003 cm of the wrist, below 12 cm. Vertex measurements include every visible vertex with at least half of its normalized skin weight assigned to that hand. Node fixtures check every hand vertex over 61 moving wrist frames per encoding, and the drum fixtures check every sampled phase.

The 7 cm exposed butt varies only by floating-point error (6.99998-7.00001 cm). Contact wrist angles are 24.99995-25.00002 degrees. Wind-up is 25.0-26.52 degrees; male rebound reaches about 37.3 degrees as the arm reaches upward, while female rebound stays at 25 degrees. The wrist remains aligned with the closed curl throughout.

Worst final drum contact error is below 0.001 mm. Male base contact was already near numerical zero and remains so; female base error was 26.01-26.07 mm and is now also near numerical zero. Head-centre targets and rhythm timing are unchanged. Worst rod axis/palm error is below 0.001 mm. Chalk tip error is 0 mm for male and at most 4.012 mm for female; yard-board tip error is near zero for both. Minimum deformed-hand/chalk surface distance is 0 mm in every final classroom/yard variant; the probe gates it at 3 mm.

All active-pose body bounds remain human-sized (largest measured axis 1.789 m; all axes below 2.5 m). A separate forced legacy `grip:1` check proves the load-time fix itself: full male bounds change from 5.537 x 43.866 x 39.658 m to 0.810 x 1.788 x 0.422 m; full female from 15.172 x 33.833 x 26.241 m to 0.567 x 1.665 x 0.538 m. These values use the same explicit hold pose before/after; the old plank dimensions depend on pose. Lite remains human-sized before and after.

## Tests

Every new test self-loads `../net/register.mjs` before dynamic repository imports. Each directly referencing/named file is run individually in plain and preloaded modes; no full suite runs.

| Gate | Plain | With register |
| --- | --- | --- |
| `tests/nq/grip1_morph.test.mjs` | 13/13 | 13/13 |
| `tests/nq/grip1_repin.test.mjs` | 1/1 | 1/1 |
| `tests/nq/drumfix1_strike.test.mjs` | 24/24 | 24/24 |
| `tests/nq/gesture1_grip.test.mjs` | 2/2 | 2/2 |
| `tests/nq/boardwrite1_gesture.test.mjs` | 8/8 | 8/8 |
| `tests/nq/gesture1_modules.test.mjs` | 36/36 | 36/36 |

The 64 direct-reference files produce 128 runs: 121 green, seven plain-mode `ERR_MODULE_NOT_FOUND: three` failures identical on base, all seven green with register. Files: `tests/gfx_xb7_hooks.test.mjs`, `tests/net/fixride.test.mjs`, `tests/net/helmet_state_relb.test.mjs`, `tests/net/helmets_n1.test.mjs`, `tests/net/n1_preload.test.mjs`, `tests/net/n1_rig.test.mjs`, `tests/net/nqod1_standin.test.mjs`. Complete paths/results/logs are in `jobs-out/GRIP1/direct/` and `direct-test-files.txt`.

Exact final copies of `grip1_morph`, `drumfix1_strike` and `gesture1_grip` run red on a pinned-base archive in both modes (six red runs). The load-time regression fails on the actual 255x error: -0.2654399 versus -0.00104094 at the same morph component. New grip-module tests also fail on its absence; existing chalk/rod/drum behavior checks fail their curl contracts. The added maximum-slide chalk cases fail the held-contact assertion on base: the rear is 1.5 cm ahead of the pinch centre instead of at least 2 cm behind it. Production files in the base control are unchanged. Logs and `base-regressions.json` are in `jobs-out/GRIP1/`.

After the final short-arm fixture adjustment, the exact final `grip1_morph` bytes pass 13/13 in both modes again; receipts are `chalk-final-plain.log` and `chalk-final-preload.log`.

All 18 changed JS/MJS files pass `node --input-type=module --check < file`. `js/main.js` remains untouched at 1,798 lines. The complete re-pin chain passes, including NPCIDLE3/4, GESTURE1, FBSALUTE, NQSYNC1 and NQCROWD1.

## Regression selector

The unscoped pinned-base selection expands to 594/2,191 tests, `full=false`. To honor the task's explicit ban on the broad 53-minute selector run, the run is scoped to the 64 directly referencing/named test files. The selector expands these to 147 files, with one Darwin quarantine and 146 executed files. This is `SELECTOR_SCOPED`, not `SELECTOR_FULL_SKIPPED`; no FULL decision occurred. `--files-from` causes the tool's info line to report `base=files`, despite the pinned `--base` argument.

```sh
timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 10255deea7747c9a38a3835b22cfe9310b126c1b --files-from E/direct-test-files.txt --run --concurrency 1 --test-timeout 600000
```

```text
TEST_SELECT_INFO base=files changed=64 selected=147/2191 full=no graph_ms=616 parsed=5993 reparsed=4
TEST_SELECT pass=1710 fail=13 files=146 ms=1032695 skip=53
```

Exit 1 reflects the base/env cases listed next. The run began at the drum-proportion commit; the final chalk runtime and 13-case suite ran in its later NQ phase. All 64 direct-reference files were also rerun after the final production update.

The initial run recorded `TEST_SELECT pass=1703 fail=17 files=146 ms=1201004 skip=53`. Its ACTGEAR2/CIFIX122 import-stripping compatibility and nested provenance-test registration failures were fixed before the final run; those files also pass both direct modes.

Final red results are base/env, with identical assertion/error signatures on the pinned base:

| File | Red cases | Base control |
| --- | ---: | --- |
| `tests/net/nx77_traffic_fixture_isolation.test.mjs` | 1 | Native process sampler records one owned process instead of at least three. Exact selector reporter/concurrency mode fails on base and branch (`pass=5 fail=1 files=1` in each); ordinary isolated runs pass on both. |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | Darwin has no Linux `prctl`; same supervisor failures on base. |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | Selected preloaded mode invokes the Linux-only NX75 supervisor on both base and branch. |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | Same startup-held timeout and Linux `/proc`/`prctl` requirements on base. |
| `tests/pages/build_pages.test.mjs` | 1 | Same historical asset-byte assertion: `D_portrait_man_ga.webp`, 10650 != 42648. |
| `tests/nqo/nqoc_build.test.mjs` | 1 | Same `ReferenceError: remoteSoleMatrices is not defined` in the existing extracted sole fixture. |

The HEAD-sensitive build gate and final selected-mode controls run in a clean detached worktree at the exact pinned base. `base-source-provenance.json` also verifies every changed production path in the red-regression archive against that base. Control logs are in `jobs-out/GRIP1/final-baselines/`, `base-env/`, and `nx77-selector-mode.log`. The owned temporary base archive/worktree are removed after preserving logs. No unrelated failing test is edited.

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is the supplied base/env quarantine for an unsafe Linux `/proc` fixture. The test slot wait was 1 second on the final run. Selected files with optional GPU lanes (`nx125_schools`, `nx142_wave3_register`) ran their default Node lanes; the selected host/street browser fixtures are source/owned-fixture tests. GRIP1's actual browser evidence runs headless under the GPU lease.

## Test oracles updated

Authorization: GRIP1 item 1 and WRITE_SET explicitly permit the smallest load-time `js/n1_character.js` correction and require every hash pin to be re-pinned with provenance. Item 2 mandates removing the full-only open-hand workaround. The owner's MAC rule permits minimal old-behavior assertions outside WRITE_SET when they alone block that mandated change.

| File:line | Before -> after | Provenance / decision |
| --- | --- | --- |
| `tests/npcidle3.test.mjs:126` | N1 hash `34d24f33afff79dd135d07c53beebd5e33e5b67306360f99738e4e1ef1a25b1c` -> `7fcb0e5cea068dc721b9b55caf8df3784ec22ff71980d53d0ce155c64ad3e485` | GRIP1 normalized-accessor correction; all other pins/assertions retained. |
| `tests/npcidle4.test.mjs:67` | Same N1 hash change | Same exact undo provenance. |
| `tests/nq/gesture1_repin.test.mjs:6`, `tests/nq/gesture1_repin.test.mjs:13` | Import/call `undoGrip1` before the existing GESTURE1 undo | Recovers the exact pinned base bytes first; all historical hashes remain unchanged. |
| `tests/net/fbsalute_repin.test.mjs:24`, `tests/net/fbsalute_repin.test.mjs:27` | Import/call `undoGrip1` before the existing FBSALUTE chain | Same provenance, with no unrelated assertion changes. |
| `tests/nq/gesture1_grip.test.mjs:14`, `tests/nq/gesture1_grip.test.mjs:16`, `tests/nq/gesture1_grip.test.mjs:30`, `tests/nq/gesture1_grip.test.mjs:31` | Full fishing 0 -> 1; full kite 0 -> 0.9; both remain enabled across LOD swaps | Explicit item 2; file already inside WRITE_SET. |

`tests/nq/grip1_repin.test.mjs` requires the reviewed hunk exactly once and hashes the reverse result to the original pinned N1 SHA256. No tests are deleted, and no unrelated assertion is weakened.

## Incidental

No census/registry/snapshot incidental edits. Shared KNOWLEDGE.md changes are append-only. No GLB assets, CSS, content tables, js/main.js, js/lm, protocol or server code are edited. E/ evidence is not committed. `tests/repo_hygiene_evidence.test.mjs` passes 1/1 plain and preloaded.

## Not done and limits

All four requested grips are implemented and covered on both packaged tiers. Full-city navigation, a physical phone and Safari are NOT DONE: the visible proof is the permitted native-GPU route, using actual production modules/GLBs in an isolated scene. The numerical/visual checks cover the shipped male/female N1 full/lite bodies; they are not a separate capture of every optional wardrobe override. No push, deployment or release is performed.

STATUS: GO
