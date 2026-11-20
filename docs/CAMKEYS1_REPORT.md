# CAMKEYS1 report

Candidate only. The acceptance gate is NOT met: sustained input can separate from the displayed camera by more than 30 degrees, and raw screen-space movement still has collision/tread-step outliers. No SHIPPABLE marker was issued.

## Scope and mechanism

- Dispatch base: `64498e7c743af6537978c7196cd4a4b5567064bb`; branch `mac/CAMKEYS1`. CAMKEYS1 comparisons use this pinned commit.
- Confirmed: main.js moved with cam.yaw while STAIRCAM1/NQEND1 rendered another yaw. Transition poses also retained a stale stair.yaw.
- js/cam_stairs.js now publishes the actual eye-to-target yaw, latches a held input, rebases after release or a direction change over 12 degrees, and biases the safe camera search with actual orbit input. A held episode survives exit; release/turn outside returns to ordinary orbit controls. Failed searches clear stale override state.
- Movement records the last input/basis in a reused cam.stairInput object. A normal entry seeds its latch from that snapshot, preserving a direction already held outside; teleport/snap does not seed it. The production entry behavior has an explicit regression.
- The displayed orbit is adopted inside volumes. Exit interpolation keeps a fixed destination, so its intermediate angle cannot feed back into itself. The existing geometry-clearance checks remain active; a stronger held-yaw preference and additional high-eye candidates still require the same clear rays and near plane.
- js/main.js changes only lines 569 and 573 in place. It still contains exactly 1,798 newline-terminated lines. The reviewed undo reconstructs every original byte of the pinned main.js. No campus geometry, HUD, CSS, or server file was edited.

## Packaged native-GPU evidence

- Baseline package: `64498e7c743af6537978c7196cd4a4b5567064bb`. Candidate package: `a5660dc147c6c6f172f37bf10fbd822a1c596a5e`.
- Built with HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false and deploy_pages.mjs --project phocang --commit HEAD --dry-run. Exit 2 is the intentional /usr/bin/false authentication probe; each build completed and wrote its version.json. No login, push, or deployment occurred.
- Renderer: ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version). All real-GPU captures ran through gpulock. PC: tier 3, 1280x720, Playwright keyboard KeyW events. Phone: qaTier=1, 932x430, DPR 3, CDP touch events on the production joystick.
- Each device/build has 88 short held-up-input samples: both end poses of six flights and five corridor/junction volumes, at four entry yaw values. Starting poses/orbits are QA placements; subsequent displacement is real input. This is NOT proof of complete end-to-end up/down walks or every entry/exit crossing.
- Screen angle projects the actual 3D displacement through the previous rendered camera, with aspect correction and camera-follow motion excluded. It includes vertical tread motion. Horizontal camera-basis angle and requested pre-collision direction are recorded separately. Stationary samples have no velocity angle.
- Every strip has twelve distinct held-input render frame IDs. All JPEGs are under 2 MB. Each receipt contains runtime hashes, every measured frame, and the strip frame IDs. All four final receipts have zero page errors and zero HTTP errors.

Counts below are screen-space moving samples / frames over 45 degrees / frames over 90 degrees.

| Device | Volume | Baseline samples / >45 / >90 | Candidate samples / >45 / >90 | Candidate raw >30 | Candidate requested-basis >30 | Hidden frames, before / after |
|---|---|---:|---:|---:|---:|---:|
| pc | S9 | 366 / 247 / 185 | 416 / 0 / 0 | 0 | 0 | 0 / 0 |
| pc | S8 | 359 / 246 / 183 | 416 / 0 / 0 | 0 | 0 | 0 / 0 |
| pc | S2 | 363 / 253 / 185 | 416 / 0 / 0 | 0 | 0 | 0 / 0 |
| pc | NQEND1_J1 | 198 / 147 / 98 | 196 / 8 / 0 | 8 | 0 | 0 / 0 |
| pc | NQEND1_J2 | 203 / 148 / 109 | 208 / 0 / 0 | 0 | 0 | 0 / 0 |
| pc | NQEND1_D6 | 179 / 127 / 75 | 208 / 0 / 0 | 0 | 0 | 0 / 0 |
| pc | NQEND1_D7 | 170 / 149 / 97 | 130 / 44 / 0 | 44 | 0 | 0 / 0 |
| pc | NQEND1_D8 | 170 / 148 / 96 | 128 / 46 / 0 | 46 | 0 | 0 / 0 |
| phone | S9 | 429 / 325 / 218 | 448 / 29 / 29 | 29 | 0 | 0 / 0 |
| phone | S8 | 430 / 327 / 218 | 448 / 31 / 31 | 31 | 0 | 0 / 0 |
| phone | S2 | 437 / 333 / 224 | 448 / 31 / 31 | 31 | 0 | 0 / 0 |
| phone | NQEND1_J1 | 224 / 168 / 114 | 224 / 0 / 0 | 0 | 0 | 0 / 0 |
| phone | NQEND1_J2 | 224 / 166 / 125 | 224 / 0 / 0 | 0 | 0 | 0 / 0 |
| phone | NQEND1_D6 | 208 / 152 / 96 | 224 / 0 / 0 | 0 | 0 | 0 / 0 |
| phone | NQEND1_D7 | 205 / 167 / 111 | 215 / 70 / 0 | 70 | 0 | 0 / 0 |
| phone | NQEND1_D8 | 206 / 168 / 112 | 209 / 63 / 0 | 63 | 0 | 0 / 0 |

pc: screen-space >45 1465 -> 98; >90 1028 -> 0. Horizontal velocity >45 1458 -> 98; >90 1004 -> 0. Requested movement basis >30 after: 0. These requested-direction results do not erase raw-velocity failures.

phone: screen-space >45 1806 -> 224; >90 1218 -> 91. Horizontal velocity >45 1783 -> 133; >90 1195 -> 0. Requested movement basis >30 after: 0. These requested-direction results do not erase raw-velocity failures.

Evidence directories:

- `/Users/macstudio/hp-world-work/jobs-out/CAMKEYS_SHARED/CAMKEYS1-baseline-pc` (capture.json and 88 strips).
- `/Users/macstudio/hp-world-work/jobs-out/CAMKEYS_SHARED/CAMKEYS1-final-pc` (capture.json and 88 strips).
- `/Users/macstudio/hp-world-work/jobs-out/CAMKEYS_SHARED/CAMKEYS1-baseline-phone` (capture.json and 88 strips).
- `/Users/macstudio/hp-world-work/jobs-out/CAMKEYS_SHARED/CAMKEYS1-final-phone` (capture.json and 88 strips).

Additional J1 A/joystick-left native probes are in j1-strafe-pc, j1-strafe-phone, and j1-look-strafe-pc under the same shared directory. Those particular settled views stayed aligned; they did not reproduce the different initial view that fails in Node. The difference remains unresolved.

## Node tests

The required serial run used one test file at a time, plain and with --import ./tests/net/register.mjs, each bounded by 240 seconds. Subsequent checks are in final-checks/ and entry-checks/; the table uses the latest result for each file and mode. Entry checks ran after the final pre-entry snapshot change.

| File | Plain | Preloaded |
|---|---|---|
| `tests/camkeys1_movement.test.mjs` | PASS (4.653 s) | PASS (4.655 s) |
| `tests/camkeys1_continuity.test.mjs` | FAIL (65.287 s) | FAIL (63.604 s) |
| `tests/camkeys1_joystick_axes.test.mjs` | FAIL (75.898 s) | FAIL (77.228 s) |
| `tests/camkeys1_joystick_diagonals.test.mjs` | FAIL (86.25 s) | FAIL (82.084 s) |
| `tests/staircam1_provenance.test.mjs` | PASS (0.136 s) | PASS (0.124 s) |
| `tests/nq/nqend1_provenance.test.mjs` | PASS (0.165 s) | PASS (0.166 s) |
| `tests/nqrooms2_provenance.test.mjs` | PASS (0.153 s) | PASS (0.153 s) |
| `tests/hvtturn2_geometry.test.mjs` | PASS (0.732 s) | PASS (0.65 s) |
| `tests/staircam1_camera.test.mjs` | PASS (131.735 s) | PASS (134.23 s) |
| `tests/hff_nq_camera.test.mjs` | PASS (12.077 s) | PASS (11.287 s) |
| `tests/nqcam3_camera.test.mjs` | PASS (8.376 s) | PASS (8.137 s) |
| `tests/nqcollide6_stairs.test.mjs` | PASS (56.63 s) | PASS (56.531 s) |
| `tests/nqcollide7_natural_stairs.test.mjs` | PASS (7.265 s) | PASS (7.389 s) |
| `tests/nqwall1_stairwell_closed.test.mjs` | PASS (8.412 s) | PASS (8.464 s) |
| `tests/e10_hermetic_census.test.mjs` | PASS (0.477 s) | PASS (0.277 s) |
| `tests/gfx_patch_audit.test.mjs` | PASS (16.862 s) | PASS (17.685 s) |
| `tests/nq/nqend1_corridor.test.mjs` | PASS (4.228 s) | PASS (4.258 s) |
| `tests/camkeys1_outside.test.mjs` | PASS (2.543 s) | PASS (2.566 s) |

Latest sustained-input results (each row has 8,448 frames):

| Input set | Mode | Max camera/basis separation | Held basis flips | Hidden flags |
|---|---|---:|---:|---:|
| `tests/camkeys1_continuity.test.mjs` | plain | 101.25 degrees | 0 | 0 |
| `tests/camkeys1_continuity.test.mjs` | preload | 101.25 degrees | 0 | 0 |
| `tests/camkeys1_joystick_axes.test.mjs` | plain | 87.806 degrees | 0 | 0 |
| `tests/camkeys1_joystick_axes.test.mjs` | preload | 87.806 degrees | 0 | 0 |
| `tests/camkeys1_joystick_diagonals.test.mjs` | plain | 177.362 degrees | 0 | 0 |
| `tests/camkeys1_joystick_diagonals.test.mjs` | preload | 177.362 degrees | 0 | 0 |

- All named existing regressions passed both modes at ac7c607cd, including staircam1_camera, hff_nq_camera, nqcam3_camera, nqcollide6_stairs, nqcollide7_natural_stairs, nqwall1_stairwell_closed, e10_hermetic_census, and gfx_patch_audit. The subsequent handoff/fallback changes are covered by the expanded movement regression and exact provenance checks; the final-checks table identifies the repeated checks.
- The input-start matrix covers 1,056 volume/end-pose/orbit/input combinations (W/A/S/D and eight joystick directions), with requested direction matching the visible yaw to floating-point precision. Release, deliberate turn, outside handoff, visible orbit response, exit continuity, and stale-search fallback have explicit regressions.
- The sustained-input matrices cover 25,344 samples per mode. Held world bases never reverse and hidden flags remain zero, but the 30-degree displayed-basis assertions are red. These are deliverable failures, not base/env classifications.
- Reproducible Node witness: NQEND1_J1_forth, entry orbit 0 degrees, A held. Separation first exceeds 30 degrees at frame 5 (30.442 degrees) and reaches 82.090 degrees at frame 23. The native J1 probes used a different settled initial view; resolving that replay difference is still required.
- Existing STAIRCAM1 replay also confirms 300 city/yard/ground-veranda frames per tier remain byte-identical to its pinned recording. The 200 upper-veranda frames intentionally use the pre-existing NQEND1 override. The new camkeys1_outside regression separately compares 960 production movement frames (street, raised deck, low slab) against the pinned dispatch and requires identical hashes.

### Fails-on-base control

- plain: FAIL (4.863 s). CAMKEYS1_BASE=1 loads the immutable dispatch camera module; the behavioral direction matrix fails on baseline. The branch version passes.
- preload: FAIL (4.896 s). CAMKEYS1_BASE=1 loads the immutable dispatch camera module; the behavioral direction matrix fails on baseline. The branch version passes.

## Selector

`TEST_SELECT pass=1008 fail=18 files=80 ms=1349051 skip=18`

Full dependency analysis selected 911/2265 files (full=no). The task also explicitly forbids the long selector run. The executed selector therefore used --base 64498e7c743af6537978c7196cd4a4b5567064bb --run with --files restricted to the four new regression files, --concurrency 1, and --test-timeout 240000; its command had a 5400-second timeout. This selected 81 files before Darwin skips. The 911-file base-diff run and every direct-reference test were NOT completed; this is not a full-suite claim. See selection-final.json, selection-new-tests.json, test-select-run.log, and test-select-exit.json.

Failed selector files:

- `tests/camkeys1_continuity.test.mjs`
- `tests/camkeys1_joystick_axes.test.mjs`
- `tests/camkeys1_joystick_diagonals.test.mjs`
- `tests/nqo/nqoc_build.test.mjs`
- `tests/nx86_mackit_negative_fixture.test.mjs`
- `tests/pages/build_pages.test.mjs`
- `tests/pages/cifix112_registered_school_oracles.test.mjs`
- `tests/pages/rgclean3b_slice.test.mjs`
- `tests/v2/nx07_migration_scope.test.mjs`
- `tests/v2/nx75_migration_fixture_lifetime.test.mjs`

### Base/env comparisons

- `tests/nqo/nqoc_build.test.mjs`: baseline FAIL (0.418 s); see `/Users/macstudio/hp-world-work/jobs-out/CAMKEYS1/final-checks/tests__nqo__nqoc_build.test.mjs.plain.base.log` and selector log for the paired diagnostic.
- `tests/nx86_mackit_negative_fixture.test.mjs`: baseline FAIL (3.202 s); see `/Users/macstudio/hp-world-work/jobs-out/CAMKEYS1/final-checks/tests__nx86_mackit_negative_fixture.test.mjs.preload.base.log` and selector log for the paired diagnostic.
- `tests/pages/build_pages.test.mjs`: baseline TIMEOUT (240.025 s); see `/Users/macstudio/hp-world-work/jobs-out/CAMKEYS1/final-checks/tests__pages__build_pages.test.mjs.plain.base.log` and selector log for the paired diagnostic.
- `tests/pages/cifix112_registered_school_oracles.test.mjs`: baseline FAIL (1.308 s); see `/Users/macstudio/hp-world-work/jobs-out/CAMKEYS1/final-checks/tests__pages__cifix112_registered_school_oracles.test.mjs.plain.base.log` and selector log for the paired diagnostic.
- `tests/pages/rgclean3b_slice.test.mjs`: baseline FAIL (36.856 s); see `/Users/macstudio/hp-world-work/jobs-out/CAMKEYS1/final-checks/tests__pages__rgclean3b_slice.test.mjs.plain.base.log` and selector log for the paired diagnostic.
- `tests/v2/nx07_migration_scope.test.mjs`: baseline FAIL (9.788 s); see `/Users/macstudio/hp-world-work/jobs-out/CAMKEYS1/final-checks/tests__v2__nx07_migration_scope.test.mjs.preload.base.log` and selector log for the paired diagnostic.
- `tests/v2/nx75_migration_fixture_lifetime.test.mjs`: baseline FAIL (36.278 s); see `/Users/macstudio/hp-world-work/jobs-out/CAMKEYS1/final-checks/tests__v2__nx75_migration_fixture_lifetime.test.mjs.preload.base.log` and selector log for the paired diagnostic.

Pinned base: `64498e7c743af6537978c7196cd4a4b5567064bb`.

The selector output is in `test-select-run.log`. The paired pinned-source runs are in `final-checks/`, with commands and timings in `final-checks/results.json`. The source overlay restores changed tracked files for imports and synchronous reads; it does not change Git HEAD or hide new files. It is sufficient for the matching source failures below. Git-based build assertions receive a separate immutable-blob comparison.

| File | Selector failure and pinned-source result | Classification |
|---|---|---|
| tests/camkeys1_continuity.test.mjs | Held movement and displayed yaw separate by more than 30 degrees. | CAMKEYS1 deliverable failure. |
| tests/camkeys1_joystick_axes.test.mjs | Same strict sustained-input alignment gate fails. | CAMKEYS1 deliverable failure. |
| tests/camkeys1_joystick_diagonals.test.mjs | Same strict sustained-input alignment gate fails. | CAMKEYS1 deliverable failure. |
| tests/nqo/nqoc_build.test.mjs | Both report `ReferenceError: remoteSoleMatrices is not defined` in `tools/char/nqo/runtime_motion.mjs`. The test and helper are byte-identical to base. | base/env: existing source fixture failure. |
| tests/nx86_mackit_negative_fixture.test.mjs | Both fail in the unchanged Python supervisor: `dlsym(RTLD_DEFAULT, prctl): symbol not found`. | base/env: Linux-only supervisor on Darwin. |
| tests/pages/build_pages.test.mjs | Selector asserts 10650 actual bytes versus 42648 ledger bytes for `assets/art/cde/D_portrait_man_ga.webp`. The full pinned-source rerun timed out at 240 seconds, so it is not claimed as an identical full-file result. Direct `git show` of the pinned base and candidate confirms exactly the same asset bytes, ledger and failing comparison; see `build-pages-base-assertion.json`. | The observed asset assertion is base/env; full-file baseline rerun remains incomplete. |
| tests/pages/cifix112_registered_school_oracles.test.mjs | Both modes reject the same `tools/build_pages.mjs` hash inside the RGCLEAN3dFU control: actual `18909a43196c4ae9954ee852de834f91f47c98785256e1951b176f0c6de63032`, expected `8ddb4c53adcbaacf5a5af04f53756147697f080ddb2809f78c2cc776254fe43f`. These files are unchanged from base. | base/env: existing historical pin drift. |
| tests/pages/rgclean3b_slice.test.mjs | Same actual and expected build-pages hashes as the preceding row, in both selector and pinned-source run. | base/env: existing historical pin drift. |
| tests/v2/nx07_migration_scope.test.mjs | Both reject Darwin because the supervisor requires Linux `/proc` and `prctl(PR_SET_CHILD_SUBREAPER)`. | base/env: Linux-only process fixtures. |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | Both report the same startup wait failure and Linux-only supervisor errors. | base/env: Linux-only process fixtures. |

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is retained as a base/env skip. No unrelated test assertion was changed to mask these results. The CAMKEYS1 NO-GO is based on its own movement failures and incomplete acceptance proof.

Darwin skips are retained as base/env, not as reasons for this NO-GO:

- `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs (tools/qa/gfx/xb10_watchdog.mjs đọc /proc (macOS không có) ⇒ không giết con 'node -e while(true) {}' detached; 6 bản làm load Mac 115 lúc 22:50 13/11 (§8e #111), fixed by WDMAC) — base/env, laptop CI chạy lại trên Linux`

## Main.js provenance

- 1,798 lines before and after. Line 569 computes moveYaw through the optional stairMove hook and records the reused input snapshot; line 573 uses moveYaw for the forward vector. The callback is absent on an ordinary outside-camera path.
- tools/qa/staircam/provenance.json records both exact in-place lines and the pinned main.js SHA-256. tools/qa/camkeys/provenance.json records the camera delta. beforeCamkeys1() undoes only those reviewed blocks; beforeStaircam1() applies it before the older oracle. hvtturn2_geometry and staircam1_provenance remain green.

## Test oracles updated

All updates below cite CAMKEYS1 task item 3: the owner explicitly authorizes changing the movement basis and camera module while retaining 1,798 main.js lines and exact undo provenance. No unrelated assertion was relaxed.

- tests/nq/nqend1_provenance.test.mjs:13: before, beforeNQEND1(source) equaled its pinned base; after, beforeNQEND1(beforeCamkeys1(source)) must equal the same base.
- tests/nq/nqend1_provenance.test.mjs:18: before, current main.js equaled the old main.js; after, the exact two-line undo must equal it. The 1,798-line assertion is unchanged.
- tests/nqrooms2_provenance.test.mjs:24: the same raw-main equality now first undoes only the CAMKEYS1 lines; every NQROOMS2 source hash and negative mutation remains unchanged.
- tests/staircam1_provenance.test.mjs:15: the authorized CAMKEYS1 undo precedes NQEND1/STAIRCAM1 undo; every existing pinned source hash is retained.

## Incidental

- tests/e10_hermetic_census.test.mjs:16: one allow-list row records the new regression's owner-pinned, bounded Git provenance read. No census assertion logic changed; total incidental edit is one line.

## Commits and checks

- 420c1017b: first candidate movement latch; baseline and first candidate completed within 30 minutes.
- ac7c607cd: held-yaw search preference, exit destination, expanded continuity tests.
- 542d4012c: ordinary outdoor controls resume after a deliberate direction change.
- c7e277d64: a failed constrained search cannot leave a stale displayed pose.
- a5660dc14: final candidate package, including pre-entry held-input tracking, outside replay, and twelve distinct render-frame strip validation.
- ESM checks use node --input-type=module --check for every changed JS/MJS file; see syntax.json. KNOWLEDGE.md changes are append-only. Evidence under E/ is ignored and was not committed.

## NOT DONE

- Strict <=30-degree gate for every held keyboard/joystick sample: FAIL; retained as red regressions.
- Zero raw screen-space outliers in the packaged build: FAIL. Collision sliding and discrete vertical tread motion are visible in the raw measurements.
- Complete real-input up/down routes, both junction crossings, every volume entry/exit, and four real pre-entry orbit drags: NOT DONE. The delivered native proof is explicitly the short-sample matrix plus limited J1 probes.
- Full 911-file dependency-selected regression and every direct-reference file: NOT DONE; only the named regressions and scoped selector above were run. No full suite was run.
- No release, deployment, or SHIPPABLE authorization is provided by this candidate.

STATUS: NO-GO: held-input camera separation exceeds 30 degrees and raw screen-space outliers remain; complete route and regression coverage is unfinished.
