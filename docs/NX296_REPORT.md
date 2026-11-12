# NX296: PERF1 statistics validation

BASE: `fc37caa1416af6a7da853d462802d1da7e5f7213`. Implementation branch: `mac/NX296`. Task date: 2026-11-12. Native arm64 CPU verification.

`signTest` now rejects sparse arrays and nonfinite or nonnumeric observations, counts strict negative wins and zero ties, and returns finite probabilities through 4096 nonzero observations. Small samples use exactly representable integer binomial arithmetic; larger samples sum modal coefficient ratios and normalize the upper tail directly. The arithmetic branch at 51 observations reflects integer representation, with no inference threshold.

`summarize` now rejects malformed frames and nonfinite or negative duration fields with the frame index and field name. It retains the first `dt:null` CPU interval, the existing histogram boundaries, floor-index quantiles and strict stall comparisons. Empty evidence has zero frames, elapsed time and counters, with explicit null for unavailable rates, quantiles, maximum and optional measurements. Missing or partial calls/render measurements remain unavailable. Unrepresentable rates become null; an overflowing elapsed total is rejected. A private median calculation avoids overflow for large finite call counts.

The report catch retains an invalid artifact and its error in the existing incomplete table. A source assertion proves this rendering path and the unchanged ordering of raw save, summaries and completion in `run`. A byte comparison proves that all source before the new helpers and all source after `summarize`, apart from this catch, remains identical to BASE. This includes run/resume, instrumentation, extraction, sampling, hashes and report tables.

## Commands and results

Paths: `OUT=/Users/macstudio/hp-world-work/jobs-out/NX296`, `INPUT=$OUT/input`, `SELECTOR=$INPUT/test_select.mjs`; `BASE` is the SHA above. All long commands use the trusted deadline wrapper. Test concurrency is one. CPU runner configuration uses four worker threads and four Go execution threads where applicable.

Gate | Exact command or recorded command source | Exit / result | Evidence
---|---|---|---
A0 | [A0_BOOTSTRAP_COMMAND.sh](/Users/macstudio/hp-world-work/jobs-out/NX296/A0_BOOTSTRAP_COMMAND.sh); `node "$INPUT/deadline.mjs" 60 node "$OUT/bootstrap-check.mjs"` | 0; exactly six regular input files | [bootstrap-check.json](/Users/macstudio/hp-world-work/jobs-out/NX296/bootstrap-check.json)
A0 | `node "$INPUT/deadline.mjs" 60 node "$INPUT/audit.mjs" inputs` | 0; manifest hashes valid | [a0-inputs.log](/Users/macstudio/hp-world-work/jobs-out/NX296/a0-inputs.log)
A0 | `node "$INPUT/deadline.mjs" 120 node "$INPUT/audit.mjs" contracts "$BASE"` | 0; all three REQUIRES match BASE | [a0-contracts.log](/Users/macstudio/hp-world-work/jobs-out/NX296/a0-contracts.log)
A1 | `node "$INPUT/deadline.mjs" 300 node --test --test-concurrency=1 tests/qa/nx296_perf_statistics.test.mjs` | 1 on untouched production source; 2 pass, 13 fail, 0 skip/TODO | [base-red.tap](/Users/macstudio/hp-world-work/jobs-out/NX296/base-red.tap)
A1 | Same command with `--test-reporter=tap` | 1; named 2048-observation and NaN-duration assertions fail behaviorally | [base-red-explicit.tap](/Users/macstudio/hp-world-work/jobs-out/NX296/base-red-explicit.tap)
A2 | Identical A1 command after the implementation | 0; 15 pass, 0 fail/skip/TODO | [final.tap](/Users/macstudio/hp-world-work/jobs-out/NX296/final.tap)
A2 | Same final command with `--test-reporter=tap` | 0; 15 pass | [final-explicit.tap](/Users/macstudio/hp-world-work/jobs-out/NX296/final-explicit.tap)
A2 | `node "$INPUT/deadline.mjs" 2400 node "$INPUT/audit.mjs" regressions` | 1; 141 pass, 2 base/env failures, 0 skip | [regressions.tap](/Users/macstudio/hp-world-work/jobs-out/NX296/regressions.tap)
A2 | `node "$INPUT/deadline.mjs" 300 node --test --test-concurrency=1 --test-reporter=tap tests/perf1_stall_metrics.test.mjs` | 0; all 11 existing PERF1 tests, unchanged | [existing-perf1.tap](/Users/macstudio/hp-world-work/jobs-out/NX296/existing-perf1.tap)
A2 | `node "$INPUT/deadline.mjs" 900 node "$OUT/extended-regressions.mjs"` | 0; G3e 18/18 and NX229 13/13, 0 skip | [extended-regressions.tap](/Users/macstudio/hp-world-work/jobs-out/NX296/extended-regressions.tap)
A2 | `node "$INPUT/deadline.mjs" 300 node "$INPUT/audit.mjs" references` | 0 | [references.log](/Users/macstudio/hp-world-work/jobs-out/NX296/references.log)
A2 | `node "$INPUT/deadline.mjs" 120 node "$OUT/extended-reference-check.mjs"` | 0; 22 searches, 82 unique hits, 33 unchanged read-only files | [reference-classification.json](/Users/macstudio/hp-world-work/jobs-out/NX296/reference-classification.json)
Math | `node "$INPUT/deadline.mjs" 60 node "$OUT/fixture-check.mjs"` | 0; 1378 exact count combinations, 19 independent 400-digit fixtures; max relative error 3.034829504248259e-15 | [fixture-check.json](/Users/macstudio/hp-world-work/jobs-out/NX296/fixture-check.json)
A3 | `node "$INPUT/deadline.mjs" 180 node "$SELECTOR" --base "$BASE" --json --no-cache` | 0; full=false, 45/1524 files | [test-select-plan.json](/Users/macstudio/hp-world-work/jobs-out/NX296/test-select-plan.json)
A3 | `node "$INPUT/deadline.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base "$BASE" --run --no-cache --concurrency 1` | 1; every final failure matches bounded BASE controls | [test-select.log](/Users/macstudio/hp-world-work/jobs-out/NX296/test-select.log)
A4 | `node "$INPUT/deadline.mjs" 120 node "$INPUT/audit.mjs" final "$BASE"` | 0; WRITE_SET and both Provides | [a4-final.log](/Users/macstudio/hp-world-work/jobs-out/NX296/a4-final.log)
A4 | `node "$INPUT/deadline.mjs" 90 node "$OUT/scope-check.mjs"` | 0; allowed source spans and existing tests preserved | [scope-check.json](/Users/macstudio/hp-world-work/jobs-out/NX296/scope-check.json)
A4 | `node "$INPUT/deadline.mjs" 120 node "$OUT/brand-scan.mjs"` | 0; validated repository allowlist, zero context/raw hits in all three changed files | [brand-scan.json](/Users/macstudio/hp-world-work/jobs-out/NX296/brand-scan.json)
A4 | `node "$INPUT/deadline.mjs" 30 git diff --check "$BASE"`; `node "$INPUT/deadline.mjs" 30 git diff --stat "$BASE"` | 0 | [a4-diff-check.log](/Users/macstudio/hp-world-work/jobs-out/NX296/a4-diff-check.log); [diff-stat.txt](/Users/macstudio/hp-world-work/jobs-out/NX296/diff-stat.txt)

The default native reporter emits spec output even for files named `.tap`; the explicit TAP pair preserves the red and green assertions in TAP form. The production diff at red capture is empty: [base-production.diff](/Users/macstudio/hp-world-work/jobs-out/NX296/base-production.diff). The new test source SHA-256 is `2dbe2e5f0bf897ab299a58c807b99ffcef381467414733d8b8801d88fcb4c3ee` and its assertions remained unchanged between that red capture and the final run.

Literal final selector output:

`TEST_SELECT pass=583 fail=17 files=45 ms=729171 skip=10`

The staged and canonical selectors are byte identical; SHA-256 `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`. The plan was inspected before execution and never requested the full suite.

## BASE controls and selected failures

BASE controls use a detached checkout of the pinned SHA under OUT. Its server dependencies point to the same preinstalled directory as the implementation checkout; no packages were installed. BASE commands, cwd, exits, names and counts are recorded in [controls/base.json](/Users/macstudio/hp-world-work/jobs-out/NX296/controls/base.json). Matched candidate controls for 7 files are in [controls/candidate.json](/Users/macstudio/hp-world-work/jobs-out/NX296/controls/candidate.json); the final selector supplies the candidate page-build result. The controller invokes primer `planRuns` for the real loader and cwd, concurrency one, with bounded exact-file commands. The control driver is [run-controls.mjs](/Users/macstudio/hp-world-work/jobs-out/NX296/run-controls.mjs).

File | Failed cases | Classification / evidence
---|---:|---
`tests/nx86_mackit_negative_fixture.test.mjs` | 4 | base/env; [controls/base-tests_nx86_mackit_negative_fixture.test.mjs.tap](/Users/macstudio/hp-world-work/jobs-out/NX296/controls/base-tests_nx86_mackit_negative_fixture.test.mjs.tap)
`tests/v2/fixtures/nxjc/rendered.test.mjs` | 2 | base/env; [controls/base-tests_v2_fixtures_nxjc_rendered.test.mjs.tap](/Users/macstudio/hp-world-work/jobs-out/NX296/controls/base-tests_v2_fixtures_nxjc_rendered.test.mjs.tap)
`tests/v2/g16a_ingestion.test.mjs` | 1 | base/env; [controls/base-tests_v2_g16a_ingestion.test.mjs.tap](/Users/macstudio/hp-world-work/jobs-out/NX296/controls/base-tests_v2_g16a_ingestion.test.mjs.tap)
`tests/v2/i1e_activation.test.mjs` | 1 | base/env; [controls/base-tests_v2_i1e_activation.test.mjs.tap](/Users/macstudio/hp-world-work/jobs-out/NX296/controls/base-tests_v2_i1e_activation.test.mjs.tap)
`tests/v2/nx07_migration_scope.test.mjs` | 2 | base/env; [controls/base-tests_v2_nx07_migration_scope.test.mjs.tap](/Users/macstudio/hp-world-work/jobs-out/NX296/controls/base-tests_v2_nx07_migration_scope.test.mjs.tap)
`tests/v2/nx46_so_release_metadata.test.mjs` | 1 | base/env; [controls/base-tests_v2_nx46_so_release_metadata.test.mjs.tap](/Users/macstudio/hp-world-work/jobs-out/NX296/controls/base-tests_v2_nx46_so_release_metadata.test.mjs.tap)
`tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | base/env; [controls/base-tests_v2_nx75_migration_fixture_lifetime.test.mjs.tap](/Users/macstudio/hp-world-work/jobs-out/NX296/controls/base-tests_v2_nx75_migration_fixture_lifetime.test.mjs.tap)
`tests/pages/build_pages.test.mjs` | 2 | base/env; [controls/base-tests_pages_build_pages.test.mjs.tap](/Users/macstudio/hp-world-work/jobs-out/NX296/controls/base-tests_pages_build_pages.test.mjs.tap)

Every selected failed case is retained below; each appears in its BASE control:

- `tests/nx86_mackit_negative_fixture.test.mjs:8` — NX86 actual original consumer passes inside a three-slot outer environment.
- `tests/nx86_mackit_negative_fixture.test.mjs:34` — NX86 supervisor reaps detached descendants and removes owned fixtures on failure.
- `tests/nx86_mackit_negative_fixture.test.mjs:34` — NX86 supervisor reaps detached descendants and removes owned fixtures on abort.
- `tests/nx86_mackit_negative_fixture.test.mjs:34` — NX86 supervisor reaps detached descendants and removes owned fixtures on deadline.
- `tests/v2/fixtures/nxjc/rendered.test.mjs:19` — NXJc native origin Start remains reachable with the production stylesheet cascade.
- `tests/v2/fixtures/nxjc/rendered.test.mjs:32` — NXJcc native saving focus stays in the active dialog after disabling, resizing and both Tab directions.
- `tests/v2/g16a_ingestion.test.mjs:9` — G16a generator: all182 exact outputs reproducible with ICN1,196 symbols,198 IDs and0 gaps.
- `tests/v2/i1e_activation.test.mjs:153` — I1e smoke timeout cleans a real detached grandchild before returning.
- `tests/v2/nx07_migration_scope.test.mjs:12` — NX07 migration scope: migration 220 target accepts current catch-up.
- `tests/v2/nx07_migration_scope.test.mjs:17` — NX07 migration scope: G9r migration 240 target accepts current catch-up.
- `tests/v2/nx46_so_release_metadata.test.mjs:139` — NX46 portable ICN1-complete generation is deterministic and matches all 182 current outputs.
- `tests/v2/nx75_migration_fixture_lifetime.test.mjs:32` — NX75 lifetime: actual NX07 target cancellation drains startup before the next target.
- `tests/v2/nx75_migration_fixture_lifetime.test.mjs:88` — NX75 lifetime: actual G7 startup cancellation closes the acquired DB before game mode starts.
- `tests/v2/nx75_migration_fixture_lifetime.test.mjs:107` — NX75 lifetime: acquisition, assertion and cleanup faults retain ownership and rejection.
- `tests/v2/nx75_migration_fixture_lifetime.test.mjs:207` — NX75 lifetime: parent exit and deadline both reap detached owners before scratch removal.
- `tests/pages/build_pages.test.mjs:175` — kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD.
- `tests/pages/build_pages.test.mjs:449` — deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản.

NX86, NX07 and NX75 require Linux process facilities; I1e fails while reading `/proc`. The G16a and NX46 controls reproduce the current art metadata mismatch. Both page-build controls reproduce the same existing source-context refusal set and the dependent offline release-fixture failure. The two native origin tests fail under the CPU browser execution guard before a browser starts. These are base/env under the host attribution rule, with no change to their assertions or skips.

The classified regression run has one additional inherited failure and its parent summary: NX20 G5b compares geometry against a fixture that differs by floating-point rounding on this host. BASE and candidate each have 24 pass / 2 fail / 0 skip in the full NX20 file; the primary diagnostic is byte identical. [nx20-control-comparison.json](/Users/macstudio/hp-world-work/jobs-out/NX296/nx20-control-comparison.json) records that comparison.

The 10 inherited selector skips are two absent R0 attachment opt-ins and eight unavailable image-fixture prerequisites. Their complete names and reasons are in [selected-skips.txt](/Users/macstudio/hp-world-work/jobs-out/NX296/selected-skips.txt). All 15 new cases and all 11 existing PERF1 cases are native, executed and unskipped.

The CPU guard is applied only as external runner configuration through the preserved `NODE_OPTIONS`, appending `--import=$OUT/browser-execution-guard.mjs --import=$OUT/selected-worker-deadline.mjs`. It rejects configured native browser executable calls, records the denied attempt, and leaves ordinary process inspection available. It does not change test assertions, imports or selected files, and records browser cases as failures. [cpu-guard.log](/Users/macstudio/hp-world-work/jobs-out/NX296/cpu-guard.log) proves the denied start. The final worker wall bound is 900 seconds, with 120 seconds for the known I1e process leak and the prohibited native capture file. Owned signals require fresh ancestry and cwd checks under this worktree or OUT.

Earlier runner trials are preserved in `test-select-initial.log`, `test-select-cli-timeout.log`, `test-select-sandbox.log` and `test-select-short-worker-bound.log`. A sandbox trial blocked native process inspection. An overly short 120-second page bound stopped a child service and caused two extra NX106 failures; the final 900-second bound removes them. Those trial results do not supply final acceptance coverage. The ownership records for stopped trials and worker cleanup stay under OUT.

The final selector retains an auxiliary I1e cleanup diagnostic from an external supervisor check that counted its own inspection process. That check was corrected to exclude the exact inspection PID. Repeated full BASE and candidate I1e controls retain the same single `/proc` failure and record `SELECTED_WORKER_CLEANUP_OK`; the actual signaled children were verified as owned and stopped. These targeted controls resolve the supervisor diagnostic without changing a repository assertion.

## Reference, contract and scope review

The verified input records the trusted PERF1F merge evidence `NOIBO_MERGED PERF1F e7838a4d 19:39`. The three BASE regex contracts and both final exports are checked in [scope-check.json](/Users/macstudio/hp-world-work/jobs-out/NX296/scope-check.json). Dependency evidence comes from the attached manifest, with admission owned by the trusted precheck.

The full fixed-string BASE searches, including exact path:line source for every hit, are in [base-references.log](/Users/macstudio/hp-world-work/jobs-out/NX296/base-references.log). The classification in [reference-classification.json](/Users/macstudio/hp-world-work/jobs-out/NX296/reference-classification.json) extends the attached reference table to the pinned dispatch tree. New production helper names and diagnostic prefixes have no callers on BASE. The additional NX229 summary and G3e incomplete-list hits are independent functions covered by the 31 extra CPU tests. The other `finiteTree`, missing-observation and diagnostic-string hits are unrelated private helpers/messages; their files are checked byte for byte and syntax checked without executing graphics or server tools. Existing PERF1, shadow, UI3 and lean HUD tests remain unchanged.

E10 census passes all three cases and reports no new external inputs. The NX20 census case reports an empty missing list; its separate G5b failure is attributed above. Script hygiene passes all 87 cases, zero unallowlisted hits and zero stale rows. Existing fixture enumerations and test source bytes are unchanged.

The complete changed set is `tools/qa/j3_stall_probe.mjs`, `tests/qa/nx296_perf_statistics.test.mjs`, and `docs/NX296_REPORT.md`. New code adds no route, event, wire, content or entitlement key. The shared median and unrelated sign-test implementation remain untouched. The report in this repository and the native OUT report are identical. The final self-review is [self_review.md](/Users/macstudio/hp-world-work/jobs-out/NX296/self_review.md).

## Limits and risks

These CPU tests establish arithmetic accuracy and evidence validation. They do not measure a scene speedup, stall budget, GPU speed, historical CI cause or production capacity. World/render diagnostics and GPU evidence are N/A. Unavailable optional measurements remain null; elapsed arithmetic that cannot be represented fails explicitly. Downstream prevalidation belongs to its independent owner.

## NX296 (2026-11-12)

Normalize a large binomial tail around its modal coefficient rather than dividing overflowing sums by an overflowing power of two. Preserve exact small samples and verify balanced, extreme and subnormal tails with independent arbitrary-precision fixtures. Validate every observation before aggregation, retain legitimate zeros and first-frame CPU intervals, and represent unavailable statistics explicitly. When stricter validation throws, inspect same-file report catches so rejected evidence remains visible instead of disappearing from tables. Math fixtures certify statistics handling, not rendering performance.

STATUS: GO
