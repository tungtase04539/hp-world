# NX169 — Player and zone reputation ledger

Dispatch/source base SHA: `975ce4f8b61f000dd399a3ef0beb45e9f41147d7`. Branch: `mac/NX169`. Final implementation commit is recorded in the evidence `commit-final.sha`; all eight code/test source hashes are in `validated-source-sha256.json`.

Implementation: account/receipt ledger, SUM totals, stored zones verbatim, two transactional Shop4 producers, enabled feature with authenticated read API, one bus schema row.

## Ledger and composition

Migration 244 adds `v2_player_rep_ledger(account_id, receipt_key, lot_id, zone, delta, at)`, primary key `(account_id, receipt_key)`, positive integer CHECK, account CASCADE, RLS and public revocation. Totals and per-zone totals are computed together from one grouped SUM query. There is no maintained balance to drift. Lot ownership changes do not delete account receipts.

The feature provides `playerRep` and binds a lazy dependency scoped to its database, releasing it on stop. The unbound Shop4 dependency performs no reads, writes or emits. The existing shop API and feature adapter stay unchanged. Both producer calls use the shop transaction q and its existing event queue, published only after db.tx resolves. Standalone record callers receive a once-only afterCommit callback and must discard it on rollback, following the existing G16 convention.

GET `/v1/rep/player` uses verified bearer identity, active account, age 16-17/18+, and quest authority/playtime eligibility. It rejects account query overrides, returns private/no-store data, and spends the existing named `platformRead` through `ratelimit.checkHttp` bucket keyed by the verified account. No new rate policy is introduced.

## PROPOSAL mapping for the decision desk

| Proposal | Existing authority | Ledger attribution |
| --- | --- | --- |
| Counter gain | shop_sim.counterShift / shop4 counter lot write | Exactly repDelta(beforeLot, afterLot), receipt shop4_counter:<shiftId> |
| Passive gain | shop_sim.shopIncomeStep / shop4 accrual interval | Exactly the lot delta, including when till room is zero; the existing passive credit key |
| Zone attribution | v2_shop4_lots.zone | Verbatim, including k3 and cho_sat. Whether cho_sat should additionally count toward k3 remains a desk proposal. |

All mapping rows are proposal:true. No new gain constant is introduced. Thresholds are ch6=1000 from content/v2/story/ch6.json and cornerZone=2000 from the task-quoted GDD 2.3 goal 1.

## Contracts and validation

A1: PASS all 13 REQUIRES file expressions and the absent-244 REQUIRES_NOT against git show of the captured source SHA. `contracts.txt` retains every OK result. The dependency-log gate is trusted depsd admission as specified; no admission markers were synthesized. CLAUDE.md and relevant G0/G8/G16 KNOWLEDGE.md guidance were read. KNOWLEDGE.md stays read-only.

A2/A3: the unchanged production run (`base-red.tap`) and pinned-runtime repeat (`base-red-latest.tap`) each exit 1 with 11 explicit missing-ledger/feature/rules assertions, one feature-off pass, and zero setup failures or skips. The restored implementation run (`final.tap`) exits 0: 12 tests pass, zero failures/skips. Tests use createDb/PGlite, all real migrations and real createShop4. Coverage includes three k3 shifts; counter and passive replay; passive NPC deltas with zero till room; release/new holder/reclaim and k2/cho_sat; legal concurrent finishes on two accounts plus concurrent distinct receipts on one account; SUM/SQL constraints/CASCADE; rollback and after-commit event counts; live default injection; auth, private cache and named limiter. Existing one-active-shift-per-account constraints are retained. Feature-off money snapshots are byte-identical (320 bytes; `off-snapshot-comparison.txt`).

The first implementation attempt (`final-first.tap`, exit 1) exposed two test-fixture assumptions: the passive clock was outside open hours, and draining a full burst from a partly spent limiter did not exhaust it. Fixtures were corrected while retaining their assertions; production code did not change. The final 12 cases also pass inside the selector.

All required Shop4 neighbors pass by name in `selector-run.log`: shop4.test.js (6), shop4_boot.test.js (4), shop4_reclaim.test.js (7). Selected NX91 lifecycle/unpaid-customer cases pass. A3 remains FAIL for the two new required bus-contract failures below.

A4: PASS execution/selection scope, FAIL new integration contracts. The exact selector JSON command reports full=false, selected=544/1416. Final JSON after adding the report selects the exact same 544 files, full=false (`selector-final.json`, `selector-coverage.txt`). The exact --run command exits 1 within its 3600-second outer timeout. No full suite was run.

```text
TEST_SELECT pass=5411 fail=53 files=544 ms=3348340 skip=19
```

The pinned-base replay runs only the 20 files that failed that selection, using the selector's group/preload policy. Production bytes were verified against git show before replay and restored exactly afterward (`base-runtime-verified.txt`, `base-restored.json`, `validated-source-sha256.json`). Base replay: exit 1; TEST_SELECT pass=201 fail=37 files=20 ms=755619. Base/env failures below do not determine this status. Known failed I1e /proc fixtures left interval descendants alive; only verified owned fixture children were terminated after all test bodies ended, preserving failures (`selector-owned-cleanup.json`, `base-owned-cleanup.json`).

Post-commit targeted replay exits 1: TEST_SELECT pass=102 fail=2 files=3 ms=154405. Both cohort clean-source checks and both native-origin checks pass. The remaining cup DOM parent/case failures reproduce on pinned base in two focused runs: 390 px night (base-dom-1.tap) and 1280 px night (base-dom-2.tap), with the same flag-off SVG use zero-versus-loaded-dimensions assertion. This is additional base/env evidence (focused-dom-comparison.json). Assertions and UI sources remain unchanged; all deliverable source hashes were restored exactly.

The initial selector contained two cohort failures caused by an uncommitted-source guard; both pass after local commit. The native-origin failures pass on replay. Cup DOM raced external SVG use loading and is reproduced on base as described above. Raw initial results and replays remain retained. Two additional base-only failures (NX106 catalog batch and NX140 synchronous handler observation) are retained in `failure-comparison.json`.

A5: PASS all nine Provides regexes (`provides-check.txt`) and their behavior tests. PASS exact constrained diff: removing two imports, one injected default and two record calls restores shop4.js to pinned source bytes. Removing exactly the requested bus row restores bus_events.js byte-for-byte (`producer-scope-check.txt`). Money, caps, stock, reclaim, occupancy, commands and SHOP_OCCUPANCY_SCHEMA are untouched. Changed-file brand scan exits 0 on all eight source/test/migration files (`brand-changed.log`); `node tools/ci_brand_grep.mjs` exits 0 with 0 hits, 77 allowed and 0 stale (`brand-repo.log`). Final changed-path/stat verification is in `scope-final.txt` and `diff.stat`; exactly nine WRITE_SET files are committed.

Commands (all long runs have outer deadlines; JSON sidecars record exact argv, timeout, exit and elapsed time):

| Command | Result | Evidence |
| --- | --- | --- |
| node --test --test-concurrency=1 --test-timeout=900000 server/test/nx169_player_rep.test.js tests/v2/nx169_player_rep.test.mjs | Base 1; final 0 | base-red.tap, base-red-latest.tap, final.tap and .json sidecars |
| node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 975ce4f8b61f000dd399a3ef0beb45e9f41147d7 --json --no-cache | 0; full=false | selector.json.log and .json sidecar |
| node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 975ce4f8b61f000dd399a3ef0beb45e9f41147d7 --run --no-cache | 1; literal above | selector-run.log and .json sidecar |
| python3 verify_base.py -> bounded new-test and 20-file selected replays | verifier 0; test runs 1/1 | base-runtime-verified.txt, base-red-latest.tap, base-selected-replay.log, base-restored.json |
| node replay_selected.mjs postcommit-files.json | 1; cohort/origin pass, reproduced base/env DOM | postcommit-replay.log and .json sidecar |
| node tools/ci_brand_grep.mjs | 0 | brand-repo.log and .json sidecar |
| node brand_changed.mjs (same scanner on changed paths) | 0 | brand-changed.log and .json sidecar |
| git diff --check; source/Provides/scope checks | 0/PASS | provides-check.txt, producer-scope-check.txt, scope-final.txt |

Local commit uses signing disabled to avoid key access, and hooks disabled to keep execution within the authorized selected checks. No push, deployment, release, package installation, credential or auth-home access or child agent was used.

Runtime: Node v24.22.2, darwin/arm64 (`runtime.json`). Preinstalled dependencies only. Evidence root: /Users/macstudio/hp-world-work/jobs-out/NX169. Functional ledger verification is PGlite/CPU; no GPU/performance claim is made.

New contract failures (all pass on pinned base; no assertions or fixtures outside WRITE_SET were edited):

| File | New failures | Cause |
| --- | --- | --- |
| tests/v2/kf1a_bus.test.mjs | 1 | Closed event catalog requires exactly the prior rows. |
| tests/v2/g0c_bindings.test.mjs | 1 | Required push=account row expands PUSH_KINDS without a fixed wire encoder. |
| server/test/nx102_route_census.test.js | 7 | GET /v1/rep/player is unclassified and has no route/adapter metadata. |
| server/test/rep_feature.test.js | 1 | Snapshot requires exactly the old four rep routes. |

The ten exact failure names and errors, with base evidence, are retained in `failure-comparison.json`. The 35 repeated named base/env failures are:

- base/env: tests/e10_hermetic_census.test.mjs — E10 every pinned Git, host or box input declares its environment contract
- base/env: tests/nx86_mackit_negative_fixture.test.mjs — NX86 actual original consumer passes inside a three-slot outer environment
- base/env: tests/nx86_mackit_negative_fixture.test.mjs — NX86 supervisor reaps detached descendants and removes owned fixtures on failure
- base/env: tests/nx86_mackit_negative_fixture.test.mjs — NX86 supervisor reaps detached descendants and removes owned fixtures on abort
- base/env: tests/nx86_mackit_negative_fixture.test.mjs — NX86 supervisor reaps detached descendants and removes owned fixtures on deadline
- base/env: tests/nx87_overlap_fixture_contract.test.mjs — complete original consumer with absent host archives and unrelated cwd
- base/env: tests/nx87_overlap_fixture_contract.test.mjs — complete original consumer with misleading host archives and unrelated cwd
- base/env: tests/nx87_overlap_fixture_contract.test.mjs — all 32 actual spec mutations fail their relevant original assertion and restore cleanly
- base/env: tests/nx87_overlap_fixture_contract.test.mjs — missing and inherited-missing inputs fail explicitly in the complete original consumer
- base/env: tests/nx87_overlap_fixture_contract.test.mjs — deadline and abort reap owned descendants and close supervisor handles
- base/env: tests/v2/i1e_activation.test.mjs — I1e smoke timeout cleans a real detached grandchild before returning
- base/env: tests/v2/nx07_migration_scope.test.mjs — NX07 migration scope: migration 220 target accepts current catch-up
- base/env: tests/v2/nx07_migration_scope.test.mjs — NX07 migration scope: G9r migration 240 target accepts current catch-up
- base/env: tests/v2/nx75_migration_fixture_lifetime.test.mjs — NX75 lifetime: actual NX07 target cancellation drains startup before the next target
- base/env: tests/v2/nx75_migration_fixture_lifetime.test.mjs — NX75 lifetime: actual G7 startup cancellation closes the acquired DB before game mode starts
- base/env: tests/v2/nx75_migration_fixture_lifetime.test.mjs — NX75 lifetime: acquisition, assertion and cleanup faults retain ownership and rejection
- base/env: tests/v2/nx75_migration_fixture_lifetime.test.mjs — NX75 lifetime: parent exit and deadline both reap detached owners before scratch removal
- base/env: tests/v2/nx76_phone_fixture_ownership.test.mjs — NX76 runChild close waits for delayed descendant checks before releasing the borrowed owner
- base/env: tests/v2/nx76_phone_fixture_ownership.test.mjs — NX76 runChild timeout reaps a TERM-resistant detached descendant
- base/env: tests/v2/nx76_phone_fixture_ownership.test.mjs — NX76 real G8 QueueCard requires the captured readiness account and keeps leave receipt identity
- base/env: tests/v2/nx76_phone_fixture_ownership.test.mjs — NX76 resource cleanup is awaited, idempotent and exposes every body/disposal failure
- base/env: tests/v2/nx76_phone_fixture_ownership.test.mjs — NX76 real authority setup fault is asserted and all owned disposers run
- base/env: tests/v2/nx76_phone_fixture_ownership.test.mjs — NX76 real authority dispose fault is asserted and all owned disposers run
- base/env: tests/v2/nx76_phone_fixture_ownership.test.mjs — NX76 runChild cancellation awaits the resistant detached descendant without timing out
- base/env: tests/v2/nx76_phone_fixture_ownership.test.mjs — NX76 runChild spawn error is bounded and leaves the borrowed owner available
- base/env: tests/pages/build_pages.test.mjs — kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD
- base/env: tests/pages/build_pages.test.mjs — deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản
- base/env: tests/pages/glb_parts.test.mjs — kế hoạch dựng từ HEAD: bản gốc OVERSIZE được phát hành = các phần
- base/env: tests/pages/nx83_release_fixture_lifetime.test.mjs — NX83 complete original consumers retain scratch until delayed Git completion and isolate fixture settings
- base/env: tests/pages/nx83_release_fixture_lifetime.test.mjs — NX83 independent real build outputs clean success, refusal and error siblings
- base/env: tests/pages/nx83_release_fixture_lifetime.test.mjs — NX83 interruption fails the owned child and reaps descendants before scratch deletion
- base/env: test/i1a_economy.test.js — I1a durable reopen across VN midnight preserves fleet remainder, accrual identity and collection replay
- base/env: test/i1e_internal.test.js — I1e rejected options and startup timeout leave no generated fixture or child
- base/env: test/nx140_gateway_seq_fuzz.test.js — NX140 observes an asynchronous handler rejection
- base/env: test/nx140_gateway_seq_fuzz.test.js — NX140 seeded valid sequences preserve policies, canary and cleaned memory

Temporary paths, fixture PIDs and durations are normalized. Two NX83 structured failures have the same file/mode/code/issues; diagnostic timing/PID/scratch values differ. Raw errors remain in failure-comparison.json and both logs.


## Remaining gaps

Ten new integration contract failures remain required blockers. Coordinated work outside WRITE_SET is needed in the bus/protocol wire mapping and closed bus tests; the NX102 routes/adapters metadata; and the old rep route snapshot. Relevant files include js/shared/v2/push_wire.js, js/shared/protocol.js, tests/v2/g0c_bindings.test.mjs, tests/v2/kf1a_bus.test.mjs, server/test/fixtures/nx102/routes.json, server/test/fixtures/nx102/adapters.json and server/test/rep_feature.test.js. The required internal bus fact commits with the producer transaction and emits after commit, but the current default wire adapter drops this new kind until it has an encoder. These contracts were preserved for review. Solo reputation belongs to NX198; story-fact wiring and the display belong to NX200.

## NX169 (2026-11-12)

- Player reputation follows immutable account/receipt history and the shop's computed lot delta. Persist it inside the same q as the money/stock/lot writes, and retain receipt identity across replay.
- Stored shop zones are lower-case k1..k8 or cho_sat. Use an opaque id bus field and preserve the stored zone; deriving a zone from the lot id would incorrectly fold stalls into k3.
- Shop4 already owns a post-commit event queue. Enqueue once per inserted reputation row; standalone callers flush the returned afterCommit callback only after their outer commit succeeds.
- Adding an account-push bus schema expands PUSH_KINDS. Coordinate the wire encoder and closed-catalog assertions under an authorized scope before declaring the change merge-ready.

STATUS: NO-GO: required bus/wire and route census/snapshot contracts need changes outside WRITE_SET
