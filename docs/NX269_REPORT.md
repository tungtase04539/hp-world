# NX269 — one concurrent finish and one completion publication

Base recorded before edits: `5013c60c029de58926e0dfeca14b17b6d8cbb3dd`. Branch: `mac/NX269`.
Implementation commit: `e08bfc9b0dda5428ca0ba6e167ffd6c9ce492bfa`. Final runner SHA-256: `14db9b9b2c3bef0d6cb8ad941d70ee6547fd9dc11833fe831feb5b9fdb1ee9e6`.
Evidence: `/Users/macstudio/hp-world-work/jobs-out/NX269`. This report is copied identically to that directory.

The runner installs one shared flight before calling the finish port. Overlapping callers receive its outcome. A separate frozen submission retains the first request ID and exact event bytes for explicit retries. A finished result remains cached. Run ownership guards prevent retired callbacks and settlement from changing a later run; cleanup clears its disposer before invoking it.

The implementation and focused regressions pass. Required selected validation is incomplete: the canonical selector timed out at 1,800 and 3,600 seconds, and the bounded continuation also timed out. 95 of the original 497 selected files remain unproved. This incomplete gate determines NO-GO.

## TASK and A1–A4

| Item | Result | Evidence |
| --- | --- | --- |
| TASK 1 | PASS: one transport call and publication for overlapping button, key and automatic finish | final.tap, 14/14 |
| TASK 2 | PASS: rejection, synchronous throw and unfinished replies release the flight; retry retains the original bytes and ID; early refusal keeps recording open; completion is cached | final.tap; required-regressions.tap |
| TASK 3 | PASS: late accept/finish effects are suppressed after disposal, repeated/reentrant disposal is idempotent, and both ordinary and preaccepted second runs retain ownership | final.tap |
| TASK 4 | PASS: real createJobHost/definePlugin/createRunner, deferred ports, exact counts, frozen bytes, snapshots, record refusal, 16-bit IDs and fractional times | final.tap; runner_fixture.mjs |
| A1 | PASS: tests written before production; first two overlapping calls on the pinned runner produce 2 requests, expected 1 | a1-production-unchanged.log exit 0; base-red.tap exit 1 |
| A2 | PASS: final new test command exits 0 with no skip/TODO | final.tap, 14 pass / 0 fail |
| A3 explicit regressions | PASS: all four required files, including E10 after new files were indexed | required-regressions.tap, 41 pass / 0 fail |
| A3 selection guard | PASS: valid JSON and full strictly false; no full suite | selection.json; selection-check.log exit 0 |
| A3 canonical run | FAIL: incomplete at both deadlines | selector-initial-timeout.log and selector-run.log, exit 124 |
| A3 continuation | FAIL: all 103 remaining files were included; selector expanded this to 136; execution stopped at nx151_shop_world | selector-resume.log exit 124; final-coverage.json |
| A3 base comparison | PASS for bounded execution; review individual failure identity below | base-selected-summary.json; base-selected-*.jsonl |
| A4 localization | Raw command exits 1 on both base and final; exact JSON equality, 14 inherited findings and zero NX269 delta | i18n.json; base-i18n.json; base-i18n-comparison.json |
| A4 scope, brands and contracts | PASS | audit.log; brands.json; contracts-after.json; diff-*.log; untracked.log |

A1 captured 3 passing and 9 failing cases before production edits. The final 14-case test file was also replayed on the pinned production runner: 3 pass / 11 fail, exit 1, with the same two-request witness. Setup/import failures, skips, TODOs and timeouts were not used as the red witness.

## Commands and exits

All long commands used the supplied deadline wrapper in the evidence directory. Exact argv, deadlines and exits are retained in `command-index.json` and the per-command metadata. The .tap files contain the host default spec output captured from stdout and stderr.

| Command | Deadline | Exit | Evidence |
| --- | --- | --- | --- |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 tests/v2/nx269_runner_finish_flight.test.mjs` on unchanged base | 900 s | 1 | base-red.tap |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 tests/v2/nx269_runner_finish_flight.test.mjs` on final source | 900 s | 0 | final.tap |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 tests/v2/g2_client.test.mjs tests/v2/nx60_jobs_accept_retry.test.mjs tests/v2/i1f_followup.test.mjs tests/e10_hermetic_census.test.mjs` | 1,200 s | 0 | required-regressions.tap |
| `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 5013c60c029de58926e0dfeca14b17b6d8cbb3dd --json --no-cache` | 180 s | 0 | selection.json |
| Strict JSON check: `if(x.full!==false)throw Error("selection_refused")` | 30 s | 0 | selection-check.log |
| `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 5013c60c029de58926e0dfeca14b17b6d8cbb3dd --run --no-cache` | 1,800 s | 124 | selector-initial-timeout.log |
| `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 5013c60c029de58926e0dfeca14b17b6d8cbb3dd --run --no-cache` | 3,600 s | 124 | selector-run.log |
| `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 5013c60c029de58926e0dfeca14b17b6d8cbb3dd --files-from /Users/macstudio/hp-world-work/jobs-out/NX269/remaining-tests.txt --run --no-cache` | 1,800 s | 124 | selector-resume.log |
| `node tools/check_i18n_js.mjs --ci --json` | 180 s | 1 | i18n.json |
| `git diff --check 5013c60c029de58926e0dfeca14b17b6d8cbb3dd` | 60 s | 0 | diff-check.log |
| `git diff --stat 5013c60c029de58926e0dfeca14b17b6d8cbb3dd` | 60 s | 0 | diff-stat.log |
| `git diff --name-only 5013c60c029de58926e0dfeca14b17b6d8cbb3dd` | 60 s | 0 | diff-names.log |
| `git ls-files --others --exclude-standard` | 60 s | 0 | untracked.log |

No final `TEST_SELECT pass=...` line was emitted by any timed-out run. No summary was synthesized. The literal planning lines are:

```text
TEST_SELECT_INFO base=5013c60c029de58926e0dfeca14b17b6d8cbb3dd changed=4 selected=497/1506 full=no graph_ms=1247 parsed=4587 reparsed=4587
TEST_SELECT_INFO base=5013c60c029de58926e0dfeca14b17b6d8cbb3dd changed=4 selected=497/1506 full=no graph_ms=3997 parsed=4587 reparsed=4587
TEST_SELECT_INFO base=files changed=103 selected=136/1506 full=no graph_ms=3958 parsed=4587 reparsed=4587
```

The original selection contained 497 unique files. The four explicit regressions and the new test are included in that selection and are counted once for file coverage. The continuation contained every remaining original file plus dependencies; its source hash remained unchanged. Completed original file coverage is 402/497, with 95 unproved files listed in final-coverage.json.

## Base/env and retained failures

The binding Mac rule applies only where the same failure is proved on the pinned base. Completed exact-file base groups are listed below. Remaining or variable cases are not asserted to have identical base outcomes. These inherited results do not determine the NO-GO status; the incomplete canonical gate does.

| Base group log | Files | Exit | Structured cases |
| --- | --- | --- | --- |
| `base-selected-client.tap` | 8 | 1 | `base-selected-client.jsonl` |
| `base-selected-server.tap` | 3 | 1 | `base-selected-server.jsonl` |
| `base-selected-other.tap` | 4 | 1 | `base-selected-other.jsonl` |

| Read-only file | Base failed cases | Classification |
| --- | --- | --- |
| `server/test/i1a_economy.test.js` | 1 | base/env: named failure reproduced on pinned base |
| `server/test/i1e_internal.test.js` | 1 | base/env: named failure reproduced on pinned base |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 3 | base/env: named failure reproduced on pinned base |
| `tests/i18n/nx131_js_scan.test.mjs` | 1 | base/env: named failure reproduced on pinned base |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | base/env: named failure reproduced on pinned base |
| `tests/pages/build_pages.test.mjs` | 2 | base/env for two publication cases; NX106 variation below |
| `tests/pages/glb_parts.test.mjs` | 1 | base/env: named failure reproduced on pinned base |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 3 | base/env: named failure reproduced on pinned base |
| `tests/v2/g16a_ingestion.test.mjs` | 1 | base/env: named failure reproduced on pinned base |
| `tests/v2/g17b_cups_tab_dom.test.mjs` | 4 | variable snapshot rows; see note below |
| `tests/v2/i1e_activation.test.mjs` | 1 | base/env: named failure reproduced on pinned base |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | base/env: named failure reproduced on pinned base |
| `tests/v2/nx46_so_release_metadata.test.mjs` | 1 | base/env: named failure reproduced on pinned base |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | base/env: named failure reproduced on pinned base |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | 8 | base/env: named failure reproduced on pinned base |

I1e reproduces ENOENT while scanning Linux /proc. Its failed cleanup leaves two timer fixtures alive after the last test body. Only verified fixture commands with this worktree as cwd and matching parentage were stopped; the assertion failures remain recorded. The same procedure was used for the final selection, continuation and base comparison. See cleanup-i1e.json, cleanup-resume-i1e.json and cleanup-base-i1e.json. The old-run fixture scan found no matching leftovers.

G17 flag-off CSS snapshots fail at the same assertion on base, with variable affected rows: base reproduced the night 390 px and both 1280 px rows; the final selected run also failed the 390 px day row. This variation is disclosed rather than treating every row as an identical failure.

The NX106 catalog-batch case at tests/pages/build_pages.test.mjs:960 failed in the continuation but passed in the exact-file base run. It remains an unconfirmed selected-run variation and is not labeled base/env. No read-only asset or fixture code was changed to address it.

The localization command produces identical base/final JSON with 14 pre-existing findings in js/lm/index.js and js/phone/house.js. The shared baseline and scanners are unchanged. Earlier failed iterations are retained: the deferred port timing regression caught by NX60, the synchronous-throw edge regression, and a premature JSON read followed by a completed strict guard. All were corrected before the final focused validations.

## Requires, Provides and scope

| Base source | JS RegExp with m flag | Result |
| --- | --- | --- | --- |
| `js/jobs4/runner.js` | `export function createRunner\b` | PASS |
| `js/jobs4/runner.js` | `submission \?\?= freezeData` | PASS |
| `tests/v2/g2_client.test.mjs` | `freezes request for network retry` | PASS |
| `tools/ci_brand_grep.mjs` | `export function scanBrandText\b` | PASS |
| `tools/ci_brand_grep.mjs` | `export function validateAllowlist\b` | PASS |

Provides `js/jobs4/runner.js :: export function createRunner\b` passes on final source and is exercised by the real-function tests. Existing public methods and the wire shape `{taskId,reqId,events}` remain compatible.

Admission-owned dispatch evidence is quoted with its original provenance: `NOIBO_MERGED G2cFUFU 4a63d95f 18:53` (log:2565) and `NOIBO_MERGED NXOb f3e0d216d 15:07` (log:9734). Both log regexes match. Local merged ancestry and absence of unmerged G2c/NXOb follow-ups were checked against the pinned base. No admission marker or shared log was written.

Only js/jobs4/runner.js, tests/v2/nx269_runner_finish_flight.test.mjs, tests/v2/fixtures/nx269/runner_fixture.mjs and this report changed. Incidentals: none. All 45 planning file:line hits and 179 symbol hits across 27 files are retained and classified in planning-hit-classification.json and symbol-hit-classification.json. Existing tests, source/fixture enumerators and pins remain strict and unchanged.

Changed-file brand scans use scanBrandText with validateAllowlist over the current allowlist: zero unallowed hits. The i18n baseline blob remains `9da0f09cc8e693235fc1c79de08afb88deaf00ee`. No new UI copy, census row, route, event, entitlement, content key or storage schema was added. The new test contains no pinned Git reads, host paths, environment-gated skips or browser. E10 passes.

No server/economy, world/render geometry, assets, Activities, Board v1, fishing/kite holds, owner values/bonuses, voice/coast gates or NX270 camera/budgets changed. Diag, waterbfs and GPU evidence are inapplicable. No GPU or performance claim is made.

## NX269 (2026-11-12)

Keep the immutable request separate from the pending operation. Install the shared promise before invoking a port so synchronous throws and reentrant calls also coalesce. Settle and clean up only the run that created the flight. Clear a disposer before calling it and recheck ownership after callbacks.

STATUS: NO-GO: required selected validation timed out; 95 original selected files remain unproved
