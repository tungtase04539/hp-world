# CENTRALSTRIPF function review

Pinned base: `f6e1f446f64fc6706b24cb35e2c10411e7ec06ce`. Branch: `mac/CENTRALSTRIPF`. Implementation commit: `88f4a8d99b6a126b9d91b1163e381d02952b3ad2`; fresh evidence/mobile-capture commit: `22540da3f`; self-contained regression-input correction: `4d2315125`; additional exact-budget guard: `6a12ac01d`; exact registry-source oracles: `0a2ba6bde`; registered fuel-content path: `bb9920aa8`; its integration guard: `a8f7cb4aa`; final ground receipts: `34f017165`. Evidence directory (E): `/Users/macstudio/hp-world-work/jobs-out/CENTRALSTRIPF`. Review date: 2026-11-15, Asia/Ho_Chi_Minh.

The strict-label world-build failure, square-ground source provenance, NHAKEN2 whole-world pin and budget deviation are fixed. Native worker/cache construction succeeds. The delivery remains **NO-GO for photo acceptance**: all eleven views have at least one score below 4, four views lack four reliable shared calibration ties, and eight visible N155 flags are not proved. Passing functional tests does not satisfy those visual gates.

## Integration and scope

The required first `git merge --no-ff fix/CENTRALSTRIP` returned “Already up to date”. That local ref lacked `js/lm/centralstrip.js`; it pointed at the earlier NHAKEN2 history. The completed CENTRALSTRIP source was available locally on `mac/CENTRALSTRIP`, tip `e00661725`. It was merged without network access in `4126bbd29`, then the requested fixes were applied. All comparisons and base runs use the pinned SHA above, never the local `noibo` ref. `preconditions.json` verifies all three file-content preconditions on the merged-before-fix commit.

Runtime changes stay in the preceding CENTRALSTRIP files plus the explicitly authorised label table and registry cap line. `source-audit.json` proves that inverting the scoped CENTRALSTRIP edits reconstructs the exact pinned-base `world.js`. Eighteen protected source/data files are byte-identical to base; the nineteenth, `js/lm/registry.js`, differs only by the authorised total caps. Shared `kit.js`, `trees.js`, NHAKEN2 geometry/material/floor, landmark anchors, road/signals, V2/transit, foot surfaces and opera banners remain protected. No deployment, push, release, install, external network fetch, credential access, sudo or child agent was used. Owned local evidence servers used ephemeral ports and were closed by their launchers.

## Functional fixes

1. `landmark_labels.json:46` registers the approved generic `fuel` pair, `XĂNG DẦU` / `PETROL AND DIESEL`. The existing kit still uses `contentTable`, `contentText` and `drawUiText`, and still throws `landmark_text_unknown` for an unknown raw string. All `signMaterial` / `k.sign` calls in the five named modules were searched; the sole affected raw argument was the central-strip fuel sign. The final sign now passes `contentText(contentTable(...), 'fuel', 'vi')` directly to the unchanged kit. This also fixes the new NX131 source-inventory finding without adding baseline debt or changing its scanner. Other custom title painters in those files were inspected and not bypassed or replaced.
2. The NHAKEN2 integration oracle now checks structure: legacy pavilion block/collider absent; exactly one procedural landmark hook with the required world, terrain and collision dependencies; the `LM.nhaken` garden exclusion with no replacement disc; and exactly one central-strip hook. Existing anchor, target, registration, collider, traversal and worker checks remain. An independent later `world.js` edit passes; eight lost-contract mutations fail. No replacement whole-file SHA pin was added.
3. **Authorised one-time budget increase: T1 130000 → 142000 and T3 300000 → 340000, exactly; never beyond.** Registry, A11, NX142, LTSTADa, the new regression and `tools/lm_check.mjs` pin these values. Two exact registry-source oracles also carry the approved new hash; a byte comparison proves the caps are the sole source difference. NHAKEN2's registry byte check permits only this cap-line difference; its other protections remain.
4. The lowest Quán Hoa flower shelf centres were raised from .32 m to .38 m. Their old .345 m tops were being sampled as paving by C1; the corrected shelves remain flowers and do not change triangle or call counts.

### Fresh square-ground evidence

`tests/fixtures/opsq/centralstripf_t1.json` and `centralstripf_t3.json` are fresh native captures from runtime commit `bb9920aa8`, captured at 2026-11-14T21:22:23–21:22:41Z, after the final registered-content correction. The earlier 19:39–19:40Z receipts are preserved in E under `before-ui-fuel-registration`. Both carry the actual composite source hash `4de6c0cde60c710e50d38559d483ac79d9a4eb3a6eb1fb2ce7741042c796f03b` for `world.js`, `foot_surface.js` and `quanhoa.js`, plus individual source hashes. Historical `base_t3`, `after_t1` and `after_t3` receipts are unchanged and still checked against their historical hash.

Each tier has 32,661 samples, no missing scanned ground producers, one two-group plaza paving mesh, and final **C1–C8 counts all zero**. The unchanged original checker reports seven C3 boundary samples and 639 C5 identity changes. The scoped wrapper records, rather than conceals, why these are authorised:

- 634 C5 samples are same-height original sidewalk/roadnet → central-strip checker replacements inside the actual strip plan.
- Five C5 samples are the removed old Quán Hoa low goods/rack surfaces, with exact old producer/material/heights and the unchanged 2.065 m inset floor inside the Quán Hoa polygon, as required by K4.
- Seven C3 samples lie exactly on shared cut edges. Actual captured original/replacement triangles must contain the sample, have the matching material/producer/height, and have zero overlapping area. A real overlapping triangle, missing seam proof, wrong producer/material or changed height still fails.

`tools/qa/opsq_ground_check.mjs` is unchanged. All existing C1–C8 synthetic negative controls and the CIFIX76 provenance/damage controls remain. Evidence: `opsq-T{1,3}.json`, matching `.check.json`, `ui-fuel-native-opsq.log`, `opsq-ui-fuel-final.log` (27/27 pass). `ui-fuel-ground-receipt-comparison.json` confirms that the final composite hash is unchanged, every recorded source file matches, and the grid/states/hits/seam proof are unchanged from the preceding capture.

## Geometry and budgets

The original K1–K9 checks remain: deliberate broad exact crowns; .45 m checker pitch and clear approaches; four five-globe posts/four tall lamps; five open flower-only kiosks; sixteen-bay two-storey exhibition row and ten static star flags; one 12×25 m fuel canopy with twelve supports/pumps and clear driveways; approved opera facade/portrait; clipped circular hedge; and passive shelter OFF once / ON deferred to V2 at the original transit pose. These checks pass at T0–T3. They do not prove photographic visibility.

| Checker | Base total | Final total | Final cap | Result |
|---|---:|---:|---:|---|
| T0 | — | 128246 | 142000 | PASS |
| T1 | 129978 | 128246 | 142000 | PASS |
| T2 | — | 281410 | 340000 | PASS |
| T3 | 298513 | 295037 | 340000 | PASS |

The base comparison uses the current checker with the authorised caps. All per-landmark geometry/call, normal/finite-buffer and collision checks pass. The new environment remains 1826 triangles / two calls at T1 and 3106 / two at T3. HVT is separate: 58326 triangles / five calls. NX142 retains the school flame ledger and complete opt-in matrix checks.

Native settled final inventory minus base is +2528 triangles / +2 calls at T1 and +1998 / +2 at T3 in the final captured view. These are current LOD-instance inventories, not an unculled whole-world census or proof of missing-asset completion. `native-base.json` / `native-visual.json` contain the exact camera, GPU, texture and scene receipts. Protected outside-tree, traffic and NHAKEN2 palm comparisons pass in the integration tests. `final-source-receipts.json` confirms every visual/worker/mobile source hash and both ground-receipt source sets still match the final runtime, and verifies the mobile PNG/crop dimensions after the final registered-content correction and later guard/evidence-only commits. Fresh visual, worker, mobile and ground runs are recorded in `ui-fuel-native-*.log`; all owned servers are stopped.

## Art and photo gates

Only the eleven named MAC_ATTACH owner photographs were used. All photographs, thumbnails, comparison sheets and rendered PNGs stay in E; no owner image is committed. The supplied README identifies N003 as original and the other selected references as AI-cleaned.

Before the art edits, `calibrate.mjs` fitted manually identified photo/world features and froze `cameras-frozen-640.json`. Seven views have four numerical ties within 5% of the diagonal; the maxima are N014 2.11%, N018 .62%, N020 .63%, N155 3.60%, N157 2.28%, N003 .29% and N011 1.36%. Numerical fit alone does not certify correct correspondences or visibility. An initial N155 fit inside a building was rejected and retained under `preedit-attempt1`; N155/N020 eyes were then locked to unobstructed positions. Native N014/N155 pre-art captures retain four projected ties. N024/N150/N160/N163 remain unqualified proposals because four reliable shared features were not established. N150 was moved onto the road, but its framing is still wrong.

Desktop raster resolution was subsequently enlarged, at the same aspect, from 640×480 to 1448×1086 (N003 1600×1200); eye/target/FOV/roll did not change and tie pixels scaled with resolution. The N014 mobile output uses the same frozen physical eye/target/FOV/roll in a separate portrait viewport and is excluded from the eleven photo scores. An intervening proposed head-on mobile pose framed foliage; that failed crop/measurement and its camera are preserved in `mobile-camera-attempt1`. Desktop physical photo poses did not change. All exact poses, source hashes and projected ties are recorded in the native manifests.

The fuel sign grew 1.5× on each axis, from 6×.5 m to 9×.75 m, with a 768×96 texture, white on dark navy. The soffit is white and lower supports brighter orange. The T1 mobile screenshot is **390×844 CSS, DPR3, 1170×2532 PNG**; the quality-tier renderer keeps its actual DPR1 cap. `mobile-T1-N014-sign-crop.png` preserves a 600×160 unscaled crop. Authored WCAG contrast is 11.23:1; three median 3×3 glyph-interior samples against nearby sign background measure 6.06:1. The readable crop and sampling method are in `mobile-sign-contrast.json`; antialiased boundaries are excluded, and this is not a photographic palette measurement.

Triển lãm cloth, stars and poles were enlarged 30%, retaining ten flags and the same triangle/call counts. The frozen N155 captures still do not establish eight individually visible flags. An additional offline diagnostic projects the actual flag triangles into the captured PNGs and tests red-dominant pixels inside them: only five of ten meet its ≥6-pixel / ≥20%-area visibility threshold at each tier (`flag-visibility-T{1,3}.json`). This agrees with the human failure; it is not a certified object-ID/first-hit mask. Existing exact-tree calls already use `full:1`; the plant API exposes no per-tree card-overlap, alpha-softness or underside-colour option. Shared `trees.js` was not edited. The requested softer crown treatment therefore remains an API limit. No optional stake change was made.

Human comparison scores below are layout / scale / colour / silhouette, each 0–5, after inspecting all eleven photo|base|final sheets. The final UiText correction preserves the sign text/material and all geometry; all eleven sheets were regenerated from fresh renders, with N014/N155 inspected again. The same visual acceptance failures remain. Both tiers have the listed final scores. Scores are estimates, not IoU or palette measurements.

| View | Base T1/T3 | Final T1 | Final T3 | Main remaining gap |
|---|---|---|---|---|
| N014 | 2/2/2/2 | 3/3/3/3 | 3/3/3/3 | Canopy/apron proportions and surrounding crowns |
| N018 | 1/1/2/2 | 1/1/3/2 | 1/1/3/2 | Missing side frontage and incorrect overall scale |
| N020 | 3/2/3/3 | 3/2/3/3 | 3/2/3/3 | Opera scale/framing; no required +2 gain |
| N024 | 1/2/2/1 | 1/2/2/1 | 1/2/2/1 | Unqualified corner, kerb, signals and tree framing |
| N150 | 1/2/2/1 | 1/2/2/1 | 1/2/2/1 | Unqualified junction direction and crowns |
| N155 | 2/2/2/2 | 2/2/2/2 | 2/2/2/2 | Lawn instead of paved forecourt; flags obscured |
| N157 | 2/2/2/2 | 2/2/3/3 | 2/2/3/3 | Roof scale, flower density and crown framing |
| N160 | 2/2/2/2 | 2/2/2/2 | 2/2/2/2 | Unqualified boulevard/tree-line framing |
| N163 | 1/2/2/1 | 1/2/2/1 | 1/2/2/1 | Unqualified plaza, kerb, lamp and crown framing |
| N003 | 2/3/3/3 | 2/3/3/3 | 2/3/3/3 | Paths, lawn, palms and background buildings |
| N011 | 2/3/2/2 | 2/3/2/2 | 2/3/2/2 | Hedge/path/palm density and flower bed |

Every view fails the ≥4-per-criterion rule. `photo-review.json` records each reason. Four-tie calibration for all views, silhouette IoU≥.70, photo ratios ±10%, three first-hit palette patches per material with the required ΔE threshold, and complete inscription/visibility proof are not certified. No feature was hidden to raise a score. Missing inherited assets also prevent complete statue/figure proof. These are the reasons for NO-GO; Mac test-slot waiting and wall-clock timing are not reasons.

## Native worker/cache and diagnostics

All native captures use the existing GPU lease, headless Chromium and ANGLE Metal on Apple M5 Ultra. No SwiftShader/D3D11 performance claim is made. Full-world base and final runs settle with `complete=true`, `pending=0`, `fallback=false`, cache errors zero, kit queue zero, no landmark fades and no context loss. No `landmark_text_unknown` or other page exception occurs. The previous blob fallback is no longer reproduced on the pinned merged source; worker infrastructure was not changed.

| Tier / visit | Cache hits / misses / errors | Fallback | Sum recorded install ms |
|---|---|---|---:|
| T1 miss | 0 / 8 / 0 | false | 77.0 |
| T1 repeat | 4 / 0 / 0 | false | 5.0 |
| T3 miss | 0 / 8 / 0 | false | 140.0 |
| T3 repeat | 4 / 0 / 0 | false | 7.8 |

All four repeated landmark records have `cacheHit=true`; bitmap fallback counts are zero. Timings are reported only and are non-blocking. Worker timing fields retained inside cached records describe their original build, not new worker execution on the repeat visit. Evidence: `native-worker.json`, `worker-summary.json`, `ui-fuel-native-worker.log`; earlier timing samples are preserved under `before-ui-fuel-registration`.

`tools/diag.mjs` ran through the lease on base and final: both exit 1 for seven resource-404 console errors, with traffic invariant counters all zero. The missing assets occur on both trees, including Le Chan/N1/NPC/horizon resources; native manifests enumerate paths. These diagnostic failures are **base/env**, not a standalone NO-GO reason. `tools/waterbfs.mjs` exits 0 and reaches all five named destinations. Logs: `diag-{base,final}.log`, `diag.json`, `waterbfs.log`.

## Regression evidence

The new `tests/centralstripf_regression.test.mjs` self-loads the register as its first statement and imports repository modules dynamically. It covers the bilingual registration with strict rejection retained, exact frozen caps, structural guard mutation controls, actual seam-overlap/repaint/height controls and actual petrol construction at T0–T3. It fails against the pinned base and merged-before-fix source for feature assertions, then passes on final. The exact final regression file fails against base in seven of eight cases (the current-ground negative-control case passes), without setup errors. The original geometry/integration tests also fail against the pinned base and pass on final.

| Gate | Result | Evidence in E |
|---|---|---|
| A1 original geometry/integration vs pinned base | 6 parent cases fail, exit 1 | `A1-base.log` |
| Final new regression file vs base / initial regression vs pre-fix merge | Red, exit 1 | `regression-final-file-base.log`, `regression-merged-red.log` |
| Original A1 + new regression, final UiText path, plain | 14/14 pass | `A1-ui-fuel-plain.log` |
| Same final files with register preload | 14/14 pass | `A1-ui-fuel-preload.log` |
| NX131 source-inventory suite, plain and preload | 13/13 pass each; no new findings/debt | `i18n-corrected-{plain,preload}.log`, `i18n-inventory-corrected.json` |
| Updated direct-sink source mutation | Expected refusal, 1/1 fails | `ui-fuel-source-mutation.log` |
| Additional LTSTADa cap guard + new regression, plain and preload | 20/20 pass in each mode | `stadium-budget-final-{plain,preload}.log` |
| M2L5 exact registry source oracle, plain and preload | 6/6 pass in each mode | `m2l5-final-{plain,preload}.log` |
| New regression + OPSQ + CIFIX76, final refreshed fixtures | 27/27 pass | `opsq-ui-fuel-final.log` |
| A1 release / A10 / A11 / NX142 / NHAKEN2 / OPSQ / traffic | 113 pass, one inherited A10 failure | `required-node-final.log` |
| REL2 / RG2 / RGCLEAN3a final | 52/52 pass | `required-pages-final.log` |
| lm_check T0–T3 / source audit / waterbfs | PASS | `lm-*.json`, `source-audit.json`, `waterbfs.log` |

The sole required-Node failure is A10's unchanged spire/roseWindow vertex hash on arm64. It fails identically on the pinned base (same actual hashes `94c858a3…` and `a1934bed…`, same expected hashes `8b10990f…` and `c07c84c7…`). No assertion was repinned. `base-required-failures.log` records the base run; base OPSQ passes 13/13. This is **base/env** and not a standalone NO-GO reason.

### Selector

The installed selector preview against the pinned base returns FULL because the added OPSQ capture is reached by 63 tests, above its helper threshold of 40. The task explicitly forbids the full suite. Per the binding SELECTOR FULL exception, the unchanged installed selector exports were used to select for each changed file and union the named regressions. Dependency/mode/stem rules, serial groups, Darwin quarantine, fixed-port exclusion and the Mac test-slot lease are retained. No full suite was launched. The default `--base … --run` CLI was not launched into its prohibited FULL decision; this is recorded as an invocation deviation, not presented as a completed default CLI run.

```text
TEST_SELECT_INFO base=f6e1f446f64fc6706b24cb35e2c10411e7ec06ce changed=37 selected=1821/1821 full="tests/fixtures/opsq/centralstripf_t1.json được 63 test dùng (> 40)" graph_ms=1754 parsed=5254 reparsed=5254
SELECTOR_FULL_SKIPPED tests/fixtures/opsq/centralstripf_t1.json được 63 test dùng (> 40); full suite forbidden by CENTRALSTRIPF
TEST_SELECT_PER_FILE base=f6e1f446f64fc6706b24cb35e2c10411e7ec06ce changed=37 selected=825/1821
```

The fallback runs with a 10800-second outer timeout and a 180000 ms default test timeout (existing explicit deadlines are retained); selector commands have at least 5400-second timeouts. `TEST_SELECT_WAIT_QUEUED` is a shared-host slot wait, never a failure. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is selector-declared base/env because its old `/proc` watchdog is unsafe on macOS; Linux CI reruns it. Existing selected browser-driven tests run headless as selected. The final diff contains 41 files including this report, three additional one-line budget/source-oracle corrections and the final registered fuel-content path/guard/receipt changes. `selector-final-commits-preview.log` retains the same FULL reason. `selector-final-per-file-manifest.json` and `selector-ui-fuel-manifest-comparison.json` prove the final 825-file union is identical to the executed original union; no additional selected file is omitted. `selector-final-preview.json`, `selector-per-file-manifest.json`, `select-per-file.mjs` and `test-select.log` preserve the exact decisions and execution.

Completed per-file selector result (runner reports `TEST_SELECT_EXIT=1`):

```text
TEST_SELECT pass=9110 fail=87 files=825 ms=6974547 skip=41
```

The run has 34 failed files. `selector-final-failure-review.json` lists every failed file and top-level case. The server group completed 2067 cases: 2057 pass, five fail, five skip. The review below separates corrected owned assertions, reproduced base/env failures and host transients; this result is not presented as a green suite.

The installed CLI also ran a bounded correction selection with a 5400-second timeout:

```sh
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base f6e1f446f64fc6706b24cb35e2c10411e7ec06ce --run --files tests/cifix73_hermetic_fixtures.test.mjs,tests/e10_hermetic_census.test.mjs,tests/centralstrip_integration.test.mjs,tests/pages/rgclean3a_slice.test.mjs,tests/pages/cifix76_rg4a_oracles.test.mjs --test-timeout 180000 --no-cache
```

`--files` overrides diff discovery: its real INFO is `base=files changed=5 selected=74/1821 full=no`, not a default full-diff run. After Darwin quarantine, the actual result is:

```text
TEST_SELECT pass=931 fail=64 files=73 ms=2258954 skip=18
```

`test-select-corrections.log` retains that execution. The broad run predates the final test-oracle and registered-content corrections. Focused plain/preload, label, source-inventory, ground and off-graph reruns validate the corrected assertions/runtime. The two intermediate `ui-fuel-final-*.log` runs correctly exposed the integration oracle still requiring a raw string (37 pass / 2 fail each); the corrected A1 runs above pass. All affected native sources were recaptured, rather than treating earlier source hashes as current.

### Selected failure review

These classifications cite pinned-base reruns and focused final retries. The selected suite is not all green.

| Failure family | Final/base review and evidence |
|---|---|
| A10 / WORLD1 exact vertex data | Same arm64 hashes on base and final: A10 spire/roseWindow as above; Chùa Dư Hàng `170ccab5…` actual versus `c9644952…` expected. **base/env**. `base-required-failures.log`, `base-selected-tertiary.log`. |
| E10, CIFIX73/CIFIX84, NX20/NX225 census | Final missing inputs are exactly `tests/gfx_gfx2fixa_draw.test.mjs: host path` and `tests/nqo/nqocq3_quality.test.mjs: pinned Git input`, also present on base. Owned integration/history-input findings were corrected. **base/env** for the remaining census. `fixture-contract-final.log`, `base-selected-{initial,secondary}.log`. |
| E3b keep census | Both lack `audit/herokit_keep_v1.json`; **base/env**. `base-selected-initial.log`. |
| XB5bSL dispatch tape | Same original exact dispatch-buffer oracle fails on base; **base/env**. `base-xb5bsl.log`. |
| Finite import / LTSTADaFU / G3a–G4e / I1c / I1e proof / NQ13 / NX21 | The approved cap hash is corrected. Final/base now expose the same two stale `idle_build.js` computed-import pins; focused four-suite totals both 12 pass / 4 fail. NX21 also has the same missing `tools/js/mapdata.js` export path on base. **base/env** for those remaining failures. `offgraph-proof.json`, `offgraph-{base,final}.log`, `base-selected-v2-fixtures.log`, `base-i1e-offgraph.log`, `base-nq13-offgraph.log`, `current-stadium-offgraph.log`. |
| NX86 supervisor | Same missing Linux `prctl` symbol on base; **base/env**. `base-selected-secondary.log`. |
| NX07 / NX75 lifecycle | The platform gates explicitly require Linux `/proc` and `prctl` on both trees. NX75 startup wait also fails on both. The selected NX07 negative run and the base rerun with the same preinstalled server dependencies both time out at the unchanged 115000 ms limit (`base-nx07-negative-equivalent-deps.log`). The earlier base attempt lacked that dependency link and is retained without being used as equivalent proof. `base-selected-tertiary.log`, `base-selected-v2-fixtures.log`. |
| NX20 G5b / NX08 | Same G5b floating-point differences of about 2e-16 on base; **base/env**. The NX08 timing case passes on base and a focused final retry, 2/2 including the NX87 cleanup case. `base-selected-secondary.log`, `current-fixture-timing-retry.log`. |
| NX87 mutation/cleanup timing | The correction run had supervisor/metadata/deadline failures; base also had `ps` sample timeouts. The later broad run passes the complete 32-mutation parent, missing-input parent and cleanup parent, and the focused final cleanup retry passes. These are retained as transient host-fixture failures, not called identical across every attempt. |
| GBRc injected CLI | Initial and direct final failure: `EADDRINUSE` on fixed port 18270. Base passes; later focused final retry passes. Shared-host port contention resolved on retry. `base-gbrc.log`, `base-gbrc-port.log`, `current-gbrc.log`, `current-gbrc-port-retry.log`. No port was freed or unowned process signalled. |
| Pages HEAD plan / OVERSIZE plan / stub dry run | Re-running the actual `planBuild` producer on both trees, including after the final UiText correction, yields the same ordered array of 37 source-text findings, with zero added/removed findings (`pages-plan-{base,ui-fuel}.json`, `pages-plan-ui-fuel-comparison.json`). No finding is in the five scoped landmark modules. Both focused `build_pages` tests and the OVERSIZE `glb_parts` test fail on base on the same findings (`base-pages-selected.log`, `base-pages-oversize.log`). The deploy-named test uses `stub_wrangler.mjs` and `--dry-run`, with no real account or release. **base/env**. |
| NX131 source inventory | Base passes; the broad run correctly finds the added raw fuel literal. Fixed by using the registered bilingual UiText in production, with no baseline update. Final complete suite 13/13 in plain and preload; current inventory 1034 files / 9049 findings, zero new findings or owner growth. `i18n-inventory-{base,final,corrected}.json`, `i18n-corrected-{plain,preload}.log`. |
| LTSTADa aggregate-cap oracle | The broad run encounters the old exact `{3:300000,1:130000}` guard after the mandated production cap increase. The minimal owner-authorised correction is listed below. Final stadium + new regression reruns pass 20/20 in both plain and preload. `stadium-budget-final-{plain,preload}.log`. |
| NX76 phone-fixture lifecycle | All eight cases fail before their bodies on the missing Linux owner script `/opt/box/game-shot.mjs`; the unmodified pinned-base suite reproduces the same eight startup errors. **base/env**. `base-nx76-lifecycle.log`. |
| Server I1a / I1e path fixtures | Durable I1a reopen fails on missing `/work/i1a-restart-…`; the I1e timeout test fails on missing `/proc/self/task/<own-pid>/children`. Focused base and final each reproduce exactly these two ENOENT failures before creating their fixture child. **base/env**. `base-server-path-fixtures.log`, `current-server-path-fixtures.log`. |
| Server NX140 sequence fuzz | The clean case fails `child-rss-ceiling` at `resource-baseline` on base and final; rejection-control `minimizedReplay.verified` is false on both. The throw control passes the first base group but fails at the identical verification assertion in a focused base run, matching final. Base group 1 pass / 2 fail; final group 0 pass / 3 fail; focused base throw 0 pass / 1 fail. **base/env**, with intermittency retained explicitly rather than claiming every attempt identical. No server file differs from base. `base-nx140-fuzz.log`, `current-nx140-fuzz.log`, `base-nx140-throw-focused.log`. |
| I1e detached-child fixture | The selected Linux `/proc` collector fails and leaves its two fixture processes holding the worker open. Both were SIGTERMed by exact PID only after recording live ancestry back to this session’s own launch shell, cwd inside this worktree and unchanged process identities; both are gone. The worker/service then exited naturally, with no worker signal needed. `owned-selector-process-inspection.json`, `owned-i1e-fixture-cleanup.json`, `owned-i1e-worker-cleanup.json`. The controlled unmodified base test also fails on the same `/proc` error before cleanup; its two descendants are then stopped with the same live ancestry/cwd verification and no children remain. **base/env**. `base-i1e-controlled.log`, `base-i1e-controlled.json`, `base_i1e_control.py`. |
| Streamed world cache T1 | Both candidate loads and cache assertions pass (second-load hits 9, errors/timeouts 0); the overall selected result fails on the inherited horizon-image 404. Two base attempts hit `kits_ready` 150000 ms first and contain the same horizon 404. The overall T1 failures are **not claimed identical**. `health-selected-T1.json`, `base-health-world.log`, `base-health-t1-retry.log`. |
| Streamed world cache T3 | Candidate and base both time out at first-load `post_frames` 15000 ms; the candidate failure snapshot also times out. This is reproduced timing, not a successful full cache gate. `health-selected-error.json`, `base-health-world.log`. Native task-specific worker/cache success is reported separately above. |


## Test oracles updated

Every changed existing test/helper is listed below. Decisions are the numbered CENTRALSTRIPF fixes supplied by the owner, plus the binding “TEST ORACLES OUTSIDE WRITE_SET” instruction. No test is deleted, unrelated feature assertion weakened, historical paint hash repinned, or shared source-text gate edited.

| File:line | Before → after | Cited decision |
|---|---|---|
| `tests/centralstrip_integration.test.mjs:80` | Old source assertion/mutation require a raw `signMaterial('XĂNG DẦU'...)` call → require the registered label table and `signMaterial(contentText(...,'fuel','vi')...)`; direct-drawing mutation still fails | Fix 1 plus binding UI TEXT rule: registered bilingual content must reach the kit |
| `tests/nhaken2_integration.test.mjs:30` | Exact reconstructed whole-file world SHA (`c74f32f4…` on the merged source) → structural absence/hook/anchor/collision assertions, accepting independent later world edits | Fix 3: replace full-file SHA with structural checks |
| `tests/nhaken2_integration.test.mjs:37` | Registry equality except new pavilion rows → same equality with only the total-cap declaration excluded; exact caps independently guarded | Fix 4: authorised cap change; all other registry bytes protected |
| `tests/a11_lm_budget.test.mjs:21` | Read registry caps without an exact value assertion → additionally pin `{3:340000,1:142000}` | Fix 4: A11 guard pins one increase |
| `tests/nx142_lm_budget.test.mjs:90` | Measured totals T3 298513 / T1 129978 → T3 295037 / T1 128246 | Inherited CENTRALSTRIP K4/K5/K8 geometry decision; existing flame, opt-in, per-module and cap assertions retained |
| `tests/nx142_lm_budget.test.mjs:92` | Caps `{3:300000,1:130000}` → `{3:340000,1:142000}` | Fix 4: NX142 exact cap guard |
| `tests/ltstada_stadium.test.mjs:181` | Aggregate caps `{3:300000,1:130000}` → `{3:340000,1:142000}`; stadium limits and registration unchanged | Fix 4 and binding oracle exception: exact additional guard exposed by selected regressions |
| `tools/qa/i1_offgraph.mjs:34` | Exact registry source oracle `d6a3ca0e…` → `474a419c…`; all expressions, targets, other pins and fail-closed logic unchanged | Fix 4 and binding oracle exception: approved cap declaration is the only changed registry byte span |
| `tests/lm/m2l5_ben_nghieng.test.mjs:14` | Same exact registry source hash updated; all module/flag/geometry assertions retained | Fix 4 and binding oracle exception: remove the old-cap source pin |
| `tests/opsq_square_ground.test.mjs:92` | Historical receipt hash incorrectly required to equal every later source edit → retain historical hash/checks and separately require fresh T1/T3 receipts to match the complete current composite hash and C1–C8 | Fix 2: fresh merged-source evidence, no repin concealing real overlap; CENTRALSTRIP K2/K4 replacement scope |
| `tests/pages/cifix76_rg4a_oracles.test.mjs:31` | Supply only three historical captures to the original OPSQ callback → also supply two fresh captures and the scoped checker; all provenance/damage negative controls retained | Fix 2 and binding oracle exception: execute the updated mandated callback |
| `tests/pages/rgclean3_shared.mjs:275` | Historical paint receipt enumerates every current table row → enumerate unchanged pinned-base label pairs for that historical receipt; new row tested separately | Fix 1: approve an additional label without rewriting RGCLEAN3a historical paint evidence |
| `tests/pages/rgclean3a_slice.test.mjs:126` | Dynamic current-table raw/UiText coverage → retain it and explicitly assert the new bilingual `fuel` pair | Fix 1: update label-pinning fixtures/tests |

The historical label pairs are committed directly in the shared fixture, with equality assertions for each original pair; no new Git read is needed to enumerate them. `tests/centralstrip_integration.test.mjs:2` declares its existing Git-baseline input through `env_gate` and requires its presence with an assertion, never a skip. A1 plain/preload passes again after this fixture-contract correction; `label-fixture-final.log` passes 18/18.

The two registry-source oracle rows replace exactly `d6a3ca0ea65dc56afd5d1ac64c2b4cc3fe0c4f6f4bea14d7a49ffb725f63c05c` with `474a419c31ca51dfb443a5e87471c81c761d04b249f464e7f2494b0716c1a2c8`. `source-audit.json` proves the approved cap line is the sole registry source difference.

`offgraph-proof.json` compares each tree with its own unchanged-or-one-pin-corrected guard: both now report exactly the same two stale idle-worker edges. The four related suites have identical final/base results, 12 pass / 4 fail (`offgraph-{base,final}.log`). No idle-worker pin was changed. The original wrong-API comparison is retained separately and is not used as proof.

The production `tools/lm_check.mjs:29` adds the corresponding exact-cap refusal; `js/lm/registry.js:76` is the sole cap declaration change. Fresh ground fixtures are new evidence, not relabelled historical fixtures.

## Incidental

No incidental census/count/snapshot edit outside the authorised scope was needed. Every extra cap/source assertion update is listed under Test oracles updated.

## Acceptance remaining

The eleven-photo ≥4 rule, reliable calibration for N024/N150/N160/N163, matching paved forecourt/frontage/path/crown layout, certified silhouette/ratio/palette masks and eight visible N155 flags remain unmet. The functional fixes and current evidence are committed for review; this report does not approve visual acceptance or deployment.

STATUS: NO-GO: eleven-view photo quality/calibration and N155 flag-visibility gates remain unmet
