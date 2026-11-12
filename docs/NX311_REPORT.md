# NX311 — coherent admin quest metrics snapshot

Daily metrics now use one REPEATABLE READ, READ ONLY transaction. History uses one
transaction for every requested day. Validation precedes database work; all eight
aggregates use the private reader's q. Existing JSON and gameplay behavior remain
unchanged.

## Source and inputs (A0)

Assigned branch: `mac/NX311`. Pinned base and original HEAD:
`8b0582a2dd42baa7c1a55cef11fee1535734f31a`. Every base comparison uses this commit;
the attachment's older historical reference and the local noibo ref are not targets.

| Item | SHA-256 |
| --- | --- |
| Supplied archive | `6c286e22c694bff5bebc36da1411a3d8c295738b969afb35ee6d405eb16a3f5b` |
| Original metrics source | `e88beb8aaca0b33fecca9fb323bd281fd050a7bde676c325493f625590d48972` |
| Final metrics source | `9b05896dd940160c6d5672ea46760aad89adb7452dad58f71dbda01488dac511` |
| Original four-test red witness | `608e795d00801d729ed93d9723f70a531d832f3904359a9131916a3c7e3b7b18` |
| Final new test file | `7f01e469d8ecec6d77966fae36c73208f8dfbd49cd1acfa4eac96d062132a1d9` |

Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NX311` (`OUT` below).
Staging verified the adjacent archive checksum, inspected every member, rejected
absolute/traversal/backslash/link/special entries before extraction, and copied only
regular files/directories under OUT within the 60-second staging limit. There was
no evidence archive to unpack. `input-staging.json` records all entries and the base.
`inputs.log` confirms all five manifest hashes; the actual original source matches
the supplied witness hash. `facts.md` and `references.json` were read before source
changes. `CLAUDE.md` and the relevant metrics/transaction notes in `KNOWLEDGE.md`
were read and remain unchanged.

`REQUIRES_OK NX311 5` passed before edits. The package lists no dependencies or
merge-evidence files and specifies no additional owner/gate checks. Trusted upstream
DEPS_OK admission is not synthesized or reissued here; no local admission mark is
claimed. Input and source witnesses are valid.

## Implementation and TASK controls (A1–A2)

Only `server/src/api/quest3_metrics.js` changes production behavior. The exported
daily/history signatures stay intact. `validateMetricsDay` retains the original
date validation. Each public read enters db.tx and awaits its first SQL:
`SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY`.
`readDailyMetrics(q, day)` receives no pool/db and issues all eight reads through q.
History validates days and day first, calls the private reader without nested
transactions, and reverses its bounded 1..31-day array into chronological order.
No transaction spans HTTP, timers, provider work or unrelated asynchronous work.
The existing pool/background transaction interfaces are unchanged.

`source-audit.json` compares the entire original aggregate reader body with the
new body after substituting only db.query/one receivers with q.query/one. They are
byte-identical. The purge/register suffix is also byte-identical. Thus all SQL
filters/order, formulas, fields, Vietnam day-end reconstruction, anonymous-only
response, inclusive 20..30-minute definition, admin auth/route and six-hour/180-day
purge behavior are preserved. No new table, API field, cache, lock, gameplay write,
route, opcode, event, entitlement, content or owner flag is introduced.

The first test file was written and run against unchanged production before the
implementation. Its explicit deferred barrier publishes a new committed version
between pool reads. All eight observed aggregate values must remain from the first
version, for daily output and the entire three-day history. Separate switches after
aggregate 1 and aggregate 8 detect both within-day and between-day mixing. An
independent clock switch requires tutorial steps/skips/stuck state to retain one
SQL-now cutoff. There is no scheduler race or performance threshold.

`base-red.tap`: exit 1, 0 passed / 4 failed / 0 skipped / 0 TODO. Every failure is the
documented observed-data coherence assertion, including the historical cutoff;
there is no import, setup, dependency or timeout failure. `base-red-hashes.txt`
pins the unchanged source and initial test. `source-audit.json` verifies that the
original witness text, preserved as `base-red-witness.js`, still has exactly that
hash after adding imports and controls. Its four assertions are unchanged.

`final.tap`: exit 0, 12 passed / 0 failed / 0 skipped / 0 TODO on the final source.
The additional controls cover:

- A controlled pg-shaped client through the real runTx API: exactly one checkout,
  BEGIN, first SET TRANSACTION, only reads, COMMIT and release. Daily query failure,
  a failure on query 12 of history, and failed SET cause ROLLBACK, no partial result
  or COMMIT, and listener/client cleanup. This is a controlled adapter, not live
  PostgreSQL concurrency evidence.
- Invalid dates and invalid day counts perform zero SQL and zero checkouts; leap
  day, default seven days, maximum 31 days/248 aggregate reads and chronological
  dates retain the existing behavior.
- Real in-memory PGlite with all migrations: eight self-made account/onboarding
  histories, eight contracts, twelve economy rows and seventeen stamps. Both daily
  dates and two-day history match the complete expected JSON. Fixtures cover VN
  midnight's strict history boundary, exact 24-hour stuck state, skip bits 2/3/13,
  legacy entry, 20/25/30-minute completions, excluded 19:59/30:01 and skipped runs,
  first-job tie ordering, income/expense/grant/refund distinctions and passports.
- Real transaction probes observe repeatable-read isolation, read-only mode and a
  fixed SQL now() throughout each read. Every migrated public base table is imaged
  before/after all reads and remains identical. A later-day division-by-zero SQL
  error rolls back and leaves PGlite usable with identical tables. Purge separately
  removes April 26 while retaining the exact April 27 180-day boundary.
- service.read, its default VN day, string days, the registered admin handler and
  managed timer retain their behavior. Invalid service/route inputs start no tx.
  PGlite closes in finally; model barriers release in finally; these new tests start
  no child process, server or external stream.

## Required regressions and selected tests (A3–A4)

All commands run from the assigned checkout with JOB_DEADLINE_MS capped by the
190-minute job deadline and `dl` defined using the supplied deadline.mjs.

| Command | Exit / evidence |
| --- | --- |
| `dl 60 node "$INPUT/verify.mjs" inputs` | 0; INPUTS_OK NX311 5; inputs.log |
| `dl 120 node "$INPUT/verify.mjs" requires "$BASE"` | 0; REQUIRES_OK NX311 5; requires-initial.log |
| `dl 900 node --test --test-concurrency=1 --test-timeout=600000 server/test/nx311_metrics_snapshot.test.js` before implementation | 1; expected four behavioral failures; base-red.tap |
| Same command on final production | 0; 12/0/0/0 passed/failed/skipped/TODO; final.tap |
| `dl 1800 node "$INPUT/verify.mjs" regressions` | 0; regressions.log |
| `dl 180 node "$WORK_ROOT/box-attach/primer/test_select.mjs" --base 8b0582a2dd42baa7c1a55cef11fee1535734f31a --json --no-cache` | 0; selection.json, full=false, 199/1526 files |
| `dl 30 node --input-type=module -e 'import fs from "node:fs"; const j=JSON.parse(fs.readFileSync(process.env.OUT+"/selection.json","utf8")); if(j.full!==false)throw Error("full_suite_forbidden");'` | 0; full-suite guard passed before --run |
| `dl 1800 node "$WORK_ROOT/box-attach/primer/test_select.mjs" --base 8b0582a2dd42baa7c1a55cef11fee1535734f31a --run --no-cache` | 124 at its 1800-second deadline; selected-attempt1.log / .exit |
| `dl 1800 node "$WORK_ROOT/box-attach/primer/test_select.mjs" --base 8b0582a2dd42baa7c1a55cef11fee1535734f31a --run --no-cache --concurrency 2` | 1; completed all 199 files; selected.log |
| Exact NX112 two-case rerun after committing code, using node --test with concurrency 2 and a 600000 ms test timeout | 0; 2 passed / 0 failed / 0 skipped / 0 TODO; cohort-after-commit.log |

A3 ran both enumerated paths unchanged: `server/test/quest3_metrics.test.js` 4/4,
`tests/tools/script_hygiene.test.mjs` 87/87; zero failures/skips/TODO. The existing
full admin HTTP regression verifies bearer/cookie authorization and unauthenticated,
invalid-auth, foreign-origin and invalid-input rejection. The consumer
`tools/qa/c1b/browser_online_full.mjs` was parsed with node --check only and never
executed. `REGRESSIONS_OK NX311 tests=2 syntax=1` is recorded.

The selected run includes the new test and retains every selected file. No full
suite, --full, package installation or test weakening is used. Initial preflight
without the report selected 198 files; final three-file scope selects 199. The
exact default-concurrency invocation reached its 30-minute limit in the existing
nx111_social fixture before a final summary. Its complete raw log is retained.
The bounded rerun uses the selector's supported concurrency of 2; an explicit guard
compares the complete selected-path arrays and confirms identical coverage and
full=false. The known Linux-only failed fixture is cleaned promptly with the same
per-PID ancestry/cwd checks, without suppressing its failure. No selected file is
removed and no result is manufactured for the incomplete first attempt.

The completed selector reported 1659 passed, 11 failed and 6 inherited skips. All
12 new snapshot tests passed within that run. Nine failures have identical
normalized assertion bodies on the pinned base; two Git-state failures were
resolved and passed in an unchanged exact-case rerun after committing the code.

| Exact bounded base-control command (from base checkout root, except server cases) | Exit / counts |
| --- | --- |
| `dl 300 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=180000 --test-name-pattern='^(G16a generator: all182 exact outputs reproducible with ICN1,196 symbols,198 IDs and0 gaps\|I1e smoke timeout cleans a real detached grandchild before returning\|NX46 portable ICN1-complete generation is deterministic and matches all 182 current outputs)$' tests/v2/g16a_ingestion.test.mjs tests/v2/i1e_activation.test.mjs tests/v2/nx46_so_release_metadata.test.mjs` | 1; 0 passed / 3 failed; base-v2-controls.log |
| `dl 450 node --test --test-concurrency=1 --test-timeout=360000 --test-name-pattern='^(kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD\|deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản)$' tests/pages/build_pages.test.mjs` | 1; 0 passed / 2 failed; base-pages-controls.log |
| `dl 180 node --test --test-concurrency=1 --test-timeout=120000 --test-name-pattern='^I1e rejected options and startup timeout leave no generated fixture or child$' test/i1e_internal.test.js` (server cwd) | 1; 0 passed / 1 failed; base-server-controls.log |
| `dl 900 node --test --test-concurrency=2 --test-timeout=600000 --test-name-pattern='^(NX112: real minor/adult cohort proves XP intervals, equal nonzero wages, limit, replay and midnight\|NX112: the real capture rejects an inconsistent committed balance and retains failed reconciliation rows\|NX140 observes a swallowed synchronous handler throw\|NX140 observes an asynchronous handler rejection\|NX140 seeded valid sequences preserve policies, canary and cleaned memory)$' test/nx112_u18_cohort.test.js test/nx140_gateway_seq_fuzz.test.js` (server cwd) | 1; 2 passed / 3 failed; base-cohort-gateway-controls.log |

No base control skipped or used TODO. The table's escaped pipes are Markdown
formatting; the actual regex arguments use plain alternation pipes, as recorded in
self_review.md. Selected base/env findings:

| Exact test | Identical pinned-base finding | Evidence |
| --- | --- | --- |
| G16a generator: all182 exact outputs reproducible with ICN1,196 symbols,198 IDs and0 gaps | Assertion false for content/v2/so16/art.json | selected.log; base-v2-controls.log |
| NX46 portable ICN1-complete generation is deterministic and matches all 182 current outputs | Same current-output assertion for content/v2/so16/art.json | selected.log; base-v2-controls.log |
| I1e smoke timeout cleans a real detached grandchild before returning | ENOENT scandir /proc | selected.log; base-v2-controls.log |
| kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD | Same source-context/build-reference errors | selected.log; base-pages-controls.log |
| deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản | Same build refusals and status 1 versus expected 2; stub-only dry run | selected.log; base-pages-controls.log |
| I1e rejected options and startup timeout leave no generated fixture or child | ENOENT open /proc/self/task/PID/children | selected.log; base-server-controls.log |
| NX140 observes a swallowed synchronous handler throw | Same false versus true assertion | selected.log; base-cohort-gateway-controls.log |
| NX140 observes an asynchronous handler rejection | Same false versus true assertion | selected.log; base-cohort-gateway-controls.log |
| NX140 seeded valid sequences preserve policies, canary and cleaned memory | Same child-rss-ceiling/resource-baseline failure on arm64 | selected.log; base-cohort-gateway-controls.log |

These are base/env under the Mac test rule; the generated-output cause is not
inferred. Bounded exact-name/path comparisons run on a clean detached checkout of
the pinned base, with the same v2 register preload. `base-early-controls.log` also
records an earlier two-test comparison without that preload; the matching-preload
three-test comparison is authoritative. `base-env-comparison.json` records matching
SHA-256 values for all nine assertion bodies. Normalization removes checkout roots,
Node stack frames, the runtime PID in /proc and the randomized NX140 evidence
directory; assertion values remain intact. No existing test, output pin or fixture
was repaired. The Linux process fixture leaves its child alive after failing;
cleanup signals only explicitly verified descendants of this session's shells
with cwd inside the assigned checkout or OUT. Full PID ancestry/cwd evidence is in
`own-processes-before-cleanup.json`, `owned-fixture-cleanup.json`,
`base-v2-cleanup.json` and `selected-rerun-cleanup.json`. The failed assertions remain
in the raw logs. The completed base build controls are stub-only dry runs, with
no real deployment client or account.

The two NX112 cases initially failed `worktree sources must equal the tracked Git
blobs` (33 versus 0), because the API change was not yet committed. They both pass
after committing the completed code, with no source/test change. Exact recovery
command from server cwd:

```bash
dl 900 node --test --test-concurrency=2 --test-timeout=600000 --test-name-pattern='^(NX112: real minor/adult cohort proves XP intervals, equal nonzero wages, limit, replay and midnight|NX112: the real capture rejects an inconsistent committed balance and retains failed reconciliation rows)$' test/nx112_u18_cohort.test.js
```

`cohort-after-commit.log`: exit 0, 2 passed / 0 failed / 0 skipped / 0 TODO. The final
report amendment leaves all production and test bytes from that code commit intact.
No required failure remains unresolved.

Literal selector output, including both subsequently resolved Git-state failures:

```text
TEST_SELECT pass=1659 fail=11 files=199 ms=1410957 skip=6
```

All six inherited skips remain explicit:

- Attached inputs/recorded CSV hash: R0_OV is not set.
- G5gcFU dispatch source parity: G5G_BASE dispatch checkout is not supplied.
- J2F pg final-account-lock race: requires disposable PostgreSQL; PGlite cannot
  model concurrent row locks.
- D3 disposable-file owner ACL control: platform SKIP on this host.
- Operations parsing in Windows PowerShell 5.1: platform SKIP on this host.
- pg boot/healthz/PING/PONG: TEST_DB_URL is not set.

No new test skips or TODO. The first timed-out attempt is not counted as completed
coverage; selection-rerun-proof.json verifies the complete retry's identical 199
paths and full=false.

## Reference census, scope and final audit (A5)

`reference-audit.json` re-greps all supplied patterns plus validateMetricsDay,
readDailyMetrics and the exact SET TRANSACTION string across tests/, server/test/
and tools/. All 35 individual locations are classified below; comma-separated
line numbers identify each hit separately.

| File and each hit line | Classification / validation |
| --- | --- |
| server/test/quest3_metrics.test.js: 8,19,25,26,39,62,65,69,72,75,98,115 | Read-only regression; A3 exact test, unchanged |
| server/test/fixtures/nx102/routes.json: 2 | Read-only regression; enumeration/hash, unchanged |
| tools/qa/c1b/browser_online_full.mjs: 145 | Read-only regression; syntax only, unchanged |
| server/test/nx311_metrics_snapshot.test.js: 6,139,150,161,198,210,219,228,237,238,241,249,252,258,422,423,424,435,453,465 | Owned regression; new deterministic, controlled-adapter and real PGlite tests |
| server/test/fixtures/v2_migrate_legacy.mjs: 113 | Incidental exact SET string in unrelated migration fixture; read-only/hash, unchanged |

No incidental implementation edit is required. All self-made fixtures are inline
in the new test, with no host path or pinned historical Git command. Existing
source-parser assertions remain untouched. `read-only-audit.json` verifies all
12 read-only policy/regression/census/helper files against baseline hashes,
including nx102_route_census, routes/adapters/gaps, route_census.mjs, shared_codec,
i1_inventory and the incidental migration fixture. No route/census/table changes.

Final A5 commands are `dl 120 node "$INPUT/verify.mjs" requires "$BASE"` and
`dl 180 node "$INPUT/verify.mjs" final "$BASE"`. They pass with
`REQUIRES_OK NX311 5` and `FINAL_OK NX311 changed=3 provides=3 new_brand_hits=0`;
see requires-final.log and final-audit.log. The stat covers exactly the API,
new snapshot test and this report. Scope includes tracked and untracked files;
the route surface is unchanged and the current brand allowlist validates.

Provides behavior is exercised, not accepted from matching text alone:
quest3DailyMetrics returns coherent daily aggregates; quest3MetricsHistory owns
one snapshot for chronological bounded history; REPEATABLE READ is the first
transaction configuration before any aggregate. Real PGlite mode/clock/data checks
and the current pg transaction API controls verify these behaviors.

The report is copied byte-for-byte to OUT/NX311_REPORT.md. The implementation uses
a Vietnamese commit subject with the requested Co-Authored-By trailer on mac/NX311;
the final amendment adds the report only. OUT/self_review.md records the final
commit, clean-tree/source checks and every TASK/A0–A5 result after the amendment.

## Limits

This is local deterministic, adapter and real PGlite evidence. It makes no live
PostgreSQL concurrency, browser, GPU, benchmark, provider, account, deployment or
production-readiness claim. No push, deploy, release, restart, credential access,
dependency install or child agent is used. Linux merge CI owns the full suite.

## NX311 (2026-11-12)

An aggregate dashboard needs both a transaction-wide snapshot and a fixed SQL
clock. A private q-only reader keeps every aggregate on the owned connection,
avoids PGlite's single-connection deadlock and lets history reuse one outer
transaction across all days. A deferred concurrent commit must change observed
data in the old implementation; counting transaction calls alone misses coherence.

STATUS: GO
