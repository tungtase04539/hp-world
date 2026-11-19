# DRUM3GAME - shoulder correction in the packaged game

Date: 2026-11-19. Branch: `mac/DRUM3GAME`.
Pinned hotfix base: `0e29e30c22e5b8a7ae46668c8583d76c5edd4c20`.
DRUM3 source: `9d135adb5322d47ea0ebef9660dc52c97fddb9de`, supplied `PROMO_SHARED/drum3.patch` and `drum3.READY`.
Packaged final runtime: `d65dd93fca61cb1b65d5e64eaae8147cb7c84fb6`.

## Delivered and merge resolution

- Integrated the DRUM3 front/side hand trajectory, clavicle lift/protraction, rest-frame upper-arm solve, bounded twist, continuous swivel, smooth phase joins and scoped shadow-receiving change in `js/nq/world/drum_strike.js`.
- Resolved the shared body-layer hunk by retaining DRUM2GAME's world-metre hip dip conversion through the parent scale and its model-root/ancestor restore. The full/lite metre/centimetre fixtures and injected +/-2 cm root-correction loop remain.
- Retained every assertion from both motion-test versions. The duplicate local variable was renamed; the root-shift loop, grip/curl, butt, hand bounds and release assertions were combined with all DRUM3 anatomical, clearance, clavicle, swivel, shadow and continuity assertions.
- `drum.js`, the final GRIP1 driver and the character implementation remain byte-identical to base: short-body approach, live shoulder, reversible closed hand, 60 cm grip-to-tip, measured rear extent plus 7 cm exposed butt and release behavior remain intact. Input, sound, scoring and timing code also remain unchanged.

Packaged full-uniform evidence exposed two gaps that the film fixtures did not cover. Reduced stroke power also reduced the ready-pose blend, allowing shell recovery above 100 degrees. Ready blending now accounts for power; a reachable elbow-circle correction eases toward 24-degree resting abduction and caps actual elevation with a C1 soft minimum. A second failure showed that the old 20-degree shell-stick angle placed the wrist 38.5 cm above a 24 cm upper arm: no elbow swivel could meet the limit. Shell-angle selection now prefers a geometrically feasible shoulder before fitting elbow flexion, preserving the exact tip target. New short-rig sweeps and a regression using measured uniform geometry catch both failures.

Only the active N1 rig stops receiving shadows while drumming, including shadows from its surroundings; it still casts its ground shadow. Stop restores each mesh's original receiveShadow value, the original hold method and the clavicle/body pose. No change applies to ordinary movement outside this activity.

## Commits

- `2211f8fd0cb51baae9adf0fdcbd8bbb6ce9a5494`: merge DRUM3 shoulder and both test histories while retaining DRUM2GAME.
- `ea743fa62`: preserve the resting pose on small strokes and bound the actual elbow circle on short rigs.
- `d65dd93fca61cb1b65d5e64eaae8147cb7c84fb6`: choose a shoulder-safe shell contact cone; this is the final packaged runtime.
- The final report/capture-cleanup commit is branch HEAD; its exact SHA is recorded in external `handoff.json` to avoid a self-referencing report.

## Tests in both modes

Each of the 34 named, drum-grep and direct-reference files ran separately in plain and `--import ./tests/net/register.mjs` modes, under the Mac test-slot lease. The new test's first statement imports `../net/register.mjs`, and repo imports follow dynamically. The bounded runner adds `--test-force-exit` for handle cleanup. The TRONG1 wrapper was additionally rerun without that option: four atlas failures in each mode. Its direct tier children give the unambiguous counts shown here.

| Test | Plain | Preload |
| --- | ---: | ---: |
| `tests/a14_phone_icons.test.mjs` | 9 pass | 9 pass |
| `tests/cvhkhu2_geometry.test.mjs` | 34 pass | 34 pass |
| `tests/gfx_gbrhffu_handoff.test.mjs` | 1 pass | 1 pass |
| `tests/j13a_sound.test.mjs` | 8 pass | 8 pass |
| `tests/lm/nhaken2h_batching.test.mjs` | 2 pass | 2 pass |
| `tests/net/fbsalute_repin.test.mjs` | 2 pass | 2 pass |
| `tests/nhaken2_geometry.test.mjs` | 4 pass | 4 pass |
| `tests/nq/drum2_motion.test.mjs` | 10 pass | 10 pass |
| `tests/nq/drumfix1_strike.test.mjs` | 24 pass | 24 pass |
| `tests/nq/gesture1_grip.test.mjs` | 2 pass | 2 pass |
| `tests/nq/gesture1_repin.test.mjs` | 1 pass | 1 pass |
| `tests/nq/grip1_morph.test.mjs` | 11 pass | 11 pass |
| `tests/nq/grip1_repin.test.mjs` | 1 pass | 1 pass |
| `tests/nq/nq05_content.test.mjs` | 12 pass | 12 pass |
| `tests/nq/nq10_sfx.test.mjs` | 19 pass | 19 pass |
| `tests/nq/nq18_role.test.mjs` | 20 pass | 20 pass |
| `tests/nq/nqa12_passport.test.mjs` | 9 pass | 9 pass |
| `tests/nq/nqa34_world.test.mjs` | 5 pass | 5 pass |
| `tests/nq/nqfix1f_drum.test.mjs` | 2 pass | 2 pass |
| `tests/nq/nqpolish1_feedback.test.mjs` | 62 pass | 62 pass |
| `tests/nq/nqqa1_solo.test.mjs` | 16 pass | 16 pass |
| `tests/nq/nqv3m_drum_caption.test.mjs` | 2 pass | 2 pass |
| `tests/nq/trong1_play.test.mjs` | 15 pass | 15 pass |
| `tests/nqcam3_camera.test.mjs` | 3 pass | 3 pass |
| `tests/nqcam3_views.test.mjs` | 3 pass | 3 pass |
| `tests/nqcampus4c_detail.test.mjs` | 2 pass | 2 pass |
| `tests/nqcampus_followup.test.mjs` | 2 pass | 2 pass |
| `tests/nqcampus_fufu.test.mjs` | 2 pass | 2 pass |
| `tests/nqcampus_geometry.test.mjs` | 2 pass | 2 pass |
| `tests/nqlow1_layout.test.mjs` | 3 pass | 3 pass |
| `tests/repo_hygiene_evidence.test.mjs` | 1 pass | 1 pass |
| `tests/solo_public.test.mjs` | 10 pass | 10 pass |
| `tests/trong1_drum.test.mjs` | 12 pass / 4 base/env (tier children) | 12 pass / 4 base/env (tier children) |
| `tests/trong1f_finish.test.mjs` | 1 pass | 1 pass |

The 33 other files total 300 passing checks per mode. TRONG1's direct tier children add 12 passes and four identical inherited atlas-pin failures per mode. No new/changed test fails on the final branch. The existing `nqlow1_layout` browser regression ran headless; real-GPU acceptance is separate below.

The merged standard-rig motion sweep measures maximum humerus elevation 85.62 deg, maximum extension -35.12 deg (negative means forward), effectively zero added axial upper-arm twist, minimum arm/torso capsule gap 2.98 cm, maximum sampled swivel step 51.52 deg, ready abduction 24 deg and ready forearm pitch 42.37 deg. The short-rig sweeps cover 0.60/0.30/0.18 s skin and shell intervals plus true ready poses.

### Fails-on-base proof

`DRUM2_BASE_REF` loads only the two runtime drum modules from the specified commit while running the complete current test. All other dependencies are the same hotfix lineage.

| Runtime under the final 10-case regression | Plain | Preload |
| --- | ---: | ---: |
| Pinned base `0e29e30c2` | 2 pass / 8 fail | 2 pass / 8 fail |
| Initial DRUM3 merge `2211f8fd0` | 7 pass / 3 fail | 7 pass / 3 fail |
| Before feasible shell cone `ea743fa62` | 9 pass / 1 fail | 9 pass / 1 fail |
| Final `d65dd93fc` | 10 pass / 0 fail | 10 pass / 0 fail |

Logs: `logs/fails-on-*.{plain,preload}.log`, `logs/regressions.json` and `logs/trong1-child-results.json` in the job result directory.

## Test oracles updated

`tests/nq/drumfix1_strike.test.mjs:129`: before, require `abs(cock - best) <= 1` where `best` is GRIP1's unrestricted elbow-circle optimum for a 25-degree wrist. After, require the upper arm to stay within 100-degree elevation and 10-degree extension, retain the reachable wrist range and the existing 70-degree wrist cap. The unrestricted optimum can place the elbow behind the back, contradicting this task's required scapular plane. Authority: DRUM3GAME task item 1 and the explicit WRITE_SET allowance for reasoned DRUMFIX1 adaptations. All 24 cases remain, with contact, penetration, curl, butt, rebound and timing assertions retained. No test outside the WRITE_SET was edited. The 70-degree fixture limit is not claimed as a universal bound on the shipped avatar's wrist; the final grip shape and stick fit are preserved while the shoulder constrains swivel.

## Selector and base/environment classifications

The task requests selector execution but explicitly forbids the broad 53-minute run/full suite. The final pinned-base preview selected 490/2203 files (`logs/selector-final-preview.log`); that broad set was not run. Executed the actual selector with a bounded changed-test seed, then the 34-file named/drum/reference set above:

```sh
TMPDIR=/Users/macstudio/hp-world-work/tmp/DRUM3GAME timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 0e29e30c22e5b8a7ae46668c8583d76c5edd4c20 --run --files tests/nq/drum2_motion.test.mjs --concurrency 1 --test-timeout 180000
```

`--files` makes the selector identify its scope as `base=files`; the pinned base is used by the separate preview, archived comparisons and packaged before build. It selected 78 files and quarantined one Darwin-only leak; 77 files ran, one at a time. No full suite was run.

```text
TEST_SELECT_INFO base=files changed=1 selected=78/2203 full=no graph_ms=668 parsed=6023 reparsed=0
TEST_SELECT pass=1013 fail=16 files=77 ms=1173676 skip=18
```

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` reports the inherited `/proc` watchdog leak; recorded as base/env. Slot waiting was allowed. All 16 selector failures were reproduced on an archived checkout of the pinned base on this Mac (same failure names/errors; dependency symlinks supplied from the job worktree). Targeted reproduction was used for the failing cases in expensive files.

| Selector file | Failures | Same pinned-base result |
| --- | ---: | --- |
| `tests/e10_hermetic_census.test.mjs` | 1 | Existing DRUM2_BASE_REF Git input lacks the census environment declaration |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | Linux prctl symbol unavailable on macOS |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | Linux /proc/prctl supervisor required |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | Same Linux supervisor and startup timeout |
| `tests/pages/build_pages.test.mjs` | 1 | Existing portrait asset byte pin: 10650 vs 42648 |
| `tests/pages/cifix112_registered_school_oracles.test.mjs` | 2 | Historical protected-manifest include oracle, both modes |
| `tests/pages/rgclean3b_slice.test.mjs` | 1 | Same missing historical reviewed sign include |
| `tests/nqo/nqoc_build.test.mjs` | 1 | Existing extracted sole fixture lacks remoteSoleMatrices |

Separately, the TRONG1 atlas pin at `tests/trong1_drum.test.mjs:83` expects `12099b244d33ae77b97064f15951d89b3675e89c91101b1cd7fddc9503e75c83`; branch and archived base both produce `ff94d5b9be9e00ed888f4545adcc30edeffba8c957e7a2a066d5bf6fa1148396`, at tiers 0/1/2/3 in both modes. These inherited failures are left unchanged under the Mac base/env rule. Logs are `logs/selector-base-*`, `logs/trong1-*` and `logs/selector-run.log`.

## Packaged real-GPU proof

Both packages were built locally using the required dry-run command; final runtime command:

```sh
HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false TMPDIR=/Users/macstudio/hp-world-work/tmp/DRUM3GAME timeout 1800 node tools/deploy_pages.mjs --project phocang --commit HEAD --dry-run --out E/dist
```

Base uses the pinned commit and `E/dist-base`. Both packages contain 4641 files / 1374.2 MB. The wrapper exits 2 after completing the package because `/usr/bin/false` rejects its auth probe. No real Wrangler invocation or deployment occurs. `logs/package-source-hashes.json` verifies the exact release transform of drum motion, controller, grip, judge and UI against both packages; all ten comparisons match.

Capture: `node tools/qa/gpulock.mjs run -- node tools/qa/trong1/drum3game_capture.mjs ...`, with a 5400-second outer timeout. One localhost server on an OS-assigned port, external requests blocked, native `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. PC uses 1280x900 and the actual full model; phone uses a 390x844 touch viewport and actual `qaTier=1` lite model. This is mobile emulation on the Mac GPU, not a physical-phone performance claim.

Each case first plays `vao_lop` (12 notes) and `ba_hoi` (42 notes) using real trusted J/F keys and the original real clock. Then the existing controller drives a 60 Hz QA timeline; every tenth frame produces 16 shoulder crops over 2.5 seconds for slow/fast x mat/tang. All intervening notes are played with trusted browser keys (44 capture keys per case). Separate close-ups capture wind-up, ready and contact. No capture calls `poseStroke`. The frozen timeline proves geometry; the separate real-clock run proves scoring/timing.

| Final case | Tier / model | Max elevation before -> after | Max extension after | Ready abduction | Max foot drift | Real-clock score | Page / console / HTTP errors |
| --- | --- | --- | --- | --- | --- | --- | --- |
| PC school uniform | 3 / full | 162.43 -> 99.76 deg | -22.41 deg | 24.00 deg | 1.058 mm | 54/54 perfect | 0 / 0 / 0 |
| PC casual | 3 / full | 151.73 -> 85.49 deg | -27.29 deg | 24.00 deg | 1.705 mm | 54/54 perfect | 0 / 0 / 0 |
| Phone school uniform | 1 / lite | 156.44 -> 99.54 deg | -22.47 deg | 24.00 deg | 0.253 mm | 54/54 perfect | 0 / 0 / 0 |

The final tip error is below 0.001 mm in all three cases. Exposed butt remains 7.000 cm; all sampled curl-axis dots exceed 0.999999. Maximum hand vertex radius is 9.562 cm (uniform full), 11.900 cm (casual full), 9.551 cm (uniform lite). The longer baseline casual strip already reaches 1.717 mm ankle drift; final casual stays within the documented 2 mm capture tolerance. The original exact planted-foot/root-shift unit assertions remain unchanged.

### Visual review and artifacts

| Case | Rear sleeve/neck spike after | Armpit smear after |
| --- | --- | --- |
| Full white school uniform | Gone; arm stays side/front throughout sampled strips | Gone; no large dark self-shadow patch in wind-up or ready views |
| Full casual outfit | Gone; sleeve follows the forward arm | Absent; the original dark fabric print remains |
| Lite school uniform | Gone; no rearward arm or pinched ready sleeve | Absent; baseline lite shadow defect is less visible, normal low-poly facets remain |

Evidence: `/Users/macstudio/hp-world-work/jobs-out/DRUM_SHARED/shoulder/`.

- `index.html`: before/after review pairs for all three cases and all four pattern/surface combinations.
- `drum3game-capture.json`: exact build SHAs, model/tier/GPU, real-key scores, 60 Hz frame indices, anatomical/grip/contact/foot measurements, error receipts and final `closed: true` cleanup marker.
- `{before,after}_{pc_school,pc_casual,phone_school}_{vao_lop,ba_hoi}_{mat,tang}_strip.png`: 24 strips, 16 crops each.
- Matching `_windup.png`, `_ready.png`, `_contact.png`, `_000.png` through `_150.png` in steps of ten, and gameplay shots. Total: 486 PNGs.
- `images.sha256.json`: image sizes and SHA-256 manifest. `visual-review.json`: per-case visual verdicts.

Early packaged failures and the initially complete batch's harness exit 124 are retained in the external logs. The capture now closes the listener before draining connections, writes a completion marker and exits only after browser/server cleanup; the final repeated batch completes with exit 0. Only the final successful receipts and images are used for acceptance.

## Scope and handoff

Incidental edits: none. The only runtime file changed is `drum_strike.js`; two owned tests, two owned capture tools, append-only KNOWLEDGE and this explicitly requested report complete the change. No CSS, content, server/protocol, pinned character, grip driver or main.js change. Main stays exactly 1798 lines and byte-identical to base. No hash repin, push, deployment, release, production access, credential access or child agents. No foreign process was signalled.

ESM stdin syntax checks cover all five changed JS/MJS files; diff whitespace, WRITE_SET, KNOWLEDGE prefix, main-line count, unchanged controller/grip/character, packaged hashes, report equality and evidence hygiene are checked. Test temporary data under the job's own tmp directory is removed after validation. The docs, E and external job report copies are byte-identical. The final commit and report hashes are recorded in external `handoff.json`.

After the final KNOWLEDGE append and report generation, the three direct documentation-reference tests and evidence-hygiene test were rerun separately in both modes: 42 passes, zero failures (`logs/final-doc-tests.json`).

STATUS: GO
