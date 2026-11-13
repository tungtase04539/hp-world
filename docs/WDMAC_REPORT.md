# WDMAC — Darwin watchdog process listing

BASE: `d50043ab5e4e422eaeaf0c7d8864c3e6ef3b79c6`.
HEAD (implementation): `33ecf274be0618d032084c712308973c5428f4ad` on `mac/WDMAC`. The following commit contains this report only; its SHA is recorded in the evidence directory's `commit.txt`.

Evidence: `/Users/macstudio/hp-world-work/jobs-out/WDMAC` (E). Host: native Darwin arm64, Node v24.22.2. Work started 2026-11-13 23:27 UTC+07; the report was completed 2026-11-14 after local midnight. Own gates used Node with concurrency 1; the selector's other/Pages groups used concurrency 2.

The Darwin fix and both touched tests pass. Strict acceptance remains incomplete because the global process snapshots were contaminated by other jobs. No ownership-scoped acceptance override was received. No required failure is presented as GO.

## Changes

- `tools/qa/gfx/xb10_watchdog.mjs`: pure `parsePsRows`, Darwin `/bin/ps` listing under `LC_ALL=C`/`LANG=C`, `listProcesses` export, and the pre-spawn listing probe. The implementation adds exactly 14 lines; removing these four additions restores the entire base file byte-for-byte.
- `tests/fix2fu_watchdog.test.mjs`: import the listing, replace the descendant `/proc` assertion, and tighten test 1 with a live child check. Every existing assertion, name and timeout remains unchanged; no `/proc` string remains.
- `tests/wdmac_ps_parser.test.mjs`: three tests, each with a 20,000 ms timeout and the requested dynamic import/assertion guard. They cover malformed rows, whitespace-normalised creation keys, Z/Z+ states, parent closure across separate process groups, and two live listings on every platform without skips.
- `KNOWLEDGE.md`: exactly two added lines immediately after the Windows watchdog note, zero deletions. This report is the fifth changed path.

Incidental: none. No file outside WRITE_SET changed. No changes to ownership, signals, timers, schema, CLI, probe, reaper or text-policy tools.

## A0–A5

| Gate | Exit | Evidence and result |
| --- | ---: | --- |
| A0 | 0 | Read CLAUDE.md and relevant KNOWLEDGE.md notes; pinned HEAD matched BASE; all 15 source contracts passed (`requires.json`). |
| A1 | 0 | `census.txt`, `a1_summary.txt`: no other test directly imports this watchdog or reads `/proc` for it. Other process helpers have independent `/proc` readers and remain outside scope. |
| Failing first | 1, expected | `base_red.tap`: three assertion failures, first `WDMAC parsePsRows missing`, zero skips; no SyntaxError or timeout. Written/run before implementation edits; BASE FIX2FU was never run. |
| A2 | 0 | `final_parser.tap`: 3/0/0 pass/fail/skip. `parser_preload.tap`: also 3/0/0 with `--import ./tests/net/register.mjs`. |
| A3 | 1, strict gate | All four permitted executions returned 0 and 3/0/0, with zero new matching PIDs. All were CONTAMINATED by pre-existing runner 70766; zero uncontaminated repeats accepted. |
| A4 selection | 0 | `selection.json`: full=false, 62/1715 files, both touched tests included. |
| A4 run | 1 | `regression.log`, `regression.json`: 57 failures reproduced on BASE; one original 20 s fixture timeout passed on both BASE and targeted HEAD retry. Global post-snapshot added eight peer-job PIDs, zero WDMAC PIDs (`regression_leak_attribution.json`). Strict global-zero check remains unmet. |
| A5 source/scope | 0 | `parity_source.txt`: seven checks pass, including verbatim Windows/Linux blocks, exact allowed diffs, zero FIX2FU `/proc` strings, two knowledge additions, and WRITE_SET containment. |
| A5 final Provides | 1 | `parity.txt`: source checks still pass; the requested GO report pattern is absent because A3/A4 strict snapshot acceptance is incomplete. |

The deadline wrapper is `E/deadline.mjs`; it launches a detached command and checks process ancestry/working directory before timeout signals. Every test_select command had a 5,400 s wrapper, following the Mac-wide slot rule instead of the task's shorter example. The selector obtained a slot after 2 ms. No full suite ran and no TEST_SELECT_DARWIN_SKIP lines were emitted.

`TEST_SELECT pass=802 fail=58 files=62 ms=1006242 skip=10`

## Mac repeat evidence

These are diagnostic executions, not accepted uncontaminated repeats. Standard `fix2fu_1..3.tap`, `pre_1..3.txt` and `post_1..3.txt` are copies of the first three archived attempts; the original contaminated artifacts remain intact.

| Attempt | Acceptance | Test pass/fail/skip | Wall ms | New leaked PIDs |
| --- | --- | ---: | ---: | ---: |
| 1, initial | CONTAMINATED | 3/0/0 | 1245 | 0 |
| 2, redo 1 | CONTAMINATED | 3/0/0 | 1222 | 0 |
| 3, redo 2 | CONTAMINATED | 3/0/0 | 1212 | 0 |

Redo 3 also returned 0, 3/0/0, 1249 ms, zero new PIDs, and remained CONTAMINATED (`contaminated_4.json`). All runs were below 30 s; no watchdog timeout was loosened. Uptime is recorded for each attempt. Runner 70766 and fixture 70784 were already present before this job's tests, started at 23:21:43 local, with parent 1; this job began at 23:27. They were never signalled. The harness retried immediately while that runner persisted, exhausting the three allowed redos without obtaining a clean snapshot.

## Regression attribution and cleanup

The detached BASE checkout was created only for failure comparisons and removed afterward (`base_worktree_cleanup.exit` = 0). `failure_comparison.json` accounts for 57 repeated failure events: 56 exact messages after normalising repository/scratch paths and embedded TAP durations, plus the container failure for the same failing subtests.

| BASE evidence | Failed events | Matching cause |
| --- | ---: | --- |
| `base_root_failures.tap` | 7 | Existing external-input census, stale AO kitGeometry, NX79 named inventory, and four NX86 missing `prctl` cases. |
| `base_v2_failures.tap` | 5 | Two GPU lock timeouts, two NX21 unknown-edge errors, existing food off-graph edges. |
| `base_i1e_failure.tap` | 1 | Existing I1e `/proc` ENOENT in its independent process helper. |
| `base_v2_scope_failures.tap` | 42 | Existing NX21 scope/mutation failures and Linux-only NX07/NX75 supervisor failures. |
| `base_pages_failures.tap` | 2 | Identical existing Pages source-text/reference findings and the resulting stub login-check exit mismatch. |

The remaining selector failure was NX265's child ETIMEDOUT. `base_nx265_failure.tap` and `head_nx265_retry.tap` both pass 1/0/0 with the original 20 s child timeout. Its test, reporter and fixture probe are unchanged from BASE. This is recorded as transient, not as an identical BASE failure.

The selector-selected native browser fixture was attempted using its existing headless/gpulock path. Both HEAD and BASE stopped at the same 180 s GPU lease timeout before browser launch; no GPU measurement or rendering claim is made. All WDMAC gates/new tests remained Node-only. The deploy-related regression used its existing dry-run/stub path; no deployment occurred.

The unrelated I1e failure left two detached fixtures on HEAD (4585/4587) and two during its isolated BASE comparison (55843/55877). Each was verified to descend from this job's own shell with cwd inside WDMAC/E and creation time after its run began, then explicitly terminated, deepest child first. Full proofs are in `cleanup_regression.txt`, `cleanup_regression_signal.json`, and `cleanup_base_i1e.json`. Final audit confirms all four original process identities are gone and zero WDMAC matching processes remain. No unrelated process was signalled.

A4's eight new global matches were peer jobs in RG4dFU, GBDCpinRF and PHONEACTF; a vanished child was attributed through its observed peer parent. Their working directories/creation keys and ancestry are recorded in `regression_leak_attribution.json` and `regression_leak_prior_observation.json`. The final audit found zero own leftovers and six peer matches. This supports ownership-scoped cleanup evidence while leaving the stricter global snapshot condition unfulfilled.

## Linux/Windows parity and residual risks

`parity_source.txt` extracts BASE lines 10–15 (Windows CIM) and 16–23 (Linux `/proc`) and verifies each appears verbatim and contiguous in HEAD. Exact reconstruction also proves that all other watchdog code is unchanged. Linux and Windows were not executed on this Mac. FIX2FU's descendant assertion is now real on Windows; that platform-specific tightening has not been run here.

Darwin lstart has one-second resolution: reuse of the same PID within one second remains an accepted residual risk. A ps timeout/EAGAIN after spawn can still throw from the poll timer, as in the Windows branch; handling that lifecycle failure is a follow-up, not fixed here. The independent I1e `/proc` helper also needs its own platform work outside this write set.

The reaper stop-gap is retirable after merge; the orchestrator decides when to retire it. This job did not change it or claim owner approval. No push, deploy, release, install, download, credentials access or child agent was used. Both local commits use Vietnamese messages and the required Co-Authored-By trailer; explicit required checks were run with Git commit signing/hooks disabled.

## WDMAC (2026-11-1x)

Recorded 2026-11-14 from runs begun 2026-11-13: probe a platform-specific process source before creating a detached child. Share a process-listing API between cleanup and tests so unsupported `/proc` access cannot make a cleanup assertion vacuous. On a shared host, preserve global contamination evidence and verify PID creation key, ancestry and cwd before every explicit cleanup signal. Wait for contamination to clear before spending a limited redo budget.

Final task/gate review: `E/self_review.md`. Functional deliverable passes; strict A3 and A4 global snapshot requirements remain unresolved, so GO is forbidden.

STATUS: NO-GO: A3 repeats and A4 global process snapshots contaminated by unrelated jobs
