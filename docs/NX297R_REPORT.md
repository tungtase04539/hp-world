# NX297R — request lifecycle integration

Task date: 2026-11-13. Branch: `mac/NX297R`.
BASE: `a64a0a0abf5409e744ad2a46233651d6e1fd9330`.
SRC: `fix/NX297`, resolved to `c4d908953323a84818f259a3016bc8bb16a99f76`.
Merge commit: `10157077b6f2a984c846d68461b6b3db5d536942`.
Evidence uses the job output directory (`E`) and its verified `input` directory (`INPUT`).

Preconditions completed within one minute: clean pinned HEAD on the job branch,
first source hit `fix/NX297` with the exact required commit and `NX297:` subject,
regular-entry tar verification and clean `--no-ff` merge. The attachment SHA-256
is `d3d512cfd643b5de0e1873cc644540b42bc7f942f8a290ae71e77acb72b4742d`.
The shell did not inherit `MAC_ATTACH_DIR`; it was initialized from the explicit
job preamble before the supplied hash/type/extraction command executed. All six
supplied files and manifest hashes pass; no helper or admission log was recreated.
`facts.json` supplies `NOIBO_MERGED NYDeccF 650d82970 00:16` as trusted input.

The merge is clean. NX297's strict lifecycle and per-hop monotonic timestamp
checks are retained without a production follow-up change. Exact raw duplicates
remain deduplicated before validation, with `dataReceived` as the sole byte source.

The previous NX138 fixture recorded a marker response at 10.1 followed by body
timestamp 10, and appended a distinct body chunk at 9.5 after finish at 12.
Exactly two fixture lines now put the marker chunk at 10.15 and splice the body
chunk after the timestamp-9 chunk. Assertions, names, counts, cutoff 10, excluded
marker bytes 777, duplicate count 1, and duplicate-test bytes 435 are unchanged.
The edited NX138 file passes 26/26 against BASE production and merged production.

Failing-first: NX297 against BASE production is 10 pass / 22 fail, exit 1.
The required “NX297 data after finish cannot pass cold-byte accounting” assertion
has actual `true` and expected `false`; no setup/import/timeout failure occurred.
Final: NX297 32/32 and NX138 26/26, zero fail/skip/TODO. NX297 also passes 32/32
with the register import. Production was restored before acceptance checks.

All test commands unset `CHROME_PATH`, `PW_PATH`, `PW_REAL_PATH`, `NODE_OPTIONS`
and use the job-owned `TMPDIR`; `env.txt` records this environment. `dl` below is
`node "$INPUT/deadline.mjs"`. No job preload, reaper or refusal hook is used.

| Gate / command after `dl` | Exit / result | Evidence relative to `E` |
| --- | --- | --- |
| A0: `60 node "$INPUT/audit.mjs" inputs`; `120 node "$INPUT/audit.mjs" contracts "$BASE"` | both 0 | `a0.log` |
| Failing-first: `300 node --test --test-concurrency=1 --test-reporter=tap tests/qa/nx297_request_terminal.test.mjs` against BASE source | 1; 10 pass / 22 fail | `base-red.tap` |
| Base-neutral: same flags on edited `tests/qa/nx138_load_bytes.test.mjs` against BASE source | 0; 26/26 | `base-nx138.tap` |
| A1: same NX297 command against restored merged source | 0; 32/32 | `final.tap` |
| A1: same NX138 command against restored merged source | 0; 26/26 | `final-nx138.tap` |
| New-test import compatibility: same NX297 command with `--import ./tests/net/register.mjs` | 0; 32/32 | `final-with-import.tap` |
| A2: `2400 node "$INPUT/audit.mjs" regressions` | 1; 140 pass, only the permitted NX20 g5b and parent fail | `regressions.tap`, `nx20-attribution.json` |
| A2: `300 node "$INPUT/audit.mjs" references` | 0; 4 files | `references.log` |
| A3 plan: `180 node "$INPUT/test_select.mjs" --base "$BASE" --json --no-cache` | 0; `full=false`, 56/1682 files | `test-select-plan.json` |
| A3 initial: `2700 node "$INPUT/test_select.mjs" --base "$BASE" --run --no-cache --concurrency 1 --test-timeout 900000` | 124 after existing Linux fixture stalls | `test-select.log` |
| A3 retry: `2700 node "$PRIMER/test_select.mjs" --base "$BASE" --run --no-cache --concurrency 1 --test-timeout 900000` | 1; 831 pass, 16 BASE/env failures, 12 inherited skips | `test-select-retry.log`, `test-select-retry-plan.json` |

`PRIMER` denotes the named host primer directory. The literal completed summary is:

```text
TEST_SELECT pass=831 fail=16 files=56 ms=880940 skip=12
```

The A2 NX20 exact-file control runs in the detached pinned-base worktree with
the selector's register import, concurrency 1 and test timeout 900000 ms. It
exits 1 with exactly the same `g5b` normalized message and parent failure. The
geometry mismatch retains `-0.7253087079993067` versus `-0.7253087079993069`.
Classification: **base/env**. E10 and script hygiene pass unchanged, as does all
of NX138. The control command and complete diagnostics are retained under
`base-controls/nx20.*`.

The supplied selector and the named primer selector are byte-identical, SHA-256
`db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`.
Both reviewed plans select the same 56 files with `full=false`. Exactly two
selector `--run` commands were invoked; no full suite ran. The first command hit
its 2700-second outer deadline after the existing watchdog and I1e fixtures had
failed on absent Linux `/proc` and kept their children open. The exact-file BASE
watchdog control also remained open and hit its 960-second bound (exit 124).
Its bounded retry preserves the same three named `/proc` failures after cleanup.

While the first selector was blocked, the other 55 selected files were also
exercised directly with the selector's `planRuns` imports, concurrency 1 and test
timeout 900000 ms. Files behind the blocked I1e fixture were additionally run
individually with 300-second outer bounds; none hit that bound. This extra
execution kept failures intact and did not change selection or any assertion.
Commands, arguments, exits and structured events are in `remaining-selected*`
and `pending-selected*`. The completed direct run has 13 failing assertions,
all reproduced on BASE; the watchdog adds its three reproduced failures.

All selected failure names are paired below. Each pair's full normalized message,
candidate evidence and exact-file control are recorded in
`selected-failure-attribution.json`. The completed raw-selector comparison matches
all 16 assertions by exact name and normalized message, with zero unmatched
failures and zero NX138/NX297 failures (`final-selector-check.log`). Normalization
only removes checkout/temp path differences and recorded duration values; it does
not remove assertion values or diagnostic reasons. Every BASE command, argv,
deadline, exit and log is recorded in `base-controls/results.json`.

| Selected file | Failed test names | Exact-file BASE evidence |
| --- | --- | --- |
| `tests/fix2fu_watchdog.test.mjs` | `FIX2FU external watchdog terminates a blocked child event loop and records a failed partial run`; `FIX2FU idle watchdog also kills owned descendants with separate process groups`; `FIX2FU watchdog preserves the probe exit and summary on normal completion` | `base-controls/fix2fu-retry.tap` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | `NX86 actual original consumer passes inside a three-slot outer environment`; `NX86 supervisor reaps detached descendants and removes owned fixtures on failure`; `NX86 supervisor reaps detached descendants and removes owned fixtures on abort`; `NX86 supervisor reaps detached descendants and removes owned fixtures on deadline` | `base-controls/nx86_mackit_negative_fixture.test-0.tap` |
| `tests/v2/i1e_activation.test.mjs` | `I1e smoke timeout cleans a real detached grandchild before returning` | `base-controls/i1e_activation.test-0.tap` |
| `tests/v2/nx07_migration_scope.test.mjs` | `NX07 migration scope: migration 220 target accepts current catch-up`; `NX07 migration scope: G9r migration 240 target accepts current catch-up` | `base-controls/nx07_migration_scope.test-0.tap` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | `NX75 lifetime: actual NX07 target cancellation drains startup before the next target`; `NX75 lifetime: actual G7 startup cancellation closes the acquired DB before game mode starts`; `NX75 lifetime: acquisition, assertion and cleanup faults retain ownership and rejection`; `NX75 lifetime: parent exit and deadline both reap detached owners before scratch removal` | `base-controls/nx75_migration_fixture_lifetime.test-0.tap` |
| `tests/pages/build_pages.test.mjs` | `kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD`; `deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản` | `base-controls/build_pages.test-0.tap` |

The watchdog and I1e failures have `ENOENT` while reading `/proc`; NX86 reports
the missing `prctl` symbol. NX07 and three NX75 cases reject the unsupported
Darwin supervisor; NX75's startup-held assertion also fails identically on BASE.
Pages reproduces the existing source-context refusals and the stub-only
deployment preflight diagnostic. No source-text gate, build tool, supervisor,
fixture assertion, expected value or test name was changed to handle these.

Native browser tests retained their own environment gates with the required
browser variables unset. No real browser/GPU capture or performance claim was
made. NX297 and NX138 have no skipped cases. Existing skips are retained in the
raw selector output and are not counted as lifecycle coverage.

Process snapshots before and after both selector invocations are retained in
`procs-before.txt` and `procs-after.txt`, with additional snapshots immediately
before manual cleanup of already-failed fixtures. Each signal targeted an exact
new PID only after checking its live ancestry to the owned shell, process start
identity and current cwd inside the checkout or job output. SIGTERM was tried
first; the watchdog's already-failed file required SIGKILL after rechecking those
conditions. The BASE watchdog retry used the same cleanup. The failures remain
failures, and no preload, automatic reaper or runtime refusal hook was injected.
`cleanup-actions.jsonl` and `leftover-processes.txt` contain the decisions and
ancestry chains. Out-of-scope cwd and reparented processes are not signalled.
Two reparented fixture children remained in the final inventory; cleanup refused
them because live ancestry no longer reached the owned shell. No zero-leftover
claim is made. The detached BASE worktree was removed after all controls
(`base-worktree-removal.log`).

`evidence-check.json` proves that production exactly matches the pinned NX297
source and every byte outside `accountLoadEvents` is identical to BASE. The new
test is byte-identical to the pinned NX297 test; assertions were not edited.
The edited fixture's entire valid accounting return value deep-equals BASE,
including cutoff, inventory, types and totals. The original overflow and wrong-hop
negative fixtures still fail with `nonfinite aggregate byte accounting` and
`precedes redirect hop`, respectively. The post-base status retained only the
NX138 edit before the report edits began (`post-base-status.txt`).

Final A4 scope, syntax and changed-file brand checks pass: exactly the five
WRITE_SET files, all three changed `.mjs` files parse, zero brand hits, 60 existing
allowlist entries validate, and `git diff --check "$BASE"` is clean. Evidence:
`scope.log`, `diff-stat.log`, `brands.json`, `brands-syntax.log`, `diff-check.log`.
The required scope and Provides command replaces `audit.mjs final`, whose
WRITE_SET predates the authorized NX138 edits; that obsolete final mode was not
run. The final requirement-by-requirement review is in `self_review.md`.

Incidental: the NX138 file has exactly the two authorized fixture-line edits
(`nx138.diff`); no assertion, expected number, name or test count changed. No
census/registry/snapshot fixture outside WRITE_SET was edited.

The historical NX297 report retains its original outcome; two machine-specific
path strings were replaced by job-directory variables in that archival report.
Production feature work was complete before the T+60 feature stop; later work
only collected regressions, attribution, process evidence and this report.
Only WRITE_SET files were merged/staged on the current job branch. No push,
deployment, release, server restart, install, network fetch or child agent was
used. Existing deployment tests use their local stub and refusal/dry-run paths.
The report in this repository and the job output copy are byte-identical.

## NX297R (2026-11-13)

Positive CDP fixtures must preserve request-local event order when lifecycle
validation becomes stricter. Correct fixture history without changing expected
accounting values, then prove the fixture correction against both BASE and final
production. Strict per-hop ordering is proven only on synthetic CDP here: no real
capture was performed. A real Chrome trace with body-before-response timestamps
would now be rejected and needs separate capture validation.

STATUS: GO
