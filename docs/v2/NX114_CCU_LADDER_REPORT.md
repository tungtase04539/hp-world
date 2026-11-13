# NX114 CCU ladder: CPU priority, part 1/2

NX114_CCU_LADDER_V1
NX114_RESOURCE_FIT: PASS c1200_w2_r1
NX114_LADDER_SCOPE: part 1/2 NXZeM 13/24

1 of 13 part-1 runs started across NXZeM and NXZeMFU; accepted: 1. 12 part-1 runs remain UNMEASURED. The blocking finding is contention admission. The remaining 11 ladder rows are deferred to NXZeM2. Resource fit is judged separately from tick p99; a fit marker alone proves neither performance nor completion of the 24-run ladder.

The retained NXZeM measurement sections below preserve historical source, hardware, observations and raw hashes. Current validation is in the final NXZeMFU section against pinned base `3932f5666369606dc7423d52d79c21048beb25d9`, with current scope and validation. Historical statements about the previous job are not follow-up claims.

Retained NXZeM measurement source: `c314e8a157351c77e5744436d3a17deb2604ccb0`, captured before edits on own branch `mac/NXZeM`. The local noibo ref was not used. Evidence: `/Users/macstudio/hp-world-work/jobs-out/NXZeM`; runner/checker and manifest: `/Users/macstudio/hp-world-work/jobs-out/NXZeM/NX114`. The original complete report remains in the prior evidence directory; the follow-up mirror and current two-file scope are recorded below.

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

## NXZeM (2026-11-13)

CPU-priority admission is distinct from quiet-host isolation. Preserve the owned-tree CPU subtraction, previous-run EMA residual, per-PID priority and available-memory traces beside every result. In-run contention never excuses a failed threshold. A worker proof or resource-fit marker alone cannot establish performance, and incomplete admission or an upstream harness abort must leave remaining rows UNMEASURED. Keep the 24-row identities across both parts so the second job can continue the same ladder without substitution.

## NXZeMFU (2026-11-13)

Follow-up base: `3932f5666369606dc7423d52d79c21048beb25d9`; branch: `mac/NXZeMFU`. Evidence: `/Users/macstudio/hp-world-work/jobs-out/NXZeMFU`. This report is byte-identical to `/Users/macstudio/hp-world-work/jobs-out/NXZeMFU/NXZeMFU_REPORT.md`. The explicit follow-up task authorizes both this report and the KNOWLEDGE.md contention note. Incidental: none.

Both preconditions were verified from pinned-base file content: `NX114_RESOURCE_FIT: PASS c1200_w2_r1` and `STATUS: NO-GO: contention admission`. The existing resource-fit run was not retried or relabelled: its original source is `c314e8a157351c77e5744436d3a17deb2604ccb0`. Independent revalidation against its original manifest passed, including raw/sidecar hashes, 2403 measured ticks, p99 4.905458 ms, 1200 actors and zero receipt inconsistencies (`retained-resource-check.json`). New rows, if admitted, are pinned to the follow-up base.

Session start: 2026-11-13T00:28:29.338105+00:00; setup deadline: 2026-11-13T00:48:29.338105+00:00; first matrix window: T+20; last permitted start: 2026-11-13T02:52:29.338105+00:00; matrix deadline: 2026-11-13T02:58:29.338105+00:00; hard deadline: 2026-11-13T03:28:29.338105+00:00; matrix finished: 2026-11-13T00:53:29.344Z. `manifest.json` was written before admission, preserves all 24 seeds/runIds, and declares the 12 follow-up cells in CCU 500 then 800 order A B B A A B. Warmup 30 s, measured 120 s after full admission, outer deadline 360 s, p99 <25 ms and every other acceptance threshold are unchanged. Planned-cell retries: 0; extra capacity cells: 0.

Outcome: 0 new capacity runs started; 1/13 combined rows accepted; 12 mandatory rows UNMEASURED. The first failed gate stopped the matrix before launching its capacity command; no subsequent gate or cell was retried. The 11 NXZeM2 rows stay deferred. Paired CCU 500/800 deltas and worst repetitions remain UNMEASURED wherever either required run is missing. The historical per-run contention table retains c1200_w2_r1; a gate-only attempt is not an in-run sample.

### Follow-up admission evidence

P1 was checked by reading crit_ids only. Every five-second poll rechecked own membership, controller/owned nice values, OTHER ≤ ncpu, available memory ≥16384 MB, and the three-consecutive-poll rule. Before the first new run, R=0. Gate ownShare is zero because no run deadline-wrapper tree exists yet; controller priority is checked separately. The sampler and controller PIDs are logged in pids.log. The full TSV also retains sanitized other job IDs/PIDs/nice values and load/memory components. No scheduler state or priority was changed.

| Follow-up gate | result | polls | OTHER min | median | p90 | max | polls ≤ ncpu | own ID polls | nice min/max | priority-kept polls | available MB min | other jobs max | wait s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| c500_w0_r1 | FAIL | 60 | 17.86 | 25.8 | 36.26 | 37.36 | 34/60 | 0/60 | 15 / 15 | 0/60 | 54771.734 | 24 | 300.002 |

c500_w0_r1: own ID was listed on 0/60 polls; all observed own/controller nice values were 15..15; OTHER exceeded ncpu on 43.333% of polls. No sampling errors. Trace: `contention/NXZe_c500_w0_r1_s114260001.tsv`; exact observations: `NX114/runs/c500_w0_r1.gate.json`. Missing enrollment or priority is an admission failure even when load/memory passes.

Per-poll statistics for c500_w0_r1 (UTC; MB=MiB; three-decimal display, raw precision retained; contention median/p90 use the original nearest-rank convention):

| Time UTC | ncpu | load1 | ownShare | R | OTHER | own/controller nice | available MB | own ID | other jobs | gateReady |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2026-11-13T00:48:29.463Z | 30 | 32.55 | 0 | 0 | 32.55 | 15 / 15 | 57162.563 | no | 24 | no |
| 2026-11-13T00:48:34.464Z | 30 | 31.38 | 0 | 0 | 31.38 | 15 / 15 | 57884.797 | no | 24 | no |
| 2026-11-13T00:48:39.473Z | 30 | 32.31 | 0 | 0 | 32.31 | 15 / 15 | 57005.063 | no | 24 | no |
| 2026-11-13T00:48:44.477Z | 30 | 31.49 | 0 | 0 | 31.49 | 15 / 15 | 57531.5 | no | 24 | no |
| 2026-11-13T00:48:49.478Z | 30 | 30.17 | 0 | 0 | 30.17 | 15 / 15 | 57452.609 | no | 24 | no |
| 2026-11-13T00:48:54.490Z | 30 | 32.56 | 0 | 0 | 32.56 | 15 / 15 | 56808.203 | no | 24 | no |
| 2026-11-13T00:48:59.494Z | 30 | 35.15 | 0 | 0 | 35.15 | 15 / 15 | 56338.219 | no | 24 | no |
| 2026-11-13T00:49:04.488Z | 30 | 34.82 | 0 | 0 | 34.82 | 15 / 15 | 57420.016 | no | 24 | no |
| 2026-11-13T00:49:09.491Z | 30 | 35.72 | 0 | 0 | 35.72 | 15 / 15 | 56555.375 | no | 24 | no |
| 2026-11-13T00:49:14.484Z | 30 | 36.46 | 0 | 0 | 36.46 | 15 / 15 | 56657.703 | no | 24 | no |
| 2026-11-13T00:49:19.490Z | 30 | 35.14 | 0 | 0 | 35.14 | 15 / 15 | 55465.219 | no | 24 | no |
| 2026-11-13T00:49:24.479Z | 30 | 36.89 | 0 | 0 | 36.89 | 15 / 15 | 55611.563 | no | 24 | no |
| 2026-11-13T00:49:29.489Z | 30 | 36.26 | 0 | 0 | 36.26 | 15 / 15 | 56701.484 | no | 24 | no |
| 2026-11-13T00:49:34.491Z | 30 | 37.36 | 0 | 0 | 37.36 | 15 / 15 | 56475.219 | no | 22 | no |
| 2026-11-13T00:49:39.504Z | 30 | 36.37 | 0 | 0 | 36.37 | 15 / 15 | 55439.438 | no | 22 | no |
| 2026-11-13T00:49:44.490Z | 30 | 35.3 | 0 | 0 | 35.3 | 15 / 15 | 56073.297 | no | 22 | no |
| 2026-11-13T00:49:49.497Z | 30 | 35.67 | 0 | 0 | 35.67 | 15 / 15 | 56841.703 | no | 22 | no |
| 2026-11-13T00:49:54.498Z | 30 | 36.34 | 0 | 0 | 36.34 | 15 / 15 | 58489.594 | no | 22 | no |
| 2026-11-13T00:49:59.504Z | 30 | 36.87 | 0 | 0 | 36.87 | 15 / 15 | 57997.953 | no | 22 | no |
| 2026-11-13T00:50:04.500Z | 30 | 36.24 | 0 | 0 | 36.24 | 15 / 15 | 57857.75 | no | 22 | no |
| 2026-11-13T00:50:09.500Z | 30 | 35.82 | 0 | 0 | 35.82 | 15 / 15 | 58421 | no | 22 | no |
| 2026-11-13T00:50:14.505Z | 30 | 34.24 | 0 | 0 | 34.24 | 15 / 15 | 56116.781 | no | 22 | no |
| 2026-11-13T00:50:19.506Z | 30 | 33.34 | 0 | 0 | 33.34 | 15 / 15 | 58718.719 | no | 22 | no |
| 2026-11-13T00:50:24.513Z | 30 | 32.27 | 0 | 0 | 32.27 | 15 / 15 | 58243.172 | no | 22 | no |
| 2026-11-13T00:50:29.516Z | 30 | 30.72 | 0 | 0 | 30.72 | 15 / 15 | 58172.5 | no | 22 | no |
| 2026-11-13T00:50:34.520Z | 30 | 30.35 | 0 | 0 | 30.35 | 15 / 15 | 58507.031 | no | 22 | no |
| 2026-11-13T00:50:39.515Z | 30 | 29.04 | 0 | 0 | 29.04 | 15 / 15 | 60069.031 | no | 22 | no |
| 2026-11-13T00:50:44.510Z | 30 | 28.39 | 0 | 0 | 28.39 | 15 / 15 | 58689.797 | no | 22 | no |
| 2026-11-13T00:50:49.513Z | 30 | 27.32 | 0 | 0 | 27.32 | 15 / 15 | 60062.422 | no | 22 | no |
| 2026-11-13T00:50:54.515Z | 30 | 26.65 | 0 | 0 | 26.65 | 15 / 15 | 59580.516 | no | 22 | no |
| 2026-11-13T00:50:59.512Z | 30 | 25.8 | 0 | 0 | 25.8 | 15 / 15 | 59801.25 | no | 22 | no |
| 2026-11-13T00:51:04.536Z | 30 | 25.5 | 0 | 0 | 25.5 | 15 / 15 | 57388.016 | no | 22 | no |
| 2026-11-13T00:51:09.518Z | 30 | 25.21 | 0 | 0 | 25.21 | 15 / 15 | 57981.641 | no | 22 | no |
| 2026-11-13T00:51:14.526Z | 30 | 24.32 | 0 | 0 | 24.32 | 15 / 15 | 59049.203 | no | 22 | no |
| 2026-11-13T00:51:19.523Z | 30 | 23.73 | 0 | 0 | 23.73 | 15 / 15 | 58109.859 | no | 22 | no |
| 2026-11-13T00:51:24.531Z | 30 | 23.19 | 0 | 0 | 23.19 | 15 / 15 | 59729.547 | no | 22 | no |
| 2026-11-13T00:51:29.533Z | 30 | 22.62 | 0 | 0 | 22.62 | 15 / 15 | 58668.344 | no | 22 | no |
| 2026-11-13T00:51:34.534Z | 30 | 22.17 | 0 | 0 | 22.17 | 15 / 15 | 58891.328 | no | 22 | no |
| 2026-11-13T00:51:39.534Z | 30 | 21.91 | 0 | 0 | 21.91 | 15 / 15 | 59107.328 | no | 22 | no |
| 2026-11-13T00:51:44.535Z | 30 | 21.28 | 0 | 0 | 21.28 | 15 / 15 | 58515.922 | no | 22 | no |
| 2026-11-13T00:51:49.539Z | 30 | 21.26 | 0 | 0 | 21.26 | 15 / 15 | 61311.328 | no | 22 | no |
| 2026-11-13T00:51:54.551Z | 30 | 20.75 | 0 | 0 | 20.75 | 15 / 15 | 60350.266 | no | 22 | no |
| 2026-11-13T00:51:59.540Z | 30 | 20.53 | 0 | 0 | 20.53 | 15 / 15 | 58102.719 | no | 22 | no |
| 2026-11-13T00:52:04.541Z | 30 | 20.41 | 0 | 0 | 20.41 | 15 / 15 | 60684.203 | no | 22 | no |
| 2026-11-13T00:52:09.540Z | 30 | 19.98 | 0 | 0 | 19.98 | 15 / 15 | 60761.031 | no | 22 | no |
| 2026-11-13T00:52:14.543Z | 30 | 19.82 | 0 | 0 | 19.82 | 15 / 15 | 60430.563 | no | 22 | no |
| 2026-11-13T00:52:19.548Z | 30 | 19.75 | 0 | 0 | 19.75 | 15 / 15 | 58460.719 | no | 22 | no |
| 2026-11-13T00:52:24.548Z | 30 | 19.29 | 0 | 0 | 19.29 | 15 / 15 | 58415.297 | no | 22 | no |
| 2026-11-13T00:52:29.550Z | 30 | 18.95 | 0 | 0 | 18.95 | 15 / 15 | 60373.766 | no | 22 | no |
| 2026-11-13T00:52:34.549Z | 30 | 18.47 | 0 | 0 | 18.47 | 15 / 15 | 61688.266 | no | 22 | no |
| 2026-11-13T00:52:39.548Z | 30 | 18.11 | 0 | 0 | 18.11 | 15 / 15 | 62023.609 | no | 22 | no |
| 2026-11-13T00:52:44.559Z | 30 | 17.86 | 0 | 0 | 17.86 | 15 / 15 | 58852.656 | no | 22 | no |
| 2026-11-13T00:52:49.556Z | 30 | 18.92 | 0 | 0 | 18.92 | 15 / 15 | 57153.781 | no | 22 | no |
| 2026-11-13T00:52:54.562Z | 30 | 19.16 | 0 | 0 | 19.16 | 15 / 15 | 56698.422 | no | 22 | no |
| 2026-11-13T00:52:59.558Z | 30 | 19.63 | 0 | 0 | 19.63 | 15 / 15 | 56377.703 | no | 22 | no |
| 2026-11-13T00:53:04.563Z | 30 | 20.14 | 0 | 0 | 20.14 | 15 / 15 | 57097.469 | no | 22 | no |
| 2026-11-13T00:53:09.577Z | 30 | 20.05 | 0 | 0 | 20.05 | 15 / 15 | 54868.047 | no | 22 | no |
| 2026-11-13T00:53:14.567Z | 30 | 21.24 | 0 | 0 | 21.24 | 15 / 15 | 55660.125 | no | 22 | no |
| 2026-11-13T00:53:19.570Z | 30 | 22.67 | 0 | 0 | 22.67 | 15 / 15 | 56491.063 | no | 22 | no |
| 2026-11-13T00:53:24.571Z | 30 | 22.29 | 0 | 0 | 22.29 | 15 / 15 | 54771.734 | no | 22 | no |

### Gate redesign proposal (not applied)

First require an orchestrator preflight that confirms the exact job ID is enrolled and its controller tree has reached nice 0 before allocating a measurement window. Nice priority alone does not reserve CPU or make one-minute load fall: NXZeM observed OTHER about 28–45 on 30 CPUs while other jobs were at nice 15. For a future owner-reviewed redesign, separate enrollment/priority and memory prerequisites from contention telemetry, and evaluate interval CPU accounting plus runnable-queue pressure under an orchestrator-reserved CPU budget. Calibrate and approve explicit thresholds with replayed traces before replacing the existing OTHER gate. Until approved, retain P3 unchanged. This job changed no gate, threshold, scheduler or harness, and ran no calibration cells.

### Follow-up validation and limits

A0: native darwin/arm64 uWS load and linked/worktree package-lock identity passed. A1: attachment SHA-256 matched, extraction rejected links/traversal/special files, all 9 input payload hashes passed, and all 13 attachment plus 11 NXZeM source contracts passed on the pinned base. Current source supersedes the stale facts snapshot. No evidence archive was unpacked. REQUIRES_LOG is trusted orchestrator admission; no queue, dependency or final_gate log was read.

A2: the original NXZeM report_check.test.mjs entry file was copied byte-for-byte as the first task file written. Base-red: 27 pass / 1 fail / 0 skip, `NXZeM missing manifest`. Final measurement assertion exit 1: 27 pass / 1 fail / 0 skip; missing raw JSONL c500_w0_r1. The 25 negative controls and two synthetic checker checks passed; synthetic success is not a capacity measurement. Missing raw runs remain a failing assertion, so report_check acceptance has not been achieved. The additional evidence-accounting regression failed on pinned-base report text (exit 1, zero skips). Against the final follow-up report it passes in plain Node and with the repo register (1 pass, 0 fail, 0 skip in each mode).

A4: full=false, 31/1638 selected files; no full suite. The one existing skip is the R0_OV opt-in attached-input/CSV fixture (R0_OV not set); all new checker tests have zero skips. The existing selector's browser tests run headless where their normal paths launch a browser; no browser capacity cell or GPU performance claim is made. Literal selector result:

```text
TEST_SELECT pass=522 fail=7 files=31 ms=405276 skip=1
```

Clean pinned BASE replay reproduces every selected failure identically (7 current / 7 base failures; 4 files). Comparison preserves full error messages, codes, names and source locations, normalizing only CRLF and outer whitespace. BASE HEAD=3932f5666369606dc7423d52d79c21048beb25d9, clean Git status empty, current report and KNOWLEDGE.md restored in finally. These existing failures are base/env under the Mac rule and do not cause this ladder NO-GO.

| File | Current / BASE failures | Classification | Current failure-set SHA-256 |
| --- | --- | --- | --- |
| tests/fix2fu_watchdog.test.mjs | 3 / 3 | base/env | `b66666e7556f90d13c580e726ed8c7f94729fcfa6cceb99ebed7960c869ef74a` |
| tests/net/nx79_road_scope_lifetime.test.mjs | 1 / 1 | base/env | `ed0e7acf2146643af1529fd5de8c124249fd7d9f63387d9bef933054e4e30294` |
| tests/pages/build_pages.test.mjs | 2 / 2 | base/env | `0e5102916d2b23965e411d71f5e8990f416ce13bb994def67c432bdfaaee72f4` |
| tests/v2/i1e_activation.test.mjs | 1 / 1 | base/env | `528caf5d1392852e46cc7081a0825a75016a008252d9b14b33b417580db98ca5` |

The selected browser regression tests/e9_xq_labels.test.mjs ran its real-font atlas check headless and passed. This is an existing functional regression selected by test_select; own evidence gates and capacity collection used no browser. The school files selected their normal Node test paths, not their opt-in GPU acceptance modes.

An earlier diagnostic selected run was invalidated when owned-worker cleanup interrupted NX48 after the failed I1e worker had already exited. Its complete log and ownership/signal proof are retained as diagnostic-test-select-run.log, diagnostic-explanation.json and selection-i1e-cleanup.json. The authoritative selector was rerun; the corrected I1e cleanup captures fixture descendants once and leaves the test worker and later workers untouched. No foreign process was signalled.

In the authoritative selector and pinned-base replay, the selected-test signal guard verifies live ancestry and cwd inside this worktree or this job’s registered output/temp directory immediately before signalling, logs verified target PIDs, and refuses unrelated trees. Existing Linux /proc watchdog failures, if encountered, retain their assertions; only already-failed owned fixtures are cleaned. Exact cleanup and signal audit records are retained. Regression temporary directories are private, allocated outside the checkout/evidence root, ownership-marked and removed by their EXIT trap. HPW_NO_DEPLOY=1 is set.

A5 checks source/Provides, byte-identical report mirror, both explicitly authorized Git paths, unchanged 24-row identities, and added brand findings. The unchanged legacy attachment checker exits 1 with exactly FAIL scope KNOWLEDGE.md and FAIL brands KNOWLEDGE.md: its write set permits only the report and its whole-file brand check flags inherited knowledge text. Follow-up task 6 explicitly authorizes the note. The current scope checker passes for the two authorized paths and compares brand findings against pinned base: zero added findings in either file. No attachment or repo checker was edited. Final command exits and self_review.md provide the authoritative itemized results.

Commands (from the own worktree; inherited Mac compatibility preload preserved; measurement signal guard for A0–A3 and registered regression signal guard for A4):

```bash
export BASE=3932f5666369606dc7423d52d79c21048beb25d9
export OUT=/Users/macstudio/hp-world-work/jobs-out/NXZeMFU
export INPUT="$OUT/NXZe-in"
node "$INPUT/deadline.mjs" 60 node --input-type=module -e "import {loadUws} from './server/src/net/transport.js'; if(!loadUws())throw Error('uws_unavailable'); await import(process.env.INPUT+'/a0.mjs');"
node "$INPUT/deadline.mjs" 60 node "$INPUT/check.mjs" inputs
node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" requires "$BASE"
node "$INPUT/deadline.mjs" 300 node --test --test-concurrency=1 "$OUT/NX114/report_check.test.mjs"
node "$INPUT/deadline.mjs" 120 node "$OUT/NX114/prepare_manifest.mjs"
node "$INPUT/deadline.mjs" 8400 node "$OUT/NX114/run_matrix.mjs"
node "$INPUT/deadline.mjs" 360 node server/bots/v2_scenarios.mjs --ccu "$CCU" --tick-report --v2 1 --net-workers "$WORKERS" --warmup-seconds 30 --seconds 120 --seed "$SEED" --run-id "$RUN_ID" --out "$RUN_OUT"
node "$INPUT/deadline.mjs" 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base "$BASE" --json --no-cache
node "$INPUT/deadline.mjs" 1200 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base "$BASE" --run --no-cache
node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" final "$BASE"
node "$INPUT/deadline.mjs" 60 node --test "$OUT/NX114/followup_report.test.mjs"
node "$INPUT/deadline.mjs" 60 node --import ./tests/net/register.mjs --test "$OUT/NX114/followup_report.test.mjs"
```

The A3 template above is predeclared only; a failed gate launches no capacity command. __hp.tier=null; __hp.gpu='not applicable: server CPU, no browser'. This is a shared Mac native CPU ladder with colocated PGlite/bots, without extrapolation to production, four-CPU systems, home servers, phones or GPU capacity.

| Follow-up evidence relative to NX114 | SHA-256 |
| --- | --- |
| report_check.test.mjs | `48d6b666940735aa2f944dd712498fa55ee3b042c675e4453aba9c468143940c` |
| report_check.mjs | `f2e73078e35bf7379ac72e334f298713c087f47032718b14f3381318bea2b552` |
| followup_report.test.mjs | `a39e5adcf2cad7de7b3632285a88a3526cae3d44585084d0dd5439b9a94445b1` |
| prepare_manifest.mjs | `c88523f9730692e782b1efdfa0d5cbdd908862118e40628c85a9ef9c04b7cf65` |
| run_matrix.mjs | `54ea32b8c18001334d4c1385c05348dfb7d78ecacc811e0de4fb1d7c7b305e1d` |
| signal_guard.mjs | `77a3ab47ffe6106c207d8d744724f8b72fcd557a062556be5066828618d37789` |
| signal_guard_regression.mjs | `37cbc94786c2047a7473bfb4be057926cff9b43b941111a865cb1ef3a72859c9` |
| run_selection.mjs | `381edb4898dea6ef03edf043afcb6a6e7fc1231ca6b438272c21fc2eb260915a` |
| replay_selected.mjs | `be04b9da382a92868892c7838befb6b5e245f390f27ba108966272ee9636a3f2` |
| failure_reporter.mjs | `9691d56212dcb6d741aea7d636d8113200122dc5e3146287494b01c147c5e054` |
| compare_selected.mjs | `5b94b133fd993abd8508f4333b387d947b372a823d1bcc4371cb1897de3d3045` |
| check_gate_trace.mjs | `acedcab184799382cd0576a264e60af2f602891e0928f31dc958fb35d0a4af60` |
| check_followup_scope.mjs | `1888d7bf40a2dd9d031eb059ba4d7198d0a557cab07488a6658f4e7562d3e272` |
| make_self_review.mjs | `f9af11ebbb7b2dc0b65a67afb232fde2d057b89b961a43ee522f2d4823395e5a` |
| with_regression_temp.sh | `8b9559d10e13aa97d346d591122887db2feba9276806020c9ba45dbb484c5cf5` |
| build_followup_report.mjs | `53729ce7bd9da81d39d05ed3af19d221c2923339a38aed30c4b91f40f6d5a94f` |
| manifest.json | `962791d354107b89dad8828f89b9dd22a535c3c82df60c527832987d86234a51` |
| matrix-state.json | `4d6640476412eacb7ab4ea4be23e2cd42189382a90807dd2647f4a77b407f5cd` |
| retained-resource-check.json | `576d6c47f8e0d7cb09a815963ccd56e9ee3b961c394bb7d4c6783dfcc6ea07b7` |
| ../sample.mjs | `765be0a428297e7a73d3b808957ffa5d99ead807723db941ee4184813c96e7a9` |
| ../requires.json | `76b183ad8c2f408643459c98303cd596d0b237153d364f58fc12dba505c320fe` |
| ../selection.json | `0ee890eb8e3b382e0a5247c6d650a6b2df9f4dee49d99045b3bb48ae36995342` |
| ../test-select-run.log | `b866c0fd3ffd1d2435c660f5256e011fbfae12c88249ff4e7b6393f98292261a` |
| ../selected-failure-comparison.json | `b38700aeee64940f729deeea90199d06bd9e9aa9a9c944313024f59a579ead7b` |

Lesson: exact scheduler enrollment is a prerequisite for CPU-priority measurements. Keep gate traces and distinguish failed admission from tick performance. Never turn an unstarted row into an accepted result or remove a required measurement assertion to make validation green.

STATUS: NO-GO: contention admission
