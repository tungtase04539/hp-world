# CAMKEYS2 report

Date: 2026-11-20. Branch: `mac/CAMKEYS2`.
Pinned live base: `6b22fe9dba8e2d3771ddfea13ca3a5809c5bc233`.
Packaged runtime: `424ac7d0ce8fda510def622cb6c67b43dd8e1f79`.

## Change

Keyboard and touch already agreed on axis signs. The remaining errors came from holding a world-space yaw while the displayed camera changed, perspective on stair treads, collision sliding in world axes, and unsafe camera handoffs. Worker metadata also contained empty hall face lists, so the browser camera search lacked the geometry present in Node fixtures.

`js/cam_stairs.js` now projects the input through the displayed view onto continuous support derived from existing tread rows. A held episode keeps its orbit guide and cannot reverse its world heading; release or an intentional input turn rebases it. Entry with a control already held inherits both the guide and the projected-heading bound from the production input snapshot. A collision stops a step when sliding would deflect it more than 30 degrees. Camera candidates stay below the vertical pole, transition blends retain their heading, and the previous hall remains active within its authored safety envelope until the normal exit view is clear.

When worker face metadata is empty, the camera reads the published campus meshes and caches their triangle index. Before accepting a grounded step, it checks chest/head sweeps and the next camera pose; an opaque shell without a player collider cannot trap the camera. An incoming ordinary boom below the existing 0.72 m avatar-visibility threshold activates the authored transition before the core ring, preventing the S9 approach from hiding the avatar while preserving normal pier fading. These rules use hall/terrace data, with no D6-specific branch or hall-ID list.

Eight in-place `js/main.js` lines connect scene geometry, movement projection, collision response and grounding. The file remains exactly 1798 lines. `camkeys2_provenance.json` and `beforeCamkeys2` undo every runtime change to the pinned base byte for byte before the existing provenance chain runs. Geometry, D6 walls/stairs, HUD and content tables remain unchanged; the existing outdoor movement oracle is retained.

## Packaged native captures

The before package uses the pinned base; the after package is `jobs-out/CAMKEYS2/qualified-dist`. Both were built with `HPW_NO_DEPLOY=1` using `tools/build_pages.mjs`, then served only on an ephemeral loopback port. Every capture ran through `node tools/qa/gpulock.mjs run -- ...`.

Renderer: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. PC uses tier 3 at 1280 x 720. Phone input uses tier 1 at 932 x 430, DPR 3, with CDP touch events through the production joystick. PC uses browser keyboard events. This is native Mac GPU evidence with phone viewport/input emulation; it is not a physical mobile-device measurement.

Each device covers 22 poses, four entry orbits, and W/A/WD: 264 routes, each with at least 26 recorded frames and a twelve-frame image strip. The final set contains 6870 PC and 7392 phone frames. Movement occurs in 5628 and 7011 frames respectively; blocked attempts are retained in the record. Screen error projects actual 3D displacement through the previous displayed camera, including stair height, and is distinct from horizontal velocity error.

All after rows have zero screen errors above 30 degrees, held-basis flips, hidden-avatar flags, simultaneous head/chest obstructions, and near-plane corner intersections. Both before and after captures have zero page and HTTP errors.

| Device | Volume | Before max deg | After max deg | >30 | Flips | Hidden | Obstructed | Clip |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| pc | S9 | 135.00 | 5.63 | 0 | 0 | 0 | 0 | 0 |
| pc | S8 | 135.00 | 26.24 | 0 | 0 | 0 | 0 | 0 |
| pc | S2 | 98.62 | 14.75 | 0 | 0 | 0 | 0 | 0 |
| pc | NQEND1_J1 | 80.03 | 0.47 | 0 | 0 | 0 | 0 | 0 |
| pc | NQEND1_J2 | 43.55 | 3.46 | 0 | 0 | 0 | 0 | 0 |
| pc | NQEND1_D6 | 3.08 | 0.36 | 0 | 0 | 0 | 0 | 0 |
| pc | NQEND1_D7 | 79.41 | 0.21 | 0 | 0 | 0 | 0 | 0 |
| pc | NQEND1_D8 | 81.09 | 11.00 | 0 | 0 | 0 | 0 | 0 |
| phone | S9 | 180.00 | 0.16 | 0 | 0 | 0 | 0 | 0 |
| phone | S8 | 180.00 | 0.16 | 0 | 0 | 0 | 0 | 0 |
| phone | S2 | 180.00 | 0.17 | 0 | 0 | 0 | 0 | 0 |
| phone | NQEND1_J1 | 78.88 | 9.67 | 0 | 0 | 0 | 0 | 0 |
| phone | NQEND1_J2 | 48.37 | 0.35 | 0 | 0 | 0 | 0 | 0 |
| phone | NQEND1_D6 | 3.08 | 0.50 | 0 | 0 | 0 | 0 | 0 |
| phone | NQEND1_D7 | 79.41 | 13.06 | 0 | 0 | 0 | 0 | 0 |
| phone | NQEND1_D8 | 81.09 | 0.35 | 0 | 0 | 0 | 0 | 0 |

Evidence root: `/Users/macstudio/hp-world-work/jobs-out/CAMKEYS_SHARED/`.

- `CAMKEYS2_INDEX.md`: sixteen paired volume/device image links plus six paired held-entry links.
- `CAMKEYS2-before-pc/` and `CAMKEYS2-before-phone/`: complete base captures.
- `CAMKEYS2-qualified-pc/` and `CAMKEYS2-qualified-phone/`: accepted after captures; each `capture.json` includes frame positions, camera matrices, input snapshots and runtime hashes.
- Intermediate captures are retained for diagnosis. Only the `qualified` pair is the final after set.

One completed phone attempt stayed alive after teardown and reached the command timeout; its data is retained in `CAMKEYS2-qualified-phone-timeout/`. The capture CLI now records cleanup, flushes stdout and exits. The accepted phone rerun completes with exit code zero; this QA change does not alter the packaged game.

The additional `CAMKEYS2-transition-before-*` / `CAMKEYS2-qualified-entry-*` captures start before the S2/S8/S9 core rings with W or the forward touch joystick held. The six after routes contain 546 frames. Their maximum screen error is 24.578 degrees, with zero flips, hidden frames, obstructions, clipping, or page/HTTP errors. Starting poses are preserved in `tools/qa/camkeys/recorded_result.json` and `jobs-out/CAMKEYS2/entry-poses.json`.

| Device | Entry | Before hidden | Before obstructed | Before clip | After max deg | After hidden/obstructed/clip |
|---|---|---:|---:|---:|---:|---|
| pc | entry_S2 | 0 | 0 | 5 | 0.080 | 0 / 0 / 0 |
| pc | entry_S8 | 0 | 0 | 0 | 0.080 | 0 / 0 / 0 |
| pc | entry_S9 | 4 | 8 | 17 | 24.578 | 0 / 0 / 0 |
| phone | entry_S2 | 0 | 0 | 0 | 0.082 | 0 / 0 / 0 |
| phone | entry_S8 | 0 | 0 | 0 | 0.082 | 0 / 0 / 0 |
| phone | entry_S9 | 7 | 13 | 30 | 15.103 | 0 / 0 / 0 |

Held-basis checks against the episode start and between consecutive native frames both report zero flips.

## Fast tests and full sweep

All 11 CAMKEYS files pass plain and preload on the final runtime. Wall-clock timings include process startup on this Mac; no separate laptop timing is claimed. Every owned file is below 90 seconds, with the same strict direction, flip and hidden gates.

| Test | Plain seconds | Preload seconds |
|---|---:|---:|
| `camkeys1_continuity.test.mjs` | 1.785 | 1.815 |
| `camkeys1_joystick_axes.test.mjs` | 1.795 | 1.778 |
| `camkeys1_joystick_diagonals.test.mjs` | 1.837 | 1.882 |
| `camkeys1_movement.test.mjs` | 4.886 | 4.998 |
| `camkeys1_outside.test.mjs` | 2.999 | 2.987 |
| `camkeys2_entry.test.mjs` | 0.513 | 0.541 |
| `camkeys2_phone.test.mjs` | 1.797 | 1.745 |
| `camkeys2_provenance.test.mjs` | 0.184 | 0.185 |
| `camkeys2_screen.test.mjs` | 3.859 | 3.840 |
| `camkeys2_witness.test.mjs` | 4.360 | 4.418 |
| `camkeys2_worker_geometry.test.mjs` | 0.553 | 0.557 |

The retained full sweep records 25,344 frames across PC tier 3 axes and phone tier 1 axes/diagonals. All final screen, flip, hidden, obstruction and near-plane gates pass. The pinned-runtime matrix has 3284 frames above 30 degrees and 112 opaque obstructions. The compact receipt is committed at `tools/qa/camkeys/recorded_result.json`; raw runs are `full-sweep-qualified.json` and `full-sweep-base.json` in the job output directory.

| Device/input | Frames | Before max deg | Before >30 | After max deg | After >30 | After seconds |
|---|---:|---:|---:|---:|---:|---:|
| pc axes | 8448 | 180.000 | 1268 | 3.438 | 0 | 2.948 |
| phone axes | 8448 | 180.000 | 756 | 0.457 | 0 | 2.160 |
| phone diagonals | 8448 | 144.949 | 1260 | 10.598 | 0 | 2.348 |

Reproduce with `timeout 900 node tools/qa/camkeys/sweep.mjs --out <owned-output.json>`; add `--base` for the immutable pinned-runtime control. This is the CAMKEYS matrix, not the repository full test suite.

The fast matrix retains every volume and input class, uses one deterministic orbit per pose (including J1 orbit zero), and reuses one collision host. The full four-orbit matrix is retained in `tools/qa/camkeys/sweep.mjs`; PC and phone run in separate processes with their actual tier-specific geometry. New tests self-load `tests/net/register.mjs` before importing repository modules, and are checked both plain and with the preload.

Negative controls use immutable Git reads of the pinned runtime without checking out or modifying the shared worktree. The D7 wall-slide, held-entry and empty-worker-geometry witnesses must fail on that runtime. The forced-side-view entry case moves at 11.22 degrees of screen error while retaining the inherited 80-degree world-heading bound. The border and opaque-shell tests also preserve safe camera behavior. The outdoor replay retains its exact comparison against the pre-CAMKEYS source.

## Regression selection

The explicit ban on the long dependency sweep/full suite was respected. The requested selector ran with the pinned base and the two new test roots, followed by serial plain/preload runs of direct file references and named regressions. The recorded initial dependency analysis selected 884 tests (`full=false`); it was not executed as the forbidden broad sweep.

```sh
HPW_NO_DEPLOY=1 timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 6b22fe9dba8e2d3771ddfea13ca3a5809c5bc233 --files tests/camkeys2_screen.test.mjs,tests/camkeys2_provenance.test.mjs --run --concurrency 1 --test-timeout 240000
```

```text
TEST_SELECT pass=1007 fail=15 files=78 ms=1122156 skip=18
```

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is base/env under the host rule. No full suite ran. The selector log is `jobs-out/CAMKEYS2/test-select.log`; file-level command/status/duration receipts and paired base logs are in the same job output directory.

The 24-file paired base run and five additional comparisons completed in both modes. The following failures reproduce on the pinned runtime and are classified as base/env, not CAMKEYS2 regressions. The overlay reads immutable Git blobs for changed tracked source/tests; it does not change HEAD or remove new files. Build fixtures that read HEAD also fail on bytes unchanged from the pinned base.

| Files | Matching candidate/base failure |
|---|---|
| `tests/nqo/nqoc_build.test.mjs` | `remoteSoleMatrices is not defined` in the unchanged production-sole extraction helper. |
| `tests/nx86_mackit_negative_fixture.test.mjs` | Darwin lacks `prctl`; the Linux supervisor cannot start. |
| `tests/pages/build_pages.test.mjs` | The same asset-ledger assertion: 10650 actual bytes versus 42648 expected. Both complete base reruns fail at that assertion. |
| `tests/pages/cifix112_registered_school_oracles.test.mjs`, `tests/pages/rgclean3b_slice.test.mjs` | The unchanged build-pages hash is `18909a...`, while the historical guard expects `8ddb4c...`. |
| `tests/v2/nx07_migration_scope.test.mjs`, `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | Linux `/proc`/`prctl` requirements and the same fixture-startup failure on Darwin. |
| `tests/entry1_name_layout.test.mjs` | The existing headless browser test times out waiting for `#entryV2 .u3-captcha > div` at line 91, in both modes. |
| `tests/v2/g5b_integration.test.mjs` (preload), `tests/nx20_hermetic_inputs.test.mjs` | The same floating-point snapshot differences, around 1e-15, on ARM. The direct G5b comparison has 103 identical diff lines; NX20 invokes that same consumer. |
| `tests/v2/i1e_activation.test.mjs` | The detached-child cleanup fixture reads missing `/proc`; both modes then reach the same 360-second timeout. |

Plain-mode missing-`three` failures also match the base in `tests/gfx_gbfxa_late.test.mjs`, `tests/gfx_x0dfu_off.test.mjs`, `tests/gfx_xb10ardy_street.test.mjs`, `tests/gfx_xb2c_runtime.test.mjs`, `tests/gfx_xb5b8_contract.test.mjs`, `tests/net/{gamehooks,emote_anim,story3_schedule,vehicles_feel}.test.mjs`, and `tests/v2/{g15c_runtime,g4b_isolation,g4c_isolation,g5b_integration,g5d_acceptance,g5f_isolation,nx25_transport_ports}.test.mjs`. Their preload runs pass apart from the separately listed G5b snapshot failure.

The initial E10 census and extracted HVT bridge failures were corrected within this job and rerun; they are not classified as base/env. Early transition activation is limited to a short ordinary boom, preserving the existing pier fading policy. HFF retains every original assertion; the NQCAM3 raw-overlap control is adjusted from 10% to 9% as documented below. All CAMKEYS tests pass on the final source. The selected existing browser test ran headless as required. Logs and exact commands are retained in the job output directory.

## Test oracles updated

- `tests/camkeys1_movement.test.mjs:46`: constant held yaw `Math.PI` becomes a displayed-view error of at most 20 degrees in the no-position fallback. The release, intentional-turn, entry, exit and outdoor assertions remain. Authority: CAMKEYS2 task 1 requires held input to follow the displayed screen without a flip.
- `tests/camkeys1_continuity.test.mjs:8`, `tests/camkeys1_joystick_axes.test.mjs:8`, `tests/camkeys1_joystick_diagonals.test.mjs:8`: expected fast sample count 8448 -> 2112. The 30-degree, zero-flip and zero-hidden assertions are unchanged. Authority: CAMKEYS2 task 2 explicitly requests deterministic fast samples and retention of the full sweep as a QA tool.
- `tests/staircam1_oracles.mjs`: prepend exact CAMKEYS2 undo before the existing CAMKEYS1/STAIRCAM1 undo. No approved historical hash is relaxed.

- `tests/nqcam3_camera.test.mjs:21`: `raw > frames * .1` -> `raw > frames * .09`. Authority: CAMKEYS2 task 1 requires safe transition views. The pinned-base raw overlap is 2204/17178 (12.83%); early visibility rescue reduces it to 1679/17178 (9.77%). The raw control remains exercised; zero physical-wall intersections, hidden-frame limits, material/dither assertions and the exact outside-campus hash are unchanged. This is the host rule's explicit test-oracle exception.

## Incidental

- `tests/e10_hermetic_census.test.mjs:16`: add one registry row declaring the new provenance test's owner-pinned Git input and 30-second bounded reads. This is the one-line census exception authorized by the host rules; no census assertion changes.

## Scope and handoff

`KNOWLEDGE.md` is append-only, with its original bytes preserved. No geometry, HUD or production file was edited. No push, deploy, server restart or release was performed. Runtime, test and proof code is committed only on `mac/CAMKEYS2`. The packaged runtime remains the source of the native captures; later proof/report-only commits do not change those runtime bytes.

The S9 approach starts 0.25 m before the core hall ring, inside its authored transition. The pinned base has six hidden frames in the 90-frame Node walk; the final incoming-transition rule has zero (`S9-outside-base.json` / `S9-visible-candidate.json`). The native entry captures include this pose along with S2/S8. No hall boundary was expanded.

Final serial receipts cover 154 distinct files in both modes (308 file/mode results), plus the selector. The 25 remaining serial failures reproduce on the pinned base; all 17 files in the final camera/owned-test rerun pass both modes. The separate negative controls fail on base in both modes: 504 phone frames and 834 screen-test frames above 30 degrees. ESM stdin syntax checks, exact main.js provenance, 1798 lines, append-only KNOWLEDGE and `git diff --check` pass.

All requested items are complete. Reports at `docs/CAMKEYS2_REPORT.md`, `E/CAMKEYS2_REPORT.md` and `jobs-out/CAMKEYS2/CAMKEYS2_REPORT.md` are identical. The final proof commit is identified by `SHIPPABLE <sha>` in `jobs-out/PROMO_SHARED/CAMKEYS_NOTE.txt`.

STATUS: GO
