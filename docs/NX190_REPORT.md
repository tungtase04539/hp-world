# NX190 — road-scope capture lifetime

Source/base: `28411bc9bc8d6b14d0f7099afba574d743a927f6`, captured before edits; branch `mac/NX190`. Validated implementation commit: `e45dedfc1226cab4beed13de4c7a6a8689357c89`. No comparison uses the local `noibo` ref. Native macOS arm64, Node v24.22.2, `os.availableParallelism() = 30`. Evidence root: `/Users/macstudio/hp-world-work/jobs-out/NX190` (`OUT` below).

## Diagnosis and limits

The dispatch supplied the Linux CI census for `7716a928c`: 37 runs, a 5 GiB container and 16 test files at once; NX79 failed 17/19 runs at “started worker records exit”, NX37 was killed in 24/26 runs. These are supplied historical facts, not new Linux CI measurements. The actual NXSa merge `6265735e6f7180a24c624629ea4f561589e9367e` is an ancestor of the pinned base. No `NOIBO_MERGED` marker was invented; the trusted admission log was not attached.

Task 1 could not complete within its ten-minute bound. The unchanged base ran with 30 live busy-loop siblings: 17 serial passes; serial run 18 was interrupted by the owned 565-second matrix deadline. Serial runs 19–20 and all six concurrent base runs did not start. `OUT/diagnose.jsonl` preserves every completed/interrupted row, commands, duration, worker events, missing PID and observed liveness. `OUT/base-load-ps.txt` confirms the busy siblings were running. All source hashes still matched the base before the first edit (`base-hashes.json`). This is an unresolved acceptance gap, not a completed 20+6 base matrix.

At the harness interruption, original worker PID 73417 had no exit row and was alive at observation. The harness then killed its recorded workers; `base-after-cleanup.json` verifies no surviving recorded worker/controller. That interrupted row cannot establish a tool leak or explain the historical CI failures.

Controlled fault replay on the pinned base plus regression-only instrumentation demonstrates verdict **(a): a killed/torn-down worker can lose its own exit evidence**. The 200 ms deferred self-write case lost capture-worker PID 97835, which was dead at observation. The cancellation SIGKILL case lost original-worker PID 97821, which was also dead; the kill-injected row records the signal request. Timings, signal evidence and liveness are in `base-red-evidence.json`. Both runs fail exactly at the retained “started worker records exit” assertion, with zero skips. `base-red.tap` is the delay case; `base-red-sigkill-tap.tap` is the separate signal case. The exact CI-form replays are also preserved as `base-red-delay.tap` and `base-red-sigkill.tap`.

No independent leak in `tools/qa/cd12c/base_tables.mjs` or `tests/helpers/nx37_road_scope.mjs` was established. Both remain read-only. Historical Linux SIGKILL/OOM attribution remains open for NX167; this change does not claim to solve resource pressure.

## Design

An owned controller runs the same unfiltered nested test file through `node:test.run`, with the explicit loader, process isolation and concurrency of one. `owner.mjs` observes spawned child handles in their actual parents. It journals each start and the OS child `exit` event, preserving code and signal, and only then removes that child's recorded invocation-local scratch. Worker self-exit records are supplementary telemetry in the owned controller path. A signal exit is an authoritative parent row with `type: exit`, the worker PID, `code: null`, and the real signal.

The controller waits for its owned exits before finishing. The outer driver waits for its owned exits and verifies descendant exit evidence and liveness before writing `result.json`; a live or unaccounted-for worker produces failure evidence and no result. The existing three-second settlement bound and all existing test/helper deadlines remain unchanged. No retry, skip, serialOnly setting, capture-tool change or helper change was added.

NX37 creates a fresh `nx37-scratch-*` and passes TMPDIR/TMP/TEMP through the helper's existing `env` option. Exit and failure paths remove it; NX79's parent can remove that recorded scratch after an injected owner SIGKILL. The helper still owns `NX37_CHILD_DIR`, its input directory and start/exit parity check. Its journal schema remains compatible. The existing `NX37_CHILD` diagnostic now includes code, signal, scratch and peak RSS in KiB; workers report `process.resourceUsage().maxRSS`, including periodic samples for signal-death diagnostics. A killed worker's last sample is a lower bound on its final peak.

All original NX79 lifetime assertions and the complete NX37/E3 inventories remain mandatory: 42 original tests and 3 consumer tests, zero skips. NX79 remains one named test. Assertions from NX37's `const json` onward and the inventory JSON are unchanged.

## Validation

`OUT/final.tap`: initial final regression PASS, 1/1, zero skips. It includes normal success/cancellation, 200 ms deferred self-exit telemetry, SIGKILL during cancellation, all four existing terminal-failure probes, and rejection of a deliberately kept-alive owned worker. The standalone `OUT/leak-control.tap` is expected to fail, retaining its live PID at the failure point; final cleanup left it dead.

`OUT/final_load.jsonl` and `final-load-audit.json`: NX79 **20/20 serial + 6/6 concurrent**, followed by NX37 **3/3 serial**, all alongside the same 30 busy-loop siblings, all zero skips. The fixed matrix completed in 932322 ms without retries. The audit verifies 312 starts against 312 authoritative parent exits across the successful/ordinary-cancellation/fault result sessions; 26 deferred-write cases and 26 real SIGKILL cases pass, and 26 intentionally live-worker controls reject. The three standalone NX37 runs preserve all 42 named tests and report exit 0, signal null and peak RSS. The largest child diagnostic peak was 443744 KiB; this is a child peak, not a summed process-tree or Linux cgroup measurement.

`OUT/owned-scratch-leftovers.json` is `[]`; `final-cleanup.json` confirms all 30 busy siblings exited and no unexpected live process needed final cleanup. Each row records liveness immediately after its invocation, avoiding claims about an old PID after possible reuse. Completed evidence directories are archived under `sealed/` with relative aliases retaining their original paths (`sealed-evidence.jsonl`, `seal-watch.mjs`); the running harness excludes already-reaped historical PIDs from emergency cleanup. The standalone leak control preserved live-at-failure PID 26035, wrote no result, and was dead after cleanup (`leak-control-evidence.json`).

The load-run source freeze was verified before updating the unused `repeat.mjs` evidence reader (`load-code-freeze.json`, `load-source-verification.json`). That reader now accepts missing results only for the deliberately live control, verifies its failure evidence and cleanup, and retains every normal result assertion. Its separate compatibility replay is recorded in `repeat-compat.log` / `repeat-compat/repeats.json`. The exercised lifetime/capture sources did not change after the load matrix.

The final selector used the staged sources and the pinned base, with `full=false`, 11 changed files and 40 selected files. Both prescribed selector commands completed; `selection.json`, `selector-invocation.json` and `test-select.log` preserve the inputs and output. The literal result is:

```text
TEST_SELECT pass=443 fail=30 files=40 ms=684317 skip=10
```

All NX190/NX37/E3 tests passed in that run. The 30 failures in eight unchanged files reproduce on the pinned base, with matching named failures and primary error messages; the complete build source-context error sets also match. Scratch paths/addresses are normalized for comparison. Per the host rule these are **base/env**, not NX190 failures and not the reason for NO-GO:

| File | Failures | Matching base evidence |
| --- | ---: | --- |
| `tests/e10_hermetic_census.test.mjs` | 1 | Existing ungated `tests/npc5/nk1b.test.mjs` host-path entry |
| `tests/net/nx77_traffic_fixture_isolation.test.mjs` | 4 | Missing `/proc` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | Linux supervisor/prctl failure |
| `tests/nx87_overlap_fixture_contract.test.mjs` | 5 | Linux supervisor/prctl failure |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | Supervisor explicitly requires Linux |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | Same startup/ownership assertions |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | 8 | Same NX08 startup/hook failures |
| `tests/pages/build_pages.test.mjs` | 2 | Same pre-existing source-context refusals |

`base-env-register.tap` records 9 pass/28 fail/zero skips; `base-env-other.tap` records the complete build-test replay. `base-env-comparison.json` verifies all 30 matches. For these replays only the authorized changed paths were temporarily restored to base bytes, with a clean tracked diff and no untracked final sources; the final bytes and index were restored in `finally` and reverified (`base-env-replays.json`, `final-source-backup/`, `verification.json`). The selector's ten optional-input skips are in unchanged tests; the owned tests add no skips.

The existing repeat reader's compatibility replay passed once, without retries, in 19871 ms. Its original 42/3/1 named inventories and normal scratch/exit assertions remain mandatory. `all-owned-scratch-leftovers.json` checks 674 recorded paths across 190 preserved sessions from base, regressions, load, compatibility and selector runs: **zero remaining owned scratch paths**. Evidence/result directories are retained as logs.

Final `git diff --check` and the scope/source audit pass. All 11 changed files are in the write set. Direct `scanBrandText`/`brandHits` checks report zero hits (`brands.json`). Original NX79 assertion bytes, NX37 substantive assertion bytes, inventories, read-only helper/consumer/capture bytes, and validated source hashes all match their required versions (`verification.json`, `diff-stat.txt`, `changed.txt`). The final mandatory `self_review.md` maps TASK 1–5 and A1–A5 to commands and evidence; TASK 1/A1 remain FAIL because the required base matrix is incomplete.

Commands use the owned timeout wrapper `dl(){ s=$1; shift; perl -e 'alarm shift; exec @ARGV' "$s" "$@"; }`. CI-form commands are:

```sh
dl 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/net/nx79_road_scope_lifetime.test.mjs
dl 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/net/nx37_road_scope.test.mjs
```

Fault evidence additionally uses `--test-reporter=tap` for portable TAP output and `NX79_FAULT=delay-self-exit`, `sigkill`, or `leak-worker`. The matrix runs fresh test processes from `OUT/matrix.mjs`; its finally block kills and awaits busy siblings and recorded descendants.

## Contract and scope

The intentionally replaced contract line is `process.once('exit', code => event('exit', {code}));` in `instrument.mjs`: it now emits supplementary `self-exit`; the real parent's `child.once('exit', (code, signal) => ...)` owns the authoritative exit. The retained nested `child.once('close', (code, signal) => ...)`, `runRoadScopeChild` export/import and original lifetime assertion still match. The trusted external REQUIRES_LOG input was unavailable locally; actual merge ancestry is recorded separately.

Only the write set is changed. No renderer/world code changed; diag/GPU checks are not applicable. No installation, push, deployment, release or child agent was used. Fresh Linux CI with the original memory/concurrency constraints remains an open check.

## NX190 (2026-11-12)

- Bằng chứng vòng đời phải do cha ghi từ sự kiện `child.exit`, có cả code/signal. Worker bị signal hoặc mất trước một ghi telemetry trì hoãn có thể đã chết dù thiếu hàng tự ghi; không biến sự thiếu hàng ấy thành kết luận rò tiến trình.
- Chờ mọi exit sở hữu trước khi công bố result; kiểm PID còn sống độc lập, giữ negative control cố tình sống để chống xanh giả. Dọn đúng scratch đã ghi sau exit, giữ nguyên inventory và assertion của consumer thật.
- Truyền TMPDIR riêng qua `env` của helper và ghi code/signal/peak RSS vào diagnostic hiện có. Không coi SIGKILL dưới tải là đã sửa OOM; chuyển bằng chứng tài nguyên cho NX167.

STATUS: NO-GO: required base 20-serial plus 6-concurrent diagnosis did not complete within the ten-minute cap
