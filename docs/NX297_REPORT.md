# NX297 — request termination and cold-byte accounting

Task date: 2026-11-12. Branch: `mac/NX297`.
BASE: `fc37caa1416af6a7da853d462802d1da7e5f7213` (HEAD at dispatch; no local branch alias used).
Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NX297` (`OUT`).
Input directory: `$OUT/input` (`INPUT`). All deadline values below are seconds.

The accounting change rejects distinct response/body/terminal events after a hop
has finished, failed or redirected. A private per-row state records the response
phase, terminal state and timestamp high-water mark in input order. Exact raw
duplicates are removed before validation. Worker handoffs require one active,
unambiguous candidate; a terminated candidate cannot acquire a new session alias.
Observed rows, byte totals and reasons remain available for invalid evidence.

The previous code tracked `finished`/`failed` without enforcing transitions and
selected terminated handoff candidates by request ID. It also compared timestamps
only with request start. Redirect responses still reconcile one prior hop, whose
body can precede the implicit response supplied by `redirectResponse`. No ordinary
response repairs body events that preceded response accounting.

The requested integration gate has an incompatible read-only fixture. In
`tests/qa/nx138_load_bytes.test.mjs`, the marker response at 10.1 precedes a marker
body event timestamped 10. Twelve existing positive tests accept this fixture;
strict per-hop monotonic validation must reject it. The duplicate-chunk test at
line 110 also appends a distinct body event timestamped 9.5 after that request's
recorded finish at 12 and expects success. Fixing these assertions requires an
edit outside WRITE_SET. They remain unchanged and are deliverable integration
failures, not base/environment exemptions.

## Evidence and commands

Commands run in the implementation worktree, except the explicit pinned-base
controls, with `set -o pipefail` and the pinned BASE. `D` below means
`node "$INPUT/deadline.mjs"`. The bounded bootstrap
from A0 verified the tar SHA-256 and regular entry types before extraction; it did
not unpack any nested evidence archive. INPUT manifest checks and all three BASE
REQUIRES checks pass (exit 0, `a0-inputs.log`, `a0-contracts.log`). The supplied
`facts.json` records the trusted dependency evidence
`NOIBO_MERGED NYDeccF 650d82970 00:16`; it is input evidence, not a synthesized
admission marker. Admission remains the trusted precheck/final-gate responsibility.
The bootstrap began with `BASE=$(git rev-parse HEAD); export BASE`, native OUT
creation and the exact supplied bounded `node -e` hash/type/extraction command,
using the named MAC_ATTACH tar and `$OUT/input`. Exit 0; the retained
`context.json` and `bootstrap-verification.json` confirm the pinned SHA, matching
tar hash and six regular entries. No account material, network or install was used.

| Gate / exact command after D | Exit / result | Evidence |
| --- | --- | --- |
| A0: `60 node "$INPUT/audit.mjs" inputs` | 0 | `a0-inputs.log` |
| A0: `120 node "$INPUT/audit.mjs" contracts "$BASE"` | 0 | `a0-contracts.log` |
| A1: `300 node --test --test-concurrency=1 tests/qa/nx297_request_terminal.test.mjs` | 1; 10 pass, 22 fail; 0 skip/TODO | `base-red.tap`, `base-red.json` |
| A2: identical new-test command | 0; 32 pass, 0 fail/skip/TODO | `final.tap`, `final.json` |
| Base control: `2400 node "$INPUT/audit.mjs" regressions` before source edits | 1; 140 pass, 2 reported failures | `base-regressions.tap` |
| A2: `2400 node "$INPUT/audit.mjs" regressions` after source edits | 1; 128 pass, 14 reported failures | `regressions.tap` |
| A2: `300 node "$INPUT/audit.mjs" references` | 0; 4 read-only files | `references.log` |
| A3 plan: `180 node "$INPUT/test_select.mjs" --base "$BASE" --json --no-cache` | 0; full=false; 45/1524 files | `test-select-plan.json` |
| A3 run: `1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base "$BASE" --run --no-cache --concurrency 1 --test-timeout 120000` | 1; literal result below | `test-select.log`, `test-select-exit.json` |
| Exact-file base controls: `2400 node "$OUT/run-base-controls.mjs"` | 0 orchestrator; each of 10 test files exits 1; 93 pass / 19 fail / 0 skip/TODO | `base-controls.log`, `base-controls/results.json` |
| A4: `120 node "$INPUT/audit.mjs" final "$BASE"` | 0; scope, syntax and Provides | `final-gate.log` |
| A4: `30 git diff --stat "$BASE"` | 0; exactly 3 WRITE_SET files | `diff-stat.log` |
| Additional API/contract check: `120 node "$OUT/contract-scope-check.mjs"` | 0; 3 REQUIRES / 1 Provides / read-only hashes / full valid result | `contract-scope.json` |
| Extended grep: `120 node "$OUT/impact-audit.mjs"` | 0; 121 queries / 7769 classified hits | `additional-reference-check.log` |
| Changed-file brands: `120 node "$OUT/brand-scope-check.mjs"` | 0; 3 files, 0 hits, 60 validated allow entries | `brands-scope.json` |

The A1 assertion named “NX297 data after finish cannot pass cold-byte accounting”
fails with actual `true`, expected `false`, after appending a distinct completed
request body chunk to the inline original NX138 events. It does not fail setup,
import or timeout. Production source was untouched (`base-source.diff` is empty).
The same test file is used for red and green; both SHA-256 records equal
`8ccba3e644ece85f96c4fd244d811bf25808e7c3248e429c36edc3b960c82863`.
The initial implementation's redirect reconciliation failure was corrected in
production without weakening the test; `first-final.tap` retains that attempt.

The new hermetic test copies synthetic events inline. Its valid control corrects
the marker's timestamp order in its own namespace and verifies unchanged cutoff
10, 385 counted bytes, 942 post-cutoff bytes, 777 excluded marker bytes, all type
totals, and response/finished reconciliation totals. It covers late data after
finish/failure, late responses, both mixed terminal orders, repeated terminals,
backward timestamps, response ordering, redirects, worker ambiguity and clock
handoffs, duplicate raw evidence, distinct valid chunks, partial downloads and
generated URL sentinel/cache accounting. It uses no filesystem/network/browser
operations and does not import another test module.

The base control's two NX20 reported failures are one failing `g5b` subtest and
its parent: both sides produce the same geometry float mismatch, including
`-0.7253087079993067` versus `-0.7253087079993069`. Classification: **base/env**.
E10 passes, and script hygiene passes on both sides. Final classified regressions
add the twelve NX138 assertion failures described above; all are retained.
The classified command was repeated after staging the new test, so E10 and NX20
discover it through the real Git index. Results remain 128 pass / 14 fail /
0 skip/TODO. `pre-stage-regressions.tap` retains the earlier run. The unchanged
NX138 test names/count stay 26; its final result is 14 pass / 12 fail. Script
hygiene passes all 87 cases with zero unallowed or stale rows. E10 passes 3/3,
and NX20 reports only its identical base/environment g5b failure and parent.

## Selector, scope and limits

The staged selector is byte-identical to the named host primer copy (SHA-256
`db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`).
Its initial plan selects 44 of 1524 files with `full: false`; adding the report
produces the reviewed final plan of 45/1524 with `full: false`. No full suite ran.

```text
TEST_SELECT pass=601 fail=31 files=45 ms=656990 skip=10
```

All selected failures are retained below. `selected-failures.json` contains every
one of the 31 exact named assertions, source locations, complete diagnostics and
all ten skip reasons. `selected-control-comparison.json` pairs each of the 19
non-NX138 failures with a pinned-base exact-file run; full diagnostics match after
normalizing only checkout/temp paths and stack frames. Every paired file's exact
Node argv, real loader/cwd, exit and counts are in `base-controls/results.json`.

| Selected file | Failures | Attribution / evidence |
| --- | ---: | --- |
| `tests/qa/nx138_load_bytes.test.mjs` | 12 | New integration failures: strict ordering conflicts with the read-only fixture; BASE is 26/26 green. |
| `tests/net/nx79_road_scope_lifetime.test.mjs` | 1 | base/env: same guarded orphan-cleanup assertion and ancestry refusal on the bounded retry. |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | base/env: same Linux-only supervisor/prctl startup failures. |
| `tests/nx87_overlap_fixture_contract.test.mjs` | 1 | base/env: same native descendant-reaping assertion. |
| `tests/pages/build_pages.test.mjs` | 2 | base/env: same pre-existing build/source-context refusals, including the stub-only deployment preflight fixture. |
| `tests/v2/fixtures/nxjc/rendered.test.mjs` | 2 | base/env under this task's scope guard: same browser-capture refusal before launch; no capture coverage claimed. |
| `tests/v2/g16a_ingestion.test.mjs` | 1 | base/env: same generated `content/v2/so16/art.json` mismatch. |
| `tests/v2/i1e_activation.test.mjs` | 1 | base/env under the scope guard: same unsupported Linux process-owner launch refusal. |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | base/env: same unsupported Darwin supervisor contract. |
| `tests/v2/nx46_so_release_metadata.test.mjs` | 1 | base/env: same generated ICN1 output mismatch. |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | base/env: same Linux supervisor/startup-checkpoint failures. |

NX79's first base control raced with a self-exiting fixture and reported an
already-exited child instead of the ancestry refusal. Both attempts are retained;
the second bounded exact-file command (300 s outer deadline, same loader,
concurrency 1 and 120000 ms test timeout) reproduces the candidate diagnostic.
See `base-controls/01-nx79-retry.tap`, its JSONL/exit record, and
`selected-control-comparison-initial.json`. No source or assertion was changed.
The ten inherited skips are two attachment gates and eight optional Python/image
dependency cases. None supplies NX297 coverage; the new cases execute 32/32 with
zero skips. Existing fixtures and assertions were not weakened.

The selector runs every selected file with concurrency 1 and a per-test timeout
of 120000 ms, under the A3 outer deadline. An external host-only preload
(`$OUT/enforce-job-scope.mjs`) retains the existing compatibility preload and
refuses browser IO/launch, auth-home reads and the known unsafe Linux-only smoke
child launch. Any refusal is a test failure, never a new skip or relaxed assertion.
Before any JavaScript process signal, it verifies PID ancestry and the target cwd
inside the owned worktree/output tree. Temporary directories stay under OUT.
This keeps the selected native-browser cases from violating the no-capture rule;
their enforced scope failures are explicitly retained and do not certify capture.
The deployment preflight case uses its existing local stub and dry-run path;
there was no real deployment, service restart, external request or release.

All production edits stay inside `accountLoadEvents` and its nested private
helpers. The prefix and suffix comparison against BASE verifies every other
function, the main callers, capture CLI, worker lifetimes, cutoff definition,
metadata, baselines and margin remain byte-identical. The top-level return shape
and public signatures are unchanged; lifecycle state is private.
`contract-scope.json` also compares a valid partial transfer's entire returned
object against the BASE implementation: identical result, cutoff 10, 250 bytes
before/equal to cutoff and 900 after it. All four read-only regression files have
identical BASE/final SHA-256 values. All three REQUIRES patterns and the final
Provides pattern match the actual exports; the trusted dependency evidence matches
its required regex without generating an admission log.

The extended literal/symbol search runs `git grep -n -F` on BASE across
`tests/**`, `server/test/**`, `tools/**`. `impact-audit.mjs` saves the exact commands,
exit codes, path/line/source hits and classification to
`additional-reference-classification.json`. Direct API consumers use the named
classified regressions/references checks; unrelated local CDP literals and
fixture helper declarations introduce no additional callers. Supplied references
remain in `input/references.md`. The search includes the additional nested helper,
changed production diagnostic literals, every nonempty new-test string literal,
fixture helper declarations and both new filenames. Binary hits are explicitly
classified without unpacking their contents. No further caller checks are needed
beyond the classified commands and the complete selected set.

Final scope contains only `tools/qa/load_bytes.mjs`,
`tests/qa/nx297_request_terminal.test.mjs`, and this report; no untracked paths or
incidental edits remain. The changed-file scan uses the repository's unchanged
`scanBrandText`/`brandHits` and validated allowlist, with zero findings and no new
exemption. `git diff --check "$BASE"` passes. The pinned detached base-control
worktree is removed after verification. No push/deploy is authorized or performed.
Reports are byte-identical at this path and `$OUT/NX297_REPORT.md`. The own-branch
Vietnamese commit and mandatory final task/A0–A4 checklist are retained in
`commit.json` and `$OUT/self_review.md`; the commit has the required co-author
trailer. Integration remains blocked specifically by the read-only NX138 path,
not by the reproduced base/environment failures.

No world/render changes: diagnostics and GPU evidence are N/A. This is synthetic
recorded-CDP validation only. It establishes neither historical CI root cause,
real network compression, scene speedups nor shipping byte reductions. The
incompatible NX138 assertions require their owner to reconcile test histories
with the new strict lifecycle contract before integration can be approved.

## NX297 (2026-11-12)

For append by the integrator: validate request lifecycle and a per-hop timestamp
high-water mark in recorded order, after exact-event deduplication. A bare request
ID cannot resume a terminated request in a newly attached worker session. Keep
redirect response reconciliation and cutoff bytes independent of terminal totals.
When adding ordering validation, audit positive fixtures for backward timestamps
and body chunks appended after terminal events; read-only contradictory fixtures
are integration blockers, and should not be silently accepted or rewritten.

STATUS: NO-GO: strict lifecycle requirements conflict with read-only NX138 fixture assertions
