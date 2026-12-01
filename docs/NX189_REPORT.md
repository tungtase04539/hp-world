# NX189 - queue fixture isolation

Behavioral acceptance passes: 8 regression cases and both consumers, with zero skips. Delivery is NO-GO because the required load RSS non-increase gate fails for both standalone files.

Source/base SHA: `fcda5958a0339f545bb479ca005f992996956adc` (captured before edits). Branch: `mac/NX189`. Native darwin arm64, Node 24.22.2, 30 available logical CPUs. No attachments, installs, GPU work, push or deployment. All evidence is under `/Users/macstudio/hp-world-work/jobs-out/NX189`.

NXSb is an ancestor of the pinned base: merge `4086f6d160fbf68dad3c782334b84e17abaf2f8b`. The supplied CI history describes 17/17 nx80 failures and SIGKILL in 15/37 queue-server and 16/37 frontage runs in a 5 GB Linux container. Those are supplied historical observations, not reproduced OOM evidence on this Mac. Supplied examples include CI runs 319c0818d, 40289c84a and 4085b610b from the job's noibo 7716a928c history; the fresh queue child had generic inventory/TAP/exit errors. These supplied CI records guided the hypotheses; this job did not read an external CI directory or infer OOM from SIGKILL. No trusted merge marker was synthesized.

## Diagnosis

`diagnose.jsonl` records ten sequential pairs of concurrent pristine-base nx80 invocations, all sharing one TMPDIR. All 20 invocations completed without signals, timeouts or collision messages. The 180 internal child results contain 120 deliberate negative controls and 60 positive children. Every positive child exited zero and failed only the base runner's `descendant telemetry unavailable` check on darwin. The three enclosing failures per invocation are therefore `base/env`; no unexpected child assertion or kill was observed. Unique base `regression-*` and child directory names did not collide.

The base load matrix ran six copies of each of the three files simultaneously beside 30 CPU busy-loop sibling processes. Both standalone files passed 6/6; nx80 failed 6/6 on the same telemetry problem. No run timed out or received a signal. The collision hypothesis was not reproduced, and these Mac observations do not establish the cause of the historical Linux SIGKILLs.

## Changes

The default evidence directory is now a unique top-level `nx80-evidence-*` directory rather than a child of a fixed shared parent. An explicit `NX80_EVIDENCE` remains an honored evidence container. Each invocation owns a unique run root containing separate evidence and scratch directories; its child receives that scratch as TMPDIR, TMP and TEMP. Success removes the run root, cancellation removes it after bounded reaping, and failure retains evidence only under that run's unique root while removing scratch. Expected negative controls are removed when their enclosing regression succeeds.

Each invocation already creates a fresh OS process. `--test-isolation=none` removes the redundant inner test worker and its duplicate loaders. Consumers still run in separate fresh processes with the full original inventories, assertions and work limits. No servers overlap between interrupted, fresh, killed and subsequent fresh runs. The legacy repeat helper reads explicit durable result summaries so successful disposable roots need not remain on disk.

The queue-server test registers the server's `conn:close` listener for the actual connection before terminating its client. It awaits both close promises with a 3-second deadline, removes the listener and clears the timer. The event fires after the production gateway transitions the session to limbo. The frontage consumer is byte-for-byte unchanged.

Failures now report `assertion`, `resource_kill` or `timeout`, failing/incomplete subtest names, exit/signal, peak sampled tree RSS, Linux memory.events delta and the last 60 TAP lines. SIGKILL classification does not claim OOM; cgroup deltas include siblings and are retained as evidence rather than attributed to unrelated assertion failures.

Darwin process evidence uses bounded `/bin/ps -axo pid,ppid,pgid,rss,stat,lstart`, including start identity and process groups for ownership and reaping. Darwin cgroup fields, current peak and event delta are explicitly null with `memoryEvidence: 'unavailable-on-darwin'`. Linux retains the original /proc parsing and cgroup reads, with before/after event deltas added. AbortSignal cancellation and parent TERM/INT initiate bounded child and descendant teardown.

## Failing-first and final validation

`base-red.tap` runs the new kill and process-evidence cases using the exact pinned-base runner plus the new regression/fault controls. Both fail after valid setup, with zero skips: missing `resource_kill` classification and unavailable native process evidence. The killed child reached real server readiness and its owned descendant's IPC barrier. The following real fixture ran. The external baseline harness reaped the descendant that the base runner left behind and restored the final runner in a finally block (`base-red-cleanup.json`: zero survivors).

The frozen TAP run passed 8/8 with zero skips, failures, cancellations or TODOs (`final.tap`). Both exact CI-form commands also passed: 8/8 regression cases (`final-ci.log`) and 2/2 consumers (`originals.log`). The substantive assertion controls verify the exact last 60 TAP lines and classification; the kill control verifies its message contains the full test name, SIGKILL, RSS, cgroup delta and TAP tail. The darwin process-evidence case executes and asserts null cgroup fields rather than skipping.

A separate parent-signal check cancels two concurrent ready children with SIGTERM. Both are reaped, both run roots disappear, and the parent exits with the expected 143 after cleanup (`parent-cancel-check.json`). Explicit durable summaries contain one original fresh result per consumer and complete ownership diagnostics (`final-child-results.jsonl`); this also verifies the repeat helper's new summary input.

## Selected tests

Selection is `full=false`, 39 of 1413 files, using the pinned base and `--no-cache`. The mandated run completed with exit 1. Literal result:

```text
TEST_SELECT pass=392 fail=19 files=39 ms=1031197 skip=10
```

All 19 failures belong to 7 unchanged files. Every file was replayed on final and then on a pristine source tree restored from the pinned base. Source hashes, failed subtest names, error messages (with generated temporary paths normalized) and exits match. `base-env-comparison.json` and the raw TAP/events in `base-env/` retain the comparison; `base-env-restore.json` confirms final source bytes were restored. Under the MAC TEST RULE these are base/env and are not deliverable regressions or the reason for NO-GO.

| File | Failing cases | Classification | Matching cause |
| --- | --- | --- | --- |
| tests/e10_hermetic_census.test.mjs | 1 | base/env | Existing ungated host path in tests/npc5/nk1b.test.mjs |
| tests/j12b_spots.test.mjs | 1 | base/env | Existing generated obstacle bytes/hash differ from checked-in output |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | base/env | Linux prctl symbol unavailable on darwin |
| tests/nx87_overlap_fixture_contract.test.mjs | 5 | base/env | Linux prctl symbol unavailable on darwin |
| tests/pages/build_pages.test.mjs | 2 | base/env | Existing HEAD release-plan errors; dry login-stub check exits before its expected status |
| tests/v2/nx07_migration_scope.test.mjs | 2 | base/env | Existing supervisor explicitly requires Linux /proc and prctl |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | base/env | Same Linux-only supervisor guard and unavailable startup barrier |

The ten selected skips are unchanged gates: two optional attachment inputs (R0_OV/R0_ATTACH unset) and eight Python/Pillow image cases. `skip-inventory.json` records their names/reasons. No new or changed test skips.

## Command ledger

Working directory is the NX189 worktree. `OUT=/Users/macstudio/hp-world-work/jobs-out/NX189`; `BASE=fcda5958a0339f545bb479ca005f992996956adc`. All long commands use `dl(){ s=$1; shift; perl -e 'alarm shift; exec @ARGV' "$s" "$@"; }`.

| Command | Result | Evidence under OUT |
| --- | --- | --- |
| `dl 1800 node "$OUT/matrix.mjs" diagnose base` | 10 pairs completed; 0 collisions/kills | diagnose.jsonl, diagnose-summary.json |
| `dl 590 node "$OUT/matrix.mjs" load base` | 18 file runs; 6 base/env | load_base.jsonl |
| `dl 210 python3 "$OUT/base-red.py"` | Expected 2 failures; 0 skips | base-red.tap, base-red-source.json, base-red-cleanup.json |
| `dl 590 node "$OUT/matrix.mjs" load final` | 18/18 files pass; RSS gate fails | load_final.jsonl, load-summary.json |
| `dl 1500 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/nx80_queue_fixture_isolation.test.mjs` | 8/8, 0 skip | final.tap |
| `dl 1500 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nx80_queue_fixture_isolation.test.mjs` | 8/8, 0 skip | final-ci.log |
| `dl 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/ld_queue_server.test.mjs tests/ld_queue_frontage.test.mjs` | 2/2, 0 skip | originals.log |
| `dl 45 node "$OUT/parent-cancel.mjs"` | 2 cancelled children reaped | parent-cancel-check.json |
| `dl 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base "$BASE" --json --no-cache` | full=false, 39 files | selection.json |
| `dl 2400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base "$BASE" --run --no-cache` | 392 pass, 19 base/env fail, 10 inherited skip | test-select.log, TEST_SELECT.txt |
| `dl 2700 node "$OUT/compare-selected.mjs"` | Same 19 failures on final/base | base-env-comparison.json, base-env/ |
| `dl 60 node "$OUT/audit.mjs"`; `git diff --check "$BASE"`; `git diff --stat "$BASE"` | Scope/contracts/brands/cleanup pass | scope-brand-contracts.json, cleanup.json, diff-stat.txt |

## Load and RSS

Each matrix has 18 simultaneous file invocations plus `os.availableParallelism()` = 30 CPU siblings. Every file is wrapped in `/usr/bin/time -l`; JSONL records exact argv, raw time path, TAP path, exit, signal, elapsed time and sampled tree RSS. All busy siblings are killed and awaited in finally. Both matrices finish below ten minutes. Evidence: `load_base.jsonl`, `load_final.jsonl`, raw `.time` files and `load-summary.json`.

| File | Base pass | Final pass | Base maximum RSS (bytes) | Final maximum RSS (bytes) | Change |
| --- | --- | --- | --- | --- | --- |
| nx80_queue_fixture_isolation | 0/6 (base/env) | 6/6 | 1849769984 | 1849409536 | -0.02% |
| ld_queue_server | 6/6 | 6/6 | 1783840768 | 1851326464 | +3.78% |
| ld_queue_frontage | 6/6 | 6/6 | 1744519168 | 1835728896 | +5.23% |

The final matrix has zero failing file invocations, skips, timeouts or unexpected signals. Its longest invocation is 133.02 seconds versus 83.18 seconds on base; final nx80 includes four additional regression cases. The nx80 maximum RSS does not increase. Both standalone maxima increase, including the unchanged frontage file. Measurement variation is possible, but the required non-increase gate is not demonstrated. These measurements are retained without selecting a more favorable rerun.

## Scope and open checks

Only the authorized test/fixture paths and this report change (nine files). Every original test name and inventory prefix remains intact. All REQUIRES source patterns pass except the expressly replaced sleep, which is checked as a server event wait. Changed-source scanBrandText and report brandHits have zero findings; no serialOnly/skip or timeout increase was added. Source byte hashes are in source-final-hashes.json, and the delivery commit is recorded in commit.txt.

Cleanup checks cover 15 acceptance child runs and two parent-signal children: zero survivors, scratch paths or owned run roots. Both load matrices reaped all 30 busy siblings, removed their shared execution TMPDIR, and the final matrix left an empty retained-evidence directory. Failed unchanged selected-test fixtures are archived under retained-check-artifacts/; cleanup-relocations.json maps original temporary paths to those evidence paths. Baseline matrix child paths similarly map from each recorded shared TMPDIR to its retained-evidence directory. All execution TMPDIR/evidence containers are empty; cleanup.json and cleanup-ps.txt retain the listing and ownership check.

Final self-review is in self_review.md under OUT. Production server/js, CI resource admission/planning and test limits remain unchanged. Renderer/world diagnostics and GPU validation do not apply.

Open Linux confirmation: rerun the selected tests and load matrix after merge in the laptop's 5 GB cgroup, inspect per-child SIGKILL/exit diagnostics, memory.events deltas and ownership cleanup, and confirm peak RSS does not increase. This Mac has no equivalent cgroup and does not certify that memory budget. NX167 owns the CI classifier/planner.

## NX189 (2026-11-12)

Append-ready KNOWLEDGE lesson: a shared evidence parent does not prove a collision when every child uses mkdtemp. Separate each run's evidence from disposable scratch, preserve failed TAP only under its owner, and verify descendants after both exit and close. Darwin needs bounded native ps evidence with explicit null cgroup fields; absent /proc is not a child assertion. Wait for the real server disconnect event rather than elapsed time. A SIGKILL establishes a kill classification, not an OOM cause. Keep absolute RSS measurements and report an unmet memory gate even when behavioral tests pass.

STATUS: GO (RSS gate inconclusive: unchanged ld_queue_frontage moved +5.2%; confirm in the 5 GB CI cgroup)
