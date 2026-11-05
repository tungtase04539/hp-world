# G0b — missing integration contracts, 2026-11-05

Stopped at the mandatory Step 0.3 gate before changing runtime code. The merged G0a2 files exist, but they do not supply the module-level, flag-aware `v2bus` emitter required by item 4, the `v2push` wire formatter/event mapping required by items 2 and 5, or the client initialization entry required by item 6. Creating replacements or modifying those protected files is expressly prohibited. This is a report-only delivery; Stage 1 must not treat it as the G0b wiring merge.

## Base and scope

- Worktree: `C:/Users/Admin/hp-world-work/phaseD/jobs/wt/G0b`, branch `fix/G0b`.
- Pinned launch base: `89639d21210d3a290dcf547ab5b68af02a162006`; it contains G0a2 merge `27b3fe67` and report commit `b96852a2`.
- Initial working tree was clean. Only `docs/G0b_REPORT.md` is added to the repository. No hook, dependency, test, migration, generated file, CONTRACTS section or KNOWLEDGE section is changed, following the specific instruction to commit only the report on a missing core contract.
- Evidence: `C:/Users/Admin/hp-world-work/jobs-out/G0b/evidence/g0b/`. Queue copy: `C:/Users/Admin/hp-world-work/jobs-out/G0b/G0b_REPORT.md`.
- No base worktree was created: the stop gate was reached before implementation and baseline-suite setup. There is consequently no G0b base worktree to remove. No browser, listener, container, network request, push, deployment or sub-agent was used.

## Contracts read and missing interfaces

Read CLAUDE.md and relevant KNOWLEDGE multiplayer/economy/testing sections, all of `docs/v2/CONTRACTS.md`, both G0a reports, the required shared barrel/economy/bus catalog, all three server v2 files, the client registry, phone declarations, economy table and harness. Rechecked source line numbers and the attached BUILD_PLAN G0 section. `contracts_used.txt` inventories every inspected/exercised contract symbol and its definition; no symbol is used by a runtime hook in this delivery.

| Required contract | Actual source and evidence | Expected location / consequence |
|---|---|---|
| Module-level `v2bus.emit(kind,payload)` with flag-off no-op | `server/src/game/v2/bus.js:3` exports only `createV2Bus`. Its returned `emit` at line 10 validates and delivers independently of the server flag. With `V2_ENABLED=0`, the diagnostic factory subscriber receives one valid event. `registry.js:8` creates a separate local instance. | BUILD_PLAN.md:56 and G0b item 4 require imports usable by the six factories without app injection. CONTRACTS.md:285 documents only the factory; :289 provides an app service. No singleton or binding contract exists. **Core blocker.** |
| `v2push` event/payload formatter and numeric EVENT mapping | `server/src/game/v2/push.js:2` exports string `PUSH_KINDS`; :3 exports `createV2Push`; :7-8 call `send(target,kind,payload)`. The diagnostic receives `[{accountId:'account-a'},'v2.till.filled',{accountId:'account-a',shopId:'receipt-1',amount:1000}]`, not a numeric kind/int32-args payload. No app.bus event name or formatter is defined there. | BUILD_PLAN.md:56 and G0b items 2/5 require the gateway subscriber and reserved wire names/range. CONTRACTS.md:287-289 describes injected callbacks and leaves `opts.send` defaulting to a no-op. The permitted main.js import/feature row supplies no opts, and `main.js:251` calls only `mod.register(app)`. Inventing the bridge or string-to-int32 encoding would create a substitute. **Core blocker.** |
| Client registry initialization entry with `gameCtx` | `js/v2/registry.js:3` supplies `isV2Enabled`; :11 supplies only `createV2Registry()`, whose returned methods are `registerSolo`, `solo`, `features` (:14/:20/:21). No init entry, host context contract, installed registry or effectful import exists. | G0b Step 0.3/item 6 and BUILD_PLAN.md:56 require the guarded registry entry. CONTRACTS.md:326 documents the isolated adapter map and explicitly says nothing registers on import. Calling the factory and discarding its result would not initialize the game. **Core blocker.** |
| Reusable resolved server enable decision | `parseBool` at `server/src/game/v2/registry.js:3` is a string parser. The actual decision is local at :6: `opts.enabled ?? app.config?.v2?.enabled ?? parseBool(process.env.V2_ENABLED)`, with only strict boolean true enabling. | G0b Step 0.4 requires one source for gateway, ledger and emitter. There is no exported accessor for that resolved decision and no documented second env-read pattern for the app-less ledger. Additional integration gap. |
| `hp-photo-shot` detail schema | No occurrence of `hp-photo-shot` or its detail contract in `docs/v2/CONTRACTS.md`, `js/shared/v2/**`, `js/v2/**` or server v2 modules. BUILD_PLAN.md:56 specifies only “pose metadata.” | G0b item 8 forbids inventing the fields. Required detail keys, units and optional fields need a contract before the one-line dispatch can be written. Additional integration gap. |
| Durable lot-refund reference and alternate-key replay format | The policy exists at CONTRACTS.md:43. `js/shared/v2/own.js:67` uses `purchase:<lotId>:<claimSerial>`; :85 uses `refund:<purchaseKey>` and separate `lotId`/`purchaseKey` fields in its in-memory ledger. `quest3_store.js:33` has no reference argument, and :42 persists no lot/reference column. | G0b item 3 requires recognizing the same purchase under a different refund idempotency key. CONTRACTS does not document how that reference is encoded in the existing fixed ledger signature. The in-memory format is present; a durable alternate-key binding is unspecified. Additional integration gap, not a claim that ledgerLimit or its table is missing. |

These findings concern the integration interfaces, independently of the service-payment conflict already disclosed by G0a2. The existing registry correctly makes zero app calls while disabled; it is not being reported as violating that particular contract.

## Existing symbols confirmed

| Symbol / data | Definition |
|---|---|
| `register`, `parseBool` | `server/src/game/v2/registry.js:5`, :3; enabled decision :6 |
| `createV2Bus`, returned `emit/on/size` | `server/src/game/v2/bus.js:3`, :10/:18/:23 |
| `createV2Push`, `PUSH_KINDS` | `server/src/game/v2/push.js:3`, :2 |
| `BUS_EVENTS`, `validateBusEvent` | `js/shared/v2/bus_events.js:7`, :44 |
| Six legacy event rows | `js/shared/v2/bus_events.js:8-13` (listed below) |
| `isV2Enabled`, `createV2Registry` | `js/v2/registry.js:3`, :11 |
| `V2_APPS` | `js/phone/v2_apps.js:2`; jobs4, shop4, fleet, house, so, album, rep, origin, npc-contacts |
| `ledgerLimit` | `js/shared/v2/econ.js:68`; barrel re-export `js/shared/v2/index.js:2` |
| Ledger defaults/kinds/wallet cap | `content/v2/economy.json:88-89`, :90, :33 |
| `SoloStore` / `assertSoloStore` | `js/shared/v2/index.js:8-10` |
| `loadTables`, `fakeHost`, `createMemorySoloStore` | `tests/v2/harness.mjs:3`, :7, :11 |
| `PROTO_VERSION`, `EVENT`, `CAPS` | `js/shared/protocol.js:5`, :110, :153 |

## Per-hook disposition

Every runtime file has **0 added lines** relative to the pinned launch base. No flag-on behavior was implemented or claimed. Existing bytes are unchanged; this is source preservation, not execution of the requested full-server equality acceptance test.

| Item / file | Result |
|---|---|
| 1 `server/src/main.js` | No feature row added; the registry's existing disabled behavior was checked independently. |
| 2 `server/src/game/gateway.js` | No subscriber added; missing wire bridge/formatter. Anti-cheat paths untouched. |
| 3 `server/src/game/quest3_store.js` | Base assertion and SQL retained byte-for-byte; no widened limit/refund hook. |
| 4 `server/src/game/{life,life2,quan,interiors,jobs3,economy}.js` | No emit lines added; missing module-level emitter prevents all sites. No post-commit/replay behavior claim. |
| 5 `js/shared/protocol.js` | No new codes reserved. Existing own properties use unique values 1-20, including hidden 17/18/19; version remains 1. CONTRACTS gives neither v2 EVENT property names nor a wire mapping, so the code-allocation exception cannot be used. No v2 CAPS bit is defined. |
| 6 `js/main.js` | No hunk or dedicated runtime commit; missing initialization entry. |
| 7 `js/phone/apps.js` | No registration changes. `V2_APPS` exists, but the global stop rule applies. routes.js untouched. |
| 8 `js/ui/photo4.js` | No dispatch; missing metadata schema. |
| 9 Docs | Only this report. Append-only CONTRACTS/KNOWLEDGE hooks sections were not added because no hooks exist and Step 0.3 requires a report-only commit. |

The six catalog events are `v2.legacy.life.drink`, `v2.legacy.life2.checkin`, `v2.legacy.quan.sale`, `v2.legacy.interiors.enter`, `v2.legacy.jobs3.shift_paid`, and `v2.legacy.economy.purchase` (`bus_events.js:8-13`; CONTRACTS.md:260-265/:283). Their described source actions are drink/stamp/buy/join/finish/buy. This is not the single-missing-event PARTIAL exception: the shared emitter is absent. Activity/fishing/kite, interior meal/play and spin names are not invented here.

## Ledger policy and current enforcement

| Kind | Requested off policy | Table's requested on policy | Actual after this report |
|---|---|---|---|
| house_buy, front_buy, shop_upgrade, fleet_buy | Nonzero integer within ±1,500,000 | Debit down to -50,000,000; other credit cap unchanged | Base ±1,500,000 regardless of flag |
| front_refund | Nonzero integer within ±1,500,000 | Credit up to 50,000,000 matching the same account/lot purchase, once | Base ±1,500,000; no new purchase/refund checks |
| Existing / other sources | Nonzero integer within ±1,500,000 | Unchanged | Unchanged |

`ledgerLimit` returns 50,000,000 for all five table kinds and 1,500,000 for a normal other kind. This was verified without a database. The existing wallet SQL still bounds balances to 0..2,000,000,000 (`quest3_store.js:44`). Requested amount-edge, wrong/missing/other-account purchase, duplicate refund, idempotent replay and wallet-bound database tests were **not run**: item 3 was not reached. No claim of on-flag acceptance is made.

## Verification performed and acceptance not reached

Command: `node --test --test-reporter=tap tests/v2/server_registry.test.mjs tests/v2/client_registry.test.mjs` — **7 pass, 0 fail**, exit 0. Existing files are untouched; raw TAP is `existing_contract_tests.txt`. Relevant exact test names:

- `registry defaults off with zero app calls; enabled only provides v2bus and onStop`
- `new server modules have no routes, timers or existing-server dependency`
- `push routes exact catalog targets and stop removes every listener`
- `client opt-in is pure and defaults false; registry enforces SoloStore and isolates instances`

Evidence-only `contract_probe.mjs` exits 0 and records `contract_probe.json`: exact export lists, zero app accesses with env unset/0/false/off/no, a valid factory event delivered while env is 0, raw string/object push callback arguments, enabled registry's provide/onStop calls and 17 isolated subscriptions, pure client opt-in, nine phone IDs, table limits and protocol values. These are diagnostic assertions of the gaps, not new G0b acceptance tests.

The two requested G0b test files were not created, so no red-on-base failure lines exist. Full base/final client and server suites, comparison by test name, live-client byte tests, three-load boot smoke, screenshots, diag and waterbfs were not run after the mandatory stop. No base failure is inferred from G0a2's historical report, and no suite/visual gate is claimed passed. Dependencies were not installed. No TCP port or GPU session was opened.

## Diff audit

The final audit records the pinned launch-base diff and the literal moving-noibo diff. Other lanes advanced noibo during Step 0; the differences against that moving reference include upstream changes absent from this checkout. No attempt was made to merge, revert, or modify another lane's work. The G0b change against its launch base is only this added report.

<!-- G0B_DIFF_BEGIN -->
Pinned-base name/status: `A docs/G0b_REPORT.md`.

`git diff --numstat 89639d21210d3a290dcf547ab5b68af02a162006`:

```text
138	0	docs/G0b_REPORT.md
```

Literal `git diff --numstat noibo` captured with noibo at `e7838a4d30d921acde3a945974bc0d225e6d90cd`:

```text
1	50	KNOWLEDGE.md
0	95	docs/E8_REPORT.md
138	0	docs/G0b_REPORT.md
4	34	js/assets.js
0	3	js/device.js
2	4	js/landuse.js
9	29	js/lm/nhnn.js
32	40	js/main.js
0	62	js/npc4.js
0	307	js/warmup.js
2	2	tests/a15_water_edges.test.mjs
0	52	tests/e8_kerb_stone.test.mjs
0	79	tests/e8_nhnn_rail.test.mjs
2	2	tests/ios_tier.test.mjs
0	41	tests/mobile_boot.test.mjs
0	98	tests/perf1_player.test.mjs
0	113	tests/perf1_stall_metrics.test.mjs
0	54	tests/perf1_uploads.test.mjs
0	254	tests/perf1_warmup.test.mjs
44	169	tools/qa/j3_stall_probe.mjs
2	2	tools/qa/j3_stall_probe.sh
0	117	tools/qa/perf1_frames.mjs
0	153	tools/qa/perf1_hoststate.mjs
0	89	tools/qa/perf1_ssim.py
0	61	tools/qa/perf1_stall_gate.mjs
```

The additional rows above are upstream-only differences, not G0b edits. The literal moving-ref allowlist gate is not claimed passed.
<!-- G0B_DIFF_END -->

## Handoff

A serialized G0 contract follow-up must supply and document the module-level emitter/binding, shared enable decision, v2push wire event/formatter and EVENT names/mapping, client initialization/context contract, photo metadata schema, and durable lot-refund reference encoding. Then rerun G0b from the updated base with its required red/green tests, full suite comparisons and host smoke. The existing flag helper, phone list and ledger limit table are present and should be reused.

`content/v2/*.json` is not included by `tools/pages_manifest.json` yet; REL2/I1 must add it before any public build with v2 enabled. `js/**/*.js` is already covered at line 153. The planned PERF1F/X0a/X0b main.js rebase coordination remains with the orchestrator; this delivery contributes no main.js hunk (PERF1F merged into moving noibo during the audit).

STATUS: NO-GO: missing contract module-level v2bus; v2push wire formatter/EVENT mapping; client registry initialization entry
