# NX295 — PERF1 stall evidence validation

BASE: `fc37caa1416af6a7da853d462802d1da7e5f7213` (captured from dispatch HEAD; every base/diff control uses this SHA).
Branch: `mac/NX295`. Native host: `darwin/arm64`, Node `v24.22.2`.
OUT: `/Users/macstudio/hp-world-work/jobs-out/NX295`.

The functional change passes its 220 native pure-API cases. The overall job is NO-GO because the first selector inherited browser capabilities and launched prohibited captures. The run was interrupted and a consistent final selector was completed with browser capabilities absent. The base/env failures below are independent of this decision.

## Behavior and root cause

Previously `summarize(row.frames || [])` yielded zero stalls for absent/empty evidence and silently filtered nonfinite frame times. Truthy completion/host flags and `ms || 0` in the existing program-wait aggregator could also hide malformed observations.

Only `stallGate` and private validation helpers changed. The gate now requires literal true flags, a nonempty array with every index occupied by an ordinary record, and finite nonnegative dt, or dt:null with finite nonnegative CPU duration. Records with the standard or null prototype are accepted. Every recorded API observation must be a timing record with finite nonnegative ms; missing API observations retain zero cost. Present error/network/failed-response collections must be arrays. A nonfinite aggregate wait and an upstream statistics validation exception return invalid evidence with diagnostic reasons.

Invalid evidence returns `pass:false`, `stalls100:null`, and `blockingFrames:null`; no frame is discarded to score a surviving subset. Valid evidence retains the original metric fields and budgets: reject any program wait strictly greater than 50 ms, and retain `stalls100 <= 1` for intervals strictly greater than 100 ms. Diagnostics are additive. The public signature is unchanged.

The regression covers clean and optional-API captures; one/two stalls; exact 50/100 boundaries; first-frame CPU bounds; missing/null/sparse/non-record/nonfinite/negative/coerced values; all ten program APIs; malformed observations and collections; and aggregate overflow. An in-memory evaluation of the existing pure gate definitions substitutes a throwing statistics function to exercise compatibility with independent NX296 validation. A separate source check evaluates only the existing exit-code assignment and proves a normal gate maps pass:false to exit 1. The existing measure exception is preserved. No new test invokes main or captures a browser.

## A0 — inputs, baseline, contracts

The task's bounded bootstrap checked the two named MAC_ATTACH files: SHA-256 checked, every tar entry verified regular, and only the six trusted input files extracted into OUT/input. Exit 0: `bootstrap.log`. The attachment and its checksum remain read-only; no evidence.tar.gz was unpacked. The command used the named absolute tar path and OUT/input with this body (one diagnostic line added):

```js
const f = require('fs'), c = require('child_process'), h = require('crypto');
const [t, o] = process.argv.slice(1);
if (h.createHash('sha256').update(f.readFileSync(t)).digest('hex') !== f.readFileSync(t + '.sha256', 'utf8').trim().split(/\s/)[0]) throw Error('input_hash');
const l = c.execFileSync('tar', ['-tvf', t], { encoding: 'utf8', timeout: 30000 });
if (l.trim().split('\n').some(x => !x.startsWith('-'))) throw Error('input_type');
f.mkdirSync(o, { recursive: true });
c.execFileSync('tar', ['-xf', t, '-C', o], { timeout: 30000 });
console.log('A0_INPUT_HASH_AND_TYPES_OK');
```

`BASE=$(git rev-parse HEAD)` was captured/exported with `set -o pipefail`; OUT is outside the implementation checkout. `BASE` in OUT contains the pinned SHA. CLAUDE.md and relevant KNOWLEDGE.md PERF1/testing/owner rules were read; KNOWLEDGE.md is unchanged.

| Command | Exit | Evidence |
| --- | --- | --- |
| `node "$INPUT/deadline.mjs" 60 node "$INPUT/audit.mjs" inputs` | 0 | inputs.log; INPUTS_OK NX295 |
| `node "$INPUT/deadline.mjs" 120 node "$INPUT/audit.mjs" contracts "$BASE"` | 0 | contracts.log; all three REQUIRES match BASE |
| Compare staged SELECTOR with host primer SHA-256 | 0 | selector-identity.json; both db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43 |

The supplied facts.json dependency evidence matches `^NOIBO_MERGED PERF1F[cFUB0-9]*\s`. This is input evidence, with source snapshot `eec0c7e31f3e9e9b6665557da8b978e5d43e251d`; no merge marker was generated. Trusted dependency admission/final_gate.log remains the runner's responsibility.

## A1 — fails on the untouched base

The complete new test file was written before modifying production code. The exact required command was run while HEAD and the gate source still matched BASE:

`node "$INPUT/deadline.mjs" 300 node --test --test-concurrency=1 tests/qa/nx295_stall_evidence.test.mjs > "$OUT/base-red.tap" 2>&1`

Exit 1. Both named behavioral assertions fail with actual true versus expected false: empty frames, and one NaN dt frame containing `getProgramParameter:{ms:0}`. Neither witness depends on a missing API. `base-source.diff` is empty. `base-test.sha256` and `test-identity.json` prove the test file stayed byte-identical through final implementation (f6e85d10ab357cff1508727287d64171473f6e43f699a7c13f269500c6be5716).

Node's default reporter writes spec output despite the requested .tap filename. A detached BASE worktree under OUT/base-control was therefore also used to save genuine TAP with the identical test and `--test-reporter=tap`: `base-red-machine.tap`, exit 1, 204 tests, 16 pass, 188 fail, zero skips/cancellations/TODOs. Failed early assertions prevent some later subtest registrations on BASE. The two primary failures are assertion failures, not import/setup/timeout failures.

## A2 — final regression and classified callers

| Command | Exit | Counts / evidence |
| --- | --- | --- |
| `node "$INPUT/deadline.mjs" 300 node --test --test-concurrency=1 tests/qa/nx295_stall_evidence.test.mjs` | 0 | final.tap: 220 pass, 0 fail/skip/cancel/TODO; 23 top-level cases |
| Same new file with `--test-reporter=tap` | 0 | final-machine.tap: genuine TAP, 220/220 |
| `node "$INPUT/deadline.mjs" 2400 node "$INPUT/audit.mjs" regressions` | 1 | regressions.tap: 127 total / 125 pass / 2 fail / 0 skip |
| `node "$INPUT/deadline.mjs" 300 node "$INPUT/audit.mjs" references` | 0 | references.log: six read-only reference files syntax checked |

The classified regression command was repeated after staging the new test, so the tracked-file census actually discovers it. E10 has no missing inputs, PERF1 metrics retain all 11 existing cases, and script hygiene passes all 87 cases with 1,774 tracked scripts and zero unallowlisted or stale rows. The two regression failure counts are NX20's g5b child and its containing test. Exact-file BASE control `base-nx20.tap` has the same 24 pass / 2 fail / 0 skip. `base-env-attribution.json` proves the complete inner G5b error message is identical by SHA-256 (small arm64 geometry floating-point differences). Classification: base/env.

Direct references from the supplied index were relocated by symbol on the pinned base and kept read-only except the permitted gate region:

| Classification | BASE location | Exact source / supplied census contract |
| --- | --- | --- |
| Read-only regression | `tests/perf1_stall_metrics.test.mjs:5` | `import { stallGate } from '../tools/qa/perf1_stall_gate.mjs';` |
| Read-only regression | `tools/qa/perf1_frames.mjs:7` | `import { sourceHashes } from './perf1_stall_gate.mjs';` |
| Read-only regression | `tests/perf1_stall_metrics.test.mjs:63` | `  assert.equal(stallGate(row).pass, false);` |
| Read-only regression | `tests/perf1_stall_metrics.test.mjs:64` | `  row.frames[0].api = { getActiveUniform: { ms: 51 } }; assert.equal(stallGate(row).pass, false);` |
| WRITE_SET | `tools/qa/perf1_stall_gate.mjs:25` | `export function stallGate(row) {` |
| WRITE_SET | `tools/qa/perf1_stall_gate.mjs:50` | `  const gate = stallGate(row);` |
| Read-only regression | `tests/perf1_stall_metrics.test.mjs:3` | `import { summarize, idleBursts, signTest, blockingProgramWait, programSummary, PROGRAM_APIS, instrumentMain, browserProbe } from '../tools/qa/j3_stall_probe.mjs';` |
| Read-only regression | `tests/perf1_stall_metrics.test.mjs:61` | `  assert.equal(blockingProgramWait(frame), 60);` |
| Read-only regression | `tests/perf1_stall_metrics.test.mjs:98` | `  assert.equal(blockingProgramWait(s.frames[0]), 70);` |
| Read-only regression | `tests/perf1_stall_metrics.test.mjs:101` | `  assert.equal(blockingProgramWait(s.frames[1]), 3);` |
| Read-only regression | `tools/qa/j3_stall_probe.mjs:76` | `export const blockingProgramWait = frame => PROGRAM_APIS.reduce((sum, name) => sum + (frame.api?.[name]?.ms \|\| 0), 0);` |
| Read-only regression | `tools/qa/j3_stall_probe.mjs:78` | `  const waits = frames.map(f => ({ frame: f.i, ms: blockingProgramWait(f), materials: compiles.filter(c => c.frame === f.i) }));` |
| WRITE_SET | `tools/qa/perf1_stall_gate.mjs:8` | `import { run, summarize, blockingProgramWait } from './j3_stall_probe.mjs';` |
| WRITE_SET | `tools/qa/perf1_stall_gate.mjs:27` | `  const blockingFrames = (row.frames \|\| []).filter(f => blockingProgramWait(f) > 50);` |
| WRITE_SET | `tools/qa/perf1_stall_gate.mjs:30` | `    blockingFrames: blockingFrames.map(f => ({ frame: f.i, ms: blockingProgramWait(f) })), stalls100: all.stalls100 };` |
| Read-only regression | `tests/e10_hermetic_census.test.mjs:1` | `Transitive fixture/census regression; preserve existing names, assertions and enumerator behavior.` |
| Read-only regression | `tests/nx20_hermetic_inputs.test.mjs:1` | `Transitive fixture/census regression; preserve existing names, assertions and enumerator behavior.` |
| Read-only regression | `tests/tools/script_hygiene.test.mjs:1` | `Transitive fixture/census regression; preserve existing names, assertions and enumerator behavior.` |

Additional function, string-literal and file searches used `git grep -n -F -e <pattern> "$BASE" -- 'tests/**' 'server/test/**' 'tools/**'`. `caller-searches.json` records every exact command and exit; `caller-classification.json` classifies all 19267 hit rows by path, line and exact source. There are 118 patterns, including the four new private helpers, the test helpers, additive diagnostics, statistics caller and new paths. All four private helper names and new test/report paths have no BASE hits. Generic identifier/literal collisions refer to unchanged code and add no caller behavior. Targeted validation remains the new pure regression, the four named classified test files, six reference syntax checks, and the existing command-path source assertion. No incidental production caller edit is needed.

## A3 — selector and exact-file controls

The plan was inspected before every run: `test-select-plan.json` has `full:false`, 45 selected files of 1,524, and exactly the three WRITE_SET changes. No full suite ran. The host canonical primer is byte-identical to INPUT/test_select.mjs.

Final invocation (concurrency and child timeout explicitly bounded):

`node "$INPUT/deadline.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base "$BASE" --run --no-cache --concurrency 1 --test-timeout 900000`

Environment for the completed safe runs: TMPDIR=OUT/tmp; CHROME_PATH, PW_PATH and PW_REAL_PATH unset; the OUT-only test cleanup guard appended to the existing NODE_OPTIONS, with the launching PID recorded. The guard changes no assertions or application modules. After a test file finishes, it reaps only remaining descendants whose live ancestry and working directories match this job. Each signal is recorded in cleanup-*.json. Its final source hash is in test-cleanup-guard-final.sha256.

Exit 1; literal final line from test-select.log:

```text
TEST_SELECT pass=788 fail=15 files=45 ms=624644 skip=12
```

All 45 selected files ran. Every final selected failure has the same named failure and complete normalized error message in an exact-file BASE control: selected-failure-attribution.json (15 matching cases, zero unmatched). The normalization changes only checkout prefixes and whitespace. Preinstalled dependency directories were linked into the detached control as recorded in base-dependencies.json; nothing was downloaded or installed.

| BASE control file | Exit | Total / pass / fail / skip | Cause and evidence |
| --- | --- | --- | --- |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 1 | 6 / 2 / 4 / 0 | base/env: Linux prctl symbol unavailable; `base-nx86.tap` |
| `tests/v2/g16a_ingestion.test.mjs` | 1 | 3 / 2 / 1 / 0 | base/env: Existing content/v2/so16/art.json output mismatch; `base-g16a.tap` |
| `tests/v2/i1e_activation.test.mjs` | 1 | 11 / 10 / 1 / 0 | base/env: Linux /proc unavailable; `base-i1e.tap` |
| `tests/v2/nx07_migration_scope.test.mjs` | 1 | 3 / 1 / 2 / 0 | base/env: Linux supervisor host requirement; `base-nx07.tap` |
| `tests/v2/nx46_so_release_metadata.test.mjs` | 1 | 7 / 6 / 1 / 0 | base/env: Existing content/v2/so16/art.json output mismatch; `base-nx46.tap` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 1 | 6 / 2 / 4 / 0 | base/env: Linux supervisor startup/lifetime requirement; `base-nx75.tap` |
| `tests/pages/build_pages.test.mjs` | 1 | 34 / 32 / 2 / 0 | base/env: Existing public-plan refusals and dry-run assertion; `base-build-pages.tap` |

Controls use the primer's real planRuns loader/cwd and concurrency 1, with bounded 900-second child deadlines; exact commands are retained in base-selected-controls*.json/log and the control evidence logs. Pages controls run without the root register. NX07 was first checked before linking its existing DB dependency; that preliminary missing-dependency result is separately retained in base-nx07-before-dependency-links.tap and is excluded from attribution.

Every final selected failing case:

| File | Test | Classification |
| --- | --- | --- |
| `tests/nx86_mackit_negative_fixture.test.mjs` | NX86 actual original consumer passes inside a three-slot outer environment | base/env; matching normalized error message |
| `tests/nx86_mackit_negative_fixture.test.mjs` | NX86 supervisor reaps detached descendants and removes owned fixtures on failure | base/env; matching normalized error message |
| `tests/nx86_mackit_negative_fixture.test.mjs` | NX86 supervisor reaps detached descendants and removes owned fixtures on abort | base/env; matching normalized error message |
| `tests/nx86_mackit_negative_fixture.test.mjs` | NX86 supervisor reaps detached descendants and removes owned fixtures on deadline | base/env; matching normalized error message |
| `tests/v2/g16a_ingestion.test.mjs` | G16a generator: all182 exact outputs reproducible with ICN1,196 symbols,198 IDs and0 gaps | base/env; matching normalized error message |
| `tests/v2/i1e_activation.test.mjs` | I1e smoke timeout cleans a real detached grandchild before returning | base/env; matching normalized error message |
| `tests/v2/nx07_migration_scope.test.mjs` | NX07 migration scope: migration 220 target accepts current catch-up | base/env; matching normalized error message |
| `tests/v2/nx07_migration_scope.test.mjs` | NX07 migration scope: G9r migration 240 target accepts current catch-up | base/env; matching normalized error message |
| `tests/v2/nx46_so_release_metadata.test.mjs` | NX46 portable ICN1-complete generation is deterministic and matches all 182 current outputs | base/env; matching normalized error message |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | NX75 lifetime: actual NX07 target cancellation drains startup before the next target | base/env; matching normalized error message |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | NX75 lifetime: actual G7 startup cancellation closes the acquired DB before game mode starts | base/env; matching normalized error message |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | NX75 lifetime: acquisition, assertion and cleanup faults retain ownership and rejection | base/env; matching normalized error message |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | NX75 lifetime: parent exit and deadline both reap detached owners before scratch removal | base/env; matching normalized error message |
| `tests/pages/build_pages.test.mjs` | kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD | base/env; matching normalized error message |
| `tests/pages/build_pages.test.mjs` | deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản | base/env; matching normalized error message |

Inherited skips are recorded and provide no acceptance coverage:

- attached inputs and recorded CSV hash, when explicitly enabled # R0_OV not set
- attach-gated full CITYX parity and every input checksum # R0_ATTACH not set
- NXJc native origin Start remains reachable with the production stylesheet cascade # native Chromium environment required
- NXJcc native saving focus stays in the active dialog after disabling, resizing and both Tab directions # native Chromium environment required
- make_triptych: order rule, khoá, manifest, hình học khung, resume, samples, seed, force # không có python+Pillow
- splitTriptych: 3 khung, sai cỡ → lỗi "triptych size" # không có python+Pillow
- runAb: call file theo vị trí, cfg/cache, --limit, --force, summary tự chạy # không có python+Pillow
- runAb: --limit cắt sau cache; thiếu tham số → reject; seed mismatch → reject chữ seed # không có python+Pillow
- runAb: thử lại tối đa 3 request, cộng usd cả lần hỏng; unit hỏng → _failed.json # không có python+Pillow
- runAb: HPW_AB_CHAT_STUB → stub true, cfg có |stub # không có python+Pillow
- ab_select CLI: mask xám, heuristic trừ trời, missing; in JSON cuối # không có python+Pillow
- fb_probe: dải mặt tiền, medianS/V, chromaShare, speckle, hueBins, ratio; cỡ sai → skipped # không có python+Pillow

The mandatory new file has no skips. Initial run history is retained: test-select-inherited-browser.log was interrupted after launching the forbidden rendered fixture; test-select-guard-v1.log completed with `TEST_SELECT pass=787 fail=16 files=45 ms=706620 skip=12`. The first cleanup guard incorrectly recognized test filenames passed as CLI arguments, adding one unrelated CLI output failure. It was corrected to inspect only the entry point. candidate-bestof-control.tap then passed 7/7, and the entire 45-file selector was rerun with the corrected guard to produce the final line above. No test assertion, threshold, skip clause or fixture was changed.

## A4 — scope, contracts, brands and limits

Final commands: `node "$INPUT/deadline.mjs" 120 node "$INPUT/audit.mjs" final "$BASE"`; `node "$INPUT/deadline.mjs" 30 git diff --stat "$BASE"`; `git diff --check "$BASE"`; and `node "$INPUT/deadline.mjs" 120 node "$OUT/final_checks.mjs"`. All four final commands exit 0; diff stat and staged paths are retained in final-scope.log, diff-stat.log, diff-check.log and final-checks.json.

Only tools/qa/perf1_stall_gate.mjs, tests/qa/nx295_stall_evidence.test.mjs and docs/NX295_REPORT.md are changed. Provides matches final source; REQUIRES matches BASE. final-checks.json confirms imports, sourceHashes and main are byte-identical to BASE. J3 capture/statistics, the host sampler, browser launch, GPU locks, runtime/world/server/assets/content/config and KNOWLEDGE.md remain unchanged. No route, wire, event, content, entitlement or census allowance was added. The new test is staged and included in the final census review.

Brand validation uses the repository's 60-row validated allowlist: scanBrandText on the two JavaScript files and brandHits on Markdown. All three changed files have zero hits; no allowlist or scanner changed. Final self-review and commit evidence are in OUT/self_review.md. No push, deployment, release, installation, real PERF1 capture, GPU performance claim or world/render change is part of this deliverable. Diag/GPU evidence is N/A. These fixtures establish gate correctness and do not establish historical CI causation or a scene speedup.

## Execution deviation and handover

The first canonical selector inherited CHROME_PATH/PW_PATH and selected tests/v2/fixtures/nxjc/rendered.test.mjs. Its unchanged runProbe launched the browser and wrote screenshots, violating this job's no-browser-capture instruction. This was an execution mistake by this job; it is not classified as base/env. The initial log and owned-selector-processes.json/selector-stop.log retain the evidence and the verified ancestry/cwd before the owned group was interrupted. No unowned process was signalled.

The initial fixture tree (PIDs 77342, 78753, 78755) lost its live launching ancestor when PID 77342 was reparented to PID 1 after the interrupted run. Their original ancestry and working directories were recorded before the signal. The host rule requires a live launching ancestor for subsequent signals. An explicit cleanup exception was requested; no reply has authorized it. These PIDs were left untouched after reparenting.

Later test runs use the verified cleanup guard and retain their cleanup records with zero remaining descendants. The detached BASE checkout is removed after the exact-file controls. The code and new tests satisfy their functional contracts, but the prohibited initial capture prevents a GO self-review. The unchanged base/env failures alone do not block this deliverable.

## NX295 (2026-11-12)

Validate evidence shape and numeric domains before aggregating it. Filtering invalid frame times or replacing NaN waits with zero can turn incomplete observations into a successful verdict; unknown metrics should remain unknown. Preserve strict budget boundaries and the first-frame CPU lower bound, and fail closed on upstream statistics validation. On a shared native host, remove ambient browser capabilities before running a broad selector, and reap fixture children while their launching ancestry is still live. Keep these lessons append-ready here because KNOWLEDGE.md is read-only for this task.

STATUS: NO-GO: initial selector launched prohibited browser captures; cleanup authorization is pending for three recorded owned fixture processes
