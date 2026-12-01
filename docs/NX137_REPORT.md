# NX137 — NYDdcc: 100 Hz capture rerun

NYDdcc ran on branch `mac/NYDdcc` from pinned dispatch `5bbe28d58df57ed5bd19313ece77224f08767179`. The owner’s 12/11 00:05 amendment is applied: the active 100 Hz display is a valid lane, and requested 120 fps remains `display120:UNMEASURED_HARDWARE` with the 100 Hz limit. Display settings were left unchanged. This run is NO-GO because no uncontended GPU interval became available during the allowed 15-minute wait. It measured 0/10 game cases and 0/2 adaptive-load cases. This result makes no game cadence, adaptation, phone-performance or 120 Hz claim.

Evidence is under `/Users/macstudio/hp-world-work/jobs-out/NYDdcc/evidence`. Capture ran from 2026-11-11T17:09:20.615Z to 2026-11-11T17:24:32.156Z and exited 1. Its exact reason is `GPU contended: 15 minute total contention/unknown wait exhausted`. The wait recorded 899 read-only observations and 900002 ms including normal timer overhead (2 ms beyond the nominal boundary). Every observation was contended: `apple-gpu.lock` was busy (owner pid 9178; observed pids 9178, 9517, 9675), `apple-gpu.lock-2` was the excluded inherited own slot, and `apple-gpu.lock-3` was UNKNOWN because owner state was missing (`ENOENT`). Missing state was never treated as idle. No other job or lease was changed or stopped. Raw observations, including the required lease identifiers, remain in capture/contention-waits.jsonl and the probe evidence.

This is a report-only checkout change. The merged capture tool, its tests and all game inputs remain byte-identical to dispatch. The stale tool gate still rejects 100 Hz, so a job-local Node loading adapter implements only the owner amendment: admit an awake 100 Hz descriptor confirmed by complete foreground rAF, record nominal and measured display frequency separately, and withhold 120 cadence verdicts at that display limit. It does not edit the checkout, game, scheduler, collector, contention checks or analyzer thresholds. `amendment100.mjs`, its literal replacements, both source hashes and complete runtime source are retained in amendment-receipt.json/frame_pacing.amended.mjs. The original tool hash is `861e33e176ea67cae8d88355f0ce73a3c1247010ff9bbdaf0176e415728e7343`; the executed amended source hash is `bc40093c0200b5c6666fc7eb9061e1167f483c4d43c02836f8ed2f4d2db93759`. capture-source-check.json proves analyzePacing is byte-identical. The tool’s own toolSha256 field refers to the checked-in file; the receipt identifies the executed adapter version explicitly.

The adapter has a new pure regression: on the pristine pinned implementation it exits 1 (3 pass, 1 fail: valid 100 Hz is rejected); with the amendment it exits 0 (4/4). It also rejects asleep/offline/missing displays, incomplete/background probes, mismatched timing and the unrelated 90 Hz lane, preserves the 60 and >=119 Hz lanes, retains 40/45 rejection at effective 60, and keeps 100 fps from passing a 120 assertion. The attached regression already passes 3/3 on dispatch because NYDd/NYDdc implementation is merged; there is no fabricated missing-module failure. The unchanged owned analyzer suite passes 28/28. No active red defect test was introduced. These external controls and the adapter stay with evidence because this job requests a capture rerun.

The engineering checks are unchanged and are not an owner performance budget: mean fps within 5% of effective cap; p50 within 10% of target interval plus 0.25 ms; p95 at most 1.25 target intervals plus 0.5 ms. Histograms use 0.5 ms `[lo, hi)` bins with a >=100 ms overflow bin; results retain count, duration, p50/p95 and invalid-trace reasons. Empty/NaN traces fail. Stable 30/60/120, battery=30 and requested120/effective60 controls pass. Cap changes require fresh preceding/same-time settings events. T2M->T1 requires ten continuous seconds over budget at floor with known cpuBound=false and sample gaps at most 1.5 seconds. T1/T3 demotion is N/A by policy.

Both permitted local assets-storage refs resolve to `0120be106238e95d8db230ce960061a1defa15ec`, which is also dispatch ASSETS_SHA. Commit availability and ancestry pass; the existing full/lite cache with matching .complete is reused at `/Users/macstudio/hp-world-work/macq/asset-cache/0120be106238e95d8db230ce960061a1defa15ec`. No archive export, fetch, download, dependency installation or asset substitution was needed. The input tar SHA-256 is `c37667f6add4943f6d57fec76ffdffd6abc6a3ed90d31afc3081fb16b545e6ac`; all seven unpacked-file hashes match. Of 25 distinct attachment sources, the changed KNOWLEDGE.md, graphics_settings.js, gfx/index.js and Mac GPU adapter were re-read at dispatch. All 17 REQUIRES and both Provides pass (dispatch-audit.json).

The display probe ran inside `caffeinate -du --`, before any game measurement, with a 60-second system_profiler deadline. The active main display reports 1920x1080 @100 Hz; it is online with no asleep marker. The headed foreground rAF probe ran 10005.2 ms, with 1000 intervals spanning 9999.9 ms, mean 100.001 fps, p50=10.0 ms and p95=12.4 ms. Preflight completed in 10.682 seconds. This probe is contended display evidence, not an uncontended game pacing run. Chrome 157.0.8103.51 used gpuChromeArgs() / ANGLE Metal and the three launch.mjs anti-throttle flags; no frame-limit disabling, headless display claim or timer emulation was used. Native machine: arm64 macOS, Apple M5 Ultra. GPU hardware names in this report are diagnostic labels, not product content.

All ten rows remain visible below. Expected policy caps are not measured effective caps. Every row records the actual display limit separately. Actual __hp.tier, __hp.gpu, effective profile/scale/cap, configuration ID, game histogram, route coordinates/dwells and stats are null with reason "no game run: GPU contended"; no title/Start/game context was reached. The standalone display’s adapter label cannot supply those game fields. display-probe-config.json identifies the probe’s own viewport/DPR/flags/browser/machine configuration with game fields explicitly null and inapplicable; original probe bytes are unchanged.

| Planned profile | Requested fps | Battery | Expected policy cap | Measured effective cap | Display | 120 claim | Case result |
| --- | --- | --- | --- | --- | --- | --- | --- |
| T1 | auto | false | 60 | null: no game run | 100 Hz | N/A | UNMEASURED: GPU contended |
| T1 | 30 | false | 30 | null: no game run | 100 Hz | N/A | UNMEASURED: GPU contended |
| T1 | 60 | false | 60 | null: no game run | 100 Hz | N/A | UNMEASURED: GPU contended |
| T1 | 120 | false | 60 | null: no game run | 100 Hz | display120:UNMEASURED_HARDWARE | UNMEASURED: GPU contended |
| T1 | 60 | true | 30 | null: no game run | 100 Hz | N/A | UNMEASURED: GPU contended |
| T3 | auto | false | 60 | null: no game run | 100 Hz | N/A | UNMEASURED: GPU contended |
| T3 | 30 | false | 30 | null: no game run | 100 Hz | N/A | UNMEASURED: GPU contended |
| T3 | 60 | false | 60 | null: no game run | 100 Hz | N/A | UNMEASURED: GPU contended |
| T3 | 120 | false | 120 | null: no game run | 100 Hz | display120:UNMEASURED_HARDWARE | UNMEASURED: GPU contended |
| T3 | 60 | true | 30 | null: no game run | 100 Hz | N/A | UNMEASURED: GPU contended |

The unchanged capture plan calls for one headed Metal browser lifetime for the display probe and ten contexts, 30 seconds warm-up plus 120 seconds measurement each, fixed 1280x720/DPR1/seed0x4e583137/clear/frozen10:00, actual appearance/Start, frame-hook context and enabled-v2 readiness. It uses resolveRoute C1-C7 walk coordinates and 120000/7 ms dwells, performance.now in gamehooks.on('frame') after the limiter, existing stats with an explicit pipeline cap callback, independent foreground rAF and per-second describe/dynres/governor/lease samples. None of this game evidence was collected after the contention gate blocked the first case; there are no discarded game attempts.

The second sequential headed load browser was not launched. Both planned T1/T3 load rows are UNMEASURED: navigator.webdriver=false, actual Start, per-second load state, native CDP enlargement for <=60 seconds and restoration remain unproven in this rerun. Adaptation is UNMEASURED, not NOT_EXERCISED (no completed load exists); T1/T3 governor demotion remains policy-N/A. No demotion, cap change or runtime defect was fabricated. No game fix or owner-defect TODO was warranted by this display-only run.

Owned cleanup is verified in cleanup.json: one browser lifetime closed at 2026-11-11T17:24:32.155Z; zero remaining observed owned browser/capture processes, no owned child lease, no runtime profile directory, loopback server closed. access.jsonl is authoritative and empty: zero game requests and zero HTTP errors, which does not establish game error-free operation. The runner’s parent lease remains runner-owned. The complete shared asset cache is retained. Browser lifetime count is one because the first game case could not obtain an uncontended interval; no simultaneous or additional browser run was used.

| Acceptance | Verdict | Exact evidence |
| --- | --- | --- |
| A1: analyzer controls, import safety, new base-red regression | PASS | owned-tests.log (28/28), attached-regression-dispatch.log (3/3), amendment-base-red.log (exit 1, 3/1), amendment-green.log (4/4), capture-source-check.json |
| A2 display preflight under amended 100 Hz rule | PASS; 120 hardware open | capture/system-profiler-active.json, capture/foreground-raf-probe.json; 100 Hz admitted, display120:UNMEASURED_HARDWARE |
| A2 ten uncontended game cases and raw game metadata | FAIL / UNMEASURED | capture/summary.json and capture/contention-waits.jsonl; 0/10 after bounded contention wait |
| A3 sequential webdriver=false load, bounded resize/restoration, samples | FAIL / UNMEASURED | capture/summary.json; 0/2 load attempts; adaptation unmeasured; governor policy-N/A |

Commands ran from the worktree root. IN=`/Users/macstudio/hp-world-work/jobs-out/NYDdcc/NYDd-in`, OUT=`/Users/macstudio/hp-world-work/jobs-out/NYDdcc`, BASE_SHA=`5bbe28d58df57ed5bd19313ece77224f08767179`. All long commands use the attached timeout wrapper; tests use external OUT/tmp scratch. Capture preserves NODE_OPTIONS and the inherited GPU lease, sets BASE_SHA and HPW_JOB_TAG=NYDdcc, and appends only the external amendment adapter. It is wrapped with caffeinate -du -- (the tool also re-execs under its existing caffeinate guard). The bounded capture command is `node "$IN/timeout.mjs" 5400 node tools/qa/mac/frame_pacing.mjs --out "$OUT/evidence/capture"`.

| Command (all `node "$IN/timeout.mjs" <seconds>` wrapped) | Exit | Evidence |
| --- | --- | --- |
| 60 node --test "$IN/regression.test.mjs", unchanged dispatch | 0; 3/3 | attached-regression-dispatch.log |
| 60 node --test "$OUT/evidence/amendment100.test.mjs", unchanged dispatch | 1; 3 pass / 1 new failure | amendment-base-red.log; dispatch.json |
| 60 node --test tests/qa/nx137_pacing.test.mjs | 0; 28/28 | owned-tests.log |
| 60 node --import "$OUT/evidence/amendment100.mjs" --test "$OUT/evidence/amendment100.test.mjs" | 0; 4/4 | amendment-green.log |
| 60 node --check "$OUT/evidence/frame_pacing.amended.mjs" | 0 | dispatch-audit/syntax command receipt in self_review.md |
| 5400 node tools/qa/mac/frame_pacing.mjs --out "$OUT/evidence/capture" | 1; GPU contended | capture-command.log; capture.exit; capture/summary.json |
| 120 host primer selector --files docs/NX137_REPORT.md,docs/NYDdcc_REPORT.md --json | 0; full=false, 18/1387 | planned-selection.json |
| 1800 host primer selector --files docs/NX137_REPORT.md,docs/NYDdcc_REPORT.md --run --test-timeout 120000, pristine base | 1 | base-selected.log; base-selected-state.json |
| 120 attached selector --base "$BASE_SHA" --json | 0; full=false, 18/1387 | test-select-preview.json |
| 1800 attached selector --base "$BASE_SHA" --run --test-timeout 120000 | 1 | attached-selector.log |
| 120 host primer selector --base "$BASE_SHA" --json | 0; full=false, 18/1387 | host-test-select-preview.json |
| 1800 host primer selector --base "$BASE_SHA" --run --test-timeout 120000 | 1 | host-selector.log |
| 60 node --test "$IN/regression.test.mjs", final | 0; 3/3 | attached-regression-final.log |
| 120 node "$IN/audit.mjs" "$BASE_SHA" "$OUT/evidence/self-audit.json" | 1: only the explicitly added NYDdcc report path; all contracts pass | self-audit.json; amended-scope-audit.json |

Pristine base selection (exit 1):

```text
TEST_SELECT pass=256 fail=2 files=18 ms=322997 skip=1
```

Attached final selection (exit 1):

```text
TEST_SELECT pass=256 fail=2 files=18 ms=342841 skip=1
```

Mandatory host primer selection (exit 1):

```text
TEST_SELECT pass=256 fail=2 files=18 ms=354252 skip=1
```

Only the selected 18 files ran; no full suite ran. Attached and host selectors have identical SHA-256 `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`. The two existing failures have identical normalized diagnostics on pristine base, attached selection and host selection. The comparison retains assertion text, actual/expected values, error codes and source diagnostics; it removes only timing, stack frames and disposable fixture directory names. See base-failure-comparison.json. No new selected failure remains. The two failures in tests/pages/build_pages.test.mjs are base/inherited: the existing HEAD release-plan source/ref refusals and the stubbed deploy dry-run expected-exit assertion. No selected base/env Linux-only failure was observed; none is being silently waived. They are not the reason for this capture’s NO-GO. Laptop CI re-runs on Linux after merge.

The final changed-file scope is docs/NX137_REPORT.md plus the amendment’s explicitly requested docs/NYDdcc_REPORT.md. The attached original audit lists the latter as outside its older three-file JSON allowlist; amended-scope-audit.json applies the explicit NYDdcc report-path addition and checks that there is no other changed path. The unchanged scanBrandText scans both reports; any diagnostic-only findings are reviewed in self_review.md. No game/tool/test/KNOWLEDGE/package/asset/lock-policy source is committed. The tracked reports and OUT/NYDdcc_REPORT.md have identical contents and status lines. self_review.md records the final acceptance, contracts, scanner, scope/stat, evidence budget and cleanup checks.

Lessons retained here because KNOWLEDGE.md is read-only: an awake 100 Hz display is valid under this amendment and must not be relabelled 60 Hz; apply any stale harness gate transparently without changing game inputs. A foreground refresh probe does not replace ten uncontended game traces. Missing owner state remains unknown throughout the wait. No source-feature change, push, deployment, release, system-setting change or child agent was used.

STATUS: NO-GO: GPU contended; ten uncontended game cases and both adaptive-load runs remain unmeasured.

Earlier run: the NYDdc report (100 Hz stop, caffeinate/probe regression) is in git history of this file (`git log -- docs/NX137_REPORT.md`, commit before NYDdcc).
