# G8 — Shops v2, session 1 (2026-11-05)

Item 0 found a missing mandatory G0 contract: **server feature registration through `server/src/game/v2/registry.js` without editing that file or `server/src/main.js`**. The task's explicit item-0 stop rule applies. No items 1–6 implementation, migration, new tests or visual captures were started. This is a contract-preflight result, not an implementation PASS.

The checkout supplied to this box is `4f019895d7777492a1b5af11c2945f45bbcfbc61` (`main`, commit subject `base`). It contains the G0b live hooks and durable per-kind ledger support; the registration gap remains in the actual code. The host's `noibo` ref and historical `505c05f9` are not supplied as local refs. No ref or history was reconstructed.

## Item 0 result and missing contract

`server/src/game/v2/registry.js` has only 16 lines and two exports, `parseBool` and `register`. Its full enabled path binds `v2bus`, installs `createV2Push`, calls `app.provide('v2bus',v2bus)` and `app.onStop(stop)`. It has no package list, feature callback, dynamic feature import, discovery convention or route/timer registration API. `opts` supplies `enabled`, `send` and `log` only.

`server/src/main.js:71` imports this registry; `:122` places it last in the fixed `FEATURES` list; `:252–253` validates and calls each listed module's `register(app)`. Creating `server/src/api/shop4.js` and `server/src/game/shop4_reclaim.js` alone cannot make either execute. The custom `startServer({features})` option can inject modules into a test host, but there is no production caller that discovers G8 this way. Routing a new registration through an unrelated allowed interior file would substitute a different integration path for the explicitly required G0 contract.

The existing documented registry contract at `docs/v2/CONTRACTS.md:289` describes this bus lifecycle only. The G0b hook section at `:440` documents importing the same registry last; it does not extend it to feature registration. The missing contract is sufficient to trigger the task's stop rule even though the money and ownership exports are present.

Exact searches, including exit codes, are retained in `/work/evidence/g8/contract_searches.txt`. Key lines:

```text
$ git grep -n -E 'register|feature|import|timer|route|discover|load' -- server/src/game/v2/registry.js
server/src/game/v2/registry.js:1:import {v2bus,bindV2Bus} from './bus.js';
server/src/game/v2/registry.js:2:import {createV2Push,createAppV2Send} from './push.js';
server/src/game/v2/registry.js:4:/** No feature routes, persistence or timers. G0b's gateway consumes v2push. */
server/src/game/v2/registry.js:5:export async function register(app,opts={}) {

$ git grep -n -E 'registerFeature|featurePackages|featureModules|feature-registration|feature registration|serveCustomer' -- docs/v2/CONTRACTS.md server/src/game/v2 js/v2 js/shared/v2 tests/v2
(no matches; exit 1)

$ git grep -n -E 'v2registry|features = FEATURES|mod.register|feature.register|module.register|register\(app' -- server/src/main.js
server/src/main.js:3:// `register(app)` (may be async). Work packages fill their own module files and never edit this file (the integrator
server/src/main.js:71:import * as v2registry from './game/v2/registry.js';
server/src/main.js:122:  ['game/v2', v2registry],
server/src/main.js:138:export async function startServer({ config, env, envFile, overrides, log, features = FEATURES, ports, googleVerify, supabaseConfig, supabaseVerify } = {}) {
server/src/main.js:252:      if (typeof mod.register !== 'function') throw new Error(`feature ${name} has no register(app)`);
server/src/main.js:253:      await mod.register(app);
```

No substitute registration API was created. No G0 file, existing migration, existing test, live Quán code, dependency, generated output, protected configuration or symlink was changed.

## Contracts inspected

Read the primer first, the full `docs/v2/CONTRACTS.md`, every `js/shared/v2/**/*.js` file (including `story/`), all three requested tables, server registry/bus/push, client registry/phone declarations, migration 220, harness and the current `ledger()` hook. Also read the specified GDD sections, BUILD_PLAN §0/G4/G8, owner decisions and relevant CLAUDE/KNOWLEDGE rules. Source hashes for the 33 requested contract files are in `/work/evidence/g8/contract_sources.sha256`.

The following is the complete content of `/work/evidence/g8/contracts_used.txt`:

```text
G8 item 0 — contract inventory (2026-11-05)
Baseline: 4f019895d7777492a1b5af11c2945f45bbcfbc61
Purpose: preflight inventory only; items 1–6 were not implemented because the required server feature-registration contract is absent.
All locations below were re-located by name in this checkout.

1. Lot state / queue / inactivity / passive capacity
js/shared/v2/own.js:22 — createOwnershipState(tables, {solo=false,lots=[],accounts={},N3_requireOpenDay=tables?.shops?.inactivity?.N3_requireOpenDay}={})
  Tables require shops/fleet/economy. Lots are keyed by id; account shape includes wallet, deviceId, rank, lastPlayedDay, storage. Returns frozen state.
js/shared/v2/own.js:52 — claimLot(state, lotId, accountId, hold, price, now)
  Returns {ok:true,state,lotId} or {ok:false,code}; hold buy/rent; rental purchase debit=0; max front/stall/cart comes from shops.limits. Price must equal the G0 table price even in solo. Monotonic claimSerial generates purchase:<lotId>:<serial>.
js/shared/v2/own.js:91 — releaseLot(state, lotId, accountId, now)
  Owner-only front/stall. Recorded purchase refund, till to wallet, stock+decor to account.storage; pendingCredit preserves wallet overflow.
js/shared/v2/own.js:98 — queueJoin(state, accountId, zone, now)
  Same exported function for front and stall pools. Front zones lowercase k1–k8; stall zone=shops.queue.stallZone (cho_sat). No separate stall-pool exports. Front needs tho_ca/chu + open cart/stall; max 2 zones; device dedup; holding a front blocks either queue, holding a stall blocks the stall queue.
js/shared/v2/own.js:118 — queueOffer(state, lotId, now)
  Same function for front/stall; selects the appropriate pool; offerDays from table=3 real days. Expired offer moves to tail; returns {ok:true,state,offer,expired}.
js/shared/v2/own.js:134 — queueRespond(state, accountId, lotId, {accept,hold='rent',price=0,now}={})
  Accept claims; decline/expiry moves to tail; returns accepted and optionally expired. No standalone queueLeave export; a feature wrapper would own removal.
js/shared/v2/own.js:112 — queuePosition(state, accountId, zone)
  1-based position; absent/solo=0.
js/shared/v2/own.js:143 — recordActivity(state, accountId, day, {minutes=0,soldLotIds=[]}={})
  Uses isDayPlayed; qualifying day saves lastPlayedDay; verified sale saves lot.lastOpenDay and resumes it.
js/shared/v2/own.js:151 — inactivityStep(state, accountId, day)
  Uses shops.inactivity closeDays=3, reclaimDays=14, mailDays=[7,12]. Same-day account marker gives empty effects on retry. Front N3 uses lastOpenDay; default true. Stalls only absence; carts and lot.hq.* excluded. solo=true returns empty effects. Refund uses recorded debit; renter refund=0. Pure rule does not offer the released lot automatically; DB wrapper must call queueOffer.
js/shared/v2/own.js:171 — cartPlacementOk(carts, pos, frontDoors, hotspots)
  pos={x,z,sidewalk:true,id?}; live cart spacing >=15m; blocked door rectangles; hotspot circles max3. Returns boolean.
js/shared/v2/own.js:183 — passiveCap(table, account, day)
  table={shops,fleet,...}; account={shopLevel,shops:[{place,open}],fleet:[{kind,npcDriver,active?}]}. Effective level bounded by place.maxLevel. Sum bounded by shops.passiveTotal=350000. Capacity only: caller persists shared earnedPassive[VN day] and aggregate till.
js/shared/v2/own.js:41 — placePrice(table, id, hold='buy')
  Parsed shops table; cart buy/front buy or open-day rent quote.
js/shared/v2/own.js:45 — placeDailyCost(table, id, {hold='buy',open=false,helpers=0,level=1}={})
  Returns zero unless open; fee/rent plus helper wages from the shops table.
js/shared/v2/own.js:50 — upgradePrice(table, level)
  Looks up shops.upgrades; level belongs to account, not lot.
js/shared/v2/own.js:74 — Internal settleLot(s,lot,day,reason)
  Refund key refund:<purchaseKey>, till key till:<purchaseKey>. G8 task example front_refund:<lot>:<holdId> cannot be passed literally to the implemented ledger; its canonical reference contract wins on names/signature.

2. Economy / clock / identifiers / service / SoloStore
js/shared/v2/econ.js:54 — shiftPay(table, args={})
  args={rank,seconds,quality=1,modifiers=[],groupRealPlayers=1,minutesWorkedToday=0,earnedToday=0,dailyCap:cap,afkMs=0}; delegates legacy jobWage decay and soft cap.
js/shared/v2/econ.js:72 — counterShiftPay(table, args={})
  Nonnegative args.customers validated; delegates shiftPay with rank:'chu'; customer count never multiplies pay.
js/shared/v2/econ.js:74 — tillAccrual(table, {cap,till,minutes,customers,priceFactor=1,decor=1,reputation=1}={})
  table is shops, not economy. Returns integer addition bounded by cap-till and shops.passiveTotal. Caller supplies remaining day budget after earnedPassive, including after collection.
js/shared/v2/econ.js:22 — rankOf(level, {hasVenue=false,rankCap='chu'}={})
  Returns hoc_viec / tho / tho_ca / chu or typed error.
js/shared/v2/econ.js:41 — dailyCap(table, accountAgeMs)
  Returns first/later caps from economy; 72h boundary.
js/shared/v2/econ.js:68 — ledgerLimit(table, kind)
  Returns economy.ledger.kinds[kind].limit or defaultCredit.
js/shared/v2/clock.js:22 — vnDay(ms)
  UTC milliseconds -> YYYY-MM-DD in UTC+7.
js/shared/v2/clock.js:23 — isDayPlayed(minutes)
  Finite minutes >=10.
js/shared/v2/clock.js:10 — gameTime(ms)
  {day,hour,minute,phase,nightShift,golden}; GAME_DAY_S=7175.
js/shared/v2/ids.js:116 — validId(kind,id)
  kind lot uses ^lot\.(k[1-8]|hq|ring_[ab])\.[a-z0-9_]+$; kind shop uses ^[a-z][a-z0-9_]*$. Validators check syntax, not membership.
js/shared/v2/services.js:12 — servicePay(table,kind,args={})
  args={sellerRank,seconds,quality=1,quotedPrice,priceFactor=1,realCustomer=false,allowed=false,sameDevice=true,routeVerified=false,remainingPassive=0,tillRoom=0,...payArgs}; returns {buyerPays,sellerGets,intoTill,buyerEffect:true,counted}. eat uses system buyer debit and separate seller till credit; intoTill is part of sellerGets.
js/shared/v2/services.js:7 — pairAllowed(log,buyer,seller,kind,day,sameDevice)
  eat pair cap2/day; self and same-device never count; host supplies trusted IDs/log.
js/shared/v2/index.js:8 — SoloStore typedef: {get:(key:string)=>unknown,set:(key:string,value:unknown)=>unknown,tx:(fn:Function)=>unknown}
js/shared/v2/index.js:9 — assertSoloStore(obj)
  true or {ok:false,code:invalid_solo_store}; G20 persistence not implemented here.
tests/v2/harness.mjs:11 — createMemorySoloStore()
  get/set clone; synchronous tx with rollback on throw and rejection of async callbacks. loadTables(root,names) and seededRandom(seed) also exist in this harness.

3. Counter adapter — absent from CONTRACTS.md, task/BUILD_PLAN supplies minimum interface
/work/attach/gameplay-v2/BUILD_PLAN.md:84 — serveCustomer(order) -> quality (documented as G4 acceptance, no export/path or event-log rescoring shape).
docs/v2/CONTRACTS.md: no serveCustomer match. No G4 adapter implementation required yet by task; the supplied interface permits a fake. This is an additional documentation gap, not the mandatory stop reason.

4. Server registration — MISSING REQUIRED CONTRACT
server/src/game/v2/registry.js:5 — async register(app,opts={})
  Existing register only binds bus/push, app.provide(v2bus), app.onStop(stop). opts supports enabled/send/log. No feature-package loader/list/registration callback, routes or timers. Entire file is 16 lines; its only exports are parseBool and register.
server/src/game/v2/registry.js:3 — parseBool(value)
  Env true: 1/true/yes/on; decision opts.enabled ?? app.config?.v2?.enabled ?? parseBool(process.env.V2_ENABLED); only boolean true enables.
server/src/main.js:71 — Static import of v2 registry
server/src/main.js:122 — FEATURES final entry [game/v2,v2registry]
  Main iterates the fixed FEATURES and calls mod.register(app); no G8 discovery. startServer custom features argument is a host/test override, not production discovery.
docs/v2/CONTRACTS.md:289 — Documented server registry API
  Specifies bus lifecycle only; does not define feature registration. G8 cannot wire its routes/timers without a prohibited G0/main edit or a substitute path. Stop per item0.

5. Bus / push / ledger
server/src/game/v2/bus.js:31 — v2bus.{emit(kind,payload),on(kind,fn),size()}
  Stable module singleton; inert before enabled registration and after stop. emit boolean; on returns disposer. bindV2Bus(options) is registry lifecycle, not feature registration.
server/src/game/v2/push.js:4 — createV2Push({bus,send}={}) -> {stop()}
server/src/game/v2/push.js:17 — createAppV2Send(app) -> (_target,kind,payload)
  Uses toV2Push then app.bus.emit(V2_PUSH_EVENT,message).
js/shared/v2/push_wire.js:5 — V2_PUSH_EVENT='v2push'
js/shared/v2/push_wire.js:36 — toV2Push(kind,payload)
  Frozen {target:{accountId}|{area},type,args,caps:CAPS.V2}; account notifications reload authoritative resources. No notice/mail event exists; future feature must document which existing invalidation applies, not invent a kind.
js/shared/v2/bus_events.js:14 — v2.shift.done exact catalog row
  'v2.shift.done':row({accountId:'account',shiftId:'id',jobId:'job',quality:'quality',valid:'boolean',amount:'amount'},'account'),
js/shared/v2/bus_events.js:15 — v2.shop.sale exact catalog row
  'v2.shop.sale':row({accountId:'account',shopId:'id',receiptId:'id',quality:'quality',amount:'amount'},'account'),
js/shared/v2/bus_events.js:16 — v2.till.filled exact catalog row
  'v2.till.filled':row({accountId:'account',shopId:'id',amount:'amount'},'account'),
js/shared/v2/bus_events.js:17 — v2.lot.changed exact catalog row
  'v2.lot.changed':row({area:'zone',lotId:'lot',occupied:'boolean'},'area'),
js/shared/v2/bus_events.js:18 — v2.queue.offer exact catalog row
  'v2.queue.offer':row({accountId:'account',lotId:'lot',expiresAt:'integer'},'account'),
js/shared/v2/bus_events.js:27 — v2.service.done exact catalog row
  'v2.service.done':row({accountId:'account',receiptId:'id',counted:'boolean'},'account'),
js/shared/v2/bus_events.js:24 — v2.rep.updated exact catalog row
  'v2.rep.updated':row({accountId:'account',board:'board',revision:'integer'},'account'),
server/src/game/quest3_store.js:39 — ledger(q,accountId,key,source,amount,jobId='none',flow='grant',reference=null)
  Under caller account lock. V2 kind policy enabled iff registry-bound v2bus.size()>0; normal moves remain nonzero +/-1500000; wallet0..2000000000. front_buy/shop_upgrade debit limits50000000; front_refund positive <=50000000 only, flow=refund. Exact reference {lotId,purchaseKey}, key=refund:<purchaseKey>, durable same-account front_buy amount=-refund. canonical purchase:<lotId>:<positive-safe-serial>. No new idempotency key may refund twice.
content/v2/economy.json:87 — economy.ledger
  kinds front_buy/front_refund/shop_upgrade plus defaultCredit/defaultDebit for fees, wages, ingredients, till collect; defaults1500000.
server/src/api/auth.js:143 — newRefresh(q,accountId,deviceId,rotatedFrom=null)
  No device lookup helper in G0. Task permits most recent non-revoked refresh_tokens.device_id; this file persists it at line146. No identity/credential values copied into evidence.

6. Client loading / solo lookup
js/phone/v2_apps.js:4 — V2_APPS shop4 row
  module=js/phone/shop4.js, owner=G8, soloOk=true. Slot exists.
js/phone/apps.js:137 — Dynamic import at enabled app mount
js/phone/apps.js:139 — module.mount ?? module.default; mount(host,ctx,params)
  Optional returned disposer; stale mount/unmount invalidates import; missing module retains pending screen.
js/v2/registry.js:11 — createV2Registry() -> {init,enabled,registerSolo,solo,features}
js/v2/registry.js:23 — registry.registerSolo(feature,adapter)
  Explicit object registration; .store checked by assertSoloStore. registry.solo(feature) retrieves it. No js/v2/solo/<feature>.js autodiscovery or import exists. App may explicitly import its feature adapter; module init returns the registry instance.
js/v2/registry.js:36 — init(gameCtx) -> registry
js/v2/registry.js:37 — getV2Enabled() -> boolean
  Client resolves ?v2=1 or buildFlag via isV2Enabled; no adapter activation on import/init.

7. Zones / shops envelope / migration220
content/v2/places.json:17 — places.zones: [{id,name:{vi,en},pos:null},...]
  K1 Nhà hát–Quán hoa; K2 Phố cổ Hoàng Văn Thụ; K3 Tam Bạc–Chợ Sắt; K4 Bến Bính–sông Cấm; K5 Ga–Lương Khánh Thiện; K6 Cảng Hoàng Diệu; K7 Hàng Kênh–Dư Hàng; K8 Việt Tiệp. Names/IDs exist; all pos=null. No bounds or coordinate->zone helper found; no street positions invented.
content/v2/shops.json:22 — shops envelope {version:1,owner:G0,schema,rowOwners,...}
  places/types/upgrades/simulation owned G0; only lots owned G8/R1. G8 cannot edit ten G0 type rows or owner counts. Counts: frontsByZone k1–k8 each15, stalls150; cart.hotspotCount40. lots=[]; no G0 lot DB table.
js/shared/v2/index.js:47 — RULE_TABLE_SCHEMAS.shops.types
  Exactly10 rows with only id,name; new menu/job/night/template fields rejected as unknown keys. G8 proposal coefficients must live in its own frozen shop_sim export per task fallback.
js/shared/v2/index.js:52 — RULE_TABLE_SCHEMAS.shops.lots
  Row accepts id,kind,zone only; x/z/placeholder metadata would be rejected by current validateRuleTable. G0 follow-up must clarify metadata schema before writing task-required placeholders.
server/src/db/migrations/220_v2_core.sql:3 — v2_account(account_id PK/FK CASCADE,origin,v2_started_at,flags)
server/src/db/migrations/220_v2_core.sql:9 — v2_day(account_id FK CASCADE,vn_day,played_s,open_shop,u18_boost_s; PK account_id,vn_day)
  Only core account/day tables. No holder/lot/queue/till tables to reuse. Feature tables reserved for migration223; not created due stop.

Mandatory stop reason: missing server feature-registration contract through server/src/game/v2/registry.js without editing G0/main.
```

## Verification actually performed

`env -u V2_ENABLED node /work/evidence/g8/registry_probe.mjs` — **exit 0**. The reproducible probe imports the actual exports, verifies the required lot/pay functions and phone slot exist, calls the registry on a recording host in default-off and enabled modes, and stops the singleton before exit. It does not inject a pretend feature-registration API.

| Observation | Default flag unset | Enabled via `app.config.v2.enabled=true` |
|---|---:|---:|
| Registry calls to host | 0 | `provide('v2bus')`, `onStop(stop)` |
| HTTP route registrations | 0 | 0 |
| Timer registrations | 0 | 0 |
| Push bus subscriptions before stop | 0 | 17 |
| Push bus subscriptions after stop | 0 | 0 |

Registry exports: `["parseBool","register"]`. The missing extension is confirmed by the complete source, documented signature and fixed main dispatcher; zero routes in this probe alone is not treated as proof of absent discovery. Raw probe output: `/work/evidence/g8/registry_probe.json`.

No new `g8_*` or `shop4*.test.js` files exist, so there are no new-test base-failure lines to report. The requested new-test red/green checks and full-suite runs are **NOT RUN** because item 0 requires ending before implementation. No first green server commit exists to trigger background suites. No inherited or new suite failures are claimed, and no test-name equality claim is made.

## BUILD_PLAN G8 acceptance coverage

Every implementation acceptance below is blocked at item 0. A missing test is explicitly recorded rather than counted as a pass.

| BUILD_PLAN G8 acceptance line | Test name | Result |
|---|---|---|
| Customer-flow simulation (hours/weather/reputation/decor/price, night, capacities, seed) | Not created | NOT RUN — item 0 stop |
| Counter pay is a shift at chủ inside daily job cap, with identical pay at 0/4/8/16/32/160 customers | Not created | NOT RUN — item 0 stop |
| Non-counter income only fills till, shared passive cap, cart ≤120k/stall ≤200k | Not created | NOT RUN — item 0 stop |
| One lot cannot have two holders, parallel accept and direct duplicate INSERT | Not created | NOT RUN — item 0 stop |
| Cart 15m spacing, hotspot limit3, no blocked door; holding limits | Not created | NOT RUN — item 0 stop |
| Queue thợ cả + active cart/stall, max2 zones, device dedup, offers/expiry/decline/position | Not created | NOT RUN — item 0 stop |
| Reclaim after14 absent days: close/release/offer, recorded-price refund, rent refund0 | Not created | NOT RUN — item 0 stop |
| Reclaim decor/stock storage, till settlement, notices7/12, second run changes nothing | Not created | NOT RUN — item 0 stop |
| Stall 3/14, carts never reclaimed, HQ untouched | Not created | NOT RUN — item 0 stop |
| Shop level survives release and cart/stall→front; usable level cap | Not created | NOT RUN — item 0 stop |
| N3 open-day flag true and false | Not created | NOT RUN — item 0 stop |
| Solo has no queue/reclaim, task requires free fronts and same caps | Not created | NOT RUN — item 0 stop |
| Ingredient cost≈35%, price±20%, helper limits, open-day fees | Not created | NOT RUN — item 0 stop |
| Temporary close at3 absent days stops all costs | Not created | NOT RUN — item 0 stop |
| Quán cart/dish/stock/ingredients mapping for cart/indoor/mall (G21 migration later) | Not created | NOT RUN — item 0 stop |
| G23 special-place loader extension | Not created | NOT RUN — item 0 stop |
| Flag-off legacy paths and server route/timer equality against base | Not created | NOT RUN — item 0 stop; only isolated G0 registry probe executed |

Money-leak numbers (pay per customer count, till1×/10×), concurrency output, full table dumps for reclaim idempotency, and N3 both ways: **not measured; no G8 implementation exists**. Existing G0 math was inspected and its signatures are recorded, not substituted for end-to-end G8 evidence.

## Content, visual evidence and remaining checks

G8 proposal coefficients: **none introduced**. The G0 `shops.types` rows already exist and are owned by G0. Only `shops.lots` is owned by G8/R1. No owner numbers changed.

Placeholder rows written: **0 fronts / target≈120**, **0 stalls / target≈150**, **0 hotspots / target≈40**. Zones K1–K8 have names but null positions and no coordinate classification helper. This absence alone would not trigger the task stop rule; fixtures are permitted once G8 can proceed.

Shots: **not captured**. Neither of the two requested boots was used because the task stops at item 0; no shop UI or grey-box interior was implemented. No assertion about overflow, diacritics, emoji or renderer performance is made. No timing or FPS numbers were collected.

| Requested command/check | Actual result |
|---|---|
| `node --test tests/v2/*.test.mjs` | NOT RUN — item 0 stop |
| `cd server && node --test test/shop4*.test.js` | NOT RUN — no new files |
| Whole client and server suites, flag off/on, base reruns and name diff | NOT RUN — no implementation/first green server commit |
| `git grep -n "shop4" -- js/main.js server/src/main.js` | No matches, exit1, captured in contract searches |
| `git diff --name-status noibo` | Ref absent, exit128; exact output below |
| `node tools/waterbfs.mjs` | NOT RUN — docs-only stop, world source unchanged |
| `node tools/economy_sim_v2.mjs` | NOT RUN — docs-only stop, simulator and tables unchanged |
| `tools/diag.mjs` | diag.mjs: run on host by Claude after merge |
| `git diff --check` | Recorded in `/work/evidence/g8/final_checks.txt` before commit |

## G0 follow-up needed

1. **Blocking:** supply and document a production feature-package registration/discovery contract in the G0 server registry. It must load G8's authorized API/authority/timer files through the existing last feature, await initialization, and tie cleanup to `app.onStop`, while leaving the disabled route/timer/subscriber set unchanged. Specify the real module path/export shape and dependency availability; add the G0 test that a package becomes reachable without a `main.js` edit. The G0 follow-up owns any registry/main changes. G8 has made none.
2. Document the G4 `serveCustomer(order) → quality` boundary in CONTRACTS, including the order/event-log evidence used for authority rescoring. The minimal interface is supplied by this task and BUILD_PLAN:84, so lack of a real G4 module alone is not the mandatory stop reason.
3. Clarify the append-only shop metadata schema/ownership. G8 owns only lot rows; type rows allow only `id,name`, and lot rows only `id,kind,zone` in `RULE_TABLE_SCHEMAS.shops`. Task-required `placeholder`, positions, menu/job/night/interior metadata cannot be appended under these schemas while keeping current table validation green. G8 coefficients can use its frozen `PROPOSALS` fallback as authorized.
4. Supply zone geometry/classification through the zone owner/D7 before geographically assigning deterministic real fronts. No street coordinates or K-zone assignments were invented. Task permits fixture-only fallback if the usable zone contract is absent.
5. Retain canonical refund keys from the implemented ledger: `refund:purchase:<lotId>:<claimSerial>` plus reference `{lotId,purchaseKey}`. The task's suggested `front_refund:<lot>:<holdId>` is not accepted by this actual ledger. Also resolve/document the task's free-solo-front requirement versus G0 `claimLot`'s table-price validation before continuation; the task takes precedence without authorizing G0 edits.

## Left for session 2 / I1

After the blocking G0 extension lands, restart from item 0 on the updated base, then complete items1–6: pure simulation, migration223, authority/queues/reclaim/N3, client/solo/interiors, red/green/concurrency/economy tests, suite comparison and two-boot visuals. D3/D7 visuals and actual placement remain pending. G4 real adapter wiring, G11 real player customers, G21 legacy Quán migration (using G8's future pure mapping), and G23 special places remain their package handoffs. No functionality from those packages is claimed here.

## Diff and evidence

Requested command:

```text
$ git diff --name-status noibo
fatal: ambiguous argument 'noibo': unknown revision or path not in the working tree.
Use '--' to separate paths from revisions, like this:
'git <command> [<revision>...] -- [<file>...]'
(exit 128)
```

Equivalent diff against the supplied immutable baseline `4f019895d7777492a1b5af11c2945f45bbcfbc61` (the local `noibo` alias is absent):

```text
M	KNOWLEDGE.md
A	docs/G8_REPORT.md
```

The diff contains only allowed documentation paths. `KNOWLEDGE.md` receives exactly one final section `## G8 (2026-11-05)`. All executable sources remain at baseline bytes.

Evidence is under `/work/evidence/g8/`: `contracts_used.txt`, `contract_searches.txt`, `contract_sources.sha256`, `registry_probe.mjs`, `registry_probe.json`, `final_checks.txt`. It contains no credentials, dependency copies, screenshots or large data; total is recorded in final checks and is below30MB.

STATUS: NO-GO: missing G0 contract server feature-registration
