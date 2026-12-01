# NX272 report

## NX272 (2026-11-12)

Base and dispatch HEAD: `5751c086cb89c3bd1cdaa054c7762c0a18439341`. Branch: `mac/NX272`.
Validated runtime blob: `5b13a99dee86a258e0221581485dd5aa647d8f50`; SHA-256: `f308c77aa701e14776b2b7a1978867a05ca7c1a6ad8692656d6ae15e73cc4ac5`.
Host: native `darwin/arm64`, Node `24.22.2`. Evidence: `/Users/macstudio/hp-world-work/jobs-out/NX272` (`OUT`). The committed revision is recorded in `OUT/commit.log` and the final `OUT/self_review.md`.

Lesson: view disposal and scene selection have different lifetimes. An acknowledged action can update shared progress while its view remains live. Only the current selection owns messages, chapter notices and focus. A disposed view owns no further work.

The view now retires before DOM removal and presence reset. Retained controls and late continuations cannot revive it or call shared services. Selection generations isolate late errors and notices across show, next-scene and hide. Busy state belongs to a specific operation, so an obsolete finalizer cannot release a newer action. Live refresh still updates shared notebook and entitlement consumers.

| Requirement | Result and proof |
| --- | --- |
| TASK 1: terminal disposal | PASS. Destroy at intent, catalog, notice fetch and JSON boundaries, including rejection, produces no later service, DOM, snapshot or focus work. Retained methods and every existing action entry point are inert. |
| TASK 2: selection lifetime | PASS. Hide, another selection, next scene and re-show of the same scene invalidate prior presentation. Live progress still receives after catalog and shared refresh remains intact; old notices and errors do not cross generations. |
| TASK 3: every await and finalizer | PASS. Guards follow intent, catalog, notice, fetch response, response JSON and Directions import. Rejected paths have no stale presentation effects. Intent and notice parsing tests prove operation-owned busy release. Optional notice failure preserves a successful claim. Hide and destroy are idempotent; a fresh instance immediately reuses the same services. |
| TASK 4: existing contracts | PASS. Real shipped converted quests and actual button nodes exercise online actions, solo rewards/facts, dialogue controls, canonical NPC80 meetings, one-snapshot operations and presence dwell. The source prefix containing bookModel, lockedSentence, chapterUnlockNotice and createStoryBook is byte-identical to base. Required regressions pass. |

A1 was written and executed before production changes. The unchanged pinned base produced **5 pass / 33 fail / 0 skip / 0 TODO**, exit **1**, in `base-red.tap`. The required first witness mounted `v2story.ch4.s05` with a done progress row, invoked its actual Complete scene button with deferred intent, destroyed the view, then resolved the request. The base made a catalog request (`actual 1`, `expected 0`), then received and refreshed. The real global document remained bound to the fixture. This was an assertion failure, with no setup, import, ENOENT, skip or timeout substitute.

A2: the final new suite has **42 pass / 0 fail / 0 skip / 0 TODO**, exit **0**, in `final.tap`. The latest suite was also rerun against pinned production: 7 pass / 35 fail / 0 skip / 0 TODO, exit 1 (`base-latest-new-tests.tap`), with the same required first witness. Production and owned files were restored and hash-checked before the final green run. `base-comparison.json` records the clean base state and restoration.

The test harness is local to the requested test file, uses shipped content, and controls only external qnet, fetch and map ports. It imports no test files as helpers and introduces no broad fixture enumerator. The Directions test runs the actual dynamic import handler against a deferred external map module. No NPC content, source schedules, network API, routes, events, entitlements, content keys or storage schema changed.

A3: the explicit three-file story regression command passed **36 / 36**, exit **0**, in `regressions.tap`. Those files and the new suite also passed in the completed non-server selector groups. File coverage below counts every original selected file once.

The final plan is **491 / 1507 files, `full: false`**. JSON and strict full-selection guards passed. An initial helper-based plan requested the full suite and was refused (guard exit 1, `initial-selection-guard.txt`); the harness was then kept inside the owned test file. The full suite was never run.

The prescribed 1800-second selector attempt exited **124** during Pages; the 3600-second retry exited **124** during the server group. Both attempts are retained in `selector-first-1800.log` and `selector-second-3600.log`. The retry completed all **264 original non-server files**, including the new suite and required regressions.

The exact **227 original server files** were then executed by the unchanged `runTests` export from the supplied selector. Its own `planRuns` contract retained the same server working directory, preload and concurrency. The bounded command was `deadline 3000 node "$OUT/execute_server_group.mjs"`. This continuation exited **1** and emitted the authentic selector line:

```text
TEST_SELECT pass=1839 fail=5 files=227 ms=2434037 skip=4
```

`selection-coverage.json` verifies the exact union **264 + 227 = all 491 original selected files**. No selected file was dropped, replaced or counted twice, and no test threshold changed. The line above describes the 227-file server continuation, rather than an invented aggregate. An unused re-selection plan was stopped before completion because it repeated completed groups and added dependencies; its plan, exit and closure evidence remain in `selection-server.json`, `selector-server-run.log`, `server-reselection-stop.json` and `selector-reselection-ownership.json`. It is not used as coverage evidence.

`selector-run.log` combines only the completed original non-server groups and the completed server continuation. The 33 failed assertions listed below were reproduced in bounded exact-file runs from a clean pinned base and matched by failing assertion and error signature. They are **base/env**, per the host rule. One additional Pages scratch-cleanup assertion from the aggregate run passed on both the standalone base run and the focused final rerun (1/1, exit 0, no skips/TODOs). That transient is retained separately in `final-nx106-catalog.tap` and `base-failure-matches.json`; it is not labeled an identical base failure. No NX272 test failed.

| base/env file | Reproduction | Identical error signature | Evidence |
| --- | --- | --- | --- |
| server/test/i1a_economy.test.js | 1 matching failed assertions; base 6 pass / 1 fail; exit 1 | Error: ENOENT: no such file or directory, mkdtemp '/work/i1a-restart-XXXXXX' | base-i1a_economy.test.js.log |
| server/test/i1e_internal.test.js | 1 matching failed assertions; base 6 pass / 1 fail; exit 1 | Error: ENOENT: no such file or directory, open '/proc/self/task/<tid>/children' | base-i1e_internal.test.js.log |
| server/test/nx140_gateway_seq_fuzz.test.js | 3 matching failed assertions; base 0 pass / 3 fail; exit 1 | AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:; AssertionError [ERR_ASSERTION]: {"failure":"child-rss-ceiling","caseName":"resource-baseline","faults":{"handlerThrows":0,"unhandledRejections":0,"uncaughtExceptions":0,"loggerErrors":0,"markers":[],"records":[]},"child":{"exitCode":1,"signal":null,"timedOut":false,"stdoutBytes":0,"stderrBytes":0,"runtime":{"node":"v24.22.2","arch":"arm64","args":["--expose-gc","--max-old-space-size=128","--max-semi-space-size=4","--v8-pool-size=1","--wasm-num-compilation-tasks=1","--liftoff-only"]}},"evidence":"<tmp>"} | base-nx140_gateway_seq_fuzz.test.js.log |
| tests/i18n/nx131_js_scan.test.mjs | 1 matching failed assertions; base 12 pass / 1 fail; exit 1 | AssertionError [ERR_ASSERTION]: Expected values to be strictly equal: | base-nx131_js_scan.test.mjs.log |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 matching failed assertions; base 2 pass / 4 fail; exit 1 | Error: Supervisor exit 1: Traceback (most recent call last): | base-nx86_mackit_negative_fixture.test.mjs.log |
| tests/pages/build_pages.test.mjs | 2 matching failed assertions; base 32 pass / 2 fail; exit 1 | AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:; AssertionError [ERR_ASSERTION]: | base-build_pages.test.mjs.log |
| tests/pages/glb_parts.test.mjs | 1 matching failed assertions; base 9 pass / 1 fail; exit 1 | AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal: | base-glb_parts.test.mjs.log |
| tests/pages/nx83_release_fixture_lifetime.test.mjs | 3 matching failed assertions; base 1 pass / 3 fail; exit 1 | AssertionError [ERR_ASSERTION]: {; AssertionError [ERR_ASSERTION]: Expected values to be strictly equal: | base-nx83_release_fixture_lifetime.test.mjs.log |
| tests/v2/g16a_ingestion.test.mjs | 1 matching failed assertions; base 2 pass / 1 fail; exit 1 | AssertionError [ERR_ASSERTION]: content/v2/so16/art.json | base-g16a_ingestion.test.mjs.log |
| tests/v2/i1e_activation.test.mjs | 1 matching failed assertions; base 10 pass / 1 fail; exit 1 | Error: ENOENT: no such file or directory, scandir '/proc' | base-i1e_activation.test.mjs.log |
| tests/v2/nx07_migration_scope.test.mjs | 2 matching failed assertions; base 1 pass / 2 fail; exit 1 | Error: NX75 supervisor requires Linux with readable /proc, prctl(PR_SET_CHILD_SUBREAPER), and Python 3 (python3 on PATH); unsupported platform: darwin | base-nx07_migration_scope.test.mjs.log |
| tests/v2/nx46_so_release_metadata.test.mjs | 1 matching failed assertions; base 6 pass / 1 fail; exit 1 | AssertionError [ERR_ASSERTION]: current output: content/v2/so16/art.json | base-nx46_so_release_metadata.test.mjs.log |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 matching failed assertions; base 2 pass / 4 fail; exit 1 | AssertionError [ERR_ASSERTION]: real migration 220 startup must be held; Error: NX75 supervisor requires Linux with readable /proc, prctl(PR_SET_CHILD_SUBREAPER), and Python 3 (python3 on PATH); unsupported platform: darwin | base-nx75_migration_fixture_lifetime.test.mjs.log |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | 8 matching failed assertions; base 0 pass / 8 fail; exit 1 | Error: NX08 session startup failed: {"code":1,"signal":null}; see <tmp> | base-nx76_phone_fixture_ownership.test.mjs.log |

The Linux-only I1e timeout fixture left two interval children active after its failure and after all test bodies completed. Only those owned fixture children were terminated, allowing the file to report its failure and the selector to continue. This cleanup touched only fixture children; the completed run executed all selected files. The same cleanup was applied to its base reproduction. `i1e-owned-cleanup.json`, `second-i1e-owned-cleanup.json`, `i1e-base-owned-cleanup.json`, `first-selector-final-cleanup.json` and `selector-second-ownership.json` and `selector-server-only-ownership.json` retain process ownership and closure evidence. No owned selector descendants remained.

A4: the localization command exited **1** both on base and final, with the **same 14 inherited findings** in `js/lm/index.js` and `js/phone/house.js`. The changed story file retained exactly **33 existing literal/occurrence fingerprints**, with no new findings or growth. `i18n.json`, `i18n-base.raw` and `i18n-comparison.json` retain the comparison. No UI text or localization baseline was added or changed.

Changed-file brand scanning used `scanBrandText(rel,text,validateAllowlist(currentAllowlist))`: **zero unallowed hits** in all three deliverables (`brands.json`). The allowlist and all shared baselines remain unchanged.

Scope is exactly `js/v2/story_book.js`, `tests/v2/nx272_story_view_lifetime.test.mjs` and `docs/NX272_REPORT.md`. Incidentals: **none**. Final diff checking passes; no untracked checkout files remain. All **16 original regression grep hits** were retained unchanged. The final symbol/control/file search retains **213 hits: 191 read-only regressions and 22 owned-test hits**, each classified in `regression-hits-classified.tsv`. No pin was refreshed and no census row was needed.

The six Requires checks were evaluated on base and final with JavaScript `RegExp(pattern, "m")`, and all passed (`contracts.json`):

| File | Regex | Base / final |
| --- | --- | --- |
| js/v2/story_book.js | `export function createV2StoryView\b` | PASS / PASS |
| js/v2/story_book.js | `export function chapterUnlockNotice\b` | PASS / PASS |
| js/v2/story_book.js | `resolveStoryNpcTarget` | PASS / PASS |
| content/v2/story/unlock_copy.json | `"systems"` | PASS / PASS |
| tools/ci_brand_grep.mjs | `export function scanBrandText\b` | PASS / PASS |
| tools/ci_brand_grep.mjs | `export function validateAllowlist\b` | PASS / PASS |

Both Provides pass. All five existing exports and the createV2StoryView public signature remain unchanged. Behavior is proved by the real-view tests and the required story regressions.

Log and pending-FU gates remain admission-owned. Dispatch supplied G18b merge `7262660a` (log 1504), NXIa merge `13897cb14c` (log 9042), and NX181 merge `6ad1f493b` (log 12591). All three are verified ancestors of the pinned base (three exit-0 ancestry checks). This assigned worktree has no raw final_gate log or deps file; none was created and no admission marker was synthesized.

Every long command and child was bounded. In the table, `deadline N ...` expands exactly to `node /Users/macstudio/hp-world-work/jobs-out/NX272/deadline.mjs N ...`; `BASE` is the pinned SHA above.

| Check | Exact command | Exit / result | Evidence under OUT |
| --- | --- | --- | --- |
| A1 | `deadline 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 tests/v2/nx272_story_view_lifetime.test.mjs` | 1 (required red) | base-red.tap |
| A2 | `deadline 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 tests/v2/nx272_story_view_lifetime.test.mjs` | 0; 42/42 | final.tap |
| A3 story | `deadline 1200 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=600000 tests/v2/g18b_book.test.mjs tests/v2/nx42_story_npc_targets.test.mjs tests/v2/nx181_unlock_notice.test.mjs` | 0; 36/36 | regressions.tap; completed selector |
| A3 plan | `deadline 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 5751c086cb89c3bd1cdaa054c7762c0a18439341 --json --no-cache` | 0; full:false | selection.json; selection.stderr |
| A3 guard | `deadline 30 node --input-type=module -e 'import fs from "node:fs";const x=JSON.parse(fs.readFileSync(process.argv[1],"utf8"));if(x.full!==false)throw Error("selection_refused");' "$OUT/selection.json"` | 0 | selection-exact-guard.txt |
| A3 prescribed run | `deadline 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 5751c086cb89c3bd1cdaa054c7762c0a18439341 --run --no-cache` | 124; bounded timeout | selector-first-1800.log |
| A3 longer attempt | `deadline 3600 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 5751c086cb89c3bd1cdaa054c7762c0a18439341 --run --no-cache` | 124; active server group | selector-second-3600.log; selector-second-ownership.json |
| A3 server continuation | `deadline 3000 node "$OUT/execute_server_group.mjs"` | 1 | selector-server-only.log; selection-coverage.json; server-continuation-manifest.json; selector-server-only-ownership.json |
| Base proofs | `deadline 1500 node "$OUT/base_compare.mjs"; deadline 60 node "$OUT/verify_base_matches.mjs"` | 0; exact commands and counts per file in JSON | base-comparison.json; base-failure-matches.json |
| Transient recheck | `deadline 300 node --test --test-concurrency=1 --test-timeout=600000 --test-name-pattern='NX106 catalog batches preserve large blobs, small shared backings and hash/size/missing refusals' tests/pages/build_pages.test.mjs` | 0; 1/1, same test also passes base | final-nx106-catalog.tap; base-build_pages.test.mjs.log |
| A4 localization | `deadline 180 node tools/check_i18n_js.mjs --ci --json` | 1 on base and final; identical inherited ratchet | i18n.json; i18n-base.raw; i18n-comparison.json |
| A4 diff check | `deadline 60 git diff --check "$BASE"` | 0 | diff-check.txt |
| A4 stat | `deadline 60 git diff --stat "$BASE"` | 0 | diff-stat.txt |
| A4 names | `deadline 60 git diff --name-only "$BASE"` | 0; exactly 3 paths | diff-names.txt |
| A4 untracked | `deadline 60 git ls-files --others --exclude-standard` | 0; empty | untracked.txt |
| Contracts / brands / scope / grep | `deadline 180 node "$OUT/audit.mjs"` | 0 | audit-final.log; contracts.json; brands.json; scope.json; regression-hits-classified.tsv |

Final diff statistics:

```text
docs/NX272_REPORT.md                        | 116 ++++++++
 js/v2/story_book.js                         |  97 +++++--
 tests/v2/nx272_story_view_lifetime.test.mjs | 406 ++++++++++++++++++++++++++++
 3 files changed, 595 insertions(+), 24 deletions(-)
```

The deliverable is functional DOM/module work. No world or render geometry changed, so diag, waterbfs and GPU evidence are inapplicable. No GPU or performance claim is made. Installed dependencies only were used. No push, deployment, release, shared-rule/content edit, auth-home access or child agent was used. The lesson is recorded here because KNOWLEDGE.md is read-only for this task.

The identical report is saved to `OUT/NX272_REPORT.md`. The final per-item review, exact commands, exits and evidence references are in `OUT/self_review.md`.

STATUS: GO
