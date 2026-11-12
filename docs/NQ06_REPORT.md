# NQ06 — Lịch lễ 20/11, logic thuần

Base: `c414b9d7c6d39c197c7f5bb4cb8213d551c26f86` (initial HEAD, pinned dispatch base).
Branch: `mac/NQ06`. Evidence: `/Users/macstudio/hp-world-work/jobs-out/NQ06`.

The package supplies a pure UTC+7 annual ceremony schedule and injected QA clock. It adds only the runtime module, bilingual JSON table, deterministic tests, and this report. No browser/GPU claim or integration wiring is included.

## Task and gates

- TASK 1: PASS. The table contains the November 13–21 decoration window, November 20 ceremony day, five specified sessions, and six contiguous bilingual phases.
- TASK 2: PASS. The four public functions and frozen phase list are implemented. Parsing copies and deeply freezes source data, validates calendar fields and session/phase coverage, and compiles millisecond boundaries. State evaluation scans sessions without building arrays or dates beyond the required `vnDay` conversion and result. Invalid timestamps return an all-off state.
- TASK 3 a–h: PASS locally, 18 tests with no failures, skips or TODOs on three runs. Includes exact VN midnight and all five session boundaries, annual replay, an independent next-edge sweep, flag-gated strict overrides, injected clocks, forced phase wraps, malformed/sparse input, freezing, fresh import traps, content/JS scans, and 200,000-call cost measurement.
- A0: PASS, all 6 pinned-base contract gates; `requires.json`.
- A1: PASS, 11 census hits, each classified Read-only; `census.txt` and `census-classification.txt`. No incidental edits required.
- A2: PASS, named red witness failed with `20/11 07:30 VN must be the flag phase` and `null !== 'flag'`; no module-not-found error. Three green runs have identical pass counts; `base-red.tap`, `final.tap`, `final-2.tap`, `final-3.tap`.
- A3: PASS with inherited failures and completed continuations. Final prescribed regression: 86 pass, 1 fail, 0 skips/TODOs, exit 1 (`regress-final.tap`). The failure is the existing global i18n inventory/baseline assertion at `tests/i18n/nx131_js_scan.test.mjs:238`; the same file on pinned base has 12 pass/1 identical fail, exit 1 (`base-nx131.tap`). Classification: base/env. Content audit and brand audit exit 0. Global JS audit exits 1 on both trees with identical 9,283 findings; only the inventory count differs, 920 candidate files versus 919 base files, because the new owner has zero findings (`i18n-base-comparison.json`). All 351 selected files were covered in the original run plus its five-file continuation, as detailed below; no full suite was run.
- A4: PASS. `schedule.json` records 47 state changes: 30 phase starts across all five sessions, five session ends, and 12 midnight/day/decor edges over November 12–23. `cost.json` records 200,000 calls at 78.908/78.030/75.853 ms (limit 2,000 ms), with 18,800 active results per run. All six Provides regex/behaviour checks pass (`provides.json`).
- A5: PASS. Exactly the four WRITE_SET files are included, with no incidental edits. `scope.json` records unchanged hashes of the measured implementation, content and test. Final audit and self-review evidence are `final-audit.json` and `self_review.md`. GPU/browser, diag, waterbfs: N/A for this pure, unwired package.

## Commands and results

Every long command uses the evidence directory's `deadline.mjs`. The deadline helper checks ancestry and cwd before signaling a process it launched. No shared process, port, deployment or auth material is used.

```sh
node "$E/deadline.mjs" 60 node "$E/check-gates.mjs"
node "$E/deadline.mjs" 300 node --test --test-concurrency=1 tests/nq/nq06_ceremony.test.mjs
node "$E/deadline.mjs" 1500 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nq/nq06_ceremony.test.mjs tests/v2/g23_client.test.mjs tests/v2/g23_places.test.mjs tests/rel1_worker_imports.test.mjs tests/a11_lm_budget.test.mjs tests/i18n/nx131_js_scan.test.mjs tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs tests/v2/nx32a_cart_meshes.test.mjs
node "$E/deadline.mjs" 300 node tools/check_i18n_content.mjs --ci
node "$E/deadline.mjs" 300 node tools/ci_brand_grep.mjs
node "$E/deadline.mjs" 300 node tools/check_i18n_js.mjs --ci
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base c414b9d7c6d39c197c7f5bb4cb8213d551c26f86 --run
```

The direct test command exits 1 on base and 0 on each green run. Cost uses monotonic elapsed time; all simulated schedule times are fixed, injected milliseconds. Node 24 defaults to the spec reporter here; the `.tap` evidence retains its exact output and counts.

| Check | Exit | Evidence |
|---|---:|---|
| Contract gates / Provides | 0 / 0 | `requires.json`, `provides.json` |
| Named red witness on pinned base | 1 expected | `base-red.tap`, latest full test file: `base-red-current.tap` |
| Final isolated tests, three runs | 0 / 0 / 0 | `final.tap`, `final-2.tap`, `final-3.tap` |
| Prescribed nine-file regression | 1 inherited | `regress-final.tap`, `base-nx131.tap` |
| Content audit / brand audit | 0 / 0 | `i18n_content.log`, `brand.log` |
| Global JS audit, candidate / base | 1 / 1 inherited | `i18n_js.log`, `base-i18n_js.log`, `i18n-base-comparison.json` |
| Schedule, cost, Provides generation | 0 | `generate-evidence.mjs`, `schedule.json`, `cost.json`, `provides.json` |
| Whitespace and write-set checks | 0 | `scope.json`, `changed-files.txt`, `diff-stat.txt` |

## Selected validation and inherited failures

The exact required command was bounded by a 3,300-second watchdog:

```sh
node "$E/deadline.mjs" 3300 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base c414b9d7c6d39c197c7f5bb4cb8213d551c26f86 --run
```

It selected 351 of 1,553 files (`full=no`) and exited 124 during `server/test/workers.test.js`. That timeout was too short for this selection. The original invocation did **not** emit a final aggregate TEST_SELECT line. Its first four groups completed (root: 228 pass/4 fail/2 skip; v2: 608/9/2; Pages: 90/6/0; other: 523/1/8), followed by the first 223 server files. The interrupted file and remaining four files were run from the beginning with the unchanged official selector's exported `runTests`, the same server grouping and concurrency 1:

```sh
node "$E/deadline.mjs" 600 node "$E/continue-selection.mjs"
```

This continuation exited 0, with 25 pass/0 fail/0 skip/0 TODO. Its actual line is:

```text
TEST_SELECT pass=25 fail=0 files=5 ms=36019
```

That line describes the continuation only. `selection-coverage.json` checks the original 351-file plan, its interruption point, and the exact five-file tail, proving coverage of all 351 files without counting partial-file results twice. The raw logs remain in `test-select.log` and `test-select-continuation.log`.

All 27 failures observed in the initial segment are closed in `selected-base-comparison.json`: 23 reproduce on the pinned base, and four pass on the committed feature tree. The four capture cases (NX111 cadence/social and two NX112 cohort cases) initially failed because their provenance helper lists staged content paths and then reads each from `HEAD`; the new JSON was not yet in HEAD. Committing the completed code resolved that prerequisite. The unchanged full NX111 files pass 4/4 (`committed-nx111.tap`, exit 0), and the exact NX112 cases pass 2/2 (`committed-nx112.tap`, exit 0). The same cases also pass on base. No capture implementation or test was edited. Their initial errors are retained in `candidate-nx111-replay.tap` and the original selector log.

| Base/env failures | Count | Pinned-base evidence |
|---|---:|---|
| NX86 Linux `prctl` supervisor | 4 | `base-selected-root.tap` |
| G16a / NX46 existing `so16/art.json` assertions | 2 | `base-selected-v2.tap`, `base-selected-v2-extra.tap` |
| I1e smoke `/proc` | 1 | `base-selected-v2.tap` |
| NX07 / NX75 Linux migration supervisor | 6 | `base-selected-v2-extra.tap` |
| Existing Pages plan/deploy-guard/GLB assertions and NX83 fixture checks | 6 | `base-selected-pages.tap` |
| Global JS i18n inventory | 1 | `base-nx131.tap` |
| I1a `/work`, I1e `/proc/self/task`, NX140 handler observer | 3 | `base-selected-server-1.tap`, `base-selected-server-3.tap`, same-case candidate replay `committed-server-env.tap` |

Comparisons preserve error types, messages, assertions and source locations; they normalize checkout roots, Node internal dispatch frames, measured timing, generated PIDs/scratch names, and NX83 raw TAP hashes containing those transient values. The raw evidence is retained. No inherited assertion, baseline or fixture was changed.

The inherited I1e smoke failed its `/proc` census after launching interval fixtures and left both candidate/base runs waiting after their tests. Exactly four owned fixture PIDs were terminated after fresh ancestry and cwd checks through this session's deadline helpers and shell. `owned-fixture-processes.json` and `owned-fixture-cleanup.json` retain the checks. No foreign process or shared port was touched. The detached pinned-base worktree was removed after all comparisons.

## Schedule and cost

All times below are VN local time on November 20 of every year. Gather is included in the session window; the end is excluded.

| Session | Gather | Flag | Speech | Show | Flowers | Confetti | End |
|---|---|---|---|---|---|---|---|
| s0730 | 07:20 | 07:30 | 07:34 | 07:38 | 07:46 | 07:48 | 07:50 |
| s1200 | 11:50 | 12:00 | 12:04 | 12:08 | 12:16 | 12:18 | 12:20 |
| s1730 | 17:20 | 17:30 | 17:34 | 17:38 | 17:46 | 17:48 | 17:50 |
| s1930 | 19:20 | 19:30 | 19:34 | 19:38 | 19:46 | 19:48 | 19:50 |
| s2100 | 20:50 | 21:00 | 21:04 | 21:08 | 21:16 | 21:18 | 21:20 |

The evidence includes decorations turning on November 13 at 00:00 and off November 22 at 00:00, and ceremony-day changes at November 20/21 midnight. The evaluator also caps its next edge at the shared clock's upper valid-time limit, where its day becomes null. A new red/green boundary assertion is retained in `time-limit-red.tap` and the final suite. Sparse session/phase arrays have their own parser red witness in `parser-red.tap`.

The cost was measured on native darwin/arm64, Node v24.22.2. These are CPU function-call measurements; GPU/browser, diag and waterbfs are N/A.

## Consumer API

```js
const table = parseCeremonyTable(rawJson);
const overrides = parseCeremonyOverrides(search, {flagOn});
const clock = createCeremonyClock({now, table, overrides});
const state = clock.state();
```

NQ11/NQ12/NQ04/NQ13 pass the parsed table and flag state explicitly. Gate normal feature use in the consumer: `ceremonyStateAt` itself evaluates dates independently of the flag. It returns frozen `{decorOn, ceremonyDay, day, session, phase, tPhase, nextChangeMs}`. `day` is exactly the shared `vnDay` string; `session`/`phase` are null outside half-open windows. Every VN midnight is a change because `day` changes. Invalid time returns null `day` and `nextChangeMs` with all state off.

The normalized table retains the JSON fields, adding `decorWindow.fromDay/toDay`, `ceremonyMonthDay`, `gatherLeadMs/durationMs`, session `startMs`, and phase `fromMs/toMs/lengthMs`. Labels remain frozen `{vi,en}` pairs. A session may end exactly at midnight but may not cross it. Annual decoration windows can also wrap New Year.

Override dates accept real VN local minutes in years 2000–2100. Rejections are frozen `{param, reason}` rows, with `reason` equal to `invalid` or `duplicate`; each invalid/duplicated parameter is ignored independently. Flag values other than literal `true` bypass all parameter reads. A forced phase uses session `qa`, positive modulo progress by that phase's table duration, and a next-wrap timestamp on the effective clock. No timer or bus event is installed.

## Risks and integration limits

The default feature flag, content shipping manifest, event bus and consumers belong to NQ13/NQ11/NQ12; this module reads no location and fetches no content. Callers must parse their table before evaluation. Forced QA phases follow their requested wrap boundary as specified. Existing audit and platform failures are recorded above; the interrupted selector was completed by an explicit continuation rather than presented as one uninterrupted run.

## NQ06 (2026-11-13)

Append-ready lesson for the read-only KNOWLEDGE.md: derive real festival dates through the shared UTC+7 `vnDay`, validate/freeze a caller-supplied annual table once, then evaluate half-open session and phase windows from injected milliseconds. Include every midnight in `nextChangeMs`, since the public day changes even outside the festival. Check session overlap including the gather lead, reject sparse arrays during normalization, and gate QA parameter reads before constructing URLSearchParams. A base fallback should model the absent feature so a red regression proves behaviour rather than an import failure.

STATUS: GO
