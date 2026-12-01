# NX229 — Peak RSS runner and native test ranking

The standalone runner is complete. All 16 required files, all 17 extra files, and three additional runs of each core top-four file were measured serially. All 45 measurement reports have no tool error and `survivors: []`.

Pinned source/base SHA: `a807a291feef7ab7ad8fcaeb5617678f0f9531a1`; branch: `mac/NX229`. Initial HEAD matched that SHA before edits. Host: native `darwin/arm64`, 96 GiB RAM, Node `v24.22.2`. No attachments, installs or downloads were used.

Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NX229`. The final runner SHA-256 is `86f996fb65880acecb24ecb71b1f078b0eed536354a498bbe1c2caa26b083c5e`. The source prerequisites passed at admission; the dispatcher owns the NX167 log prerequisite. No `final_gate.log` exists in this checkout and no merge marker was created.

## Implementation

The command waits behind an IPC barrier until a baseline process sample has been taken, then replaces the launcher with the requested executable using `execve`. It runs from the caller’s working directory without a shell and owns a separate process group. Linux uses `/proc` start ticks and the actual page size; macOS uses one process census containing PID, PPID, PGID, RSS and `lstart`. Command lookup is limited to newly owned identities.

Ownership includes the root, its process group, and observed PPID descendants, including descendants that create another session. Normal exit, deadline, interrupts and errors run TERM, a two-second grace period, KILL for survivors, and identity-based verification. Zombies count as dead. An orphan reparented before its ancestry is sampled is outside the observable set; the fixtures deliberately keep ancestry observable.

Reports use `hp-test-rss/1`, retain the last 64 KiB of each output stream, redact host paths outside `command`, and rename the `.tmp` sibling atomically. The primary measure is `{source:"process-tree-sample",unit:"bytes",value:treePeakBytes}`. Optional time output records its explicit source/unit; cgroup v2 data describes the tool’s own shared cgroup without resetting it. Cgroup fields are null on this host. Windows returns 2 with `unsupported platform` before argument validation.

The pure `summarize(reports)` ranks by tree peak without modifying input. The summary CLI writes JSON containing the Markdown table and prints that table to stdout; it creates no additional sidecar itself.

```sh
node tools/qa/test_peak_rss.mjs --out "$OUT/example.json" --deadline-s 600 --interval-ms 50 --label example -- node command.mjs
node tools/qa/test_peak_rss.mjs --summarize "$OUT/rank" --out "$OUT/rank_summary.json"
```

## Regression and calibration

The regression and fixture were written before production. The unchanged-production run failed with `ERR_MODULE_NOT_FOUND` for `test_peak_rss.mjs`, not a timeout, skip or TODO. The final test bytes were also replayed with the new production module absent; see `base-red.final-tests.tap`.

Required regression command:
```sh
node --test --test-concurrency=1 --test-timeout=600000 tests/qa/nx229_peak_rss.test.mjs
```

| Run | Exit | Results | Wall s | Evidence |
| --- | ---: | --- | ---: | --- |
| Before implementation | 1 | Missing production module | 0.07 | `base-red.tap`, `base-red.json` |
| Final | 0 | 13 pass, 0 fail, 0 skip | 46.75 | `final.tap`, `final.json` |
| flake-1 | 0 | 13 pass, 0 fail, 0 skip | 47.23 | `flake-1.tap` |
| flake-2 | 0 | 13 pass, 0 fail, 0 skip | 45.99 | `flake-2.tap` |
| flake-3 | 0 | 13 pass, 0 fail, 0 skip | 44.08 | `flake-3.tap` |
| Four concurrent copies | 0 / 0 / 0 / 0 | 52 pass, 0 fail, 0 skip | 51.46 total | `concurrent.json`, `concurrent-{1..4}.tap` |
| Explicit TAP reporter | 0 | 13 pass, 0 fail, 0 skip | 45.72 | `final.explicit.tap` |

The final 300 MiB random grandchild test measured 397.03 MiB and asserted that the grandchild PID contributed most at the tree peak. The same process shape with 20 MiB measured 117.03 MiB, below 150 MiB. Every allocated byte is filled through 16 MiB random chunks and retained for 800 ms. Deadline, detached-session cleanup, normal cleanup, both interrupts, a live sampler error, bounded output, literal arguments, exit propagation, schema, summary ordering and the injected Windows guard all passed. The macOS-specific sampler-error injection does not add a `ps` dependency to the Linux suite; absent optional time binaries are tested as null sources.

Node 24 defaults to its text reporter here. The exact-command artifacts retain the requested `.tap` filenames; `final.explicit.tap` is protocol TAP.

A2 filled every byte of a 512 MiB buffer with random data and retained it for two seconds. Tree peak: **560.55 MiB**; time max RSS: **559.89 MiB**; difference **0.12%**, within 15%. Exit 0; wall 4.54 s. Exact argv and the inline program are in `calibration-check.json`; raw measurements are in `calibration.json`.

## A3 ranking

The final serial campaign ran from 2026-11-12T09:49:58.132Z to 2026-11-12T10:43:41.807Z (53.73 minutes). Each file used the exact requested CI argument form, with `--rusage --deadline-s 600` on the wrapper. `R` means the child had `--import ./tests/net/register.mjs`. Exact per-file argv, exits and report names are retained in `ranking-run.json`.

These 96 GiB macOS measurements bound observed per-file process-tree RSS demand; they do not reproduce contention in the CI cgroups. Sampling can miss shorter transients, and summing RSS can count shared pages more than once. Rows with platform or input skips cover only executed paths. Rusage is a child maximum rather than a sum of simultaneous process RSS.

| Rank | Cohort | File | R | Tree MiB | Peak PID / command | Rusage MiB | Wall s | Exit | Tests: pass/fail/skip |
| ---: | --- | --- | :---: | ---: | --- | ---: | ---: | ---: | --- |
| 1 | core | `tests/pages/build_pages.test.mjs` | - | 3507.28 | 68305 / `<path>/node --test-concurrency=1 --heap-prof-interval=524288 --stack-trace-limit=10 --report-signal=SIGUSR2 --heapsnapshot-near-heap-limit=0 --tls-cipher-list=T` | 2070.97 | 414.85 | 1 | not retained* |
| 2 | extra | `tests/v2/nx21_port_isolation.test.mjs` | R | 2234.94 | 60517 / `<path>/node --test-concurrency=1 --heap-prof-interval=524288 --stack-trace-limit=10 --report-signal=SIGUSR2 --heapsnapshot-near-heap-limit=0 --tls-cipher-list=T` | 1235.83 | 46.45 | 0 | 47: 47/0/0 |
| 3 | extra | `tests/v2/g12_registration.test.mjs` | R | 2146.66 | 50335 / `<path>/node --test-concurrency=1 --heap-prof-interval=524288 --stack-trace-limit=10 --report-signal=SIGUSR2 --heapsnapshot-near-heap-limit=0 --tls-cipher-list=T` | 2097.06 | 8.07 | 0 | 4: 4/0/0 |
| 4 | core | `tests/v2/i1e_proof.test.mjs` | R | 2119.78 | 19760 / `<path>/node --test-concurrency=1 --heap-prof-interval=524288 --stack-trace-limit=10 --report-signal=SIGUSR2 --heapsnapshot-near-heap-limit=0 --tls-cipher-list=T` | 1910.25 | 224.34 | 0 | 3: 3/0/0 |
| 5 | extra | `tests/v2/i1d_online.test.mjs` | R | 2020.38 | 52365 / `<path>/node --test-concurrency=1 --heap-prof-interval=524288 --stack-trace-limit=10 --report-signal=SIGUSR2 --heapsnapshot-near-heap-limit=0 --tls-cipher-list=T` | 1995.92 | 8.75 | 0 | 5: 5/0/0 |
| 6 | extra | `tests/gfx_xb1_gate.test.mjs` | R | 1998.20 | 25193 / `<path>/node --test-concurrency=1 --heap-prof-interval=524288 --stack-trace-limit=10 --report-signal=SIGUSR2 --heapsnapshot-near-heap-limit=0 --tls-cipher-list=T` | 1951.39 | 7.53 | 0 | 7: 6/0/1 |
| 7 | extra | `tests/v2/i1d_swap.test.mjs` | R | 1892.69 | 54584 / `<path>/node --test-concurrency=1 --heap-prof-interval=524288 --stack-trace-limit=10 --report-signal=SIGUSR2 --heapsnapshot-near-heap-limit=0 --tls-cipher-list=T` | 1843.16 | 8.22 | 0 | 12: 12/0/0 |
| 8 | extra | `tests/v2/i1f_http.test.mjs` | R | 1841.14 | 57008 / `<path>/node --test-concurrency=1 --heap-prof-interval=524288 --stack-trace-limit=10 --report-signal=SIGUSR2 --heapsnapshot-near-heap-limit=0 --tls-cipher-list=T` | 1792.28 | 5.42 | 0 | 5: 5/0/0 |
| 9 | extra | `tests/gfx_patch_audit.test.mjs` | R | 1809.58 | 12718 / `<path>/node --test-concurrency=1 --heap-prof-interval=524288 --stack-trace-limit=10 --report-signal=SIGUSR2 --heapsnapshot-near-heap-limit=0 --tls-cipher-list=T` | 1760.73 | 22.65 | 1 | 13: 11/2/0 |
| 10 | extra | `tests/ld_queue_frontage.test.mjs` | R | 1799.25 | 42875 / `<path>/node --test-concurrency=1 --heap-prof-interval=524288 --stack-trace-limit=10 --report-signal=SIGUSR2 --heapsnapshot-near-heap-limit=0 --tls-cipher-list=T` | 1752.42 | 4.36 | 0 | 1: 1/0/0 |
| 11 | core | `tests/pages/rel2_release_blockers.test.mjs` | - | 1651.53 | 40345 / `<path>/node --test-concurrency=1 --heap-prof-interval=524288 --stack-trace-limit=10 --report-signal=SIGUSR2 --heapsnapshot-near-heap-limit=0 --tls-cipher-list=T` | 1577.56 | 117.31 | 0 | 18: 18/0/0 |
| 12 | extra | `tests/v2/nx154_front_catalog.test.mjs` | R | 1622.59 | 58705 / `<path>/node --test-concurrency=1 --heap-prof-interval=524288 --stack-trace-limit=10 --report-signal=SIGUSR2 --heapsnapshot-near-heap-limit=0 --tls-cipher-list=T` | 1573.03 | 6.51 | 0 | 18: 18/0/0 |
| 13 | core | `tests/v2/nx07_migration_scope.test.mjs` | R | 1605.05 | 53003 / `<path>/node --test-concurrency=1 --heap-prof-interval=524288 --stack-trace-limit=10 --report-signal=SIGUSR2 --heapsnapshot-near-heap-limit=0 --tls-cipher-list=T` | 1555.69 | 36.42 | 1 | 3: 1/2/0 |
| 14 | core | `tests/pages/glb_parts.test.mjs` | - | 1513.22 | 91949 / `<path>/node --test-concurrency=1 --heap-prof-interval=524288 --stack-trace-limit=10 --report-signal=SIGUSR2 --heapsnapshot-near-heap-limit=0 --tls-cipher-list=T` | 1294.98 | 99.58 | 1 | not retained* |
| 15 | core | `tests/nx78_cityx_fixture_isolation.test.mjs` | R | 1203.84 | 99691 / `<path>/node --test-concurrency=1 --heap-prof-interval=524288 --stack-trace-limit=10 --report-signal=SIGUSR2 --heapsnapshot-near-heap-limit=0 --tls-cipher-list=T` | 1166.50 | 11.61 | 1 | 12: 10/2/0 |
| 16 | extra | `tests/v2/nx41_solo_story_facts.test.mjs` | R | 1203.50 | 76534 / `<path>/node --test-concurrency=1 --heap-prof-interval=524288 --stack-trace-limit=10 --report-signal=SIGUSR2 --heapsnapshot-near-heap-limit=0 --tls-cipher-list=T` | 1175.58 | 4.91 | 0 | 27: 27/0/0 |
| 17 | core | `tests/pages/rel1_headers.test.mjs` | - | 1195.63 | 45939 / `<path>/node --test-concurrency=1 --heap-prof-interval=524288 --stack-trace-limit=10 --report-signal=SIGUSR2 --heapsnapshot-near-heap-limit=0 --tls-cipher-list=T` | 1032.42 | 121.95 | 0 | 5: 5/0/0 |
| 18 | extra | `tests/gfx_xb5b9_contract.test.mjs` | R | 1069.81 | 38652 / `<path>/node --test-concurrency=1 --heap-prof-interval=524288 --stack-trace-limit=10 --report-signal=SIGUSR2 --heapsnapshot-near-heap-limit=0 --tls-cipher-list=T` | 1036.30 | 8.70 | 0 | 8: 8/0/0 |
| 19 | core | `tests/gfx_xb5b8_contract.test.mjs` | R | 995.66 | 67576 / `<path>/node --test-concurrency=1 --heap-prof-interval=524288 --stack-trace-limit=10 --report-signal=SIGUSR2 --heapsnapshot-near-heap-limit=0 --tls-cipher-list=T` | 853.38 | 17.09 | 0 | 26: 26/0/0 |
| 20 | core | `tests/gfx_xb1_kits.test.mjs` | R | 964.16 | 70160 / `<path>/node --test-concurrency=1 --heap-prof-interval=524288 --stack-trace-limit=10 --report-signal=SIGUSR2 --heapsnapshot-near-heap-limit=0 --tls-cipher-list=T` | 916.27 | 25.20 | 0 | 17: 17/0/0 |
| 21 | core | `tests/net/nx37_road_scope.test.mjs` | R | 920.75 | 44549 / `<path>/node --test-concurrency=1 --heap-prof-interval=524288 --stack-trace-limit=10 --report-signal=SIGUSR2 --heapsnapshot-near-heap-limit=0 --tls-cipher-list=T` | 871.58 | 11.32 | 0 | 42: 42/0/0 |
| 22 | extra | `tests/v2/nx26_photo_host.test.mjs` | R | 912.67 | 75167 / `<path>/node --test-concurrency=1 --heap-prof-interval=524288 --stack-trace-limit=10 --report-signal=SIGUSR2 --heapsnapshot-near-heap-limit=0 --tls-cipher-list=T` | 863.31 | 5.88 | 0 | 22: 22/0/0 |
| 23 | extra | `tests/gfx_xb5b2_contract.test.mjs` | R | 867.08 | 28517 / `<path>/node --test-concurrency=1 --heap-prof-interval=524288 --stack-trace-limit=10 --report-signal=SIGUSR2 --heapsnapshot-near-heap-limit=0 --tls-cipher-list=T` | 817.67 | 11.48 | 0 | 22: 22/0/0 |
| 24 | core | `tests/i18n/nx131_js_scan.test.mjs` | - | 808.36 | 77597 / `<path>/node --test-concurrency=1 --heap-prof-interval=524288 --stack-trace-limit=10 --report-signal=SIGUSR2 --heapsnapshot-near-heap-limit=0 --tls-cipher-list=T` | 762.23 | 28.16 | 1 | 13: 12/1/0 |
| 25 | core | `tests/v2/g12_schedule.test.mjs` | R | 769.78 | 9052 / `<path>/node --test-concurrency=1 --heap-prof-interval=524288 --stack-trace-limit=10 --report-signal=SIGUSR2 --heapsnapshot-near-heap-limit=0 --tls-cipher-list=T` | 721.88 | 14.93 | 0 | 4: 4/0/0 |
| 26 | core | `tests/gfx_xb5b3_contract.test.mjs` | R | 767.50 | 95477 / `<path>/node --test-concurrency=1 --heap-prof-interval=524288 --stack-trace-limit=10 --report-signal=SIGUSR2 --heapsnapshot-near-heap-limit=0 --tls-cipher-list=T` | 720.63 | 8.21 | 0 | 26: 26/0/0 |
| 27 | extra | `tests/d5_brand.test.mjs` | R | 759.28 | 8321 / `<path>/node --test-concurrency=1 --heap-prof-interval=524288 --stack-trace-limit=10 --report-signal=SIGUSR2 --heapsnapshot-near-heap-limit=0 --tls-cipher-list=T` | 688.86 | 11.24 | 0 | 7: 7/0/0 |
| 28 | extra | `tests/gfx_xb5b4_contract.test.mjs` | R | 733.45 | 34150 / `<path>/node --test-concurrency=1 --heap-prof-interval=524288 --stack-trace-limit=10 --report-signal=SIGUSR2 --heapsnapshot-near-heap-limit=0 --tls-cipher-list=T` | 695.56 | 10.74 | 0 | 18: 18/0/0 |
| 29 | core | `tests/v2/nx146_solo_receipts.test.mjs` | R | 730.86 | 57645 / `<path>/node --test-concurrency=1 --heap-prof-interval=524288 --stack-trace-limit=10 --report-signal=SIGUSR2 --heapsnapshot-near-heap-limit=0 --tls-cipher-list=T` | 687.70 | 21.28 | 0 | 12: 12/0/0 |
| 30 | extra | `tests/net/traffic16_sim.test.mjs` | R | 706.83 | 44868 / `<path>/node --test-concurrency=1 --heap-prof-interval=524288 --stack-trace-limit=10 --report-signal=SIGUSR2 --heapsnapshot-near-heap-limit=0 --tls-cipher-list=T` | 658.08 | 13.01 | 0 | 2: 2/0/0 |
| 31 | core | `tests/v2/nx150_solo_help.test.mjs` | R | 702.69 | 50353 / `<path>/node --test-concurrency=1 --heap-prof-interval=524288 --stack-trace-limit=10 --report-signal=SIGUSR2 --heapsnapshot-near-heap-limit=0 --tls-cipher-list=T` | 658.80 | 18.32 | 0 | 20: 20/0/0 |
| 32 | extra | `tests/v2/nx76_phone_fixture_ownership.test.mjs` | R | 269.86 | 77698 / `<path>/node --test-concurrency=1 --heap-prof-interval=524288 --stack-trace-limit=10 --report-signal=SIGUSR2 --heapsnapshot-near-heap-limit=0 --tls-cipher-list=T` | 220.86 | 2.54 | 1 | 8: 0/8/0 |
| 33 | core | `tests/nx82_gfx_contract_fixture_lifetime.test.mjs` | R | 113.84 | 44374 / `<path>/node --test-concurrency=1 --heap-prof-interval=524288 --stack-trace-limit=10 --report-signal=SIGUSR2 --heapsnapshot-near-heap-limit=0 --tls-cipher-list=T` | 66.28 | 2.38 | 0 | 6: 0/0/6 |

*The two failing Pages files emitted diagnostics larger than the retained tail, evicting their overall test totals. Their A3 totals are unavailable and are not reported as zero. A separate pinned-base TAP replay of `build_pages` had 34 tests: 32 pass, 2 fail, 0 skip (`base_env/03.tap`). A separate GLB replay had 10 tests: 9 pass, 1 fail, 0 skip (`glb-counts.base.meta.json`, `glb-counts.base.tap`). Neither replay’s counts are substituted for an A3 instance.

All available measurement summaries report 7 skips:

- `tests/gfx_xb1_gate.test.mjs`: `XB1 CITYX gate full joined records`; the optional `XB1_CSV` input was unset. Its existing guard has no printed reason; source line 30 supplies the condition.
- `tests/nx82_gfx_contract_fixture_lifetime.test.mjs`: all six cases use the existing Linux-only process/cgroup guard. The skipped cases are listed below.

  - `NX82 existing consumers reap workers and temporary outputs before reuse`.
  - `NX82 existing worker consumer rejects early-error`.
  - `NX82 existing worker consumer rejects no-result`.
  - `NX82 existing worker consumer rejects late-nonzero`.
  - `NX82 original kit assertions reject a private malformed schema`.
  - `NX82 parent rejects early child exit and incomplete named TAP even with exit zero`.

There were 60,451 samples across the 45 measurements. Per-run median gaps ranged from 51.03 to 89.26 ms; the largest gap was 260.61 ms. Every gap over 200 ms (4 × the requested 50 ms) is listed in its report: 4 gaps in total. See `sampling-gaps.json` and each raw report for achieved intervals.

## Top-four core repeats

These were the four highest initial peaks among the required 16 files. The extra cohort was measured afterwards. Each cell lists the three additional serial runs; range percentage is `(max - min) / min` for those three runs.

| Core file | Initial MiB | Three reruns, MiB | Rerun min–max MiB | Range % | Rerun exits |
| --- | ---: | --- | --- | ---: | --- |
| `tests/pages/build_pages.test.mjs` | 3507.28 | 3595.52, 3833.92, 3768.84 | 3595.52–3833.92 | 6.63 | 1, 1, 1 |
| `tests/v2/i1e_proof.test.mjs` | 2119.78 | 2069.02, 1829.45, 2185.66 | 1829.45–2185.66 | 19.47 | 0, 0, 0 |
| `tests/pages/rel2_release_blockers.test.mjs` | 1651.53 | 1717.17, 1803.39, 1750.02 | 1717.17–1803.39 | 5.02 | 0, 0, 0 |
| `tests/v2/nx07_migration_scope.test.mjs` | 1605.05 | 1646.58, 1638.13, 1700.19 | 1638.13–1700.19 | 3.79 | 1, 1, 1 |

Prioritize `build_pages` for serialization and profiling. It remained the largest file in all four measurements, and the pinned-base replay reproduces its source-context refusals and large failure diagnostics. At its initial tree peak, processes other than the largest contributor accounted for 1,884.84 MiB, so a single child maximum would miss substantial simultaneous demand.

The next high-memory group is `nx21_port_isolation`, `g12_registration` and `i1e_proof`, around 2.0–2.2 GiB in the initial campaign. The first two are extra-cohort single measurements; I1e’s three reruns ranged from 1,829.45 to 2,185.66 MiB. Confirm those peaks in Linux cgroups before selecting lane budgets. `rel2_release_blockers` and `nx07_migration_scope` form the next core group. No test or CI scheduling change was made.

## Selector, census and base controls

Both selector modes used Node `spawnSync` wrappers: 180 seconds for JSON selection and 1,800 seconds for the run. No full suite ran and no selected file was dropped.

```sh
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base a807a291feef7ab7ad8fcaeb5617678f0f9531a1 --json --no-cache
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base a807a291feef7ab7ad8fcaeb5617678f0f9531a1 --run --no-cache
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --files docs/NX229_REPORT.md --run --no-cache
```

The initial source selection was `full=false`, 47/1461 files. The exact run reached the outer 1,800-second bound while the Pages group was active (`test-select-run.json`, `test-select-run.log`). A monitored follow-up added `--test-timeout 300000`, completed those 47 files with exit 1, and produced the first literal footer below. Existing Linux-only I1e fixture children were reaped only after their assertions had already finished and failed; the failure remained recorded. Cleanup records retain PID/start verification. The monitored follow-up ended without tool error or survivors.

Adding the required report expanded the final selection to 48/1461, still `full=false`. The docs-only selector ran all 22 files it chose, including the newly selected `tests/v2/nx48_asset_manifest.test.mjs` and 21 previously covered files. The new manifest test passed; the two repeated failures were the same pinned-base Pages assertions. The union covers every one of the 48 final selected files, with none dropped. See `test-select.final-docs.json`, `test-select.docs-run.json` and `test-select.docs-run.log`.

```text
TEST_SELECT pass=560 fail=16 files=47 ms=1557009 skip=10
TEST_SELECT pass=404 fail=2 files=22 ms=439100 skip=1
```

The 13 NX229 tests passed inside the selected run. Fourteen failures reproduce on pinned-base sources. Two native checks originally hit shared GPU lease contention; both the base replay and the current replay subsequently passed 2/2 when a lease became available. This is a resolved environmental retry, not a claim that the original lease timeout reproduced in the replay.

| Existing file | Original failed assertions | Base/current evidence | Classification |
| --- | ---: | --- | --- |
| `tests/e10_hermetic_census.test.mjs` | 1 | `base_env/01.tap` | base: unchanged external-input census finding |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | `base_env/02.tap` | base/env: Linux prctl unavailable |
| `tests/pages/build_pages.test.mjs` | 2 | `base_env/03.tap` | base: source-context refusals |
| `tests/v2/fixtures/nxjc/rendered.test.mjs` | 2 | `base_env/04.tap`, `rendered-current.tap` | transient lease contention; base 2/2 and current 2/2 pass |
| `tests/v2/i1e_activation.test.mjs` | 1 | `base_env/05.tap` | base/env: Linux process supervision unavailable |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | `base_env/06.tap` | base/env: Linux process supervision unavailable |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | `base_env/07.tap` | base/env: Linux process supervision unavailable |

Base controls used a separate Git index built from the pinned tree while all existing source bytes remained unchanged; `base-env-comparison.json` records hashes, failed test names and causes. The I1e replay was bounded at 120 seconds after its matching assertion was captured; exit 124 there records the replay cap, and its owned survivors were empty.

The standalone census ran once (`census.tap`, exit 1). Its unchanged `tests/npc5/nk1b.test.mjs` host-path finding reproduced with the pinned-base index (`census.base.tap`, exit 1); none of the new test/fixture sources introduced a census violation. The selector also included this file.

## Provides, scope and remaining limits

| Provides | Verification |
| --- | --- |
| `export const TEST_RSS_SCHEMA = 'hp-test-rss/1'` | Regex plus emitted schema and measure assertions in A1 |
| `export function summarize(` | Regex, ordering, input immutability, both reporter formats, JSON/Markdown CLI behavior |
| `process-tree-sample` | Regex and every measurement’s bytes/value equality |

The only repository changes are `tools/qa/test_peak_rss.mjs`, `tests/qa/nx229_peak_rss.test.mjs`, the two `tests/qa/fixtures/nx229/*.mjs` fixtures, and this report. `git diff --stat` against the pinned base, whitespace checks, source hashes, and changed-file `scanBrandText`/`brandHits` scans with the validated allowlist are retained by `verify_final.mjs` and `final-verification.json`. Existing tests, telemetry, NX83 fixtures, configuration, package files, `KNOWLEDGE.md` and `tools/qa/mac/**` remained unchanged.

The final sampler was completed before the feature stop. Earlier validation caught and corrected the cost of host-wide executable-path lookups, a two-second process-query timeout under load, and a normal-exit fixture that could orphan a child before observation. The final campaign was restarted with the corrected runner; the earlier reports remain separately archived under `pre-query-fix-*`.

Limits: these are native macOS RSS measurements, not Linux container or OOM attribution. Linux `/proc`, GNU time and cgroup behavior were implemented for CI but not executed on this native host. Commands are bounded diagnostic argv and can be truncated; very short-lived processes can exit before command lookup. The explicitly unobservable orphan boundary and the two evicted A3 test summaries remain documented. No renderer/world change, browser performance certification, push, deployment, release, credential access, paid API call or child agent was part of this deliverable.

## NX229 (2026-11-12)

- Arm process sampling before releasing the target executable. Use PID plus start identity, retain observed detached descendants, and verify owned identities after TERM/grace/KILL on every exit path.
- On macOS, fetching executable paths for every host process can dominate the sample interval. Keep the census numeric and query argv only for newly owned identities; record achieved gaps instead of claiming the requested interval.
- Process-tree RSS sums and child max RSS have different scopes. Calibrate units with an incompressible single allocator, preserve raw provenance, and measure Linux cgroups before translating native peaks into CI concurrency budgets.
- Fixtures must retain ancestry long enough to be observed. An orphan reparented before the first observation cannot be recovered from periodic PPID snapshots.

Final review mapping, exact commands and evidence: `self_review.md` in the evidence directory. This lesson is append-ready; `KNOWLEDGE.md` was kept read-only.

STATUS: GO
