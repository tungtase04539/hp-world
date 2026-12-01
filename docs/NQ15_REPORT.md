# NQ15 — Đồng bộ bảng lời tri ân và tường niên khóa

BASE: `b8577a4fd7a1874b0a563c09aeeef56cfe347047`; branch `mac/NQ15`. Native `darwin/arm64`, Node `v24.22.2`. E: `/Users/macstudio/hp-world-work/jobs-out/NQ15`. No moving base ref was used.

The server API, migration, image whitelist, network method and standalone synchronizer are implemented. The deliverable remains **NO-GO**: the actual NQ13 factory, stores, feeds, open handlers and wall sync argument live in `js/nq/glue/install.js:56–59,85–91,115–116,177–182`, which is outside WRITE_SET and explicitly read-only. No approval to expand that scope has arrived. That file is byte-identical to BASE. Four real integration tests remain red; none is classified as base/env.

A concrete proposed wiring patch is retained at `E/nq13-wiring.patch`. It uses one shared sync facade, merges both stores, filters reads separately from writing rights, queues the newest post during loader startup and disposes the resource. A read-only Node load hook substitutes that candidate for validation only: **44 pass / 0 fail / 0 skip** (`wiring-candidate-final.tap`). The patch is **not applied or committed**; this is not a green result for the delivered branch.

## TASK 1–8

| Item | Result | Implementation / evidence |
| --- | --- | --- |
| 1 | PASS | Migration245 is the first free BASE slot (max244); bigserial public row id, cascading account FK, exact tpl/free and board/wall shapes, cohort ranges, account/surface/client uniqueness, two indexes, RLS and table/sequence PUBLIC revocation. Real SQL constraints and ACL metadata tested. `migration-slot.json`, `final-server.tap`. |
| 2 | PASS | Bearer → account limiter → gateActor → flag runs before POST body parsing. Disabled GET returns enabled:false; POST503 writes no entries. POST burst4, per-VN-day board5/wall1, one transaction locking the account row, idempotent retries before quota. Fresh trust inputs and owner switch fail closed; strict payloads and NQ07 moderation. GET hides hidden rows, filters free by readsFree, caps120/240 and exposes only public fields. Admin extensions retain token, IP/Host, origin and JSON boundaries before the existing catch-all router. |
| 3 | PASS | Config defaultfalse; `.env.example` comment only. Docker copies board rules, the Node-inert NQ20 parser and its wall texture/seed import closure. No rendering function runs on the server. `parse-khoa-node.json`, `server-closure-final.tap`; no container build/deploy claim. |
| 4 | PASS | Four routes in both census modes, bearer/query/template/fixed clientId adapters, inline account limiter source/binding. NQ flag set true only in census fixture boot env. 24/24 NQ probes protected, zero coverage errors/new gaps, gaps.json unchanged. |
| 5 | PASS | One net.nqBoard method: offline makes no fetch, authenticated requests, 8-second timeout, catches access/request/JSON errors. Real method body exercised with its closure dependencies. |
| 6 | PASS | First20 client cases pass: per-surface60s pulls, global disabled10min recheck, error5min backoff, strict remote validation including more than10 malformed rows, viewer filtering, local-ID persistence/deduplication, throwing storage/request paths, pure ordered/deduped/capped merge and no owned timers. |
| 7 | FAIL | Literal default loader and NQ_SYNC_DEFAULT=true are present; opts.loadSync and the kill switch remain. Existing glue treats the returned module namespace as a resource, never calls createNqSync, leaves wall sync:null and only refreshes local feeds on board_post. Board/wall POST and entry/open pulls remain unwired. |
| 8 | PASS for documentation | This report and KNOWLEDGE include the safe runbook and incomplete-wiring limitation. No operational flag/env was changed and no running server was restarted. |

## A0–A6 and exits

`dl` is `node "$E/deadline.mjs"`. Every long command is bounded. All process signals use current verified descendants of this job's launcher plus an owned worktree/E cwd; receipts are in `deadline-signals.jsonl`. No process was selected by port, name, command line or base SHA. Three already-signalled fixture PIDs (14264,53625,73478) were later observed reparented to PID1, so current ancestry no longer authorizes further signals; none was sent after that observation. See owned-live-processes-final.json and owned-orphans.json.

| Gate / command | Exit | Result / evidence |
| --- | --- | --- |
| A0 — git show BASE source contracts, guidance, dependency ancestry | 0 | 13/13 source regexes; actual merged ancestors NQ07/NQ13/NQ20 verified. `requires.json`, `base_merge_proof.log`, `wiring.md`. |
| A1 — pre-edit pinned-base grep of tests/server tests/tools | 0 | 526 hits, one decision per hit. `census.txt`, `census_decisions.json`. |
| A2 — dl900 node --test --test-concurrency=1 server/test/nq15_board.test.js on detached BASE | 1 expected | 0 pass / 1 fail / 27 guarded skips. Exact first failure: `nq board unavailable: 404`; no missing-file import. Final test bytes match the control copy. `base-red-final.tap`. |
| A2 — same final server command | 0 | 28 pass / 0 fail / 0 skip / 0 todo. `final-server.tap`. |
| A2 — dl300 node --test --test-concurrency=1 tests/nq/nq15_sync.test.mjs | 1 | 21 pass / 4 own wiring failures / 0 skip / 0 todo. Plain and --import ./tests/net/register.mjs agree. `final-client.tap`, `final-client-preload.tap`. Guarded BASE:25 skips,0 failures (`base-client-final.tap`). |
| A3 — NX102_EVIDENCE_DIR=E/nx102 dl1500 node --test --test-concurrency=1 server/test/nx102_route_census.test.js | 0 | 16 pass, zero skip/todo; 24 NQ probes protected in both modes. `census-final.tap`, `nx102/test-production-census.json`. |
| A4 server — dl1800 node --test --test-concurrency=1 server/test/{ops_static,core,db,boot,nx169_player_rep,tour_stamps,v2_migrate}.test.js | 0 | 65 pass / 0 fail / 2 existing Docker-dependent skips. `regress-server-final.tap`. |
| A4 client — exact named NQ07/NQ20/NQ13, net, i18n, hermetic, brand, HUD/solo and I1c/I1e list | 0 | 150 pass / 0 fail / 0 skip. `regress-client.tap`. |
| A4 static — dl300 node tools/check_i18n_content.mjs --ci; check_i18n_js.mjs --ci; ci_brand_grep.mjs | 0 each | Content output identical to BASE; 9071 existing JS findings unchanged except six net.js positions +10 lines and one new owner file, zero added findings. Brand CLI and content hits0. `i18n-content.log`, `i18n-js-final.log`, `brand.log`, base controls. |
| A5 — dl180 node MAC_ATTACH/test_select.mjs --base BASE --json --no-cache | 0 | FULL requested solely because adapters.json has51 readers (>40); selectedBeforeFull504. `selection.json`. |
| A5 — bounded per-file fallback execution | 124 first segment; 1 resumed aggregate | Full suite never launched. Original exported selector computes the natural per-file union504/1673; its runTests executes each file with per-file deadlines. Initial2700s segment completed360 files; remaining144 resumed from saved paths without rebuilding or rerunning selection. `selection-per-file.json`, `selector.log`, `selector-resume.log`, `selected-results.json`. |
| A6 — sanitized loopback + scope/text/provides/freeze/whitespace | 0 for authorized work | `http.json`: flagoff rows0, flagon rows5, refusal422, cap409. 21 allowed/incidental paths, no extras; protected files and frozen source hashes preserved; client brand hits0, new NQ text errors0; all7 Provides regexes pass, index behavior fails as above. `scope.json`, `provides.json`, `changed-client-text.json`, `text-base-comparison.json`. |

The git commit bodies do not contain literal NOIBO_MERGED markers. As in the inherited NQ13 workflow, `base_merge_proof.log` reconstructs clearly labelled receipts from actual two-parent merge ancestors and validates the required log regexes. `requires.json` preserves raw-marker absence separately; no external admission log was invented or read.

## Selector, controls and inherited results

`SELECTOR_FULL_SKIPPED`: `server/test/fixtures/nx102/adapters.json được 51 test dùng (> 40)`. Running the requested CLI --run would have executed the prohibited full suite, so the supplied FULL exception is used. The fallback unions the tests selected for every changed file, including the shared fixture's actual51 readers, and separately runs every named regression. Root/net, v2 and server retain serial execution; other/pages fallback workers are bounded to2. No test assertion/checker was changed to accommodate selection.

Literal completed fallback footer (not an unexecuted full-suite CLI claim):

```text
TEST_SELECT pass=5736 fail=39 files=504 ms=3669201 skip=23
```

| Failed selected file | Raw footer failures | Classification |
| --- | --- | --- |
| `server/test/i1a_economy.test.js` | 1 | base/env: reproduced structured controls; details below |
| `server/test/i1e_internal.test.js` | 1 | base/env: reproduced structured controls; details below |
| `server/test/nx111_ride_cadence.test.js` | 1 | Pre-commit source-identity gate |
| `server/test/nx111_social.test.js` | 1 | Pre-commit source-identity gate |
| `server/test/nx112_u18_cohort.test.js` | 2 | Pre-commit source-identity gate |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 1 | Resolved on unchanged focused retry; BASE match not claimed |
| `server/test/nx151_shop_world.test.js` | 1 | Outer deadline interruption; focused retry 6/0/0 |
| `tests/fix2fu_watchdog.test.mjs` | 1 | base/env: reproduced structured controls; details below |
| `tests/nq/nq15_sync.test.mjs` | 4 | Own blocked wiring |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | base/env: reproduced structured controls; details below |
| `tests/pages/build_pages.test.mjs` | 2 | base/env: reproduced structured controls; details below |
| `tests/pages/glb_parts.test.mjs` | 1 | base/env: reproduced structured controls; details below |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 3 | base/env: reproduced structured controls; details below |
| `tests/v2/g5b_integration.test.mjs` | 1 | base/env: reproduced structured controls; details below |
| `tests/v2/i1e_activation.test.mjs` | 1 | base/env: reproduced structured controls; details below |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | base/env: reproduced structured controls; details below |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | base/env: reproduced structured controls; details below |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | 8 | base/env: reproduced structured controls; details below |

The retained raw aggregate includes the initial outer-deadline interruption of nx151; its unchanged focused retry passes6/6 (`candidate-nx151.tap`). NX111 captures require the new API file to exist in HEAD; NX112 requires tracked source bytes to equal HEAD. They therefore reject the required pre-commit server changes. Post-checkpoint focused run: 10 pass / 0 fail / 0 skip (`postcommit-nx112.tap`). Checkpoint: `af1e20bf515b61951debfec62ca4511e96c34d5c`. No source assertion was weakened.

Current structured BASE controls: 33/34 matching failed records, including duplicate NX83 witnesses. `base-comparison.json` retains comparisons and narrowly documented normalization; assertion values, error codes, child exits/signals, issues and lifecycle fields remain intact. Known inherited areas are missing Linux /proc and prctl, missing /opt/box owner fixtures, existing release refusals/receipt lifecycle and old G5b snapshots. NX140 replay/RSS results vary across repeated base/candidate runs. Its selected synchronous replay witness passes unchanged on both a focused BASE retry and candidate retry (candidate-nx140-sync-retry.tap); it is a resolved transient, not a proven byte-identical BASE failure. Detailed raw TAP/JSON receipts are retained. These classifications never hide the four own NQ15 integration failures. selected-failure-map.json explicitly lists any unmatched selected names.

The selected existing E9 real-font atlas test ran headless using its existing software-renderer harness and passed13/13; it is not native GPU or performance evidence. The NX125/NX142 Node lanes passed without their opt-in GPU lanes. Own NQ15 gates and new tests use Node/fake DOM only.

## Scope, Provides and incidental edits

- main.js: exactly one import and one FEATURES row. config.js: one default-false property. route_census.mjs: only the fixture env line. net.js: one10-line method.
- NX102_REPORT adds2 lines. KNOWLEDGE changes5 diff lines in the nq2011 section, within15; no October-dated line is added.
- Incidental `server/test/nx169_player_rep.test.js`: import listMigrations and replace max244 with the actual migration maximum, because245 now exists (4 diff lines).
- Incidental `tests/nq/nq13_integration.test.mjs`: only the new default/loader assertions and fake net stub change (6 diff lines). Total incidental10 diff lines. No assertion outside the explicitly allowed sync/migration census seams changes.
- gaps.json, A3/A4 tests, all other NQ/content/shared code, i18n baselines/scanners and pages manifest are unchanged. `scope.json` verifies this and all18 frozen source/test hashes.
- All7 required Provides regexes pass (`provides.json`); actual installNq factory/feed behavior remains failed. No syntax-only claim is substituted for integration.
- Existing net.js has19 release-text findings, byte-equivalent after the required10-line position shift; all three changed/new NQ modules have0 findings. Raw server/config brand scanning sees the same pre-existing platform-setting token on BASE and candidate; the runtime client scan has0 hits. No checker/allowlist is modified.

## Runbook — owner action only after wiring is completed

1. Authorize and complete the NQ13 glue seam, then require the real client integration gate to reach0 fail/skip/todo. This branch's server flip alone is not sufficient while the glue remains unchanged.
2. On20/11, after the owner's confirmation, set NQ_BOARD_ENABLED=true in the server's operational environment and restart through the normal operator procedure. With a valid eligible bearer, GET /v1/nq/board?surface=board must return enabled:true; verify the wall surface as well.
3. Roll back shared posting by setting NQ_BOARD_ENABLED=false and restarting through the same procedure. Confirm authenticated GET enabled:false and POST503 nq_board_off; local surfaces remain available. The client emergency switch is ?nq2011sync=0. NQ_DEFAULT remains false.

This job performs none of those operational changes. There are no installs, child agents, real accounts, paid API calls, push, deploy, release or operational server restarts. Database concurrency tests use PGlite; SQL FOR UPDATE is present, but no native PostgreSQL concurrent-lock benchmark is claimed.

## NQ15 (2026-11-14)

Re-anchor both symbols and their ownership before wiring. A loader moved into a read-only glue factory cannot be repaired by changing only its root entry. Use the Node-inert NQ20 parser directly and ship its full import closure. Keep writing permission separate from reading permission, and deduplicate the bus/direct wall path by the same local id. Never weaken a guard or edit another owner's source to turn a scope conflict into GO.

STATUS: NO-GO: js/nq/glue/install.js:91,181 is read-only; required NQ13 wiring and four integration cases remain incomplete

## NQ15FU addendum — NQ13 board/wall sync wiring

This addendum supersedes the historical wiring NO-GO above. NQ15FU is based on pinned commit `fcfceecdf2ff6e93d58dfa6e1137716461986da7`, branch `mac/NQ15FU`; evidence is in `/Users/macstudio/hp-world-work/jobs-out/NQ15FU`. Native environment: `darwin/arm64`, Node `v24.22.2` (`environment.json`). The glue is explicitly writable for this follow-up.

`glue/install.js` now creates the synchronizer returned by the default module loader. One shared post/pull facade serves board events and the wall's direct callback, with the existing sync resource deduplicating by local id. The newest pending post per surface is retained while loading. Board lines, wall panels and both UI store views merge local/remote rows and filter free text using `caps.readFree`; composing free text still uses `caps.freeSay`. School entry pulls both surfaces, opening each surface pulls it, and loader completion catches up an entry that happened while loading. Teardown clears queued posts, disposes the live resource and disposes a late loader result. Missing/non-callable `net.nqBoard` and `?nq2011sync=0` prevent loading and requests.

The factory receives the checked network method directly; the existing method uses its network closure. No scanner, baseline, UI copy, exported signature, tab name, Board host API v1, or fishing/kite code changes. Only `js/nq/glue/install.js`, the NQ15 sync test, NQ13 sync-seam assertions, this report and one line in the nq2011 KNOWLEDGE section change (2 diff lines, within 5). Incidental edits: none. Protected source hashes and scope checks are retained in `scope-check.json`.

Validation uses the required command, bounded to 180 seconds: `node --test --test-concurrency=1 tests/nq/nq15_sync.test.mjs tests/nq/nq13_*.test.mjs tests/nq/nq07_board.test.mjs tests/nq/nq20_wall.test.mjs`. Both plain Node and the same command with `--import ./tests/net/register.mjs` pass **115 / 0 fail / 0 skip / 0 todo** (`acceptance-plain.tap`, `acceptance-preload.tap`). The unchanged pinned base runs 107 pass / 4 fail / 0 skip (`base-acceptance.tap`), reproducing the four known wiring failures. Copying only the final two regression test files into a detached pinned-base worktree and selecting `NQ15FU|NQ13 sync respects` yields 1 pass / 4 fail / 0 skip (`base-final-regressions.tap`); those production files remain at the pinned base, and the copied tests are restored afterward. The four failures cover factory creation, queued posting, pulls on opening and permission-aware merged canvas/UI feeds; the late-loader teardown control passes on both sides.

`scanBrandText` on the sole changed JS source reports 0 hits (`brand-scan.json`). `node tools/check_i18n_js.mjs --ci` exits 0 on both base and final source; output is byte-identical, including the inherited 9,071 strict findings in 1,001 owner files (`base-i18n.log`, `final-i18n.log`). Own gates and new tests use Node/fake DOM only. The selector chose 391 of 1,685 files with `full=no`; the full suite was not run. Its existing E9 real-font atlas test ran headless with its existing software harness and passed; this is not a native GPU claim.

The required selector command completed within its 7,200-second bound: `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base fcfceecdf2ff6e93d58dfa6e1137716461986da7 --run` (exit 1 for the inherited failures below). Literal footer from `selector.log`:

```text
TEST_SELECT pass=3894 fail=25 files=391 ms=3614636 skip=16
```

All 25 failed records across 13 files match the pinned-base controls; no new or unclassified failure remains. The completed documentation selects the same 391 files (`selector-final-plan.json`). The 16 selector skips belong to existing tests; both required NQ acceptance modes have zero skips/TODOs.

Pinned-base controls for the selected failures are retained below. `base-comparison.json` preserves raw diagnostic signatures and the comparison result. Repository roots and Node stack frames are normalized. For the two NX83 receipt witnesses only, temporary names use a bijective alias and runtime PID, elapsed time and raw TAP digest are normalized; the server I1e path masks only its runtime thread id. Child exits/signals, assertion values, resource fields and lifecycle results remain intact. These are inherited `base/env` failures, not NQ15FU failures.

| Selected file | Failures | Matching base evidence and reason |
| --- | ---: | --- |
| `tests/fix2fu_watchdog.test.mjs` | 3 | `base-fix2fu-replay.tap`: missing Linux `/proc`. |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | `base-nx86.tap`: Python `prctl` unavailable on Darwin. |
| `tests/ring_a_ne.test.mjs`, `tests/ring_a_sw.test.mjs` | 2 | `base-ring.tap`: identical `material_residency.json` SHA mismatch (`010136ca…` vs pinned `b22d5bcd…`). |
| `tests/v2/i1e_activation.test.mjs` | 1 | `base-i1e-replay.tap`: missing `/proc` in child reaping. |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | `base-nx07.tap`: NX75 supervisor explicitly rejects Darwin. |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | `base-nx75.tap`: same held-startup assertion and three Darwin supervisor refusals. |
| `tests/pages/build_pages.test.mjs` | 2 | `base-pages-build.tap`: same inherited source-text refusal and dry-run exit 1 vs expected 2, using the stub Wrangler. |
| `tests/pages/glb_parts.test.mjs` | 1 | `base-pages-glb.tap`: identical inherited release findings outside NQ15FU. |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 3 | `base-pages-nx83.tap`: same receipt/lifecycle failures, with runtime identities normalized as above. |
| `server/test/i1a_economy.test.js` | 1 | `base-server-i1a.tap`: missing Linux `/work` fixture directory. |
| `server/test/i1e_internal.test.js` | 1 | `base-server-i1e.tap`: missing `/proc/self/task/<runtime-tid>/children`, with only the thread id normalized. |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 1 | `base-server-nx140.tap`: same synchronous-handler `false !== true` assertion on the pinned base and unchanged candidate retry (`candidate-server-nx140-retry.tap`). |

The selected FIX2FU and I1e tests reported their environment failures but retained fixture processes/handles. Only verified descendants of this session, with working directories inside this worktree or E, were signaled so the selector could continue; assertions and failure counts are retained. PID ancestry, working directory and signals are recorded in `owned-process-cleanup.json`, `owned-worker-cleanup.json`, `owned-i1e-selector-cleanup.json` and the two base replay cleanup records. No other job's process was signaled.

A read-only audit after the initial bounded base replays found five lingering fixture PIDs using the base checkout as their working directory (`base-process-audit.log`). Their launching ancestors had already exited, so they were left unsignaled under the MAC host rule requiring ancestry verification before any kill. The final read-only audit finds no process using the base checkout (`base-process-audit-final.log`); no signal was sent to those unverified PIDs.

Runbook remains unchanged: on 20/11 the owner sets `NQ_BOARD_ENABLED=true`, restarts through the normal operator procedure and verifies authenticated GET `enabled:true` for board and wall. To disable, set it back to false, restart and verify GET `enabled:false` plus POST 503 `nq_board_off`. The client emergency switch remains `?nq2011sync=0`. No flag is flipped by this job.

Superseded 13/11 by docs/NQSYNCOFF_REPORT.md: the client default is OFF; on 20/11 the server flip alone does nothing for default boots — follow the NQSYNCOFF 20/11 switch.

STATUS: GO
