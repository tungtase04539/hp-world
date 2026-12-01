# NX313 report

Rare-item sync now checks the merged actor gate before authority reads and the producer transaction. Missing/non-callable authority and failed infrastructure reads fail closed with `503 service_unavailable`. Valid but ineligible authority results keep `403 not_eligible`. The HTTP wrapper retains the gate's status, code and extra fields, including Vietnam playtime reset metadata.

## Provenance and admission (A0)

- Implementation checkout: `mac/NX313`; pinned comparison base `4143ff6bf421781a48adf270fba642dfca507283`. The stale local noibo ref was never used as a diff target.
- Run platform: native `darwin/arm64`, Node `v24.22.2`. Work began 2026-11-12 UTC / 2026-11-13 Vietnam time.
- Verified tar SHA-256: `735154fa10ce35706ce44bdf78f60d7e627373a0fe8fbbd283525847cf149c7a`. All members were inspected for absolute/traversal/link/special entries before extraction into the owned output directory. No nested evidence archive was extracted.
- `INPUTS_OK NX313 5`; `REQUIRES_OK NX313 7`. Input hashes are retained in `NX313-in/MANIFEST.json`; staging evidence is `stage.json`.
- The supplied source witness SHA-256 `2e982d6e4757047fb5fbf85bf4760b2cd57ed757d5f93d37e9347575294e685c` matches the production file on the pinned base. The older provenance commit named in facts.md does not replace the pinned base.
- Trusted dispatch owns live `DEPS_OK` admission. The verified bundle records `NOIBO_MERGED NX170FUFU d2de97d8d 15:57` (log line 13470) and `NOIBO_MERGED KF1c e3128b24 03:05` (line 2993); both match the required log patterns. This Mac process does not export `DEPS_OK` and has no local named admission log. No live gate/queue/log was written or synthetic merge mark created. See `admission-evidence.json`.

## Changes and policy boundary

Only `server/src/api/rare_items.js` is changed in production. Its existing eligibility callback calls `gateActor(app, accountId)` on each reconciliation, then validates and calls authority exactly once. The call stays outside q, before the existing producer transaction. Gate errors are outside the authority sanitization catch, so policy status/code/extra survive. Raw authority errors are sanitized. Awaiting reconciliation inside the HTTP try/catch also sanitizes raw SQL failures without exposing SQL codes.

The merged gate's current account row, timed chat ban, default core age policy, public-demo restriction and under-18 daily budget remain intact. The producer's stricter `16-17`/`18+` predicate remains unchanged. Bearer authentication, the catalog account rate/burst bucket, source binding and route surface remain unchanged. No new IP limiter, route, wire event, content key, entitlement, table or reward rule was added. `server/src/game/rare_items.js`, the shared gate and all enumerators remain byte-identical to the pinned base.

The only legacy fixture changes are three service declarations at the two authorized KF1c fixture sites: `chat.isBanned: false` at each site, plus an explicit eligible authority at the second site. Adults get no playtime stub. Removing only these three added lines reconstructs the entire base test file byte-for-byte (`scope-proof.json`). Account seeds, assertions, client behavior and limiter checks are unchanged.

## Behavioral evidence (A1/A2)

Before any production or incidental fixture edit, the new existing-API witnesses ran against the unchanged source with real PGlite/migrations, an active adult, a locally issued/verified token, the existing catalog/tables and a committed qualifying job row. `pre-red-unchanged.log` confirms production and the old KF1c test were unchanged. `base-red.tap` exits 1 with exactly two behavioral assertion failures: missing authority returned 200 instead of 503; an active adult under a real timed chat ban returned 200 instead of 403. No setup/import/dependency failure, timeout, skip or TODO caused this red.

The two witness test bodies are unchanged in the final test (`scope-proof.json` records their hashes). `final.tap` exits 0: **49 pass, 0 fail, 0 cancelled, 0 skip, 0 TODO**. It covers:

- Missing/malformed/invalid bearer tokens before account/service I/O; missing/deleted/banned current account rows despite a previously verified active token; a real timed ban on an active row.
- Core u12 refusal; existing rare-producer refusals for 12-15 and undeclared age; public-demo refusals; eligible `16-17` and adult controls.
- Missing, non-function, throwing/rejecting chat/authority/minor playtime services; failed lookups/account reads; malformed playtime budgets; null/ineligible authority results; raw SQL sanitization.
- Real playtime at 3599 seconds, 3600 seconds and the exact Vietnam midnight reset. The HTTP and direct errors preserve `retryAfterS: 1` and `resetAt: 2026-11-12T17:00:00.000Z`. A new day's grant succeeds once.
- Snapshot equality across all receipt/Sor/economy/source tables and no new collection/rare facts after denied HTTP, direct or bus-triggered reconciliation. Denials that the actor/authority gate handles open no producer transaction.
- Fresh eligibility after prior success, a subsequent ban, authority denial and an age change. A real PGlite authority read plus a held barrier proves account/ban/authority I/O finishes before q.
- Feature-off zero app I/O; exact catalog burst/refill behavior; account-scoped throttling across IPs; token/source ownership; durable real Sor confirmation, timestamps, receipt provenance and replay without duplicate facts.
- A normal V2 discovery boot on ephemeral loopback ports with an actual READY/PONG session, seeded local adult, unchanged real authority/playtime services and real evidence grant/replay. The services are never replaced with fake authority in this boot.

Owned fixture DBs/servers/clients and bus subscriptions close through after/finally hooks. No provider calls, real accounts, browser/GPU or performance certificate is part of these owned witnesses.

Resolved development iterations are retained separately: `matrix-attempt-1.log` exposed frozen-config assignment, receipt-reference shape and a test boot that omitted the resolved V2 config; `controls-debug.log` retained the latter boot timeout. Those harness issues were corrected, both incomplete commands reached their own deadlines, and their owned temporary directories were removed after completion (`owned-test-temp-cleanup.json`). The final complete 49-test run exits naturally with no force-exit option. The initial staging retry used Python-compatible extraction after revalidating all members and the tar hash.

## Required regressions (A3)

All commands use the supplied deadline wrapper and the shared hard job deadline. At repo root:

```sh
dl 900 node --test --test-concurrency=1 --test-timeout=600000 server/test/nx313_rare_gate.test.js
dl 1800 node "$INPUT/verify.mjs" regressions
dl 180 node --test --test-concurrency=1 --test-timeout=120000 server/test/i1b_boot.test.js
```

| Test | Pass | Fail/skip/TODO | Evidence |
| --- | ---: | --- | --- |
| New NX313 regression | 49 | 0/0/0 | final.tap (exit 0) |
| server/test/kf1c_rare.test.js | 41 | 0/0/0 | regressions.log |
| server/test/nx102_route_census.test.js | 11 | 0/0/0 | regressions.log |
| server/test/nx168_authority_context.test.js | 2 | 0/0/0 | regressions.log |
| tests/tools/script_hygiene.test.mjs | 87 | 0/0/0 | regressions.log |
| tests/v2/kf1c_rare.test.mjs | 41 | 0/0/0 | regressions.log |
| server/test/i1b_boot.test.js (read-only) | 2 | 0/0/0 | i1b-boot.log |

`REGRESSIONS_OK NX313 tests=5 syntax=0` (exit 0); A3 totals 182 pass. No syntax-only consumer is declared, and no live/operator tool was invoked as a consumer.

## Route census and gaps

The live NX102 census has 309 routes, 249 adult controls, 1494 probes, zero coverage errors and zero new gaps. The rare sync adult control remains 200. Rare probes remain protected: missing/missing-query/deleted -> 401 unauthorized; banned -> 403 banned; exhausted under-18 -> 403 playtime_over; burst -> 429 rate_limited. All six show no changed effects or image writes. See `rare-census.json` and `test-production-census.json`.

The owned route has zero baseline/current/resolved gap keys and no removed protection. Global census totals are 111 current and 99 resolved baseline gaps; these are the existing read-only ratchet, not 99 changes attributed to NX313. NX211's gaps.json was never regenerated. The NX102 route and adapter fixture hashes remain unchanged, including GET/bearer/catalog limiter. NX168's one ID-only context call and census row remain unchanged and pass the actual audit.

## Selection and inherited results (A4)

The selector JSON has `full=false`, selecting 304/1528 files against the pinned base. `selection-rerun-check.log` verifies the exact same ordered file list on the retry. No selected file was removed, no `--full` flag or full-suite fallback was used.

```sh
dl 180 node "$WORK_ROOT/box-attach/primer/test_select.mjs" --base 4143ff6bf421781a48adf270fba642dfca507283 --json --no-cache
dl 30 node --input-type=module -e 'import fs from "node:fs"; const j=JSON.parse(fs.readFileSync(process.env.OUT+"/selection.json","utf8")); if(j.full!==false)throw Error("full_suite_forbidden");'
dl 1800 node "$WORK_ROOT/box-attach/primer/test_select.mjs" --base 4143ff6bf421781a48adf270fba642dfca507283 --run --no-cache
# Bounded retry of the identical selected set after the first command deadline:
dl 5400 node "$WORK_ROOT/box-attach/primer/test_select.mjs" --base 4143ff6bf421781a48adf270fba642dfca507283 --run --no-cache
```

The required 1800-second attempt exited 124 partway through the server group, with no final summary (`selected.log`). The verified own descendants of the failing Linux-only I1e fixture were cleaned up after its assertions completed; fresh PID ancestry and cwd checks are recorded in `selected-owned-processes.json` / `selected-owned-cleanup.json`, with equivalent records for the retry. No unrelated process was signaled. The complete retry exited 1 with this literal result:

```text
TEST_SELECT pass=2682 fail=14 files=304 ms=2896804 skip=6
```

Every failure is accounted for; no unresolved deliverable failure remains:

| Selected file | Failures | Treatment and exact comparison evidence |
| --- | ---: | --- |
| server/test/i1a_economy.test.js | 1 | base/env: `/work` mkdtemp missing; base-selected-i1a.log, exit 1 |
| server/test/i1e_internal.test.js | 1 | base/env: `/proc/self/task/<pid>/children` missing; base-selected-i1e-internal.log, exit 1 |
| server/test/nx140_gateway_seq_fuzz.test.js | 3 | base/env: replay verification assertions and `child-rss-ceiling` at resource-baseline; base-selected-nx140.log, exit 1 |
| tests/v2/g16a_ingestion.test.mjs | 1 | base/env: existing content/v2/so16/art.json generation mismatch; base-selected-v2.log |
| tests/v2/i1e_activation.test.mjs | 1 | base/env: `/proc` census missing; base-selected-v2.log (bounded exit 124), base-i1e-timeout.log (bounded exit 124). The named error occurs before the command deadline. |
| tests/v2/nx07_migration_scope.test.mjs | 2 | base/env: Linux /proc/subreaper supervisor requirement; base-selected-nx07.log, exit 1 |
| tests/v2/nx46_so_release_metadata.test.mjs | 1 | base/env: same existing art.json generation mismatch; base-selected-nx46.log, exit 1 |
| tests/pages/build_pages.test.mjs | 2 | base/env: existing plan/source-context/missing-reference refusals, including dry-run exit 1 versus expected 2; bounded exact-name comparison in base-selected-pages.log, exit 1 |
| server/test/nx112_u18_cohort.test.js | 2 | Resolved: unchanged test requires production files to equal committed HEAD. candidate-nx112-direct.log confirms that exact precondition failure. Committing the already-tested source fixed the precondition; nx112-post-commit.log exits 0 with 6/6 pass, no skips/TODO. The base file also passes 6/6. No test assertion or source byte was changed for this resolution. |

`base-comparisons.json` records twelve identical substantive error-message fingerprints and the two resolved NX112 cases, with no unmatched failure. Normalization is restricted to repository absolute paths, the process ID in the /proc path, and the NX140 evidence directory. All error codes, assertions, resource-baseline details and other message content remain compared. Base comparisons use a detached disposable checkout of the exact pinned base and preinstalled dependencies, with bounded exact-file/name commands; no base/full-suite fallback was run.

The Mac test rule classifies the twelve identical baseline/platform failures as **base/env**. The GO decision concerns the NX313 deliverable and its new/changed tests. The selected run also passes all NX313 cases. The six inherited skips are retained:

- attached inputs and recorded CSV hash, when explicitly enabled # R0_OV not set
- G5gcFU flag off leaves boot, vehicles, wire and ride source identical to dispatch (when G5G_BASE is supplied) # ENV: supply G5G_BASE dispatch checkout for source parity
- J2F [pg]: a ban committed while the final account lock waits must be observed # requires disposable fixj2 PostgreSQL; PGlite cannot model concurrent row locks
- D3 ACL script restricts only a disposable synthetic file to its current owner # SKIP
- ops scripts parse in Windows PowerShell 5.1 # SKIP
- [pg] boot with DB_URL: migrations, /healthz, PING/PONG # TEST_DB_URL not set (run npm run test:pg)

Owned witnesses, required A3 regressions, I1b and the resolved NX112 run all have zero skips/TODO. Linux CI remains responsible for rerunning the platform-dependent cases after merge.

The code commit is `3d40f13e4ea13535b98d73a6ba7198cdc51d03bc` on `mac/NX313`, with the required Vietnamese subject and coauthor trailer (`code-commit.log`). All production/test source bytes match the earlier green-run hashes. Only the report is committed after the final audit.


Exact bounded base comparisons (cwd `$OUT/base` for root tests; cwd `$OUT/base/server` for server tests):

```sh
# cwd: $OUT/base
dl 180 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=120000 tests/v2/g16a_ingestion.test.mjs tests/v2/i1e_activation.test.mjs
dl 60 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=30000 tests/v2/i1e_activation.test.mjs
dl 120 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=90000 tests/v2/nx07_migration_scope.test.mjs
dl 120 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=90000 tests/v2/nx46_so_release_metadata.test.mjs
dl 360 node --test --test-concurrency=1 --test-timeout=300000 --test-name-pattern '^(kế hoạch dựng từ HEAD: không lỗi|deploy_pages: giữ cổng cấm phát hành)' tests/pages/build_pages.test.mjs
# cwd: $OUT/base/server
dl 120 node --test --test-concurrency=1 --test-timeout=90000 test/i1a_economy.test.js
dl 120 node --test --test-concurrency=1 --test-timeout=90000 test/i1e_internal.test.js
dl 300 node --test --test-concurrency=1 --test-timeout=240000 test/nx140_gateway_seq_fuzz.test.js
dl 600 node --test --test-concurrency=1 --test-timeout=300000 test/nx112_u18_cohort.test.js
# cwd: implementation checkout/server; first diagnostic dirty, then source committed
dl 300 node --test --test-concurrency=1 --test-timeout=240000 test/nx112_u18_cohort.test.js
```

The final command is retained as both `candidate-nx112-direct.log` (4 pass/2 precondition failures, exit 1) and `nx112-post-commit.log` (6 pass/0 fail/0 skip/TODO, exit 0). `post-commit-source-clean.log` is empty, as required by the original source-identity assertion.

## References and incidental edits

The verified references.json was read before implementation searches. All 15 original match records retain their declared treatment:

| Path | Original line(s) | Classification | Validation |
| --- | --- | --- | --- |
| `server/test/fixtures/nx102/adapters.json` | 42 | Read-only regression | read-only enumeration/hash |
| `server/test/fixtures/nx102/routes.json` | 63 | Read-only regression | read-only enumeration/hash |
| `server/test/kf1c_rare.test.js` | 7, 77, 165, 173, 321, 332, 379, 382, 467 | Incidental (only declared fixture lines; assertions stay read-only) | regression command |
| `server/test/nx168_authority_context.test.js` | 36 | Read-only regression | regression command |
| `tests/fixtures/nx167/run74072bc.json` | 66, 67 | Read-only regression | read-only enumeration/hash |
| `tests/v2/kf1c_rare.test.mjs` | 395 | Read-only regression | regression command |

The final re-grep covers the original patterns plus plain `gateActor`, `actor_gate.js` and `service_unavailable`: 100 individual match records across 47 files. Each record and its validation are retained in `references-recheck.json`; every individual match is classified below. No new live/operator consumer or outside-write-set edit is required.

| Pattern | Path:line | Classification |
| --- | --- | --- |
| `api/rare_items\.js` | `server/test/nx168_authority_context.test.js:36` | Read-only regression |
| `api/rare_items\.js` | `server/test/fixtures/nx102/routes.json:63` | Read-only regression |
| `api/rare_items\.js` | `server/test/fixtures/nx102/adapters.json:42` | Read-only regression |
| `rare_items/sync` | `server/test/nx313_rare_gate.test.js:24` | New regression (owned; frozen after green) |
| `rare_items/sync` | `server/test/kf1c_rare.test.js:380` | Incidental (only declared fixture lines; assertions stay read-only) |
| `rare_items/sync` | `server/test/kf1c_rare.test.js:383` | Incidental (only declared fixture lines; assertions stay read-only) |
| `rare_items/sync` | `server/test/fixtures/nx102/routes.json:63` | Read-only regression |
| `rare_items/sync` | `server/test/fixtures/nx102/adapters.json:42` | Read-only regression |
| `rare_items/sync` | `tests/v2/kf1c_rare.test.mjs:395` | Read-only regression |
| `rare_items/sync` | `tests/fixtures/nx167/run74072bc.json:66` | Read-only regression |
| `rare_items/sync` | `tests/fixtures/nx167/run74072bc.json:67` | Read-only regression |
| `eligibility before rare-item transaction` | `server/test/nx168_authority_context.test.js:36` | Read-only regression |
| `createRareItems` | `server/test/kf1c_rare.test.js:7` | Incidental (only declared fixture lines; assertions stay read-only) |
| `createRareItems` | `server/test/kf1c_rare.test.js:77` | Incidental (only declared fixture lines; assertions stay read-only) |
| `createRareItems` | `server/test/kf1c_rare.test.js:165` | Incidental (only declared fixture lines; assertions stay read-only) |
| `createRareItems` | `server/test/kf1c_rare.test.js:173` | Incidental (only declared fixture lines; assertions stay read-only) |
| `createRareItems` | `server/test/kf1c_rare.test.js:321` | Incidental (only declared fixture lines; assertions stay read-only) |
| `createRareItems` | `server/test/kf1c_rare.test.js:332` | Incidental (only declared fixture lines; assertions stay read-only) |
| `createRareItems` | `server/test/kf1c_rare.test.js:470` | Incidental (only declared fixture lines; assertions stay read-only) |
| `gateActor` | `server/test/nx196_platform_gate.test.js:248` | Read-only regression |
| `gateActor` | `server/test/nx196_platform_gate.test.js:249` | Read-only regression |
| `gateActor` | `server/test/nx170_actor_gate.test.js:32` | Read-only regression |
| `gateActor` | `server/test/nx170_actor_gate.test.js:34` | Read-only regression |
| `gateActor` | `server/test/nx170_actor_gate.test.js:241` | Read-only regression |
| `gateActor` | `server/test/nx170_actor_gate.test.js:243` | Read-only regression |
| `actor_gate\.js` | `server/test/nx170_actor_gate.test.js:14` | Read-only regression |
| `actor_gate\.js` | `server/test/nx170_actor_gate.test.js:241` | Read-only regression |
| `actor_gate\.js` | `server/test/nx170_actor_gate.test.js:242` | Read-only regression |
| `service_unavailable` | `tests/tutorial3_ride.test.mjs:108` | Read-only regression |
| `service_unavailable` | `tests/life_review.test.mjs:68` | Read-only regression |
| `service_unavailable` | `tools/econ/talent/audit.mjs:43` | Incidental (read-only fixture/enumerator or unrelated tool-string reference) |
| `service_unavailable` | `tools/econ/talent/service-audit.mjs:74` | Incidental (read-only fixture/enumerator or unrelated tool-string reference) |
| `service_unavailable` | `server/test/nx94_photo.test.js:20` | Read-only regression |
| `service_unavailable` | `server/test/nx94_photo.test.js:189` | Read-only regression |
| `service_unavailable` | `tests/talent/b/effects.test.mjs:34` | Read-only regression |
| `service_unavailable` | `tests/talent/b/effects.test.mjs:78` | Read-only regression |
| `service_unavailable` | `tests/talent/roles/module.test.mjs:45` | Read-only regression |
| `service_unavailable` | `tests/talent/roles/module.test.mjs:85` | Read-only regression |
| `service_unavailable` | `tests/talent/roles/contract.test.mjs:45` | Read-only regression |
| `service_unavailable` | `tests/talent/balance/model.test.mjs:72` | Read-only regression |
| `service_unavailable` | `server/test/nx95_tour.test.js:60` | Read-only regression |
| `service_unavailable` | `tests/talent/group/group.test.mjs:66` | Read-only regression |
| `service_unavailable` | `tests/talent/group/group.test.mjs:68` | Read-only regression |
| `service_unavailable` | `tests/talent/group/production_regression.test.mjs:83` | Read-only regression |
| `service_unavailable` | `tests/talent/group/production_regression.test.mjs:93` | Read-only regression |
| `service_unavailable` | `tests/talent/group/adapter.test.mjs:14` | Read-only regression |
| `service_unavailable` | `server/test/nx93_repair.test.js:110` | Read-only regression |
| `service_unavailable` | `tests/talent/ui/model.test.mjs:31` | Read-only regression |
| `service_unavailable` | `server/test/talent_core_hooks.test.js:26` | Read-only regression |
| `service_unavailable` | `server/test/world_v2_buy.test.js:109` | Read-only regression |
| `service_unavailable` | `server/test/world_v2_buy.test.js:217` | Read-only regression |
| `service_unavailable` | `server/test/nx203_safety_routes.test.js:179` | Read-only regression |
| `service_unavailable` | `server/test/nx49_shop_occupancy.test.js:256` | Read-only regression |
| `service_unavailable` | `server/test/nx313_rare_gate.test.js:106` | New regression (owned; frozen after green) |
| `service_unavailable` | `server/test/nx313_rare_gate.test.js:205` | New regression (owned; frozen after green) |
| `service_unavailable` | `server/test/nx313_rare_gate.test.js:211` | New regression (owned; frozen after green) |
| `service_unavailable` | `server/test/nx313_rare_gate.test.js:217` | New regression (owned; frozen after green) |
| `service_unavailable` | `server/test/nx313_rare_gate.test.js:222` | New regression (owned; frozen after green) |
| `service_unavailable` | `server/test/talent_b_contract.test.js:6` | Read-only regression |
| `service_unavailable` | `server/test/talent_b_contract.test.js:7` | Read-only regression |
| `service_unavailable` | `server/test/talent_b_contract.test.js:8` | Read-only regression |
| `service_unavailable` | `server/test/nx101_revocation.test.js:261` | Read-only regression |
| `service_unavailable` | `server/test/nx196_platform_gate.test.js:237` | Read-only regression |
| `service_unavailable` | `server/test/nx196_platform_gate.test.js:240` | Read-only regression |
| `service_unavailable` | `server/test/nx144_gift.test.js:496` | Read-only regression |
| `service_unavailable` | `server/test/nx144_gift.test.js:537` | Read-only regression |
| `service_unavailable` | `server/test/nx144_gift.test.js:594` | Read-only regression |
| `service_unavailable` | `server/test/nx144_gift.test.js:595` | Read-only regression |
| `service_unavailable` | `server/test/talent_core.test.js:41` | Read-only regression |
| `service_unavailable` | `server/test/nx96_discount.test.js:258` | Read-only regression |
| `service_unavailable` | `server/test/talent_a.test.js:26` | Read-only regression |
| `service_unavailable` | `server/test/nx143_event_relationship.test.js:405` | Read-only regression |
| `service_unavailable` | `server/test/nx149_committed_help.test.js:548` | Read-only regression |
| `service_unavailable` | `server/test/nx149_committed_help.test.js:556` | Read-only regression |
| `service_unavailable` | `server/test/quest3_review.test.js:27` | Read-only regression |
| `service_unavailable` | `server/test/nx226_fleet_limits.test.js:265` | Read-only regression |
| `service_unavailable` | `server/test/nx226_fleet_limits.test.js:266` | Read-only regression |
| `service_unavailable` | `server/test/talent_v2_flag.test.js:88` | Read-only regression |
| `service_unavailable` | `server/test/nx170_actor_gate.test.js:149` | Read-only regression |
| `service_unavailable` | `server/test/nx170_actor_gate.test.js:152` | Read-only regression |
| `service_unavailable` | `server/test/nx170_actor_gate.test.js:154` | Read-only regression |
| `service_unavailable` | `server/test/nx170_actor_gate.test.js:158` | Read-only regression |
| `service_unavailable` | `tests/net/quan_pending.test.mjs:19` | Read-only regression |
| `service_unavailable` | `tests/v2/nx44_talent_ui_contract.test.mjs:246` | Read-only regression |
| `service_unavailable` | `tests/v2/nx44_talent_ui_contract.test.mjs:252` | Read-only regression |
| `service_unavailable` | `tests/v2/nx44_talent_ui_contract.test.mjs:272` | Read-only regression |
| `service_unavailable` | `tests/v2/nx42_story_npc_targets.test.mjs:193` | Read-only regression |
| `service_unavailable` | `tests/club_pending.test.mjs:24` | Read-only regression |
| `service_unavailable` | `tests/v2/nx24_solo_talent_snapshot.test.mjs:219` | Read-only regression |
| `service_unavailable` | `tests/v2/nx24_solo_talent_snapshot.test.mjs:257` | Read-only regression |
| `service_unavailable` | `tools/qa/nxj_talent_viewports.mjs:299` | Incidental (read-only fixture/enumerator or unrelated tool-string reference) |
| `service_unavailable` | `tests/v2/fixtures/nx24/legacy_trace.json:134` | Incidental (read-only fixture/enumerator or unrelated tool-string reference) |
| `service_unavailable` | `tests/v2/fixtures/nx24/legacy_trace.json:392` | Incidental (read-only fixture/enumerator or unrelated tool-string reference) |
| `service_unavailable` | `tests/v2/fixtures/nx24/legacy_trace.json:564` | Incidental (read-only fixture/enumerator or unrelated tool-string reference) |
| `service_unavailable` | `tests/v2/fixtures/nx24/legacy_trace.json:826` | Incidental (read-only fixture/enumerator or unrelated tool-string reference) |
| `service_unavailable` | `tests/v2/fixtures/nx24/legacy_trace.json:1081` | Incidental (read-only fixture/enumerator or unrelated tool-string reference) |
| `service_unavailable` | `tests/v2/fixtures/nx24/legacy_trace.json:1481` | Incidental (read-only fixture/enumerator or unrelated tool-string reference) |
| `service_unavailable` | `tests/v2/fixtures/nx24/legacy_trace.json:1649` | Incidental (read-only fixture/enumerator or unrelated tool-string reference) |
| `service_unavailable` | `tests/v2/fixtures/nx24/legacy_trace.json:1906` | Incidental (read-only fixture/enumerator or unrelated tool-string reference) |
| `service_unavailable` | `tools/qa/tal_ui.html:15` | Incidental (read-only fixture/enumerator or unrelated tool-string reference) |

## Scope, Provides and final audit (A5)

The only changed paths against the pinned base are the four declared WRITE_SET paths. Production scope remains one API file. The two Provides expressions are checked with their behavior: the real actor gate is callable/versioned, the one authority context site stays after the gate and before q, and the actual red/green/normal-boot/denial tests exercise these boundaries. E10 and no-new-skip/TODO checks pass (`provides-proof.json`). The proposed four-file brand scan already has zero new findings using the current validated allowlist (`candidate-brands.json`).

The official commands `dl 120 node "$INPUT/verify.mjs" requires "$BASE"` and `dl 180 node "$INPUT/verify.mjs" final "$BASE"` exit 0. They report `REQUIRES_OK NX313 7` and `FINAL_OK NX313 changed=4 provides=2 new_brand_hits=0` (`requires-final.log`, `final-audit.log`). The route surface, changed/untracked allowlist and validated current brand allowlist pass. `git diff --check` and syntax checks pass. The diff covers only one production API, the owned regression, three authorized legacy fixture declarations and this report.

The first A5 attempt exited 1 because the unchanged brand scanner lexed an unpaired apostrophe in report prose as a string. Rewording that report sentence fixed the parse; the scanner and allowlist were unchanged. The repeated official audit exits 0. This resolved documentation-only attempt is recorded in `audit-attempts.json`.

The initial code commit and the final report commit are local to the assigned branch, with Vietnamese subjects and the required coauthor trailer. All code/test bytes remain equal to the green-run hashes; committing source also satisfies the unchanged NX112 source-identity assertion. No push, deploy or release was performed.


Final implementation SHA-256 values:

```text
d6755996750c5356df6171f921feefb5194bb8e5bae7cac6785ec340234bfa41  server/src/api/rare_items.js
837d8fc6a489e890c5f00afc21c4ae790deb0ea8b783ad2ae55b9e8d9b573ecd  server/test/nx313_rare_gate.test.js
6608ca3065dccdc3cda06a881bb612947df633b3b6bee3dfc807012b8d8ab0ed  server/test/kf1c_rare.test.js
```

`readonly-hashes.json` records thirteen protected production/test/census files that match the pinned base byte-for-byte. `scope-proof.json` also proves both unchanged witness bodies, exactly one context call and the three-line-only legacy fixture adaptation.

## NX313 (2026-11-12)

Resolve the current actor and required authority services before a rare reconciliation opens its producer transaction. A permissive missing-authority fallback lets both HTTP and bus wake-ups grant without established play permission. Keep actor-policy errors and playtime reset metadata intact, sanitize infrastructure failures, and recheck each reconciliation. Preserve the single reviewed ID-only authority context site outside q to avoid nested PGlite reads (lesson #93).

STATUS: GO
