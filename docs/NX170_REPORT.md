# NX170 — shared actor gate

Source HEAD and diff target: `4c58e16e17da549110219462b060181ced63661f`; branch `mac/NX170`. Native arm64 macOS runtime; no dependency installation, child agents, push, deployment, release, or GPU claims. Repository guidance: `CLAUDE.md`, relevant `KNOWLEDGE.md` entries for census/auth/playtime. No attachments were supplied.

The shared gate and all five owned API modules are implemented. The original NX170 regression passed all 7 tests directly and in its selector. NX170FU migrates the four hand-built fixtures in its authorized WRITE_SET and adds a public-demo age unit test. Current Linux validation is blocked by missing dependencies; GO requires the fixture, actor-gate and census reruns described below. Original NX170 results and failure names are retained as historical evidence.

## Behavior and policy

`actor-gate/1` accepts an already verified account ID. It reads account status and age from the database, then applies missing/deleted -> 401 `unauthorized`; inactive status or timed chat ban -> 403 `banned`; age policy -> 403 `age_blocked`; minor budget exhaustion -> 403 `playtime_over` with unchanged `retryAfterS` and next Vietnam-midnight `resetAt`. Public-demo age restrictions mirror the current join implementation. Successful calls return only `{accountId, ageBand, status}`. Missing/malformed required services and service read errors return 503 `service_unavailable`; adults need no playtime service. Gate options are exercised by unit tests.

Badge reads/imports, identity linking, resident/cohort access, tour stamps, and all NPC HTTP boundaries call the gate before business work. NPC gating precedes `ensure()`, completion draining, receipts, talk, and gifts. The exhausted-minor POST talk probe has no committed writes and `effects.changed=[]`; the census checks database snapshots and transaction mutation observations.

Google unlink is privacy self-service: verified ownership plus a non-deleted account remains sufficient while banned, underage, or over budget. Its two banned gap keys remain `intentional_privacy_unlink` (baseline `server/src/api/google.js:167`; current `server/src/api/google.js:171`). Deleted accounts still get 401. Public auth options/login remain available for account access; existing login bans are unchanged. Account deletion/export and safety-report modules are untouched; the new HTTP regression also proves banned-account deletion requests remain available.

The named account buckets come exclusively from `server/src/game/ratelimit.js`:

| Route | Bucket | Existing rate / burst | Reason |
| --- | --- | --- | --- |
| GET `/v1/account/badges` | `platformRead` | 8/s / 40 | Existing authenticated read policy. |
| POST `/v1/account/badges/import` | `platformWrite` | 2/s / 12 | Existing authenticated write policy; failed/repeated imports also spend quota. |
| POST `/v1/auth/google/unlink` | `googleLinkAccount` | 10/hour / 10 | Shares the existing identity-change account quota with linking. |

All new 429 responses use `rate_limited` and `retryAfterS`, matching adjacent handlers. The HTTP burst test and census check real bucket names, account keys, rejected checks, and responses; no bucket rates, capacities, clocks, or auth results are replaced.

## Contract and census

A1 uses `git show <captured HEAD>:<path>` for every source requirement: 10 REQUIRES and 1 REQUIRES_NOT are OK (`contract.json`). Dependency merges are reachable at `9970c0a023ff1e8be53c63aa1a0a9b2d84dcf320` (NXYb) and `37fed49b6b350f72ba374c2baeea1519940deeda` (CIFIX24). The user states that trusted depsd checks external `final_gate.log` before admission. That log was not supplied in this worktree, so this job does not claim to have independently read its literal admission markers and has not synthesized any.

The baseline fixture remains 210 rows. Both census modes cover 306 registered routes, 246 player-route controls and 1,476 probes. The new regression passes cloned adapter policies through the documented `runRouteCensus({adapters})` test hook for the three new named limiters; their source anchors point to existing LIMITS definitions. Production features, real authentication, rate limits, controls, and every route probe remain enabled. This permits real burst verification without editing the read-only adapter fixture, whose three declarations still say `kind: none`.

| Census | Global current / resolved | Owned open / resolved | Owned rejected with side effect | New gaps | Coverage errors |
| --- | --- | --- | --- | --- | --- |
| Base, updated policy hook | 196 / 14 | 25 / 0 | 1 | 0 | 0 |
| Final, updated policy hook | 173 / 37 | 2 / 23 | 0 | 0 | 0 |
| Final, default immutable adapters | 179 / 31 | 8 / 17 | 0 | 0 | 0 |

The default census passes its ratchet. Its six owned static `missing_limiter` rows remain because immutable adapters declare no limiter and the harness deliberately does not probe those declarations. The updated-policy regression observes all six real bursts as protected, with named account bucket rejection. Default remaining owned keys are these six stale policy declarations plus the two intentional unlink keys; final runtime evidence for all 25 keys follows. Other API modules and their existing gaps remain out of scope.

The before column records reviewed fixture reasons. For the six limiter keys, the active base replay with updated policies observes `burst_not_limited`; the fixture records `missing_limiter`. Their exact mode/method/template/probe keys are identical. Intentional unlink responses may perform their permitted privacy write; all rejected owned probes have zero writes.

| Census key | Baseline source | Before | After / intentional reason |
| --- | --- | --- | --- |
| `off GET /v1/account/badges banned` | `server/src/api/badges.js:102` | `accepted_past_auth` | `resolved` |
| `off GET /v1/account/badges burst` | `server/src/api/badges.js:102` | `missing_limiter` | `resolved` |
| `off GET /v1/resident u18` | `server/src/api/resident.js:25` | `accepted_past_auth` | `resolved` |
| `off GET /v1/tour/stamps u18` | `server/src/api/tour_stamps.js:19` | `accepted_past_auth` | `resolved` |
| `off POST /v1/account/badges/import banned` | `server/src/api/badges.js:77` | `accepted_past_auth` | `resolved` |
| `off POST /v1/account/badges/import burst` | `server/src/api/badges.js:77` | `missing_limiter` | `resolved` |
| `off POST /v1/auth/google/link banned` | `server/src/api/google.js:119` | `accepted_past_auth` | `resolved` |
| `off POST /v1/auth/google/unlink banned` | `server/src/api/google.js:167` | `accepted_past_auth` | `intentional_privacy_unlink` |
| `off POST /v1/auth/google/unlink burst` | `server/src/api/google.js:167` | `missing_limiter` | `resolved` |
| `off POST /v1/resident u18` | `server/src/api/resident.js:26` | `accepted_past_auth` | `resolved` |
| `off POST /v1/tour/stamps u18` | `server/src/api/tour_stamps.js:20` | `accepted_past_auth` | `resolved` |
| `on GET /v1/account/badges banned` | `server/src/api/badges.js:102` | `accepted_past_auth` | `resolved` |
| `on GET /v1/account/badges burst` | `server/src/api/badges.js:102` | `missing_limiter` | `resolved` |
| `on GET /v1/npc u18` | `server/src/api/npc.js:39` | `accepted_past_auth` | `resolved` |
| `on GET /v1/resident u18` | `server/src/api/resident.js:25` | `accepted_past_auth` | `resolved` |
| `on GET /v1/tour/stamps u18` | `server/src/api/tour_stamps.js:19` | `accepted_past_auth` | `resolved` |
| `on POST /v1/account/badges/import banned` | `server/src/api/badges.js:77` | `accepted_past_auth` | `resolved` |
| `on POST /v1/account/badges/import burst` | `server/src/api/badges.js:77` | `missing_limiter` | `resolved` |
| `on POST /v1/auth/google/link banned` | `server/src/api/google.js:119` | `accepted_past_auth` | `resolved` |
| `on POST /v1/auth/google/unlink banned` | `server/src/api/google.js:167` | `accepted_past_auth` | `intentional_privacy_unlink` |
| `on POST /v1/auth/google/unlink burst` | `server/src/api/google.js:167` | `missing_limiter` | `resolved` |
| `on POST /v1/npc/gift u18` | `server/src/api/npc.js:40` | `accepted_past_auth` | `resolved` |
| `on POST /v1/npc/talk u18` | `server/src/api/npc.js:40` | `rejected_with_side_effect` | `resolved` |
| `on POST /v1/resident u18` | `server/src/api/resident.js:26` | `accepted_past_auth` | `resolved` |
| `on POST /v1/tour/stamps u18` | `server/src/api/tour_stamps.js:20` | `accepted_past_auth` | `resolved` |

## Commands and validation

All long commands use an outer timeout. Logs and JSON evidence are under `/Users/macstudio/hp-world-work/jobs-out/NX170`. Test replay temporarily restores only the five owned source files from the pinned SHA, then restores their exact saved implementation bytes in `finally`; no stale local base reference is used.

- New regression first, on unchanged base: `node --test --test-concurrency=1 --test-timeout=1200000 server/test/nx170_actor_gate.test.js` -> exit 1, 0 passed / 7 failed / 0 skipped. `base-red.tap`, `base-red-census.json`. All census setups succeeded; failures identify unresolved owned behavior, missing gate, missing bucket rejection, and NPC rejection after writes. An initial adapter-source mismatch was corrected before this accepted base-red run; its discarded log is retained separately as `base-red-initial.tap`.
- Same command after implementation -> exit 0, 7 passed / 0 failed / 0 skipped. `final.tap`, `final-census.json`, `final-owned-rows.json`.
- Existing module tests found with `git grep -l -E '/v1/(account/badges|auth/google|resident|tour/stamps|npc)' -- server/test tests`, filtered to test files: `module-tests.txt`. The 15 discovered test files plus `server/test/nx102_route_census.test.js` run using `node --test --test-concurrency=1 --test-timeout=1200000 <files>` -> final exit 1, 94 passed / 64 failed / 0 skipped; `module-final.tap`, `module-final-summary.json`. The default census passes all 11 assertions, including negative controls.
- Matching base replay -> exit 0, 158 passed / 0 failed / 0 skipped (`module-base.tap`, `module-base-summary.json`, `base-restore.json`). Exactly 64 test names newly fail on final code; none is `base/env`. `module-comparison.json` contains the full name comparison. The strict gate is not weakened to accommodate fixtures without required services.
- Selector plan: `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 4c58e16e17da549110219462b060181ced63661f --json --no-cache` -> exit 0; `full=false`, 298/1,413 files selected (`selection.json`, `selection-plan.log`). The required `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 4c58e16e17da549110219462b060181ced63661f --run --no-cache` command completed with exit 1. No full suite was run. The new NX170 file passed 7/7 in this selected run (`selector-nx170-summary.json`).

Literal selector result (`TEST_SELECT.txt`, `test-select.log`):

```text
TEST_SELECT pass=2377 fail=79 files=298 ms=3186254 skip=12
```

The selector reproduced the same 64 module fixture regressions and reported 15 other failure names. Matching base replay is complete (`selected-base-results.json`, `selector-base-comparison.json`): twelve fail with identical primary messages after normalizing only owned temporary paths and process IDs. They are `base/env` under the Mac test rule. Two NX112 failures required working sources to equal HEAD; their behavioral capture had already passed. After the local code commit, `node --test --test-concurrency=1 --test-timeout=1200000 server/test/nx112_u18_cohort.test.js` passed 6/6 with exit 0 and no skips (`nx112-postcommit.tap`, `nx112-postcommit-summary.json`). These two initial selector failures are resolved commit-state checks; no assertions were changed. The native V8 `core_session` crash (`Check failed: end > addr`) remains unreproduced: both isolated base replay and a base replay through the selector reporter passed 7/7 (`selected-base-00.tap`, `core-base-selector.tap`). It is not labeled `base/env`.
- `node tools/ci_brand_grep.mjs` -> exit 0 (`brand-cli.log`); the same tool's `scanBrandText` checks all seven changed JavaScript files with 0 hits (`brand-changed.json`). `git diff --check` -> exit 0. The contract/provides/read-only/scope audit passes (`contract-audit.log`, `provides.json`, `read-only-integrity.json`, `scope.json`). `git diff --stat 4c58e16e17da549110219462b060181ced63661f` is retained in `diff-stat.txt`: exactly the eight WRITE_SET files change; no other API/game file or protocol constant changes.

NX170FU supplies chat/playtime eligibility services in all four fixtures responsible for the historical 64 regressions: `anticheat_review.test.js` (1), `nx144_gift.test.js` (47), `nx145_world_buy_relationship.test.js` (12), and `nx90_claim_relationship.test.js` (4), including NX90 remounts. NX144 uses real durable playtime; its exhausted-minor route now asserts exact 403 `playtime_over`, `retryAfterS` and `resetAt` instead of the old `NOT_ELIGIBLE`. None of the 64 names can yet be marked passing: missing `jose` prevents their files from loading. `/work/evidence/nx170fu/name-comparison.json` records all 64 as `not_executed`; the table below preserves their original names and source locations.

| Historical test file:line | Original NX170 regression name |
| --- | --- |
| `server/test/anticheat_review.test.js:106` | real TOUR stamp router records verified stamp IDs and rejected payloads |
| `server/test/nx144_gift.test.js:138` | NX144 A1 authenticated existing-shape route consumes a committed owned unit and adds +6 |
| `server/test/nx144_gift.test.js:159` | NX144 end to end: purchase mode then unchanged give shape debits the catalog price exactly once |
| `server/test/nx144_gift.test.js:190` | NX144 liked gift applies the shared reducer: +6, consumes one unit and gives no refund |
| `server/test/nx144_gift.test.js:190` | NX144 neutral gift applies the shared reducer: +1, consumes one unit and gives no refund |
| `server/test/nx144_gift.test.js:190` | NX144 disliked gift applies the shared reducer: +0, consumes one unit and gives no refund |
| `server/test/nx144_gift.test.js:206` | NX144 original VN slot refuses a second gift without consuming or rewriting relationship; another NPC has its own slot |
| `server/test/nx144_gift.test.js:223` | NX144 game-day and UTC midnight keep the slot; VN midnight resets it |
| `server/test/nx144_gift.test.js:245` | NX144 optional purchaseId selects a unit; missing, foreign and consumed units never grant or debit |
| `server/test/nx144_gift.test.js:258` | NX144 buy fingerprint separates modes/shops/items and preserves historical give and immutable refusal receipts |
| `server/test/nx144_gift.test.js:279` | NX144 strict authenticated route rejects spoofed fields, modes and malformed IDs without any write |
| `server/test/nx144_gift.test.js:292` | NX144 unavailable catalog item refusal is immutable and binds its request identity |
| `server/test/nx144_gift.test.js:300` | NX144 gift preserves existing talk/trusted hashes, day counters, completions, flags and receipt results |
| `server/test/nx144_gift.test.js:333` | NX144 closed shop refuses with an exact code and zero debit |
| `server/test/nx144_gift.test.js:333` | NX144 wrong sale type refuses with an exact code and zero debit |
| `server/test/nx144_gift.test.js:333` | NX144 outside fixed shop refuses with an exact code and zero debit |
| `server/test/nx144_gift.test.js:333` | NX144 unrelated room refuses with an exact code and zero debit |
| `server/test/nx144_gift.test.js:333` | NX144 expired interior refuses with an exact code and zero debit |
| `server/test/nx144_gift.test.js:333` | NX144 distant cart refuses with an exact code and zero debit |
| `server/test/nx144_gift.test.js:333` | NX144 cart missing geometry refuses with an exact code and zero debit |
| `server/test/nx144_gift.test.js:333` | NX144 cart from interior refuses with an exact code and zero debit |
| `server/test/nx144_gift.test.js:333` | NX144 cart with active interior lacking location refuses with an exact code and zero debit |
| `server/test/nx144_gift.test.js:340` | NX144 accepted world position buys a cart gift at the six metre boundary without interior presence |
| `server/test/nx144_gift.test.js:346` | NX144 fractional server clocks use integer milliseconds for the shared counter rule and preserve give behavior |
| `server/test/nx144_gift.test.js:355` | NX144 locked shop facts are reloaded after authority and active home presence cannot use stale world coordinates |
| `server/test/nx144_gift.test.js:372` | NX144 insufficient funds returns the exact ledger refusal with no debit, aggregate or ownership |
| `server/test/nx144_gift.test.js:385` | NX144 eligible active session and durable age/playtime are rechecked after authority, outside its transaction |
| `server/test/nx144_gift.test.js:407` | NX144 far, sleeping and unrelated-interior NPCs retain owned units |
| `server/test/nx144_gift.test.js:419` | NX144 real NPC80 schedule accepts current/2s latency positions and rejects dry-only shelter spoofing |
| `server/test/nx144_gift.test.js:442` | NX144 durable purchase proof rejects tag tampering |
| `server/test/nx144_gift.test.js:442` | NX144 durable purchase proof rejects price tampering |
| `server/test/nx144_gift.test.js:442` | NX144 durable purchase proof rejects source tampering |
| `server/test/nx144_gift.test.js:442` | NX144 durable purchase proof rejects account tampering |
| `server/test/nx144_gift.test.js:442` | NX144 durable purchase proof rejects amount tampering |
| `server/test/nx144_gift.test.js:442` | NX144 durable purchase proof rejects fingerprint tampering |
| `server/test/nx144_gift.test.js:442` | NX144 durable purchase proof rejects missing_debit tampering |
| `server/test/nx144_gift.test.js:458` | NX144 concurrent same-request buys and competing gives across service instances have one debit/consumption |
| `server/test/nx144_gift.test.js:480` | NX144 rollback at purchase receipt leaves no partial debit, consumption, relationship or event |
| `server/test/nx144_gift.test.js:480` | NX144 rollback at purchase aggregate SQL leaves no partial debit, consumption, relationship or event |
| `server/test/nx144_gift.test.js:480` | NX144 rollback at purchase before commit leaves no partial debit, consumption, relationship or event |
| `server/test/nx144_gift.test.js:480` | NX144 rollback at give state leaves no partial debit, consumption, relationship or event |
| `server/test/nx144_gift.test.js:480` | NX144 rollback at give receipt leaves no partial debit, consumption, relationship or event |
| `server/test/nx144_gift.test.js:480` | NX144 rollback at give before commit leaves no partial debit, consumption, relationship or event |
| `server/test/nx144_gift.test.js:523` | NX144 does not swallow unknown or SQL RangeError (range-prototype) |
| `server/test/nx144_gift.test.js:523` | NX144 does not swallow unknown or SQL RangeError (range-sqlstate) |
| `server/test/nx144_gift.test.js:533` | NX144 durable restart replays purchase/give receipts and cannot consume the unit again |
| `server/test/nx144_gift.test.js:548` | NX144 concurrent new buys obey funds and concurrent buy/give plus per-NPC slot never lose a unit |
| `server/test/nx144_gift.test.js:573` | NX144 flag-off has no IO/routes and stop prevents new work; catalog availability is lazy and fail closed |
| `server/test/nx145_world_buy_relationship.test.js:184` | NX145 real world-buy + authenticated NPC GET: four debits, +1 each until the +3 cap |
| `server/test/nx145_world_buy_relationship.test.js:210` | NX145 real 59/60-point purchases: full and discounted receipts each earn one, including the threshold crossing |
| `server/test/nx145_world_buy_relationship.test.js:238` | NX145 original purchase time selects the operator in both shift directions; SQL milliseconds are floored |
| `server/test/nx145_world_buy_relationship.test.js:265` | NX145 delayed reconciliation uses the reducer application day and consumes the capped fourth receipt forever |
| `server/test/nx145_world_buy_relationship.test.js:289` | NX145 same/new request replay and concurrent drains keep one durable gain per purchase |
| `server/test/nx145_world_buy_relationship.test.js:309` | NX145 pending real purchases drain concurrently, survive a database restart, and cannot reuse a capped receipt tomorrow |
| `server/test/nx145_world_buy_relationship.test.js:338` | NX145 200 terminal refusals cannot starve an eligible receipt across bounded drains and a disk restart |
| `server/test/nx145_world_buy_relationship.test.js:382` | NX145 source validates account, kind, exact immutable full/discount item identity and excludes non-purchases |
| `server/test/nx145_world_buy_relationship.test.js:425` | NX145 query/content faults and relationship rollback leave no receipt or notification and retry cleanly |
| `server/test/nx145_world_buy_relationship.test.js:476` | NX145 real route rollback, uncommitted source, account/client spoofing never create a gain |
| `server/test/nx145_world_buy_relationship.test.js:509` | NX145 lazy production map/tables and untouched loader discover all five authored roles |
| `server/test/nx145_world_buy_relationship.test.js:527` | NX145 missing/corrupt map, prices, schedule or paths throw transiently; no terminal null for broken content |
| `server/test/nx90_claim_relationship.test.js:90` | NX90 real converted street favour claim and authenticated GET award the giver +10 |
| `server/test/nx90_claim_relationship.test.js:135` | NX90 foreign, unclaimed and HTTP-spoofed facts cannot grant relationship points |
| `server/test/nx90_claim_relationship.test.js:151` | NX90 relationship rollback leaves no receipt/event and a committed quest retries on state |
| `server/test/nx90_claim_relationship.test.js:172` | NX90 transient source query faults create no refusal receipt and succeed on retry |

## Additional selected-test comparison

Each of the following names fails identically on the pinned base on this Mac and is listed as `base/env`. `selected-base-results.json` records the exact per-file command, selector working directory/preload, exit and log. The base runner restores only the five owned API source files, then restores their exact implementation bytes (`selected-base-restore.json`). The two NX112 commit-state failures pass after committing (6/6); the native crash above is an additional unresolved validation limitation; it does not replace or excuse the 64 confirmed fixture regressions.

| Classification | File:line | Failure name |
| --- | --- | --- |
| `base/env` | `tests/npc4_gpulock.test.mjs:4` | QA queue can poll sooner without zero-delay spinning or changing default timing |
| `base/env` | `tests/v2/i1e_activation.test.mjs:153` | I1e smoke timeout cleans a real detached grandchild before returning |
| `base/env` | `tests/v2/nx07_migration_scope.test.mjs:12` | NX07 migration scope: migration 220 target accepts current catch-up |
| `base/env` | `tests/v2/nx07_migration_scope.test.mjs:17` | NX07 migration scope: G9r migration 240 target accepts current catch-up |
| `base/env` | `tests/pages/build_pages.test.mjs:175` | kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD |
| `base/env` | `tests/pages/build_pages.test.mjs:449` | deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản |
| `base/env` | `server/test/i1a_economy.test.js:50` | I1a durable reopen across VN midnight preserves fleet remainder, accrual identity and collection replay |
| `base/env` | `server/test/i1e_internal.test.js:24` | I1e rejected options and startup timeout leave no generated fixture or child |
| `base/env` | `server/test/nx140_gateway_seq_fuzz.test.js:9` | NX140 observes a swallowed synchronous handler throw |
| `base/env` | `server/test/nx140_gateway_seq_fuzz.test.js:24` | NX140 observes an asynchronous handler rejection |
| `base/env` | `server/test/nx140_gateway_seq_fuzz.test.js:39` | NX140 seeded valid sequences preserve policies, canary and cleaned memory |
| `base/env` | `server/test/nx91_lifecycle.test.js:20` | NX91 normal enabled directory discovery links the real eat provider before serving requests |

The I1e smoke cleanup test uses Linux `/proc` and left its worker alive after failing. Only the verified owned test worker and descendants were stopped so the selector could continue (`selector-process-tree.json`, `selector-env-cleanup.json`). The same worker hang and scoped cleanup were reproduced on base; the primary assertion still fails with the same `/proc` error. Pages completed normally, including its stubbed dry-run deployment guard test; its existing source-context guard failures match base. No real deployment was performed.

## Provides

All seven expressions match (`provides.json`), and behavior is tested by the new regression: exported async `gateActor`, exported `ACTOR_GATE_VERSION='actor-gate/1'`, and `gateActor` use in npc, badges, resident, tour_stamps, and google. The census and HTTP tests exercise the owned route behavior, beyond source-pattern checks.

## NX170 (2026-11-12)

- `verifyAccess` chứng minh danh tính, không cấp quyền chơi. Gọi cổng actor sau xác thực và trước `ensure()`, drain completion, receipt hoặc ghi trạng thái; đọc tuổi từ CSDL, giữ thứ tự deleted -> banned -> age -> playtime và mốc 0 giờ VN.
- Thiếu dịch vụ bắt buộc phải trả 503. Fixture API tự dựng phải cấp đúng dịch vụ chat/playtime; không nới cổng thật để phục vụ fixture cũ.
- Gỡ liên kết danh tính là quyền riêng tư tự phục vụ: kiểm chủ tài khoản và bia mộ, áp limiter có sẵn, giữ đường này mở khi bị cấm hoặc hết giờ chơi. Không kéo cổng chơi vào xoá tài khoản/xuất dữ liệu/báo cáo an toàn.
- Census có adapter `kind: none` sẽ giữ gap tĩnh dù route đã có limiter. Khi fixture thuộc phạm vi chỉ đọc, truyền bản sao policy qua hook đã công bố và kiểm trace bucket thật; báo cả kết quả mặc định để tránh nhận sai đã sửa fixture.

## NX170FU validation (2026-11-12, Linux box)

File-content preconditions passed before edits; the working tree was clean. The box has Node v24.21.0 and neither root nor server `node_modules`. No dependencies were installed. Baseline files, the original 64-name list, command logs and a SHA-256 manifest of the gate, five API modules, census script and NX102 fixtures are saved under `/work/evidence/nx170fu/`. No Git ancestry or commit IDs were used to establish preconditions.

Fixture changes provide `chat.isBanned` and `playtime.blocked`; NX144 builds `createPlaytime` on the fixture database and injected clock. The durable-budget test keeps its age/session, successful purchase and single-debit assertions. It remounts after editing the durable budget from 3600 to 3599 seconds because the real service caches today's budget. Its Date clock matches the fixture clock for exact Vietnam reset metadata. The additional NX170 unit test rejects public-demo bands `u12`, `12-13`, `14-15`, null, undefined and unknown with 403 `age_blocked`, before playtime, and accepts `16-17`/`18+`.

Required commands use `node --test --test-concurrency=1 --test-timeout=1200000 --test-reporter=tap <files>` from the repository root. `required-runs.json` records exact arguments, exits and counts:

| Run | Result in this box | Evidence |
| --- | --- | --- |
| Four migrated fixture files | Exit 1; four file-load failures, missing `jose`; all 64 historical names unexecuted | `fixtures-final.tap`, `name-comparison.json` |
| `server/test/nx170_actor_gate.test.js` | Exit 1; file-load failure, missing `jose`; original seven and added eighth test unexecuted | `actor-gate-final.tap` |
| `server/test/nx102_route_census.test.js` | Exit 1; 3 pass / 8 fail / 0 skip; live cases cannot import `ws`; no new-gap result available | `route-census-final.tap` |
| `node --check` on all five changed JavaScript files | 5 pass / 0 fail | `syntax-checks.json` |

The unchanged snapshot was also attempted before fixture edits (`baseline.tap`, `baseline-run.json`): the same missing dependencies prevented behavioral comparison. The 64-name comparison therefore reports unavailable execution, not resolved regressions. Step 2 is not fully green, so readiness remains NO-GO.

The selector ran with `--files-from /work/evidence/nx170fu/changed-files.txt --run --no-cache --test-timeout 1200000`, using the six WRITE_SET paths instead of a historical Git base. It selected 38/1,423 files without a full-suite fallback. Literal result (`test-select.log`, `selector-summary.json`):

```text
TEST_SELECT pass=484 fail=39 files=38 ms=727662 skip=17
```

These broader logs include missing `jose`, `ws` and `@electric-sql/pglite`, plus NX153 checks requiring an unavailable historical revision. No ancestry replay or new-regression attribution is claimed. `git diff --check` passes; `scope.json` records exactly the six permitted files, and `readonly-integrity.json` confirms all ten protected files retain their original SHA-256. No test skip/todo or assertion relaxation was added.

The primer's default acceptance CLI computes a root commit using Git ancestry, which this task prohibits. File-content checks are recorded in `content-audit.json`; final commit and clean-tree verification are recorded in `commit-state.json`.

## NX170FUFU native Mac validation (2026-11-12)

| Test file | Pass | Fail | Skip | Duration (ms) |
| --- | ---: | ---: | ---: | ---: |
| `server/test/anticheat_review.test.js` | 6 | 0 | 0 | 4839.051 |
| `server/test/nx144_gift.test.js` | 48 | 0 | 0 | 31996.979 |
| `server/test/nx145_world_buy_relationship.test.js` | 14 | 0 | 0 | 11613.975 |
| `server/test/nx90_claim_relationship.test.js` | 8 | 0 | 0 | 6595.148 |
| `server/test/nx170_actor_gate.test.js` | 8 | 0 | 0 | 15226.631 |
| `server/test/nx102_route_census.test.js` | 11 | 0 | 0 | 36971.717 |
| **Total** | **95** | **0** | **0** | **108183.062** |

| Acceptance check | Native Mac result |
| --- | --- |
| Dependencies | `jose`, `ws` and PGlite resolve through the existing `server/node_modules`; no install required |
| Historical NX170 regressions | All 64 original names pass; exact comparison in `required-summary.json` |
| Actor gate | All eight tests pass, including `NX170 public demo rejects every age band except 16-17 and 18+` |
| Production route census | 309 routes; 249 controls; 1494 probes; 0 coverage errors; 0 new gaps |
| NX170 owned census | 25 baseline rows; 23 resolved; 2 intentional privacy unlink rows remain; 0 rejected writes |
| New fixture regression | Exhausted-minor TOUR write returns 403 with no stamp/action; 3599-second minor and adult controls pass; fails on pinned fixture with 200 instead of 403 |
| Evidence | `docs/NX170FUFU_REPORT.md`; `/Users/macstudio/hp-world-work/jobs-out/NX170FUFU/required-final.log` and `required-summary.json` |

STATUS: GO
