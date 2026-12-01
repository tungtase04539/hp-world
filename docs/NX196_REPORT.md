# NX196 - platform actor eligibility

**STATUS: NO-GO: Four NX100 claim tests pass on the pinned base but return 503 after required gating because their minimal HTTP fixture omits chat; adapting that read-only fixture is outside WRITE_SET.**

Source HEAD captured before edits: `d2de97d8d377c3e478d49c5f484945b268ea0f44`. Pinned base and every diff target: `d2de97d8d377c3e478d49c5f484945b268ea0f44`. Branch: `mac/NX196`. Date: 2026-11-12; native arm64 macOS; no attachments.

The shared platform account helper retains its original Bearer-token validation and 401 `unauthorized` for every non-active or absent account. Its default calls the existing NX170 `gateActor(app, id, {playtime:true})` once, before handler data access and transactions: timed ban -> 403 `banned`, age -> 403 `age_blocked`, minor budget -> 403 `playtime_over`. Missing required services fail closed with 503. Profile enrichment reuses the verified viewer ID.

NX170 reference: `server/src/http/actor_gate.js` documents that privacy/safety self-service must not inherit gameplay restrictions; `docs/NX170_REPORT.md` documents `intentional_privacy_unlink` and unchanged safety/account self-service. The task explicitly extends that ownership-only policy to the routes below. `gate:false` retains all original platform authentication/status checks while bypassing gameplay eligibility for these intentional routes. Inactive statuses still receive the existing 401, including self-service. Shared profile/photo content and chat reads keep the default gate.

## Route modes

| Source | Route | Gate mode / reason |
| --- | --- | --- |
| `platform.js:260` | `GET /v1/platform/mail` | `gate:false`; `intentional_own_data` - Read own inbox without claiming a reward. |
| `platform.js:262` | `GET /v1/platform/party` | `gate:false`; `intentional_own_data` - Inspect existing membership without joining or inviting. |
| `platform_party_chat.js:24` | `GET /v1/platform/party/chat` | `gateActor({playtime:true})`; gameplay/content/contact boundary. |
| `platform.js:263` | `GET /v1/platform/party/invites` | `gate:false`; `intentional_own_data` - Read received invitations without accepting. |
| `platform_profile.js:43` | `GET /v1/platform/photo/:id` | `gateActor({playtime:true})`; gameplay/content/contact boundary. |
| `platform_profile.js:39` | `GET /v1/platform/photos` | `gate:false`; `intentional_own_data` - List own photo metadata without uploading or sharing. |
| `platform_profile.js:23` | `GET /v1/platform/profile/:id` | `gateActor({playtime:true})`; gameplay/content/contact boundary. |
| `platform_profile.js:13` | `GET /v1/platform/profile/me` | `gate:false`; `intentional_own_data` - Read the verified caller account ID. |
| `platform.js:271` | `GET /v1/platform/referral` | `gate:false`; `intentional_own_data` - Read own code and referral history; no redemption or grant. |
| `platform.js:269` | `GET /v1/platform/settings` | `gate:false`; `intentional_settings` - Inspect own preferences and privacy settings. |
| `platform.js:261` | `POST /v1/platform/mail/:id/claim` | `gateActor({playtime:true})`; gameplay/content/contact boundary. |
| `platform.js:265` | `POST /v1/platform/party/accept` | `gateActor({playtime:true})`; gameplay/content/contact boundary. |
| `platform_party_chat.js:31` | `POST /v1/platform/party/chat` | `gateActor({playtime:true})`; gameplay/content/contact boundary. |
| `platform.js:264` | `POST /v1/platform/party/invite` | `gateActor({playtime:true})`; gameplay/content/contact boundary. |
| `platform.js:266` | `POST /v1/platform/party/leave` | `gate:false`; `intentional_leave` - Allow departure from an existing social group. |
| `platform_profile.js:51` | `POST /v1/platform/photos` | `gateActor({playtime:true})`; gameplay/content/contact boundary. |
| `platform_profile.js:76` | `POST /v1/platform/profile` | `gateActor({playtime:true})`; gameplay/content/contact boundary. |
| `platform_profile.js:14` | `POST /v1/platform/profile/:id/report` | `gate:false`; `intentional_safety` - Keep safety reporting available; retain live-session and report checks. |
| `platform_push.js:60` | `POST /v1/platform/push/subscribe` | `gateActor({playtime:true})`; gameplay/content/contact boundary. |
| `platform_push.js:61` | `POST /v1/platform/push/unsubscribe` | `gate:false`; `intentional_privacy` - Remove an existing notification subscription. |
| `platform.js:273` | `POST /v1/platform/referral/finish` | `gateActor({playtime:true})`; gameplay/content/contact boundary. |
| `platform.js:272` | `POST /v1/platform/referral/redeem` | `gateActor({playtime:true})`; gameplay/content/contact boundary. |
| `platform.js:270` | `POST /v1/platform/settings` | `gate:false`; `intentional_settings` - Change own preferences and privacy settings. |
| `platform.js:268` | `POST /v1/platform/visit` | `gateActor({playtime:true})`; gameplay/content/contact boundary. |
| `platform.js:267` | `POST /v1/platform/visit/consent` | `gateActor({playtime:true})`; gameplay/content/contact boundary. |

The five public content/config GETs and public push-key GET keep their original handlers. No gate executes inside a database transaction. RaceGuard including flag coalescing, all platform business services, grant keys, referral duplicate checks, link eligibility, block checks, body limits and named limiters retain their existing implementations.

## A1-A3 census and regression

| Source | Base open | Resolved | Intentional open | New |
| --- | ---: | ---: | ---: | ---: |
| `platform.js` | 28 | 14 | 14 | 0 |
| `platform_profile.js` | 14 | 8 | 6 | 0 |
| `platform_party_chat.js` | 4 | 4 | 0 | 0 |
| `platform_push.js` | 4 | 2 | 2 | 0 |
| Total | 50 | 28 | 22 | 0 |

Base count is exactly 50. Both modes retain the unmodified NX102 inventory/adapters/baseline. Final census has no new gap or coverage error. The 22 remaining owned rows are exactly the 11 intentional routes above, once in each mode. All 28 other owned baseline keys are resolved. `resolved-keys.json` and `intentional-keys.json` are the handoff for NX211; no baseline pruning is included.

The accepted failing-first run used unchanged production and the final regression file: 3 passed / 5 failed / 0 skipped, exit 1. Failures identify unresolved census keys, real timed-ban reward side effects, exhausted-minor party/chat writes, absent shared-gate calls and missing Provides. Adult, deleted-account and self-service controls already passed. `base-red-initial.tap` retains the earlier run whose adult fixture lacked the real block-cache preload; that fixture was corrected before the accepted red run.

Final regression: 8 passed / 0 failed / 0 skipped both directly and inside the selected run (`selector-nx196-summary.json`). It covers a real persisted timed ban with active status, the status-banned 401 control, complete receipt/grant/wallet snapshots, durable exhausted-minor invite/chat rejection with no new rows, every authenticated route for both tombstones and absent accounts (50 checks), one successful adult route per source, mail retry idempotency, all 11 intentional routes, one gate call during profile enrichment, age precedence, missing-service 503 and public config access.

All evidence paths below are relative to `/Users/macstudio/hp-world-work/jobs-out/NX196/`. `OUT` was exported to that directory; shell wrappers used `set -o pipefail`, retained each command exit, and every long command had a timeout. The completed selector exports `TMPDIR="$OUT/tmp"` and `HP_PLATFORM_VAPID_FILE="$OUT/tmp/nx196-test-vapid.json"` so its temporary fixtures stay under the job output; an initial selector attempt was stopped before the platform HTTP group to set these paths (`selector-initial-stop.json`, `test-select-initial.log`).

| Item | Cwd | Exact command | Exit | Evidence |
| --- | --- | --- | ---: | --- |
| A1 | `server/` | `timeout 900 node "$OUT/census.mjs" base` | 0 | `census-base.log; census_base.json; census_base.full.json` |
| A2 red | `server/` | `timeout 900 node --test --test-concurrency=1 test/nx196_platform_gate.test.js` | 1 | `base-red.tap; base-red.exit` |
| A2 green | `server/` | `timeout 900 node --test --test-concurrency=1 test/nx196_platform_gate.test.js` | 0 | `final.tap; final.exit` |
| A3 census | `server/` | `timeout 900 node "$OUT/census.mjs" final` | 0 | `census-final.log; census_final.json; census_final.full.json` |
| A3 existing | `server/` | `timeout 900 node --test test/nx102_route_census.test.js` | 0 | `nx102.tap; nx102.exit` |
| A4 plan | `repo root` | `timeout 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d2de97d8d377c3e478d49c5f484945b268ea0f44 --json --no-cache` | 0 | `selection.json; selector-plan.log` |
| A4 run | `repo root` | `timeout 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d2de97d8d377c3e478d49c5f484945b268ea0f44 --run --no-cache` | 124 | `test-select.log; test-select.exit (time bound; no summary line)` |
| A4 completed subset | `repo root` | `timeout 3600 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d2de97d8d377c3e478d49c5f484945b268ea0f44 --run --no-cache` | 1 | `test-select-complete.log; TEST_SELECT.txt` |
| A5 audit | `repo root` | `timeout 30 python3 "$OUT/audit_scope.py"` | 0 | `scope-audit.log; scope.json; protected-integrity.json; requires.json; provides.json; diff-stat.txt; diff-check.log` |
| A5 brands | `repo root` | `timeout 60 node "$OUT/brand-scan.mjs"` | 0 | `brand-scan.log; brand-scan.json` |
| A4 base comparisons | `repo root` | `timeout 3000 python3 "$OUT/base_replay.py" base-targets.json` | 0 | `base-replay.log; selected-base-results.json; base-restore.json; selector-base-comparison.json` |
| A4 extra base controls | `repo root` | `timeout 300 python3 "$OUT/base_replay.py" base-sync-targets.json --append` | 0 | `base-sync-replay.log; selected-base-results.json` |
| A4 post-commit checks | `repo root` | `timeout 900 python3 "$OUT/post_commit_checks.py"` | 0 | `post-commit-results.json; post-commit-checks.log` |

The required 1800-second selector command reached its time bound during the server group after the earlier selected Pages and host fixtures consumed most of its budget. Its partial output and exit 124 are retained. The additional 3600-second run uses the same pinned base, same 200-file subset, same assertions and no full-suite fallback, and completes selected validation within the job deadline.

## A4 selected validation

Literal selector result from the completed 3600-second run:

```text
TEST_SELECT pass=1623 fail=22 files=200 ms=2473739 skip=6
```

Each selected failure was replayed by exact test name with the same loader/cwd on the pinned base. Only matching failures are `base/env`. A later successful exact check is labeled `post-commit pass`; remaining unmatched failures are blockers. `selector-base-comparison.json` retains both diagnostics and all replay exits. Task PIDs and unique NX140 evidence-directory names are normalized while error values remain unchanged. Native comparisons require the same fixture, SIGTRAP and six named V8/Wasm frames, excluding variable ASLR addresses/RSS. No test expectation or production gate was weakened.

| Test | Classification | Evidence |
| --- | --- | --- |
| `tests/nx80_queue_fixture_isolation.test.mjs - real disposable frontage service preserves owner refusal and exact lease expiry` | `post-commit pass` | `base-nx80-1.log; post-commit-nx80.log` |
| `tests/v2/i1e_activation.test.mjs - I1e smoke timeout cleans a real detached grandchild before returning` | `base/env` | `base-i1e.log` |
| `tests/pages/build_pages.test.mjs - kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD` | `base/env` | `base-pages.log` |
| `tests/pages/build_pages.test.mjs - deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản` | `base/env` | `base-pages.log` |
| `server/test/i1e_internal.test.js - I1e rejected options and startup timeout leave no generated fixture or child` | `base/env` | `base-i1e_internal.log` |
| `server/test/nx100_shop_notices.test.js - NX100 real reclaim delivers day 7 and day 12 to the authenticated holder inbox` | `unresolved` | `base-nx100.log` |
| `server/test/nx100_shop_notices.test.js - NX100 past and delayed episodes remain expired in the actual HTTP inbox and claim consumer` | `unresolved` | `base-nx100.log` |
| `server/test/nx100_shop_notices.test.js - NX100 active-account receipt rule rejects an inactive recipient during the real runner write` | `unresolved` | `base-nx100.log` |
| `server/test/nx100_shop_notices.test.js - NX100 the registered mailbox retains its 100-message limit and empty-attachment claims` | `unresolved` | `base-nx100.log` |
| `server/test/nx112_u18_cohort.test.js - NX112: real minor/adult cohort proves XP intervals, equal nonzero wages, limit, replay and midnight` | `post-commit pass` | `base-nx112_u18_cohort.log; post-commit-nx112.log` |
| `server/test/nx112_u18_cohort.test.js - NX112: the real capture rejects an inconsistent committed balance and retains failed reconciliation rows` | `post-commit pass` | `base-nx112_u18_cohort.log; post-commit-nx112.log` |
| `server/test/nx140_gateway_seq_fuzz.test.js - NX140 observes a swallowed synchronous handler throw` | `base/env` | `base-nx140-sync-3.log; post-commit-nx140-sync.log` |
| `server/test/nx140_gateway_seq_fuzz.test.js - NX140 observes an asynchronous handler rejection` | `base/env` | `base-nx140_gateway_seq_fuzz.log` |
| `server/test/nx140_gateway_seq_fuzz.test.js - NX140 seeded valid sequences preserve policies, canary and cleaned memory` | `base/env` | `base-nx140_gateway_seq_fuzz.log` |
| `server/test/nx143_event_relationship.test.js - NX143 simultaneous drains, new request replay and durable restart keep one completion and gain` | `base/env` | `base-nx143_event_relationship.log` |
| `server/test/nx143_event_relationship.test.js - NX143 incomplete and uncommitted producer work rolls back without a relationship receipt` | `base/env` | `base-nx143_event_relationship.log` |
| `server/test/nx143_event_relationship.test.js - NX143 list, reader, relationship write and receipt faults remain retryable and atomic` | `base/env` | `base-nx143_event_relationship.log` |
| `server/test/nx143_event_relationship.test.js - NX143 ownership and canonical historical attribution reject unknown leads with one terminal refusal` | `base/env` | `base-nx143_event_relationship.log` |
| `server/test/nx143_event_relationship.test.js - NX143 spoofed client facts, elapsed occurrences and valid bus notices cannot grant points` | `base/env` | `base-nx143_event_relationship.log` |
| `server/test/nx143_event_relationship.test.js - NX143 both receipt identities are excluded before LIMIT and foreign receipts cannot hide help` | `base/env` | `base-nx143_event_relationship.log` |
| `server/test/nx143_event_relationship.test.js - NX143 two bounded passes survive 200 permanent refusals and restart before real valid help` | `base/env` | `base-nx143_event_relationship.log` |
| `server/test/nxzcap_port_room.test.js - NXZCAP normal FEATURES port route: near-cap receipt survives same submit and forced reconnect once` | `base/env` | `base-nxzcap_port_room.log` |

Classification totals: 15 base/env; 3 passed exact post-commit rechecks; 4 unresolved.

The two NX112 failures were the explicit dirty-worktree/HEAD source-identity assertion, not a gameplay mismatch; both pass after committing the source. The NX80 native V8/Wasm SIGTRAP did not reproduce in ten fixed base runs, and its exact post-commit check passes. It is not classified base/env. All ten base attempts and the original crash diagnostics are retained. Post-commit checks record their tested commit and production-tree IDs; the final amendment changes only this report.

## Unresolved integration blocker

Four NX100 claim tests pass on the pinned base but return 503 after required gating because their minimal HTTP fixture omits chat; adapting that read-only fixture is outside WRITE_SET.

The NX100 fixture at `server/test/nx100_shop_notices.test.js:53` registers only its database override, rate limiter, auth and platform. A mail claim requires the shared gate, whose missing chat service must return 503. The fixture expects a foreign claim to return 404 and empty-attachment claims to return 200. Adding eligibility services to that fixture is outside WRITE_SET. Production was not weakened to bypass the 503 contract; the fixture remains unchanged for an authorized follow-up.

## A5 contracts, scope and limitations

- Eight content REQUIRES checks pass (`requires.json`); NX170 report ends `STATUS: GO`. The `REQUIRES_LOG` admission marker is owned by trusted dispatch; no `final_gate.log` was supplied in the worktree or attachments, and no marker was synthesized.
- Every Provides regex passes (`provides.json`) and the new regression exercises the associated behavior.
- Changes are limited to the four owned API modules, `server/test/nx196_platform_gate.test.js` and this report. `scope.json`, `diff-stat.txt`, `diff-check.log` and `protected-integrity.json` record scope, whitespace and protected-file verification.
- Changed-file brand scan uses the scanner exported by `tools/ci_brand_grep.mjs`; results are in `brand-scan.json`. No public flag, migration, dependency, fixture baseline or knowledge-file change.
- No installs, downloads, child agents, push, deployment, release, production-server restart or GPU claim. Test servers use local ephemeral ports and disposable databases. Only temporary job-owned fixture directories are removed.
- Final self-review maps every TASK and A1-A5 requirement to commands and evidence in `self_review.md`. The commit SHA is recorded after commit in `commit-state.json` to avoid a self-referential report.

## Resolved keys for NX211

```text
off GET /v1/platform/party/chat u18
off GET /v1/platform/photo/:id u18
off GET /v1/platform/profile/:id u18
off POST /v1/platform/mail/:id/claim u18
off POST /v1/platform/party/accept u18
off POST /v1/platform/party/chat u18
off POST /v1/platform/party/invite u18
off POST /v1/platform/photos u18
off POST /v1/platform/profile u18
off POST /v1/platform/push/subscribe u18
off POST /v1/platform/referral/finish u18
off POST /v1/platform/referral/redeem u18
off POST /v1/platform/visit u18
off POST /v1/platform/visit/consent u18
on GET /v1/platform/party/chat u18
on GET /v1/platform/photo/:id u18
on GET /v1/platform/profile/:id u18
on POST /v1/platform/mail/:id/claim u18
on POST /v1/platform/party/accept u18
on POST /v1/platform/party/chat u18
on POST /v1/platform/party/invite u18
on POST /v1/platform/photos u18
on POST /v1/platform/profile u18
on POST /v1/platform/push/subscribe u18
on POST /v1/platform/referral/finish u18
on POST /v1/platform/referral/redeem u18
on POST /v1/platform/visit u18
on POST /v1/platform/visit/consent u18
```

## NX196 (2026-11-12)

Append-ready lesson: platform authentication keeps its historical non-active-account 401 before the NX170 eligibility gate. Centralize gameplay checks in `platform.account`, before data access or locked transactions, and make privacy/safety exemptions explicit per route. Reuse the verified viewer for optional profile enrichment so the gate runs once. Census keys use immutable baseline source anchors even when implementation line numbers move; report resolved and intentional keys without rewriting the baseline. Seed durable minor budgets before the service first reads them, preload the real block cache for positive friend-invite controls, and use a persisted finite sanction to distinguish timed bans from account-status bans. Minimal HTTP claim fixtures must supply the eligibility services; missing chat must keep returning 503. Git source-identity regressions need a committed source tree and an exact post-commit check.

STATUS: NO-GO: Four NX100 claim tests pass on the pinned base but return 503 after required gating because their minimal HTTP fixture omits chat; adapting that read-only fixture is outside WRITE_SET.
