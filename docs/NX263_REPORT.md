# NX263 report

Outcome: **NO-GO**. The required read-only jobs3 rollback test fails when PGlite starts taking pg's deferred economy batch path; the new transaction contract tests pass.

Base and dispatch HEAD: `34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7`; implementation branch: `mac/NX263`.

Implementation commit: `b2cd6f9a857ccc8828e3419f7f59722aebd4443b` (only `db.js` and the new regression). The final report is committed separately. This code commit also satisfies existing tests which require source bytes to match the tracked Git blobs; it does not change any test assertion.

PGlite now exposes the same enumerable `q.beforeCommit(work)` registration method as pg. It awaits deferred work in registration order after the body, including callbacks appended while draining, then sets the existing implicit COMMIT watermark. The body result is preserved.

Production scope is limited to the transaction interface comment and the PGlite transaction callback in `server/src/db/db.js`. The exported pg `runTx`, pool metrics, connection construction and other public query methods are unchanged.

## Verdict and caller blocker

NO-GO: `server/test/jobs3.test.js`, test `aggregate failure rolls back contract, wallet and XP together`, fails at line 91 with `Missing expected rejection` for `/aggregate_unavailable/`. The required eight-file caller command has 120 pass / 1 fail / 0 skip, exit 1. A bounded exact-file control on the pinned base passes all 11 cases; the identical candidate file run has 10 pass / 1 fail / 0 skip.

The read-only fixture throws only when `params?.[2] === 'job_gross'`. Before this change PGlite has no `beforeCommit`, so jobs use per-statement aggregate writes with that positional parameter. With the required method present, `deferEconomy` batches its records into one JSON parameter and the fixture no longer injects its error. pg already exposes the method and takes that deferred branch. This comparison establishes the branch/parameter contract; it is not native pg integration evidence. The requested caller gate requires NO-GO for this difference. No caller, fixture, existing assertion or optional fallback was edited, and the method was not hidden from spread wrappers.

## Reproduction and evidence

Native evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NX263` (`$OUT`). Every long command uses `$OUT/deadline.cjs`; the wrapper also reaps its dedicated process group. No packages were installed or downloaded. Node v24.22.2 / darwin arm64 resolves the preinstalled `@electric-sql/pglite` and `pg` from this checkout (`admission.txt`). External pg was not used; the new pg tests exercise actual exported `runTx` with a fake EventEmitter client.

The immutable base above is used everywhere; no comparison uses the local `noibo` ref. `dispatch-head.txt`, `base-contracts.txt`, `base-production-unchanged.txt` and their exit records preserve admission and the regression-first source check. The new test's SHA-256 is `cff2eb69aba648a0d444e30a3afbd17fa6c1fc405cfee1416e37b25edd5a6c81` and is identical for red and green. Candidate `db.js` SHA-256 is `6ee8da4cb5a464f3fee68b07f7294921e86a2afcf422429027dfeeba1fe5b34f`; the base DB blob is `3606afa726afd3ae8767a74260f60f717099e9be`.

Commands ran from the implementation root, with `set -o pipefail`; legacy runs unset `TEST_DB_URL`. Controls used an owned detached worktree at `$OUT/base-control`, created with `git worktree add --detach` at the pinned base and linked only to preinstalled modules. Their scratch is owned under `$OUT/tmp`. The base worktree was verified clean at the pinned SHA and removed after controls (`base-worktree-final-*`, `base-worktree-remove.exit`: 0). No shared cleanup was performed.

```sh
deadline 300 node --test --test-concurrency=1 server/test/nx263_before_commit.test.js > "$OUT/base-red.tap" 2>&1
deadline 300 node --test --test-concurrency=1 server/test/nx263_before_commit.test.js > "$OUT/final.tap" 2>&1
deadline 900 node --test --test-concurrency=1 server/test/db.test.js server/test/j6_db_client_error.test.js server/test/nx185_pool_metrics.test.js server/test/v2_g0b_hooks.test.js > "$OUT/related.tap" 2>&1
deadline 1200 node --test --test-concurrency=1 server/test/economy.test.js server/test/jobs3.test.js server/test/quest3_metrics.test.js server/test/nx176_jobs_limits.test.js server/test/clubs.test.js server/test/clubs_api.test.js server/test/nx143_event_relationship.test.js server/test/nx149_committed_help.test.js > "$OUT/callers.tap" 2>&1
```

| Evidence | Exit | Pass / fail / skip | Result |
| --- | ---: | --- | --- |
| `base-red.tap` | 1 | 6 / 7 / 0 | Named missing-method assertion after successful real minimal table setup, not setup failure; zero cancellations/TODOs |
| `final.tap` | 0 | 13 / 0 / 0 | Identical regression file; zero cancellations/TODOs |
| `related.tap` | 0 | 58 / 0 / 0 | Existing db, j6, NX185 pool metrics and G0b tests unchanged |
| `callers.tap` | 1 | 120 / 1 / 0 | Only the caller blocker above; command started at 11:26:52 UTC, about T+4 minutes, immediately after compilation |
| `base-jobs3.tap` | 0 | 11 / 0 / 0 | Exact-file pinned-base control |
| `final-jobs3.tap` | 1 | 10 / 1 / 0 | Same missing rejection on candidate, with the same scratch configuration as base |

Both exact-file jobs controls run `deadline 300 node --test --test-concurrency=1 server/test/jobs3.test.js`. No name pattern filters the required caller or related commands.

## Transaction boundaries covered

The 13 new cases cover a real minimal in-memory PGlite audit table and the same ordering/result contract through actual pg `runTx` with a fake transport. They verify body result identity; deferred audit visibility after completion; async `query`, `one` and `exec` through the captured handle; multiple callbacks; appended callbacks running after already queued work; an enumerable method surviving `{ ...q }`; and no transaction settlement or COMMIT watermark while deferred work waits at a controlled promise barrier.

Each driver has separate body-throw, body-SQL-failure, deferred-throw and deferred-SQL-failure cases. They require rejection, stop later callbacks, assert exactly `{ commitSent: false, commitReplied: false }`, and immediately recover through the same public transaction API. PGlite must have zero committed body/deferred rows before recovery and only the recovery transaction's rows afterward. Fake pg checks BEGIN/ROLLBACK ordering, no COMMIT on failure, release arguments and removal of its error listener. The genuine implicit-COMMIT deferred-constraint violation in PGlite, and a simulated SQLSTATE ERROR reply to pg COMMIT, both require true/true outcome flags, followed by successful recovery. No after-commit effects, callback retries or failure swallowing were added.

## Affected selector

`SELECTOR=/Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs` and `BASE=34d36c5ae5510e82424ba7bb19aa8eb584cd5eb7`:

```sh
deadline 180 node "$SELECTOR" --base "$BASE" --json --no-cache > "$OUT/test-select-plan.json"
deadline 1800 node "$SELECTOR" --base "$BASE" --run --no-cache > "$OUT/test-select.log" 2>&1
```

The inspected plan has `full=false`, 337 / 1,474 selected files and exactly the three WRITE_SET paths changed. The new regression is included. The full suite was never run.

The exact CLI command reached its 1,800-second cap, exit 124, during server file 53 / 273 (`server/test/fix1_regress.test.js`). It produced no final `TEST_SELECT` line; none is fabricated for that attempt. `selector-progress.json` records the active worker and `selector-watch.log` verifies termination of the owned process tree. The first 52 server files had finished; file 53 is included again in the resume.

| Completed original group | Pass / fail / skip |
| --- | --- |
| root + net | 53 / 0 / 3 |
| v2 | 662 / 15 / 1 |
| Pages | 50 / 2 / 0 |
| other (including script hygiene) | 261 / 0 / 0 |

The remaining server files were resumed sequentially, each command bounded to 1,800 seconds. `$OUT/resume-selector.mjs` calls the **same staged selector's exported `runTests` and `loadSerial`**, using only the original inspected plan's server suffix, unchanged concurrency/serial settings and the pinned base. It does not recompute a broader selection or edit any runner/test. Per-chunk plans, root PIDs, ownership watches, command exit files and literal runner summaries are retained.

```sh
deadline 1800 node "$OUT/resume-selector.mjs" chunk1 53 80 > "$OUT/test-select-chunk1.log" 2>&1
deadline 1800 node "$OUT/resume-selector.mjs" chunk2 133 80 > "$OUT/test-select-chunk2.log" 2>&1
deadline 1800 node "$OUT/resume-selector.mjs" chunk3 168 40 > "$OUT/test-select-chunk3.log" 2>&1
deadline 1800 node "$OUT/resume-selector.mjs" chunk4 208 40 > "$OUT/test-select-chunk4.log" 2>&1
deadline 1800 node "$OUT/resume-selector.mjs" chunk5 248 40 > "$OUT/test-select-chunk5.log" 2>&1
```

Chunk 1 (original server positions 53–132) completed normally, exit 1:

```text
TEST_SELECT pass=523 fail=3 files=80 ms=856306 skip=1
```

Its three failed files are `i1a_economy`, `i1e_internal` (both `base/env` below), and the required jobs3 caller blocker. Its existing skip is `J2F [pg]: a ban committed while the final account lock waits must be observed`, which explicitly requires disposable external PostgreSQL row locks. No new case was skipped. `chunk1-watch.log` confirms normal runner exit and no remaining owned descendants to reap.

Chunk 2 also reached its 1,800-second cap, exit 124, without a final `TEST_SELECT` line. Its global process-metadata monitor failed with `spawnSync ps ETIMEDOUT`; this failed monitor is retained in `chunk2-watch.log`. All 64 recorded process identities were checked gone (`chunk2-reap-recorded.json`, exit 0). Because the last verified active file was server position 168, subsequent chunks conservatively repeat from that file, and contain at most 40 files. The replacement monitor queries only owned PIDs and their children, records process start identities, and checks that no recorded owned processes remain. It never kills a shared process or port.

Chunk 3 (positions 168–207) completed normally, exit 1:

```text
TEST_SELECT pass=609 fail=1 files=40 ms=574258 skip=4
```

Its sole failed file, `nxzcap_port_room`, matches base below. Its run includes all 13 NX263 regression cases passing again, plus the unchanged NX185 consumer. `chunk3-watch.log` records zero remaining owned processes and zero monitor warnings.

Chunk 4 (positions 208–247) completed normally, exit 0:

```text
TEST_SELECT pass=237 fail=0 files=40 ms=410114 skip=2
```

`chunk4-watch.log` records zero remaining owned processes and zero warnings. Chunk 5 contains the final 26 files (positions 248–273); its command uses a maximum chunk size of 40 and the existing plan truncates it to 26. It completed normally, exit 0:

```text
TEST_SELECT pass=160 fail=0 files=26 ms=577749
```

`chunk5-watch.log` records zero remaining owned processes and zero warnings. `coverage.json` / `coverage.exit` (0) verifies **337 / 337 planned files covered**, `full=false`: 64 completed non-server files, the original 52-file server prefix, chunk 1's 80 files, chunk 2's conservatively verified 35-file prefix, and chunks 3/4/5's 40/40/26 files. No whole-run test total or `TEST_SELECT` line is invented for the two timed-out attempts. The raw timeout and monitor failures remain limitations of those attempts, even though the inspected file selection was completed through the resumed parts.

Confirmed `base/env` controls (none is the reason for NO-GO):

- `tests/v2/i1e_activation.test.mjs`: identical `I1e smoke timeout cleans a real detached grandchild before returning` failure on both sides, `ENOENT ... scandir '/proc'`. Base exact-file command: `deadline 300 node --test --test-concurrency=1 tests/v2/i1e_activation.test.mjs`, exit 1, 10 pass / 1 fail / 0 skip (`base-i1e_activation.tap`). The inherited helper continues its failed interval on Mac. Both workers required owned-process cleanup to finish; only workers verified by exact NX263 working directory and their descendants were killed. The failure remains recorded. Eight owned processes were reaped and checked absent; ownership snapshots and actions are in `i1e-owned-processes.json`, `i1e-owned-reap.log`, `i1e-reap-verify.txt`.
- `tests/v2/nx07_migration_scope.test.mjs`: both target-supervisor cases fail identically on Mac because NX75 explicitly requires Linux `/proc` and `prctl`; the mutation case passes. Base exact-file command: `deadline 300 node --test --test-concurrency=1 tests/v2/nx07_migration_scope.test.mjs`, exit 1, 1 pass / 2 fail / 0 skip (`base-nx07_migration_scope.tap`).
- `tests/v2/nx75_migration_fixture_lifetime.test.mjs`: four identical failures, including the 35-second startup-held assertion whose target cannot start on this platform, and three explicit Linux-supervisor errors. Base exact-file command: `deadline 300 node --test --test-concurrency=1 tests/v2/nx75_migration_fixture_lifetime.test.mjs`, exit 1, 2 pass / 4 fail / 0 skip (`base-nx75_migration_fixture_lifetime.tap`).
- `tests/v2/nx76_phone_fixture_ownership.test.mjs`: eight identical before-hook failures, `NX08 session startup failed: {"code":1,"signal":null}`. Their authority case bodies are not claimed to have run. Base exact-file command: `deadline 300 node --test --test-concurrency=1 tests/v2/nx76_phone_fixture_ownership.test.mjs`, exit 1, 0 pass / 8 fail / 0 skip (`base-nx76_phone_fixture_ownership.tap`).

`control-comparison.json` (exit 0) matches all 15 named v2 environment failures by file, source location, test name and normalized error against the pinned base, and independently verifies that the jobs3 blocker has zero base failures versus one candidate failure. Random owned scratch paths and timing suffixes are the only normalization in that comparison.

The two selected Pages failures also reproduce on base. The focused exact-file control is `deadline 600 node --test --test-concurrency=1 --test-name-pattern="$PATTERN" tests/pages/build_pages.test.mjs`, exit 1, 0 pass / 2 fail / 0 skip (`base-build_pages.tap`). Its exact pattern is:

```text
^(kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version\.json = HEAD|deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản)$
```

These are the only two selected names in that control: the HEAD build-plan assertion at line 175, and the dry-run/stub preflight exit-code assertion at line 449. Both fail on inherited source-context/static-build refusals. `pages-comparison.json` (exit 0) proves complete pre-stack assertion bodies are byte-identical: 2,183 and 2,188 lines respectively, SHA-256 `1d02c71acd7e2d96be61aa282919562ff9cfa1e38abbe650b28650c6408b6f9e` and `5cc943b9a4a76390bf72aaa4d476139d0d1fcaf64913c6a76532c04f04bd0ec6`. These are recorded as `base/env`, not a new build/source regression. No real deployment or login was performed.

Additional resumed server `base/env` controls:

- `server/test/i1a_economy.test.js`: `I1a durable reopen across VN midnight preserves fleet remainder, accrual identity and collection replay` fails before DB setup at its hard-coded `mkdtemp('/work/i1a-restart-')`. Exact-file base command `deadline 300 node --test --test-concurrency=1 server/test/i1a_economy.test.js` has 6 pass / 1 fail / 0 skip, exit 1 (`base-i1a_economy.tap`). No `/work` root or replacement fixture was created.
- `server/test/i1e_internal.test.js`: `I1e rejected options and startup timeout leave no generated fixture or child` reads unavailable `/proc/self/task/<pid>/children`. Exact-file base command `deadline 300 node --test --test-concurrency=1 server/test/i1e_internal.test.js` has 6 pass / 1 fail / 0 skip, exit 1 (`base-i1e_internal.tap`). The process ID is normalized only within this unavailable Linux path when comparing error bodies.

`i1a_economy-comparison.json` and `i1e_internal-comparison.json` (both exit 0) compare the named failure locations and complete pre-stack assertion bodies against chunk 1. They match after the stated process-ID normalization.

Further selected-file controls and resolved validation prerequisites:

| File / case | Base control | Candidate evidence and classification |
| --- | --- | --- |
| `nx102_route_census`: production discovery | Full exact file: `deadline 300 node --test --test-concurrency=1 server/test/nx102_route_census.test.js`, exit 0, 11 / 0 / 0; discovery 81.7 s | Initial selected discovery timed out at the unchanged 90 s limit. Both focused candidate and focused base replays then timed out identically: exit 1, 0 pass / 0 fail / 1 cancelled / 0 skip. Both completed the same census after the deadline, with 309 routes, 249 controls, 1,494 probes, zero coverage errors and zero new gaps. `nx102-discovery-comparison.json`, exit 0, proves the matching error, location, selection and totals. Classified `base/env`, retaining the earlier green full-base run to show timing variation. |
| `nx140_gateway_seq_fuzz`: async rejection and seeded sequence | `deadline 300 node --test --test-concurrency=1 server/test/nx140_gateway_seq_fuzz.test.js`, exit 1, 0 / 3 / 0 | Full candidate replay also 0 / 3 / 0. All three complete assertion bodies match after normalizing only owned evidence paths (`nx140-replay-comparison.json`, exit 0). The original selection failed only two of these cases. The seeded control reports `child-rss-ceiling` / `resource-baseline`; this is not a production capacity measurement. Both selected failures are `base/env`. |
| `nxzcap_port_room`: normal port route near-cap receipt | `deadline 300 node --test --test-concurrency=1 server/test/nxzcap_port_room.test.js`, exit 1, 0 / 1 / 0 | Same assertion at line 182: `groupRealPlayers` is 2, expected 0. `nxzcap_port_room-comparison.json` compares the full assertion body. Classified `base/env`; no player/device/bonus rule or test expectation was changed. |
| `nx112_u18_cohort`: two source-hash guard cases | `deadline 300 node --test --test-concurrency=1 server/test/nx112_u18_cohort.test.js`, exit 0, 6 / 0 / 0 | Pre-commit selection and exact-file candidate replay failed because `git diff HEAD -- server/src js/shared content` returned the 20-byte DB path instead of an empty diff. After the authorized code commit, the **identical full file** passes 6 / 0 / 0, exit 0 (`final-nx112_u18_cohort-committed.tap`). Resolved validation prerequisite; not an environment exemption or a test edit. |
| `nx152_workers`: abort before capture | `deadline 300 node --test --test-concurrency=1 server/test/nx152_workers.test.js`, exit 0, 15 / 0 / 0 | Post-commit focused candidate replay passes 1 / 0 / 0, exit 0 (`final-nx152-abort-replay.tap`). The initial pre-commit selected failure remains retained and is **not** claimed to match base. Its detailed assertion was not emitted before the outer chunk timeout. |
| `nx203_safety_routes`: exact 40-row policy | `deadline 300 node --test --test-concurrency=1 server/test/nx203_safety_routes.test.js`, exit 0, 18 / 0 / 0 | Initial selection failed after 169.97 s; the full candidate replay in chunk 3 passes. Initial failure is retained as unreproduced, with no environment exemption or claimed historical cause. Its detailed assertion was not emitted before the outer chunk timeout. |

Additional focused patterns, placed before the filenames exactly as run (outer deadline 300 s):

```text
^production discovery in both flag modes passes the reviewed ratchet without writing it$
^NX152 real uws[+]2 abort cleanup before capture$
```

The first pattern selects only the production-discovery case in `server/test/nx102_route_census.test.js` on both base and candidate; the second selects only the before-capture abort case in `server/test/nx152_workers.test.js` on candidate. Their `.pattern`, `.tap` and `.exit` files are retained. No source timeout, assertion, ratchet, allowance or fixture was relaxed. Twenty-three observed selected-case failures match base; the jobs3 blocker and the two unreproduced initial failures remain distinct.

## Contracts, scope and limits

All five source REQUIRES regexes match the pinned base (`base-contracts.txt`, exit 0). `createDb`, `runTx` and the exact `registerDbPoolMetrics` export match final source and have passing behavior tests. Relocated final anchors: `runTx:25`, `registerDbPoolMetrics:80`, `createDb:106`, PGlite registration `:195` and deferred drain `:197` (`final-symbols.txt`). The external `REQUIRES_LOG` dependency gate remains trusted depsd's responsibility; the Mac did not read the laptop log or fabricate a merge marker.

The bounded `check-scope.cjs` audit verifies that replacing only the PGlite block/header reproduces every base production byte, verifies Provides and behavior-log counts, and applies the current E10 census rules verbatim to the new test: zero external-input findings and no skip/TODO. Changed/untracked paths match only `server/src/db/db.js`, `server/test/nx263_before_commit.test.js` and this report. The existing j6, NX185, db, G0b and caller files remain read-only. No route, table migration, metric name, renderer/world code, census, helper, configuration, lockfile, generated asset or policy limit was changed. No diag/GPU measurement is appropriate to this DB-only scope; no native pg, production capacity or GPU claim is made. Native baseline controls do not establish historical CI causation or owner acceptance of the deliverable.

The current `tools/ci_brand_grep.mjs` changed-file API (`scanBrandText` with the validated current allowlist) checks only the changed JavaScript: `db.js` retains one existing lexical candidate on both base/final, and the new test has zero. Report prose is also scanned with `brandHits`. No brand allowance was added. Selected script hygiene passes in the original 261 / 0 / 0 other-group run; E10 is not selected, and its live rules are additionally applied to the new regression with zero findings.

The final bounded audit is `deadline 300 node "$OUT/final-audit.cjs"`; each individual source/brand check is bounded to 120 s. It retains `final-audit.log`, per-check `.exit` files, `scope-contracts.txt`, `brand-check.json`, `diff-check.txt`, `regression-hash-check.txt`, `changed-stat.txt` and `changed-status.txt`, and verifies identical native/repository report bytes. The final item-by-item PASS/FAIL review and final report commit SHA are retained in `$OUT/self_review.md`. The two unreproduced initial legacy failures are not waived, and the definite jobs3 caller failure is sufficient for NO-GO. No source assertion, skip, timeout, threshold, CI allowance, caller, census or fixture was edited to obtain a pass.

## NX263 (2026-11-12)

`beforeCommit` belongs on the transaction handle for both database drivers. Drain the same local callback array with an awaited `for...of` before PGlite returns to its implicit COMMIT; this also visits callbacks appended during the drain. A deferred callback must query through its captured transaction handle. Keep both outcome flags false until all pre-commit work succeeds, while preserving the true/true watermark for a genuine SQLSTATE error reply at COMMIT.

STATUS: NO-GO: jobs3.test.js aggregate rollback assertion expects a positional write failure that the newly enabled deferred batch path no longer injects
