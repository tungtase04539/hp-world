# NX114 CCU ladder: CPU priority, part 1/2

NX114_CCU_LADDER_V1
NX114_RESOURCE_FIT: PASS c1200_w2_r1
NX114_LADDER_SCOPE: part 1/2 NXZeM 13/24

1 of 13 part-1 runs started; complete valid measurements: 1; accepted: 1. 12 part-1 runs remain UNMEASURED. The blocking finding is contention admission. The remaining 11 ladder rows are deferred to NXZeM2. Resource fit is judged separately from tick p99; a fit marker alone proves neither performance nor completion of the 24-run ladder.

Source and comparison base: `c314e8a157351c77e5744436d3a17deb2604ccb0`, captured before edits on own branch `mac/NXZeM`. The local noibo ref was not used. Evidence: `/Users/macstudio/hp-world-work/jobs-out/NXZeM`; runner/checker and manifest: `/Users/macstudio/hp-world-work/jobs-out/NXZeM/NX114`. Only this report is changed in Git. Its bytes are identical to `/Users/macstudio/hp-world-work/jobs-out/NXZeM/NXZeM_REPORT.md`.

Start: 2026-11-12T22:30:34Z (2026-11-13 in the host timezone). Setup deadline: 2026-11-12T22:50:34Z; first matrix window: T+20; last permitted run start: 2026-11-13T00:54:34Z; matrix deadline: 2026-11-13T01:00:34Z; hard deadline: 2026-11-13T01:30:34Z. The runner waits for T+20 and preserves at least the final 30 minutes for validation/report. Matrix finish: 2026-11-12T23:02:49.236Z. Capacity retries: 0; extra cells: 0.

## Admission and contention method

This task supersedes NXZe's quiet-host/drain requirement with P1–P5 CPU-priority admission. The job only reads `/Users/macstudio/hp-world-work/macq/crit_ids`; it never edits scheduler files, runs nice/renice, or signals another job. P1 lists NXZeM; `p1.json` retains the IDs and controller nice values. Admission is checked again before every run.

`sample.mjs` records every 5 seconds at the gate and every 10 seconds in a run. It uses hw.ncpu and vm.loadavg load1, the deadline-wrapper PID plus recursive pgrep -P descendants, and sum(ps %cpu)/100 for ownShare. OTHER = max(0, load1 − ownShare − R). R is zero before the first run and in a run; between runs it is the previous last live in-run ownShare × exp(−seconds since tree exit/60). Every trace retains load1, ownShare, R, OTHER, owned/controller nice values, available memory, crit_ids, and sanitized other remote job IDs/PIDs/nice values. Other-job arguments, environment values and usernames are not retained.

Admission requires NXZeM in crit_ids, all owned/controller PIDs at nice 0, OTHER ≤ ncpu on three consecutive 5-second polls, and available memory ≥16384 MB, with at most 300 seconds of waiting. Available MB = (free + inactive + speculative + purgeable pages) × vm_stat header page size / 1048576; compressed pages are excluded. OTHER above ncpu during a run is retained without exclusion or relaxed thresholds. Any owned/controller nice loss invalidates the run and stops the matrix after retaining it. Below 4096 MB, only the verified owned run group is terminated for host protection. The signal guard verifies ancestry and cwd before any signal and logs owned PIDs in `pids.log`.

The sampler records sanitized ps snapshots before/during/after each started run and the peak simultaneous sum of owned-tree RSS at its sampling cadence. This is a sampled peak, not a sum of per-process maxima. The three setup-only preflight polls in `preflight.json` are admission observations, not capacity measurements.

| Run | OTHER min | median | p90 | max | share > ncpu | ownShare median | other jobs max | nice min/max | available MB min | gate wait s | run samples | priority |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| c1200_w2_r1 | 24.773 | 27.82 | 32.998 | 33.055 | 0.375 | 1.572 | 26 | 0 / 0 | 54988.656 | 275.211 | 16 | kept |
| c500_w0_r1 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | 300.003 | UNMEASURED | UNMEASURED |
| c500_w2_r1 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED |
| c500_w2_r2 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED |
| c500_w0_r2 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED |
| c500_w0_r3 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED |
| c500_w2_r3 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED |
| c800_w0_r1 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED |
| c800_w2_r1 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED |
| c800_w2_r2 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED |
| c800_w0_r2 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED |
| c800_w0_r3 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED |
| c800_w2_r3 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED |

## Admission gate observations

| Run | gate | polls | OTHER min | median | p90 | max | polls ≤ ncpu | available MB min | nice min/max | own ID all polls | wait s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| c1200_w2_r1 | PASS | 56 | 27.79 | 32.21 | 34.32 | 35.22 | 6 | 56662.125 | 0 / 0 | yes | 275.211 |
| c500_w0_r1 | FAIL | 60 | 29.215 | 36.78 | 41.265 | 44.894 | 3 | 49945.578 | 0 / 0 | yes | 300.003 |

A failed gate starts no capacity command. Later mandatory rows remain UNMEASURED and are not retried. Its complete 5-second trace and gate JSON are admission evidence; they are not tick-performance or resource-fit measurements.

## Native, source and hardware identities

A0 exit 0: native loadUws succeeded on v24.22.2, ABI 137, darwin/arm64. Worktree and linked lock SHA-256 both equal `938a8ec2efccbbc4cf0b82a9e1dadc1761c43119f146d91567381a2ae770eb34`; linked modules: `/Users/macstudio/hp-world/server/node_modules`. No dependency was installed or changed.

Hardware: M5 Ultra, model Mac17,15, 30 logical / 30 physical cores, 103079215104 bytes physical memory, Darwin 27.2.0. Exact sysctl and vm_stat output are in the pre-run manifest. cgroup: not applicable (darwin native). PGlite and bots are colocated on this Mac; no renderer. `__hp.tier=null`; `__hp.gpu='not applicable: server CPU, no browser'`. There is no production, 4-CPU, home-server, phone or GPU capacity claim.

| Identity | Hash |
| --- | --- |
| base (Git SHA-1) | `c314e8a157351c77e5744436d3a17deb2604ccb0` |
| source aggregate SHA-256 | `8514283675cfbb6b1d0957ff83c4d09b8ce5f1aa96acd22dd19e60ab1ab786a0` |
| harness SHA-256 | `55011f45c6449e874dee8f1633866c4faf507e9f3568f1463b409b9d318147a0` |
| serverSrc | `71400c2368f1f8c4f0a7f658b1dc614d4cdcb0901c7500dba606341a5a1500b5` |
| shared | `b696e4e4384735f48087446e8cb5483635789d521b4ca8e5a9837b83809411c3` |
| clientRules | `5c8defd0a51e702c4080920f6f947c907f2dc084a14364a0dde0bcc61200f57c` |
| content | `8cf08575fd3935aaee61ea4b2ebbd9a72e064e1a13b62fc91ba3cff3b308debb` |
| legacyBots | `5a04d11ed60d80b5a7c1d89abfa60f2974c41d1f92019fd27df236945ec8ebbf` |
| dependencyLock | `938a8ec2efccbbc4cf0b82a9e1dadc1761c43119f146d91567381a2ae770eb34` |
| bootstrap | `07d9ce2b2655df50f4a4e040a378e8c25affccb9895a8007da781bd276edf9c2` |
| config SHA-256, workers 0 | `306ec4ea7ea60c8e1e0cfa0a10b3d3875fc6613c3b910fd7232066267a1b5fcf` |
| config SHA-256, workers 2 | `72a4a29773d676dc674335b0789de650b5a90be1b5687f8d95b5aa1584b8d71c` |
| uws_darwin_arm64_137.node | `6161bf8f0f80b8bd6338a5b1954991e67c01ee9f41ff93006a015e15d8d51815` |

The input tar SHA-256 is `f49bcafd3432258ed1926f6c2f7b5e3598805243f7848f2c673027b85ec74e14`. Extraction verified the adjacent checksum under a 60-second alarm, rejected traversal/links/special members, and extracted 10 plain files. No evidence.tar.gz was opened. A1 inputs verified 9/9 payload hashes; attachment facts, owner excerpts, CLAUDE.md and relevant KNOWLEDGE.md were read. `facts-source-review.json` compares all excerpt lines/hashes against the pinned current source; current source supersedes the older facts snapshot. A1's 13 original source checks and this task's 11 source checks pass. REQUIRES_LOG dependencies are trusted-admission responsibility; no shared gate/queue/dependency log was read or synthesized.

## All 24 pinned seeds and run identities

The seed/runId table is copied from the pinned BASE report. The manifest is written before collection. Part-1 execution is c1200_w2_r1, then A B B A A B at 500 CCU, then the same order at 800 CCU (A=0 workers, B=2 workers). Every actual invocation retains explicit --ccu, --v2 1, --tick-report, --net-workers, 30 seconds warmup after full admission, 120 seconds measured, and a 360-second outer deadline including boot and cleanup. There are no substitute repetitions.

| Base order | CCU | Workers | Rep | Seed | Run ID | Part-1 order (planned) | Status | Observed CCU | Observed workers/transport |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1200 | 2 | 1 | 114260000 | NXZe_c1200_w2_r1_s114260000 | 1 | MEASURED PASS | 1200 | 2 / uws |
| 2 | 500 | 0 | 1 | 114260001 | NXZe_c500_w0_r1_s114260001 | 2 | UNMEASURED | null | null / null |
| 3 | 500 | 0 | 2 | 114260002 | NXZe_c500_w0_r2_s114260002 | 5 | UNMEASURED | null | null / null |
| 4 | 500 | 0 | 3 | 114260003 | NXZe_c500_w0_r3_s114260003 | 6 | UNMEASURED | null | null / null |
| 5 | 500 | 2 | 1 | 114260004 | NXZe_c500_w2_r1_s114260004 | 3 | UNMEASURED | null | null / null |
| 6 | 500 | 2 | 2 | 114260005 | NXZe_c500_w2_r2_s114260005 | 4 | UNMEASURED | null | null / null |
| 7 | 500 | 2 | 3 | 114260006 | NXZe_c500_w2_r3_s114260006 | 7 | UNMEASURED | null | null / null |
| 8 | 800 | 0 | 1 | 114260007 | NXZe_c800_w0_r1_s114260007 | 8 | UNMEASURED | null | null / null |
| 9 | 800 | 0 | 2 | 114260008 | NXZe_c800_w0_r2_s114260008 | 11 | UNMEASURED | null | null / null |
| 10 | 800 | 0 | 3 | 114260009 | NXZe_c800_w0_r3_s114260009 | 12 | UNMEASURED | null | null / null |
| 11 | 800 | 2 | 1 | 114260010 | NXZe_c800_w2_r1_s114260010 | 9 | UNMEASURED | null | null / null |
| 12 | 800 | 2 | 2 | 114260011 | NXZe_c800_w2_r2_s114260011 | 10 | UNMEASURED | null | null / null |
| 13 | 800 | 2 | 3 | 114260012 | NXZe_c800_w2_r3_s114260012 | 13 | UNMEASURED | null | null / null |
| 14 | 1000 | 0 | 1 | 114260013 | NXZe_c1000_w0_r1_s114260013 | deferred | deferred to NXZeM2 | null | null / null |
| 15 | 1000 | 0 | 2 | 114260014 | NXZe_c1000_w0_r2_s114260014 | deferred | deferred to NXZeM2 | null | null / null |
| 16 | 1000 | 0 | 3 | 114260015 | NXZe_c1000_w0_r3_s114260015 | deferred | deferred to NXZeM2 | null | null / null |
| 17 | 1000 | 2 | 1 | 114260016 | NXZe_c1000_w2_r1_s114260016 | deferred | deferred to NXZeM2 | null | null / null |
| 18 | 1000 | 2 | 2 | 114260017 | NXZe_c1000_w2_r2_s114260017 | deferred | deferred to NXZeM2 | null | null / null |
| 19 | 1000 | 2 | 3 | 114260018 | NXZe_c1000_w2_r3_s114260018 | deferred | deferred to NXZeM2 | null | null / null |
| 20 | 1200 | 0 | 1 | 114260019 | NXZe_c1200_w0_r1_s114260019 | deferred | deferred to NXZeM2 | null | null / null |
| 21 | 1200 | 0 | 2 | 114260020 | NXZe_c1200_w0_r2_s114260020 | deferred | deferred to NXZeM2 | null | null / null |
| 22 | 1200 | 0 | 3 | 114260021 | NXZe_c1200_w0_r3_s114260021 | deferred | deferred to NXZeM2 | null | null / null |
| 23 | 1200 | 2 | 2 | 114260022 | NXZe_c1200_w2_r2_s114260022 | deferred | deferred to NXZeM2 | null | null / null |
| 24 | 1200 | 2 | 3 | 114260023 | NXZe_c1200_w2_r3_s114260023 | deferred | deferred to NXZeM2 | null | null / null |

## Raw tick measurements and reconciliation

Every raw v1 JSONL line is parsed with parseV2BotLine. The checker verifies sequence continuity, fixed run/seed/base/source/config/harness identities, exact admission/warmup/measurement configuration, tick batch counts, full CCU, terminal nonaborted stop, clean worker shutdown, zero server/bot/decode/connect errors, and producer byte/line counts. It independently groups wallet/passive receipts, rejects duplicates, compares counts/sums and opening + net = committed closing balance for every actor, and checks the stop totals against all reconciliation rows.

Percentiles below use nearest rank over concatenated actual measured tick.samples. Batch percentiles are never averaged. EACH required run must have p99 <25 ms; equality fails. Failed and partial observations remain visible and never become accepted measurements.

| Run | Status | count | p50 ms | p95 ms | p99 ms | max ms | aborted | independent reconciliation |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| c1200_w2_r1 | MEASURED PASS | 2403 | 2.231 | 3.942 | 4.905 | 6.223 | false | PASS (1200 actors / 0 receipts) |
| c500_w0_r1 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED |
| c500_w2_r1 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED |
| c500_w2_r2 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED |
| c500_w0_r2 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED |
| c500_w0_r3 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED |
| c500_w2_r3 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED |
| c800_w0_r1 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED |
| c800_w2_r1 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED |
| c800_w2_r2 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED |
| c800_w0_r2 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED |
| c800_w0_r3 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED |
| c800_w2_r3 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED |

| Run | Raw JSONL SHA-256 | Producer sidecar SHA-256 | peak simultaneous RSS MB | exit | elapsed s | capture CPU us | capture ms |
| --- | --- | --- | --- | --- | --- | --- | --- |
| c1200_w2_r1 | `518d88961e7baeeb476e7f2afd2580fd64bf9f818b5c9c3ee75e3365b76d00cd` | `f3fdaffd5e1addbb6426e1a8d7af17ca5196a796036ecbde60b62f2017b39099` | 2148.047 | 0 | 159.833 | 2068116 | 1777.452 |

The pre-run manifest preserves requested identities; observed-manifest.json records requested/effective CCU, workers and transport beside per-run evidence and the original manifest hash. Every started run retains raw JSONL where capture began, stdout/stderr, exit metadata, the producer .workers.json and error sidecar if produced, contention TSV and summary, and ps-before/during/after JSON. Unstarted runs have no fabricated raw hash or observed transport. Worker proof requires schema net-worker-proof/1, requested=effective workers, uws for both 0 and 2, sanitized health, and an owned boot endpoint/sourceSha matching the 40-hex pinned source. The proof, requested configuration, and observed CCU are checked separately.

- c1200_w2_r1: run validation passed.

## Worst repetition and paired comparisons

| CCU | Workers | raw repetitions | accepted | worst run | worst p99 ms | scope / observed envelope |
| --- | --- | --- | --- | --- | --- | --- |
| 500 | 0 | 0 / 3 | 0 / 3 | UNMEASURED | UNMEASURED | UNMEASURED / not accepted |
| 500 | 2 | 0 / 3 | 0 / 3 | UNMEASURED | UNMEASURED | UNMEASURED / not accepted |
| 800 | 0 | 0 / 3 | 0 / 3 | UNMEASURED | UNMEASURED | UNMEASURED / not accepted |
| 800 | 2 | 0 / 3 | 0 / 3 | UNMEASURED | UNMEASURED | UNMEASURED / not accepted |
| 1000 | 0 | 0 / 3 | 0 / 3 | UNMEASURED | UNMEASURED | remaining repetitions deferred to NXZeM2 |
| 1000 | 2 | 0 / 3 | 0 / 3 | UNMEASURED | UNMEASURED | remaining repetitions deferred to NXZeM2 |
| 1200 | 0 | 0 / 3 | 0 / 3 | UNMEASURED | UNMEASURED | remaining repetitions deferred to NXZeM2 |
| 1200 | 2 | 1 / 3 | 1 / 3 | c1200_w2_r1 | 4.905 | remaining repetitions deferred to NXZeM2 |

| CCU | Paired rep | w0 p99 ms | w2 p99 ms | w2 − w0 ms | w0 OTHER median | w2 OTHER median | w0 share > ncpu | w2 share > ncpu |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 500 | 1 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED |
| 500 | 2 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED |
| 500 | 3 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED |
| 800 | 1 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED |
| 800 | 2 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED |
| 800 | 3 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED |

Paired deltas compare the same repetition at each CCU, with contention side by side. They do not remove contention or establish causality. An observed part-1 envelope requires all three repetitions at that CCU/worker count to satisfy unchanged acceptance. A single 1200/2 resource-fit run is only that observed point. Deferred 1000/1200 repetitions remain unmeasured here; no larger envelope is extrapolated. The scenario seed does not control all server randomness (the raw run records serverSeedsControlled=false).

## Failing-first checker and selected validation

The first runner/checker file written was `report_check.test.mjs`. Its first test is exactly 'NXZeM part-1 rows measured'. On the clean pinned base, before manifest/report edits, it fails with `NXZeM missing manifest`: 27 pass / 1 fail / 0 skip, exit 1. `base-red-exact.log` retains the exact A2 command output; `base-red.tap` is the TAP replay of the same checker. `base-replay.json` records clean Git status, identical base/report hash, and checker identities.

Synthetic controls validate only the checker. Negative controls reject missing cell/run/sample/identity/hardware, duplicate run, wrong effective worker count or CCU, ws fallback, aborted/missing stop, empty ticks, p99==25, missing contention stats, PRIORITY_LOST, server/bot/decode/connect errors, failed independent reconciliation, wrong boot source, unclean exit, host-protection memory and short measured duration. Unequal batch sizes verify concatenation and nearest rank. Synthetic success is not a measurement.

Final A2: exit 1; 27 pass / 1 fail / 0 skip; missing raw JSONL c500_w0_r1. Negative controls: 25 negative controls and 2 synthetic checks pass; the required measurement assertion remains failed. The evidence assertion is preserved when required measurements fail or are missing.

A4 run exit: 1. A4 selection: full=false, 28/1626 files. Only selected regression files are run; no full suite. The new checker is outside Git tests and uses Node builtins plus the harness's parser. Selected browser-driven tests, if present, run headless as selected and are recorded separately from these Node-only gates.

```text
TEST_SELECT pass=488 fail=7 files=28 ms=436929 skip=1
```

Clean pinned BASE replay reproduces every selected failure identically (7 current / 7 base failures; 4 files). Comparison preserves full error messages, codes, names and source locations, normalizing only CRLF and outer whitespace. BASE HEAD=c314e8a157351c77e5744436d3a17deb2604ccb0, clean Git status empty, current report restored in finally. These existing failures are base/env under the Mac rule and do not cause this ladder NO-GO.

| File | Current / BASE failures | Classification | Current failure-set SHA-256 |
| --- | --- | --- | --- |
| tests/fix2fu_watchdog.test.mjs | 3 / 3 | base/env | `b66666e7556f90d13c580e726ed8c7f94729fcfa6cceb99ebed7960c869ef74a` |
| tests/net/nx79_road_scope_lifetime.test.mjs | 1 / 1 | base/env | `ed0e7acf2146643af1529fd5de8c124249fd7d9f63387d9bef933054e4e30294` |
| tests/pages/build_pages.test.mjs | 2 / 2 | base/env | `04d69fd2ab8d3b48abc83ef0b45722aac915e49009b13247fd71a091b688fca3` |
| tests/v2/nx48_asset_manifest.test.mjs | 1 / 1 | base/env | `c8124529366facf7e43ae2fd7c589b79ebea7e6cbe397bb6c2ff86e7b0d84296` |

The single skip is the existing R0_OV opt-in input/CSV fixture (R0_OV not set). The new report checker has zero skips.

An initial selected run used TMPDIR inside the checkout and triggered NX48 i1_output_must_be_outside_repo refusals plus inventory-count noise (51 total failures). Moving temporary outputs outside the checkout reduced the authoritative result to 7 failures. That setup error was corrected, with the original run and failed-file replay preserved as diagnostics rather than classified as source regressions. The authoritative selection uses a private job-owned temporary output directory under jobs-out/NXZeM-test.*, allocated with mktemp -d outside both the checkout and evidence root and removed by an ownership-checking EXIT trap. Only that exact registered directory is included in the regression signal guard's job-output cwd check; other job paths remain excluded. The measurement guard remains unchanged.

Existing FIX2FU tests read Linux /proc and fail before their watchdog can settle its blocked child. After all three named tests have already failed, the supervisor cleans only that live owned fixture/test worker, retaining the assertion failures. Every signal records PID/start/ancestry/cwd proof in pids.log with fresh verification before signalling; no targeting by name, command line, port or base SHA. selection-watchdog-cleanup.json and corresponding current/base replay records retain this intervention. The BASE comparison uses the same guard and cleanup method. This is regression-fixture cleanup; the capacity run ended normally with exit 0.


## Literal commands

All commands run from `/Users/macstudio/hp-world-work/macq/wt/NXZeM`. BASE was captured from HEAD before edits and equals the pinned SHA below. The inherited Node preload is preserved; A0–A3 use the measurement signal guard and A4 uses signal_guard_regression.mjs with its exact registered private job-output temporary directory. Neither guard records credential/environment values. The matrix controller's deadline also bounds its wait for T+20. Manifest commands bind every A3 value without shell interpolation of untrusted text.

```bash
export BASE=c314e8a157351c77e5744436d3a17deb2604ccb0
export OUT=/Users/macstudio/hp-world-work/jobs-out/NXZeM
export INPUT="$OUT/NXZe-in"
set -o pipefail
export NODE_OPTIONS="${NODE_OPTIONS:+$NODE_OPTIONS }--import=$OUT/NX114/signal_guard.mjs"
node "$INPUT/deadline.mjs" 60 node --input-type=module -e "import {loadUws} from './server/src/net/transport.js'; if(!loadUws())throw Error('uws_unavailable'); await import(process.env.INPUT+'/a0.mjs');"
node "$INPUT/deadline.mjs" 60 node "$INPUT/check.mjs" inputs
node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" requires "$BASE"
node "$INPUT/deadline.mjs" 300 node --test --test-concurrency=1 "$OUT/NX114/report_check.test.mjs"
node "$INPUT/deadline.mjs" 120 node "$OUT/NX114/prepare_manifest.mjs"
node "$INPUT/deadline.mjs" 8400 node "$OUT/NX114/run_matrix.mjs"
node "$INPUT/deadline.mjs" 360 node server/bots/v2_scenarios.mjs --ccu "$CCU" --tick-report --v2 1 --net-workers "$WORKERS" --warmup-seconds 30 --seconds 120 --seed "$SEED" --run-id "$RUN_ID" --out "$RUN_OUT"
node "$INPUT/deadline.mjs" 180 node /Users/macstudio/hp-world-work/macq/jobs/NXZeM/incoming/inputs/box-attach/primer/test_select.mjs --base c314e8a157351c77e5744436d3a17deb2604ccb0 --json --no-cache > "$OUT/selection.json"
node "$INPUT/deadline.mjs" 1200 node /Users/macstudio/hp-world-work/macq/jobs/NXZeM/incoming/inputs/box-attach/primer/test_select.mjs --base c314e8a157351c77e5744436d3a17deb2604ccb0 --run --no-cache
node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" final "$BASE"
```

A5: PASS, exit 0: source/Provides/scope/brands/diff stat. Additional Provides recheck: PASS: all 3 patterns; report mirror, all 24 identities and evidence shape verified. Only `docs/v2/NX114_CCU_LADDER_REPORT.md` is committed. Incidental: none. Harness, runtime, config, tests, dependencies, KNOWLEDGE.md and scheduler state stay at BASE. No push, deployment, install, download, browser capacity cell, GPU measurement, full suite, tuning or child agent was used. Existing selected test fixtures may exercise publication refusal with stubs/dry runs; HPW_NO_DEPLOY=1 forbids live publication.

## Evidence hashes

| Evidence relative to NX114 | SHA-256 |
| --- | --- |
| report_check.test.mjs | `48d6b666940735aa2f944dd712498fa55ee3b042c675e4453aba9c468143940c` |
| report_check.mjs | `8391dc9b9c33febd9ebca94289487bb640461ae3a64ff0229318a2ef3d03d8e5` |
| prepare_manifest.mjs | `45b99b3f6a86b588a3c2b39d1663b154cb18d5c9556def338eea6b42662d39d7` |
| run_matrix.mjs | `78659a3414a4c40711cad81e072532e0cc79695682765b384f3505cefc50271e` |
| signal_guard.mjs | `94617345a16ddacbb5bc8982bc78a61bc1572e3d27432f78c184c8653cf6a739` |
| signal_guard_regression.mjs | `c3b5d0f6ca109cfeb0ccff4b933cd625cf57ea15529c8e140c68feb7a110caea` |
| run_selection.mjs | `0c8b7201845e67350aafe7f187b6ad22088a6b9c9140978b1b0c458b87fd756b` |
| build_report.mjs | `95e7f2b3d754f57fbc33f76d0766627af287f43a688b0aec4d099d3c8e18bebe` |
| failure_reporter.mjs | `9691d56212dcb6d741aea7d636d8113200122dc5e3146287494b01c147c5e054` |
| replay_selected.mjs | `0852e833201ee2c1aadc1d93700570bfeae9c359522de522a082e7d9cab0fd42` |
| check_scope.mjs | `a8f9a310487652149688ca28e21335c8a7ffc6d0723ab3396980c33956bd08af` |
| manifest.json | `506eec55c91831dac40d27730ad83eb42a7d93e0dcbe21367fba11a377667c70` |
| observed-manifest.json | `93e7de5e1cafde9e82e75fe60d7d1a9cf54888338b1f814c8c5f70114f48505f` |
| matrix-state.json | `e1adaaa9ab7f1935d5f397ca2acaba8d77869ac87e4a947c9e05aabba28adef0` |
| base-red.tap | `6dd6631eaf56098ebbfd0b9da2ba6e6da3b3b73d1e37b7a4be4deae25b3c4b67` |
| base-red-exact.log | `e469b4a5732630ee8efbc524055d3b7a77bbfa5792694780be52e4b450f1de80` |
| base-replay.json | `04894741e15dbaccef65047c3bf04cb974aa80547e80563c7cc5e3c9d28ae4b3` |
| final.tap | `788c9d346af2feaa4b82bf42bfb9dc290b36f3ea4c3990a1ade50f61a774268c` |
| negative-controls.tap | `788c9d346af2feaa4b82bf42bfb9dc290b36f3ea4c3990a1ade50f61a774268c` |
| p1.json | `ec18c48bbfad8b6c56a233afe0ae8eac45f5c77e4b9feac32aa267e5795e3156` |
| preflight.json | `495f48942c8b73d03810ad53812c037bb25df2a11a6ccccb83d62e9e56c4efb0` |
| ../sample.mjs | `9f0d111af278a1c6893ffadc153794d1b83b9b2b80f19c06f37a3db323be2a2e` |
| ../requires.json | `6afb7f26d9feb40ef3a2e87b571333a9b36062bdf97a864f8ffb9db6d1758764` |
| ../provides.json | `642542b17117ad813e59fb1837b29497d12371da2cce5d7f95c1f82b0cb8efc7` |
| ../selection.json | `c3abba9d34b7dcbd14f2ea090ef44fe1083190f1d30291c5f23ca771258926b3` |
| ../test-select-run.log | `9b1c1df0c2a900288972486f8338fba8ce785eb518dfcf32b693a71217e39459` |
| ../selection-watchdog-cleanup.json | `612c3bc6969af42db0085a6cb7cdda41ba1ebb1e1afbf9df6d7b7e32d4f2c543` |
| ../selected-failure-comparison.json | `0c0e1b14371ab165fba6b91169f06640d0d9916834e83b48532c43b8430f4b3b` |

Additional command exits, selected test logs/selection.json, raw/sidecar/contention files, source requirements, Provides, owned signal audit if any, and the item-by-item final self-review are plain files under the evidence root. `self_review.md` records P1–P5, TASK 1–5, A0–A5, scope, deadlines and each missing/failed requirement without promoting it to PASS.

## NXZeM (2026-11-13)

CPU-priority admission is distinct from quiet-host isolation. Preserve the owned-tree CPU subtraction, previous-run EMA residual, per-PID priority and available-memory traces beside every result. In-run contention never excuses a failed threshold. A worker proof or resource-fit marker alone cannot establish performance, and incomplete admission or an upstream harness abort must leave remaining rows UNMEASURED. Keep the 24-row identities across both parts so the second job can continue the same ladder without substitution.

STATUS: NO-GO: contention admission
