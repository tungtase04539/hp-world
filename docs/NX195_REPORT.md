# NX195 script hygiene report

Source base: `28411bc9bc8d6b14d0f7099afba574d743a927f6` (captured before edits; HEAD matched the pinned base).
Branch: `mac/NX195`. Host: native darwin/arm64, Node v24.22.2.
Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NX195`.
Test source SHA-256: `d2beef3bb8703a1996ce2a8b3ae6b4ffd1bd2331d2f823aa81cde407e048e08f`.
Allowlist SHA-256: `9d99f7c5f5728b3e839f59da898e2b354c1fdf66705f9e987165d618182d5d20`.

The new test implements all five hygiene rules, inline positive/negative fixtures,
tracked-file inventory, and exact-line allowlist validation. Existing scripts were
read only. No dependencies were added. No GPU work was needed.

## Validation

All commands ran from `/Users/macstudio/hp-world-work/macq/wt/NX195` with
`OUT=/Users/macstudio/hp-world-work/jobs-out/NX195` and `set -o pipefail`.
Each validation command has an explicit timeout; exits are retained beside logs.

| Acceptance | Command | Exit and evidence |
| --- | --- | --- |
| A1 failing first | `timeout 300 node --test tests/tools/script_hygiene.test.mjs` | Expected 1; `base-red.tap`, `base-red.exit`, `base-red.test.mjs`: 64 tests, 34 pass, 30 fail with no-op rules. Every rule's bad fixtures failed. |
| A1 final | `timeout 300 node --test tests/tools/script_hygiene.test.mjs` | 0; `final.tap`, `final.exit`: 87 pass, 0 fail, 0 skipped. |
| A2 mutations | `timeout 60 node "$OUT/mut/run.mjs"` | 0; `mutation.log`, `mutation.exit`, `mut/results.json`: all five appended bad lines caught at their exact new line. |
| Pinned-base regression | `NX195_REGRESSION_BASE=28411bc9bc8d6b14d0f7099afba574d743a927f6 timeout 60 node --test "$OUT/mut/regression.test.mjs"` | Expected 1; `pinned-base-red.tap`, `pinned-base-red.exit`: five failures because the pinned base has no hygiene guard. This is guard absence, not a claim that a previous implementation misclassified these examples. |
| Same regression on current source | `timeout 60 node --test "$OUT/mut/regression.test.mjs"` | 0; `pinned-base-green.tap`, `pinned-base-green.exit`: five behavior checks pass. |
| Bash fallback branch | `HP_BASH=/bin/bash timeout 300 node --test tests/tools/script_hygiene.test.mjs` | 0; `bash3-skip.tap`, `bash3-skip.exit`: 86 pass, only the real R2 scan skips with `ENV: bash>=4 unavailable (checked /bin/bash)`. All syntax fixtures still run with Bash 3.2.57. |
| A3 selector plan | `timeout 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 28411bc9bc8d6b14d0f7099afba574d743a927f6 --json --no-cache` | 0; `selector.json`, `selector-plan.log`, `selector-plan.exit`: 34/1,415 selected, `full=false`. |
| A3 selected run | `timeout 1200 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 28411bc9bc8d6b14d0f7099afba574d743a927f6 --run --no-cache` | 1; `selector-run.log`, `selector-run.exit`: 436 pass, 18 base/env failures, 12 skipped. The new test passes. |
| Base replay | `timeout 1200 node "$OUT/replay-base.mjs"` | 0; `base-replay.log`, `base-replay.exit`, `base-replay-state.json`, `base-replay-results.json`. |
| Failure comparison | `timeout 30 node "$OUT/compare-base.mjs"` | 0; `base-comparison.log`, `base-comparison.json`, `base-comparison.exit`: 18/18 identical error blocks. |
| A4 contracts, scope, brands | `timeout 30 node "$OUT/verify.mjs"` | 0; `verify.json`, `verify.log`, `verify.exit`, `diff-stat.txt`: six Provides, five mutations, three paths, zero brand findings. |

Literal selector result:

```text
TEST_SELECT pass=436 fail=18 files=34 ms=877355 skip=12
```

The full suite was not run. There are no new failures. To verify the existing
failures, the three untracked deliverables were temporarily held under
`$OUT/baseline-hold/`; HEAD stayed pinned and `git status --porcelain` was empty.
Only the failing named cases were replayed with the same test-loader mode, then
all deliverables were restored in `finally`. All 18 named failures and their
complete error blocks before stack traces match the selected run exactly.
The 12 existing skips cover two missing-data regeneration runs, two optional
attachment gates, and eight checks lacking the Python imaging dependency.
The new test has zero skips in its normal run. No dependency was installed.

| Existing failing file | Cases | Classification and cause |
| --- | ---: | --- |
| `tests/e10_hermetic_census.test.mjs` | 1 | base/env; pre-existing host-path declaration finding in `tests/npc5/nk1b.test.mjs`. |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | base/env; Linux `prctl` is unavailable. |
| `tests/nx87_overlap_fixture_contract.test.mjs` | 5 | base/env; Linux `prctl` is unavailable. |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | base/env; supervisor requires Linux `/proc` and `prctl`. |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | base/env; Linux supervisor prerequisite and consequent startup observation failure. |
| `tests/pages/build_pages.test.mjs` | 2 | base/env; pre-existing source-context refusals in the pinned build; publication CLI is stubbed by the existing test. |

Inline fixture counts (bad/good): R1 4/11, R2 2/2, R3 3/7, R4 15/12,
R5 14/9. All 79 fixtures pass, plus allowlist and real-scan checks for 87 tests.

## Real tracked scan

The inventory comes only from
`git ls-files -z -- phaseD tools mac-kit server/ops advreview`.
No directory traversal or untracked/dependency scan is used by the new test.
The pinned tree contains 1,751 relevant scripts: 469 `.sh`, 27 `.ps1`,
1,247 `.mjs`, eight `.cmd`, and zero `.bat`. The dispatch estimate of
1,242 `.mjs` is five below this rechecked inventory.

| Rule | Files checked | Raw hits | Allowed | Remaining |
| --- | ---: | ---: | ---: | ---: |
| R1 `sh_inline_comment_loop` | 469 | 0 | 0 | 0 |
| R2 `sh_syntax` | 469 | 0 | 0 | 0 |
| R3 `ps_count_unwrapped` | 27 | 0 | 0 | 0 |
| R4 `grep_perl_flag` | 1,743 | 0 | 0 | 0 |
| R5 `bare_wsl_bash` | 35 | 0 | 0 | 0 |

| Directory | `.sh` | `.ps1` | `.mjs` | `.cmd` | Total | R1/R2/R3/R4/R5 hits |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| `phaseD` | 232 | 4 | 83 | 0 | 319 | 0/0/0/0/0 |
| `tools` | 232 | 9 | 1,114 | 0 | 1,355 | 0/0/0/0/0 |
| `mac-kit` | 2 | 0 | 16 | 0 | 18 | 0/0/0/0/0 |
| `server/ops` | 3 | 14 | 25 | 8 | 50 | 0/0/0/0/0 |
| `advreview` | 0 | 0 | 9 | 0 | 9 | 0/0/0/0/0 |

Bash used for the real scan: `/opt/homebrew/bin/bash 5.3.20(1)-release`.
R2 uses at most four child processes, each with a 20-second timeout, and disables
startup files. Real scan runtime: 9,543.99 ms (9.54 seconds); total test-file
runtime: 10,170.28 ms. Both are below 120 seconds. Detailed per-directory rule counts are in the
`SCRIPT_HYGIENE` JSON line in `final.tap`.

Allowlist schema: `script-hygiene-allow/1`; rows: zero; stale rows: zero.
No pre-existing hits needed exemptions. Follow-up script fixes: none found by
these rules. No script was fixed as part of NX195.

The mutation proof copies tracked `mac-kit/setup_mac.sh` and
`tools/qa/d13_memory.ps1` into `$OUT/mut/`; it never executes their bodies.
Only `bash -n` runs on the syntax copy. R1/R2/R4 catch their appended line 130;
R3/R5 catch their appended line 41. The runner reads the test's rule core verbatim
and adds exports only to an in-memory module outside the repository.

## Contracts, scope and limits

The required `parseHostJob` and `scanBrandText` APIs and both `pgrep -P` calls
were verified locally. `phaseD/final_gate.log` is absent in this worktree;
the log-based CIFIX28 admission check belongs to the trusted admission service
specified by the task. No merge marker was created.

Provides verification checks all five required rule names plus the allowlist
schema regex and ties the names to fixture and mutation behavior. The test
exports nothing. CI's existing `extra` group matches the new test path.
Only the three WRITE_SET files are included in the commit. The final commit ID
is retained in `$OUT/commit.txt`; mandatory item-by-item review is in
`$OUT/self_review.md`.

Brand verification uses `scanBrandText` directly for code and JSON, and a quoted
data literal for Markdown, plus `brandHits` over every original file's raw text.
The first helper attempt rejected unquoted Markdown as invalid code
(`verify-preliminary.exit=1`); the input adapter was corrected, and the repeated
check passed (`verify-preliminary2.exit=0`). No repository brand tool was changed.
All six Provides regexes and their behavior pass; no commercial-name findings or
pictographs were introduced. The final scope and brand evidence is in `verify.json`.

R3 deliberately does not infer types for arbitrary `$unknown.Count`, resolve
aliases, recognize dynamic/quoted member names, or decode backtick-split names.
R4 checks literal command strings and argv arrays; computed executables/flags,
concatenated commands, and code nested in template expressions are not evaluated.
Generated scripts in here-documents/strings are outside the literal scan.
R5 recognizes a preceding literal prepend of Git `usr\bin` as the first PATH
entry; it does not prove control flow or model later PATH reassignment.
All unused allowlist rows fail even if R2 is skipped. This run skipped nothing
and has no allowance rows.

## NX195 (2026-11-12)

- Script hygiene needs known-positive fixtures before a clean inventory is
  trusted. Track only the requested paths via NUL-separated Git output.
- Keep loop/conditional comments on their own line and run syntax checks with a
  supported Bash version. The parent-PID option in `pgrep -P` is valid.
- Wrap parenthesized PowerShell query results in `@(...)` before `.Count`.
  Literal launchers should select a full Git Bash path or put Git `usr\bin`
  first on PATH before invoking bare `bash`.
- Exceptions bind rule, path, physical line and NFC/line-ending-normalized
  SHA-256. Moving, editing or removing the matching hit must expose a failure;
  reason text must contain at least 15 characters.

STATUS: GO
