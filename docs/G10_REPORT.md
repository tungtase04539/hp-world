# G10 — pre-flight contract gate (2026-11-05)

Base: `7d9280207fdc28d2afb98ae601321b55f018e4e6` (`base`, the supplied post-G0b snapshot). Evidence: `/work/evidence/g10/`.

G10 stopped at the task's explicit pre-flight rule 3, before feature implementation. The required **STATS push channel through the G0 push module is missing**. This is an item 1.5 capability gap, not an unregistered feature that can be connected by one line. No G0 file was edited and no replacement channel or event name was invented.

## Pre-flight result

- `git status --porcelain` was empty; its raw output is `initial_status.txt` (zero bytes).
- All 17 files listed in pre-flight item 1 exist, counting the five root shared modules and the three server composition modules individually. `runtime_probe.txt` records `missing prerequisite files: []`.
- Read the project primer first, then `CLAUDE.md`, relevant `KNOWLEDGE.md` guidance, all of `docs/v2/CONTRACTS.md`, the needs/clock/economy/index rules, the ownership price helpers, required needs/ownership tables, all three server v2 composition sources, client registry, harness, and the existing life/API and gateway delivery paths. Read the requested GDD sections, BUILD_PLAN sections and owner decisions. The remaining unrelated shared-rule sources were not exhaustively audited after the blocking capability was established; no feature code was written.
- Applied the task's instruction: “If it blocks item 1 or item 2, stop with `STATUS: NO-GO: missing contract <name>`.”

## Missing contract: STATS push channel

The protocol constants exist: `S2C.STATS === 133` (`0x85`), `STAT.HUNGER === 0`, `STAT.STAMINA === 2`. Their existence does not provide a delivery API.

| Evidence on this base | Consequence for G10 |
|---|---|
| `docs/v2/CONTRACTS.md:436` says STATS is reused for Bụng no/Sức. | The intention is documented, but the push path below implements EVENT frames only. |
| `server/src/game/v2/push.js:3` derives subscriptions exclusively from catalog events marked for push. | There is no STATS subscriber or callable STATS sender. |
| `server/src/game/v2/push.js:17` exports `createAppV2Send(app)`, which calls `toV2Push(kind,payload)`. | Its only serialization contract is the catalog's EVENT invalidation envelope. |
| `js/shared/v2/push_wire.js:14` defines EVENT 64–80; `toV2Push` at line 36 requires a known catalog kind. | No HUNGER/STAMINA values or rates can be sent under a defined kind. The buff event carries only an invalidation/deadline. |
| `server/src/game/gateway.js:1307` accepts only `EVENT.V2_SHIFT_DONE` through `EVENT.V2_STORY_PROGRESS`; line 1313 always uses `encodeEvent`. | Publishing an ad hoc STATS envelope would be rejected or encoded as an EVENT. G10 cannot fix this without editing protected G0/gateway files. |

The read-only runtime probe imported the actual modules and enumerated all existing push samples:

```text
push exports: PUSH_KINDS, createAppV2Send, createV2Push
protocol STATS: 133 HUNGER: 0 STAMINA: 2
existing push frames: 17 types: 64,65,66,67,68,69,70,71,72,73,74,75,76,77,78,79,80
all catalog push frames have only EVENT envelope: true
STATS in V2_PUSH_CODES: false
```

Raw references and source snapshots are in `stats_contract_refs.txt`, `push_source.txt`, `push_wire_source.txt` and `gateway_delivery.txt`. The existing injectable `send` callback does not solve this: it still receives catalog events, and the live gateway has no STATS delivery branch.

## G0 contract names verified, not implemented by G10

Present: `evaluateNeeds(table,state,{seconds,mode,online})`, `lazyValue`, `effects(stats)` with exactly `moveMul,canRun,heavyTaskMul`, `drinkTea(table,stats)`, `refreshBuff(state,now)`, `buffQuality(tables,quality,state,now)`, `GAME_DAY_S`, `vnDay`, `isDayPlayed(minutes)`, `houseDailyCost`, `placeDailyCost`, `livingFallback`, `clampQuality`, `shiftPay`, and `SoloStore.get/set/tx` with `createMemorySoloStore` in the harness.

Present composition: `createV2Bus`, singleton `v2bus`, `createV2Push`, `createAppV2Send`, `register(app,opts)`, client `createV2Registry/init/getV2Enabled`. The successful drink fact is `v2.legacy.life.drink` with `accountId,pointId,itemId,amount,requestId`, emitted after the life transaction at `server/src/game/life.js:168`.

Also observed: the explicitly named ledger kinds in `content/v2/economy.json` are `house_buy`, `front_buy`, `shop_upgrade`, `fleet_buy`, `front_refund`. No daily-cost source names are specified in CONTRACTS. The generic ledger fallback limit exists; it does not name the daily-cost ledger kinds required by this task. G0 should specify those names before a later G10 implementation. This is recorded separately from the sufficient STATS stop reason.

## Owner #10 and wording differences

- BUILD_PLAN G10 Goal says **“quality caps when low”**. This is superseded by owner #10, GDD §12 and BUILD_PLAN G10 Acceptance: low needs affect movement/heavy-task animation only; they never reduce quality, pay, XP or money, kill, knock out, remove items or disconnect. No quality cap was built.
- “Sảng khoái” is positive only: use the G0 buff rule, refreshing the end time rather than adding duration, with the existing overall quality clamp. No G10 quality multiplier was implemented or tested.
- GDD's rounded five-minute game hour / two-hour game day differs from the actual G0 `GAME_DAY_S = 7175`; any resumed implementation must use G0's clock.
- CONTRACTS' simulator wording at line 155 treats living averages as the whole simulation cost model. The task explicitly requires per-day-played actual rent/upkeep and forbids a separate per-hour G10 debit; follow the task.
- CONTRACTS' purchased-home unpaid-utilities proposal (“Charge available funds”) differs from this task's no-partial-charge runner. Follow the task's whole-item settlement and `onShort` callback.
- GDD §12 mentions rain/sun modifiers, but `needs.json` contains neither modifier. No numbers were invented.
- The task explicitly extends BUILD_PLAN G10's write set with the new pure-rule subpath `js/shared/v2/needs/daily_costs.js`. That extension is authorized, but the file was not created because pre-flight stopped.

## G10 proposals — pending, not shipped

The task proposes a write after more than 60 real seconds since the last write, or immediately on a mode change/effect; an idle threshold of 60 seconds when absent from the table; a push throttle of 10 seconds with immediate crossings of 30/0 and buff start/end; daily settlement ordered home, then places, then staff. These remain task proposals, not implemented behavior. Rates, recovery, effect thresholds/multipliers, rents and fees must remain owned by G0 rules/tables.

Intended modes/sources remain: offline from session absence (frozen); idle/active from trusted accepted activity; running from accepted on-foot movement; heavy from a trusted internal start/end entry point if no bus event exists; bench from the authoritative seat; sleep from G7's internal home hook. No session/mode sampler or timer was added.

## G0 follow-up / I1 wiring needed

1. **G0 prerequisite:** define and implement the callable owner-only STATS API in `server/src/game/v2/push.js`, its payload/rate units, resolved-flag/CAPS behavior, and a gateway delivery path using the existing STATS opcode. Document the exact API in CONTRACTS. This needs new G0 capability and protected-file changes; an I1 one-line registration cannot supply it.
2. **G0 prerequisite:** document exact ledger source kinds usable for home rent/utilities, open-place fees, helpers and drivers, consistent with the debit API. No source names are proposed as if already contracted.
3. Server registry has no feature-registration extension; client registry has solo-adapter registration but no HUD mount hook. These are wiring-only gaps for a resumed G10. Movement, heavy-task animation, sleep and G7/G8/G9 source registrations likewise remain unimplemented. Exact one-line calls cannot honestly be supplied for modules that were not built at this stop gate; the specified future entry points are `register(app)`, `needs.heavyTask(accountId,on,key)`, `needs.sleep(q,accountId,key)` and `dailyCosts.registerSource(kind,{holdings,onShort})`, with signatures from the task, not new G0 exports.

## Verification and scope

- No new test files were created; consequently there are no new-test base failure lines or final G10 passes to claim. The five requested test groups, including owner #10 and PGlite, were **not reached**.
- Base worktree, whole client/server suites and new/inherited failure comparison were not started: the explicit pre-flight stop occurred before implementation. No suite pass is claimed.
- Diag/waterbfs and Chromium shots were not run: no client code changed and no HUD exists. The current registry cannot mount one without I1 wiring. No renderer/tier or performance claim is made.
- `git diff <base> -- server/src/game/life.js` is empty (`life_diff.txt`, zero bytes). All runtime code, flags, routes, timers, subscriptions, migrations and tests remain byte-identical to base.
- Only this report and one appended `## G10 (2026-11-05)` section in `KNOWLEDGE.md` changed. Evidence is well below 20 MB; no dependencies/assets were installed, edited or committed.

Final `git diff --name-status 7d9280207fdc28d2afb98ae601321b55f018e4e6` (staged before the report commit):

```text
M	KNOWLEDGE.md
A	docs/G10_REPORT.md
```

STATUS: NO-GO: missing contract STATS push channel through server/src/game/v2/push.js
