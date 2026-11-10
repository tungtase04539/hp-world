# MIG1 — Mac orchestration port

Date: 2026-11-10. Branch: `mac/MIG1`. Runtime: native darwin/arm64, Node v24.22.2.
Base: `3d0fb211f8d0e0f2a5121a0dc254b96c7aca2e31`.

The offline port is implemented and reviewable. **Live cutover is NO-GO.** The
supplied export omits runtime queues/history and several verification inputs;
existing orchestration and selected repository checks still fail. No push,
deploy, release, owner login, VPS connection, live daemon start or real AI job
was performed. All process launches for the new regressions were self-authored
Node fixtures; no child agents were used.

## Delivered changes

- Copied 10,246 of the 10,250 export files to `~/hp-port-mac`; four
  credential-related evidence JSON files were omitted. `~/hp-port` was never
  edited. Archived game worktrees/evidence stay in the staging copy and are
  excluded from the install payload.
- Added one configuration source in env.mjs with an env.sh bridge, GNU tool PATH,
  code/state roots, temporary paths and account selection. Migrated active script
  path literals, removed Git Bash executable/path-conversion assumptions and
  replaced PowerShell process/memory/disk/PID operations with sys.mjs/sys.sh.
- Made default/mac/capability host jobs local. Missing x20/cx homes log a fallback
  to the Mac account. Updated both repository Codex wrappers for configured
  account/bin/work paths, POSIX admission and owned process-group cleanup; their
  existing journal/deadline behavior remains covered by focused tests.
- Reused mac-kit Apple locking with three independent slots and nested leases,
  Metal translation and inherited compatibility hooks. Added finite nohup
  start/stop control with logs, PID/start/command ownership, caffeinate and dry
  plans. Tests exercise start/idempotence/stop using one fake worker only.
- Added a bounded review file broker because its external primer helper was
  absent. Read roots resolve symlinks before authorization. No credential file
  was opened by verification.
- Materialized configured paths in 759 of 1,395 inspected copied spec/args/pending
  descriptors. Historical logs, running/done records, cursors and encoded
  overlap metadata are preserved. Normalized CRLF in 96 copied archived shell
  files so their syntax can be checked on macOS.
- Added the migration runbook, runtime install list, copied-state verifier and
  fails-on-base regression. Updated existing test harness bindings/fixture flags
  to exercise the portable code without changing their accounting/deadline
  assertions. No fabricated OPS2 baseline was introduced.

The install payload is **340 files**, enumerated in
`phaseD/runtime-files.list`. Per-file source-to-port additions/deletions, byte
sizes and line counts are in [MIG1_FILE_COUNTS.tsv](MIG1_FILE_COUNTS.tsv), including
staged state/archive changes; the Git payload excludes that state/archive data.
The current inventory records 1172 changed/new files across
staging and the repository. Empty line-count deltas on archive scripts denote
line-ending conversion. This appendix compares with the export for orchestration
files and with the requested Git base for repository files.

Homebrew installed/confirmed: coreutils 9.12_1, gnu-sed 4.10, findutils 4.11.0,
grep 3.12, gawk 5.4.1, gnu-tar 1.35_1 and Bash 5.3.20. GNU sed/awk/stat resolution
was checked after sourcing env.sh. No sudo or shell-profile edits were used.

## Validation

| Check | Result |
| --- | --- |
| Every copied .mjs | 3924 node --check, zero failures |
| Every copied .sh | 437 Homebrew bash -n, zero failures |
| New Mac regressions | 12 pass, zero fail/skip |
| Final related wrapper + Mac regressions | 105 pass, zero fail/skip |
| Existing orchestration tests | 27 files; 252 pass, 7 fail, 1 skip |
| Final mac-kit focused check | 24 pass, zero fail/skip; CPU leases only |
| Required regression on base | 1 expected failure: old Mac admission invokes PowerShell |
| Six-daemon copied-state pass | depsd/stallwatch/specq/overflow/hostq exit 0; selfcheck exit 1 diagnostic |
| Start/stop dry plans | both exit 0; no live daemons started |
| Required selected repository run | completed, full=no; line below |

`TEST_SELECT pass=452 fail=56 files=47 ms=389331 skip=22`

Selector command: `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 3d0fb211f8d0e0f2a5121a0dc254b96c7aca2e31 --run --concurrency 1 --test-timeout 120000`.
Every long command had an outer timeout. No full game suite or archived game test
suite was run. The 27 files are the existing orchestration tests at the runtime
roots and their box/jobs/tests subdirectories, rather than embedded historical
copies of the application suites.

The first selected run stalled after an existing I1e watchdog fixture used /proc
on macOS and left its fake child/grandchild alive. Both were stopped only after
checking selector ancestry, PID/start identity and the exact MIG1 fixture path;
see selector-owned-cleanup.json. The final selector uses the same narrowly scoped
fixture cleanup monitor, records any such cleanup separately and retains the
original test failure. It does not change the selector or weaken a test.

Final focused wrapper checks resolve the import-binding failures exposed by the
initial selector; all 105 related tests now pass. The raw initial selector line
was `TEST_SELECT pass=410 fail=75 files=45 ms=1134883 skip=22`; it is retained in
test-select-initial.log. Do not interpret any remaining selected failures as
inherited without a matching baseline reproduction. The report makes no blanket
baseline-equivalence or GPU/performance claim.

Existing orchestration failures retained:

- `phaseD/box/overflow.next.test.mjs`: 2 failure(s): Mac flag absent: old and next overflow host decisions match on the same fake queue; actual old and next overflow state functions agree disabled; enabled capabilities stay out of BOX ready pool.
- `phaseD/gpusmoke.test.mjs`: 1 failure(s): máy chủ tĩnh python -I: phục vụ đúng thư mục, tắt sạch.
- `phaseD/jobs/hostq.next.test.mjs`: 1 failure(s): Mac flag absent: old and next hostq produce identical decisions on mixed fake queues.
- `phaseD/ops2.fails-on-base.test.mjs`: 1 failure(s): regression: spec of 12289 bytes cannot be published after SPECCHK.
- `phaseD/stallwatch.next.test.mjs`: 1 failure(s): util line is identical to live when Mac is disabled, and Mac jobs are split out only when enabled.
- `phaseD/tests/specq.test.mjs`: 1 failure(s): parseDraft đọc phụ thuộc + kiểm WAIT_LOG/ARGS trên bản nháp thật G3a, G3g.

Four failures need the absent original OPS2 baseline bundle; the real G3 draft
inputs are absent too. The old OPS2 oversize-spec rejection assertion conflicts
with the supplied live policy (warn and enqueue), so queue policy was preserved.
The 300-parallel-request Python static-server test sees ECONNRESET on this Mac;
its server implementation was preserved and the native listen backlog limit is
128. No privileged OS tuning or assertion relaxation was attempted. This remains
a real Mac verification limitation, not a passing smoke check.

The six one-pass runs copied supplied state JSON and added labeled fixture gates
and queue records. DEPS_OK was emitted for the fixture, overflow reached its dry
take path, and hostq left its job pending without claiming or evaluating shell
code. The verifier blocks remote/provider commands and actual account IO.
selfcheck reports stopped daemons and missing real history/dependency records;
that diagnostic is expected in this isolated copy, and is not a healthy pipeline
certificate. Actual runtime queues, final_gate.log and advreview/state were not
in the supplied export. See dry-once-final/result.json and its individual logs.

An initial CPU lease test attempted the default shared lock namespace and timed
out; the path was being captured too early. The port now honors the per-test lock
root dynamically, and all final lease runs use isolated fixture namespaces. No
real GPU operation or rendering measurement was attempted by MIG1.

## Manual completion and risks

Follow [MIGRATE_MAC.md](../phaseD/MIGRATE_MAC.md) in the repository, or
`phaseD/MIGRATE_MAC.md` in the staging payload. Before cutover the owner must:

1. Stop and checkpoint the laptop orchestration, supply the missing non-secret
   queues/logs/cursors/spec inputs/advreview state and reconcile every running
   job. Restore the original OPS2 baseline/draft artifacts for their checks.
2. Integrate the wrapper changes and install the listed runtime code into the
   final Mac layout while queues remain paused; migrate paths on an isolated
   state copy and preserve log offsets/provenance.
3. Complete Mac Codex/Claude Code logins and separate API/SSH provisioning;
   install locked advreview dependencies; prepare Docker or OrbStack and the
   reviewed images. Container architecture compatibility remains unverified.
4. Resolve the static-server burst failure and remaining selected repository
   gates, rerun verification against the complete state, then use one reviewed
   CPU canary before any GPU, provider or VPS canary. This job did not exercise
   those authenticated paths.

blackidle.ps1, gpuguard.ps1 and stayawake.ps1 are intentionally unported;
caffeinate covers sleep. keywatch is retired and Windows production wrappers
ship_server/ship_ui3 refuse execution. Releases need a separate migration.
Historical one-off scripts retain their existing unquoted-path assumptions;
the requested default Mac roots have no spaces. The shared env bridge itself
is tested with spaces and apostrophes. Archives are not executable install input.

The final report and raw evidence live in the job output directory. Key evidence:
copy-inventory.json, path-migration.json, syntax-results.json,
existing-test-results.json, existing-tests/, mac-final-focused.log,
mackit-final.log, fails-on-base.log, test-select.log, selector-owned-cleanup.json, selector-final-owned-cleanup.json,
dry-once-final/, start-plan.log, stop-plan.log and MIG1_FILE_COUNTS.tsv.

STATUS: NO-GO: missing live migration state and unresolved orchestration/selected checks; owner cutover and authenticated canaries remain pending.
