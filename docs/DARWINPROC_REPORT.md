# DARWINPROC

Pinned base: `2d17603bd4b81b83f7f41777b71cb845db30990b`. Branch: `mac/DARWINPROC`. Implementation commit: `4d22e87710e5645542e7eac5ef975140a3596d9f`.
Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/DARWINPROC`. Final report commit is recorded in `commit.txt` and `final_manifest.json` in that directory.

The shared process API, fixture ports and detached cleanup are implemented. New DARWINPROC tests pass twice without skips and also pass with the repository preload. A3 has no new orphans, but the required NX83 and NX79 gates remain red on unchanged consumer expectations; the task allows only Linux-only A3 expectation failures. Those two failures prevent GO. NX76 is separately blocked by its unchanged /opt/box dependency.

No push, deployment, release, install, download or child agent was used. No base ported fixture or A3 test was run on macOS. Base comparisons use only underlying/read-only tests outside A3 in a detached pinned-base worktree, removed before completion.

## Changes

| File | Change |
|---|---|
| `KNOWLEDGE.md` | Append two lines after the watchdog notes: shared API, finally group cleanup, NX78 skip. |
| `tools/qa/proc_tree.mjs` | New builtins-only ESM parsers, injectable Linux/ps/CIM lister, parent/group closure, single-PID lookup, bounded POSIX group cleanup. |
| `tests/qa/proc_tree.test.mjs` | New fails-on-base DARWINPROC regression; parser/IO/tree/live identity/teardown coverage; 30 s per case; no skips. |
| `tests/v2/fixtures/nx76/nx76_processes.mjs` | Map shared rows to the original pid/ppid/pgid/start/state/rss-byte schema. |
| `tests/net/fixtures/nx77/process.mjs` | Keep async processes(), original evidence strings and Linux alive error behavior; use processInfo and unconditional finally group cleanup. |
| `tests/fixtures/nx78/repeat.mjs` | Shared snapshot and runner RSS; two-second escalation, safe signal-time telemetry error handling and finally cleanup. |
| `tests/fixtures/nx78/contended.mjs` | Fail NX78_PRLIMIT_ABSENT before reading or modifying process limits. |
| `tests/fixtures/nx78/resources.mjs` | Export prlimitAvailable from the existing /usr/bin/prlimit presence check. |
| `tests/nx78_cityx_fixture_isolation.test.mjs` | Skip only the descriptor-limit case with the exact util-linux reason when prlimit is absent. |
| `tests/fixtures/nx80/runner.mjs` | Map parent/group/rss-byte rows; retain unavailable evidence on listing error; two-second TERM grace and finally cleanup. |
| `tests/v2/fixtures/nx81/g5e_authority.mjs` | Single-PID proc(); parent-only descendants closure; retain birth key, byte RSS and fixture DFS ordering. |
| `tests/fixtures/nx82/consumer_runner.mjs` | Shared processTable(); both detached groups covered by outer finally; monitor errors stop the child and close owned descriptors. |
| `tests/pages/fixtures/nx83/nx83_lifetime.mjs` | Real Darwin command rows; null only on listing failure; Linux untrimmed cmdline and 280-character cap retained; both groups cleaned in finally. |
| `tests/voice_qa/fixtures/nx158/lifetime.mjs` | Import processInfo and add only the requested Darwin pidDead state check; Linux block is byte-identical. |
| `tests/net/nx79_road_scope_lifetime.test.mjs` | Timer ignores ESRCH; existing recorded-PID cleanup remains first, with child group cleanup in its inner finally. |
| `tests/v2/fixtures/nx09/owner.mjs` | One CHROME_ROOT for all four requested executables; group cleanup survives browser/base-server cleanup exceptions. |
| `tools/make_lite_assets.sh` | Only the requested portable wc byte-size line and zero fallback. |
| `docs/DARWINPROC_REPORT.md` | This report, including limits, census, acceptance exits and follow-ups. |

## A0–A8

| Gate | Exit/result | Evidence |
|---|---|---|
| A0 | 0; 20 source/absence/export checks pass; WDMAC merge is in pinned-base ancestry | `requires.json` |
| A1 | 0; base census captured before edits | `census.txt` |
| Failing first | 1, expected: first failure `DARWINPROC proc_tree missing`; no SyntaxError, timeout or skip | `base_red.tap`, `base_red.exit`; final-test replay `base_red_final.tap` |
| A2 | 0 twice; 6 pass / 0 fail / 0 skip each; preload also 0 | `A2_1.tap`, `A2_2.tap`, `A2_preload.tap`, corresponding `.exit` files |
| A3 | Matrix runner completed (wrapper 0); individual raw exits below; acceptance FAIL for NX83/NX79 | `A3_results.json`, `A3.log`, each `<name>.tap/.exit/.pre.json/.post.json`, `A3_uptime.txt` |
| A4 | 0; bash syntax, no stat -c, 6000001-byte input -> 6000001, missing input -> 0 | `A4_A5.json` |
| A5 | 0; nx09 syntax; CHROME_ROOT matches four requested paths and rejects /usr/bin/node; both filters use it | `A4_A5.json`, `syntax.txt` |
| A6 | 1; scoped selector, effective full=false | `selection.json`, `selection_per_file.json`, `selection_effective.json`, `A6_command.json`, `A6.log`, `A6.exit` |
| A7 | 0; all eight pure fixture mappings; Linux field parser; NX158 Linux block byte-identical | `A7_parity.json`, `A7.log` |
| A8 | 0 for source/scope/syntax checks; 18 files within WRITE_SET; KNOWLEDGE +2/-0; API Provides pass. Report GO Provide is intentionally unmet because acceptance is NO-GO | `A8_scope.json`, `A8.log`, `source_hashes.json` |

The Mac A0 instruction replaces log reading with a pinned-base source recheck: WDMAC merge `e76d5033e9a4155bc854c25397f483aaa245525c` was verified as an ancestor. `final_gate.log` was neither read nor synthesized.

## Fixture runs and orphan census

| A3 file | Exit | Pass/fail/skip | Before/after/new orphans | Result |
|---|---:|---|---|---|
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | 1 | 0/8/0 | 0/0/0 | base/env: absent /opt/box/game-shot.mjs; no lifetime proof |
| `tests/net/nx77_traffic_fixture_isolation.test.mjs` | 0 | 6/0/0 | 0/0/0 | PASS |
| `tests/nx78_cityx_fixture_isolation.test.mjs` | 0 | 11/0/1 | 0/0/0 | permitted prlimit skip; parity only |
| `tests/nx80_queue_fixture_isolation.test.mjs` | 0 | 8/0/0 | 0/0/0 | PASS |
| `tests/v2/nx81_authority_fixture_lifetime.test.mjs` | 0 | 5/0/0 | 0/0/0 | PASS |
| `tests/nx82_gfx_contract_fixture_lifetime.test.mjs` | 0 | 0/0/6 | 0/0/0 | existing linuxTest skip; parity only |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 1 | 3/1/0 | 0/0/0 | FAIL: REL2 registry expects 18 names, actual unchanged file has 17 |
| `tests/voice_qa/nx158_pid.test.mjs` | 0 | 7/0/0 | 0/0/0 | PASS |
| `tests/voice_qa/host.test.mjs` | 0 | 25/0/0 | 0/0/0 | PASS |
| `tests/net/nx79_road_scope_lifetime.test.mjs` | 1 | 0/1/0 | 0/0/0 | FAIL: expects 42 successful NX37 names, actual consumer has 14 pass/28 fail |

A3 orphan discovery uses ppid=1 Node processes restricted by cwd/command to this worktree or evidence directory; `orphans.mjs` records pid/lstart/cwd/command. All ten pre/post comparisons are empty. No A3 orphan cleanup signal was needed. Load at each boundary is retained in `A3_uptime.txt`; no CPU/GPU performance claim follows from these tests.

The focused follow-up after teardown review passes 17 tests with 7 permitted skips (`A3_refinement.tap`). The separate negative preload check exits 1 with `NX78_PRLIMIT_ABSENT` before any limit operation (`nx78_prlimit_absent.log`). The exact NX78 skip is `NX78 needs /usr/bin/prlimit (Linux util-linux); absent on this host`.

NX76 first failure quotes the unchanged dependency: `Cannot find module /opt/box/game-shot.mjs`. This is the explicitly allowed Mac base/env case; its fixture body is not claimed as exercised.

NX83 first failure is `named-test/skip inventory mismatch` / `incomplete or failed TAP`: the read-only inventory still includes `REL2 R2: only exact non-sign literals in js/act3d/chess-set-data.js are allowed`, while the read-only current REL2 scopedTargets table omits that entry. Direct REL2 runs on candidate and pinned base both give 17/0/0. This is not a new-file census edit or a Linux-only expectation, so the registry was not weakened or changed.

NX79 first failure is `full original named-test inventory`. Its driver records successful names; direct NX37 runs on candidate and pinned base both give 14 pass / 28 fail / 0 skip, with identical failed names. The first substantive underlying error is `unexpected changed tile 0,-1`. Those source files, historical proofs and inventory are unchanged. These failures are inherited consumer failures, but they are not the A3 Linux-only exception. See `original_comparison.json` and `original_*_{candidate,base}.tap`.

## Detached spawn census

All 11 sites in WRITE_SET are below. The shared fallback sends TERM at `tools/qa/proc_tree.mjs:120` and KILL after at most the two-second configured grace at `:125`, ignores ESRCH and leaves Windows teardown unchanged. It performs no listing, so a listing failure cannot prevent this fallback.

| Spawn site | Finally/exit cleanup | Bound |
|---|---|---|
| `tests/qa/proc_tree.test.mjs:129` | `tests/qa/proc_tree.test.mjs:153` independent forceCleanup in finally; helper under test has its own two-second grace | TERM -> KILL <= 2 s grace |
| `tests/net/fixtures/nx77/process.mjs:69` | `tests/net/fixtures/nx77/process.mjs:116` -> shared TERM/KILL fallback | TERM -> KILL <= 2 s grace |
| `tests/fixtures/nx78/repeat.mjs:92` | `tests/fixtures/nx78/repeat.mjs:153` -> shared TERM/KILL fallback | TERM -> KILL <= 2 s grace |
| `tests/fixtures/nx80/runner.mjs:100` | `tests/fixtures/nx80/runner.mjs:173` -> shared TERM/KILL fallback | TERM -> KILL <= 2 s grace |
| `tests/fixtures/nx82/consumer_runner.mjs:63` | `tests/fixtures/nx82/consumer_runner.mjs:133` outer finally cleans child and fixture, even after a listing/assertion error | TERM -> KILL <= 2 s grace |
| `tests/fixtures/nx82/consumer_runner.mjs:75` | `tests/fixtures/nx82/consumer_runner.mjs:131` outer finally cleans child and fixture, even after a listing/assertion error | TERM -> KILL <= 2 s grace |
| `tests/pages/fixtures/nx83/nx83_lifetime.mjs:142` | `tests/pages/fixtures/nx83/nx83_lifetime.mjs:226` nested finally protects both runner and hold groups | TERM -> KILL <= 2 s grace |
| `tests/pages/fixtures/nx83/nx83_lifetime.mjs:151` | `tests/pages/fixtures/nx83/nx83_lifetime.mjs:213` nested finally protects both runner and hold groups | TERM -> KILL <= 2 s grace |
| `tests/voice_qa/fixtures/nx158/lifetime.mjs:121` | `tests/voice_qa/fixtures/nx158/lifetime.mjs:213, 215` OwnedChild.stop(), via Lifetime.run()/close(); existing exit killNow safeguard retained | existing default 400 ms TERM grace |
| `tests/net/nx79_road_scope_lifetime.test.mjs:21` | `tests/net/nx79_road_scope_lifetime.test.mjs:87` -> shared TERM/KILL fallback | TERM -> KILL <= 2 s grace |
| `tests/v2/fixtures/nx09/owner.mjs:22` | `tests/v2/fixtures/nx09/owner.mjs:70` -> shared TERM/KILL fallback | TERM -> KILL <= 2 s grace |

NX79 retains all recorded-PID release/TERM/KILL/reap assertions before its new group finally; its timer now ignores ESRCH. NX09 nests browser and base-server cleanup inside a finally that always reaches group teardown. Its static checks are the only NX09 acceptance here; no browser owner was launched by this job.

Outside WRITE_SET follow-ups: `tests/v2/fixtures/nx76/nx76_child_case.mjs:11` and `tests/v2/fixtures/nx76/repeat.mjs:14` have detached spawns; `schedule-loader.mjs:11` is a source anchor for the read-only NX08 child spawn, not another executed spawn. The raw Linux-only sampler in `tests/fixtures/nx80/repeat.mjs` and Python `/proc` entry in `tests/v2/fixtures/nx76/nx76_owned_entry.py` remain follow-ups. `tests/pages/build_pages.test.mjs` retains its Linux guards around /proc sampling; `tests/v2/i1e_activation.test.mjs:159` / `tools/qa/i1_boot_smoke.mjs` remain the LTSTADaFU follow-up. WDMAC files are unchanged.

## Linux parity

| Fixture | Preserved schema / identity | RSS source |
|---|---|---|
| `tests/v2/fixtures/nx76/nx76_processes.mjs` | Map; pid/ppid/pgid/start/state/rss bytes | stat f[21]*4096 unchanged |
| `tests/net/fixtures/nx77/process.mjs` | async Map; pid/ppid/pgid/start/state/rss bytes | VmRSS -> stat f[21]*4 KiB; legacy processEvidence retained |
| `tests/fixtures/nx78/repeat.mjs` | array; pid/ppid/pgid/start/rssKiB/state | VmRSS -> stat f[21]*4; runner processInfo uses KiB |
| `tests/fixtures/nx80/runner.mjs` | array; parent/group/start/state/rss bytes; unavailable on listing failure | VmRSS -> stat f[21]*4 KiB |
| `tests/v2/fixtures/nx81/g5e_authority.mjs` | array; ppid/birth/state/rss bytes; parent-only descendants; fixture DFS order | VmRSS -> stat f[21]*4 KiB |
| `tests/fixtures/nx82/consumer_runner.mjs` | array; ppid/group/state/rss bytes; legacy telemetry label retained | VmRSS -> stat f[21]*4 KiB |
| `tests/pages/fixtures/nx83/nx83_lifetime.mjs` | array; ppid/group/start/state/rss bytes/command; 280-char cap retained; untrimmed Linux command | stat f[21]*4096 unchanged |
| `tests/voice_qa/fixtures/nx158/lifetime.mjs` | pidDead Linux block byte-identical; Darwin one-PID state check | not applicable |

Parity uses injected Linux-shaped rows and the real pure stat parser; it is not a live Linux claim. The intended RSS read change is VmRSS -> stat field f[21]*4 KiB, then *1024 for byte schemas. NX76/NX83 already used stat pages. The NX83 Linux cmdline uses replaceAll(NUL, space) without trimming. Parent/group/birth field names, exports and Linux evidence strings stay intact; NX81 keeps its DFS order after the parent-only closure.

No direct /proc read remains in the ported fixtures except the mandated byte-identical NX158 Linux block. The literal Linux evidence labels in NX77 (`/proc`) and NX82 (`Linux /proc process groups ...`) are deliberately retained as explicitly required by TASK 2; `A8_scope.json` distinguishes those labels from reads and from the proc_tree import path.

## Regression selector

The unmodified pinned-base selection requested FULL: `tests/fixtures/nx78/contended.mjs được 51 test dùng (> 40)`. `SELECTOR_FULL_SKIPPED` is recorded because this task forbids the full suite. `selection_per_file.json` derives the exact per-changed-file dependency/name closures through the attached selector exports, unions A3 and the new regression (95 files), then the unmodified selector CLI expands those explicit files to 124 files with full=false. No full suite was run.

All selector commands have a 5400-second deadline, including JSON selection. The run uses concurrency=1 and a 420000 ms Node test timeout. The Mac-wide slot wait is not a NO-GO reason. See `A6_command.json` for exact argv; --files-from is the documented FULL-skip fallback and its source closure is still derived from the pinned base, not the stale noibo ref.

```text
TEST_SELECT pass=1539 fail=75 files=124 ms=2122435 skip=19
```

The selected read-only I1e case has a known raw /proc interval after its detached spawn. The evidence-only `i1e_guard.mjs` preload contains that failure; it does not replace /proc, change assertions or turn it into a pass. Before any cleanup signal it verifies a direct child relationship, creation key and cwd within the worktree/evidence directory; its child guard reaps grandchildren while the parent links still exist. Any intervention is retained in `i1e_containment.jsonl`. No broad process-name, port or base-SHA kill is used. Selected browser cases run through the existing headless harness; there is no new GPU acceptance claim. Specifically, selected tests/v2/fixtures/nxjc/rendered.test.mjs uses runProbe in tools/qa/nxj_origin_viewports.mjs, which imports acquireGpu/gpuChromeArgs and launches headless:true with --use-angle=metal. Both candidate and base use that unchanged selected regression harness.

## Selected regression comparisons

| File (outside A3 only) | Candidate / base pass-fail-skip | Failed names / error text | Assessment |
|---|---|---|---|
| `tests/e10_hermetic_census.test.mjs` | 2/1/0 / 2/1/0 | same names; same | inherited, same failed assertions |
| `tests/gfx_ao1a_bake.test.mjs` | 6/1/0 / 6/1/0 | same names; same | inherited, same failed assertions |
| `tests/nx20_hermetic_inputs.test.mjs` | 23/3/0 / 23/3/0 | same names; same | inherited, same failed assertions |
| `tests/nx225_hermetic_census.test.mjs` | 3/2/0 / 3/2/0 | same names; same | inherited, same failed assertions |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 2/4/0 / 2/4/0 | same names; same | inherited, same failed assertions |
| `tests/pages/build_pages.test.mjs` | 32/2/0 / 32/2/0 | same names; same | inherited, same failed assertions |
| `tests/v2/fixtures/nxjc/rendered.test.mjs` | 0/2/0 / 2/0/0 | different names; GPU admission failed before browser launch; base obtained a lease and passed | candidate rendering unmeasured; raw admission failure retained; one follow-up also timed out |
| `tests/v2/g3a_isolation.test.mjs` | 1/1/0 / 1/1/0 | same names; same | inherited, same failed assertions |
| `tests/v2/g3c_isolation.test.mjs` | 1/1/0 / 1/1/0 | same names; same | inherited, same failed assertions |
| `tests/v2/g4d_isolation.test.mjs` | 5/1/0 / 5/1/0 | same names; same | inherited, same failed assertions |
| `tests/v2/i1e_activation.test.mjs` | 10/1/0 / 10/1/0 | same names; same | inherited, same failed assertions |
| `tests/v2/nx07_migration_scope.test.mjs` | 1/2/0 / 1/2/0 | same names; same | inherited, same failed assertions |
| `tests/v2/nx08_phone_contract.test.mjs` | 0/4/0 / 0/4/0 | same names; same after volatile timestamp/TAP-duration/scratch normalization | inherited, same failed assertions |
| `tests/v2/nx21_port_isolation.test.mjs` | 11/36/0 / 11/36/0 | same names; same after volatile timestamp/TAP-duration/scratch normalization | inherited, same failed assertions |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 2/4/0 / 2/4/0 | same names; same | inherited, same failed assertions |

Each side uses a plain bounded Node run with the selector group preload and a fresh owned TMPDIR. Full messages and raw exits are in `regression_comparison.json` and `compare_*_{candidate,base}.tap`. Equal counts alone are not treated as proof of an identical error. Mac-only /proc, /opt/box and missing Linux-tool cases are base/env; inherited content/assertion failures are kept separately. No base A3 case is executed.

The native viewport case is not called an identical base failure: candidate and its one bounded follow-up both report GPU lock timeout (3 slots busy), while the base acquired a lease and passed 2/0/0. All nine rendering input hashes match (native_sources.json). The original selector and candidate failures remain unchanged; no GPU lease was forced or recovered manually, and no candidate GPU acceptance is claimed. The initial follow-up setup error (missing owned TMPDIR parent) is retained separately as native_candidate_followup_setup_failure.tap; the directory was created before the substantive follow-up.

## Darwin quarantine eligibility

| Candidate | A3 evidence | Eligibility claim |
|---|---|---|
| NX76 | bootstrap /opt/box failure; no new orphan | not proven |
| NX77 | 6/0/0; real child/descendant evidence; no new orphan | proven leak-free for the exercised A3 cases |
| NX80 | 8/0/0 including cancellation, deadline and resource-kill; no new orphan | proven leak-free for the exercised A3 cases |
| NX81 | 5/0/0 including real allocation cancellation; no new orphan | proven leak-free for the exercised A3 cases |
| NX83 | 3/1/0; real Darwin rows and all observed processes reaped; inventory gate red | zero observed leaks, not accepted as fully proven |
| NX158 | pid 7/0/0 and host 25/0/0; no new orphan | proven leak-free for the exercised A3 cases |
| NX79 | first success consumer reaches inherited road assertion failure; no new orphan | abort/negative matrix not reached; not proven |
| NX78 | descriptor-limit case skipped | parity only |
| NX82 | existing linuxTest gate skips six cases | parity only |

The read-only host darwin_tests.json currently lists FIX2FU/WDMAC quarantine, not these proposed candidates. It was not edited. No quarantine removal is claimed for unexecuted or failing coverage.

## Incidental

None. No file outside WRITE_SET was edited. The NX83 registry difference is unrelated to the new files, so the <=10-line incidental census allowance was not used.

## Follow-ups and acceptance limit

NX83 owner must reconcile the stale R2 registry entry with the current REL2 consumer, keeping substantive release checks. NX37/NX79 owners must reconcile the road/tile proof failure before the full success/cancellation/negative lifetime matrix can pass. NX76 needs its declared /opt/box owner environment. LTSTADaFU owns the read-only I1e /proc lifetime path; the external containment guard is evidence tooling only. Live Linux and Windows fixture execution remains for their hosts; only injected Linux/Windows adapter parity is claimed here.

## DARWINPROC

A lister must fail visibly before an unavailable process table can be mistaken for an empty tree. Use a single creation key and preserve fixture field mappings; keep detached group cleanup in a finally that does not depend on that lister. Keep platform-specific resource limits explicit, with the exact NX78 util-linux skip. A zero-orphan observation does not make an unexecuted or failed consumer matrix pass.

STATUS: NO-GO: required A3 NX83 inventory and NX79 road-scope consumer gates remain red on unchanged inputs
