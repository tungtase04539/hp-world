# NX58 — terminal state, returned ok and Windows exit

BASE: `0ed513bc29fc3bdec6c5f07badfd125d2079e228`, original HEAD of isolated branch `fix/NXKd`; never repinned to the candidate. Date: 2026-11-11 (Asia/Bangkok). Native host: Windows, Node v24.15.0, CPU only. Evidence root: `C:/Users/Admin/hp-world-work/jobs-out/NXKd/evidence/` (EVIDENCE below).

## Behavior and compatibility

`tools/ai/oa_codex.mjs` is the only production change. `finish(code)` drains the parser and clears the existing timers, restricts the clean stuck-child exit rewrite, appends legacy spend, derives one terminal decision, then attempts one journal terminal. Returned `ok` requires that decision to be `completed` and the journal to remain healthy. The wrapper exits 0 only for `ok:true`; unsuccessful child code 0 is exposed as result code 1.

Success keys remain exactly `{ok,ms,usage,last,out}`. Failure keys remain exactly `{ok,ms,usage,last,out,code,stderrTail}`. Failure/cancellation reasons use the existing bounded `stderrTail`; the timeout text remains intact. Latest-object usage, including unknown fields and observed zero, is preserved in both result and spend. Last text remains bounded to 1500 characters and stderr to 800. 7 original import lines, parser limits, account/executable selection, cwd/secret guards, kill-tree ownership and timer behavior are unchanged. NX15 retry/deadline and NX16 journal/schema/recovery source and tests remain byte-for-byte unchanged.

| Precedence/input at finish | Terminal state | Terminal/spend code | Returned ok / code / exit |
| --- | --- | --- | --- |
| Aborted, including timeout or exit/close signal, even after later completion/usage | aborted | child code | false / 0 becomes 1 / 1 |
| Journal or spend fault; failed turn; nonzero child; exit0 without nonempty last | failed when terminal can persist | pre-spend adjusted child code | false / 0 becomes 1 / 1 |
| Clean exit0 with nonempty last | completed | 0 | true / no failure keys / 0 |
| Null exit without a clean stuck-child justification | unknown | null | false / null / 1 |
| Completed child stuck after existing two-minute grace, last exists, no failure/abort/journal fault | completed after rewrite | 0 | true / no failure keys / 0 |
| Failed, aborted or journal-failed stuck child | no success rewrite | original code, with existing journal code0 adjustment | false / 0 becomes 1 / 1 |

Failure and abort latches cannot be cleared by subsequent completion/usage events. Abort takes precedence over a failed turn. Exit-before-final-data retains the ten-second fallback; close/end/fallback drains an unterminated final record once. Post-drain data and duplicate finish events cannot append another result, spend row or terminal.

## Persistence order and limits

Legacy spend is now attempted **before** the terminal. Its keys and usage object remain unchanged. A spend append fault sets a separate `spendFailed` latch with a content-free diagnostic, allowing a healthy journal to persist a failed terminal rather than an already-final completed one. A journal fault known before spend retains the existing code0-to1 adjustment.

**Ordering consequence:** if a successful child has code0 and its terminal append/fsync subsequently fails, the already-appended spend row now has `code:0`; the unsuccessful JSON has `code:1` and wrapper exit1. BASE appended terminal first and adjusted spend to1 on that fault. The journal is never corrected with a second terminal. Recovery from the acknowledged prefix in the controlled durability model stays incomplete with prior known usage. A failed fsync can leave complete terminal bytes readable in the live file; unchanged recovery then reports completed because it cannot infer a failed acknowledgement. Both views are asserted explicitly; no crash-survival claim is made for unacknowledged bytes.

The unchanged journal API can fsync a terminal and then fail closing the descriptor. In that case the terminal is already durable and cannot be rolled back: wrapper/result report failure, while recovery can still report completed. An explicit regression records this existing API limit; changing it needs journal-owner scope. Journal `complete` describes observed usage coverage, not process success or billing. A successful attempt with missing/ambiguous usage can therefore have `complete:false`.

## Red and green evidence

Before production edits, the newly created real-source VM harness ran the unchanged runner. `nx58-base.tap`/`.exit`: four actual tests, three assertion failures and one normal control pass, exit1. Failures were behavioral, with all required modules present:

| BASE case | Durable terminal | Returned ok / wrapper exit |
| --- | --- | --- |
| turn.failed + exit0 + last | failed | true / 0 (wrong) |
| timeout + exit0 + last | aborted | true / 0 (wrong) |
| spend append failure | completed (wrong) | false / 1 |
| normal control | completed | true / 0 |

`base-results.json` retains each result, actual harness exit and recovery. The owned harness substitutes only the same 7 import bindings and host globals as NX16, then executes the actual runner statements with `vm.Script`. Timers advance explicitly; no long timer is tested by sleeping. Nested matrix counters assert every case executed.

The candidate regression covers failure/abort precedence, late usage/completion, zero/absent/latest usage, nonzero/no-last/null/spawn error, clean and rejected stuck paths, late partial data at close/end/fallback, bounded tails, duplicate finish/scheduled exits, start/observe/terminal append/fsync faults, descriptor-close limits, spend/shared-storage faults and owned cleanup. The final owned command runs 53 tests with no failures/skips; command evidence is recorded in EVIDENCE/self_review.md. The final regression overlaid on pinned BASE still runs four actual tests and fails the same three assertions (`nx58-final-base.tap`/JSON), with no missing-module error.

## Native Windows evidence

`tests/ai/fixtures/nx58/native_smoke.mjs` runs in a nested `node --test` process with `NODE_TEST_CONTEXT`, `NODE_OPTIONS`, provider/account environment prefixes removed. The parent requires `# tests 2`, `# pass 2`, `# fail 0` and both expected test names, proving the nested tests actually executed.

Each case stages byte-identical runner, journal, guard and its dependency, and host-env modules in an exclusively owned tree at EVIDENCE/tmp/hpw. `HPW_CODEX_BIN=process.execPath`, `HPW_WORK=EVIDENCE/tmp/hpw`, and `HP_CODEX_HOME=<empty fixture directory>` bypass account resolution. `--cwd` is a newly initialized Git repo below that work root. Its extensionless CommonJS `exec` reads stdin, writes the requested `-o` file, emits synthetic JSONL without a final newline and exits0. There is no loader shim, installed CLI or model call. Without explicit EVIDENCE, reusable tests default to a process-specific OS temporary evidence directory.

Both Windows cases passed: failed event yielded `ok:false`, terminal failed, result code1, actual wrapper exit1; normal yielded `ok:true`, terminal completed, actual exit0. Spend remained code0 in both. Initial elapsed times were 3586 ms and 3311 ms; both were below30s. Fake and runner PIDs were proven exited. A 20-second guard routes through a five-second cleanup budget. Setup failures enter the same finally; cleanup validates receipt ownership, attempts each known owned PID/tree, checks liveness and waits for runner pipes to close. Receipt errors cannot bypass stopping the directly spawned runner. Cleanup failure preserves the tree and fails the test. Before removing each temporary tree, the fixture resolves its absolute path and verifies containment under EVIDENCE/tmp.

`nx58-native.tap`/`.exit` and `native/{failed,normal}.{json,stdout.json,stderr.txt,usage.jsonl,recovery.json,cleanup.json,exit}` preserve native output, exits, PID ownership, staged module hashes, terminal, spend and recovery assertions. Later required selector runs may refresh these artifacts with the same candidate; raw earlier owned TAP retains its own timings.

## Required checks and inherited failures

The exact bounded NX58 command passes. The exact unchanged NX15/NX16 command ran 95 tests: 92 pass, 3 fail, exit1 (`nx15-nx16.tap`). Pinned BASE modules/tests were extracted with `git archive`; running exactly these three names produces the same failures (`nx15-nx16-base-named.tap`, 3 actual tests, 3 failures). These are inherited Windows harness assumptions:

| Exact test name | Failure / handoff |
| --- | --- |
| NX15 continuation is created only after admission, keeps names/tag/text, and uses remaining budget | `tests/ai/nx15_retry_deadline.test.mjs:285` expects `jobs/task.cont1.md`; Windows returns `jobs\\task.cont1.md`. Test owner must use platform-aware path expectations. |
| NX15 direct CLI fake-adapter JSON, exit conventions, and signal entry work | `executeCLI` assertion at line656 sees zero stdout results rather than one on Windows. Test owner must repair its platform-specific VM CLI-entry URL assumption. |
| NX16 existing guard, cwd, environment, flags and stuck-child cleanup stay intact | `tests/ai/nx16_usage_journal.test.mjs:640` expects POSIX cwd while native path.resolve returns `C:\\tmp\\hp-world-work\\nx16`. Test owner must make its fake host path binding/expectation platform aware. Owned NX58 cases independently exercise the later cleanup assertions. |

These read-only tests were neither changed nor weakened. Their required all-green gate is not claimed.

The exact required selector command completed once, exit1, selected27/1261 files, full=no (`test_select-run.log`/`.exit`):

```text
TEST_SELECT pass=305 fail=64 files=27 ms=615952 skip=15
```

All64 failures have identical failure-name multisets on pinned BASE: root4, registered-v2 38, Pages19 and AI3 (`selected-base-comparison.json`, allSame=true). The Pages comparison ran only those19 exact failing names, completed without its timeout, and failed the same19 (`base-selected-pages.tap`/command/result JSON). Baseline root and v2 commands use the same `tests/net/register.mjs` loader as the selector. An earlier v2 diagnostic without that loader hit the existing Linux `/proc` helper and its 240-second bound; it is retained as a failed diagnostic, not used for inherited classification. A later query scoped to that BASE test worker found no remaining matching worker and performed no kill (`cleanup-base-probe.json`).

Failures concern missing build dependencies, existing external-input declarations and Windows path/URL/host assumptions; no dependencies or unrelated code are repaired in this job. A staged-file E10 rerun confirms its only flagged path remains the BASE path `tests/npc5/nk1b.test.mjs`; the new fixtures add no census failure (`e10-staged.tap`). The synthetic Windows home is built with `path.win32.join`, without reading a host home. Code froze at `2026-11-10T18:02:56.202Z`, T+39m37s, ahead of T+65. Only report/evidence work followed. The final comparison, contracts, scope, brands and whitespace evidence are listed in self_review.md.

## Scope and handoff

`preconditions.json` verifies all six attached source hashes against pinned BASE, plus both attached `NOIBO_MERGED NX15`/`NX16` marker lines. `contracts-base.json` verifies all 7 REQUIRES before edits. Candidate REQUIRES/Provides and staged/unstaged/untracked scope are recorded in self_review. Only the runner, new test, owned NX58 fixtures and this report are writable.

Bounded required commands (run from the isolated worktree in Git Bash; BASE is the original SHA above):

```sh
timeout 300s node --test --test-reporter=tap --test-concurrency=1 tests/ai/nx58_codex_terminal_result.test.mjs
timeout 180s node --test --test-reporter=tap --test-concurrency=1 tests/ai/nx16_usage_journal.test.mjs tests/ai/nx15_retry_deadline.test.mjs
timeout 1800s node C:/Users/Admin/hp-world-work/box-attach/primer/test_select.mjs --base "$BASE" --run
timeout 60s node C:/Users/Admin/hp-world-work/box-attach/NXKd-in/check.mjs contracts --phase candidate --repo .
timeout 60s node C:/Users/Admin/hp-world-work/box-attach/NXKd-in/check.mjs scope --repo . --base "$BASE"
timeout 120s node C:/Users/Admin/hp-world-work/box-attach/NXKd-in/check.mjs brands --repo . --base "$BASE"
timeout 30s git diff --check "$BASE"
```

The first command uses exported assigned EVIDENCE for retained native artifacts. Command exits, the 7-import invariant, both Provides, changed-file brand results and full staged/unstaged/untracked diff/stat are recorded in EVIDENCE/self_review.md. Two independent review layers found no runner defect; fixture cleanup findings were fixed and re-reviewed (`review-triage.md`).

No world/render/Activities/chess/fishing-kite edits; diag/Chromium are inapplicable. No dependency installation/download, API/model call, real account or spend/journal access, live queue operation, main-checkout mutation, push/deploy, amend or rebase. The full suite is reserved for noibo merge CI.

## Append-ready KNOWLEDGE notes (file remains read-only)

```markdown
## NX58 (2026-11-11)

- oa_codex finish appends legacy spend before its single journal terminal; failed/cancelled attempts remain unsuccessful after exit0+last or later completed/usage events. Returned ok requires completed state and healthy journal; wrapper exit is 0 only when ok.
- Clean post-completion stuck-child success is preserved only without failed/aborted/journal-failed latches. JSON key sets, latest usage object and codex-usage/1 API stay unchanged.
- A terminal append/fsync failure after successful spend leaves spend.code=0, result.code=1 and an incomplete acknowledged prefix. Readable terminal bytes after failed fsync, or a descriptor close failure after terminal fsync, can still recover as completed under the unchanged journal API.
- NX58 tests include native Windows Node fake children, actual exits and owned cleanup; see docs/NX58_REPORT.md. Three NX15/NX16 Windows harness failures also reproduce on pinned BASE and need their owners; no read-only tests were changed.
```

STATUS: PARTIAL: NX58 and native Windows smoke pass; required checks retain64 BASE-reproduced host failures, including three in unchanged NX15/NX16 tests.
