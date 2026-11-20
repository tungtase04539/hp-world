# EXITBTN1 - Visible room exit

Base: `64498e7c743af6537978c7196cd4a4b5567064bb` (live hotfix line). Branch: `mac/EXITBTN1`.

## Delivered

The existing calm HUD owns `[data-nq-exit]` in `js/nq/ui/calm.js`. `install-calm.js` passes `leave: () => controller.leave()`: the same controller function called by Escape. There is no new teleport, movement, camera, room, or activity logic. The button applies to every active campus interior, including the 47 entry variants and all eight legacy registered cells (55 exercised entry configurations).

Phone: door/arrow icon and **Rời phòng** / **Leave room**, 48 px minimum height, above the context button in the fixed right-hand thumb lane. PC: **Esc · Rời phòng** / **Esc · Leave room**, clickable; Escape still leaves through its original handler. Existing safe-area offsets are reused. The hub coach moves above the new button in portrait; landscape keeps its established separate bottom position.

The button follows the calm HUD's activity/external-modal suppression, guards taps against a modal that opened before the next HUD tick, disables repeated taps during the existing transition, and releases held movement keys. Closing the activity restores the button. `walkingSurfaces({indoor:true})` counts the additional target. No campus exit is displayed in the city.

The first eligible room entry dispatches typed content through `hp:nq-notice`, the shared queue. The once-per-device key is `hp3d.nq.exit.seen.v1`; denied storage is nonfatal and the hint remains once per HUD session. Copy is registered VI/EN content in `content/nq/calm_hud.json`, rendered with UiText. No new direct content/player-text sinks.

## States and activities checked

| State | Visible exit/close | Verification |
| --- | --- | --- |
| All 47 campus entries, including hall and gym variants | Rời phòng / Esc · Rời phòng | Real controller + installed calm HUD in Node, all entries |
| Four original tour rooms, namesake corridor, three named classrooms | Same room exit | All eight legacy registry cells in Node |
| Classroom P6, hall D1-3, namesake P32 | Room exit, then outdoor HUD at the entry door | Packaged Metal GPU, real touch/click, both phone orientations and PC |
| Gratitude board | Đóng / Close; room exit hidden | Touch/click open and close; room exit restored |
| Gratitude wall | Đóng / Close; room exit hidden | Touch/click open and close; room exit restored |
| Timeline | Đóng / Close | Touch/click open and close; room exit restored |
| Drum menu, playing, result | Đóng / Close in all three phases | Actual touch strikes on phone, keyboard strike on PC, labelled close |
| Class photo lobby, countdown, saved preview | Đóng / Close; countdown uses Hủy / Cancel or Rời ảnh / Leave photo | Actual touch/click start, shoot, preview close |
| Teacher dialogue | Đóng / Close | Actual touch/click dialogue and close |
| Exhibit reader | Đóng / Close | Actual context interaction, close, room exit restored |
| Visit passport / role activities | Đóng / Close | Actual hub open/close; room exit restored |
| Identity / clothing picker | Đóng / Close | Actual hub open/close; room exit restored |
| School schedule, room guide, information | Đóng / Close | Actual hub open/close; room exit restored |
| Earned keepsake card | Đóng / Close | QA visit-event eligibility fixture, actual touch/click close; no gameplay-completion claim |
| Classroom furniture notice | Đóng / Close | Actual door-toggle context action and close; room exit restored |

All checked activity close labels were already explicit in the pinned base. No icon-only close replacement or activity logic change was needed. The new Node test pins the existing VI/EN close copy for eleven content-table routes.

## Budgets and visual proof

- Phone 430 x 932 and 932 x 430: maximum **7 actionable targets**, excluding joystick/look. PC 1280 x 720: maximum **5 observed** (Node budget bound 6). The minimap canvas under its clickable toggle is non-actionable and is not counted twice.
- Exit height is at least 48 px. Browser hit tests and rectangle checks confirm no overlap with joystick, context, hub or notice strip. Safe-area emulation: portrait top 44 / bottom 21 px; landscape left/right 44 / bottom 21 px. The capture explicitly substitutes CSS `env()` values in both revisions for this emulation.
- Renderer: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. Phone requested/observed tier 1; PC tier 3. Every GPU command runs through `node tools/qa/gpulock.mjs run -- ...`.
- Baseline: 18 screenshots, no labelled room exit. Changed package: 90 main-flow screenshots; 21 extra activity screenshots; 18 additional door/camera checks. All four matrices complete with **0 page errors and 0 failures**. All 147 JPGs are under 2 MB (largest 128,553 bytes).
- Door checks P6 / D1-3 / P32 preserve x/y/z exactly in all nine runs, including P32's 6.13 m floor. The additional door matrix measures the actual `__hp.camYaw()` before/after and requires angular error below 1e-7 radians. English exit labels and a real desktop Escape exit also pass.

Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/HUD_SHARED/`, prefix `EXITBTN1-`.

Review index: `/Users/macstudio/hp-world-work/jobs-out/HUD_SHARED/EXITBTN1-index.html`.

Representative files:

- `EXITBTN1-before-portrait-P6-inside.jpg` / `EXITBTN1-after-portrait-P6-inside.jpg`
- `EXITBTN1-after-landscape-D1-3-inside.jpg` / `EXITBTN1-after-landscape-D1-3-outside.jpg`
- `EXITBTN1-after-pc-P32-inside.jpg` / `EXITBTN1-after-pc-P32-outside.jpg`
- `EXITBTN1-after-portrait-activity-board.jpg` / `EXITBTN1-after-portrait-after-board.jpg`
- `EXITBTN1-after-landscape-english-room.jpg`
- `EXITBTN1-extras-portrait-activity-keepsake.jpg`

Inventories: `EXITBTN1-before.json`, `EXITBTN1-after.json`, `EXITBTN1-extras.json`, `EXITBTN1-doors.json`. Job-local `proof-summary.json` records the packaged SHA and aggregate results. An initial capture locator accidentally selected the hidden appearance dialog; that harness error was corrected and all matrices rerun successfully. Its log is retained as `gpu-after-attempt1.json`.

## Tests

`tests/nq/exitbtn1_hud.test.mjs`: **7/7 pass** plain and with `--import ./tests/net/register.mjs`, under one second per file. On the pinned base, the same test has **6 failures / 1 pass** in both modes: missing control/labels, missing modal/repeated-tap affordance, missing first-entry hint, missing budget entry, and missing wired room exit. The close-copy audit already passes on base. Escape is tested by dispatching the actual keyboard event and awaiting its effect, without calling leave as a fallback.

The following 25 named/direct-reference files pass, one file at a time, in **both modes** (50 file runs, including six headless browser runs). All are bounded to 180 seconds per invocation:

- `tests/e10_hermetic_census.test.mjs`
- `tests/gfx_patch_audit.test.mjs`
- `tests/nq/exitbtn1_hud.test.mjs`
- `tests/nq/hfh_door_entry.test.mjs`
- `tests/nq/intnight_coach_css.test.mjs`
- `tests/nq/nq01_panel.test.mjs`
- `tests/nq/nq13_integration.test.mjs`
- `tests/nq/nqa12_clock.test.mjs`
- `tests/nq/nqa12_passport.test.mjs`
- `tests/nq/nqa34_keepsake.test.mjs`
- `tests/nq/nqa5_yard_acts.test.mjs`
- `tests/nq/nqenter1_lazy.test.mjs`
- `tests/nq/nqenter1_rooms.test.mjs`
- `tests/nq/nqhud1_calm.test.mjs`
- `tests/nq/nqhud2_doors.test.mjs`
- `tests/nq/nqhud2_info.test.mjs`
- `tests/nq/nqhud2_notices.test.mjs`
- `tests/nq/nqhud2_voice.test.mjs`
- `tests/nq/nqpolish2_layout.test.mjs`
- `tests/nq/nquifix_ui.test.mjs`
- `tests/nq/nqv3m_drum_caption.test.mjs`
- `tests/nq/nqv5fix_yardact_css.test.mjs`
- `tests/nqcam2_exit.test.mjs`
- `tests/nqlow1_layout.test.mjs`
- `tests/nqtail1_caption.test.mjs`

The entire i18n ratchet has 108 existing findings on both base and branch. The finding objects are identical: **zero new findings**. The NQHUD1 release-UiText and per-file literal checks pass. ESM syntax checks pass for every changed JS/MJS file. `git diff --check` passes.

## Regression selector and base/env

The pinned-base `--json` selection expands to 512 files via `tools/ci_brand_grep.mjs` and the shared content table. The task explicitly forbids that long selector run. The actual `--run` therefore uses the named/direct-reference list with the required pinned `--base` argument; the selector expands those 25 inputs to 117 tests and quarantines one Darwin-only fixture. No full suite was run.

Command:

```sh
timeout 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 64498e7c743af6537978c7196cd4a4b5567064bb --files-from /Users/macstudio/hp-world-work/jobs-out/EXITBTN1/direct-references.txt --run --test-timeout 240000
```

Exact result:

```text
TEST_SELECT pass=1353 fail=17 files=116 ms=580437 skip=18
```

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs`: Linux `/proc` fixture, base/env per host instructions. The 17 failed assertions are in eight unchanged files; compare the same failures on the pinned base:

| File | Existing failure |
| --- | --- |
| `tests/nx20_hermetic_inputs.test.mjs` | G5b exact geometry fixture differs at floating-point tail digits on Apple Silicon |
| `tests/nx86_mackit_negative_fixture.test.mjs` | Linux `prctl` symbol is absent on macOS |
| `tests/v2/nx07_migration_scope.test.mjs` | Supervisor explicitly requires Linux `/proc` and `prctl` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | Same Linux supervisor requirement; startup-wait assertion also fails on base |
| `tests/pages/build_pages.test.mjs` | Existing portrait WebP size assertion expects 42,648 bytes; planner yields 10,650 |
| `tests/pages/cifix112_registered_school_oracles.test.mjs` | Existing protected `tools/build_pages.mjs` hash assertion in the nested oracle |
| `tests/pages/rgclean3b_slice.test.mjs` | Same existing protected builder hash pin |
| `tests/nqo/nqoc_build.test.mjs` | Existing CPU skinning fixture references undefined `remoteSoleMatrices` |

All eight selector failures reproduce on the pinned base. `base-env-comparison.json` records comparisons; the corresponding plain/registered logs are retained in the job output. Full-file reruns of the existing `build_pages.test.mjs` hit the 180 s bound on both base and branch in both modes. Its selected failing assertion was then replayed with `--test-name-pattern="kế hoạch dựng từ HEAD"`: the exact 10,650 vs 42,648 mismatch reproduces on base in both modes, with each targeted file invocation under two minutes. No selector red is introduced by EXITBTN1.

## Build, commits and scope

Packaged baseline and changed code were built locally with `HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false node tools/deploy_pages.mjs --project phocang --commit <sha> --dry-run --out E/dist[-before]`. Both packages contain 4,665 files / 1,374.6 MB. The command exits 2 because the deliberately disabled Wrangler stub is unauthenticated; the package build and release validation complete successfully. No authentication store is read and no deploy is attempted.

- `39d9a2f1e5b749ef0000027c4718dc6879fb6fd0`: room-exit implementation, regression, initial capture tool, appended knowledge.
- `d53413109`: stronger Escape regression and complete activity close audit.
- `861ae5068c93170477ac2b9ea5a013ee880976b2`: additional actual-camera-yaw proof.
- `E/dist-final` is rebuilt from that final code commit. SHA-256 comparison of all 4,665 listed files finds only `version.json` differs from the screenshot package (`package-parity.json`). The final documentation commit adds no shipped runtime files.

Only `js/nq/ui/**`, `content/nq/calm_hud.json`, a marked appended CSS block, tests, `tools/qa/nqhud/`, appended `KNOWLEDGE.md`, and this report change. `js/main.js` remains byte-identical and exactly 1,798 lines. Room/controller logic, movement, camera, geometry, protocol and server files are untouched. No protected hash pins change. No push, release, deploy, production access, or child agents.

## Incidental

None. No census/registry fixtures were edited. Temporary selector fixtures are test-owned and are removed by their owners; the job's base-comparison snapshot is removed before handoff. Evidence under `E/` is ignored and not committed.

## Test oracles updated

None outside the new EXITBTN1 test. No old assertion was weakened or repinned.

## NOT DONE

Physical iOS hardware and Safari on a physical device are not available here. Phone proof uses real browser touch events on the Mac's real Metal GPU, at the specified viewports and explicit safe areas. No claim of physical-device validation.

STATUS: GO
