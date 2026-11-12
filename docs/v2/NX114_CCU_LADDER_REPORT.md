# NX114 CPU CCU ladder: quiet-host admission blocked

NX114_CCU_LADDER_V1

The required quiet-host release condition failed before the first capacity cell. No capacity harness invocation was made. All 24 required runs are UNMEASURED, including the mandatory first resource-fit run at 1200 CCU / 2 workers / repetition 1. The observed safe envelope is UNMEASURED. This is an admission finding; resource fit, OOM behavior and tick performance have no measured verdict.

Source and pinned comparison base: `8b21327d67f9d22eee02e0db5352da329c95810f`; own branch: `mac/NXZe`. HEAD was captured before edits and source stayed at this commit during all admission checks. The local noibo ref was not used. Evidence root: `/Users/macstudio/hp-world-work/jobs-out/NXZe/NX114`; input root: `/Users/macstudio/hp-world-work/jobs-out/NXZe/NXZe-in`.

The job started at 2026-11-12T18:01:46Z; hard stop 2026-11-12T21:21:46Z; matrix stop 2026-11-12T20:50:46Z. The 25-minute setup bound and 31-minute final-validation reserve were preserved by refusing collection at the quiet-host gate. Capacity cells started: 0; serial matrix time: 0; retries: 0.

## Host observations and blocker

Process snapshots use ps PID/PPID/process-group/RSS/executable name and lsof cwd metadata, without command arguments or environment values. The NXZe controller, its ancestry and its own processes are excluded from other jobs. These are running processes associated with job working directories, including resident processes; CPU load is recorded separately and is not inferred from process count.

| Phase | UTC timestamp | Other processes | Other job IDs | vm.loadavg |
|---|---|---:|---:|---|
| preflight | 2026-11-12T18:07:23.809Z | 230 | 65 | { 34.89 32.89 32.85 } |
| manifest | 2026-11-12T18:09:10.629Z | 241 | 65 | { 38.40 34.36 33.41 } |
| runner | 2026-11-12T18:09:10.956Z | 240 | 65 | { 38.40 34.36 33.41 } |
| final | 2026-11-12T18:25:01.602Z | 244 | 63 | { 39.20 40.74 37.43 } |

All observed other IDs/PIDs/PPIDs and phase membership are retained in `other-jobs.json` (328 distinct PID/job records), with full sanitized snapshots in the files above. IDs: GBRc, GBRg, I1soakM, NPCM10, NPCM4, NPCM5, NPCM7, NPCM7FU, NPCM7FUFU, NPCM8F, NQ00, NQ05, NQ06, NQ07, NQ08, NQ09, NQ10, NQ19, NX198, NX209, NX211F, NX212, NX214, NX215, NX222, NX227, NX231, NX232, NX235, NX237, NX240, NX241, NX242, NX244, NX245, NX248, NX249, NX250, NX251, NX252, NX253, NX256, NX258, NX259, NX260, NX274, NX275, NX278, NX280, NX282, NX294, NX295, NX296, NX297F, NX302, NX303, NX306, NX308, NX309, NX311, NX312, NX313, NXMbF, NXXb, NYBc, NYBd, XB10bK.

The orchestrator owns pause/drain/resume. This job made no scheduler changes and did not signal, stop or clean up another job. The prepared runner independently refused collection with exit 2 and `host not quiet: quiet-host release condition failed before first cell`. A0 or synthetic checker success does not satisfy the quiet-host condition. Starting a capacity run while these processes are present would violate TASK 2 and would not provide quiet-host acceptance.

## Native and source identities

A0 PASS (exit 0): loadUws() returned a native binding; Node v24.22.2, ABI 137, darwin/arm64. Linked server/node_modules realpath: `/Users/macstudio/hp-world/server/node_modules`. Worktree and linked package-lock SHA-256 both equal `938a8ec2efccbbc4cf0b82a9e1dadc1761c43119f146d91567381a2ae770eb34`. No dependencies were installed, downloaded or changed.

Loaded native dependency: uWS 20.71.0, `uws_darwin_arm64_137.node`, SHA-256 `6161bf8f0f80b8bd6338a5b1954991e67c01ee9f41ff93006a015e15d8d51815`. The entrypoint and loaded require-cache binary identities are retained in native-binding.json. Loading the binding does not establish a capacity boot or real-worker run.

Hardware: Mac Studio M5 Ultra, model Mac17,15, 30 logical / 30 physical cores, 103079215104 bytes physical memory, Darwin 27.2.0. Available RAM estimate at manifest capture: 54896787456 bytes, computed from vm_stat free + inactive + speculative pages × 16384 bytes/page; compressed pages are excluded. The preflight estimate was 52884553728 bytes. Exact CPU model and full sysctl/vm_stat outputs are retained in manifest.json and host-preflight.json.

cgroup: not applicable (darwin native). Intended measurement: Mac Studio M5 Ultra native CPU, PGlite and bots colocated, no renderer. `__hp.tier=null`; `__hp.gpu='not applicable: server CPU, no browser'`. Capacity process-tree RSS, capture overhead and per-run before/during/after snapshots are UNMEASURED because no run started. There is no production, 4-CPU, home-server, phone or GPU capacity claim.

| Identity | SHA-256 |
|---|---|
| Harness bytes | 95bbcbd71bfca18fbfad466870ddbbd0f49ae54300f02b6606210a617422e8da |
| Aggregate source identity, harness algorithm | 36b3386544c8da84963aa8db528302fa4792b54c6e53f68f3933e5bc07d95d55 |
| serverSrc | d593e145f9f79b7e89c9dda3fd3d36e5525572c64fa2f6391c501a892a8d970e |
| shared | 841c654fcb7f76e3f430f04a7fd7050675944130097a24d5e88c3477cdc27575 |
| clientRules | b96bbd4bbba63be369919903ab39681e9a65751487038324d4decdf76d46b8d5 |
| content | f2caced85da2981fab57973e8708aebf5d6e03376aab391e6a891e8fe76b0c95 |
| legacyBots | 5a04d11ed60d80b5a7c1d89abfa60f2974c41d1f92019fd27df236945ec8ebbf |
| dependencyLock | 938a8ec2efccbbc4cf0b82a9e1dadc1761c43119f146d91567381a2ae770eb34 |
| bootstrap | 07d9ce2b2655df50f4a4e040a378e8c25affccb9895a8007da781bd276edf9c2 |
| Intended config projection, workers 0 | 306ec4ea7ea60c8e1e0cfa0a10b3d3875fc6613c3b910fd7232066267a1b5fcf |
| Intended config projection, workers 2 | 72a4a29773d676dc674335b0789de650b5a90be1b5687f8d95b5aa1584b8d71c |

Config identities are computed before collection using the unchanged harness public-config projection and its exact test configuration, with ephemeral secret values excluded. They are intended identities, not observed boot or worker evidence. Requested workers/transport do not establish effective workers/transport. No producer .workers.json, observed /healthz, owned boot endpoint/sourceSha, run config/source identity, terminal stop or reconciliation exists for any cell.

The attachment SHA-256 is `f49bcafd3432258ed1926f6c2f7b5e3598805243f7848f2c673027b85ec74e14`. Traversal, links and special members were rejected before extracting regular files to the job output directory under a 60-second deadline; MANIFEST.json verified 9/9 member hashes (A1 inputs exit 0). An initial Python extractall API mismatch extracted no members; validated manual regular-file extraction then succeeded. No evidence.tar.gz was present or unpacked. CLAUDE.md, relevant KNOWLEDGE.md I1g/native/harness notes, all facts.json records, owner-excerpts.md and the task spec were read. Facts snapshot 650d82970c16fa174c973dec3b5bd1255a3d68ce is older than the pinned source; current source wins. `facts-source-review.json` retains each excerpt source/hash comparison.

A1 REQUIRES/REQUIRES_NOT: all 13 source gates PASS (exit 0). The NYFb worker-proof/CLI/sidecar contract is present in the pinned current source. REQUIRES_LOG gates are trusted-admission responsibility; this job did not inspect or alter shared logs. Activities, Board API v1, fishing/kite holds and owner decisions are unchanged.

## Required 24-run matrix

Every row is predeclared in immutable manifest.json with unique runId, seed and output path. Execution order starts with c1200_w2_r1 and then the remaining rows in the order shown. Every requested run retains warmup 30 s after full admission, measured 120 s, --v2 1, --tick-report and a 360 s outer deadline. The aggregate ceiling remains 144 minutes. No smaller ladder or substitute repetition was run.

| Order | CCU | Workers | Rep | Seed | Run ID | Status | Effective CCU/workers/transport | Samples / p50 / p95 / p99 / max / raw SHA-256 |
|---:|---:|---:|---:|---:|---|---|---|---|
| 1 | 1200 | 2 | 1 | 114260000 | NXZe_c1200_w2_r1_s114260000 | UNMEASURED | null / null / null | UNMEASURED |
| 2 | 500 | 0 | 1 | 114260001 | NXZe_c500_w0_r1_s114260001 | UNMEASURED | null / null / null | UNMEASURED |
| 3 | 500 | 0 | 2 | 114260002 | NXZe_c500_w0_r2_s114260002 | UNMEASURED | null / null / null | UNMEASURED |
| 4 | 500 | 0 | 3 | 114260003 | NXZe_c500_w0_r3_s114260003 | UNMEASURED | null / null / null | UNMEASURED |
| 5 | 500 | 2 | 1 | 114260004 | NXZe_c500_w2_r1_s114260004 | UNMEASURED | null / null / null | UNMEASURED |
| 6 | 500 | 2 | 2 | 114260005 | NXZe_c500_w2_r2_s114260005 | UNMEASURED | null / null / null | UNMEASURED |
| 7 | 500 | 2 | 3 | 114260006 | NXZe_c500_w2_r3_s114260006 | UNMEASURED | null / null / null | UNMEASURED |
| 8 | 800 | 0 | 1 | 114260007 | NXZe_c800_w0_r1_s114260007 | UNMEASURED | null / null / null | UNMEASURED |
| 9 | 800 | 0 | 2 | 114260008 | NXZe_c800_w0_r2_s114260008 | UNMEASURED | null / null / null | UNMEASURED |
| 10 | 800 | 0 | 3 | 114260009 | NXZe_c800_w0_r3_s114260009 | UNMEASURED | null / null / null | UNMEASURED |
| 11 | 800 | 2 | 1 | 114260010 | NXZe_c800_w2_r1_s114260010 | UNMEASURED | null / null / null | UNMEASURED |
| 12 | 800 | 2 | 2 | 114260011 | NXZe_c800_w2_r2_s114260011 | UNMEASURED | null / null / null | UNMEASURED |
| 13 | 800 | 2 | 3 | 114260012 | NXZe_c800_w2_r3_s114260012 | UNMEASURED | null / null / null | UNMEASURED |
| 14 | 1000 | 0 | 1 | 114260013 | NXZe_c1000_w0_r1_s114260013 | UNMEASURED | null / null / null | UNMEASURED |
| 15 | 1000 | 0 | 2 | 114260014 | NXZe_c1000_w0_r2_s114260014 | UNMEASURED | null / null / null | UNMEASURED |
| 16 | 1000 | 0 | 3 | 114260015 | NXZe_c1000_w0_r3_s114260015 | UNMEASURED | null / null / null | UNMEASURED |
| 17 | 1000 | 2 | 1 | 114260016 | NXZe_c1000_w2_r1_s114260016 | UNMEASURED | null / null / null | UNMEASURED |
| 18 | 1000 | 2 | 2 | 114260017 | NXZe_c1000_w2_r2_s114260017 | UNMEASURED | null / null / null | UNMEASURED |
| 19 | 1000 | 2 | 3 | 114260018 | NXZe_c1000_w2_r3_s114260018 | UNMEASURED | null / null / null | UNMEASURED |
| 20 | 1200 | 0 | 1 | 114260019 | NXZe_c1200_w0_r1_s114260019 | UNMEASURED | null / null / null | UNMEASURED |
| 21 | 1200 | 0 | 2 | 114260020 | NXZe_c1200_w0_r2_s114260020 | UNMEASURED | null / null / null | UNMEASURED |
| 22 | 1200 | 0 | 3 | 114260021 | NXZe_c1200_w0_r3_s114260021 | UNMEASURED | null / null / null | UNMEASURED |
| 23 | 1200 | 2 | 2 | 114260022 | NXZe_c1200_w2_r2_s114260022 | UNMEASURED | null / null / null | UNMEASURED |
| 24 | 1200 | 2 | 3 | 114260023 | NXZe_c1200_w2_r3_s114260023 | UNMEASURED | null / null / null | UNMEASURED |

All missing raw JSONL, stdout/stderr/exit, producer worker sidecar, samples, admission, clean shutdown and independent reconciliation remain explicit missing capacity evidence. The preflight runner-gate exit is not a capacity-run exit. Requested transport is uws for both worker counts; observed transport is null for every row. No raw-output hash is fabricated for an unstarted run.

| CCU | Workers | Repetitions measured | Worst run / p99 / observed safe envelope |
|---:|---:|---|---|
| 500 | 0 | 0 / 3 | UNMEASURED |
| 500 | 2 | 0 / 3 | UNMEASURED |
| 800 | 0 | 0 / 3 | UNMEASURED |
| 800 | 2 | 0 / 3 | UNMEASURED |
| 1000 | 0 | 0 / 3 | UNMEASURED |
| 1000 | 2 | 0 / 3 | UNMEASURED |
| 1200 | 0 | 0 / 3 | UNMEASURED |
| 1200 | 2 | 0 / 3 | UNMEASURED |

The unchanged acceptance requires each required run to have p99 < 25 ms (equality fails), every actor connected, zero server/bot/decode/connect errors, complete raw tick samples, nonaborted terminal stop and independently reconciled committed receipts. Quantiles must use nearest rank over all concatenated actual measured tick.samples, never averages of batch percentiles. A failing measured run would retain NO-GO. No performance sample was collected here.

## Checker and selected validation

report_check.test.mjs was the first runner/checker file written. The initial capture had 28 passing checks and the required evidence assertion failed on missing manifest; it is retained as base-red-initial.tap. The final checker was replayed on the exact clean pinned base (HEAD 8b21327d67f9d22eee02e0db5352da329c95810f, no tracked or untracked changes, report temporarily preserved outside the checkout): 30 pass / 1 fail, exit 1, missing mandatory raw matrix and report. base-red.tap and base-replay.json retain this fails-on-base proof and checker/test hashes. The checker still requires the real 24-run evidence and STATUS: GO; it is not relaxed to accept this NO-GO report.

Negative controls exit: 0. Controls cover missing cell/run/sample/source/config/hardware/dependency identity, duplicate run and row, effective worker/health mismatch, deliberate ws fallback, wrong owned boot/source, wrong effective CCU/incomplete admission, aborted or missing terminal stop, empty ticks, p99 equality, errors, missing/false independent reconciliation, unclean exit, missing host snapshots and observed overlap. Unequal tick-batch controls verify concatenation and nearest-rank quantiles. Synthetic fixtures are checker validation only and are not capacity measurements.

Final A2: exit 1; 30 pass / 1 fail / 0 skip. The required raw-matrix assertion fails because the first mandatory run has no raw JSONL; the remaining controls pass. See final.tap. This is the expected evidence failure and preserves NO-GO.

A4 selection: full=false, 24/1560 test files; selection exit 0, run exit 1. Literal footer:

```text
TEST_SELECT pass=433 fail=5 files=24 ms=424266 skip=1
```

All five selected failures reproduce with byte-identical assertion messages (after removing reporter indentation and outer whitespace) on the clean pinned base: base/env. NX79 is the owned-signal guard refusing orphan cleanup; G16a/NX46 are unchanged art.json generator mismatches; two page-build cases have unchanged source-context/build-closure errors. These base/env failures are not the capacity NO-GO reason. The one skip is the existing R0_OV opt-in fixture.

Only failed selected files were replayed on the clean pinned source in this same native checkout. The report was preserved under the job output and restored in finally. Baseline command arguments, TAP, structured failures and exits are retained as base-selected-*-command.json/.tap/.json and base-replay.json. Synthetic fixture work uses this job output TMPDIR. HPW_NO_DEPLOY=1 denies live publishing; fixture dry runs do not deploy.

| Selected failure | Classification | Identical assertion message SHA-256, current and clean base |
|---|---|---|
| tests/net/nx79_road_scope_lifetime.test.mjs:88 | base/env | 48a89962657b50f901247c1239de8c8693d9eb9ace48a8905feb8153847bd6c3 |
| tests/v2/g16a_ingestion.test.mjs:9 | base/env | 416e24fef40b2f48b898a3f06347f550b10e1580dc8f7cd32d70eba3027478f1 |
| tests/v2/nx46_so_release_metadata.test.mjs:139 | base/env | a714d2fa6a2b453d6bc0e03482f72b475082e2c8e41c646fe370bdf21c1bfc74 |
| tests/pages/build_pages.test.mjs:175 | base/env | 0d6b932c37d95978516020f4b646d0bd12d1149cc6c29d18f91f49e3f5c7b611 |
| tests/pages/build_pages.test.mjs:449 | base/env | 3af23f951f81d3eb5f355e512a35ec0781bb57d3e96aed953b61ffdb6b010caa |

The comparison removes reporter indentation and outer whitespace only; each entire assertion message then matches byte for byte, including the two long build-refusal diagnostics. No selected failure is attributed to this report change. The signal-guard refusal in NX79 is retained as a host-policy observation, without signalling an orphan that cannot satisfy the required descendant verification.

## Literal commands and evidence paths

All commands execute from /Users/macstudio/hp-world-work/macq/wt/NXZe. OUT and INPUT are bound exactly below. A local signal guard appends to the inherited NODE_OPTIONS so any supplied-deadline/harness signal must first verify descendant PID and cwd inside this worktree or this job output; no credential or environment values are retained.

```bash
export BASE=8b21327d67f9d22eee02e0db5352da329c95810f
export OUT=/Users/macstudio/hp-world-work/jobs-out/NXZe
export INPUT="$OUT/NXZe-in"
set -o pipefail
export NODE_OPTIONS="${NODE_OPTIONS:+$NODE_OPTIONS }--import=$OUT/NX114/signal_guard.mjs"
node "$INPUT/deadline.mjs" 60 node --input-type=module -e "import {loadUws} from './server/src/net/transport.js'; if(!loadUws())throw Error('uws_unavailable'); await import(process.env.INPUT+'/a0.mjs');"
node "$INPUT/deadline.mjs" 60 node "$INPUT/check.mjs" inputs
node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" requires "$BASE"
node "$INPUT/deadline.mjs" 300 node --test --test-concurrency=1 "$OUT/NX114/report_check.test.mjs"
node "$INPUT/deadline.mjs" 300 node --test --test-concurrency=1 --test-reporter=tap --test-name-pattern='synthetic|negative control' "$OUT/NX114/report_check.test.mjs"
node "$INPUT/deadline.mjs" 120 node "$OUT/NX114/prepare_manifest.mjs"
node "$INPUT/deadline.mjs" 60 node "$OUT/NX114/run_matrix.mjs"
node "$INPUT/deadline.mjs" 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 8b21327d67f9d22eee02e0db5352da329c95810f --json --no-cache
node "$INPUT/deadline.mjs" 1200 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 8b21327d67f9d22eee02e0db5352da329c95810f --run --no-cache
node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" final "$BASE"
```

The unchanged A3 command is prepared in run_matrix.mjs but was NOT executed for any cell:

```bash
node "$INPUT/deadline.mjs" 360 node server/bots/v2_scenarios.mjs --ccu "$CCU" --tick-report --v2 1 --net-workers "$WORKERS" --warmup-seconds 30 --seconds 120 --seed "$SEED" --run-id "$RUN_ID" --out "$RUN_OUT"
```

Raw validation outputs and exit records are retained outside Git: a0.json/a0.log, a1-inputs.log, a1-requires.log, setup-exits.json, NX114/base-red.tap, NX114/negative-controls.tap, NX114/final.tap, NX114/preparation-exits.json, NX114/runner-gate.log, test-select.json/test-select-inspect.log/test-select-run.log and their summary. Capacity raw JSONL/.workers.json/per-run exits are absent because collection did not start. Matrix-state.json preserves all 24 UNMEASURED rows.

## Evidence SHA-256

| Evidence relative to NX114 | SHA-256 |
|---|---|
| manifest.json | 86bf57e064c9b6d51fb5135080561eb3fd2000a022e653de0e65468114671aaf |
| matrix-state.json | e646458b9a99d15d2b78ed9eaa9165ae284474216f60c7dd296ae862004f8a6a |
| host-preflight.json | e1f05e5bbd76b64984f425927c4ffe486ccf4655c807131d8dd61b097114178a |
| host-manifest-gate.json | 8ca02980238f571f92e34b8890be8e266f5368b6400ff7438e9f749ffcab4db5 |
| host-runner-gate.json | 6595aee82626efe7e613a8a206a872e1dc2dfd883c83967154c498b644971b61 |
| host-final.json | bfa7d473c8d88d70e9a86217db34f43cb554ad7c41ac5cffab129a00df688061 |
| other-jobs.json | 2f0e9c2a31bfc9128ace577de33b024b1faa498204859b507c57dac50cf5b273 |
| facts-source-review.json | 3cf6f25be9320affa4ba317c2026f763219a93259d6729c6d3dc0f8078c73cbd |
| native-binding.json | ec6631aa6d1358722f8d6216e24ba18882bec04c102ca9644ef0221947c75475 |
| report_check.mjs | bc3c7312117fe18eedcef22b023a8c931d8d91f6c82812d807d01716c7df6ac4 |
| report_check.test.mjs | 329cd5307753ae7030263772969e36a1542fb2a12614f0d30fe7239600650276 |
| base-red.tap | e06c8d7d147ad95ff19b64e5d34a4da22482dc624424ad371a2e2d871aa05ee7 |
| base-red-initial.tap | 42ef1936801686ae3364b2b8459681f1c2eeee9fcb5b1f9aeb6687ff8b76e0ed |
| base-replay.json | b3d3a57132d4720e39a25264cb74669e545aac05b8d2fdbd2306ffe18044a46e |
| selected-failure-comparison.json | 8652eb4bc4f7b7b4476d97c89561610ab09489599a693a4db2075564d8fadf81 |
| negative-controls.tap | 911cc380356e3671bf676d46cfa9d3e67ced79dc05d69b19a573706e48ad5dc2 |
| final.tap | 37d70afdef05896a1edf158c7ba9b8ba24f89b99ba5f55d846f37c275139a846 |
| runner-gate.log | af3806c7d65e3ae37993294718ac6827bdc1992a812e1feaec3f458669cce8e1 |
| ../a0.json | 92790d3aea257678deb88dfbddb21069cc1fe9f02dfcb00853e3929c83366100 |
| ../a0.log | 5cfec1b7d9916d5232ae1581c636c26d2719d0e7f932f889a4b904f2989cb94b |
| ../a1-inputs.log | a0bf67c6e2564fbe211bb366d8d98ee5fe6ae10d1c2c4efce2a87ff59d6d6195 |
| ../a1-requires.log | 30185fe6285b0fec921976878e8e5639152d4f829e481449393e2a68c1d7fe2b |
| ../test-select.json | 2fd720d8e5190a93f95d535029c79a105218fed327e5848e79ea5adc1b51b3f9 |
| ../test-select-run.log | 28dffa7d2a18eab085c58abcb55f1567894674bf16c3c17fc4ab984cdead2c10 |
| ../test-select-summary.json | 8c4a82217adeb41c07cdab98c531c0de9eccdf3982aa48a9ee620f1c00d0c1ea |

## Scope and append-ready lesson

Only docs/v2/NX114_CCU_LADDER_REPORT.md is written in Git. Runner/checker/manifest/host snapshots/test artifacts stay under this job output. Runtime, harness, configuration, tests, helpers, package/lock, generated assets, KNOWLEDGE.md and other jobs are unchanged. No install, browser, GPU, tuning, push, deploy or release action occurred. A5 verifies all source contracts, Provides, changed/untracked scope, diff stat and changed-report brand hits; exact final checks are retained in a5-final.log and self_review.md. The output NXZe_REPORT.md is byte-identical to this report.

Lesson for the owner: enforce the orchestrator quiet-host release condition before dispatch, including resident processes from older jobs. Memory availability and a successful native loader do not establish CPU isolation. When admission is not quiet, preserve the host census and all unmeasured rows; do not run a smaller ladder or infer capacity.

STATUS: NO-GO: host not quiet; all 24 required capacity runs UNMEASURED
