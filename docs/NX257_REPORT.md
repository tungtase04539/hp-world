# NX257 — Worker startup and proxied HTTP lifecycle

Base and initial HEAD: `34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7`. Branch: `mac/NX257`.
Evidence: `/Users/macstudio/hp-world-work/jobs-out/NX257` (`$OUT`).
Code commit: `7aafd03745e984bb1c4f7773530fc2f3539ed3dc`. The report commit is recorded in `$OUT/commit.txt`.

## Change

Every constructed Link is owned independently of readiness and descriptor admission. An initial failure sets stopping, prevents respawns, cancels readiness/FREE timers, removes each admitted descriptor once, closes the acceptor and joins every worker before rejecting. Late fatal/error events during cleanup remain diagnostic. The original error object is preserved; cleanup failures are attached as `cleanupErrors` and logged. Frozen errors retain their original identity and diagnostics are logged.

Shutdown cancels pending readiness, joins in-flight spawns, drains native WebSocket CLOSE records until exit, requests graceful stop and awaits forced termination when needed. Reentrant and repeated close calls share the same `closePromise`. Cleanup errors during close are reported through an AggregateError after joining. Existing deadlines, crash budget, health count, ring bytes/order and Conn implementation are preserved.

Dropping a Link detaches and marks all pending HTTP responses aborted before invoking callbacks. Exceptions, duplicate registrations, callback reentrancy, late registrations, habort/exit races and shutdown-flush races are covered. Stale send returns false without posting a response; sent responses keep their state.

Only the optional third argument's `WorkerCtor` is used for injection. The two-argument/default path remains the real Node Worker. `transport.js`, `worker_main.js`, `workers.test.js`, NX152 proof and the v2 harness remain byte-identical to the pinned base.

## Native admission and hashes

A0 passed on Node `v24.22.2`, `darwin`, `arm64`; this checkout's `loadUws()` returned non-null. `server/node_modules` resolves to `/Users/macstudio/hp-world/server/node_modules`. Both `server/package-lock.json` and the lock beside that installation have SHA-256 `938a8ec2efccbbc4cf0b82a9e1dadc1761c43119f146d91567381a2ae770eb34`. See `native-admission.json`.

Final SHA-256:

| File | SHA-256 |
| --- | --- |
| workers.js | `d23f61a7be20e46a18095722398304c7783a4c72acaf783b2641a66daea537ea` |
| nx257_worker_lifecycle.test.js | `d8976fe31ab77834083178c2472a0b4c43ca90e5e39d676d953647b2fdf360de` |
| fake_worker.mjs | `335150c6a8ed1cdb17d4238ef1cb0ae539593c5f1e9b7c7764808e90949ff141` |

## Red and green validation

`deadline` is the task's bounded Node wrapper at `$OUT/deadline.cjs`. Commands run from the implementation checkout unless an owned detached base checkout is stated. No full suite was run.

| Command/check | Exit | Result and evidence |
| --- | --- | --- |
| `deadline 480 node --test --test-concurrency=1 server/test/nx257_worker_lifecycle.test.js`, before production edits | 1 | 1 pass, 9 assertion failures, 0 cancelled/skip/TODO; `base-red.tap`, `base-red.sha256` |
| Identical lifecycle command, final source | 0 | 13 pass, 0 fail/cancelled/skip/TODO; `final.tap`, `final.sha256` |
| Identical final test and fixture on detached pinned base, same command | 1 | 1 pass, 12 assertion failures, 0 cancelled/skip/TODO; `base-worktree-regression.tap` |
| Final regression with pinned worker source loaded through an external control hook | 1 | Same 1 pass/12 failures; `base-final-regression.tap` |
| `deadline 900 node --test --test-concurrency=1 server/test/workers.test.js` | 0 | All 7 unchanged legacy cases pass, no skips; `related.tap` |
| `deadline 120 node server/test/nx257_worker_lifecycle.test.js --nx257-native-child` | 0 | Real uWS, two real workers, ephemeral loopback HTTP, protocol PING/PONG, double-close identity, two joined workers, zero remaining workers/MessagePorts; `native-smoke.json` |
| `deadline 120 node --test --test-concurrency=1 tests/e10_hermetic_census.test.mjs tests/tools/script_hygiene.test.mjs` | 0 | 90 pass, no failures/skips; `hygiene-bound.tap` |

The first red trace contains the required named assertions: `startup rejection must join every spawned worker` (two workers remained live) and `worker death must mark the awaiting HTTP response aborted` (false). These were behavior failures with working injection, not missing-port/import/setup errors. The baseline native child passed. Three additional boundary cases were then added without weakening these assertions; the final test bytes also fail on the pinned base as above.

The EventEmitter fixture owns real exit/termination promises. Seventeen injected scenarios record initial and remaining live worker, descriptor, timer and HTTP counts. All seventeen start and finish with zeros; created-worker totals are recorded separately. `resource-counts.json` retains every snapshot. Coverage includes second-start failure, descriptor-add failure and retained cleanup errors, timeout, worker error, constructor failure, exit during admission, admitted-worker death during another readiness wait, close with a stalled/late-ready respawn, ready/FREE timers and HTTP abort races/reentrancy. The fixture is not native success proof.

## Affected selector and environment controls

`SELECTOR=/Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs`; every base/diff target uses the pinned SHA above.

- `deadline 180 node "$SELECTOR" --base 34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7 --json --no-cache` exited 0. Inspected `full=false`, 194 selected of 1,474, including the new regression; the changed-file inputs include its fixture. See `test-select-plan.json`.
- The exact 1,800-second CLI run completed the 46 non-server files and expired during the serial server group. Its completed group results are retained in `test-select-groups-completed.log`.
- The remaining 148 planned server files were run through the unchanged staged selector’s exported `runTests` API, using its same Node arguments and concurrency 1 (`resume-selector.mjs`, bounded at 2,700 seconds). No selected file was omitted; `selector-coverage.json` verifies the union against the original 194-file plan.
- Literal selector result: `TEST_SELECT pass=1031 fail=8 files=148 ms=1686368 skip=4`. The API returned 1; the surrounding cleanup supervisor ended 137 after this complete result had been recorded. Both outcomes are retained.
- Across all completed groups: 194 files, 1,575 passes, 11 failures and 6 existing skips. All 13 NX257 cases also pass inside the selected run. The known failures and reruns below are retained separately rather than rewriting the selector totals.

Confirmed `base/env`: `tests/v2/i1e_activation.test.mjs`, exact pattern `^I1e smoke timeout cleans a real detached grandchild before returning$`, passed before the filename in the focused command. Base and final both exit 1 with one uncaughtException failure, `ENOENT: no such file or directory, scandir '/proc'`, zero skips/cancellations and no timeout/signal after owned-child cleanup. The legacy helper/test are unchanged. See `base-i1e-reaped.tap`, `final-i1e-reaped.tap`, their command JSON and `i1e-base-env-comparison.json`.

The two selected Pages files also fail the same 150-second owned-file control on base and final. Both report file-level `ERR_TEST_FAILURE` / `SIGKILL`, with one failure and no skips/cancellations. Their source bytes are identical. Original unbounded selected attempts and a Node `--test-timeout` control did not complete, so the final selector supervisor bounds those two owned file processes while preserving their failures in the selector results. No test assertion or CI configuration changes. See `pages-base-env-comparison.json`, `base/final-*-file-bound.tap` and `page-file-stops.jsonl`.

That Linux helper also uses `/proc` for cleanup. A bounded external reaper verifies the fixture command (or the exact orphan interval source with PPID 1), exact owned working directory, descendant parent IDs and process start time before killing only owned fixture processes. The selector watcher invokes it after the already-confirmed named failure, without changing tests or assertions. See `legacy-fixture-reap.jsonl`.

Host Git configuration pointed ordinary worktree queries at another job's directory. Shared configuration was left untouched. A job-local Git binding explicitly selects only this checkout and its owned base checkout; init/clone and private fixture repositories use ordinary Git. Interrupted host-context/calibration/slow-host runs and their exit 124 logs are retained, with corrections explained in `host-git-context.txt`. The calibration's invalid fixture-init result is not counted as a product or base/env failure; corrected `base-gfx_ktx2.tap` passes 14/14. Independent base/final esbuild admission controls pass in both supported execution modes; no esbuild setting was changed for acceptance.

Additional selected controls:

- `server/test/i1e_internal.test.js`: the exact named startup-timeout case fails identically on base/final with missing `/proc/self/task/PID/children`; `internal-base-env-comparison.json` records the focused pattern and both results. **base/env**.
- `server/test/nx140_gateway_seq_fuzz.test.js`: all three failures also occur on the pinned base. The harness hits `child-rss-ceiling` before replay verification on this Mac. Assertions, memory ceilings and runtime flags remain unchanged. **base/env**.
- `server/test/nxzcap_port_room.test.js`: the exact near-cap/reconnect case fails at line 182 with `2 !== 0` on both base and final. **base/env**.
- `server/test/nx112_u18_cohort.test.js`: its source-identity checks require committed source. After the code commit, the unchanged file passes 6/6; pinned base also passes 6/6. Initial setup failures remain in the raw selected log.
- `server/test/demo_feedback.test.js`: one selected process hit native V8 `ThreadIsolation` / Wasm `Check failed: end > addr.`. This is retained as an **unreproduced legacy runtime flake**, not labelled base/env: exact-file base/final reruns pass 7/7, five further baseline native-reporter runs pass 7/7 each, and the 24-file pinned-base batch passes 138/138. The post-commit three-file rerun reports `TEST_SELECT pass=13 fail=3 files=3 ms=136670`, with only the already-matched NX140 failures. No V8/JIT flags were changed.

See `additional-controls.json`, `postcommit-selected.log`, `base-prefix-control.log`, all failed controls and rerun logs. Required new/native/legacy worker commands finish successfully; no change outside WRITE_SET is needed. The laptop CI still reruns the legacy set on Linux under the host policy.

## Contracts, scope and limits

All five REQUIRES patterns match pinned-base source; all three Provides patterns match final source (`contracts.json`). Their behavior is exercised by the lifecycle tests, native child and unchanged worker tests. `source-invariants.json` verifies identical ring/Conn prefix, unchanged deadlines/crash budget and unchanged default consumers.

Changed-file brand checks use the current `scanBrandText` API for all three code files and `brandHits` for this report. The focused E10/script-hygiene checks have no new findings; `new-input-census.json` additionally applies E10's input rules directly to both new server test files, with zero hits. No census or allowance was edited.

The delivery contains exactly the four WRITE_SET paths. `scope.json` records changed/staged/untracked files and diff stat against the pinned base. No caller, route, wire, metric, table, content, renderer, world, asset, package, lock, CI or shared tool was changed. No renderer/world edit requires diag/GPU validation. No installation, download, push, deployment or release was performed. Native evidence covers boot/HTTP/PING/shutdown only; it makes no production-capacity, GPU-performance, historical-CI or owner-approval claim.

The owned detached baseline checkout is removed after its controls. Final scope, report consistency and commit evidence are recorded in the output directory; `self_review.md` maps every TASK and A0–A4 item to its command, exit and evidence.

## NX257 (2026-11-12)

Track worker ownership independently of native admission. Close must cancel readiness and join pending spawns as well as published workers. HTTP abort processing must mark and detach the complete pending batch before callbacks, since callbacks can register callbacks, send another response or call close again. Failure-injection fixtures prove cleanup boundaries; a separate native child and unchanged consumers prove the default native path. On macOS, retain exact pinned-base controls for Linux-only helper failures and reap only verified owned children.

STATUS: GO
