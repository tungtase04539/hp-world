# NQFIX1FFU — compact photo preview and native verification

Pinned base: `c37416bdac1887ffc58ece950633562524f3cdae`.
Branch: `mac/NQFIX1FFU`.
Evidence: `/Users/macstudio/hp-world-work/jobs-out/NQFIX1FFU`.

Code commit: `1845c532595d493631811bee3b565ca42a0fc7b7`.
Incidental census declaration commit: `b795c06b1`.

## Scope and preconditions

Read `CLAUDE.md`, the relevant NQFIX1F/NQTT3/CIFIX129/native-GPU notes in `KNOWLEDGE.md`, and the attached primer/audit inputs through MAC_ATTACH. All three preconditions hold: drum CSS includes `body:has(.nqDrum) #coach-overlay`; class-photo content has `labels.download`; the UI uses `onCancel`, without `cancelPhoto`.

The runtime edit is confined to `js/nq/classphoto/ui.js`: the preview uses flex with wrapping and a 12px gap; its message and image occupy a full row; the short-screen `(max-height:480px)` rule caps the image at 50dvh. The Download and Close controls retain their existing UiText labels and 48px minimum touch targets. The original preview lifecycle and image download are unchanged.

Drum CSS needs no adjustment: the enabled-coach native measurement below proves the menu and its Close button fit. No Activities tabs, chess Board host API v1, fishing/kite hold, content, stage/session behavior, shared UI or text gate tools were changed. `KNOWLEDGE.md` is unchanged because this uses existing flex/media-query and native capture techniques.

## Native owner frames

Command, from the job worktree:

```sh
timeout 1500 node tools/qa/gpulock.mjs run --timeout-sec 1200 -- node /Users/macstudio/hp-world-work/jobs-out/NQFIX1FFU/native.mjs
```

Evidence: `E/native.json`, `E/logs/native.log`, and the unmodified full-viewport PNGs in `E/owner/`. Browser DPR is 3, TIER is 1, and the real WebGL renderer is `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. The game itself selects render DPR 1; these are not claims of a DPR-3 WebGL render. All frames use the real game, an ephemeral loopback server, locally available pinned asset blobs, and no external service or network fetch. Zero page errors, console errors, HTTP errors, or blocked external requests in the final run. Source SHA256 values match before/after capture.

| Owner frame | Measured result in CSS pixels |
| --- | --- |
| `phone-landscape-coach-enabled.png` | 844×390: coach enabled, preference `on`, overlay hidden=false and display=block before opening the drum |
| `phone-landscape-drum-menu.png` | 844×390: real drum menu; panel y=40–382; Close y=321–371; scroll/client height 340/340. Coach still enabled/on and hidden=false, but computed display=none and rectangle 0×0 while `.nqDrum` exists |
| `phone-landscape-preview.png` | 844×390: card y=24–357; image height 195 (50dvh); Download and Close y=288–336 in one row; scroll/client height 331/331; 33px card-to-viewport clearance |
| `phone-portrait-preview.png` | 390×844: Download and Close y=275.25–323.25 in one row; card y=24–344.25; scroll/client height 318/318 |

Viewed all final owner frames. No evidence captions, added DOM text, or screenshot composites. Coach is enabled throughout; after the drum check its normal Dismiss hint control clears the tip for clean photo frames. Both previews display the actual 1600×900 PNG from the production capture path, with the underlying session panel hidden. Clicking the real Close button removes the preview.

QA staging uses the existing teleport API and faces the avatar toward the drum before opening it. Earlier capture attempts are retained under `E/attempt-1/` and `E/attempt-2/`; only `E/owner/` holds final owner frames.

## Required tests and fails-on-base regression

Both commands completed with **38 pass / 0 fail / 0 cancelled / 0 skipped / 0 todo**:

```sh
timeout 900 node --test tests/nq/nqfix1ffu_preview_layout.test.mjs tests/nq/nqfix1f_classphoto.test.mjs tests/nq/nqtt3_classphoto.test.mjs tests/nq/cifix129_classphoto_lifecycle.test.mjs tests/nq/nqfix1f_drum.test.mjs
timeout 900 node --import ./tests/net/register.mjs --test tests/nq/nqfix1ffu_preview_layout.test.mjs tests/nq/nqfix1f_classphoto.test.mjs tests/nq/nqtt3_classphoto.test.mjs tests/nq/cifix129_classphoto_lifecycle.test.mjs tests/nq/nqfix1f_drum.test.mjs
```

Logs: `E/logs/required-plain.log` and `E/logs/required-preload.log`. The four requested existing files account for 31 tests; the new regression accounts for 7 including its parent test.

The new `tests/nq/nqfix1ffu_preview_layout.test.mjs` self-loads register as its first statement and imports repository modules dynamically. It drives the real UI/stage with the existing photo host, then measures its emitted DOM and CSS with the real bundled Be Vietnam Pro fonts in headless Chromium. This is a CPU-only DOM layout oracle, with GPU disabled; the separate native run above certifies Metal. It checks VI/EN at 844×390, 667×375 and 390×844 for controls inside the card and viewport, no scrolling or horizontal clipping, nonoverlap, shared row, and 48px touch targets. Its private temporary profile is under `~/hp-world-work/tmp/` on Mac and is removed afterward.

Pinned-base control, both plain and preloaded:

```sh
timeout 900 env NQFIX1FFU_SOURCE_REF=c37416bdac1887ffc58ece950633562524f3cdae node --test tests/nq/nqfix1ffu_preview_layout.test.mjs
timeout 900 env NQFIX1FFU_SOURCE_REF=c37416bdac1887ffc58ece950633562524f3cdae node --import ./tests/net/register.mjs --test tests/nq/nqfix1ffu_preview_layout.test.mjs
```

The control replays the exact pinned UI blob through Git, with unchanged dependencies, host, fonts, assertions and viewport settings. Both correctly exit 1: **2 pass / 5 fail / 0 cancelled / 0 skipped** (four landscape subcases fail plus their parent; both portrait subcases pass). At 844×390 the base card scroll/client height is 411/340 and Close bottom is 414.5, below the 390px viewport. Candidate is 331/331 with Close bottom 336. At 667×375 base is 401/325 and Close bottom 404.75; candidate is 324/324 and Close bottom 328.5. Logs: `E/logs/regression-base-plain.log`, `E/logs/regression-base-preload.log`.

## Selected regression run

```sh
timeout 10800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base c37416bdac1887ffc58ece950633562524f3cdae --run
```

Plan: 3 changed files, 465/2018 selected, `full=no`. The mandatory command has a three-hour timeout, including the Mac-wide test slot wait. No full suite was requested or run. `E/selector-plan.json` retains the per-test selection reasons; `E/logs/test-select.log` retains the actual run, including existing headless browser tests.

The main command queued for the Mac-wide slot, emitted `TEST_SELECT_WAIT_OVERFLOW 1200010 slots=5/6`, and proceeded under the selector's existing fail-open policy. The incidental run obtained its slot after 108,307ms. Both waits are retained in the logs.

The initial run found the new optional Git source replay missing from the environment-input census. Added exactly one declaration row, without changing any assertion or census rule; direct E10 rerun passes 3/3. The original first-run failure is retained in its log. A second selector run, scoped to `tests/e10_hermetic_census.test.mjs`, covers its 92 selected files (including 15 files beyond the initial plan), `full=no`, with a two-hour timeout. Its log is `E/logs/test-select-incidental.log` and plan is `E/selector-incidental-plan.json`.

```sh
timeout 7200 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --files tests/e10_hermetic_census.test.mjs --run
```

The final four-file plan selects 480/2018 files, `full=false`; the union of both plans covers all 480 with no missing files. Plans and coverage: `E/selector-final-plan.json`, `E/selector-coverage.json`. The shared Darwin exclusion below leaves 479 unique runnable files.

Completed selector results (both exit 1; raw counts and failures retained):

```text
TEST_SELECT pass=4627 fail=62 files=464 ms=3727179 skip=24
TEST_SELECT pass=1101 fail=54 files=91 ms=721945 skip=18
```

The first line is the mandatory pinned-base selector; the second is the incidental-file selector. Machine-readable summaries and failed-file lists: `E/selector-results.json`.

The mandatory run's 62 failures comprise the one census finding subsequently fixed and verified, four NX86 host failures, 50 existing V2 failures, one existing build-pages failure, one existing NQ13 graph failure and five existing server failures. The incidental run's 54 comprise four NX86 host failures, two NX20/G5b failures including its parent, two rerun-passed GBRc fixture failures, 45 existing V2 failures and one existing build-pages failure. No unresolved failure concerns the new regression, runtime change or updated census declaration. The new layout regression also passes in the main selected run.

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is the selector's existing macOS/Linux `/proc` exclusion, classified **base/env** under the supplied host rules; it is not a new skip.

### Base comparisons and retained failures

Targeted comparisons used an isolated checkout at `E/base`, exactly the pinned base with preinstalled dependencies and no installs or network. Its temporary checkout was removed after comparisons completed; the logs remain. These comparisons reproduce the following unchanged failures.

| Existing check | Pinned-base comparison and classification |
| --- | --- |
| `tests/nx20_hermetic_inputs.test.mjs:142` (`g5b`) | 24 pass / 2 fail including the parent; same exact legacy-geometry comparison fails on last-bit doubles (`-0.7253087079993067` versus `-0.7253087079993069`). **base/env**, `E/logs/base-nx20.log` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 2 pass / 4 fail; same consumer and failure/abort/deadline cases fail because `prctl` is absent on Darwin. **base/env**, `E/logs/base-nx86.log` |
| `tests/v2/i1e_activation.test.mjs:153` | Same smoke failure, `ENOENT scandir /proc`. **base/env**, `E/logs/base-i1e-smoke.log` |
| `tests/v2/nx07_migration_scope.test.mjs` | Both migration target cases fail with `unsupported platform: darwin`. **base/env**, `E/logs/base-nx07.log` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 2 pass / 4 fail; same 35s startup wait failure and three Darwin supervisor refusals. **base/env**, `E/logs/base-nx75.log` |
| `tests/v2/g3a_isolation.test.mjs`, `g3c_isolation.test.mjs`, `g4a`–`g4e_isolation.test.mjs` | Same `NX21_UNKNOWN_EDGE: js/lm/index.js -> import('./' + file) @9343; possible target js/jobs4/port/crane.js`. G3a is 1 pass / 1 fail; the remaining batch including G4f is 24 pass / 6 fail. **base/pre-existing**, `E/logs/base-g3a.log`, `E/logs/base-port-isolation.log` |
| `tests/v2/nx21_port_isolation.test.mjs` | 11 pass / 36 fail, including nested consumers and the proof-matrix parent; same unknown dynamic import edge as above. **base/pre-existing**, `E/logs/base-nx21.log` |
| `tests/nq/nq13_integration.test.mjs:212` | Targeted comparison: 0 pass / 1 fail; same opaque `js/lm/index.js` import expression at 9343 (`'./' + file`). **base/pre-existing**, `E/logs/base-nq13.log` |
| `tests/pages/build_pages.test.mjs:263` | HEAD-focused comparison: 1 pass / 1 fail; CDE WebP actual 10,650 bytes versus expected 42,648. **base/pre-existing**, `E/logs/base-build-pages.log` |
| `server/test/i1a_economy.test.js:50` | Same missing `/work/i1a-restart-XXXXXX`. **base/env**, `E/logs/base-i1a-economy.log` |
| `server/test/i1e_internal.test.js:24` | Same missing `/proc/self/task/<pid>/children`. **base/env**, `E/logs/base-i1e-internal.log` |
| `server/test/nx140_gateway_seq_fuzz.test.js:9`, `:24`, `:39` | Pinned-base full file: 0 pass / 3 fail. Both injected-fault cases fail `minimizedReplay.verified === true`; the seeded valid run fails `child-rss-ceiling` at `resource-baseline` on native arm64 Node 24. **base/pre-existing** for replay verification and **base/env** for the resource ceiling, `E/logs/base-nx140.log` |

The initial selector passed the two GBRc failure-retention cases in `tests/gfx_xb10ardy_street.test.mjs`; the incidental selector reported them failed. Focused reruns pass **2/2 on candidate and base**, with no source edit, at `E/logs/candidate-gbrc-rerun.log` and `E/logs/base-gbrc.log`. This is recorded as a rerun-passed fixture flake; the original failures are retained rather than relabeled as reproduced base failures.

The Linux-only I1e smoke helper stranded two loop fixtures in each of the candidate and base runs. Only those four session-owned PIDs were SIGTERMed, leaves before parents, after fresh per-PID ancestry, start-time identity, and cwd verification inside this job's worktree or `E/base`. The runner and test worker were left running, and the original test failure is retained. Receipts: `E/process-ownership-before.json`, `E/process-cleanup.json`, `E/base-i1e-command.json`, `E/base-i1e-ownership.json`, `E/base-i1e-cleanup.json`. No process owned by another job was signaled.

All four recorded process identities are now gone, verified in `E/cleanup-final-identities.json` without signaling anything further.

Native and layout-test private profiles are removed. Completed temporary directories named in this job's logs were cleaned without scanning the shared temp root; `E/temporary-path-inventory.json` has no remaining logged directories. The NX140 resource summaries are retained at `E/candidate-nx140-resource-summary.json` and `E/base-nx140-resource-summary.json`. Base-checkout removal is recorded in `E/base-checkout-cleanup.json`.

## Incidental

`tests/e10_hermetic_census.test.mjs:31`: added one `CENSUS_ALLOW` row for `tests/nq/nqfix1ffu_preview_layout.test.mjs`. Reason: the new file introduces the optional `NQFIX1FFU_SOURCE_REF` offline Git control and host-supplied `CHROME_PATH`; normal tests use current sources and missing explicitly requested Git inputs fail. This is the single incidental registry row permitted by the supplied census rule (1 added line, no assertion logic changed). No other census/registry/snapshot edits.

## Test oracles updated

None. Existing test assertions are unchanged.

## Delivery

Code committed only on `mac/NQFIX1FFU`; no push, deploy, release, installs, or child agents. The report is byte-identical at `docs/NQFIX1FFU_REPORT.md` and `E/NQFIX1FFU_REPORT.md`.

The requested native views and both required test modes pass; the new regression fails on the pinned base as intended. Retained selector failures are classified above under the supplied base/env rules and do not affect this deliverable.

STATUS: GO
