# NX190 — road-scope capture lifetime

NX190F completes the previously missing TASK 1 / A1 base diagnosis: **20/20 serial and 6/6 concurrent runs completed and passed**. The original CI failure was **not reproduced** on this Mac. The ordinary base rows do not establish verdict (a), (b), or (c); verdict (a) is demonstrated only by controlled fault injection. This supersedes the earlier incomplete-matrix NO-GO.

Pinned base for this follow-up: `8498467dc3be4bc9862fcd7e0d846623c14c0045`. Branch: `mac/NX190F`. Native macOS arm64, Node v24.22.2, `os.availableParallelism() = 30`. Current evidence: `/Users/macstudio/hp-world-work/jobs-out/NX190F` (`OUT`). Previously reviewed evidence remains unchanged at `/Users/macstudio/hp-world-work/jobs-out/NX190` (`PRIOR`).

The requested first merge of `fix/NX190` failed because that ref is absent locally. The equivalent host branch `mac/NX190`, tip `aef6370c76a50dd8fd001b7a22aafec56c28eb60`, contains exactly the reviewed ten test/fixture changes plus the report. It was merged without conflicts as `6a4465d7b295536a60fadf7e145e503899f275c7`. Its implementation commit is `e45dedfc1226cab4beed13de4c7a6a8689357c89`. No comparison uses the stale local `noibo` ref.

`CLAUDE.md`, the relevant testing guidance in `KNOWLEDGE.md`, and the prior report/self-review were read. The original `phaseD/jobs/NX190.md` was unavailable in this checkout, at the stated host paths, and in local tracked history; no attachment was supplied. The explicit NX190F dispatch and reviewed evidence define this follow-up.

## Completed base diagnosis

The original base test, NX37 and all NX79 fixtures ran from a detached checkout at `OUT/base-source`, without changes to their on-disk bytes. `serial-source.json` and `concurrent-source.json` compare their SHA-256 values with `git show` from the pinned base. The fixed worktree remained separate. `OUT/diagnose.mjs` adapts the existing `PRIOR/matrix.mjs`; the fixture repeat reader has a different serial-only schedule and was not used to substitute for concurrent runs.

The two phases were separate invocations, each with a fresh set of 30 IPC-ready busy-loop siblings, a 180000 ms timeout per test invocation, and cleanup in `finally`. The serial invocation had a 3900 s emergency watchdog and the concurrent invocation 900 s; there is no shared deadline or in-loop phase cap. Their total allowed watchdog budget is 80 minutes, below the 100-minute limit. No test deadline was raised, assertion weakened, retry added, or artificial sleep introduced.

| Original base phase | Required / completed | Pass / fail / timeout | Phase duration | Individual durations | Busy siblings |
| --- | --- | --- | --- | --- | --- |
| Serial | 20 / 20 | 20 / 0 / 0 | 396838 ms | 15996–28175 ms | 30 |
| Concurrent | 6 / 6 | 6 / 0 / 0 | 25560 ms | 23533–23847 ms | 30 |

`OUT/diagnose.jsonl` contains exactly **26 rows**, with complete commands, root PIDs, timing, per-run deadlines, test exit code/signal, session journals, missing-exit details, observed liveness, and cleanup results. All 26 rows saw all 30 siblings alive before and after their test. The ordinary sessions contain **104 starts and 104 exits**, zero missing exits, and zero remaining owned inputs. All 60 sibling instances were killed and awaited in their phase's `finally`; no recorded child remained alive. `diagnosis-audit.json`, both phase summaries and cleanup files independently check these counts. The base checkout remains clean.

Literal audited result lines (`OUT/diagnosis-results.txt`):

```text
BASE_DIAGNOSE mode=serial runs=20 pass=20 fail=0 timeout=0 siblings=30
BASE_DIAGNOSE mode=concurrent runs=6 pass=6 fail=0 timeout=0 siblings=30
BASE_DIAGNOSE total=26 pass=26 fail=0 missing_exit=0 starts=104 exits=104
CLEANUP busy_siblings=60 alive=0 owned_alive=0 scratch_leftovers=0
```

**Observed verdict:** zero ordinary failures on the loaded base, so the rows cannot choose (a)/(b)/(c) as the cause of the historical CI failure. No independent capture-tool/helper leak was observed. Linux CI in the original **5 GiB container with 16 files at once remains the only proof of the reported 17/19 red runs**. Passing on this Mac does not explain that failure or establish an OOM fix.

**Open CI check:** fresh Linux CI under the original 5 GiB / 16-file load remains required to verify CI behavior; NX167 retains memory/resource-pressure attribution. This open check is retained even though NX190F's required diagnosis matrix is now complete.

## Regression and fixed confirmation

The new fixture regression `tests/net/fixtures/nx79/exit-evidence.test.mjs` runs the real cancellation driver and capture barrier. Its `exit-fault.mjs` loader injects a SIGKILL before the original worker's own exit writer, without editing the tested source files or capture geometry. It requires exactly one authoritative parent exit for every started worker, a real `SIGKILL` with code null for the killed worker, and reaping before result publication. Cleanup kills only the current invocation's process group and verifies its recorded workers are dead.

The identical new regression **fails on the pinned base** at “the parent records one exit for a worker killed before self-exit” (0 versus 1), and **passes on the fixed code**; both have zero skips. The base failure's `observation.json` records original-worker **PID 11892**, start `1794448916890`, last event `1794448918283`, observation `1794448918299`, elapsed **1409 ms**, controlled signal **SIGKILL**, and **alive=false**. The original base has no parent exit row for that PID. The fixed run records PID 11893's parent OS exit at `1794448918194`, `code:null`, `signal:SIGKILL`. These are fault observations, not naturally reproduced CI failures. Raw TAP and observations are in `OUT/regression-base*`, `OUT/regression-final*`, and `diagnosis-audit.json`.

The final, unchanged fixed NX79 test was then run once serially: `OUT/final-serial.tap` reports **1 pass, 0 failures, 0 cancelled, 0 skipped**, duration 15453.856333 ms. It retains the full 42-test NX37 and 3-test E3 inventories, normal cancellation, all four terminal-failure probes, deferred telemetry, real SIGKILL and deliberate live-worker rejection. `OUT/final-source-freeze.json` and the final audit verify the fixed sources did not change during validation.

## Selected tests and base/env comparison

The required selector ran against the pinned base with `full=false`, 13 changed paths and **42 selected files**, including the new regression; the full suite was not run. `OUT/selection.json` and `test-select.log` preserve the selection and literal result:

```text
TEST_SELECT pass=531 fail=30 files=42 ms=577005 skip=10
```

All NX190F/NX79/NX37/E3 tests passed. Every selected failure matches a fresh replay on the pinned base by file, named assertion and primary error; the complete Pages source-context error sets also match. These unchanged failures are **base/env** under the host rule and do not cause NO-GO:

| Unchanged file | Matching failures | Base/env reason |
| --- | ---: | --- |
| `tests/e10_hermetic_census.test.mjs` | 1 | Existing ungated host-path census entry |
| `tests/net/nx77_traffic_fixture_isolation.test.mjs` | 4 | Linux /proc unavailable |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | Linux supervisor/prctl unavailable |
| `tests/nx87_overlap_fixture_contract.test.mjs` | 5 | Linux supervisor/prctl unavailable |
| `tests/pages/build_pages.test.mjs` | 2 | Same pre-existing source-context refusals |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | Supervisor requires Linux |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | Same startup/ownership assertions |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | 8 | Same startup/hook assertions |

`OUT/base-env-register.tap`, `base-env-pages.tap`, `selected-failure-blocks.json` and `base-env-comparison.json` retain the complete comparison. The detached checkout reuses the worktree's preinstalled `server/node_modules` through an ignored local symlink; no install/download occurred. The first comparison log, before that dependency link existed, is preserved as `base-env-register.without-deps.tap`; its additional PGlite import error is excluded from the matched comparison. This setup correction happened after the original 26-row diagnosis and did not alter any diagnosed source bytes.

## Retained reviewed implementation and scope

TASKS 2–4 and A4/A5 were already accepted by review. The parent-side implementation is unchanged: actual parents journal OS `child.exit` with code/signal, await their owned exits before publishing results, and remove only recorded invocation-local scratch after exit. Worker self-exit is supplementary telemetry. NX37 still passes isolated TMPDIR/TMP/TEMP through the existing helper env, retaining `NX37_CHILD_DIR`, original assertions, all inventories, diagnostics and existing deadlines. `tools/qa/cd12c/base_tables.mjs`, the helper and production consumer remain unchanged.

The previously reviewed fixed-load evidence is retained in `PRIOR/final_load.jsonl` and `final-load-audit.json`: NX79 20/20 serial plus 6/6 concurrent, NX37 3/3, 312 authoritative parent exits, 26 delayed-write cases, 26 SIGKILL cases, and 26 live-worker controls correctly rejected. Those historical checks are not counted as this follow-up's base diagnosis. Their source/assertion audit remains in `PRIOR/verification.json`.

This follow-up changes only `docs/NX190_REPORT.md` and the two new regression fixtures. The merged reviewed changes are the explicitly authorized first step. The fresh scope/hash/brand audit and `git diff --check` pass; the report mirrors at `OUT/NX190_REPORT.md` and `OUT/NX190F_REPORT.md` are byte-identical to this document. `OUT/self_review.md` records the completed requirements and evidence. No runtime/capture fix, renderer or world code was changed; GPU/diag checks are not applicable. No push, deployment, release, dependency installation, credential/auth-home access or child agent was used.

## Reproduction

Run from the NX190F worktree; `OUT=/Users/macstudio/hp-world-work/jobs-out/NX190F`. Each diagnosis mode refuses to overwrite an existing phase, so preserve the evidence or choose a fresh output root before a new investigation.

```sh
timeout --signal=TERM --kill-after=10s 3900s node "$OUT/diagnose.mjs" serial
timeout --signal=TERM --kill-after=10s 900s node "$OUT/diagnose.mjs" concurrent
timeout 30s node "$OUT/audit-diagnosis.mjs"
NX190_EXIT_ROOT="$OUT/base-source" NX190_EXIT_OUT="$OUT/regression-base" timeout --kill-after=5s 185s node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/net/fixtures/nx79/exit-evidence.test.mjs
NX190_EXIT_OUT="$OUT/regression-final" timeout --kill-after=5s 185s node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/net/fixtures/nx79/exit-evidence.test.mjs
NX79_OUT="$OUT/final-serial" TMPDIR="$OUT/final-tmp" timeout --kill-after=10s 240s node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/net/nx79_road_scope_lifetime.test.mjs
timeout --signal=TERM --kill-after=30s 2400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 8498467dc3be4bc9862fcd7e0d846623c14c0045 --run --no-cache
timeout 30s node "$OUT/compare-environment.mjs"
```

STATUS: GO
