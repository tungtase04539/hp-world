# NX137 — 30/60/120 fps and battery frame pacing

NYDd adds an import-safe analyzer and a bounded native Mac capture CLI. The analyzer controls pass. Hardware acceptance is incomplete because the connected display is asleep. An initial asset ancestry blocker cleared during validation; the final preflight verifies the permitted local ref. No NX137 browser, static server, asset export, GPU child lease, frame trace, or load measurement was started. The native runner GPU preflight is separate and does not certify display pacing.

Dispatch game source: `ad37da55eb9216e1214e1d3bed643e2f106bee81`; branch: `mac/NYDd`. All 25 distinct supplied source hashes match both dispatch and checkout. Attachment checksum: `c37667f6add4943f6d57fec76ffdffd6abc6a3ed90d31afc3081fb16b545e6ac`; extracted input hashes: 7/7 match. Evidence is external at `/Users/macstudio/hp-world-work/jobs-out/NYDd/evidence/`.

The exact write scope is three new files: `tools/qa/mac/frame_pacing.mjs`, `tests/qa/nx137_pacing.test.mjs`, and this report. Runtime, owner policy, assets, generated sources, other tools/tests, and KNOWLEDGE remain unchanged. Lessons are recorded here as required by the job scope. No push, deployment, release, installation, or network download was performed.

`analyzePacing({intervalsMs, requestedFps, effectiveCap, battery, scaleSamples})` is pure and is used by the CLI. It rejects 40/45 fps at a 60 cap, invalid/empty/nonpositive traces, unsupported settings/cap pairs, cap changes without a fresh preceding or same-time settings event, and T2M demotion before ten continuous seconds over budget at floor with known `cpuBound:false`. A future, consumed, or stale settings event cannot excuse a cap change. Unknown CPU state and sample gaps over 1.5 seconds break continuity proof. T1/T3 governor demotion remains N/A by owner policy.

The engineering cadence tolerance is mean frame rate within 5% of the effective cap, p50 within 10% of the target interval plus 0.25 ms, and p95 at most 1.25 target intervals plus 0.5 ms. These are QA discrimination thresholds, not an owner budget. Histograms use 0.5 ms bins with `[lo, hi)` bounds and a separate `>=100 ms` overflow bin; no valid stall is discarded. Results state count, valid count, summed interval duration, observed fps, p50/p95, min/max, reasons, and state violations. The CLI separately requires 30 seconds warm-up and a complete 120 second measure window with at least 119 seconds of interval coverage.

The runner uses one headed Metal Chromium lifetime for the display probe and ten deterministic cases. It applies settings through `saveGraphicsSettings` and observes `hp-graphics-change`, performs actual appearance/Start, waits for hidden title, frame-hook game context and enabled-v2 readiness, and verifies actual tier/profile/GPU. It reuses `resolveRoute()` C1–C7 walk cameras and the existing stats object, with `stats.start({cap:()=>__hp.gfx.pipeline.describe().frameCap})`. Hook timestamps use `performance.now()` after the product limiter; independent foreground rAF, stats counters, settings events, and per-second pipeline/dynres/governor state remain separate evidence. No clamped game dt or polling is used as frame timing.

Cases use viewport 1280×720, DPR 1, seed `0x4e583137`, fresh storage, and equal `120000/7` ms route dwells, retaining fixed 10:00/clear weather. Configuration IDs resolve settings, viewport/DPR, flags, seed, storage, weather and route. Requested fps, effective policy cap and measured display limit have distinct fields. On a verified active 60 Hz display, requested-120 rows retain `display120:UNMEASURED_HARDWARE`; a 120 cadence verdict remains null. A requested120/effective60 T1 row can only assert 60 cadence. This host did not qualify for that exception.

Sibling GPU leases are observed read-only at each sample. The inherited own slot is excluded; readable live owners are contention and missing/unreadable/changed owner state is unknown. Unknown never becomes idle. Waits and observed contended intervals share a 15 minute bound. Contended attempts are retained; each accepted case requires an uncontended run. No sibling lease is modified or other job stopped.

A second sequential headed launch implements the load experiment with `--disable-blink-features=AutomationControlled`, actual Start, `navigator.webdriver===false`, and no quality pin or aq/dynres query. It records a baseline, enlarges the native window through CDP for a planned 45 seconds, uses an independent 50 second restoration watchdog, restores in `finally`, and fails if restoration exceeds 60 seconds or remains unverified. T1/T3 demotion is N/A; a completed run with no scale movement is NOT_EXERCISED, neither PASS nor FAIL. The public dynres CPU field is a cumulative counter, so current CPU-bound boolean is recorded as null with its reason rather than fabricated. Load policy analysis uses its actual frame trace.

Pinned assets must be local and ancestors of an existing permitted assets-storage ref before any browser launch. The cache exporter streams only assets/ and assets_lite/ into a unique sibling temporary directory, serializes publication per SHA, writes a matching `.complete` marker and atomically renames after success. The one loopback static server uses worktree files first, cache fallback only for those two directories, containment checks, explicit MIME, no compression, no-store headers, and an authoritative timestamp/path/status access log. This path was not exercised because the ancestry gate failed.

| Acceptance | Result | Evidence / limitation |
| --- | --- | --- |
| A1: additive base-red → green controls | PASS | Attached regression and owned suite both fail on base because the new module is absent. Final attached regression: 3/3; final owned suite: 27 pass, 0 fail, 0 skip/TODO. |
| A2: ten uncontended measured cases and display proof | FAIL / UNMEASURED | `capture/asset-preflight.json`, `capture/system-profiler.json`, `capture/display-preflight.json`, `capture/summary.json`; 0/10 measured, no headed foreground rAF. |
| A3: separate webdriver:false load, resize/restoration, state samples | FAIL / UNMEASURED | 0/2 load runs. No scale exercise or native resize/restoration claim; T1/T3 demotion is N/A by policy. |

The pinned asset commit `0120be106238e95d8db230ce960061a1defa15ec` exists locally. In the initial capture preflight both permitted refs exited 128 (`capture-initial/`). In the final preflight at 2026-11-11T11:03:43.967Z, `refs/heads/assets-storage` resolves to that pin and `git merge-base --is-ancestor` exits 0; the origin ref is still absent. No ref creation, fetch, or substitution command was issued by this implementation. The actual `system_profiler SPDisplaysDataType -json` command exits 0 within the 60 second deadline. Its diagnostic hardware labels identify Apple M5 Ultra and LS27D300G, with online=yes, asleep=yes and a reported mode of 1920×1080 @100 Hz. That descriptor is not an active refresh measurement; display cadence and 120 Hz remain unmeasured.

| Profile | Saved fps | Battery | Expected policy cap | Capture |
| --- | --- | --- | --- | --- |
| T1 | auto | false | 60 | UNMEASURED |
| T1 | 30 | false | 30 | UNMEASURED |
| T1 | 60 | false | 60 | UNMEASURED |
| T1 | 120 | false | 60 | UNMEASURED; display120:UNMEASURED_HARDWARE |
| T1 | 60 | true | 30 | UNMEASURED |
| T3 | auto | false | 60 | UNMEASURED |
| T3 | 30 | false | 30 | UNMEASURED |
| T3 | 60 | false | 60 | UNMEASURED |
| T3 | 120 | false | 120 | UNMEASURED; display120:UNMEASURED_HARDWARE |
| T3 | 60 | true | 30 | UNMEASURED |

Commands ran from the worktree root. `IN=/Users/macstudio/hp-world-work/jobs-out/NYDd/NYDd-in`, `OUT=/Users/macstudio/hp-world-work/jobs-out/NYDd`, and `BASE_SHA=ad37da55eb9216e1214e1d3bed643e2f106bee81` below. All long commands use the portable attached timeout wrapper.

| Command | Exit | Evidence |
| --- | --- | --- |
| `node "$IN/timeout.mjs" 60 node --test "$IN/regression.test.mjs"` on untouched dispatch | 1, expected additive failure | `base-red.log` |
| `node "$IN/timeout.mjs" 60 node --test tests/qa/nx137_pacing.test.mjs` with only the new test on dispatch | 1, expected missing implementation | `new-suite-base-red.log`, `new-suite-base-state.json` |
| `node "$IN/timeout.mjs" 60 node --check tools/qa/mac/frame_pacing.mjs` | 0 | syntax check before capture |
| `node "$IN/timeout.mjs" 60 node --test tests/qa/nx137_pacing.test.mjs` | 0; 27/27 | `owned-tests-final.log` |
| `node "$IN/timeout.mjs" 5400 node tools/qa/mac/frame_pacing.mjs --out "$OUT/evidence/capture"` | 1; required early NO-GO | `capture-command.log`, `capture/summary.json` |
| `node "$IN/timeout.mjs" 120 node "$IN/test_select.mjs" --base "$BASE_SHA" --json` | 0; full=false, 36/1314 | `test-select-preview.json` |
| `node "$IN/timeout.mjs" 1800 node "$IN/test_select.mjs" --base "$BASE_SHA" --run --test-timeout 120000` | 1; existing failures retained | `test-select-run.log` |
| `node "$IN/timeout.mjs" 120 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base "$BASE_SHA" --json` | 0; full=false, 36/1314 | `host-test-select-preview.json` |
| `node "$IN/timeout.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base "$BASE_SHA" --run --test-timeout 120000` | 1; same failures | `host-test-select-run.log` |
| `node "$IN/timeout.mjs" 60 node --test "$IN/regression.test.mjs"` after implementation | 0; 3/3 | `attached-regression-green.log` |
| `node "$IN/timeout.mjs" 650 node "$OUT/evidence/run_base_repro.mjs"` | 1; expected reproduction of all 15 failures | `base-repro-commands.json`, `base-repro.log` |
| `node "$IN/timeout.mjs" 120 node "$IN/audit.mjs" "$BASE_SHA" "$OUT/evidence/self-audit.json"` | 0 | 19/19 contracts; three allowed files; zero changed-file brand hits |

Both previews have full=false before their run. No full suite was run. Test scratch stayed under OUT; NODE_OPTIONS was preserved. The host primer selector and attached selector have the same SHA-256 `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`.

Attached selector, exit 1:

```text
TEST_SELECT pass=373 fail=15 files=36 ms=777590 skip=10
```

Host primer selector on the final implementation, exit 1:

```text
TEST_SELECT pass=373 fail=15 files=36 ms=686807 skip=10
```

All 15 failed assertions were reproduced in this same worktree with HEAD exactly at dispatch and porcelain status empty. Only the three owned additions were temporarily preserved outside the checkout and removed; no runtime source or existing test was edited. The owned regression was also run with only its test restored, proving additive base failure. The candidate was restored byte-for-byte and its 27 tests passed again. State, argv, exits, content hashes and diagnostics are in `pristine-base-state.json`, `candidate-restore-manifest.json`, `candidate-restored.json`, `base-repro-commands.json`, and `base-failure-comparison.json`. Comparison confirms 15/15 identical assertion diagnostics; only reporter durations, stack frames and unique owned deployment-fixture directory suffixes are excluded. Both selector runs also match each other. Raw logs remain authoritative.

| Existing failed file | Failures | Classification / same base diagnostic |
| --- | --- | --- |
| `tests/e10_hermetic_census.test.mjs` | 1 | base/inherited: the unchanged nk1b host-path census entry is ungated |
| `tests/pages/build_pages.test.mjs` | 2 | base/inherited: existing release-plan refusals and the same stubbed dry-run assertion |
| `tests/nx87_overlap_fixture_contract.test.mjs` | 5 | base/env: Linux prctl is unavailable on this Mac |
| `tests/v2/i1e_activation.test.mjs` | 1 | base/env: unchanged cleanup helper reads Linux /proc |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | base/env: supervisor explicitly requires Linux |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | base/env: Linux supervisor/startup controls cannot run on darwin |

The twelve base/env failures are environment-only; they are not NYDd defects or a reason for this NO-GO. The three other inherited failures also match base and remain recorded as failures. The laptop CI re-runs on Linux after merge. No existing test, release guard, scanner, source pin, or assertion was relaxed. Pages validation used its committed stub; no deployment occurred.

The unchanged I1e /proc helper left its own Node fixture tree alive after the failing assertion. For each candidate/base run, an external evidence helper verified the unique job-owned child.pid argument, exact worker module and cwd, parent chain and process start identity, then stopped only that tree after at least 120 seconds. The assertion remained failed. `reap-attached-selector.json`, `reap-host-selector-final.json`, and `reap-base-repro-final.json` each record two owned signals and zero remaining processes. No foreign process or lease was modified.

Final acceptance review is `self_review.md`. `self-audit.json` checks all 17 REQUIRES and two Provides, exact allowlist, unchanged scanBrandText, and git diff --stat. Diagnostic hardware labels were reviewed as evidence, not product content. Evidence is bounded below 400 files / 512 MiB. No NX137 browser/server/observer/lease remained to close because preflight refused both capture attempts.

Open work: provide an active task-supported display, then run the existing bounded capture command while retaining both gates. A 120 Hz capture remains open. Browser-only code paths, real pacing, contention clearance, Start/v2 readiness, adaptation, and resize/restoration are unverified. No runtime defect was observed, so no owner defect or phone/GPU performance claim is invented.

STATUS: NO-GO: no active display; A2/A3 hardware evidence incomplete.
