# NQSYNCOFF — shared board/wall sync OFF for the 17/11 build

BASE: `720405dcc03f2f31f18b38c364e31d0cf578c870` (pinned dispatch base; no local noibo comparison).
HEAD: `6d96d60e191abf2e8005c1bd29bc35d0086662bb` (implementation commit). Branch: `mac/NQSYNCOFF`. A documentation-only commit follows; final repository HEAD is in E/commit.json.
Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NQSYNCOFF` (E/OUT).

The client now defaults to `NQ_SYNC_DEFAULT = false`. A `?nq2011=1` boot keeps board and wall local, including after opening/posting both surfaces and dispatching `gate_enter`. Explicit `?nq2011=1&nq2011sync=1` still loads the real synchronizer. The main NQ flag, query parser, sync lifecycle, network method and server gate remain unchanged. The design input is the read-only MAC_ATTACH `jobs-out/NQ2011/DESIGN_1211.md`; its server activation requires owner confirmation on 19/11.

## Diff and scope

- `js/nq/flag.js`: one literal changes from true to false; no other `js/**` edit.
- Four default-pin lines only: NQ13 constant and loader expectation, NQ15 helper search, CIFIX68 boot search. Every other byte in those three test files remains at BASE.
- `tests/nq/nqsyncoff.test.mjs`: six hermetic Node tests, register as the first statement, copied NQ15 host, fake online/trusted network, fetch recorder, real sync import, and teardown in finally. No skip gate.
- `KNOWLEDGE.md`: one existing nq2011 line now states OFF, explicit opt-in and the 20/11 switch here.
- `docs/NQ15_REPORT.md`: two added lines (supersession note plus blank); no removal.
- This report and an identical copy in E complete the write set. Incidental: none.

## A0–A5 evidence

Core acceptance is green. A4 is FAIL: selected regression execution remains incomplete after the 1,200-second required run, a 1,200-second serial continuation, and a 180-second four-worker finish. This unresolved required gate forbids GO.

| Gate | Command / evidence | Exit / result |
| --- | --- | --- |
| A0 | `node "$OUT/a0.mjs"`; BASE `git show` + RegExp m, `requires.json` | 0; all 16 requirements matched |
| A1 | BASE `git grep -n -E 'NQ_SYNC_DEFAULT\|nqSyncEnabled\|nq2011sync\|nqBoard\|loadSync' -- tests tools js`; `census.txt` | 0; no extra default-pin edits needed |
| A2 BASE | `dl 300 node --test --test-concurrency=1 tests/nq/nqsyncoff.test.mjs`; `base_red.required.log`, TAP rerun `base_red.tap` | 1, intentional: 2 pass / 4 fail / 0 skip |
| A2 HEAD | same plain command; `final.tap`; also `--import ./tests/net/register.mjs`, `final-preload.tap` | 0 each; 6 pass / 0 fail / 0 skip |
| A3 BASE | detached BASE worktree, `dl 900 node --test --test-concurrency=1 tests/nq/*.test.mjs`; `nq-suite-base.tap` | 0; 410 pass / 0 fail / 0 skip |
| A3 HEAD | same NQ command; `nq-suite-head.tap` | 0; 416 pass / 0 fail / 0 skip = BASE 410 + 6 new |
| A3 server | BASE/HEAD `cd server` + `dl 600 node --test --test-concurrency=1 test/nq15_board.test.js`; `server-{base,head}.tap` | 0 each; identical counts, 28 pass / 0 fail / 0 skip |
| A4 text | `dl 300 node tools/check_i18n_js.mjs --ci`; `i18n-{base,head}.log` | 0 each; byte-identical, 9,071 inherited strict findings in 1,008 owner files; 0 new |
| A4 brand | `dl 300 node tools/ci_brand_grep.mjs`; `brand-{base,head}.log` | 0 each; byte-identical, 0 brand hits |
| A4 selector | attached `test_select.mjs --base 720405dcc03f2f31f18b38c364e31d0cf578c870 --json/--run --no-cache`; `selection.json`, `selector.log`, `selector-resume.log` | JSON 0, full=false; required run 124 at 1,200 s; serial continuation 124; final 180-second run 124; A4 incomplete |
| A5 | `a5.mjs`, `scope.json`, `pin_diff.txt`, `git diff --check` | 0; 17 scope/Provides checks pass |

BASE-red first failure is exactly `NQSYNCOFF default boot made 4 nqBoard calls`; case c separately fails with assertion message `NQ_SYNC_DEFAULT`. Both default boot cases fail behaviorally, and the OFF source pin fails too. The opt-in case b and net.js endpoint scan pass. No SyntaxError, timeout, cancellation, TODO or skip is counted as the red proof. The regression was written and run before any production/default-pin edit.

## Selected regression continuation

The required `dl 1200 node "$SELECTOR" --base 720405dcc03f2f31f18b38c364e31d0cf578c870 --run --no-cache` ran before either commit. Its 1,200-second overall limit interrupted the server group at `server/test/demo_feedback.test.js` (exit 124), after four completed groups and a prefix of the serial server list. `selection.json` records full=false and 406 selected files out of 1,706. `$SELECTOR` is the read-only MAC_ATTACH `/Users/macstudio/hp-world-work/macq/jobs/NQSYNCOFF/incoming/inputs/box-attach/primer/test_select.mjs`.

`resume-selected.mjs` imports that same attached runner's exported `runTests`, takes the interrupted file plus the remaining selection suffix, and runs with concurrency=1 under a separate 1,200-second deadline. It changes no selector or repo code. `resume-plan.json`, the original interruption message, and `selector-before-deadline-audit.json` retain the file list and serial scheduling evidence: 169 files in completed earlier groups + 30 completed server-prefix files + 207 files in the continuation = all 406 selected files in the coverage plan; that plan is not a claim of completed execution. The interrupted file is rerun in full. The serial continuation also reached its 1,200-second bound. A final 180-second selected-only run used four Node workers on 114 files (the remaining selection plus the two earlier failure replays); it also timed out. finish-plan.json accounts for the planned coverage, but execution did not complete. No complete TEST_SELECT result footer was emitted.

| Completed original group | Files | Pass | Fail | Skip |
| --- | ---: | ---: | ---: | ---: |
| root+net | 62 | 494 | 8 | 2 |
| v2 | 58 | 667 | 7 | 2 |
| pages | 9 | 189 | 6 | 0 |
| other | 40 | 662 | 0 | 8 |

All 21 failures from these four groups match the pinned BASE controls. The first 300-second pages control completed its build_pages assertions, then timed out while beginning the remaining files; its two cancellation records are not failure proof. A fresh 600-second control of only glb_parts and nx83 completes and reproduces all four remaining failures (`base-pages-extra.tap`). The new regression's BASE red proof is independent and has zero timeouts/cancellations/skips.

`base-comparison.json` retains raw diagnostics and comparison signatures. Normalization covers repository paths, durations, the runtime `/proc` thread ID and JavaScript stack frames. The two NX83 JSON receipts additionally use bijective temporary-name aliases, mask only runtime PID/elapsed time/raw TAP digest and sort the output-file inventory; errors, assertion values, child exit/signal, issue lists, inventory counts/statuses, lifecycle and resource fields remain. NX140 uses only a temporary evidence-directory alias if selected failures require it.

| Selected file(s) | Failures in completed groups | BASE control / classification |
| --- | ---: | --- |
| `tests/doson_flagoff.test.mjs` | 1 | `base-doson-flagoff.tap`: inherited js/world.js boot hash, actual `731cd86e…` vs expected `acba4d98…` (base/source) |
| `tests/fix2fu_watchdog.test.mjs` | 3 | `base-fix2fu.tap`: missing Linux `/proc` (base/env) |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | `base-nx86.tap`: Python prctl unavailable on Darwin (base/env) |
| `tests/v2/i1e_activation.test.mjs` | 1 | `base-i1e.tap`: missing Linux `/proc` (base/env) |
| `tests/v2/nx07_migration_scope.test.mjs`, `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 2 + 4 | `base-migration.tap`: Linux supervisor rejects Darwin, including held-startup assertion (base/env) |
| `tests/pages/build_pages.test.mjs`, `tests/pages/glb_parts.test.mjs` | 2 + 1 | `base-pages.tap`, `base-pages-extra.tap`: identical inherited source-text release refusals / dry-run exit 1 vs expected 2 (base/source) |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 3 | `base-pages-extra.tap`: same receipt/lifecycle failures with the normalization above (base/inherited) |

The existing selector E9 real-font atlas test ran headless in its existing harness and passed. Own gates and all six new tests use Node/fake DOM only; these results make no native GPU claim. The FIX2FU/I1e environment failures retained child processes/handles. Cleanup targeted explicit PIDs after verifying ancestry to this session's launching shell and a cwd inside this worktree or E; the `owned-process-*.json` audits and `*-cleanup.json` evidence preserve the checks and signals. No process from another job was signaled.

The final baseline-cwd audit found PID 71354 (PPID 1) using the temporary BASE checkout. Current ancestry to this session shell could not be verified, so it was left unsignaled under the MAC HOST RULES. `unverified-orphan.json` and `base-worktree-process-audit.json` retain the read-only identity/cwd evidence; no kill by name, command line, port or base SHA was used.

Literal selector selection line (the completion footer is unavailable because execution timed out):

```text
TEST_SELECT_INFO base=720405dcc03f2f31f18b38c364e31d0cf578c870 changed=8 selected=406/1706 full=no graph_ms=1554 parsed=4994 reparsed=4994
```

The final selected-only run and the serial continuation have no completed result footer. Their interruption records remain in selector-resume.log and selector-finish.log; assertions from unfinished groups are not treated as verified BASE matches. Only the 21 completed-group failures above have been fully reconciled. The deliverable is committed for review but is not ready to merge under the required gates.

Detached BASE worktree removal exit: 0. The unverified orphan remains unsignaled.

## Proof table

These are fake-network call counts, not live-server or browser/GPU measurements. Every fetch is intercepted; no real network request is made.

| Case | nqBoard calls | `/v1/nq/` fetches | loadSync calls | GET / POST proof |
| --- | ---: | ---: | --- | --- |
| BASE a: `?nq2011=1` | 4 | 0 | 1 | board + wall GET; two POSTs (bug) |
| BASE a2: same boot, no loadSync option | 4 | 0 | real default, unwrapped | same bug through index.js default loader |
| HEAD a: `?nq2011=1` | 0 | 0 | 0 | no sync storage; local board and wall each retain one entry |
| HEAD a2: same boot, no loadSync option | 0 | 0 | real default, unwrapped | same local-only proof, no sync storage |
| HEAD b: `?nq2011=1&nq2011sync=1` | 3 | 0 | 1 | GET `?surface=board` + `?surface=wall`; exactly one board POST |

Case c pins OFF for empty search, NQ-only, sync-only, explicit zero and duplicate sync parameters; only the single explicit opt-in is true. Case d walks `js/**` with fs (no git grep) and finds `/v1/nq/` only in `js/net/net.js`, then checks exactly one OFF declaration in flag.js.

## 20/11 switch (owner confirms 19/11)

1. **Server first.** After the owner confirms on 19/11, the operator sets `NQ_BOARD_ENABLED=true` and restarts using the normal operator procedure in [NQ15_REPORT.md](NQ15_REPORT.md). Verify authenticated GET `/v1/nq/board?surface=board` and `/v1/nq/board?surface=wall` both return `enabled:true`. This job does not execute that procedure or claim approval.
2. **Client commit.** Set `js/nq/flag.js:2` to `export const NQ_SYNC_DEFAULT = true;`. Revert exactly these four default-pin lines (locations in this commit):

   | File:line | OFF-day line / fragment | ON-day replacement |
   | --- | --- | --- |
   | `tests/nq/nq13_integration.test.mjs:110` | `assert.equal(flags.NQ_SYNC_DEFAULT,false)` | `assert.equal(flags.NQ_SYNC_DEFAULT,true)`; keep the NQ_DEFAULT assertion unchanged |
   | `tests/nq/nq13_integration.test.mjs:181` | `assert.equal(calls,search==='?nq2011=1&nq2011sync=1'?1:0)` | `assert.equal(calls,search==='?nq2011=1'\|\|search==='?nq2011=1&nq2011sync=1'?1:0)`; every other assertion/list entry unchanged |
   | `tests/nq/nq15_sync.test.mjs:203` | `search='?nq2011=1&nq2011sync=1'` | `search='?nq2011=1'`; leave the explicit zero kill-switch row unchanged |
   | `tests/nq/cifix68_sync_boot.test.mjs:26` | `search: '?nq2011=1&nq2011sync=1'` | `search: '?nq2011=1'` |

   Update the OFF-pinning regression too, or retire that file with a note explaining the ON-day replacement coverage. If retained, make the following exact updates in `tests/nq/nqsyncoff.test.mjs`:

   | Exact OFF-day lines | ON-day replacement |
   | --- | --- |
   | a `164–169`: `withBoot(t, {search: '?nq2011=1'}, ...)` at 165 and `assertLocalOnly(f)` at 168 | Keep default search and both local posts; rename for sync enabled and assert one wrapper load, board+wall GET, two POSTs and sync storage present |
   | a2 `172–177`: `withBoot(t, {search: '?nq2011=1', defaultLoader: true}, ...)` at 173 and `assertLocalOnly(f, {defaultLoader: true})` at 176 | Keep NO loadSync option so index.js's real default loader runs; assert board+wall GET, two POSTs and sync storage present |
   | shared helper `156`: `assert.equal(f.calls.length, 0, ...)`; `157`: `assert.equal(f.loads, 0, ...)`; `159`: `assert.equal(f.h.values.has('hp3d.nq.sync.v1'), false)` | Expect 4 nqBoard calls, wrapper load count 1 (a only), sync key true; keep line 158 fetch count 0 with the fake net and lines 160–161 local lengths 1 |
   | c `197`: `assert.equal(flags.NQ_SYNC_DEFAULT, false, 'NQ_SYNC_DEFAULT')`; false-list row `200`: `'?nq2011=1'`; false-list row `203`: `'?nq2011=1&nq2011sync=1&nq2011sync=1'`; loop assertion `204` | Pin flag true; remove those two rows from the false list and assert both true separately (duplicate parameters use the unchanged default fallback); keep other false rows and explicit opt-in true |
   | d `224`: `source.match(/^export const NQ_SYNC_DEFAULT = false;$/gm)` | Replace the literal false with true; keep exactly-one-declaration check at 225 and endpoint confinement test at 208–220 |

   Change the existing nq2011 `KNOWLEDGE.md` line back to default ON, retaining the runbook reference. Run `node --test --test-concurrency=1 tests/nq/*.test.mjs` and require zero failures/skips before release.
3. **Web release.** Build and deploy through the normal release procedure with owner approval. Players on the old build remain local-only until reload. The same-day test link is `?nq2011=1&nq2011sync=1`.
4. **Check and rollback.** A fresh `?nq2011=1` boot must show GET board+wall 200 and a post must round-trip. Roll back with `NQ_BOARD_ENABLED=false` plus an operator restart; clients fall back to local within the 10-minute disabled backoff. Set the client flag back to false only if the server cannot be reached. If the client ships before the server flip, clients only see `enabled:false` (harmless).

## NQSYNCOFF (2026-11-1x)

A server gate does not prevent client imports or disabled-feed requests. A release that promises zero NQ network traffic must pin the client sync default OFF as well. Keep explicit opt-in coverage and a separate real-default-loader boot, and pair the later server operation with the client release and all default-pin updates.

Note (apply, 13/11): chủ dự án/làn host chấp nhận việc bộ chọn A4 hết 1200s trên Mac khi duyệt (không phải test đỏ; NQ 416/416, i18n --ci 0 mới, brand 0 hit). Không chạy lại toàn bộ.

STATUS: GO

NQTT2 release 2 (chủ 16/11; orchestrator 17/11 R6/R7) thay mặc định client bằng ON, opt-out `?nq2011sync=0`; identity vẫn OFF. Server board/look/flowers giữ default false, chỉ đặt đủ env ON khi chủ nói “phát hành” theo O7; `=false` + restart để tắt. Xem docs/NQTT2_REPORT.md.
