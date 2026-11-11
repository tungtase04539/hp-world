# NX115 crash and restart drill

Dispatch base: `ad37da55eb9216e1214e1d3bed643e2f106bee81`, branch `mac/NXZf`. Evidence root: `/Users/macstudio/hp-world-work/jobs-out/NXZf` (`OUT` below). Source implementation and this report are the complete Git write set.

## Inputs and authority

The attachment SHA-256 is `ef7a653df1461cfb76253d3b6e90d164f80151b28caafce3ad1c688f528c6ec0`. Extraction rejected links, nonregular members and traversal, and wrote only the supplied input tar to `OUT/input`. No evidence archive was extracted. The 7 MANIFEST entries pass A1. All 17 facts.json source hashes match dispatch. Two numbered ranges include a trailing line beyond EOF; current symbols and all source contracts pass. See `source-recheck.json`, `a1-inputs.log` and `a1-requires.log`.

Reviewed authority: `CLAUDE.md`, relevant I1g guidance in `KNOWLEDGE.md`, `facts.json` including captureRecipe, `owner-excerpts.md`, and `plan-stub.md`. Binding APPROACH_NXZ and the task override the historical lane and injection proposal. I1g dependency/log admission is the trusted dispatcher precheck specified in the job; the supplied checker has no requiresLog entries. No live dependency, queue or admission-log controls were accessed or edited.

## Implementation and evidence boundaries

`runCrashDrill(options)` is import-safe. Public options are `outDir`, `actors`, `crashes`, `seed`, `workers`, `signal`, and `selfTest`. It requires a new absolute directory outside the repository, rejects existing directories, symlinks and unknown/remote DB options, and owns one forked child at a time. Four asynchronous admission lanes are the maximum. Smaller route runs return `NO-GO: acceptance_scale`; only 300 actors and ten completed owned kills can certify a measured drill.

The private IPC worker requires the guarded CLI flag and an IPC parent. It boots the normal FEATURES with the prescribed disk testConfig and v2 enabled, checks whenI1Ready and every I1_FEATURES.provides, and places capture lifetime before other stop-hook owners. Producers drain, capture closes, then the database closes. Saved capture failures propagate despite app.stop's hook-error handling. Every restart waits for child exit and reopens the same `db` directory; the fingerprint binds its path digest, device/inode and PG_VERSION digest. Reopen failure is an environment NO-GO. There is no memory fallback, reseeding, file removal or database repair.

Before capture, each adult account receives the existing idempotent 150,000 start grant plus a bounded 1,500,000 setup credit using the existing start_money source. Music XP is zero, level one, rank hoc_viec. Each account rents a room through the real home route. These operations precede the capture baseline. Subsequent work uses real HTTP routes and normal wallets, ranks, timing and caps. The musician planner reads public offer.task stimuli and completion, samples actual control times, then validates the resulting events through musicianPlugin.score before submitting finish. The seeded controller schedules orchestration; production task seeds and spawn RNG retain their normal randomness.

Every actor completes a purchase before the first kill. Two musicians per cycle perform native four-minute shifts while purchases rotate across connected actors. Seeded kill windows cover a request in flight, a confirmed reply with another request in flight, and concurrent replay. Recorded in-flight counts describe the parent's observation; they do not prove a precise WAL instruction boundary. Only the owned child PID receives the drill's SIGKILL. Ambiguous requests retain the same body and idempotency key in parent RAM.

`verifyCrashLedger({db,parent,journal,kills,expectedActors,expectedCrashes,...})` requires a read-only owned-worker snapshot adapter plus the parent's request/opening maps. It checks committed receipt history independently of capture totals. A `recovering:true` invocation checks durability immediately after reopening, before retries can recreate missing acknowledged work. The final complete audit requires every attempted monetary operation to resolve.

The audit joins job4 task outcomes to job4_wage entries by account, exact job4 task key, source and signed amount. Furniture amounts derive from successive durable receipt inventory outcomes and the unchanged authored price table, then join the exact v2home buyf key and furniture_buy debit. It compares acknowledged result fingerprints, replay outcomes, persisted home inventory, each wallet balance/version step, opening plus delta, daily cost receipts, till transfers and passive day counters. Unfinished tasks cannot have wages. Optional collect, eat and ride workloads are absent. Unknown effects, missing or duplicate effects, changed/lost acknowledgments and incomplete crash counts fail closed.

Parent journal and summaries use stable per-parent HMAC pseudonyms. Authentication, task/account IDs and in-flight keys remain in RAM. Capture segments retain their own fresh run IDs, independent HMAC keys and baselines. Killed segments stay CRASHED/incomplete with no stop record. The final healthy segment must have one stop and all actor reconciliations. All rows pass the I1g parser; logs are never rewritten, appended or resumed. Segment exclusions are reconciled against full history, including commits without a log row.

Engineering bounds: 90 s startup/stop IPC, 60 s normal IPC, 15 s HTTP, 600 s music cycle, 6,900 s run; owned-worker cleanup has 10/5/5 s stages and each socket closes within 3 s across at most four lanes. Audit bounds are 50,000 aggregate rows, 32 MiB snapshots and individual captures, 16 MiB parent journal, 4 MiB summaries, and the I1g per-line limit. HTTP/IPC sockets and timers close in finally paths. Raw databases remain private outside Git and any evidence index/archive; no database dump is produced.

Identity schemes are the supplied nxz_source_v1 and nxz_config_v1. Source hashing uses path-sorted tracked server/src, js/shared and content bytes with path/NUL/byte-length/NUL framing. Config hashing canonicalizes publicConfig, excludes secret/port fields and normalizes the run/DB path while retaining disk mode. The own controller and I1g capture harness have separate SHA-256 digests.

## Validation record

The external regression was written first at `OUT/nx115_crash_drill.test.mjs`; SHA-256 `53cc8e533de391ae2d3a650fc377f872527ccb67725de8df964612f3bacb8967`. On untouched BASE it exits one solely for the absent owned module (`base-red.tap`, `base-red-meta.json`). The same file tests both exports/regexes, import and ownership behavior, all disk failure controls, real HTTP/WS routes, kill/reopen/replay, capture lifetimes and privacy. Final-source A2 passes 4/4, with zero skips or TODOs (`a2-regression-validated.tap`, exit 0). Controller SHA-256 is `e97c331ee8264f8dfab75b5c1789f65db9f844ec47269ccef123307eecd5bd7b`; `a2-validated-meta.json` binds it to the unchanged external test.

Self-test uses nine separate on-disk server fixtures. The orphan writer commits a production furniture ledger effect without a durable home receipt, stops at a fixture-only barrier, and is hard-killed before reopening. Other explicit fixture SQL corruptions cover inconsistent amount, duplicate/missing effect and negative balance. Journal corruption/truncation uses separate corrupted copies, retaining originals. Incomplete crash count is independently rejected. The healthy real-route hard-kill control passes. No production function is monkeypatched and no ambient injection mechanism exists. `a3-negative-validated.log` exits zero on the measured source with healthy GO and all eight expected NO-GOs.

Retained development failures: `negative/healthy` exposed an incorrect assumption that WELCOME had already granted start money; setup now establishes that existing idempotent grant before baseline. `a2-regression-v1.tap` exposed an LCG low-bit/counter correlation that concentrated purchases on one wallet until funds were exhausted; the controller now rotates fairly. `drill/` stopped with 100 registered accounts because the nickname filter classified a generated three-digit suffix as personal information; admission now uses the normal generic name and discriminator mechanism. The parent intentionally stopped `drill-final/`, `drill-measured/` and `drill-accepted/` while tightening interim metadata, rotating-token concurrency and wire client timestamps. Their incomplete results remain NO-GO. Interim unlogged counts now stay null until capture rows are parsed; refresh is serialized per actor and completed before kill windows; STATE carries its normal monotonic 16-bit clock at the one-second cadence. No failed directory was reused or deleted.

Commands run from the repository root, with pipefail, tee and retained exit files. INPUT is `OUT/input/NXZf-in`; BASE is the dispatch SHA above. The selected runs use separate TMPDIR directories inside OUT. Base comparisons use an isolated detached checkout at `OUT/base-checkout`, the same native dependencies, and the complete named test files. No checkout reset was used.

```bash
node "$INPUT/deadline.mjs" 60 node "$INPUT/check.mjs" inputs
node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" requires "$BASE"
node "$INPUT/deadline.mjs" 900 node --test --test-concurrency=1 "$OUT/nx115_crash_drill.test.mjs"
node "$INPUT/deadline.mjs" 300 node server/scripts/crash_drill.mjs --self-test --out-dir "$OUT/negative-validated"
node "$INPUT/deadline.mjs" 7200 node server/scripts/crash_drill.mjs --actors 300 --crashes 10 --seed 115 --out-dir "$OUT/drill-validated"
node "$INPUT/deadline.mjs" 180 node "$INPUT/test_select.mjs" --base "$BASE" --json --no-cache
node "$INPUT/deadline.mjs" 1800 node "$INPUT/test_select.mjs" --base "$BASE" --run --no-cache
node "$INPUT/deadline.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base "$BASE" --run --no-cache
node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" final "$BASE"
```

Exact inherited-test comparisons used `node --test --test-concurrency=1` with the same reporter/preload mode as selection: `--import ./tests/net/register.mjs tests/v2/i1e_activation.test.mjs` (240 s deadline) and `tests/pages/build_pages.test.mjs` (900 s deadline), on both BASE and candidate. Full stdout/stderr, exits and structured failures are `base-i1e.*`, `final-i1e.*`, `base-pages.*`, `final-pages.*`. Process cleanup evidence is in `fixture-cleanup-*.json`; its Linux-only assertion remains a failure. Deployment-related selected tests use dry runs and the repository's account-free stub; no real deployment or account authentication ran.

The mandated primer and staged test selectors have identical SHA-256 `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`. Initial selection is full=false, 22/1313 files, exactly the two owned changed paths. The staged selected run completed: `TEST_SELECT pass=269 fail=3 files=22 ms=845738 skip=1`. The I1e process-cleanup failure is identical on BASE and candidate (10 pass / 1 fail on each): ENOENT while scanning /proc. Both fixture PIDs and their descendants were verified by command, parent, start time and native cwd before external cleanup; the failing assertions remain unchanged. The two release-plan guard failures are also identical in bounded full-file BASE/candidate comparisons (30 pass / 2 fail on each). `i1e-base-env.json` and `pages-base-env.json` retain exact structured failure comparisons; no shared source, assertion or allowlist was repaired. The mandated primer run also completed: `TEST_SELECT pass=269 fail=3 files=22 ms=454583 skip=1`. All three failures are classified **base/env** under the binding Mac test rule. The one skip is the existing opt-in R0 attachment check, not an NX115 check. The NX115 regression, controls and measured drill have no skip. No full suite, browser, GPU, deployment or push is part of this job.

## Measured result and final gates

The measured drill passed with exit 0, from **2026-11-11 11:20:07.921 UTC** to **12:00:58.448 UTC** (40 min 50.516 s). Start was T+61.5 minutes, before T+150. All 300 actors connected and completed an initial purchase before the first kill. All ten owned SIGKILL exits, same-DB reopens, 300-actor reconnects, pre-replay durability audits and completed-cycle audits passed. Kill windows comprise four transaction, three reply and three replay cycles.

The full database has **3,323 wallet rows**: 600 opening rows plus **2,723 unique completed operations** (20 job outcomes and 2,703 furniture receipts). Parent acknowledgments number 2,730; repeated attempts number 36, including 33 post-restart replays. Orphan, duplicate, missing, lost/changed-acknowledgment and negative-balance counts are all **zero**. Till, passive-credit/day, cost-day and service-transfer row counts are zero for this scoped workload.

Exact aggregate check, derived from durable operation outcomes and all 300 final reconciliation balances:

```text
495,000,000 opening + 326,869 job wages - 27,030,000 furniture debits
= 468,296,869 closing balance
```

All 5,982 capture rows (5,780,007 bytes) parsed. Ten segments are CRASHED with zero stop rows; the healthy final segment has one stop and 300 successful reconciliations. Captures contain 2,716 wallet effects. The independent full-history audit recovers the **7 committed effects absent from capture rows**, with per-segment counts `[0,1,0,0,1,0,1,3,0,1,0]`. The final healthy segment has no unlogged commit. The parent journal has 5,520 rows / 2,011,314 bytes, SHA-256 `5dca592772ab27ee8ee1492e72fdaedc3e40aa6cc8161142ef1dc1ccad43f0ef`.

The controller sent 712,500 STATE messages; minimum observed spacing was 1,000.00025 ms. It used four controller lanes and performed 600 normal token refreshes. Native environment: darwin/arm64, Node v24.22.2, 96 GiB physical RAM; the exact CPU model is in `measured_metrics.json`. These are consistency observations, not capacity or GPU measurements.

Identity and same-DB evidence:

| Field | SHA-256 |
|---|---|
| Source (875 tracked Git blobs, independently rechecked against working bytes) | `5299789e2a5811671b01e626504e08efc4c44169d4019a4818dbd4d6d26d2cff` |
| Canonical public config | `0bca630218f133cb74578de7c681688675fdf2f1b23efc4fba40d061ef4c778e` |
| Controller | `e97c331ee8264f8dfab75b5c1789f65db9f844ec47269ccef123307eecd5bd7b` |
| I1g default capture harness | `3e2ee5ab6391676b8dcb815b5d4c3fd4d225802aaf219f908c70796071094569` |
| Database fingerprint, unchanged at all ten reopens | `64884048cfe0c7b67e71d5cfecd95cca0a4cc29d4bc103393677c2a70176ee3d` |

Owned kill/restart record (times UTC on 2026-11-11; every exit signal is SIGKILL and every same-DB check is true). Before/after are completed operations around that crash; raw millisecond durations and reconnect/replay audits remain in the cycle summaries.

| Cycle | Window | Owned PID | Kill sent | Child exit | Restart ready | Replays | Completed before/after |
|---:|---|---:|---|---|---|---:|---|
| 1 | transaction | 70049 | 11:24:17.196 | 11:24:17.225 | 11:24:18.466 | 3 | 539 / 4 |
| 2 | reply | 15625 | 11:28:21.212 | 11:28:21.242 | 11:28:22.516 | 4 | 244 / 5 |
| 3 | replay | 19483 | 11:32:26.106 | 11:32:26.149 | 11:32:27.288 | 3 | 244 / 4 |
| 4 | transaction | 26350 | 11:36:30.026 | 11:36:30.063 | 11:36:31.341 | 3 | 242 / 4 |
| 5 | reply | 99435 | 11:40:34.988 | 11:40:35.016 | 11:40:36.126 | 4 | 243 / 5 |
| 6 | replay | 82754 | 11:44:38.694 | 11:44:38.722 | 11:44:39.709 | 3 | 242 / 4 |
| 7 | transaction | 51357 | 11:48:42.326 | 11:48:42.346 | 11:48:43.293 | 3 | 241 / 4 |
| 8 | reply | 81108 | 11:52:46.116 | 11:52:46.148 | 11:52:47.175 | 4 | 243 / 5 |
| 9 | replay | 23725 | 11:56:50.132 | 11:56:50.159 | 11:56:51.188 | 3 | 243 / 4 |
| 10 | transaction | 78453 | 12:00:54.377 | 12:00:54.411 | 12:00:55.406 | 3 | 242 / 4 |

`measured_metrics.json`, `source_digest_recheck.json`, `drill-validated/nx115_summary.json`, all cycle/recovery summaries and the unchanged raw captures retain the exact evidence. Both selected runs and all bounded baseline comparisons are complete. Final requires/provides, changed/untracked scope and unchanged scanners validate the two owned paths. The final selection remains full=false with the same 22 files. `a5-final.log`, `a4-selection-post-report.json`, `evidence-index.json` and `self_review.md` retain the final checks; `commit.txt` records the local commit. The native report copy is `OUT/NXZf_REPORT.md`.

This experiment can establish only owned process-SIGKILL consistency on local native PGlite. Power loss, filesystem/device failure, remote PostgreSQL durability, home-server capacity and GPU behavior remain unmeasured.

Append-ready lessons: establish all fixture grants before capture, preserve real task timing and normal wire timestamps, rotate actors fairly, use the normal nickname/discriminator path, serialize token rotation before kill windows, and audit acknowledged state before replay. Keep killed logs intact and reconcile full durable history separately from capture segments. Use native PID inspection for environment-only fixture cleanup; retain its original failing assertion.

STATUS: GO
