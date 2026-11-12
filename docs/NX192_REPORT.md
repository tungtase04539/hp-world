# NX192 CI health budget

STATUS: NO-GO: health_validation

Source SHA: `28411bc9bc8d6b14d0f7099afba574d743a927f6`. Branch: `mac/NX192`. The saved base browser function is byte-identical to this SHA; only module import paths and the root URL were relocated for later controlled comparisons (`base-relocation.json`).

Each asynchronous phase now has a deadline, an ordered timing row and a run-budget check. `health.json` retains `phases` and `totalMs`; the CLI writes one fixed-width table to stderr and one JSON line to stdout. A page timer also bounds the six required post-stream renders. Both profiles, real reloads and all 18 original assertion lines remain intact.

Worker phases total 80,000 ms; its ENV test has a 5,000 ms limit. World phases total 780,000 ms, including one diagnostic snapshot allowance. The tests explicitly add a 60,000 ms file margin: worker file 145,000 ms and world file 840,000 ms. The world test is in its permitted separate file, with a 780,000 ms test timeout. The worker test timeout is 80,000 ms. The API default run budget is 840,000 ms.

## Inputs and baseline

A0 passed for the supplied executable (version 157.0.8103.51) and playwright-core (`environment.txt`). No dependencies were installed. All browser measurements use the unchanged SwiftShader flag and native clocks. The throttled executable wrapper adds `--renderer-process-limit=1 --num-raster-threads=1`; it applies no OS CPU quota. Browser commands ran sequentially.

The untouched checkout lacked external inputs. Its original normal run reached the 1,500 s cap; its first throttled world run lost the browser on T1 reload. The first updated attempts then exposed missing NPC, horizon and audio inputs. Every such failure is retained. No error predicate or skip rule was relaxed.

Validation exposed inputs in successive cohorts: four NPC model files, then eight files including land PNG/audio, then horizon classes PNGs, followed by the full pinned horizon subtree. All bytes came from the already-local asset commit `0120be106238e95d8db230ce960061a1defa15ec`; no downloads or runtime/asset edits were made. The latest manifest records 1690 files and 84771948 bytes, with source paths and SHA-256 hashes. The lite ambience hash matches its requested URL hash. Versioned manifests retain the earlier cohorts. The replay named base_complete_throttled used the eight-file cohort, which later proved incomplete. Four clean samples with one complete, matched input cohort were not established.

| Baseline command / cohort | Exit | File wall, s | Evidence |
|---|---:|---:|---|
| Original normal, before production edits | 124 | 1500.050 | `base_health.tap` |
| Original throttled world only | 1 | 135.750 | `base_throttled.tap` |
| Model-only normal replay | 1 | 1102.740 | `base_matched_normal.tap` |
| Model-only throttled replay | 1 | 1098.640 | `base_matched_throttled.tap` |
| Eight-file throttled replay | 1 | 1089.850 | `base_complete_throttled.tap` |

Completed baseline subtest times:

| Cohort | ENV, s | Worker/cache, s | World, s |
|---|---:|---:|---:|
| Original normal | 0.128 | 13.509 | pending |
| Model-only normal | 0.130 | 5.160 | 1097.147 |
| Model-only throttled | 0.132 | 5.288 | 1092.833 |
| Eight-file throttled | 0.130 | 5.309 | 1084.110 |

An unfinished baseline subtest is shown as pending rather than assigned an invented completion time. A native 900,000 ms renderer timeout on the old T3 reload is recorded in the model-only baselines.

## Final health measurements

| Run | Lane | Worker exit / wall s | World exit / wall s | World result |
|---|---|---:|---:|---|
| 1 | normal | 0 / 5.370 | 1 / 187.420 | FAIL or incomplete |
| 2 | normal | 0 / 5.310 | 1 / 185.760 | FAIL or incomplete |
| 3 | throttled | 0 / 4.820 | 1 / 188.580 | FAIL or incomplete |
| 4 | throttled | 0 / 4.870 | 1 / 186.280 | FAIL or incomplete |

Each run retains `hN/health.json`, `hN/world/health.json`, phase tables in its two test logs, and source hashes. A passing run requires both profiles and both loads, all phase rows OK, and total time within the test budget. Normal files must also finish below 300 s. Failed earlier attempts are under `attempt-models-only/` and `initial-unseeded/`.

| World phase | Deadline ms | Base throttled sum s | Final throttled 3 sum s | Final throttled 4 sum s |
|---|---:|---:|---:|---:|
| launch | 10000 | 0.214 | 0.257 | 0.239 |
| goto | 5000 | 0.499 | 0.557 | 1.074 |
| renderer | 60000 | 939.183 | 50.512 | 49.015 |
| kits_ready | 70000 | 94.364 | 110.337 | 109.131 |
| start_click | 5000 | 5.919 | 0.183 | 0.168 |
| title_hidden | 10000 | 16.840 | 1.962 | 1.906 |
| teleport | 5000 | 17.961 | 0.131 | 0.136 |
| lod0_cell | 5000 | 3.027 | 4.763 | 4.354 |
| post_frames | 15000 | 2.978 | 18.484 | 18.707 |
| snapshot | 10000 | 0.928 | 0.040 | 0.124 |
| reload | 5000 | 1.380 | 0.830 | 0.884 |
| profile_close | 5000 | pending | 0.043 | 0.032 |
| close | 10000 | 0.100 | 0.182 | 0.222 |

Sums include every recorded occurrence. The base can stop before the fourth load completes; its snapshot timings can include failure diagnostics. An absent phase is pending, not zero. The base renderer column folds in the original separate MSAA setup call. Full rows retain profile/load labels in the JSON and trace files.

## CI projection

The arithmetic below uses final throttled file wall time × (1111 s / the eight-file throttled base file wall time). Both final files originated in that combined base file. The supplied 1111 s datum is the contract calibration. These figures are diagnostic only: later input additions mean the required clean, matched cohort is incomplete, so the numbers cannot establish GO.

Calibration factor: 1.019.

| Run | Projected worker file s | Projected world file s | Limit s |
|---|---:|---:|---:|
| 3 | 4.914 | 192.240 | 840 |
| 4 | 4.965 | 189.895 | 840 |

## Regression, controls and selected tests

`timeout 300 node --test tests/nx192_xb2c_budget.test.mjs` failed on the unchanged tool with missing exports (`base-red.tap`, exit 1). The final version is also red against the saved base (`base-red-current.tap`). Its final production run passes 7/7 (`final.tap`, exit 0). It checks frozen exports/coverage, file sums, oversized literal waits, stalled stub waits with failed rows, budget exhaustion, native boot callbacks and exact traversal ordering.

World negative control: `XB2C_HEALTH_STALL_PHASE=post_frames XB2C_HEALTH_TEST_DEADLINE_MS=250 timeout 300 node --test --test-concurrency=1 tests/gfx_xb2c_health_world.test.mjs`. Evidence: `negative.tap` and `negative/world/health.json`.
Observed post_frames rows: `[{"profile": "T1", "load": "first", "phase": "post_frames", "ms": 251.40612500000134, "deadlineMs": 250, "ok": false}]`. Negative-control check: PASS.

Positive CLI stdout/stderr contract: PASS (`cli.stdout.json`, `cli.stderr.txt`).

`timeout 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 28411bc9bc8d6b14d0f7099afba574d743a927f6 --json --no-cache` selected 44/1416 files, `full:false` (`selector-plan.json`).

`timeout 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 28411bc9bc8d6b14d0f7099afba574d743a927f6 --run --no-cache` is retained in `selector-run.tap`. No full repository suite was run.

Literal selector result:

```text
No TEST_SELECT summary was produced.
```

## Preserved checks, scope and measurements

All four Provides regexes pass (`provides.json`). The frozen exports and actual timeout behavior are covered by the regression and negative control. `preservation.json` verifies all 18 original assertion lines, the worker protocol, both pass predicates, viewport, SwiftShader flag and an empty `js/gfx/**` diff. The real dependency marker was read from the named gate log and is retained in `contract-gate.json`; no marker was synthesized.

`git diff --stat 28411bc9bc8d6b14d0f7099afba574d743a927f6` is retained in `git_diff_stat.txt`. Only the five WRITE_SET files changed (`scope.json`). Changed-file scans use `scanBrandText` / `brandHits` from `tools/ci_brand_grep.mjs` (`brands.json`).

The traversal index returned the same candidate as the original calculation. On 43,919 production-coordinate records, its Node microbenchmark fell from 365.9 to 53.4 ms for T1 and 261.0 to 87.7 ms for T3 (`traversal-benchmark.json`). The unused world input payload cost 116–148 ms and 1,391,368 bytes to prepare (`input-benchmark.json`); world runs now avoid it. These microbenchmarks measure input work only.

The harness holds redundant title renders while keeping boot callbacks, native timers, workers and IDB active. It holds again after all six required real renders, which removes extra render work before capture/reload. The existing software MSAA substitution runs when the renderer is first exposed. Worker tests keep their shared context; world tests use a fresh context per profile and keep each real reload in that same context. Phase and file tables report the combined measured effect.

## Gaps and disposition

Raw-checkout missing-input failures and every failed timing attempt remain visible. Supplying pinned local bytes repairs the validation input set; it does not weaken an HTTP, console, worker, cache or GL check. CI input availability and actual Linux runtime remain the orchestrator’s next checks. Scope is CPU health and CI timing only; no visual or GPU performance approval is claimed.

Unresolved acceptance item: `health_validation`. Required incomplete or failed validation forbids GO.

## NX192 (2026-11-12)

Budget every possible wait, diagnostic snapshot and teardown before setting a test timeout. Hold only redundant game renders during boot so warm-up callbacks and native worker/IDB clocks keep progressing; retain all six post-stream renders. Establish the complete pinned input set before calibration: a land image can reveal later class-map and tile requests. Preserve every error predicate and keep failed or unmatched fixture cohorts separate from acceptance samples.

STATUS: NO-GO: health_validation
