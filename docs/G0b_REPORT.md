# G0bFFU — G0b Part 2, 2026-11-05

Implemented bindings across all nine requested hook areas, with passing new tests and no new failing test names in the base/final comparison. This is a **PARTIAL** delivery: area pushes lack an authoritative session-area producer; several requested activity results have no catalogued event; the unchanged v2 purity test fails on both trees; real-GPU screenshot review remains pending. These limits are not counted as completed acceptance gates.

The supplied container snapshot is `44ec32b` (flattened history, containing G0bF Part 1 and G18a). Local `noibo` is pinned to that snapshot; the host merge object `81a06a9e` is not available here. Worktree `/work/repo`; comparison worktree `/work/base`; raw evidence `/work/evidence/g0b/`. The original Windows HOST paths are not mounted. Existing server dependencies and global browser tooling were used without installs. No protected contract implementation, existing test, asset, dependency, migration, generated source, push, deployment or sub-agent was changed/used.

## Contracts used and gaps

Read CLAUDE.md, the relevant multiplayer/economy/testing knowledge, the full v2 contracts, both G0a reports, G0bF report, the required shared/server/client modules, table and harness before implementation. `contracts_used.txt` records exact definitions and event rows. The symbols used by the bindings are:

| Symbol / contract | Definition |
|---|---|
| `register(app,opts)`, `parseBool` and enable precedence | server/src/game/v2/registry.js:5, :3, :6; docs/v2/CONTRACTS.md:289 |
| Stable `v2bus`, `emit`, `on`, `size`; bind/stop semantics | server/src/game/v2/bus.js:31–34; lifecycle contract at docs/v2/CONTRACTS.md:291 |
| `V2_PUSH_EVENT`, `V2_PUSH_CODES`, formatter `toV2Push` | js/shared/v2/push_wire.js:5, :32, :36; registry's existing `createAppV2Send` at server/src/game/v2/push.js:17 |
| `BUS_EVENTS`, six legacy fact schemas, `validateBusEvent` | js/shared/v2/bus_events.js:7–13, :44 |
| `ledgerLimit`, `validId('lot',…)`, direction/amount table | js/shared/v2/econ.js:68; ids.js:116; content/v2/economy.json:87–120 |
| Additive `ledger(...,reference=null)` and canonical refund keys | docs/v2/CONTRACTS.md:345 |
| `init(gameCtx)`, `getV2Enabled`, pure `isV2Enabled` parser | js/v2/registry.js:36–37, :3; docs/v2/CONTRACTS.md:388 |
| `V2_APPS` | js/phone/v2_apps.js:2 |
| `registerPhoneApp`, `visiblePhoneApps`, `resolveIconName` | js/phone/registry.js:23, :28; js/ui3/icon.js:9 |
| `EVENT.V2_*`, `CAPS.V2`, `ACTION.CAPS`, `STAT.HUNGER/STAMINA` | js/shared/protocol.js:134–150, :173, :88, :226 |
| Existing EVENT encoder; public `net.social.on/action/enabled` | js/shared/codec.js:445; js/net/net.js:193, :1961 |
| `hp-photo-shot` schema and `rememberPhoto` returned identity | docs/v2/CONTRACTS.md:325; js/ui/tour-photos.js:4 |

No core Step 0.3 interface is missing in this snapshot. The singleton is inert before enabled registration and after stop; registry registration while disabled makes zero app calls. The gateway uses the documented `config.v2?.enabled ?? parseBool(process.env.V2_ENABLED)` decision once, strict boolean true. The app-less ledger observes the same registry lifecycle through `v2bus.size()>0`: enabled registry installs 17 push subscriptions; unbound size is zero. It does not independently reread env. This assumes the documented singleton lifecycle and fixed push catalog; it is not a new flag accessor.

Two integration gaps remain. There is no authoritative producer assigning K1–K8 to live sessions, and content/v2/places.json has null positions. Gateway filtering only matches an explicitly assigned `session.area`; unassigned sessions receive no area messages. Tests assign the field to prove filtering, not to claim a production classifier. Separately, the catalog supplies only the six legacy facts below; generic activity/fishing/kite results, interior meal/buy/play and spin names are absent. Those sites are skipped without inventing names or repurposing unrelated facts.

## Hook implementation and disabled proofs

`+/-` below is actual git added/deleted lines against the pinned base, not just net growth. Server test names are abbreviated here and appear in full in the logs/test file.

| Item | File:line | +/- | Enabled behavior / proof while disabled |
|---|---|---:|---|
| 1 | server/src/main.js:71, :122 | +2/-0 | One import and final `game/v2` feature row. Full FEATURES test compares routes, per-event subscribers and timers with that row filtered out, for env unset and `0`. |
| 2 | server/src/game/gateway.js:59, :819, :1304 | +15/-1 | One gated `v2push` subscriber plus gated CAPS.V2 negotiation. Live gateway/codec test checks exact personal bytes, legacy exclusion, invalid envelopes, area filtering and RESUME reset. Disabled handler count is zero and legacy caps/bytes stay unchanged. |
| 3 | server/src/game/quest3_store.js:38 | +25/-2 | Directed table limits and durable canonical refund below. Table read lazily only for enabled v2 kinds. Three DB tests cover edges, refunds, wallet bounds, replay and shutdown. Legacy SQL and deferEconomy hashes equal base. |
| 4 | Six game modules, table below | +22/-9 total | One import and one emit site per module, after resolved transactions. Fresh-success markers exclude replays and rollbacks. Real PGlite tests prove once/after-commit/no-op and deep-equal off/on return values. |
| 5 | js/shared/protocol.js:227 | +1/-0 | Reuse STATS comment only: Part 1 already reserved all EVENT/CAPS codes. Protocol test pins enumeration, version and exact old EVENT bytes. |
| 6 | js/main.js:903 | +3/-0 | One three-line dynamic init block immediately after registerQuanPhone, no imports added. `params.get('v2') === '1'` is the documented bootstrap parser rule. Off module request set equals base. Own commit `487cb89`. |
| 7 | js/phone/apps.js:126 | +29/-1 | Enabled second install takes gameCtx, loads V2_APPS, installs lazy mounts and negotiates CAPS through existing public net.social API. No-argument legacy install is unchanged; off registers nothing extra and fetches no v2 list. |
| 8 | js/ui/photo4.js:106, :112 | +7/-1 | Capture immutable metadata before toBlob; one guarded hp-photo-shot dispatch immediately after accepted rememberPhoto identity. Actual rendered-handler test exercises off/abort/generation/empty paths and mutation during toBlob. |
| 9 | docs/v2/CONTRACTS.md:434; KNOWLEDGE.md final G0b section | Append only | Hook inventory, limitations and evidence; this report contains the final acceptance disposition. |

The minimal success markers in item 4 add bookkeeping beyond the import/emit expressions. Item 8 needs four snapshot lines as required by the newer Part 1 contract, beyond the original illustrative one-dispatch-line budget. Both are disclosed in the exact diff; no unrelated paths were refactored. The photo contract explicitly requires the accepted Blob, photoId and frozen pre-toBlob camera/avatar metadata; it supersedes the old illustrative no-image/last-pose text. No extra pose/filter fields or network upload were invented.

Phone app IDs are exactly `jobs4, shop4, fleet, house, so, album, rep, origin, npc-contacts`; solo policy comes from `soloOk`. Icons resolve to existing sprite symbols. Missing modules render `{vi:'Sắp mở',en:'Coming soon'}`. Generation checks stop delayed imports from replacing the next screen. Imports occur only on mount. CAPS.V2 is announced only after enabled init, also on reconnect, while retaining the existing capability bits. routes.js and its PHONE_APPS/PHONE_REDIRECTS/PHONE_GROUPS snapshots are untouched.

The static-import grep in `static_import_grep.txt` has no match for v2/v2_apps in main/apps/photo. The client scan also checks the exact guarded dynamic import and photo dispatch. The server equality test exercises env unset and explicit `0`; a separate test proves config false overrides env true. The six module tests execute real success paths while off and compare the results with enabled paths. Legacy events have no direct wire mapping, and off singleton emits cannot deliver EVENT bytes.

## EVENT reservation and ledger rules

Part 1 reservations remain non-enumerable and unchanged: `V2_SHIFT_DONE=64`, `V2_SHOP_SALE=65`, `V2_TILL_FILLED=66`, `V2_LOT_CHANGED=67`, `V2_QUEUE_OFFER=68`, `V2_SO_SEEN=69`, `V2_SO_CONFIRMED=70`, `V2_RELATIONSHIP_GAIN=71`, `V2_STREET_START=72`, `V2_STREET_END=73`, `V2_REP_UPDATED=74`, `V2_CUP_UPDATED=75`, `V2_NEEDS_BUFF=76`, `V2_SERVICE_DONE=77`, `V2_FLEET_CHANGED=78`, `V2_HOME_CHANGED=79`, `V2_STORY_PROGRESS=80`. Existing own codes are 1–20 including hidden 17/18/19, so there is no collision. CAPS.V2=32 is also non-enumerable. PROTO_VERSION=1, all opcodes and codec are unchanged; STATS 0x85 uses STAT.HUNGER/STAMINA for Bụng no/Sức.

The gateway accepts only catalogued numeric kinds, the exact CAPS.V2 envelope, one target selector and ≤8 dense signed int32 args. Bad kinds, >8 args, sparse arrays, fractions, overflow, NaN and ambiguous targets are dropped. Exceptions are caught and warned. Only active sessions with CAPS.V2 receive frames. RESUME clears negotiated caps until the client advertises again.

| Source | Disabled | Enabled |
|---|---|---|
| house_buy, front_buy, shop_upgrade, fleet_buy | Nonzero safe integer within ±1,500,000 | Debit through −50,000,000; credit still at most +1,500,000 |
| front_refund | Same base ±1,500,000, reference ignored | Positive integer through +50,000,000; flow refund; canonical durable purchase match required even for small amounts |
| Existing/other sources | Nonzero safe integer within ±1,500,000 | Identical base rule |

Refund reference must be exactly `{lotId,purchaseKey}`. The lot is valid and ≤96 ASCII characters; purchase key is `purchase:<lotId>:<positive canonical safe-integer serial>`, refund key only `refund:<purchaseKey>`. Under the caller's existing account row lock, validate the persisted source `front_buy`, same account, and exact negative amount. The unique canonical refund key guarantees one refund per purchase; a different key fails `refund_mismatch`, while the same key/body returns `already:true`. A changed replay account/source/amount fails `idempotency_conflict`.

Tests cover −12M off rejection, all legacy ±1.5M edges/zero, four widened debit kinds, inclusive −50M and rejected −50,000,001, oversized other credits, valid −30M purchase/refund, wrong amount/account/lot/source/flow, missing purchase, extra reference fields, bad/zero/leading-zero/unsafe serials, alternate refund key, same-key replay and changed-body replay. They also cover a small refund, negative balances, the 2B ceiling and retry after a full wallet has room. G8 still owns persisting pending settlement/lot state and monotonically increasing the lot claimSerial across restart/reclaim.

`legacy_ledger_bytes.json` proves the original ledger CTE (SHA-256 `7e1188da1285a3aeb633914768f654f5c83db96a6756ff158f88ae449735eb48`) and deferEconomy (`714361eee5e5ad614c626a6a9ee9ee1930179b25db5882c95c4ce44887cc5379`) are byte-identical. No existing caller, economy_daily aggregation or wallet SQL bound changed.

## Emit sites

| Module:line | Exact event | +/- | Commit boundary and replay exclusion |
|---|---|---:|---|
| life.js:167 | v2.legacy.life.drink | +4/-2 | Fresh drink receipt; db.tx resolved continuation |
| life2.js:84 | v2.legacy.life2.checkin | +4/-2 | Fresh stamp receipt; db.tx resolved continuation |
| quan.js:118 | v2.legacy.quan.sale | +4/-2 | Fresh buyer receipt; emits seller/buyer, dish, quantity, cost after db.tx |
| interiors.js:123 | v2.legacy.interiors.enter | +4/-2 | Newly inserted presence after db.tx; same-room renewal excluded |
| jobs3.js:161 | v2.legacy.jobs3.shift_paid | +2/-0 | After committed wage/XP transaction, before existing onFinished; done-contract replay excluded |
| economy.js:111 | v2.legacy.economy.purchase | +4/-1 | Fresh buy receipt, committed debit amount; db.tx resolved continuation |

Every emit is outside the transaction body. The test wraps the real PGlite transaction, checks commit state inside each subscriber, forces a rollback after the action's writes, and then retries/replays. Each module succeeds with one valid event enabled, none disabled or rolled back, identical off/on return values, and no replay event. The singleton isolates subscriber exceptions. Payloads contain only the catalogued IDs and numeric amounts, no chat/names/location coordinates. Missing generic activity/fishing/kite, meal/buy/play and spin event names remain skipped.

## Red/green tests and full comparison

New server file: **13/13 pass** on final; **1 pass / 12 fail** on base. New client file: **5/5 pass** on final; **1 pass / 4 fail** on base. The protocol-only client assertion already passes on Part 1 base, as expected; both files still fail as a whole. Temporary copies of the new tests/fixture were removed from the base after the red run; all old tests stayed unchanged.

Representative exact base failure lines (full logs retain all assertions):

```text
server_new_base.txt:3: not ok 1 - G0b full FEATURES ends in game/v2; unset and explicit 0 preserve routes, subscribers, timers and wire
server_new_base.txt:29: not ok 2 - G0b enabled v2push is personal, negotiated, int32 bounded, isolated and reset on RESUME
server_new_base.txt:58: not ok 4 - G0b ledger keeps legacy edges off/on, widens only directed table kinds and loads JSON lazily
server_new_base.txt:75: not ok 5 - G0b front refund requires canonical durable same-account/lot debit, full amount and one receipt
server_new_base.txt:395: not ok 7 - G0b all six legacy facts occur once after commit, never on rollback/replay, with identical off/on returns
client_new_base.txt:9: not ok 2 - G0b boot uses one guarded dynamic registry block; phone/photo consume its resolved flag
client_new_base.txt:31: not ok 3 - G0b phone opt-in adds exact lazy apps, keeps solo policy, and negotiates CAPS on every enabled connection
client_new_base.txt:58: not ok 4 - G0b lazy phone modules mount only on demand; missing and stale loads preserve the active screen
client_new_base.txt:75: not ok 5 - G0b photo capture snapshots immutable metadata before toBlob, uses its accepted identity and ignores aborts/off
```

Targeted commands: `cd server && node --test --test-concurrency=1 test/v2_g0b_hooks.test.js`; `node --test tests/v2/g0b_client_hooks.test.mjs`; `node --test tests/v2/*.test.mjs`. Focused phone/client/G0c group: **66/66 pass** (61 existing outcomes, including g0c_bindings, plus the five new client outcomes). See server_hooks_final.txt, client_hooks_final.txt, client_focused_final.txt, v2_base.txt and v2_final.txt.

| Suite | Base total; pass/fail/skip/TODO | Final total; pass/fail/skip/TODO | Name comparison |
|---|---|---|---|
| Server npm test | 1444; 1426/2/16/0 | 1457; 1439/2/16/0 | All 1444 existing outcomes match; 13 added passing outcomes; no missing/new failing names |
| Client root + v2, raw full runs | 1996; 1886/90/19/1 | 1994; 1888/89/16/1 | No new failing name; seven raw A17 outcomes absent, separately recovered below |
| v2 standalone | 105; 104/1/0/0 | 110; 109/1/0/0 | Same inherited purity failure; five added passing outcomes |

The second final client full report omitted seven terminal A17 outcomes without a file failure. A same-tree full-file rerun without force-exit records **41/41 pass**, including all seven names (`a17_final_recheck.txt/.jsonl`). Effective final coverage is therefore **2001 outcomes**, with 1895 pass / 89 fail / 16 skip / 1 TODO. This is a composed coverage result, not the raw full-run total. The initial checkpoint full report is also retained as tests_checkpoint.*. Three base asset skips become passes on final because ignored character assets are present only in the final filesystem; the unchanged chess timing test `20 L3 middlegame searches: slice p95 <=8ms and max <=16ms` fails on base and passes on final. No performance conclusion is drawn.

Both server trees fail exactly `/probe answers PING, closes on anything else, enforces the per-socket limits` and `speed: < 1 ms per message (p99), deterministic` (p99 1.111 ms base / 1.227 ms final). The 89 shared client failures by file are: a12_n2_split 15, a13_2d 59, a3_n1_shoes 4, migration_220 2; one each in act1_chess_look, d9_identity, j5_fidelity, ld_invite, ld_queue_frontage, ld_queue_server, preship_fixset, tour_overlay_policy and v2/contracts. `suite_diff.txt` lists every failing name; client_comparison.json and server_comparison.json retain changes/duplicate-name handling.

The v2 failure is unchanged `shared modules stay pure, frozen exports and no live imports`: tests/v2/contracts.test.mjs:35 reads the G18 `story/` directory as a file and throws EISDIR on both trees. Thus the requested all-green v2 gate is **not met**. Under the root-suite DOM preload, migration_220 also has two inherited PGlite failures; those pass standalone on both trees. No protected test was weakened or repaired.

Full clients use the requested `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs tests/v2/*.test.mjs` scope, with timeout/force-exit and TAP/JSONL reporters added for inherited hanging DB cases. Server runs used npm test; appended reporter/timeout flags followed npm's file glob and were not interpreted as runner options, so complete server results are in spec format. They ran approximately 71 minutes each and were compared by nesting/name/duplicate occurrence after removing durations. Both background server children finished under the single batch waiter; no partial log is counted complete. Base exit sidecar is 1; final launcher's exit sidecar is absent, but its full Node summary and trailing failure diagnostics are retained. No final exit code is fabricated. Exact commands and raw outputs remain in evidence.

## Boot smoke, diagnostics and preservation

`tools/qa/g0b_boot_smoke.mjs` used exactly **one Chromium session and three page loads**, 640×360, SwiftShader, service workers blocked. The static server supplies the same ignored asset bytes to both trees without substituting source files. Only ports 18260–18264 were used by the new hook tests/smoke. The real-GPU screenshot review was requested asynchronously after hooks existed; no review response was received. These are functional CPU-renderer captures, not GPU/performance approval.

| Load | JS/console/failed-request/asset errors | Unique JS URLs | js/v2 or v2_apps requests | Screenshot |
|---|---|---:|---|---|
| Base | 0/0/0/0 | 369 | none | boot_base.png |
| Final default | 0/0/0/0 | 369 | none | boot_off.png |
| Final ?v2=1 | 0/0/0/0 | 384 | /js/v2/registry.js; /js/phone/v2_apps.js | boot_on.png |

Base/default JS request sets are exactly equal. Enabled init reports true and the runtime phone registry contains all nine extra declarations. All three loads enter the world; the enabled screenshot opens the phone home. Images were inspected; the small viewport does not display all extra app tiles at once. Raw requests, errors and inventories: boot_summary.json; execution: boot_run.txt.

`node tools/diag.mjs` ran its unchanged assertions on the already-loaded base/off pages through an evidence-only launch adapter, avoiding a fourth load. Both exit **1 solely for missing audit/herokit_keep_v1.json**; this inherited fixture failure is exempted by the task, not reported as a pass. Other diagnostic assertions pass. `node tools/waterbfs.mjs` reaches **5/5 destinations on both trees**, byte-identical stdout. Raw logs are diag_base/final.txt and waterbfs_base/final.txt.

`preserved-ui-hold.json` verifies all 73 checked UI/phone/Board/hold files outside the permitted apps.js change are byte-identical. Activities labels remain **Đời sống phố / Câu cá & diều / Bàn cờ**; chess Board host API v1 and fishing/kite hold split are intact. No TIER/performance tuning was made.

## Commits, diff audit and handoff

Runtime groups are separate commits, without amend/squash: `3efee83` server/gateway; `22892ae` ledger; `7477478` legacy emits; `1013cf3` phone/protocol; **`487cb89` main.js only**; `595462f` photo; `44d06ed` tests/checkpoint; `34c759b` append-only hook docs and smoke. Each commit carries the requested gpt-6-astra co-author footer. The final report is a subsequent commit.

Only the permitted 15 existing files and five new files appear against pinned noibo. All statuses are M for edit-list files and A for create-list files. CONTRACTS/KNOWLEDGE preserve their complete original prefixes. `git diff --check noibo` passes. The numstat snapshot below includes this report; machine-readable name/status and numstat are retained in evidence.

<!-- G0B_NUMSTAT_BEGIN -->
```text
8	0	KNOWLEDGE.md
168	0	docs/G0b_REPORT.md
43	0	docs/v2/CONTRACTS.md
3	0	js/main.js
29	1	js/phone/apps.js
1	0	js/shared/protocol.js
7	1	js/ui/photo4.js
4	1	server/src/game/economy.js
15	1	server/src/game/gateway.js
4	2	server/src/game/interiors.js
2	0	server/src/game/jobs3.js
4	2	server/src/game/life.js
4	2	server/src/game/life2.js
4	2	server/src/game/quan.js
25	2	server/src/game/quest3_store.js
2	0	server/src/main.js
283	0	server/test/v2_g0b_hooks.test.js
307	0	tests/v2/fixtures/g0b_base.mjs
131	0	tests/v2/g0b_client_hooks.test.mjs
106	0	tools/qa/g0b_boot_smoke.mjs
```
<!-- G0B_NUMSTAT_END -->

`content/v2/*.json` is **not yet in tools/pages_manifest.json**. REL2/I1 must add its row before any public build with v2 enabled; `js/**/*.js` is already covered at manifest line 217 on this snapshot (153 in the original spec). PERF1F/X0a/X0b should rebase their main.js hunks onto the isolated `487cb89` commit. G0/G15/R1 must supply the authoritative area assignment; G0 must catalog the skipped result facts; the purity-test owner must make its scan directory-aware. G8 owns durable claimSerial and pending settlement. Keep all these limitations visible to downstream packages.

Comparison worktree `/work/base` is removed after evidence collection. Evidence is below 20 MB and contains regular files only; no archive was extracted. No dependency or protected source edits are included. Full hooks regression comparison is complete; a fully green v2 suite, missing integration contracts and real-GPU screenshot review remain open.

STATUS: PARTIAL: nine hook areas integrated with 18 new passing outcomes and zero new failing names / area producer, uncatalogued activity results, inherited v2 purity-test repair and real-GPU screenshot review remain
