# G8 — Shops v2 (G8c)

Base: `0716511a6b7f8e5fea958235ada12781cce324cc`. Repository has no noibo ref. Items 0–6 implemented and functional screenshots reviewed. G8 targeted tests pass 38/38. Final status is PARTIAL: the unchanged G0c shipped-feature test conflicts with mandatory discovery, inherited suites remain red, and the total two-boot visual budget was exceeded.

## Implemented behavior

Pure `js/shared/v2/shop_sim.js` is shared by online and SoloStore hosts. Exported entry points include customer traffic/tickets, table-driven pricing and ingredients, place-level/helper/cost rules, bounded till accrual, G4 counter replay/pay, legacyQuanToShop, command validation/transitions, opening-sale receipts, player-meal quotes, job-cap row selection, authority-position checks and bounded accrual intervals. Rules use G0 ownership/queue/reclaim/pay/cap functions. No new dependency, old migration, main.js, registry or existing test is edited.

Migration 223 adds 13 v2_shop4 tables. Exclusive lot PK, partial unique front/stall account indexes, durable serial, account level, queue/offers, storage, notices, lot/day reclaim markers, opening-day costs, commands, counter shifts, deferred settlements and per-shop passive usage are persisted. Online commands lock account IDs in sorted order, then the shop namespace and lot. Every wallet movement goes through the existing ledger; uncertain requests retain their requestId.

Counter mode suspends NPC stock/reputation/till accrual through the same pure shopIncomeStep rule in both hosts, so a shift pays only its job wage. Solo persists all pre-shift accrual before a counter command; closing or temporary closure invalidates unfinished shifts. Regression tests first reproduced overlapping NPC credits (solo 117 vs 55, online 66 vs 40) and now verify unchanged till/stock during the shift and resumed NPC sales afterwards (counter_solo_red.txt / counter_online_red.txt).

Feature discovery adds only features/shop4.js. Its managed timer accrues open shops, runs reclaim, then expires/offers queues. GET and counter heartbeat are passive anticheat requests. API services resolve lazily; age bands and quest3 daily-limit gate follow Quán. Device IDs are hashed from the newest non-revoked refresh token. Played-day evidence reads both G0 v2_day and the existing server-authoritative playtime_daily (max qualifying evidence, never added together); the legacy source has at most the existing 30-second flush delay. G4 replay/learning and geometry ports fail closed until supplied.

## Pure rule signatures

| Export | Signature / contract delegation |
|---|---|
| customersPerGameHour | (tables, {placeKind, shopType, gameHour, weather, reputation, decor, priceFactor}) → bounded traffic |
| customerTickets | (tables, {...traffic, minutes, random}) → deterministic integer with injected PRNG |
| priceInBand | (tables, base, price) → table band check |
| usableLevel / helperLimit | (tables, playerLevel, placeKind) / (tables, level) → G0 table limits |
| openDayCost | (tables, {placeKind, hold, helpers, level, open, temporaryClosed}) → G0 placeDailyCost or zero |
| ingredientCost | (tables, salePrice) → integer table fraction |
| tillStep | (tables, {account, vnDay, placeKind, till, aggregateTill, earnedPassive, shopEarned, minutes, customers, ...flow}) → G0 passiveCap + tillAccrual |
| counterShift | (tables, adapter, {orders, task, events, elapsedS, afkMs, seconds, customers, dailyCap, earnedToday, minutesWorkedToday}) → G4 replay + G0 counterShiftPay |
| legacyQuanToShop | (row) → retained cart/dish/stock/ingredients + original indoor/mall facade reference |
| applyShopIntent | (tables, state, accountId, body, facts) → G0 ownership/queue transitions + deterministic money moves |
| shopIncomeStep | (tables, state, accountId, lotId, interval) → stock, open-day receipt and capped accrual |
| playerMeal | (tables, authorityFacts) → G0 pairAllowed + servicePay quote, seller income into capped till |

## Content and integration ports

150 stalls / 0 fronts / 0 hotspots. Stall IDs are lot.k3.chosat_001 through 150, exact `{id, kind, zone}` with zone read from shops.queue.stallZone. G0 types and all other JSON bytes are unchanged. Approximately 120 front and 40 hotspot placements await D7/G23 geometry; no coordinates were invented.

Portable cart IDs are `lot.k1.cart_<account UUID without hyphens>_<account cart serial>` (solo uses `solo`). k1 is an unplaced-cart ID namespace only. Purchase increments the account serial; every claim increments the durable lot claim serial, including after release/reclaim. No lot.hq IDs are selected or minted.

Online `lotDoor(lotId)` defaults to null. Cart placement also fails closed until a trusted sidewalk classifier is supplied. A shop4 interior resolves only for an open held front/stall and a supplied finite door. API may resolve `shop4Geometry` (lotDoor/sidewalk/frontDoors/hotspots). G23 extension: `v2SpecialPlaces.resolve(q, location)` supplies additional namespaces after existing club/quan/rb precedence. Client uses game.shop4Geometry and v2InteriorPlaces; interiorPlaces itself is unchanged. Grey-box templates batch neutral boxes and enforce ROOM_BUDGETS at every tier; scene.js is untouched.

Phone uses the existing shop4 app slot, VI/EN copy, price slider, menu/hours/helpers/upgrade/stock/storage/till controls and queue offers. Solo uses G20 initSolo wallet/store, explicitly registers through the boot registry module, has no queues/reclaim, and charges the online front purchase price. No direct localStorage access is added by shop4.

G4 I1 ports: createShop4 adapter/soState, or app services shop4CounterAdapter and shop4Learning.read(q,id). No substitute scorer is enabled. Client counter entry requires game.startShop4Counter. G11 integration currently exposes only a pure playerMeal quote through pairAllowed/servicePay and shared passive accounting; buyer service authority remains G11.

## Evidence and current validation

`node --test tests/v2/g8_*.test.mjs`: 19/19 after the counter-mode regression fix (g8_pure_solo_client_final.txt). `cd server && node --test --test-concurrency=1 test/shop4*.test.js`: 19/19 after that fix (shop4_final.txt). Tests cover parallel claim/accept with exactly one winner and zero loser purchase rows; SQL duplicate rejection; matching receipts; spacing/door/hotspot and holding limits; eligibility/device/zone/expiry queue rules; canonical refunds for serials 1 and 2; storage/till/level retention; full-table equivalence after a second daily reclaim; N3 true and false; fee/wage cessation and fresh played-day reopening; counter replay/cap/quality/position; solo parity; lifecycle/request retry; 10 template budgets; 150 content rows.

Acceptance server command also runs unchanged v2_features, v2_g0b_hooks, interiors, interior_activity, quan tests. Latest run: 34 PASS / 1 FAIL (35 tests; server_acceptance_final.txt). The only failure is G0c's empty shipped-feature pin described below. All G8 and unchanged interiors/interior_activity/quan/hooks tests pass; the G0c pin prevents acceptance.

## Money evidence

For a 360-second chu shift at quality 1 and dailyCap 1,500,000, customers 0/4/8/16/32/160 all pay 38,000. At earnedToday=cap all pay 0. Tests repeat at minutesWorkedToday 0/60/180 and compare exactly with G0 shiftPay/counterShiftPay. Server fixture combines positive job_wage/job4_wage/shop4_counter/street-quest rows into 1,800,000; excludes other sources/quest keys, negative rows and yesterday. Frozen sources/pattern match CONTRACTS.md.

At 1×/10× customers (16/160), a long pure accrual fills cart 120,000/120,000, stall 200,000/200,000, front 300,000/300,000, each equal to passiveCap. Collection preserves daily usage. A fake G9 fleet source and two shops share a single 350,000 earned/till ceiling through G11's passive budget. See money_proof.json and g8_pure_solo_client.txt. Non-counter income fills the till; collection is the wallet movement.

Reclaim proof: real enabled ledger writes refund:purchase:<lot>:1 and :2, each 30,000,000 and backed by the respective same-account front_buy debit. Second same-day sweep compares every v2_shop4 table and wallet_ledger with the first dump; no differences. Rentals refund zero; carts/HQ are excluded. A full wallet retains a pending settlement, pays it after room becomes available and never pays twice.

## G8 proposals (B1 tunes)

PROPOSALS: daytime .75; ordinary night .45; clear/cloudy 1, rain .7, storm .4, hot .9; price elasticity 1; decor/reputation max 2; decor per item .05; reputation per point .001; reputation per customer 1; counter multiplier 2. Tea/coffee/bread are night-friendly. Base menu quotes map to existing economy living bands (and photo service minimum); SHOP_TYPE_META owns only metadata, never new G0 type keys. G0 tillAccrual's own utilization model remains unchanged.

## G0 follow-up needed

1. server/test/v2_features.test.js:106 asserts the full enabled shipped directory equals features:[] routes/timers. Required G8 discovery adds GET/POST shop4 and one timer, so this test now fails and passes on untouched BASE (v2_features_base.txt). Updating it is outside the allowlist. Proposed G0 follow-up: keep empty-directory identity using an explicit empty feature fixture, and change the shipped-directory smoke to assert enabled discovery, shop4 unauthenticated 401, timer cleanup and bus unbinding. No host/test-specific bypass was added.
2. Existing migration_220 tests pin the old exact v2 table list. They already fail on BASE with other feature migrations; G8 adds its legitimate tables. Keep schema/RLS/cascade assertions when the owner updates the pin.
3. Several v2 tests import bare three without the supplied test loader and fail with ERR_MODULE_NOT_FOUND on BASE too. Some runtime layout/content/hash tests are inherited failures. The final whole-server comparison is recorded below. The raw BASE server run also hit the documented V8/Wasm JIT-disposal assertion in google.test.js and integ.test.js; paired retries on BASE and G8 both pass without changing dependencies.

G0 lifecycle scope: own.js:156 explicitly excludes carts from inactivityStep (both temporary closure and reclaim). G8 preserves that contract. The 3-day all-cost closure proof covers fronts/stalls; resolve the broader GDD §6.4 wording before extending offline-cart closure. Carts are never reclaimed.

## Left for session 2 / I1

D3/D7 authored visuals and front/hotspot geometry; G4 real adapter, learned-state and counter runner wiring; G11 real player-customer authority/delivery; G21 Quán data migration using legacyQuanToShop; G23 special-place mappings. Real PostgreSQL lock concurrency and GPU performance are not established by PGlite/SwiftShader. diag.mjs: run on host by Claude after merge.

## Contracts used

```text
BASE: 0716511a6b7f8e5fea958235ada12781cce324cc
Exact declarations/signatures relocated on the base:
js/shared/v2/own.js:22: export const createOwnershipState = ruleFunction((tables, { solo = false, lots = [], accounts = {}, N3_requireOpenDay = tables?.shops?.inactivity?.N3_requireOpenDay } = {}) => {
js/shared/v2/own.js:41: export const placePrice = ruleFunction((table, id, hold = 'buy') => {
js/shared/v2/own.js:45: export const placeDailyCost = ruleFunction((table, id, { hold = 'buy', open = false, helpers = 0, level = 1 } = {}) => {
js/shared/v2/own.js:50: export const upgradePrice = ruleFunction((table, level) => table?.upgrades?.find(r=>r.level===level)?.price || 0);
js/shared/v2/own.js:52: export const claimLot = ruleFunction((state, lotId, accountId, hold, price, now) => {
js/shared/v2/own.js:91: export const releaseLot = ruleFunction((state, lotId, accountId, now) => {
js/shared/v2/own.js:98: export const queueJoin = ruleFunction((state, accountId, zone, now) => {
js/shared/v2/own.js:112: export const queuePosition = ruleFunction((state, accountId, zone) => validState(state) && !state.solo ? (state.queues[zone]||[]).findIndex(e=>e.accountId===accountId)+1 : 0);
js/shared/v2/own.js:118: export const queueOffer = ruleFunction((state, lotId, now) => {
js/shared/v2/own.js:134: export const queueRespond = ruleFunction((state, accountId, lotId, { accept, hold = 'rent', price = 0, now } = {}) => {
js/shared/v2/own.js:143: export const recordActivity = ruleFunction((state, accountId, day, { minutes = 0, soldLotIds = [] } = {}) => {
js/shared/v2/own.js:151: export const inactivityStep = ruleFunction((state, accountId, day) => {
js/shared/v2/own.js:171: export const cartPlacementOk = ruleFunction((carts, pos, frontDoors, hotspots) => {
js/shared/v2/own.js:183: export const passiveCap = ruleFunction((table, account, day) => {
js/shared/v2/econ.js:22: export const rankOf = ruleFunction((level, { hasVenue = false, rankCap = 'chu' } = {}) => {
js/shared/v2/econ.js:41: export const dailyCap = ruleFunction((table, accountAgeMs) => nonnegative(accountAgeMs) && table?.dailyCaps
js/shared/v2/econ.js:54: export const shiftPay = ruleFunction((table, args = {}) => {
js/shared/v2/econ.js:68: export const ledgerLimit = ruleFunction((table, kind) => {
js/shared/v2/econ.js:72: export const counterShiftPay = ruleFunction((table, args = {}) => nonnegative(args.customers) ? shiftPay(table, { ...args, rank: 'chu' }) : 0);
js/shared/v2/econ.js:74: export const tillAccrual = ruleFunction((table, { cap, till, minutes, customers, priceFactor = 1, decor = 1, reputation = 1 } = {}) => {
js/shared/v2/clock.js:10: export const gameTime = Object.freeze(ms => {
js/shared/v2/clock.js:22: export const vnDay = Object.freeze(ms => validTime(ms) ? new Date(ms + 7 * 3600000).toISOString().slice(0, 10) : error());
js/shared/v2/clock.js:23: export const isDayPlayed = Object.freeze(minutes => Number.isFinite(minutes) && minutes >= 10);
js/shared/v2/ids.js:116: export const validId = Object.freeze((kind, id) => typeof id === 'string' && Object.hasOwn(patterns, kind) && patterns[kind].test(id));
js/shared/v2/services.js:7: export const pairAllowed = ruleFunction((log, buyer, seller, kind, day, sameDevice) => {
js/shared/v2/services.js:12: export const servicePay = ruleFunction((table, kind, args = {}) => {
js/shared/v2/index.js:9: export const assertSoloStore = Object.freeze(obj => obj && ['get','set','tx'].every(k=>typeof obj[k]==='function')
server/src/game/v2/registry.js:6: export const parseBool=Object.freeze(value=>typeof value==='string'&&/^(1|true|yes|on)$/i.test(value.trim()));
server/src/game/v2/registry.js:12: export async function loadV2Features(app,{features,dir}={}) {
server/src/game/v2/registry.js:46: export async function register(app,opts={}) {
server/src/game/v2/push.js:4: export function createV2Push({bus,send}={}) {
server/src/game/v2/push.js:17: export function createAppV2Send(app) {
js/v2/registry.js:11: export const createV2Registry=Object.freeze(()=>{
js/v2/registry.js:36: export const init=Object.freeze(gameCtx=>registry.init(gameCtx));
js/v2/registry.js:37: export const getV2Enabled=Object.freeze(()=>registry.enabled());
js/phone/v2_apps.js:2: export const V2_APPS=Object.freeze([
No separate stall queue exports: queueJoin/queueOffer/queueRespond/queuePosition use shops.queue.stallZone = cho_sat.
own.inactivityStep: closeDays=3/reclaimDays=14, day7/12 mail; N3_requireOpenDay true default; solo exempts queues/reclaim. Recorded purchase refund, rental 0. hq excluded.
own.claimLot returns state.lots[lotId].purchaseKey purchase:<lotId>:<incrementing claimSerial>; inject persisted serial into lot before transition.
index.js:9 SoloStore = {get(key),set(key,value),tx(fn)}; synchronous transaction, no automatic solo loader. Feature explicitly registerSolo("shop4", adapter). G20 store exists (js/v2/solo/store.js); use its get/set/tx interface.
ids.js:115 patterns.lot = /^lot\.(k[1-8]|hq|ring_[ab])\.[a-z0-9_]+$/
shops.json rowOwners: places/types/upgrades/simulation=G0, lots=G8/R1; exact lot schema {id,kind,zone}. counts.stalls=150; frontsByZone=15 each.
places.json zones K1..K8 names, pos=null; K3 Tam Bạc – Chợ Sắt. No geometry/hotspots. G8 writes stalls only.
Phone named mount(host,ctx,params) or default function; module js/phone/shop4.js, app slot id shop4, soloOk true.
Feature registration README rules: one owner adapter; frozen ctx {name,enabled:true,bus}; lazy app.get; app.timers.every + cancellation via app.onStop; only registry discovers it.
Push: app.bus.emit("v2push", toV2Push(kind,payload)), account targets for shop/till/shift/queue. No new notice kind: G8 invalidates shop/notices with account-targeted v2.till.filled (amount 0); GET returns the durable notices.
G8 allowed events (exact payloads from bus_events.js):
js/shared/v2/bus_events.js:14:   'v2.shift.done':row({accountId:'account',shiftId:'id',jobId:'job',quality:'quality',valid:'boolean',amount:'amount'},'account'),
js/shared/v2/bus_events.js:15:   'v2.shop.sale':row({accountId:'account',shopId:'id',receiptId:'id',quality:'quality',amount:'amount'},'account'),
js/shared/v2/bus_events.js:16:   'v2.till.filled':row({accountId:'account',shopId:'id',amount:'amount'},'account'),
js/shared/v2/bus_events.js:17:   'v2.lot.changed':row({area:'zone',lotId:'lot',occupied:'boolean'},'area'),
js/shared/v2/bus_events.js:18:   'v2.queue.offer':row({accountId:'account',lotId:'lot',expiresAt:'integer'},'account'),
js/shared/v2/bus_events.js:27:   'v2.service.done':row({accountId:'account',receiptId:'id',counted:'boolean'},'account'),
docs/v2/G4_FOOD_CONTRACTS.md:38: - `createFoodCounterAdapter({tables,catalog,plugins})` → `{menuFor,makeCounterTask,evaluateShift,serveCustomer}`. `menuFor({shopType,jobId,soState})` returns learned canonical IDs for that job and allowed shop. `makeCounterTask({seed,shopType,jobId,foodIds,customers})` creates counter task at rank chu (one job/shift). This is a trusted-host method; host passes menuFor output, never a client menu. `evaluateShift({task,events,elapsedS,afkMs})` checks server elapsed/AFK and G0 scoreLog, then returns score plus per-order data. Use the real createJobHost.evaluate for elapsed/AFK eligibility and G0 scoreLog before order replay; first check raw G4 events before any normalizer. Require every atMs<=elapsedS*1000, and task duration/mode/rank/food membership intact. Reject malformed logs rather than sorting/dropping keys to make them valid. G2's paid HTTP path must preserve this rejection too: exercise it in F1; if its normalizer repairs bad food logs, report a G2 gap instead of editing G2.
docs/v2/G4_FOOD_CONTRACTS.md:39: - `serveCustomer(order)` accepts SERVER-held `{orderId,foodId,jobId,task,events,elapsedS,afkMs,soState}`; return number [0.8,1.25] ONLY for a served, complete, learned matching order, otherwise throw error with code `not_learned|not_served|invalid_log|unknown_order`. Memoize replay using G2 eventsHash within the same task identity; cache must not bypass per-call order/learning/elapsed/AFK checks. Retain at most the last replay, keyed by stored task contents + eventsHash AND exact event bytes (hash collision never authorizes another log). Different body/task or changed time/learning cannot reuse approval. Preserve the specified throwing `{code}` error behavior of serveCustomer; do not wrap it in ruleFunction that swallows the exception. No resolveOrder port. Customers never scale quality or pay; no premium, till, stock debit or reputation here.
docs/v2/CONTRACTS.md:534: JOB_DAILY_CAP_SOURCES: job_wage, job4_wage, shop4_counter
docs/v2/CONTRACTS.md:535: JOB_DAILY_CAP_QUEST_KEY: quest:<accountId>:v2vp.%
server/src/game/quest3_store.js:5: import { ledgerLimit } from '../../../js/shared/v2/econ.js';
server/src/game/quest3_store.js:39: export async function ledger(q, accountId, key, source, amount, jobId = 'none', flow = 'grant', reference = null) {
server/src/game/quest3_store.js:46:   const limit = policy ? ledgerLimit(v2Economy, source) : 1_500_000;
server/src/game/quest3_store.js:51:       typeof reference.purchaseKey === 'string' && reference.purchaseKey.startsWith(`purchase:${reference.lotId}:`) &&
server/src/game/quest3_store.js:52:       key === `refund:${reference.purchaseKey}`, 'refund_mismatch');
server/src/game/quest3_store.js:53:     const serial = reference.purchaseKey.slice(`purchase:${reference.lotId}:`.length);
server/src/game/quest3_store.js:55:     const purchase = await q.one('SELECT account_id,source,amount FROM wallet_ledger WHERE idempotency_key=$1', [reference.purchaseKey]);
content/v2/economy.json:88:     "defaultCredit": 1500000,
content/v2/economy.json:89:     "defaultDebit": 1500000,
content/v2/economy.json:97:       "front_buy": {
content/v2/economy.json:103:       "shop_upgrade": {
content/v2/economy.json:121:       "front_refund": {
js/phone/apps.js:139:               const mount=module.mount??module.default;
js/phone/apps.js:140:               if(typeof mount==='function'){host.replaceChildren();const cleanup=mount(host,ctx,params);if(typeof cleanup==='function')dispose=cleanup;}
```

## New files fail on BASE

```text
g8_sim: exit 1; Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/shared/v2/shop_sim.js' imported from /work/base/tests/v2/g8_sim.test.mjs
g8_solo: exit 1; Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/v2/solo/shop4.js' imported from /work/base/tests/v2/g8_solo.test.mjs
g8_content: exit 1; Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/shared/v2/shop_sim.js' imported from /work/base/tests/v2/g8_content.test.mjs
g8_client: exit 1; Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/phone/shop4.js' imported from /work/base/tests/v2/g8_client.test.mjs
shop4: exit 1; Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/server/src/game/shop4.js' imported from /work/base/tests/v2/fixtures/g8_server.mjs
shop4_boot: exit 1; Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/server/src/api/shop4.js' imported from /work/base/server/test/shop4_boot.test.js
shop4_reclaim: exit 1; Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/server/src/game/shop4.js' imported from /work/base/tests/v2/fixtures/g8_server.mjs
```

## BUILD_PLAN G8 acceptance map

| Acceptance | Exact test name | State |
|---|---|---|
| Customer-flow simulation | `G8 customer flow: price monotone, nights, clamp, injected seed` | PASS |
| Counter job pay / shared daily cap / no multiplier | `G8 no customer-flow money leak: chu shift 0/4/8/16/32/160, caps and soft cap`; `G8 counter: server task replay, shared ledger daily cap, negative/unrelated/yesterday excluded` | PASS |
| Non-counter till / place and total passive caps | `G8 till is net passive only; 1x/10x, place and aggregate caps, collect keeps earned`; `G8 solo: a fake G9 fleet and the shop share one 350000 budget and till ceiling` | PASS |
| Counter has no concurrent NPC till/stock/reputation credits | `G8 counter mode: online earns only the shift wage, resumes NPC sales afterwards and cancels on temporary close`; `G8 counter mode: solo persists pre-shift NPC accrual and suppresses passive sales until the shift ends` | PASS |
| One holder / parallel freed-front accepts | `G8 authority: a lot never has two holders, unique constraints and exact request receipts`; `G8 reclaimed front is offered to queue head; parallel accepts have one winner and no loser debit` | PASS |
| 15 m / three carts / door clearance / holding limits | `G8 cart geometry and per-account limits are enforced in the authority transaction` | PASS |
| Queue rank / active place / max two zones / device / expiry / decline | `G8 queues: eligibility, max two zones, same device, position, decline and three-day expiry`; `G8 queue screen: real position, zone choice and offer commands with server-relative countdown` | PASS |
| 14-day reclaim / refund / storage / till / notices / replay | `G8 reclaim: 3/7/12/14, real ledger refund, storage/till, idempotent full dump and claim serial 2`; `G8 reclaim: rentals zero refund, carts persist, no HQ and freed stall offered to queue head`; `G8 full wallet preserves pending refund entitlement and later retry pays it once` | PASS |
| Account level retention / place cap | `G8 N3 both ways: daily qualifying played days without selling; account level survives relocation`; `G8 tables supply prices, helpers, costs, usable level and metadata job IDs` | PASS |
| N3 true and false | `G8 N3 both ways: daily qualifying played days without selling; account level survives relocation` | PASS |
| Solo vacant fronts at online price / no queue or reclaim | `G8 solo: every front vacant, same online price, no queue/reclaim with memory SoloStore` | PASS |
| Ingredient fraction / price band / helper limits | `G8 tables supply prices, helpers, costs, usable level and metadata job IDs`; `G8 menu/helper/upgrade policies and passive income is till-only and collection preserves day usage` | PASS |
| Three absent days stop every cost | `G8 three-day temporary closure stops previously charged rent and helper wages; reopening needs played day` | PASS |
| Legacy cart / dish / stock / ingredients retained | `G8 legacyQuanToShop keeps cart, facade, dish, stock and ingredients` | PASS mapping contract; migration test belongs to G21 |
| G23 special-place loader extension | `G8 interiors: flag off every legacy location resolves like base; injected shop4 door and special loader` | PASS |
| Ten grey-box templates / VI and EN phone | `G8 ten grey-box templates obey every tier budget and dispose owned resources once`; `G8 phone: flag guard, VI/EN management actions, no late mount or account change command` | PASS |
| 150 exact stall rows / ownership validation / sort | `G8 content: 150 Chợ Sắt stall rows, exact schema, G0 ownership and natural/lexical order` | PASS |
| Flag-off identity and flag-on discovery | `G8 flag off: real full FEATURES boot unset/0 is identical to explicit-empty registry, shop4 404`; `G8 flag on: unmodified FEATURES discovers shop4, no token gives 401, reclaim timer exists` | PASS |

## Final whole-server suites and BASE comparison

| Command | Tests | PASS | FAIL | SKIP | Exit / evidence |
|---|---:|---:|---:|---:|---|
| `cd server && npm test` (V2_ENABLED unset) | 1588 | 1569 | 3 | 16 | 1 / server_final.txt |
| `cd server && V2_ENABLED=1 npm test` | 1588 | 1566 | 6 | 16 | 1 / server_final_v2.txt |
| Untouched BASE: `cd server && npm test` (unset) | 1567 | 1547 | 4 | 16 | 1 / server_base.txt |

Flag off has two inherited failures (F2 catalog hash and ops_netprobe `/probe`) plus one new failing existing test: `G0c shipped feature directory adds no routes to the full enabled server`. That test explicitly enables discovery even when the suite environment is unset. It passes on BASE and fails with required G8 routes/timer; it is a blocker, not an inherited failure. Enabled mode additionally has three inherited failures: badges runtime-switch boot and both telemetry multi-boot tests, all `v2bus_already_bound`. Each failing file was rerun on untouched BASE under the matching environment; base_final_off_*.txt / base_final_on_*.txt and server_base_rechecks_final.json retain every result.

The BASE full run also had native V8/Wasm JIT-disposal crashes in google.test.js and integ.test.js. Paired isolated retries pass on BASE and G8 with the same existing test names (native_retry_* and native_paired_summary.json). These retries supplement the failed full BASE run; they do not turn it into a passing full suite.

`suite_diff.txt` contains the raw name/status diff. It has the 19 added G8 test names, four existing names missing from the crashed BASE files, two BASE crash placeholder names, and exactly one changed common result: the G0c shipped-directory test PASS → FAIL. The requested full-suite result-set identity therefore FAILS. Direct flag-off full-FEATURES boot identity for unset/0 passes in shop4_boot.test.js. `git grep -n "shop4" -- js/main.js server/src/main.js` has no matches (no_boot_import.txt).

Exact concurrency and reclaim output from shop4_final.txt:

```text
G8 concurrency: one success, one lot_held, loser front_buy rows=0; duplicate INSERT rejected
G8 reclaimed-front concurrency: Promise.all accepts -> 1 winner, 0 loser debit
G8 reclaim idempotence: all shop4 tables and wallet_ledger byte-equivalent after second same-day run
```

## Final whole-root result

`node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs`: 2,160 tests, 2,048 PASS, 9 FAIL, 102 SKIP, 1 TODO. The final post-fix run has no unmatched failure names (client_summary.json). All nine failing files reproduce on untouched BASE: a9_trees, d5_brand, e10_hermetic_census, e15_vehicle_lamps, e3b_buildings, gfx_capture_gate, gfx_patch_audit, j11_phone_fit and j12b_spots. The a16a_facade TODO also reproduces (base exit 0, retained TODO). Each was rerun as a whole file with the same loader in root_base_*.txt; root_base_summary.json and client_summary.json record exact totals/names. tests_pre_counter.txt preserves the earlier root run. The final root run has zero cancelled tests. G8 contributes zero local-key audit errors; the remaining d5_brand entries belong to the existing fleet screen.

## Final whole-v2 result

`node --test tests/v2/*.test.mjs`: 729 tests, 703 PASS, 19 FAIL, 7 SKIP, 0 cancelled. All 19 G8 client/pure/solo tests pass. The same 18 failing files were rerun on untouched BASE and reproduce all 19 failures (migration_220 has two). Final file list is unchanged: g16a_catalog, g16b_content, g1_clock, g3a_props, g3b_mount, g3b_props, g3c_layout, g3d_mount, g3e_mount, g5a_frame, g5b_geometry, g5b_integration, g5b_trailer, g5c_ride, g5f_geometry, g5f_isolation, g5f_resources and migration_220. See v2_final.txt, client_summary.json and base_recheck_*.txt. client_summary.json confirms zero unmatched failed names. These are the existing bare-three resolution/archive/layout checks and exact migration220 pins; no G0 test was edited. v2_pre_counter.txt preserves the earlier 728-test run.

## Visual review (item 6)

`node tools/qa/g8/shop4_shots.mjs` exits 0; shots/summary.json has pass=true. Its final successful invocation uses one Chromium with exactly two sequential fresh solo contexts/boots at 640×360. Both log __hp.tier=1, __hp.gpu=ANGLE SwiftShader/Vulkan (Subzero), WebGL2=true and antialias=false. There are zero page errors, console errors, failed same-origin requests or final failed GLB loads. No performance conclusion is drawn.

All four PNGs in /work/evidence/g8/shots/ were opened and inspected:

| Image | Observation |
|---|---|
| 01-own.png | Open rented stall lot.k3.chosat_001, Trà đá · Bạn, Chợ Sắt, till and management controls. The phone scroll viewport clips later controls vertically as intended; no horizontal text overflow. |
| 02-queue.png | Hàng chờ mặt tiền, back button and the correct solo message: no queue needed. Online queue position/offer/countdown is covered by the UI test. |
| 03-interior.png | Actual game.interior.enter into shop4:lot.k3.chosat_001 rented through the real solo adapter; tea grey-box counter, seats, shelves and original neutral boxes. Exit/movement/management controls visible. Budget is tier1 ROOM_BUDGETS (55 calls / 20000 triangles), checked numerically in tests for all ten templates and all tiers. |
| 04-flag-off.png | Default phone with no shop4 app, zero shop4 places and zero .shop4 DOM nodes (recorded DOM assertions). |

G8 screens show intact Vietnamese diacritics, no replacement glyphs, no emoji and no detected text overflow. The QA-only door is injected at the current player position; it is not a content coordinate. Grey-box styling awaits D3.

The overall two-boot budget FAILS: earlier unsuccessful helper/setup/origin-overlay/clipping attempts and one renderer loss were retained in shots_* evidence; they were not counted as passing images. At least eight earlier boot attempts preceded the final two successful boots. One partial run was interrupted during cleanup. memory_oom.txt records a cgroup renderer kill during overlapping browser/PGlite work; the final successful run was serialized after all server work. This process deviation prevents an unconditional GO even though the final requested views pass.

## Provides — exact grep output

```text
$ git grep -n -E 'CREATE TABLE[^;(]*\bv2_shop4_\w+' -- server/src/db/migrations/223_shop4.sql
server/src/db/migrations/223_shop4.sql:2:CREATE TABLE v2_shop4_accounts (
server/src/db/migrations/223_shop4.sql:8:CREATE TABLE v2_shop4_lots (
server/src/db/migrations/223_shop4.sql:15:CREATE TABLE v2_shop4_holders (
server/src/db/migrations/223_shop4.sql:33:CREATE TABLE v2_shop4_queue (
server/src/db/migrations/223_shop4.sql:41:CREATE TABLE v2_shop4_offers (
server/src/db/migrations/223_shop4.sql:48:CREATE TABLE v2_shop4_storage (
server/src/db/migrations/223_shop4.sql:56:CREATE TABLE v2_shop4_reclaim_runs (
server/src/db/migrations/223_shop4.sql:62:CREATE TABLE v2_shop4_notices (
server/src/db/migrations/223_shop4.sql:70:CREATE TABLE v2_shop4_open_days (
server/src/db/migrations/223_shop4.sql:77:CREATE TABLE v2_shop4_commands (
server/src/db/migrations/223_shop4.sql:84:CREATE TABLE v2_shop4_shifts (
server/src/db/migrations/223_shop4.sql:97:CREATE TABLE v2_shop4_settlements (
server/src/db/migrations/223_shop4.sql:107:CREATE TABLE v2_shop4_passive_days (
exit=0

$ git grep -n -E 'export\s+(function|const)\s+legacyQuanToShop\b' -- js/shared/v2/shop_sim.js
js/shared/v2/shop_sim.js:87:export const legacyQuanToShop = ruleFunction(row=>{
exit=0

$ git grep -n -E 'export\s+(function|const)\s+SHOP_TYPE_META\b' -- js/shared/v2/shop_sim.js
js/shared/v2/shop_sim.js:13:export const SHOP_TYPE_META = freezeData({
exit=0

$ git grep -n -E 'export (async function|function|const) createShop4\b' -- server/src/game/shop4.js
server/src/game/shop4.js:21:export function createShop4({db,position=async()=>null,now=Date.now,tables=loadShop4Tables(),adapter,
exit=0

$ git grep -n -E 'export async function register\b' -- server/src/api/shop4.js
server/src/api/shop4.js:6:export async function register(app,opts={}){
exit=0

$ git grep -n -E 'export async function register\b' -- server/src/game/v2/features/shop4.js
server/src/game/v2/features/shop4.js:5:export async function register(app,ctx){
exit=0

$ git grep -n -E '\bexport\b' -- js/phone/shop4.js
js/phone/shop4.js:9:export const SHOP4_TEXT=Object.freeze({
js/phone/shop4.js:13:export function shop4Sign(typeName,playerName){
js/phone/shop4.js:18:export async function prepareShop4(ctx,params={}){
js/phone/shop4.js:49:export function mount(host,ctx,params={}){
exit=0

$ git grep -n -E '\bexport\b' -- js/v2/solo/shop4.js
js/v2/solo/shop4.js:9:export const SHOP4_STORE_KEY='shop4.state';
js/v2/solo/shop4.js:10:export function createSoloShop4({store,wallet,tables,now=Date.now,position=()=>null,frontDoors=()=>[],hotspots=()=>tables.places?.cartHotspots??[],
exit=0

$ git grep -n -E '"kind":\s*"stall"' -- content/v2/shops.json
content/v2/shops.json:201:      "kind": "stall",
content/v2/shops.json:206:      "kind": "stall",
content/v2/shops.json:211:      "kind": "stall",
content/v2/shops.json:216:      "kind": "stall",
content/v2/shops.json:221:      "kind": "stall",
content/v2/shops.json:226:      "kind": "stall",
content/v2/shops.json:231:      "kind": "stall",
content/v2/shops.json:236:      "kind": "stall",
content/v2/shops.json:241:      "kind": "stall",
content/v2/shops.json:246:      "kind": "stall",
content/v2/shops.json:251:      "kind": "stall",
content/v2/shops.json:256:      "kind": "stall",
content/v2/shops.json:261:      "kind": "stall",
content/v2/shops.json:266:      "kind": "stall",
content/v2/shops.json:271:      "kind": "stall",
content/v2/shops.json:276:      "kind": "stall",
content/v2/shops.json:281:      "kind": "stall",
content/v2/shops.json:286:      "kind": "stall",
content/v2/shops.json:291:      "kind": "stall",
content/v2/shops.json:296:      "kind": "stall",
content/v2/shops.json:301:      "kind": "stall",
content/v2/shops.json:306:      "kind": "stall",
content/v2/shops.json:311:      "kind": "stall",
content/v2/shops.json:316:      "kind": "stall",
content/v2/shops.json:321:      "kind": "stall",
content/v2/shops.json:326:      "kind": "stall",
content/v2/shops.json:331:      "kind": "stall",
content/v2/shops.json:336:      "kind": "stall",
content/v2/shops.json:341:      "kind": "stall",
content/v2/shops.json:346:      "kind": "stall",
content/v2/shops.json:351:      "kind": "stall",
content/v2/shops.json:356:      "kind": "stall",
content/v2/shops.json:361:      "kind": "stall",
content/v2/shops.json:366:      "kind": "stall",
content/v2/shops.json:371:      "kind": "stall",
content/v2/shops.json:376:      "kind": "stall",
content/v2/shops.json:381:      "kind": "stall",
content/v2/shops.json:386:      "kind": "stall",
content/v2/shops.json:391:      "kind": "stall",
content/v2/shops.json:396:      "kind": "stall",
content/v2/shops.json:401:      "kind": "stall",
content/v2/shops.json:406:      "kind": "stall",
content/v2/shops.json:411:      "kind": "stall",
content/v2/shops.json:416:      "kind": "stall",
content/v2/shops.json:421:      "kind": "stall",
content/v2/shops.json:426:      "kind": "stall",
content/v2/shops.json:431:      "kind": "stall",
content/v2/shops.json:436:      "kind": "stall",
content/v2/shops.json:441:      "kind": "stall",
content/v2/shops.json:446:      "kind": "stall",
content/v2/shops.json:451:      "kind": "stall",
content/v2/shops.json:456:      "kind": "stall",
content/v2/shops.json:461:      "kind": "stall",
content/v2/shops.json:466:      "kind": "stall",
content/v2/shops.json:471:      "kind": "stall",
content/v2/shops.json:476:      "kind": "stall",
content/v2/shops.json:481:      "kind": "stall",
content/v2/shops.json:486:      "kind": "stall",
content/v2/shops.json:491:      "kind": "stall",
content/v2/shops.json:496:      "kind": "stall",
content/v2/shops.json:501:      "kind": "stall",
content/v2/shops.json:506:      "kind": "stall",
content/v2/shops.json:511:      "kind": "stall",
content/v2/shops.json:516:      "kind": "stall",
content/v2/shops.json:521:      "kind": "stall",
content/v2/shops.json:526:      "kind": "stall",
content/v2/shops.json:531:      "kind": "stall",
content/v2/shops.json:536:      "kind": "stall",
content/v2/shops.json:541:      "kind": "stall",
content/v2/shops.json:546:      "kind": "stall",
content/v2/shops.json:551:      "kind": "stall",
content/v2/shops.json:556:      "kind": "stall",
content/v2/shops.json:561:      "kind": "stall",
content/v2/shops.json:566:      "kind": "stall",
content/v2/shops.json:571:      "kind": "stall",
content/v2/shops.json:576:      "kind": "stall",
content/v2/shops.json:581:      "kind": "stall",
content/v2/shops.json:586:      "kind": "stall",
content/v2/shops.json:591:      "kind": "stall",
content/v2/shops.json:596:      "kind": "stall",
content/v2/shops.json:601:      "kind": "stall",
content/v2/shops.json:606:      "kind": "stall",
content/v2/shops.json:611:      "kind": "stall",
content/v2/shops.json:616:      "kind": "stall",
content/v2/shops.json:621:      "kind": "stall",
content/v2/shops.json:626:      "kind": "stall",
content/v2/shops.json:631:      "kind": "stall",
content/v2/shops.json:636:      "kind": "stall",
content/v2/shops.json:641:      "kind": "stall",
content/v2/shops.json:646:      "kind": "stall",
content/v2/shops.json:651:      "kind": "stall",
content/v2/shops.json:656:      "kind": "stall",
content/v2/shops.json:661:      "kind": "stall",
content/v2/shops.json:666:      "kind": "stall",
content/v2/shops.json:671:      "kind": "stall",
content/v2/shops.json:676:      "kind": "stall",
content/v2/shops.json:681:      "kind": "stall",
content/v2/shops.json:686:      "kind": "stall",
content/v2/shops.json:691:      "kind": "stall",
content/v2/shops.json:696:      "kind": "stall",
content/v2/shops.json:701:      "kind": "stall",
content/v2/shops.json:706:      "kind": "stall",
content/v2/shops.json:711:      "kind": "stall",
content/v2/shops.json:716:      "kind": "stall",
content/v2/shops.json:721:      "kind": "stall",
content/v2/shops.json:726:      "kind": "stall",
content/v2/shops.json:731:      "kind": "stall",
content/v2/shops.json:736:      "kind": "stall",
content/v2/shops.json:741:      "kind": "stall",
content/v2/shops.json:746:      "kind": "stall",
content/v2/shops.json:751:      "kind": "stall",
content/v2/shops.json:756:      "kind": "stall",
content/v2/shops.json:761:      "kind": "stall",
content/v2/shops.json:766:      "kind": "stall",
content/v2/shops.json:771:      "kind": "stall",
content/v2/shops.json:776:      "kind": "stall",
content/v2/shops.json:781:      "kind": "stall",
content/v2/shops.json:786:      "kind": "stall",
content/v2/shops.json:791:      "kind": "stall",
content/v2/shops.json:796:      "kind": "stall",
content/v2/shops.json:801:      "kind": "stall",
content/v2/shops.json:806:      "kind": "stall",
content/v2/shops.json:811:      "kind": "stall",
content/v2/shops.json:816:      "kind": "stall",
content/v2/shops.json:821:      "kind": "stall",
content/v2/shops.json:826:      "kind": "stall",
content/v2/shops.json:831:      "kind": "stall",
content/v2/shops.json:836:      "kind": "stall",
content/v2/shops.json:841:      "kind": "stall",
content/v2/shops.json:846:      "kind": "stall",
content/v2/shops.json:851:      "kind": "stall",
content/v2/shops.json:856:      "kind": "stall",
content/v2/shops.json:861:      "kind": "stall",
content/v2/shops.json:866:      "kind": "stall",
content/v2/shops.json:871:      "kind": "stall",
content/v2/shops.json:876:      "kind": "stall",
content/v2/shops.json:881:      "kind": "stall",
content/v2/shops.json:886:      "kind": "stall",
content/v2/shops.json:891:      "kind": "stall",
content/v2/shops.json:896:      "kind": "stall",
content/v2/shops.json:901:      "kind": "stall",
content/v2/shops.json:906:      "kind": "stall",
content/v2/shops.json:911:      "kind": "stall",
content/v2/shops.json:916:      "kind": "stall",
content/v2/shops.json:921:      "kind": "stall",
content/v2/shops.json:926:      "kind": "stall",
content/v2/shops.json:931:      "kind": "stall",
content/v2/shops.json:936:      "kind": "stall",
content/v2/shops.json:941:      "kind": "stall",
content/v2/shops.json:946:      "kind": "stall",
exit=0
```

## Final allowlist diff

```text
M	KNOWLEDGE.md
M	content/v2/shops.json
A	css/v2/shop4.css
A	docs/G8_REPORT.md
M	js/interior/index.js
A	js/interior/shop4.js
A	js/phone/shop4.js
A	js/phone/shop4_queue.js
M	js/shared/interior.js
A	js/shared/v2/shop_sim.js
A	js/v2/solo/shop4.js
M	server/src/api/interiors.js
A	server/src/api/shop4.js
A	server/src/db/migrations/223_shop4.sql
M	server/src/game/interiors.js
A	server/src/game/shop4.js
A	server/src/game/shop4_queue.js
A	server/src/game/shop4_reclaim.js
A	server/src/game/v2/features/shop4.js
A	server/test/shop4.test.js
A	server/test/shop4_boot.test.js
A	server/test/shop4_reclaim.test.js
A	tests/v2/fixtures/g8_interior_base.json
A	tests/v2/fixtures/g8_server.mjs
A	tests/v2/g8_client.test.mjs
A	tests/v2/g8_content.test.mjs
A	tests/v2/g8_sim.test.mjs
A	tests/v2/g8_solo.test.mjs
A	tools/qa/g8/shop4_shots.mjs
```

## Final visual and command review

All 28 REQUIRES match on BASE (requires_base.txt), and all nine Provides regex commands match on this tree (provides.txt; 13 SQL tables and 150 stall rows). The 29 changed regular files all match the allowlist. Under server/src/game/v2/ only features/shop4.js is added; scene.js is unchanged. KNOWLEDGE keeps its original bytes and has exactly one appended G8 section. shops.json bytes outside the lots array are unchanged.

`node /work/evidence/g8/final_checks.mjs` uses the repository scanner's scanBrandText for JS and brandHits for other changed text: zero changed-file hits (brand_changed.txt). The full `node tools/ci_brand_grep.mjs` has the same single inherited detection literal in js/gfx/profile.js:4 on BASE and G8 (brand_full*.txt). No scanner or brand allowlist was changed. No dependency, asset, protected path, symlink or existing test is part of the patch.

`node tools/waterbfs.mjs`: PASS on BASE and G8, five destinations reachable (waterbfs*.txt). `node tools/economy_sim_v2.mjs`: exit 0 on both, identical G0 gate output (economy_sim*.txt). diag.mjs: run on host by Claude after merge.

The final per-item review is /work/evidence/g8/self_review.md. Acceptance 1/2/3/4 and the overall boot-count condition of 7 remain FAIL for the reasons recorded above. Those failures are disclosed; this report does not authorize integration as GO.

STATUS: PARTIAL: items 0–6 implemented; 38/38 G8 tests and four final views pass / G0c shipped-feature test update, inherited-suite failures, total visual boot budget exceeded, I1 integrations
