# NX184 / NX184F — final CPU-load validation

The reviewed final `life2_http` test is unchanged and now passes **20/20 serial runs under CPU load**. All 30 `os.availableParallelism()` busy-loop siblings remain alive at every run boundary and are killed/reaped in `finally`. No forced clock, synthetic interleaving or aggregate load cap is used for this matrix. There are zero failures, signals or per-run timeouts.

Pinned base for every current comparison: `ace135c18058849d8be011c340899993afe5e05f`. Current branch: `mac/NX184F`. Native arm64; Node v24.22.2; 30 available CPUs. Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NX184F` (`$OUT`). Prior evidence under `/Users/macstudio/hp-world-work/jobs-out/NX184` is read-only historical input.

## Reviewed source and scope

The required first command, `git merge --no-edit fix/NX184`, failed because that ref is absent on this host. The matching host branch `mac/NX184` is commit `e44bfe07e260b0547a151f1eb02654c2f1859b74`; its single commit changes exactly the reviewed test/report. `git merge --no-edit mac/NX184` succeeded as `39363d0b873e02d075f18aac6961767b07fcd7d8`. The merge introduces only `server/test/life2_http.test.js` and this report relative to the pinned base. The stale local base ref is never used.

The final test blob is `df4c91560de9c824f52ae93357c7e833b645b7d7`, SHA-256 `0208da3f67c3455e8457ab0f8f5397816c36eb8be009ea61ab005ccfcb5ee2fb`. It matches the reviewed branch byte for byte before/after every load run. NX184F makes no further test or server change. `server/src/game/life2.js`, both API files, `world_v2_http`, shared modules and helpers remain byte-identical to the pinned base.

`CLAUDE.md` and the relevant testing material in `KNOWLEDGE.md` were read. `phaseD/jobs/NX184.md` is absent from this checkout and from the local Git history for that path; no attachments were supplied. The reviewed NX184 report and this follow-up's explicit rules supply the available original context. A1/A3/A4/A5 were accepted by review; current checks below supplement that evidence. Knowledge notes stay in this permitted report because `KNOWLEDGE.md` is outside WRITE_SET.

## Why the logged state 401 is expected

- `server/test/life2_http.test.js:16` explicitly sends **GET `/v1/life2` with no Authorization header**, before creating either guest, and asserts status 401.
- `$OUT/preload.mjs:13` restricts the observer to HTTP `/v1/life2`. At line 15 it labels any request without a JSON body `action: 'state'`; line 16 prints `{action,status,body}`. The historical NX184 observer has the identical lines. This label describes the HTTP state read.
- `server/src/api/life2.js:30` routes that GET through `account(req)`; lines 20–22 reject missing/invalid bearer claims with `401 unauthorized`. This is the expected route behavior.
- Actual binary WebSocket STATE is sent by `server/test/core_util.mjs:92`, separately from fetch, and is not logged by this HTTP observer. Authentication readiness cannot be inferred from the misleading HTTP action label.

The historical rows 4/6/9 fail at `accepted()` in the earlier test, line 31: `fixture STATE must be accepted`, actual 0 versus expected 1. Their only HTTP entry is the initial expected 401 because they stop before the first buy. The old regex failed to extract that assertion; raw stdout/stderr contains it. Run 13 was SIGKILLed by the old aggregate watchdog. `401_diagnosis.json` retains all four failure classifications and confirms that the old `final_load.jsonl` and `development_load.jsonl` are byte-identical. Neither is counted as final-code validation.

The reviewed test already fixes the actual fixture ordering issue. `server/src/game/sim.js:77` encodes `lastSeq=0` before the first STATE; sequence/epoch alone can therefore match a pre-STATE snapshot. The current test's wait at line 29 also requires the real validator accepted count to advance exactly once. Lines 33–35 retain the verdict, active/WALK, pending=false, fresh timestamp and pose assertions before any command. Validator acceptance is counted at `server/src/game/validate.js:86`; the gateway applies accepted state and records its timestamp at `server/src/game/gateway.js:716` and `:735`. No session coordinate/timestamp/validator writes, sleeps, retries, widened status sets or removed assertions are introduced.

## Fresh validation

| Check | Result | Evidence |
|---|---|---|
| Unchanged final life2, real-time CPU load | **20/20 PASS**, 0 failures/timeouts/signals | `final_load.jsonl`, `final_load_summary.json`, `final_load.exit` = 0 |
| Unchanged world_v2, CPU load | **20/20 PASS**, 0 failures/timeouts/signals | `world_v2_load.jsonl`, `world_v2_load_summary.json`, `world_v2_load.exit` = 0 |
| New regression on exact pinned-base test | Expected FAIL, exit 1; first kite 409/`kite_weather_required` | `regression_base.json`, `.log`, `.exit` |
| Same regression on earlier acceptance barrier | Expected FAIL, exit 1; `fixture STATE must be accepted` | `regression_pre-barrier.json`, `.log`, `.exit` |
| Same regression on unchanged final test | PASS, exit 0; real pre-STATE snapshot interleaving | `regression_final.json`, `.log`, `.exit` |
| Plain life2 + world_v2 | PASS: 3 tests, 0 fail/skip; exit 0 | `plain.log`, `plain.exit` |
| End-of-work selected tests | 512 PASS / 3 base/env FAIL / 1 inherited SKIP; exit 1; 32/1415, `full=false` | `selection.json`, `selector.log`, `TEST_SELECT.txt`, `base_env_summary.json` |

Life2 test-process durations sum to **81,521 ms**; sibling startup through final reaping totals **81,692 ms**. Every row has exit, signal, per-run timeout, failing assertion/location (null on pass), every life2 HTTP status/body, raw stdout/stderr, source SHA-256 and live sibling counts. All 20 runs contain exactly the expected initial 401 and proceed to the successful authenticated command/read assertions. `$OUT/life2_http_test_js.load_cleanup.json` records `aggregateCap: null`, `perRunTimeoutMs: 90000`, sibling PIDs and `cleaned: true`. This is below the 100-minute bound. The world matrix sums to 155,446 ms, or 155,561 ms including sibling startup/reaping; its cleanup ledger also records all 30 siblings reaped with no aggregate cap. Both matrices preserve all 20 rows.

The rebuilt harness preserves the previous `repeat.mjs` flow but removes its ten-minute ledger/watchdog entirely, adds source/live-sibling checks, uses TAP and fixes assertion extraction. It runs one fresh Node process at a time and imposes only a 90-second timeout on each test process. No total timeout can truncate row 20. The unmodified original harness and historical artifacts remain untouched.

The new evidence-only `regression.test.mjs` executes the actual HTTP test at clock `1794445984722`, retaining all HTTP/result assertions. `source_variant.mjs` substitutes only the exact pinned-base test text (Git blob `1e888993f9c2e34c9e8fbe40dc9b8e46d3a6e272`) or the preserved earlier barrier text at the test's original module URL; imports resolve to the unchanged current production source. The `base` variant fails for the weather defect; `pre-barrier` and `final` additionally hold only the first actual client STATE until a genuine pre-STATE snapshot is delivered. They fail/pass respectively for the acceptance barrier. There are no fabricated packets, sleeps or retried requests. Full argv, status/body and stacks are retained per variant. The initial wrapper attempt inherited `NODE_TEST_CONTEXT` and executed no child tests; its files are retained with the `development_regression_` prefix and excluded. The corrected wrapper removes that variable and asserts that real HTTP responses exist.

The original accepted A1 evidence is historical: `stress_base.jsonl` 20/20, the 25-start HTTP clock sweep (two kite-weather rejections), exact weather red 20/20, final clock green 20/20, earlier barrier red/final green 20/20, and the original world load 20/20, all under the NX184 output directory. These runs used its historical base; they are not relabelled as fresh runs against the current pinned base. The fresh regression above rechecks the exact current pinned test.

Commands (load commands use the worktree's `server` cwd):

```sh
node "$OUT/repeat.mjs" --runs 20 --file test/life2_http.test.js --load
node "$OUT/repeat.mjs" --runs 20 --file test/world_v2_http.test.js --load
# Both commands have 90000 ms per-run deadlines inside the harness; no aggregate cap.
NX184F_REGRESSION_VARIANT=base node --test --test-reporter=tap "$OUT/regression.test.mjs"
NX184F_REGRESSION_VARIANT=pre-barrier node --test --test-reporter=tap "$OUT/regression.test.mjs"
NX184F_REGRESSION_VARIANT=final node --test --test-reporter=tap "$OUT/regression.test.mjs"
# Regression wrapper: 120 s per variant; child: 90 s.
node --test --test-concurrency=1 test/life2_http.test.js test/world_v2_http.test.js
# Plain run: 300 s external timeout.
# From the worktree root, each selector invocation is bounded externally:
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base ace135c18058849d8be011c340899993afe5e05f --json --no-cache
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base ace135c18058849d8be011c340899993afe5e05f --run --no-cache
```

Literal selector footer:

```text
TEST_SELECT pass=512 fail=3 files=32 ms=838395 skip=1
```

Preflight JSON records `full: false`; execution records `selected=32/1415 full=no`. Exactly one `--run` invocation completed, with no full suite. The selected life2 test passes. The inherited skip is `R0_OV` not set.

All three selected failures reproduce on the exact pinned base, with a clean working tree and HEAD equal to the pinned SHA. They are **base/env**, and none is attributed to this deliverable:

| Selected failure | Fresh pinned-base evidence | Classification |
|---|---|---|
| `tests/v2/i1e_activation.test.mjs:153`, detached-grandchild cleanup | Same `ENOENT: no such file or directory, scandir '/proc'`; exit 1, no timeout; test blob `6604fe97dc8ded023ea55cc904a7d896cd3eebe2` on both sides | base/env |
| `tests/pages/build_pages.test.mjs:175`, HEAD build plan | Same source-context refusals; exit 1, no timeout | base/env |
| `tests/pages/build_pages.test.mjs:449`, guarded CLI fixture | Same refused build and expected status 2 versus actual 1 at line 472; exit 1, no timeout | base/env |

`base_env_summary.json` verifies every captured source-context occurrence: **3942 occurrences / 1540 unique diagnostics**, including identical duplicate counts. The selected and base count-map SHA-256 is `8d8d9843a250fd495d78c7c0baf4bf6a613d5de6734c86cebf1deadff445ff69`. No diagnostic occurrence is omitted by the extractor. Full raw output is retained in `base_env_pages.log` and `selector.log`.

`compare_base.py` temporarily saves the two owned files, checks out only their different tree state by switching to the exact pinned commit, requires a completely clean base status, and runs only those three named failing cases (I1e deadline 120 s, Pages deadline 600 s). It restores the branch/HEAD and both candidate files byte for byte in `finally`. `base_comparison.json` records argv, clean HEAD/status, matching test blobs, expected failing exits without timeouts, and successful restoration. No production file outside WRITE_SET changes in either tree transition. The Pages CLI case is the existing dry-run/stub fixture; no real account, publication or deployment is used.

The Linux-only I1e census leaves its synthetic detached fixture processes after the recorded error. `selector_i1e_cleanup.json` and the base case's cleanup rows identify only each run's own parent/grandchild through PID ancestry (and a job-specific temporary path on the base). Those processes are killed after the failure is recorded; no failure is suppressed or counted as PASS. Processes belonging to other jobs are untouched.

Current exact-base command, from the worktree root:

```sh
python3 "$OUT/compare_base.py"
```

## Remaining gaps and review

The final life2 load gap identified by review is closed. The fresh world repeat and plain run also pass. The selected tests have no introduced failure; all three failures are confirmed base/env on the exact pinned commit. There is no remaining owned validation gap for NX184F. The missing original spec path is an input-availability limitation, recorded above. No server race is demonstrated; no server change is needed. This task makes no GPU, browser, deployment, release or broader product-readiness claim.

The scope/brand audit checks exactly the two WRITE_SET paths, all eight inherited source contracts and preservation of all 13 original HTTP/result assertions in order. The final audit passes: 8/8 contracts, 13/13 assertions retained, zero brand hits and zero read-only-source differences. Results are retained in `audit.json`, `scope.json` and `self_review.md`; `sibling_liveness_after.json` confirms all 60 busy-loop process instances are gone after their load groups. Both required output reports are byte-identical to this file. Completed work is committed on `mac/NX184F` using a Vietnamese message and the required co-author trailer. No push, deployment, credential access or child agents.

STATUS: GO
