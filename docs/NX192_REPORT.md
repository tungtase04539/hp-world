# NX192F CI health budget

Dispatch source SHA and pinned comparison base: `edef038ef5d70b485db562d425739047c0da5714`. Branch: `mac/NX192F`. All evidence paths below are relative to `/Users/macstudio/hp-world-work/jobs-out/NX192F`.

F1 is fixed by readiness deadlines of 150,000 ms for T1 and 240,000 ms for T3. The frozen phase-to-number budget object keeps its existing shape; `healthPhaseDeadlineMs(phase, profile)` selects the profile allowance used by the actual wait, timing row and budget guard. T1 and T3 now run in separate world files, each retaining both real same-origin/context loads and identical original assertions. The worker file, pass predicates, CIFIX7 checks, viewport, flags, runtime and quality settings are unchanged.

F2 is fixed by restoring the complete pinned horizon input set from local Git objects. All twelve required health runs pass. The largest projected CI file time is 629.972 s, below 840 s. The prior incomplete-input 1.019 calibration is withdrawn.

## Deadline arithmetic

| File | Phase sum / test timeout ms | ENV test ms | Margin ms | File sum ms | Cap ms |
|---|---:|---:|---:|---:|---:|
| gfx_xb2c_health.test.mjs | 80000 | 5000 | 60000 | 145000 | 840000 |
| gfx_xb2c_health_world_t1.test.mjs | 565000 | 0 | 60000 | 625000 | 840000 |
| gfx_xb2c_health_world_t3.test.mjs | 745000 | 0 | 60000 | 805000 | 840000 |

The world sums include one failure diagnostic snapshot. Each counts launch/close once, goto/reload once, all eight snapshot phases twice, and profile_close once. Successful world rows sum to their test budget minus the reserved 10,000 ms diagnostic snapshot. The regression evaluates the actual declarations and independently enumerates these phase occurrences.

## Inputs and complete baseline

A0: `timeout 30 "$CHROME_PATH" --version` and `timeout 30 node -e 'import(process.env.PW_PATH).then(m=>console.log(!!m.chromium))'` both exit 0 (`environment.txt`). Version: 157.0.8103.51. No install, download, push or deployment was performed.

Asset pin: `0120be106238e95d8db230ce960061a1defa15ec`; audio pin: `c3e24bd19b5f79b30cd3c4ba2dbe13dafdd778ea`. `timeout 180 node /Users/macstudio/hp-world-work/jobs-out/NX192F/restore_inputs.mjs` restored and verified 2216 files / 218595061 bytes: 1,684 horizon files (including both classes.png files, land images, core and tiles), 436 audio files and 96 NPC model files. Each horizon/audio byte count and SHA-256 matches its manifest; every restored file matches its pinned Git blob. Missing required inputs: none (`input-manifest.json`, `restore_inputs.log`). Existing optional external-model handling and all HTTP/console predicates remain intact; every acceptance world run has zero unexpected HTTP errors. `timeout 180 node tools/check_assets.mjs` exits 0 (`check_assets.txt`).

The baseline tool was byte-identical to the pinned source before implementation (`base-proof.json`). Baselines below used the complete input cohort, passed every original assertion and completed both profiles. `final_gate.log` is not present in this worktree; the 1111 s CI datum is the supplied task calibration, not a newly read log measurement. No dependency marker was synthesized. The present CI source still sets FILE_TIMEOUT_S=900 at phaseD/noibo_ci.mjs:42.

| Baseline | Exit | File wall s | Evidence |
|---|---:|---:|---|
| normal worker | 0 | 4.648 | base_health.tap |
| normal combined world | 0 | 180.817 | base_world_normal.tap |
| throttled worker | 0 | 5.194 | base_worker_throttled.tap |
| throttled combined world | 0 | 185.436 | base_world_throttled.tap |

Each `*.run.json` records the exact command, exit, output directory and wall time; TAP retains subtest durations. A1 normal worker used `timeout 1500 node --test --test-concurrency=1 tests/gfx_xb2c_health.test.mjs`; the additional baseline world commands used a 1200 s cap. Throttling used `throttled-chrome.sh`, adding `--renderer-process-limit=1 --num-raster-threads=1` to the supplied executable, with the unchanged SwiftShader flag. No OS CPU quota was applied. All browser runs were serialized.

## Final health runs

Each command is `XB2CHF_HEALTH_OUT=$OUT/hN timeout 1200 node --test --test-concurrency=1 <file>`, with the same normal executable or throttled wrapper as the baseline. Every run exits 0, prints phase tables, has all phase rows OK, and stays within its own test budget. Every normal file finishes below 300 s.

| Run | Lane | Worker wall s | T1 world wall s | T3 world wall s | Result |
|---|---|---:|---:|---:|---|
| 1 | normal | 5.284 | 82.756 | 105.954 | PASS |
| 2 | normal | 5.277 | 82.746 | 106.910 | PASS |
| 3 | throttled | 4.762 | 86.668 | 108.093 | PASS |
| 4 | throttled | 5.283 | 83.163 | 107.180 | PASS |

Evidence: `final_health_N.tap`, `final_world_t1_N.tap`, `final_world_t3_N.tap`, their run JSON files, and `hN/health.json`, `hN/world/T1/health.json`, `hN/world/T3/health.json`. Full execution-order phase rows retain profile/load/deadline/ok.

## Base versus final phases

Phase values sum both loads for the named profile. Baseline launch/close were shared by T1/T3 and are shown in both tables for comparison; count them once when reconstructing the combined baseline file. Final launches/closes belong to separate files.

### T1 world phases (seconds)

| Phase | Base normal | Base throttled | Final normal 1 | Final normal 2 | Final throttled 3 | Final throttled 4 |
|---|---:|---:|---:|---:|---:|---:|
| launch | 0.196 | 0.651 | 0.187 | 0.196 | 0.200 | 0.207 |
| goto | 0.173 | 0.134 | 0.577 | 0.713 | 0.166 | 0.691 |
| renderer | 25.987 | 25.303 | 25.527 | 25.056 | 26.264 | 25.495 |
| kits_ready | 46.449 | 47.522 | 46.985 | 47.224 | 49.809 | 47.035 |
| start_click | 0.143 | 0.141 | 0.158 | 0.147 | 0.175 | 0.163 |
| title_hidden | 0.946 | 0.848 | 0.935 | 0.933 | 0.933 | 0.958 |
| teleport | 0.048 | 0.048 | 0.050 | 0.055 | 0.051 | 0.055 |
| lod0_cell | 2.335 | 2.484 | 2.348 | 2.392 | 2.441 | 2.456 |
| post_frames | 5.192 | 5.032 | 5.308 | 5.349 | 5.608 | 5.348 |
| snapshot | 0.017 | 0.084 | 0.016 | 0.017 | 0.016 | 0.090 |
| reload | 0.249 | 0.208 | 0.231 | 0.242 | 0.451 | 0.197 |
| profile_close | 0.013 | 0.013 | 0.014 | 0.017 | 0.019 | 0.014 |
| close | 0.237 | 0.207 | 0.152 | 0.142 | 0.234 | 0.160 |

### T3 world phases (seconds)

| Phase | Base normal | Base throttled | Final normal 1 | Final normal 2 | Final throttled 3 | Final throttled 4 |
|---|---:|---:|---:|---:|---:|---:|
| launch | 0.196 | 0.651 | 0.263 | 0.201 | 0.229 | 0.215 |
| goto | 0.212 | 0.211 | 0.695 | 0.648 | 0.770 | 0.719 |
| renderer | 24.768 | 24.755 | 26.699 | 26.806 | 27.562 | 27.248 |
| kits_ready | 60.834 | 64.705 | 63.515 | 65.314 | 65.297 | 65.455 |
| start_click | 0.014 | 0.018 | 0.155 | 0.154 | 0.167 | 0.158 |
| title_hidden | 0.959 | 0.942 | 1.057 | 0.975 | 0.955 | 0.947 |
| teleport | 0.075 | 0.087 | 0.091 | 0.085 | 0.091 | 0.083 |
| lod0_cell | 1.992 | 1.942 | 2.443 | 1.994 | 2.121 | 2.010 |
| post_frames | 9.307 | 9.415 | 10.148 | 9.809 | 9.888 | 9.410 |
| snapshot | 0.015 | 0.014 | 0.020 | 0.015 | 0.017 | 0.016 |
| reload | 0.374 | 0.350 | 0.339 | 0.381 | 0.381 | 0.369 |
| profile_close | 0.014 | 0.013 | 0.016 | 0.019 | 0.016 | 0.016 |
| close | 0.237 | 0.207 | 0.229 | 0.246 | 0.267 | 0.248 |

## Readiness headroom

| Run | Profile | Load | Throttled kits_ready s | Deadline s | Deadline / measured |
|---|---|---|---:|---:|---:|
| 3 | T1 | first | 24.593 | 150 | 6.10x |
| 3 | T1 | second | 25.216 | 150 | 5.95x |
| 4 | T1 | first | 23.534 | 150 | 6.37x |
| 4 | T1 | second | 23.502 | 150 | 6.38x |
| 3 | T3 | first | 33.299 | 240 | 7.21x |
| 3 | T3 | second | 31.998 | 240 | 7.50x |
| 4 | T3 | first | 32.560 | 240 | 7.37x |
| 4 | T3 | second | 32.895 | 240 | 7.30x |

Minimum measured headroom: 5.95x, above the preferred 3x.

## CI projection

The supplied 1111 s CI datum belongs to the original combined worker/world file. Its complete-input serialized Mac baseline is the sum of the current worker and combined-world files: 5.194 + 185.436 = 190.630 s. Calibration factor = 1111 / 190.630 = 5.828045. Each new file projection is its measured throttled wall time multiplied by this factor. The baseline passed fully; no timeout or incomplete boot inflated the denominator. Every projection also fits its own Node test budget.

| Run | File | Throttled wall s | Projected CI s | Node test budget s | CI cap s |
|---|---|---:|---:|---:|---:|
| 3 | h3/health.json | 4.762 | 27.751 | 80 | 840 |
| 3 | h3/world/T1/health.json | 86.668 | 505.107 | 565 | 840 |
| 3 | h3/world/T3/health.json | 108.093 | 629.972 | 745 | 840 |
| 4 | h4/health.json | 5.283 | 30.787 | 80 | 840 |
| 4 | h4/world/T1/health.json | 83.163 | 484.676 | 565 | 840 |
| 4 | h4/world/T3/health.json | 107.180 | 624.648 | 745 | 840 |

These are projections. The orchestrator must confirm them in the next real Linux CI run. Scope is CI health timing; no visual or hardware performance approval is claimed.

## Regression, ENV and negative control

`timeout 300 node --test tests/nx192_xb2c_budget.test.mjs` failed first on unchanged production: 6 pass / 3 fail, exit 1 (`base-red.tap`). This fix-round base already contains the original phase exports; the new failures specifically identify the missing per-profile helper and the old kits_ready:70000 behavior. The final regression also fails against the pinned base (`base-red-final.tap`); before the final 150/240 s update it fails on the previous 90/180 s limits (`headroom-red.tap`). After implementation the same command passes 9/9, exit 0 (`final.tap`). It covers frozen numeric exports/phase coverage, actual per-file sums, identical profile assertions, oversized literals, never-resolving waits, failed timing rows, profile-specific deadlines, budget exhaustion, title-frame controls and exact traversal ordering.

Missing Chromium/playwright still returns pass:false, an ENV-prefixed skip and profiles:[]; the existing tests explicitly call t.skip for unavailable browser environments. A0 and all real acceptance runs had an available environment. There is no new skip path.

Negative control: `XB2C_HEALTH_STALL_PHASE=post_frames XB2C_HEALTH_TEST_DEADLINE_MS=250 XB2CHF_HEALTH_OUT=$OUT/negative timeout 300 node --test --test-concurrency=1 tests/gfx_xb2c_health_world_t1.test.mjs`. Expected exit 1; error `Error: xb2c_phase_timeout:post_frames:250`. The failed row records 251.957 ms against a 250 ms deadline; the small overshoot is timer/protocol scheduling, with no additional wait allowance. The whole command ends in 48.027 s, including the prior world boot (`negative.tap`, `negative/world/T1/health.json`, `controls.json`). The page-side frame timer and host timer are both retained.

`timeout 180 node tools/qa/gfx/xb2chfu_health.mjs --out $OUT/cli` exits 0: exactly one stdout JSON line and one fixed-width stderr table (`cli.stdout.json`, `cli.stderr.txt`, `controls.json`).

## Selected tests

`timeout 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base edef038ef5d70b485db562d425739047c0da5714 --json --no-cache`: exit 0, selected 46/1417, full:false (`selector-plan.json`, `selector-plan.stderr`).

`timeout 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base edef038ef5d70b485db562d425739047c0da5714 --run --no-cache`: rc=1 (`selector-run.tap`). No full suite was run.

Literal result:

```text
TEST_SELECT pass=429 fail=19 files=46 ms=802292 skip=10
```

`tests/e10_hermetic_census.test.mjs`: **base/env**, identical failures on pinned base and current source; cause `tests/npc5/nk1b.test.mjs: host path`. Both exact-test commands exit 1. `timeout 180 node $OUT/base_e10.mjs` extracts every pinned tracked test .mjs into an indexed disposable fixture; E10 reads only this set, and the assertion payloads match exactly (`e10-base.tap`, `e10-current.tap`, `e10-base-manifest.json`). Classification evidence: `base-env.json`. These inherited failures are exempt under the Mac host rule.

`tests/nx86_mackit_negative_fixture.test.mjs`: **base/env**, identical failures on pinned base and current source; cause `AttributeError: dlsym(RTLD_DEFAULT, prctl): symbol not found`. Both exact-test commands exit 1. `timeout 780 node $OUT/base_linux_fixtures.mjs` runs only the two exact failing files, each bounded to 180 s, against current and pinned source/fixtures. The same 4 subtests fail on the missing Linux symbol in both versions (`linux-fixture-comparison.json`, `linux-fixture-base-manifest.json`, `nx86-{base,current}.tap`, `nx87-{base,current}.tap`). Classification evidence: `base-env.json`. These inherited failures are exempt under the Mac host rule.

`tests/nx87_overlap_fixture_contract.test.mjs`: **base/env**, identical failures on pinned base and current source; cause `AttributeError: dlsym(RTLD_DEFAULT, prctl): symbol not found`. Both exact-test commands exit 1. `timeout 780 node $OUT/base_linux_fixtures.mjs` runs only the two exact failing files, each bounded to 180 s, against current and pinned source/fixtures. The same 5 subtests fail on the missing Linux symbol in both versions (`linux-fixture-comparison.json`, `linux-fixture-base-manifest.json`, `nx86-{base,current}.tap`, `nx87-{base,current}.tap`). Classification evidence: `base-env.json`. These inherited failures are exempt under the Mac host rule.

`tests/v2/i1e_activation.test.mjs`: **base/env**, identical failures on pinned base and current source; cause `ENOENT: no such file or directory, scandir '/proc'`. Both exact-test commands exit 124. Exact comparison command in both worktrees: `timeout 60 node --test --test-concurrency=1 --test-reporter=tap --test-name-pattern='I1e smoke timeout' tests/v2/i1e_activation.test.mjs`. Exact failing named tests on the complete pinned-base worktree, with unchanged source and preinstalled dependencies. Evidence: `i1e-base.tap`, `i1e-current.tap`. Classification evidence: `base-env.json`. These inherited failures are exempt under the Mac host rule.

`tests/v2/nx07_migration_scope.test.mjs`: **base/env**, identical failures on pinned base and current source; cause `NX75 supervisor requires Linux with readable /proc, prctl(PR_SET_CHILD_SUBREAPER), and Python 3 (python3 on PATH); unsupported platform: darwin`. Both exact-test commands exit 1. Exact comparison command in both worktrees: `timeout 180 node --test --test-concurrency=1 --test-reporter=tap --test-name-pattern='target accepts current catch-up' tests/v2/nx07_migration_scope.test.mjs`. Exact failing named tests on the complete pinned-base worktree, with unchanged source and preinstalled dependencies. Evidence: `nx07-base.tap`, `nx07-current.tap`. Classification evidence: `base-env.json`. These inherited failures are exempt under the Mac host rule.

`tests/v2/nx75_migration_fixture_lifetime.test.mjs`: **base/env**, identical failures on pinned base and current source; cause `real migration 220 startup must be held; NX75 supervisor requires Linux with readable /proc and prctl; unsupported platform: darwin`. Both exact-test commands exit 1. Exact comparison command in both worktrees: `timeout 240 node --test --test-concurrency=1 --test-reporter=tap tests/v2/nx75_migration_fixture_lifetime.test.mjs`. Complete exact file on current and the pinned-base checkout; both have 2 passes and the same 4 failures. Evidence: `nx75-base.tap`, `nx75-current.tap`. Classification evidence: `base-env.json`. These inherited failures are exempt under the Mac host rule.

`tests/pages/build_pages.test.mjs`: **base/env**, identical failures on pinned base and current source; cause `Existing source-context/reference refusals in the pinned HEAD plan and its release-gate assertion`. Both exact-test commands exit 1. Exact comparison command in both worktrees: `timeout 360 node --test --test-concurrency=1 --test-reporter=tap --test-name-pattern='kế hoạch dựng từ HEAD|^deploy_pages:' tests/pages/build_pages.test.mjs`. Exact named tests on current and pinned base; both have 2 passes/2 failures, with byte-identical normalized error, code, expected and actual payloads. Evidence: `pages-base.tap`, `pages-current.tap`. Classification evidence: `base-env.json`. These inherited failures are exempt under the Mac host rule.

The inherited I1e /proc exception left its worker open after every assertion printed. Its current/base exact diagnostic commands both reached their 60 s cap with the same exception. The selector's owned I1e worker and descendants were then terminated; the failure remains in the real selector result, and subsequent selected files ran. PID/action evidence is in `selector-i1e-reap.json`; diagnostic child cleanup is in `diagnostic-process-cleanup.json`. No assertion or selected file was omitted, and no new skip was added.

Own/unclassified selected failures: 0. All new/changed tests pass.

## Provides, scope and final review

All four Provides regexes pass, with export/budget/timeout/browser behavior exercised by the regression, real health runs and stalled-phase control. healthEnvironment and KIT_RUNTIME contracts remain present. `timeout 60 node $OUT/verify.mjs` records `provides.json`, `preservation.json`, `scope.json`, `brands.json`, `source-hashes.json` and `git_diff_stat.txt`: retained worker file and original pass predicates/assertions, empty js/gfx diff, permitted WRITE_SET only and zero changed-file brand hits using scanBrandText/brandHits. `git diff --check` passes. Local input restoration changes only ignored pinned binaries; they are excluded from the commit.

`self_review.md` maps TASK/F1/F2/A0-A6 to commands, exits and evidence. Required implementation and acceptance evidence are complete; the inherited environment failures and real-CI confirmation are stated explicitly.

## NX192 (2026-11-12)

Keep phase budget values numeric and resolve profile-specific readiness through one helper shared by the actual waits and budget declarations. Split profile files before increasing deadlines, count both loads plus diagnostic teardown, and preserve all predicates. Restore the entire hash-checked pinned horizon cohort before calibration: classes, land, core and tiles can be requested at different boot stages. Use only a complete passing baseline as the projection denominator, report each throttled readiness margin, and retain an intentional stalled-phase failure.

STATUS: GO
