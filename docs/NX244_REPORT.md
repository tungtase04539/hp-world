# NX244 benchmark consistency report

The schema v1 validator rejects contradictory verdicts and impossible measurement rows. The final new regression has **257 pass / 0 fail / 0 skip / 0 TODO**; the unchanged bench neighbor has **13 pass / 0 fail / 0 skip**. This is pure CPU validation of synthetic data. GPU, browser, visual, performance and owner approval are N/A for this package.

## Source and scope

- Captured HEAD and pinned comparison base: `97e97eaf5433f7f7cdb9e4aac082621014baf31d`; own branch: `mac/NX244`.
- Native environment: `darwin/arm64`, Node `v24.22.2`. No install, download, attachment, push, deployment, release or child agent was used.
- Started 2026-11-12 11:47:41 UTC; final feature edits were 11:55:55 UTC, before the 13:02:41 UTC feature stop. Hard stop: 14:07:41 UTC. See `feature-freeze.json`.
- Only `js/gfx/bench_schema.js`, `tests/gfx_nx244_bench_consistency.test.mjs` and this report are changed. All production edits are inside `validateBench`; the schema version, exports and caller signature are retained. `bench.js` and `budget.js` remain byte-identical to the base.
- Evidence root: `/Users/macstudio/hp-world-work/jobs-out/NX244`. Every long command used the task's local `deadline.mjs` through `dl`; `commands.log` records command arguments and exits. The selector resolved exactly to `/Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs`.

| Source | Base SHA-256 | Final SHA-256 / bytes |
| --- | --- | --- |
| js/gfx/bench_schema.js | 36c15a0a7531bd1b285e54047a5d1d5db7351ec5addbf596bac56eed7ef1ddaa | 56a1d43d69d0418ab83e6960a13feee7e331591d8f2e4b7067b7b31fc1106248 / 6780 B |
| tests/gfx_nx244_bench_consistency.test.mjs | new | aeab091b8eb08948a3e5b83220208520045b14ed99e49514ad4091be69d1ab22 / 13982 B |
| js/gfx/bench.js | 2ac4401781c7fb6ea7468b70ea5fe1633d873a6dd48f7009dace39e028be4f83 | unchanged |
| js/gfx/budget.js | 7ed942afa76e05c83262ee9407024132ead22a5681489f86690989aee12d4461 | unchanged |
| tests/gfx_bench.test.mjs | e1b717108c7fad0908baa95889a12abac012343cd01309ad1d839ac591fc7ea8 | unchanged |

All ten admission source hashes are in `requires.json`; final hashes, scope, purity and brand results are in `final-source-audit.json`.

## Root cause and behavior

The former validator checked evaluation field types without comparing verdicts with their values and limits, checking top-level pass against failed rows, or validating share entries. It also accepted percentile inversions, scene GPU measurements with no timer results, zero/out-of-range render scales and fractional counters.

A shared local row validator now requires boolean verdicts to have finite value/limit, no active skip and exact `ok === (value <= limit)`. Null verdicts require one of the existing skip reasons: `missing`/`no-gpu-timer` require a null value and finite limit; `not-applicable` requires a null limit and permits either a finite or null value. Share records additionally check group/key strings and a finite share. Errors identify collection indices and fields, including null, primitive, array and sparse entries. A supplied evaluation profile must equal the containing report profile.

Only explicit failed budget rows prohibit `pass=true`. Failed provisional shares do not determine pass; `pass=false` is allowed without a failed row. No metric becomes mandatory and unknown extensions remain accepted. The existing empty/aborted template is retained across all five profiles.

Known frame percentiles are compared in order within each overall/scene window, even across null gaps. Empty null windows remain valid. `gpuTimer=none` requires null GPU data at device, overall and every scene. Window scale is finite in (0,1], and frame/program/dropped/stall counters are nonnegative integers. Present numeric minute scale/program data receives the same range/integer checks while existing nullable minute measurements remain valid. Independent component or scene percentiles are never summed or equated.

## TASK and A0-A6

| Requirement | Result and evidence |
| --- | --- |
| TASK 1: consistent verdict/skip/pass; pure v1 API and templates | PASS: first failing regression, 257 final cases, empty/aborted controls, `final.tap`, `contract-evidence.json`; budget policy unchanged. |
| TASK 2: share records, safe malformed rows, profile and legacy/extensions | PASS: indexed row/share mutations in report and scene evaluations; missing optional profile/target/source/provisional fields and unknown fields accepted. |
| TASK 3: ordered windows, scene GPU null policy, scale and counters | PASS: all three fixture windows, null gaps and equality, mixed timers, scale boundaries and integer controls; independent p95 controls retained. |
| TASK 4: table-driven real templates plus complete in-test fixture; no mutation/throws | PASS: five profiles, aborts, skipped not-applicable rows and provisional failures; repeated object/JSON validation and frozen input. |
| A0: instructions and pinned source contracts | PASS: read CLAUDE.md and relevant KNOWLEDGE.md X0b/E10 sections. No applicable AGENTS.md or APPROACH_NX244.md exists in this worktree. All 6 source REQUIRES pass with JS RegExp flag m on `git show BASE:path`; `requires.json`, `source-gates.log`, `knowledge-anchors.txt`. Log admission was supplied upstream; a live final_gate.log was not an admission input here. |
| A1: pre-edit census and callers | PASS: `census.txt` (206308 B) records paths/exports and census/snapshot/allowlist/fixture enumerations from the pinned base. Existing gfx_bench owns empty/malformed controls; bench_smoke validates generated reports. No enumeration, fixture or CENSUS_ALLOW edit is needed. |
| A2: failing first, then zero required failures/skips | PASS: original production run `base-red.tap`: 245 tests, 71 pass / 174 fail / 0 skip; first assertion is true !== false for explicit failed row with pass=true. Final test file on detached base: 257 tests, 71 pass / 186 fail / 0 skip in `base-red-final-test.tap`, same first behavioral failure. Final implementation: 257/0/0 in `final.tap`. No import, syntax, environment, timeout or TODO caused the first failure. |
| A3: unchanged focused neighbor and mutation table | PASS: 13/0/0 on final source, `neighbour.tap`; exact mutation/accepted/rejected/reason table below. |
| A4: pure/virtual contracts | PASS: `final-source-audit.json` confirms no import or DOM reference and no code change outside validateBench; `contract-evidence.json` confirms synthetic counts/bytes/determinism. No world/shader/geometry change; GPU/browser/diag/visual/performance review is N/A. |
| A5: inspect selector, full=false, run all selected files before commit | PASS coverage: all 360 selected files completed with the unchanged official runner, using bounded groups after the CLI one-hour cap. Exact CLI attempt and all raw results are retained; see coverage-evidence.json and execution note below. |
| A6: source/Provides, syntax, scope, brands, i18n and census | PASS: source/Provides, syntax, diff check, exact scope, brands and unchanged census. I18n is inherited with byte-identical base output. Final report/source audit and self-review are recorded. |

## Provides and virtual evidence

Both exact Provides regexes pass with flag m: `export const BENCH_SCHEMA_VERSION=1` and `export function validateBench\(`. Version=1 and the exact {ok,errors} shape are exercised by the regression; generated templates and all new valid/invalid behaviors exercise the function. All six original source contracts also pass on the final source.

The complete fixture is constructed in the test and uses the real `makeBenchResult` and `evaluate`: **12098 JSON bytes**, **3 windows**, **2 scene cameras**, **1 minute row**, **11 budget rows** and **21 shares** per evaluation. It uses explicit synthetic values and independent p95 totals. The supplemental table reuses that exact in-test fixture source (SHA-256 aeab091b8eb08948a3e5b83220208520045b14ed99e49514ad4091be69d1ab22) and performs **138 calls** across base/candidate and **23 representative cases**, with **0 throws**, **0 input changes** and identical repeated results. These are validation/count/byte observations, without a hardware timing or owner verdict.

The final regression validates each verify input three times, compares JSON before/after and performs a structural comparison, covers invalid JSON and nonfinite data, and validates a recursively frozen measured report. Unknown fields and sparse malformed collections have explicit controls.

| Mutation/control | Base | Candidate | Candidate reason |
| --- | --- | --- | --- |
| Empty real template | accepted | accepted |  |
| Complete in-test fixture | accepted | accepted |  |
| Explicit failed row and pass=true | accepted | rejected | evaluation.pass cannot be true with a failed row |
| Explicit failed row and pass=false | accepted | accepted |  |
| Incorrect true verdict | accepted | rejected | evaluation.rows[0].ok must equal value <= limit |
| Incorrect false verdict at equality | accepted | rejected | evaluation.rows[0].ok must equal value <= limit |
| Boolean verdict with null value | accepted | rejected | evaluation.rows[0].value must be finite for an evaluated row |
| Null verdict with no reason | accepted | rejected | evaluation.rows[0].skipped |
| Missing row with null value and finite limit | accepted | accepted |  |
| Not-applicable row retaining a finite measurement | accepted | accepted |  |
| Skipped missing row retaining a measurement | accepted | rejected | evaluation.rows[0].value must be null when skipped |
| Provisional failed share with pass=true | accepted | accepted |  |
| Null share entry | accepted | rejected | evaluation.shares[0] |
| Sparse share entry | accepted | rejected | evaluation.shares[0] |
| Nonfinite share fraction | accepted | rejected | evaluation.shares[0].share |
| Evaluation profile mismatch | accepted | rejected | scenes[1].evaluation.profile |
| Percentile inversion across missing values | accepted | rejected | scenes[1].stats.frameP99 must be >= scenes[1].stats.frameMin |
| GPU scene measurement with timer none | accepted | rejected | scenes[1].stats.gpuP95 must be null without timer results |
| Mixed completed and absent scene timer results | accepted | accepted |  |
| Zero render scale | accepted | rejected | overall.renderScale |
| Fractional frame count | rejected | rejected | scenes[1].stats.n |
| Fractional programs counter | accepted | rejected | overall.programs |
| Unknown fields and omitted optional profile | accepted | accepted |  |

## Exact acceptance commands and exits

All commands ran from the worktree unless a detached base cwd is stated. Full command history and exits: `commands.log`; each required run also has a named `.exit` file.

| Command | Exit / evidence |
| --- | --- |
| `dl 60 node "$OUT/source-gates.mjs"` | 0; six pinned source contracts, `requires.json`. |
| `dl 90 node "$OUT/census.mjs"` | 0; `census.txt`. |
| `dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=540000 tests/gfx_nx244_bench_consistency.test.mjs` | 1 on unchanged production before implementation (`base-red.tap`); 1 on detached pinned base with the final test file (`base-red-final-test.tap`); 0 on final implementation (`final.tap`). |
| `dl 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=840000 tests/gfx_bench.test.mjs` | 0; unchanged 13 assertions/tests, `neighbour.tap`. |
| `dl 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 97e97eaf5433f7f7cdb9e4aac082621014baf31d --json --no-cache` | 0; `selection.json` inspected before --run, full=false. |
| `dl 3600 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 97e97eaf5433f7f7cdb9e4aac082621014baf31d --run --no-cache` | 124 first attempt; retry stopped after all selected-file coverage completed. `selected-run.log`, `selected-rerun.log`, `redundant-run-stop.json`. |
| `dl 60 node --check js/gfx/bench_schema.js` and `dl 60 node --check tests/gfx_nx244_bench_consistency.test.mjs` | 0 / 0; `schema-syntax.exit`, `test-syntax.exit`. |
| `dl 90 node "$OUT/final-source-audit.mjs"` and `dl 30 git diff --check` | 0 / 0; source/Provides/scope/hash/brand evidence and whitespace check. |
| `dl 300 node tools/check_i18n_js.mjs --ci` | 1 on candidate and base: identical 665098 B output, SHA-256 a59b3f8cf49a493cc6c35cb3e02ea3945018a8c68b22237e001f85399212380c; 9657 strict findings in 911 untouched owner files. No added Vietnamese JS literal; baseline untouched. `i18n-base-comparison.json`. |
| `dl 300 node --import ./tests/net/register.mjs --test tests/e10_hermetic_census.test.mjs` | 0; 3/0/0 with the new test included via intent-to-add, `hermetic-census.tap`; CENSUS_ALLOW untouched. |
| `dl 60 node --import ./tests/net/register.mjs "$OUT/contract-evidence.mjs"` | 0; exact fixture/case/call/byte/throw/mutation evidence, `contract-evidence.json`, `mutation-table.md`. |

## Selector and base/environment comparisons

The exact CLI was inspected with full=false and run before commit. Its first 3600-second attempt exited 124 during a slow inherited fixture, and a redundant retry was stopped after coverage completed, before changing HEAD. All **360/360 selected files** completed through the same official runner's unchanged groups/commands: first-run root 56 + v2 52 + Pages 6; other 24; serial server prefix 129 (verified by the direct next-file child at index 130); middle 33; final 60. The prefix checkpoint, disjoint file lists, concurrency=1 evidence, source hashes and zero missing files are in coverage-evidence.json. No selected file was removed, skipped by a new rule or left unattempted. The official runner export runTests supplied the bounded chunks; scripts and exact commands are preserved outside the checkout.

Literal completed runner results:

```text
TEST_SELECT pass=539 fail=0 files=33 ms=773995
TEST_SELECT pass=404 fail=1 files=60 ms=505646 skip=3
```

The two complete chunk results are reported with their actual file counts. No single-process completion summary for all 360 files is claimed. The exact CLI inspection marker is retained in selection.stderr / selection-rerun.stderr and both attempt logs.

All comparisons used a detached worktree at the pinned base, with the preinstalled server dependencies linked read-only. No assertion, threshold, skip, census or fixture row was changed. Each exact command/exit is in commands.log.

| Failed selected file | Candidate failures | Base failures | Comparison |
| --- | --- | --- | --- |
| tests/fix2fu_watchdog.test.mjs | 3 | 3 | same source; same named failures; normalized error/cause matches |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | 4 | same source; same named failures; normalized error/cause matches |
| tests/nx87_overlap_fixture_contract.test.mjs | 12 | 9 | same source; host process-sampling / deadline variation (details below) |
| tests/v2/i1e_activation.test.mjs | 1 | 1 | same source; same named failures; normalized error/cause matches |
| tests/v2/nx07_migration_scope.test.mjs | 2 | 2 | same source; same named failures; normalized error/cause matches |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | 4 | same source; same named failures; normalized error/cause matches |
| tests/pages/build_pages.test.mjs | 2 | 2 | same source; same named failures; normalized error/cause matches |
| tests/pages/glb_parts.test.mjs | 1 | 1 | same source; same named failures; normalized error/cause matches |
| tests/pages/nx83_release_fixture_lifetime.test.mjs | 3 | 3 | same source; same named failures; normalized error/cause matches |
| tests/i18n/nx131_js_scan.test.mjs | 1 | 1 | same source; same named failures; normalized error/cause matches |
| server/test/i1a_economy.test.js | 1 | 1 | same source; same named failures; normalized error/cause matches |
| server/test/i1e_internal.test.js | 1 | 1 | same source; same named failures; normalized error/cause matches |
| server/test/nx140_gateway_seq_fuzz.test.js | 3 | 3 | same source; same named failures; normalized error/cause matches |
| server/test/nxzcap_port_room.test.js | 1 | 1 | same source; same named failures; normalized error/cause matches |

All fixed host signatures match after normalizing only worktree/temp paths and the thread ID in /proc/self/task/{tid}/children. The latter is a missing Linux filesystem input. NX86 fails on the missing prctl symbol; NX75 explicitly requires Linux. NX140 reproduces the same two fault-observation failures and child-rss-ceiling/resource-baseline failure. I18n CI output is byte-identical separately.

NX87 is recorded separately as a variable host timing failure, rather than claiming identical subcase counts: selected 39-case file had 12 failing entries including its parent, detached base had 9, and an isolated unchanged candidate rerun had 4. The same process sampler fails at ps communicate(timeout=1), and the aggregate mutation test fails on both trees; the failed child names vary. All source/fixture assertions remain unchanged. Raw output is retained in selected-run.log, base-nx87.log and current-nx87-rerun.log; base-comparisons.json lists every differing child outcome.

Bounded base commands: dl 120 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/fix2fu_watchdog.test.mjs; dl 180 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nx86_mackit_negative_fixture.test.mjs; dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nx87_overlap_fixture_contract.test.mjs; dl 180 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1e_activation.test.mjs; dl 300 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx07_migration_scope.test.mjs tests/v2/nx75_migration_fixture_lifetime.test.mjs; dl 2100 node --test tests/pages/build_pages.test.mjs tests/pages/glb_parts.test.mjs tests/pages/nx83_release_fixture_lifetime.test.mjs; dl 300 node --test tests/i18n/nx131_js_scan.test.mjs. Server comparisons each used dl 300 node --test --test-concurrency=1 test/<file> from the detached base/server directory for i1a_economy.test.js, i1e_internal.test.js, nx140_gateway_seq_fuzz.test.js and nxzcap_port_room.test.js. These runs exit 1 with the reproduced failures. Current-server-failures.log additionally reruns the first three server files unchanged: 17 tests / 12 pass / 5 fail / 0 skip.

Owned process cleanup was needed after completed Linux-only assertions retained handles. The exact owned PID/start-identity checks and signals are in selected-watchdog-cleanup.json, base-watchdog-cleanup.json, selected-i1e-cleanup.json, base-nx07-cleanup.json and known-fixture-drains.log. No foreign process was signaled.

I18n is independently proved inherited by byte equality, not a relaxed assertion. No environment comparison edits production, owner thresholds, test assertions, skips, fixture enumerations or allowlists. The temporary detached base worktree was removed before the final commit/review; removal evidence is `base-worktree-remove.log` and `base-worktree-remove.exit`.

Bounded completion commands: `dl 3600 node "$OUT/supplement-run.mjs"` (124; completed other group and serial prefix), `dl 1200 node "$OUT/server-middle-run.mjs"` (0; 33 files), and `dl 1800 node "$OUT/server-tail-run.mjs"` (1; 60 files, one reproduced base failure). The source and new-test hashes stayed identical to feature-freeze.json across every run.

## Scope, brands and remaining limits

`final-source-audit.json` checks changed and untracked paths against the exact three-file WRITE_SET, verifies the unchanged sources and function prefix, runs all 6 REQUIRES and 2 Provides, and scans changed JS/MJS with `scanBrandText` using the validated existing allowlist (60 entries), plus `brandHits` for the report. The code and new test each have 0 raw hits and 0 scanner hits. The final report scan has 0 raw brand hits. No census/fixture incidental edit, schema field/enum, threshold, network/route/wire/event/entitlement/content key or production world/art/flag change is introduced. All other owner files and baselines remain read-only.

The scope is validator consistency. Empty/aborted and legacy optional/nullable data remain supported. No claim of rendered appearance, hardware performance, physical-device behavior or owner acceptance is made. Final checklist evidence: `/Users/macstudio/hp-world-work/jobs-out/NX244/self_review.md`; commit/trailer and clean-branch evidence: `commit-output.log` and `post-commit.json`.

## NX244 (2026-11-12)

A verdict is a relationship between value, limit and skip state, not only a boolean type. Require finite inputs for evaluated rows and compatible null data for recognized skips, then check the exact comparison. A top-level pass cannot contradict an explicit failed budget row. Provisional shares use the same row data contract while retaining their advisory pass policy. Compare known percentiles within each window; independent component/scene p95 values do not form a sum invariant. Keep the real empty/aborted template as a positive control, assert input preservation and repeated results, and prove inherited host-only failures with a pinned-base comparison instead of editing unrelated assertions.

STATUS: GO
