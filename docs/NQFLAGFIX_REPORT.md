# NQFLAGFIXRF — one flag at THPT Ngô Quyền

BASE: `959e8cdf10c2eae0463864b4574796e03b90f536` (pinned; no local noibo diff).
Tested implementation HEAD: `fb7c4e84969bdca255470e57762e586b51c67aff`, branch `mac/NQFLAGFIXRF`. The following report-only commit records this evidence; runtime and test bytes remain those of this SHA. The final branch HEAD and both commit SHAs are recorded externally in E/commits.json to avoid a self-referential report hash.
Evidence root E: `/Users/macstudio/hp-world-work/jobs-out/NQFLAGFIXRF`.
Historical NQFLAGFIXRF outcome: NO-GO: gpu lease; A4 triangle comparison unresolved. The NQFLAGFIXRFFU addendum below supersedes these incomplete A4/A5/visual rows.

The yard now draws one flag while NQ is active. The landmark's existing pole and cloth move together to the end of `flat|core`; the collider stays at its original site. This changes triangle order only. Runtime verifies the final 24 cloth triangles and hides exactly their 72 indices through `geometry.drawRange`. It restores the saved start/count when the yard flag is not effectively drawn, including every ancestor's visibility, far travel, release, detach and dispose.

There is no new mesh, material, draw call, listener, timer or canvas. The topmost ancestor supplies the scene; lookup searches only its direct children, at most once per 500 ms while unresolved. A verified mesh is cached. Unverified BASE/diet geometry remains untouched, with at most one cloth warning per module/session. `stats().landmarkCloth` reports hidden/shown/missing.

## Acceptance A0–A7

All A0/A4/A5 flag captures use `openGame`'s own lease, headless native Chromium, ANGLE Metal, seed 20111, exact tourQuery/yardCamera, pinned staged assets and ephemeral ports. GPU string: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. The probe asserts `__hp.tier` equals requested qaTier. Every NQ shot waits ready plus two seconds. Assets SHA is `0120be106238e95d8db230ce960061a1defa15ec`: 2,798 staged files / 1,648,302,708 bytes from local pinned Git blobs. Node gates use no GPU; completed A4/A5 rows use the Metal renderer above. Node gates are hermetic; existing browser tests selected by the selector were run headless as required by the Mac override.

| Gate | Result | Evidence |
| --- | --- | --- |
| A0 | PASS; freshly re-recorded BASE T2 1280×720 gather=2, flag=2 scene cloths; raw red blobs=4; zero console errors | `a0_gate.json`, `a0/gather.{json,png}`, `a0/flag.{json,png}` |
| A1 | PASS; 13 source anchors, absent deliverable files at start; no existing test pins the moved triangle order/line | `contract_gate.json`, `census.txt` |
| A2 | PASS; BASE 0/7, HEAD 7/7 in both registered and plain modes; zero skips; functional failures named below | `base_red.tap`, `head_tests.tap`, `head_plain.tap` |
| A3 | PASS; every module's calls/tris equal BASE; all other modules byte-identical; THPT sorted triangles identical | `lm_{base,head}.json`, `lmhash_{base,head}.json`, `a3_comparison.json` |
| A4 | FAIL / incomplete; flag-OFF pairs and lmproc-off detailed below | `off/`, `a4_comparison.json`, `on/lmproc_off.json` |
| A5 | FAIL / incomplete; one scene cloth per frame, phase height, phones, far/back and actual cache hit | `on/`, `a5_summary.json`, `visual_review.json` |
| A6 | PASS with documented BASE/env exclusions; selected-only regression, never full suite | `regression_comparison.json`, `selector_comparison.json`, `test_exits.json`, `claude_checks.json` |
| A7 | scope PASS; four files within WRITE_SET, six changed thptnq lines; kit/flag helper unchanged; runtime Provides match, report GO Provide remains unsatisfied by the required NO-GO | `a7_scope.json`, `thptnq.diff` |

Feature bytes were complete before T+60: production files at 17:53:03 UTC, final test at 18:21:41 UTC; stop 18:44:53 UTC. `feature_freeze.json` records exact hashes; unchanged=true. Latest required GPU evidence timestamp: 2026-11-13T19:51:30.440Z; A4/A5 deadline 19:54:53 UTC. No push, deploy, release, restart, download or installation was performed. No child agents were used.

## Failing first, geometry and cost

The first test statement self-loads `../net/register.mjs`, followed only by dynamic imports. Each NQFLAGFIX test has timeout 60000 ms and restores replaced globals in finally. The child landmark census uses makeCtx/build under HP_TIER 1 and 3, with the same preload.

BASE first failures: `NQFLAGFIX cloth not at flat tail` (both tiers) and `NQFLAGFIX drawRange never changes` (fake scene/lifecycle). These are assertion failures, with no syntax error, timeout or skip. HEAD verifies every ceremony phase, exact finite/Infinity restoration, hidden ancestors, far 30-second release/rebuild, late publication, detached replacement, BASE-shaped and invalid tails, no scene, unchanged arrays/material/visibility, scan throttle and cost.

K=24 triangles: 4 red cloth triangles and 20 yellow star triangles, directly after all 12 neutral pole triangles. No other cloth triangle occurs elsewhere in the module. T1=8950/9000 triangles and 6/6 calls; T3=15583/25000 and 6/6 calls. THPT sorted-triangle hashes match BASE: T1 `05066746267ff7b686aaf8499437a72e417a8dcba0b5f26be1001fe46b0a4ca6`; T3 `492ea74631522db2ea16e640d6a97587d6c5427e22bccc2a829d8ad85daf57f2`.

10,000 resolved updates: registered median 0.000131041 ms/update; plain median 0.000153542 ms/update, below 0.02 ms. Unresolved scan count=20 over 10,000 ms, satisfying one per 500 ms. T1 flat index count 4494→draw count 4422; T3 8526→8454. Only the cloth's 72 indices are excluded.

## GPU lease limits

The matrix used an initial attempt plus two retries per blocked boot, separated by at least 60 seconds. Its final recovery attempted retry #3 once. T3 flowers exhausted that final allowed attempt at 19:40:14 UTC without opening Chromium. The 430×932 flag capture exhausted its final retry at 19:43:14, and T1 HEAD OFF at 19:46:15, also before Chromium opened. These required captures remain unverified, so the final outcome is NO-GO for gpu lease regardless of the passing Node and captured-scene evidence. Remaining supplemental captures and diagnostics use one lease attempt per boot to respect the evidence deadline. New A4/A5 boots are refused when fewer than 200 seconds remain before 19:54:53 UTC; no fourth retry was issued for an exhausted boot.

| Final queue job | Exit | Evidence |
| --- | --- | --- |
| recover_on_t3_flowers | 1 | `recover_on_t3_flowers.log` |
| recover_on_phone_430x932_flag | 1 | `recover_on_phone_430x932_flag.log` |
| recover_off_head_t1 | 1 | `recover_off_head_t1.log` |
| recover_off_head_t3 | 0 | `recover_off_head_t3.log` |
| recover_on_lmproc_off | 0 | `recover_on_lmproc_off.log` |
| cache_rerun | 0 | `cache_rerun.log` |
| t1_gather_pixel_rerun | 0 | `t1_gather_pixel_rerun.log` |
| phone_clean_gather | 0 | `phone_clean_gather.log` |
| phone_clean_flag | 0 | `phone_clean_flag.log` |
| claude_checks | 0 | `claude_checks.log` |
| native_origin_rerun | 0 | `native_origin_rerun.log` |

## A4 flag-OFF

| qaTier | Original drawRange | HEAD−BASE main calls | HEAD−BASE main triangles | SSIM | Result |
| --- | --- | --- | --- | --- | --- |
| T1 | not captured | not measured | not measured | not measured | FAIL / incomplete |
| T3 | 0 / Infinity, untouched | 0 | -218 | 0.994049 | FAIL / incomplete |

Completed shots: `E/off/base_t1.png`, `base_t3.png`, `head_t3.png`. There is no HEAD T1 PNG; `recover_off_head_t1.log` and `off/head_t1.failure.json` record its exhausted lease. The `lmproc=off&nq2011=1` boot is `E/on/lmproc_off.{json,png}`; the yard alone supplies one cloth. All final native feature boots have zero cloth warnings and zero console/page/HTTP errors when marked PASS. T1 HEAD OFF was not captured after its final permitted lease retry. T3 has unchanged calls/range and SSIM 0.994048933, but its rendered-triangle median differs by -218; no BASE rerun noise bound was obtained, so this count comparison remains unresolved. The retained BASE frames span 2,589,891–3,483,670 rendered triangles and HEAD 2,589,849–3,483,278; these spans are reported without claiming the required rerun bound passed.

## A5 phases, phones and height

Height below means the cloth bottom above ground. Gather is low at 1.2 m; flag rises from that height; speech, show, flowers and confetti are fully hoisted at 9.815 m. Hiding the baked top cloth leaves the yard flag at the phase's intended height. Speech/flowers use the documented gather-query replacement. tourQuery rejects uniform as a standalone phase, so the override's conditional uniform-phase boot is inapplicable.

| Capture stem under E/on | __hp.tier | Scene cloths | Bottom, m | Frames / bad frames | Result |
| --- | --- | --- | --- | --- | --- |
| t1_gather | 1 | 1 | 1.2 | 30 / 0 | PASS |
| t1_flag | 1 | 1 | 1.306252 | 30 / 0 | PASS |
| t1_show | 1 | 1 | 9.815 | 30 / 0 | PASS |
| t1_confetti | 1 | 1 | 9.815 | 30 / 0 | PASS |
| t1_speech | 1 | 1 | 9.815 | 30 / 0 | PASS |
| t1_flowers | 1 | 1 | 9.815 | 30 / 0 | PASS |
| t3_gather | 3 | 1 | 1.2 | 30 / 0 | PASS |
| t3_flag | 3 | 1 | 1.326174 | 30 / 0 | PASS |
| t3_show | 3 | 1 | 9.815 | 30 / 0 | PASS |
| t3_confetti | 3 | 1 | 9.815 | 30 / 0 | PASS |
| t3_speech | 3 | 1 | 9.815 | 30 / 0 | PASS |
| t3_flowers | — | — | not measured | 0 / — | FAIL / incomplete |
| t2_gather | 2 | 1 | 1.2 | 30 / 0 | PASS |
| t2_flag | 2 | 1 | 1.326605 | 30 / 0 | PASS |
| t3_gather-cache | 3 | 1 | 1.2 | 30 / 0 | PASS |
| lmproc_off | 3 | 1 | 1.2 | 30 / 0 | PASS |
| phone_390x844_gather | 1 | 1 | 1.2 | 30 / 0 | PASS |
| phone_390x844_flag | 1 | 1 | 1.30819 | 30 / 0 | PASS |
| phone_844x390_gather | 1 | 1 | 1.2 | 30 / 0 | PASS |
| phone_844x390_flag | 1 | 1 | 1.31038 | 30 / 0 | PASS |
| phone_430x932_gather | 1 | 1 | 1.2 | 30 / 0 | PASS |
| phone_430x932_flag | — | — | not measured | 0 / — | FAIL / incomplete |

Completed rows retain 30 consecutive rendered scene samples; pixel samples are retained where requested. Uncaptured rows are not counted as successful captures. Portrait mobile qaTier=1 taps `#rotateDismiss`. The completed landscape reruns dismissed the coaching hint through its existing close button, and visual review confirms the low/rising cloth is visible. Required representative frames: `E/on/t3_gather.png` (1280×720) and `E/on/phone_390x844_gather.png` (390×844). Completed stems have JSON and PNG partners; missing rows have only failure JSON/log evidence. Desktop contact sheet: `E/on/desktop-contact.png`.

Far teleport is 220 m: the landmark drawRange restores to 0/Infinity and the yard hides; on returning, the tail is hidden again and the yard is the sole cloth. See T1/T3 gather JSON far/back records. `t3_gather-cache.json` records the second boot's real IndexedDB packet cacheHit=true and one cloth. Because openGame creates a fresh browser context, the probe restores the first boot's exact saved IndexedDB packet into the second context before navigation; `landmark_cache.json` stores its geometry fixture. An initial cache seed-page favicon 404 was corrected in the evidence harness; the clean rerun completed at 19:50:32 UTC. The original record is retained in `harness/cache_before_favicon_fix.json`.

| NQ ON pair | BASE main calls | HEAD main calls | Delta |
| --- | --- | --- | --- |
| T1 gather | 279 | 279 | 0 |
| T1 flag | 287 | 287 | 0 |
| T3 gather | 288 | 288 | 0 |
| T3 flag | 306 | 306 | 0 |

### Pixel metric limitation

The required raw pole-column count includes the red campus roof about 10 m off-axis (BASE count=4). The stricter centroid ±0.6 m + area≥12 + aspect 1.1–1.9 + yellow-star filter was measured without relaxing it: it reports 0 on both BASE shots with two real flags and HEAD shots with one. Actual cloth centroids are about 0.75 m off the pole: e.g. BASE T1 gather offsets 24.10/24.17 px exceed its projected 0.6 m tolerance 19.28 px. This establishes a filter false negative on BASE; zero filtered components is not evidence of a missing rendered flag. Raw and filtered counts, full component criteria and 30-frame data remain in each JSON. The scene query and visual review establish the primary BASE 2→HEAD 1 assertion; the secondary pixel filter cannot independently validate that change at this fixed camera.

### Final native console residuals

No console residual remains in the completed final native records.



## A6 regressions and inherited failures

Named Node regression command:

`node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nq/*.test.mjs tests/a11_lm_budget.test.mjs tests/nx142_lm_budget.test.mjs tests/lm/*.test.mjs tests/schools/*.test.mjs`

BASE 716 tests: 712 pass, 4 fail, 0 skip. HEAD 723 tests: 719 pass, the same 4 fail, 0 skip. Inherited: M2L2 registry/inertness assertion; NQ13 offGraph's three pre-existing computed imports; SC07 and SC07R stale source hashes. No new regression failure. `check_i18n_js --ci` exits 0 on BASE and HEAD with byte-identical 9055 inherited findings. `ci_brand_grep` exits 0: zero hits, 77 allowed, zero stale. Details are in the paired TAP/logs.

Selector command (outer timeout 5400 seconds, including its Mac-wide slot wait):

`node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 959e8cdf10c2eae0463864b4574796e03b90f536 --run --no-cache`

Selection: full=false, 639/1722 files; one Darwin quarantine means 638 run files. The JSON selection used the uploaded MAC_ATTACH primer path, also with a 5400-second outer timeout. Global and uploaded primers have identical SHA-256 b9fed1a65c50e5a6fff4ecf3e69b463e480fcd3a65ba30a08b06e6f6220a28c2 (selector_tool_hashes.json). The original wrapper exited 124 at 90 minutes during its final server group. The final server child also stopped before its reporter completed; no aggregate pass count is claimed for that partial run. The first four groups completed 400 files and the server prefix completed 211 files. The unfinished server file and the following 26 files were passed to the same selector through `--files-from E/selector_server_remaining.txt` with another 5400-second timeout. Dependency expansion selected 78 files (77 after the Darwin quarantine), including all 27 required continuation files. The continuation completed; coverage is 638 unique originally selected files: 400 + 211 + 27, with dependent reruns recorded separately. See `selector_run_plan.json`, `selector_server_remaining.json`, `selection_continuation.json`, `selector_comparison.json` and `test_select_continuation.log`. The actual TEST_SELECT line below belongs only to that continuation:

`TEST_SELECT pass=843 fail=43 files=77 ms=1510418 skip=1`

The final JSON selection is identical to the initial selection (selection_final_comparison.json). The continuation skips one existing optional attached-inputs/recorded-CSV test because R0_OV is not set; the seven new tests have zero skips. No full suite was run. SELECTOR_FULL_SKIPPED is inapplicable (full=false). The Mac-wide slot wait was accepted, and existing selected browser tests ran headless. TEST_SELECT_DARWIN_SKIP: `tests/fix2fu_watchdog.test.mjs`, quarantined Linux /proc descendant fixture; base/env, Linux laptop CI reruns it.

The final failure comparison contains 85 unique inherited failed assertions and 2 recovered transient assertions; there are no unresolved titles in `selector_comparison.json`. Selector coverage complete=true. `selector_comparison.json` lists every file/title and paired BASE evidence. Inherited groups include old helper/source/buffer hashes, the same offGraph assertions and NX21 child proofs, Linux-only /proc/prctl supervisors, missing /opt/box owner fixtures, NX83 fixture supervision, existing build-plan refusals/text scan fixtures, server /work or /proc assumptions, and NX140’s `child-rss-ceiling` (isolated BASE and HEAD each 0/3 in the matching repeat). The gateway stress file is also compared with its isolated BASE/HEAD reruns. The native origin-dialog file passed 2/2 with zero skips in its isolated HEAD rerun; its initial selector failure was a GPU lease timeout, with rerun evidence recorded separately. Owned Linux-fixture descendants left by /proc cleanup were reaped only after PID ancestry, expected parent and allowed cwd verification; see `owned_fixture_cleanup.json` and `continuation_fixture_cleanup.json`. Two idle evidence waiters were also stopped only after verifying this session’s PID ancestry, allowed cwd and no children; see `owned_waiter_cleanup.json`. No foreign process was signalled.

### Existing selector browser errors (BASE/env)

These two existing tests explicitly configure a software renderer; their results are regression evidence only. Their own static fixture does not stage heavy assets. HEAD/BASE have the same missing URL paths and versions: T1 22 console errors each, T3 26 each; zero page errors and no non-404 HTTP failures. Every unique HEAD URL is listed below with the corresponding BASE origin. Full errors and BASE URLs are in `selector_browser_errors.json`, `selector_head_browser_t{1,3}.json` and `base_browser/world/T{1,3}/health.json`.

| Profile | HEAD URL | Root cause / BASE reproduction |
| --- | --- | --- |
| T1 | `http://127.0.0.1:54633/assets_lite/lechan.glb` | 404; same path and version on BASE origin `http://127.0.0.1:55594` |
| T1 | `http://127.0.0.1:54633/assets_lite/N1_Nam.glb` | 404; same path and version on BASE origin `http://127.0.0.1:55594` |
| T1 | `http://127.0.0.1:54633/assets_lite/horizon/land.png?v=0120be106238e95d8db230ce960061a1defa15ec` | 404; same path and version on BASE origin `http://127.0.0.1:55594` |
| T1 | `http://127.0.0.1:54633/assets_lite/npc4_P1_l0_f0.glb` | 404; same path and version on BASE origin `http://127.0.0.1:55594` |
| T1 | `http://127.0.0.1:54633/assets_lite/npc4_P2_l0_f0.glb` | 404; same path and version on BASE origin `http://127.0.0.1:55594` |
| T1 | `http://127.0.0.1:54633/assets/lechan.glb` | 404; same path and version on BASE origin `http://127.0.0.1:55594` |
| T1 | `http://127.0.0.1:54633/assets_lite/npc4_P2_l1_f0.glb` | 404; same path and version on BASE origin `http://127.0.0.1:55594` |
| T1 | `http://127.0.0.1:54633/assets_lite/audio/ambience/ambience-street.ogg?v=c6b2fab16e144d6d47e8a347e7cb1878009e20db5cdf8d166e566d443315a8e2` | 404; same path and version on BASE origin `http://127.0.0.1:55594` |
| T3 | `http://127.0.0.1:55197/assets/lechan.glb` | 404; same path and version on BASE origin `http://127.0.0.1:55976` |
| T3 | `http://127.0.0.1:55197/assets/n2s/N1_body_male.glb` | 404; same path and version on BASE origin `http://127.0.0.1:55976` |
| T3 | `http://127.0.0.1:55197/assets/N1_Nam.glb` | 404; same path and version on BASE origin `http://127.0.0.1:55976` |
| T3 | `http://127.0.0.1:55197/assets/horizon/land.png?v=0120be106238e95d8db230ce960061a1defa15ec` | 404; same path and version on BASE origin `http://127.0.0.1:55976` |
| T3 | `http://127.0.0.1:55197/assets_lite/npc4_P1_l0_f0.glb` | 404; same path and version on BASE origin `http://127.0.0.1:55976` |
| T3 | `http://127.0.0.1:55197/assets_lite/npc4_P2_l0_f0.glb` | 404; same path and version on BASE origin `http://127.0.0.1:55976` |
| T3 | `http://127.0.0.1:55197/assets_lite/npc4_P6_l1_f0.glb` | 404; same path and version on BASE origin `http://127.0.0.1:55976` |
| T3 | `http://127.0.0.1:55197/assets/audio/ambience/ambience-street.ogg?v=f78212f8559d9b55bfd0d82a58e35f64c10a12fdbe09a3b4992fe47186d208df` | 404; same path and version on BASE origin `http://127.0.0.1:55976` |

### CLAUDE.md checks

Diag and tour own their lease through openGame; waterbfs is run under the gpulock CLI. Each has an outer deadline and logs. Native diag/tour report tier/GPU in their logs; waterbfs is a Node terrain check. All 27 tour images were inspected through the three full-frame contact sheets and mapped in `E/tour/contact-map.json`; `E/tour/visual-review.json` records that review. Tour images and cleanup records are under `E/tour/`; water image is `E/water/water_debug.png`.

| Command | Exit | Evidence |
| --- | --- | --- |
| diag | 0 | `/Users/macstudio/hp-world-work/jobs-out/NQFLAGFIXRF/diag.log` |
| waterbfs | 0 | `/Users/macstudio/hp-world-work/jobs-out/NQFLAGFIXRF/waterbfs.log` |
| tour | 0 | `/Users/macstudio/hp-world-work/jobs-out/NQFLAGFIXRF/tour.log` |

## Scope and handoff

Changed files only: `js/lm/thptnq.js`, `js/nq/yard/props.js`, `tests/nq/nqflagfix.test.mjs`, `docs/NQFLAGFIX_REPORT.md`. thptnq diff is four additions/two removals, six changed lines, only builder-state save and pole-tail move. `kit.js` and the optional yard flag helper are unchanged. Registry, glue, interior, CSS, root flag modules and goldens are unchanged. Activities labels “Đời sống phố / Câu cá & diều / Bàn cờ”, chess Board host API v1 and the fishing/kite hold split remain untouched.

Golden scenes expected to change: `yard_*` and `uniform`; NQ14R owns re-recording them. No owner approval or merge is claimed. Incidental edits: none. Commits use an empty job-local hooks directory so shared hooks cannot launch commands beyond this job scope; prescribed checks were run explicitly. The detached E/base worktree is removed after its final baseline checks/captures; cleanup status is recorded in `base_cleanup.json`. `self_review.md` records the final TASK 1–4 and A0–A7 audit.

## KNOWLEDGE candidate

Raw red-blob counts in the pole column include the red campus roof. Use scene-query cloth counts or an axis-centred blob filter calibrated to cloth width and perspective. A strict ±0.6 m centroid band misses this 1.5 m-wide cloth because its centre is approximately 0.75 m from the pole. Check a filter against the known BASE scene count before treating it as an acceptance gate.

## NQFLAGFIX (2026-11-14)

A merged landmark can expose a verified cloth tail without spending a seventh draw call: move the unchanged pole/cloth run last, prove sorted triangles and all other modules unchanged, then alter only drawRange at runtime. Verify position, height and linear colour before trimming; preserve exact original ranges and restore whenever the replacement flag is not drawn through all ancestors. Failing-first tests and scene queries distinguish the defect from roof contamination in screenshots.

STATUS: NO-GO: gpu lease; A4 triangle comparison unresolved

## NQFLAGFIXRFFU — missing GPU evidence completed (2026-11-14, Asia/Ho_Chi_Minh)

NQFLAGFIXRFFU closes tasks 1–3. This addendum supersedes the historical NO-GO above. Dispatch BASE is `da86c11f80b61a6569cac6f65391c2abc62254f9`; the captured HEAD has identical runtime bytes. E is `/Users/macstudio/hp-world-work/jobs-out/NQFLAGFIXRFFU`. Only this report changes in the repository. No production or test gap was found requiring an edit to runtime or `tests/nq/nqflagfix.test.mjs`.

All acceptance captures use `openGame`'s own GPU lease, headless Chromium, ANGLE Metal Apple M5 Ultra, seed 20111, the original `tourQuery` and pole-facing `yardCamera`, fixed 08:00/clear weather, locally staged pinned assets, DPR 1 and ephemeral ports. Actual `__hp.tier` matches qaTier. Each capture waits ready plus two seconds and retains 30 consecutive main-scene render samples. Every acceptance capture has zero console/page errors, failed HTTP responses and server 404s. All leases succeeded on attempt 1 (zero lease retries; cap three attempts per boot); there is no outer gpulock. Captures and servers closed normally.

### Task 1 — A4 T1 flag-OFF

NQFLAGFIXRFFU T1 flag-OFF: PASS.

| qaTier / viewport | nq2011 | BASE / HEAD main calls (upper median) | BASE / HEAD rendered triangles (upper median) | Full-frame SSIM | drawRange throughout all 30 frames |
| --- | --- | --- | --- | --- | --- |
| 1 / 1280×720 | query key absent | 270 / 270 | 1,192,896 / 1,192,896 | 0.994792529849 ≥ 0.99 | start 0, count Infinity, untouched |

`E/off_final/base_t1.{json,png}` and `head_t1.{json,png}` contain the raw pair. There is no NQ yard flag; the landmark's 24 cloth triangles remain included. The screenshot comparison uses the complete original PNGs, without masking, crops or replacement pixels.

### Task 2 — A4 T3 rendered-triangle repeatability

NQFLAGFIXRFFU T3 triangle repeatability: PASS.

The metric is the upper median of the 30 consecutive rendered triangle samples, matching the original probe. BASE1 is the comparison reference. The empirical BASE rerun noise bound is `abs(median(BASE2) − median(BASE1))`; it is a two-run repeatability measurement, not a statistical confidence interval.

| T3 flag-OFF capture | Rendered triangle upper median | Main-call upper median | Frame triangle span |
| --- | --- | --- | --- |
| BASE1 | 2,589,520 | 266 | 2,587,671–3,480,080 |
| BASE2 | 2,587,841 | 266 | 2,587,837–3,480,246 |
| HEAD | 2,590,622 | 267 | 2,586,471–3,479,898 |

Measured noise bound = **1,679 triangles**. HEAD−BASE1 = **+1,102**, so `abs(1,102) ≤ 1,679`. The previously unresolved **−218** also satisfies `abs(−218) ≤ 1,679`. All three flag-OFF captures leave drawRange at 0/Infinity and include exactly 24 landmark cloth triangles; their landmark cloth contribution delta is zero. T3 full-frame BASE1/HEAD SSIM is 0.997574770810. The whole-scene call medians 266/266/267 are retained as diagnostics; this task's T3 gate is the specified rendered-triangle noise comparison. T1's required exact call equality is independently satisfied above.

Raw evidence: `E/off_final/base_t3_1.{json,png}`, `base_t3_2.{json,png}`, `head_t3.{json,png}`; computed values and artifact SHA-256s: `E/evidence_summary.json`. Source-manifest comparison is byte-identical and `runtimeChanged=[]`. Supplemental pre-fix source snapshots from historical `959e8cdf10c2eae0463864b4574796e03b90f536` are retained under `E/historical_final/`; acceptance and diff/selector targets use the pinned dispatch BASE above.

### Task 3 — A5 flowers and phone

NQFLAGFIXRFFU T3 flowers: PASS.

NQFLAGFIXRFFU 430x932 flag: PASS.

| Capture | Actual tier / PNG dimensions | Phase | Scene cloths / frames / bad frames | Cloth bottom above ground across 30 frames | Landmark index count → drawRange count |
| --- | --- | --- | --- | --- | --- |
| `on/t3_flowers` | 3 / 1280×720 | flowers | 1 / 30 / 0 | 9.815 m throughout, fully hoisted | 8,526 → 8,454 |
| `on/phone_430x932_flag` | 1 / 430×932 | flag | 1 / 30 / 0 | 1.311384771–1.328722458 m, rising | 4,494 → 4,422 |

Flowers uses the gather query with only `nq2011ceremony=gather` replaced by `nq2011ceremony=flowers`, retaining sync=0. The phone uses mobile/touch mode and the shipped `#rotateDismiss` control; its initial scene snapshot bottom is 1.310164313 m. Both scene wrappers show the yard flag and exclude the baked cloth on every sampled frame. The phone also retains 30 pixel/scene samples, all with one scene cloth. The expected phase heights remain gather=1.2 m, flag between 1.2 and 9.815 m, and speech/show/flowers/confetti=9.815 m.

Both raw JSON/PNG pairs are in `E/on/`. Visual inspection confirms one hoisted cloth in flowers, one low/rising cloth on the phone, and one original top cloth in final T1/T3 flag-OFF. The roof remains visible and is not counted as cloth. `E/visual_review.json` records that review.

### Validation, provenance and scope

NQFLAGFIXRFFU evidence manifest: PASS.

<!-- NQFLAGFIXRFFU evidence-summary sha256=5a0c15e52020457a28452748831227baf46c1fe06ec91f6c16a21b6cc7a65fc8 -->

The new Node-only `E/evidence_regression.test.mjs` reads this report, recomputes SSIM and the BASE median noise bound from raw captures, checks 30-frame scene counts/heights/ranges, verifies every artifact hash, and requires the completed evidence references. With `NQ_REPORT_FILE=E/base_report.md` (exact `git show` of the pinned dispatch report), it fails all five assertions for missing completion evidence, with no timeout or skip. This is a fails-on-base **report-evidence regression**: the runtime fix is already merged and its existing behavior tests are green on dispatch BASE. No unmerged runtime defect is claimed. HEAD passes 5/5 with zero failures/skips in both plain and preloaded Node modes; final-report results are in `E/evidence_head_plain.tap` and `E/evidence_head_registered.tap`.

The existing focused command `node --test --test-concurrency=1 tests/nq/nqflagfix.test.mjs tests/nq/nq11_yard.test.mjs` passes **27/27**, zero fail/skip, both plain and with `--import ./tests/net/register.mjs`; logs are `E/focused_plain.tap` and `E/focused_registered.tap`. The current yard file contains 20 tests, alongside seven NQFLAGFIX tests. No full suite is run.

Selector command (7,200-second outer timeout, including the permitted Mac-wide slot wait): `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base da86c11f80b61a6569cac6f65391c2abc62254f9 --run`.

Selection is full=false, 37/1,740 files, with 36 executed after the Darwin quarantine. Actual footer from `E/test_select.log`:

`TEST_SELECT pass=612 fail=4 files=36 ms=486907 skip=1`

All four failed assertions reproduce with identical assertion payloads on the clean pinned BASE checkout. The three affected files are:

| Existing selected file | Failed assertions | Paired BASE evidence / classification |
| --- | --- | --- |
| `tests/net/nx79_road_scope_lifetime.test.mjs` | 1 | `E/base_nx79.tap`; identical NX37 source-export proof title list; base/env |
| `tests/pages/build_pages.test.mjs` | 2 | `E/base_pages.tap`; same inherited source-text refusals and dry-run/stub login exit 1 vs expected 2; base/env |
| `tests/pages/rg4e_ui_text.test.mjs` | 1 | `E/base_pages.tap`; same stale expected residual for world_meshes; base/env |

`E/selector_comparison.json` records each title and the matching BASE/HEAD assertion-payload SHA-256; unresolved=0. The Pages login case uses the existing local stub and `--dry-run`. No account was accessed. The ordinary skip is the existing optional attached-input/CSV case (R0_OV not set). `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is the selector's unchanged macOS /proc quarantine, classified base/env and rerun by laptop CI on Linux. The selector waited 6 ms for its Mac-wide slot; nested selector slot-fixture messages are retained in its log. SELECTOR_FULL_SKIPPED is inapplicable (full=false). No full suite was run and no selected file was omitted beyond that recorded Darwin quarantine. New evidence tests have zero failures or skips.

The first probe preflight served Git snapshots through synchronous responses while HEAD used file streams. Final A4 uses one common file-stream response path and pre-materialized source snapshots for BASE and HEAD; `E/harness_correction.json` explains the correction. Preflight `E/off/` and `E/historical/` are diagnostic and excluded from the acceptance summary. The HEAD-only flowers/phone captures are unaffected. No image or production code was changed to obtain the final evidence.

Repository WRITE_SET used: `docs/NQFLAGFIX_REPORT.md` only. Incidental edits: none. No goldens, registry, kit, KNOWLEDGE, runtime, pins or dependencies changed. No push, deployment, release, restart, installation, network download or child agent was used. No manual process signals were issued. Report bytes are mirrored in `E/NQFLAGFIXRFFU_REPORT.md`; commit identity is recorded externally in `E/commits.json`.

### KNOWLEDGE candidate (report only)

Raw red-blob counts include the red campus roof. These captures report flowers raw/strict-filter blobs=3/0 and phone=4/0 while the scene contains exactly one cloth. Use scene queries and visual review as primary evidence; calibrate a pixel filter against a known scene count before treating it as a gate. The strict ±0.6 m centroid filter can miss a 1.5 m-wide cloth whose centre lies approximately 0.75 m from the pole. Do not edit `KNOWLEDGE.md` for this evidence-only follow-up.

STATUS: GO
