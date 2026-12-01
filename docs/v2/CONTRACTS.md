# Gameplay v2 shared contracts — G0a session 1

Version 1. Owner: G0. Binding inputs: owner-approved `GDD.md`, `OWNER_DECISIONS_GAMEPLAY.md` (#1–30, Q1–12, N1–3), BUILD_PLAN §0 and G0, supplied read-only in `/work/attach/gameplay-v2/`. This is an additive contract layer. Nothing in the live game imports it. G0b will wire it; this package writes no player data and performs no migration.

**G0a2 completion note (2026-11-05):** the S1 description above is retained as history. Session 2 now supplies the remaining modules and tables, disabled registries, and forward migration 220 for the existing migration runner. No live import or feature wiring is added. The service-payment composition conflict recorded below still prevents an unconditional G0a GO.

## Units and authority

Money is integer game đ, never real currency. Durations are real seconds unless named minutes or game hours; instants are injected UTC milliseconds. A VN day is a UTC+7 calendar date `YYYY-MM-DD`. Day played means at least 10 played minutes on that date. Runtime callers must accumulate verified minutes and split intervals at VN-day and origin-expiry boundaries. Account age is elapsed real milliseconds, not days played. `minutesWorkedToday` is minutes in THIS job, never all jobs combined.

Pure functions are the same rules online and solo: later server authority and solo adapters import these modules and pass parsed JSON. Modules never load JSON, access the network, use browser globals, or sample a clock/random generator. Exported objects, functions and returned structured results are frozen. Invalid numerical input returns zero; invalid structured operations return `{ok:false,code}`. A failed transition leaves its input unchanged. Content tables themselves are loaded by the host; they should be treated as immutable versioned configuration. No JSON import attributes are used.

Server integration must serialize transitions under the account/lot transaction, persist daily counters and ledger receipts together, and supply trusted device IDs, event timestamps and prices. A pure transition is not a cross-process lock. Solo uses the same state rules, with explicit queue/reclaim exemptions below. Only verified played time earns XP. Any later economy-table revision requires a data-preserving migration and these gates; never rewrite historical purchases or balances.

## Module API

### `clock.js`

`GAME_DAY_S = 7175`; `V2_CLOCK_EPOCH_MS = Date.UTC(2026,10,1,17,0,0)` maps to day 0, game 00:00. This is the single day-length definition. `gameTime(nowMs)` returns `{day,hour,minute,phase,nightShift,golden}`; negative day indices before the epoch are valid. `gameHourFloat(nowMs)` returns [0,24). `realMsUntilGameHour(nowMs,h)` returns the next matching hour, zero if already there; h is [0,24). `vnDay(nowMs)` returns a calendar date; `isDayPlayed(minutes)` returns a boolean.

Daylight [06,18) and night [18,24)∪[00,06) each take 3587.5 real seconds. Night pay is [22,24)∪[00,06); golden hours [06,07), [17,18). No night compression. One game hour is 298.958333 real seconds. Consecutive equal real clock times shift by 1.003484 game hours. GDD's 5-minute hour, 60/60 split, 12 days/day and 40-minute night-shift window are rounded pre-N1 descriptions, not alternate constants.

### `econ.js`

| Export | Contract |
|---|---|
| `rankOf(level,{hasVenue=false,rankCap='chu'})` | Levels 1–3 học việc; 4–6 thợ; 7–10 thợ cả; level 10 + corresponding venue → chủ, then bounded by job rankCap. Musician cap is thợ. |
| `clampQuality(economy,q)` | Finite quality clamped to .8–1.25. |
| `jobXp(economy,{minutes,quality=1,u18Minute=null,originBonus=false})` | 2.5/min × quality × additive XP bonuses; null u18Minute means adult, otherwise minutes played at interval start. Splits the first-30-minute boost boundary. originBonus is a host-verified boolean for origin group and first 10 played hours. |
| `shiftPay(economy,{rank,seconds,quality=1,modifiers=[],groupRealPlayers=1,minutesWorkedToday=0,earnedToday=0,dailyCap,afkMs=0})` | Floor(rate × s/3600 × quality × (1+min(sum(modifiers),.35)) × group multiplier × legacy decay × legacy soft-cap). Modifiers are nonnegative fractions. Duration is the verified standard duration, not time spent idling. |
| `groupMoneyBonus(economy,members,accountId)` | Verified non-NPC self required; deduplicate accounts then devices. Distinct nonempty device IDs: 1→0, 2→.08, 3→.10, 4+→.12 (owner Q8(B), ECONGRP1). Members have accountId/deviceId/verified/npc. Host derives the corresponding groupRealPlayers for shiftPay. |
| `talentXpMul(economy,{groupBonusPct=0,u18Active=false})` | `1+min(100,groupBonusPct+50*u18Active)/100`. Takes the existing talent rule's numeric result; does not copy that rule. |
| `u18Boost(economy,{playedMinutesToday})` | `{active,jobXpMul,talentXpMul}`. First 30 minutes only. No money field. Host still enforces 60 min/day. |
| `dailyCap(economy,accountAgeMs)` | 1.5M if strictly younger than 72h; 3.5M thereafter. |
| `livingCostPerHour(economy,rank)` | 35k / 45k / 55k / 65k per real played hour. |
| `ledgerLimit(economy,kind)` | 50M for house_buy/front_buy/shop_upgrade/fleet_buy debits and front_refund credit; 2M for furniture_buy debits (G0d); other well-formed kinds 1.5M. Direction and refund-only restrictions are in economy.ledger.kinds. |
| `counterShiftPay(economy,{...shiftArgs,customers})` | Always shiftPay at chủ. Customers must be nonnegative; 0/4/8/16/32/160 all produce the same pay. |
| `tillAccrual(shops,{cap,till,minutes,customers,priceFactor=1,decor=1,reputation=1})` | Nonnegative integer addition ≤cap−till, bounded by shared 350k total. Flow changes fill speed, never the cap. See daily-budget accounting below. |
| `freezeData(value)`, `ruleError(code)`, `ruleFunction(fn)` | Shared recursive immutability, typed-error helpers, and a frozen boundary wrapper that catches malformed-input exceptions and rejects nonfinite/negative scalar results. |

`shiftPay` imports the existing `jobWage` from `js/shared/jobs3.js`: ×.7 at minutes≥150, ×.4 at ≥240, ×.5 when earnedToday≥dailyCap; AFK≥300000ms pays zero. All counters are evaluated BEFORE the contract. Group money is outside the .35 modifier cap but included in earnedToday. The cap is soft, never a zero-pay cutoff. V2 deliberately drops `secondJob` ×1.1 and the starter 30000 floor. A 4–8 minute apprentice shift is 13000–26000 at quality 1, before modifiers.

`front_refund` must match the original lot purchase debit, once, and ≤50M. Wallet maximum is 2 billion. G0a defines policy only; the old ledger assertion is untouched. The ownership reducer records immutable purchase/refund keys; the adapter must enforce them atomically.

### `own.js`

Price helpers: `housePrice(houses,id,hold='buy')`, `houseDailyCost(houses,id,{hold='rent',playedDays=0,minutes=0,legacyApartment=false})`; `placePrice(shops,id,hold='buy')`, `placeDailyCost(shops,id,{hold='buy',open=false,helpers=0,level=1})`; `upgradePrice(shops,targetLevel)`, `fleetPrice(fleet,id)`. Room's first 3 played days are free. `playedDays` counts prior qualifying days. Houses are private, nonexclusive; old apartments are bought free. Fleet licence requires chủ in a transport job; runtime enforcement belongs to G9.

`createOwnershipState(tables,{solo=false,lots=[],accounts={},N3_requireOpenDay=true})` returns frozen state. Tables is `{economy,shops,fleet,...}`. Accounts keyed by stable account ID have `{wallet,deviceId,rank,lastPlayedDay,storage}`; rank is the best eligible job rank. Lots supplied by G8/R1 have `{id,kind,zone}`; kinds front/stall/cart/hq. No G0 placement rows exist. State stores `rules,lots,accounts,queues,offers,ledger,mail,lastInactivity`.

Every transition returns `{ok:true,state,...}` or a typed error. Inputs are never mutated:

| Export | Contract |
|---|---|
| `claimLot(state,lotId,accountId,hold,price,now)` | hold buy/rent; price equals purchase debit (rent=0; daily rent charged separately). Reject held lot, invalid price/insufficient funds, >1 front, >1 stall, >2 carts. Reserve offered lots for the offered account. Clear same-kind queues on claim. |
| `releaseLot(state,lotId,accountId,now)` | Owner-only front/stall release; purchase-price refund, till to wallet, stock/decor to storage. No cart sale/reclaim is modelled. |
| `queueJoin(state,accountId,zone,now)` | Front: best rank thợ cả/chủ + active owned cart/stall, no held front, max 2 zones, one device per zone. Stall queue uses `cho_sat`, no rank requirement. |
| `queueOffer(state,lotId,now)` | Free front/stall only; head not already offered elsewhere gets exactly 3 real days. Expired offer moves to back before selecting next. Returns offer and expired offer. |
| `queueRespond(state,accountId,lotId,{accept,hold='rent',price=0,now})` | Acceptance strictly before expiry claims atomically; decline/expiry moves account to back. |
| `queuePosition(state,accountId,zone)` | 1-based phone position; zero absent. |
| `recordActivity(state,accountId,vnDay,{minutes=0,soldLotIds=[]})` | ≥10 verified minutes records day played; verified sale records lot open day and resumes it. |
| `inactivityStep(state,accountId,vnDay)` | 3 days without day played closes shop, retains lot, stops fees. 14 days releases front/stall; recorded buy refunded, renter zero; stock/decor stored, till collected. Idempotent same day. Mail 7/12. N3=true also reclaims fronts after 14 VN days without a sale, even with daily play. |
| `cartPlacementOk(carts,pos,frontDoors,hotspots)` | pos `{x,z,sidewalk:true,id?}`; other live carts ≥15m; design door exclusion rectangles `{minX,maxX,minZ,maxZ}`; design hotspot circles `{x,z,radius}` max 3 live carts, first claimant wins. Geometry in metres. |
| `passiveCap(tables,account,vnDay)` | account `{shopLevel,shops:[{place,open}],fleet:[{kind,npcDriver,active?}]}`. Sum open shops' effective level caps plus active NPC fleet, bounded at 350k. Invalid date returns zero. |

Shop level belongs to account, survives lot release. Effective level=min(account level, place maximum): cart 2, stall 3, front 4. Cart ownership is never reclaimed. `lot.hq.*` is outside every transition, queue and reclaim path. Solo has the same prices and limits but no competition queue or inactivity reclaim; “fronts free” means unoccupied/available, not a waiver of the 30M purchase price.

N3 mail uses the larger absence counter; keys use the controlling inactivity episode so daily login does not resend warnings about no sales. A full wallet produces `pendingCredit` for excess settlement, preserving value for an adapter to settle later.

`passiveCap` is the sole calculation of daily capacity, not an accrual counter. G8/G9/G11 must share `earnedPassive[vnDay]` and aggregate till under one account transaction. Room for a payment is `min(cap-earnedPassive, cap-till)`. Collecting the till must NOT reset earnedPassive. To call tillAccrual after collection, supply `cap = till + min(cap-earnedPassive,cap-till)`; apply returned amount to both counters. Rental/service credits consume this same room. Job earnedToday excludes passive.

### `services.js`

`serviceTable(economy)` returns frozen table rows. `SERVICE_PAIR_CAPS` is frozen eat 2, ride 3, repair 3, photo 2, tour 2, fleet_rental 1. `pairAllowed(log,buyer,seller,kind,vnDay,sameDevice)` counts `{buyer,seller,kind,vnDay,counted:true}` records for that directed pair; self and same-device accounts never count. Logs and trusted-device checks are host-supplied.

`servicePay(economy,kind,{sellerRank,seconds,quality=1,quotedPrice,priceFactor=1,realCustomer=false,allowed=false,sameDevice=true,routeVerified=false,remainingPassive=0,tillRoom=0,...shiftArgs})` returns `{buyerPays,sellerGets,intoTill,buyerEffect:true,counted}`. `intoTill` is the part of sellerGets credited to till, NOT an additional payment. Buyer pays the system; seller receives a separate system payment. Failed pair eligibility suppresses seller money, not buyer effects. Ride requires a verified route. The adapter must check buyer funds and actually deliver the effect before recording a completed transaction.

Buyer prices: food base 15–45k with .8–1.2 price factor; ride≤40k; repair 0–60k; photo 20–60k; tour free; fleet rental 25k/24h→15k till. Rental seconds represent the 24-hour service, not the booking click. Pair count alone does not enforce one concurrent rental: G9 must enforce one vehicle per renter over the 24-hour lease, including across midnight and different sellers.

The implemented real-customer +20% food/+10% ride premium occupies the quality allowance (multiply quality then clamp .8–1.25). Its treatment at the quality ceiling is a G0 modelling proposal, not an owner decision; see open limitations in the report. Tests compare equivalent NPC work with that same effective quality and cap. Reputation trust-level checks are G8's responsibility; buyer effects remain available without them.

### `needs.js`

`lazyValue(v0,ratePerSecond,seconds)` clamps v0+rate×elapsed to [0,100]. `evaluateNeeds(needs,state,{seconds,mode='active',online=true})` evaluates `{hunger,energy}`. Modes active/idle/heavy/running/bench/sleep; offline elapsed is zero. Hunger empties in 1.5 game days; idle×.5. Heavy −1/min, running −.5/min, bench +5/min, sleep +100/180s. `drinkTea(needs,stats)` adds 15 energy once.

`effects(stats)` returns ONLY `{moveMul,canRun,heavyTaskMul}`: hunger<30 move×.9; hunger=0 no running; energy<30 heavy animation×.9. Driving is unaffected. No quality/pay field or dependency exists. `refreshBuff(state,now)` sets refreshedUntil=now+one game hour, never adds duration. `buffQuality(tables,quality,state,now)` multiplies by 1.05 while buff active, then clamps to overall quality ceiling 1.25.

### `ids.js`

`validId(kind,id)` supports job, lot, so, npc, shop. Job/shop: `^[a-z][a-z0-9_]*$`; lot: `^lot\.(k[1-8]|hq|ring_[ab])\.[a-z0-9_]+$`; Sổ: `so.<page>.<slug>`; NPC: `npc.<slug>`. Syntax validation is separate from membership in a table. `LEGACY_MAPS` has jobs/passport/tour/checkins/photoSpots/flowers/titles, each injective. Job XP is retained, never recomputed during migration.

| Map | Live source and migration semantics |
|---|---|
| jobs | `js/shared/quest3_catalog.js` JOB_IDS; shipper→giao_hang, xeom→xe_om, taxi→taxi, quancoc→phu_bep, guide→huong_dan, photographer→chup_anh, fisher→ngu_dan_song, musician→nghe_si |
| passport | Same file PASSPORT_IDS, 14 entries → so.landmarks.passport_* |
| tour | `content/tour/stamps.json`, 7 stamp.* IDs → so.landmarks.tour_* |
| checkins / photoSpots | `js/shared/life2.js` CHECKINS (10); `js/life2.js` explicitly uses these as photo spots. Separate source namespaces map to so.photos.checkin_* and so.photos.spot_*. G16 must reconcile evidence without losing either record. |
| flowers | `js/quests.js` pickedIdx/flowerIdx 0–9 and legacy count fallback; `js/world.js` flowerSpots limit 10; `js/shared/badges.js` BADGE_LIMITS.flowers. Targets so.rare.flower_0…9. Online local evidence remains seen/pending validation. |
| titles | `js/shared/content4.js` CONTENT4_COSMETICS: 30 d4_title_N plus lamplighter; `content/dot3q/d4.json` and collections.json confirm rewards; `js/ui/photo4.js` renders titles. Also `js/shared/economy.js` DEMO_TITLE and `js/shared/badges.js` BADGES. All retained as titles/badges AND mapped to so.stories.title_*. |

The GDD's “30 titles” is an overview count: live data has 31 D4 titles, the demo title and six badges. No legacy progress is dropped. The mappings define permanent keys; Session 2 so_index now supplies all entries (G0a2).

### `jobs_api.js`, `index.js`, harness

`definePlugin(p)` checks and freezes `{id,group,roles[],makeTask(seed,rank,ctx),score(events,task),minDurationS(task)}`. Groups port/food/transport/service. Plugin authors must keep all methods pure and deterministic. `scoreLog(jobsTable,plugin,events,task)` wraps the scorer; each event has finite nonnegative `atMs` (relative to task start) and `reactionMs` (from an evidenced stimulus). Minimum duration uses the final timestamp; reactions≥120ms, strictly increasing event times, inter-event stddev≥5ms when ≥3 intervals. Result `{quality,valid,flags}` clamps quality .8–1.25; errors fail closed. Hosts must verify task start and event evidence independently; a scorer is not authentication.

`index.js` re-exports every S1 module. `SoloStore` is a JSDoc `{get(key),set(key,value),tx(fn)}` interface; `assertSoloStore(obj)` returns true or typed error. G20 owns durable storage. Harness memory transactions are synchronous, clone values and roll back on throw. The contract does not implement persistence.

`tests/v2/harness.mjs`: `loadTables(rootURL?)`, `seededRandom(seed)`, `fakeHost(seed,start)` with now/advance/random/recording bus, `createMemorySoloStore()`, `runTask(tables,plugin,{seed,rank,ctx,makeEvents})`, `replayLog(tables,plugin,task,events)`. Dummy fixture exercises full task→log→score→replay. Filesystem loading remains in harness/sim only.

## Tables and ownership

Every file has `{version:1,owner:'G0',schema:{field:type/range},rowOwners,...}`. Display text is `{vi,en}`; identifiers, enums and schema descriptors are not display text. Brand checks reuse `tools/ci_brand_grep.mjs` → `js/brands.js` and `tools/data/brand_denylist_extra.json`. No emoji or new art is included.

| File | Contents | Owners |
|---|---|---|
| economy.json | Rates, living averages/item costs, quality/modifiers, group XP/money, U18/origin windows, caps, wallet/ledger, service rows, six origins | G0 |
| ranks.json | Four rank rows, levels and venue requirement | G0 |
| jobs.json | Exactly 21 stable job rows; shift windows, peak hours, weather, venue and cap; generic validation | G0 base rows; G3 portDetails, G4 foodDetails, G5 transportDetails, G6 serviceDetails in package files |
| houses.json | Ward bed, room, apartment, townhouse prices and capacities; N2/Q4 | G0; G7 future furniture rows |
| shops.json | Places, 10 generic types, upgrades, helper limits/wages, pricing/ingredients, passive limits, lot/queue/inactivity rules, counts and simulation assumptions | G0; lot placements G8/R1 from Design D7; no G0 placements |
| fleet.json | Licence, 2→4 slots, driver wage, taxi apprentice 30k rental, four vehicle prices/passive values | G0; G9 future level rows |
| needs.json | Needs drain/recovery, thresholds, buff | G0 |

## Proposals, not owner numbers

B1 tunes these, preserving player data. They are not new owner decisions.

| Proposal | Value |
|---|---|
| U18 talent composition | 1+min(100,groupBonusPct+50×active)/100 |
| Job XP composition | 2.5×quality×(minutes×(1+.1×origin)+.5×boostedMinutes) |
| Fleet passive per vehicle/day | motorbike 20000, car 30000, ba_gac 25000, small_truck 35000 |
| Hunger idle multiplier | .5; offline zero |
| Energy | heavy −1/min; running −.5/min; bench +5/min; tea +15; sleep full in 180s |
| Refreshed quality | ×1.05 then overall clamp; refresh resets end |
| N3 warning counter | max(days since day played, days since sale), marker 7/12 once per controlling episode |
| Stall queue eligibility | no rank requirement; one Chợ Sắt pool |
| Anti-bot near-zero jitter | inter-event stddev <5ms rejected for at least 3 intervals |
| Unspecified job schedule details | non-port available all day; nem evening 17–21; delivery lunch 10–13; river peak 06–07/17–18; otherwise empty peaks where no exact GDD hours exist |
| Office origin's suggested groups | service and food (market seller / coffee); other origins follow GDD suggested group |
| Till speed | 24 real hours at 16 customers; flow capped 10×, price ≤1.2, decor/reputation each ≤2 |
| Fleet expansion sink | 5000000 to expand 2→4 slots, simulator only |
| Furniture sink | 12 items ×2000000 =24000000; no actual furniture/art rows |
| Queue mix | 30% Ít /45% Vừa /25% Chăm; 1000 players, 120 fronts, 400 real days |
| Queue churn | chance of starting a sustained 14-day absence per 14-day period: Ít .12, Vừa .08, Chăm .05; converted to daily hazard; release after 14 absent days |
| Queue offers | acceptance .8; response delay uniformly 1–4 days (4 times out); departed holders do not rejoin |
| Service premium composition | real-customer premium consumes quality headroom; at 1.25 no extra premium. Requires review against GDD wording. |
| Wallet-overflow settlement | retain pendingCredit, never discard refund/till value |

## Simulation and verification

`tools/economy_sim_v2.mjs` exports `loadSimTables()`, `runSim(tables,{seed=20261105})`, `renderReport(result)`. CLI writes deterministic JSON and Markdown tables and exits 1 on a failing gate. It imports real clothes, tiers, vehicles, SPIN_PRICE, job thresholds and jobWage policy. The milestone pass buys nothing and has no passive or owner rank. Each profile also runs front/queued ladders, minute by minute, 120-day accounting and up to 400 days to finish. Chăm rotates equivalent-rank jobs to avoid per-job decay; cham_decay keeps a single job. The food bot's fleet licence skips the transport-owner prerequisite, explicitly a modelling limitation.

Living averages are the whole cost model; no separate food/rent/fuel charge. Passive is already net of ingredients/place/helper/driver fees, not charged twice. Worst-case utilisation=1. Actual collected passive depends on purchases; report full-cap affordability separately from 120-day ratios. Queue simulator uses a compact state representation for the 1000-player run, with per-day invariants; rule reducers have separate behavioural tests. Queue statistics are conditional on service, with unserved count reported; they are not a forecast or acceptance target.

Run `node --test tests/v2/*.test.mjs` and `node tools/economy_sim_v2.mjs`. Regression suites and old D1 sim remain unchanged. No runtime code is loaded by the game, so diag/waterbfs and screenshots are not applicable to S1. The report records import-grep and additions-only proof.

## Complete (G0a2)

The following Session 2 deliverables are implemented and tested. S1 shipped no runtime registry or migration; these are new in G0a2:

1. `js/shared/v2/npc.js`, `so.js`, `events.js`, `rep.js`, `bus_events.js`, and their `index.js` re-exports.
2. `content/v2/foods.json`, `recipes.json`, `fish.json`, `places.json`, `npc_index.json`, `events.json`, `so_index.json`, `transit.json`, `objects.json` (80 NPC rows, 23 kept NPC mappings).
3. `server/src/game/v2/registry.js`, `bus.js`, `push.js`: V2_ENABLED unset means no routes/timers/subscribers.
4. `server/src/db/migrations/220_v2_core.sql` and its new PGlite test under `tests/v2/`; v2_ prefixes, safe deletion FKs, no ALTER of existing tables.
5. `js/v2/registry.js`, `js/phone/v2_apps.js`; hyphenated phone app IDs, collision tests.
6. `KNOWLEDGE.md` section `## G0a (2026-11-05)` in Session 2 only.

G0b existing-file wiring is a separate later package and is not Session 2 work.

## S1 follow-up additions and remaining conflict

No pre-existing S1 export changes behavior. `RULE_TABLE_SCHEMAS` and `validateRuleTable(name,table)` in `index.js` add nested schemas for all seven S1 tables, including required fields, arrays, enums, nullable values, finite ranges and unique row IDs. An adapter should validate tables before using the existing rules. Unknown fields fail validation; later package detail tables remain separate. `validateOwnershipState(state)` adds account, lot, queue, offer and ledger preflight without changing the reducers.

`rentalAvailable(rentals,buyer,nowMs)` checks a buyer's active `[from,until)` lease across all sellers, independent of VN midnight. `settleService(tables,state,request)` is an immutable atomic transition, returning `{ok:true,state,payment,replayed}` or a typed error. State is `{accounts:{id:{wallet,till,earnedPassive:{[vnDay]:amount},shopLevel,shops,fleet}},log:[],rentals:[],receipts:{}}`; shops/fleet use `passiveCap`'s existing account shape. Request contains `requestId,buyer,seller,kind,now,sameDevice` and the existing `servicePay` arguments. Trusted host evidence supplies duration, quality, prices, route verification and device relationship. Replay identity excludes the newly observed `now`, so a later retry returns the original receipt. A changed transaction body conflicts. Payment, pair log, passive earned counter and rental lease change together; insufficient funds changes nothing. Collecting a till never resets `earnedPassive[day]`. The authority adapter must persist the whole transition and deliver the buyer effect once inside its real transaction; this pure function is not a database lock or a wired G11 adapter.

`livingFallback(houses,{wallet,houseId,hold='rent',playedDays=0,minutes=0,shopCost=0})` quotes an affordable rental downgrade, or the free ward bed, and closes a shop when its supplied open-day fee cannot be paid. It returns `{wallet,houseId,hold,housePaid,shopPaid,shopOpen,downgraded}`. Purchased homes and inventory are retained; unpaid utilities create no debt. The host records a quote once per qualifying day. The utility policy is a G0 proposal.

The simulator additionally exports `queueSim(tables,ladder,seed,{observe}?)`. The optional observer receives each day's actions and compact queue/lot snapshot. A reduced 8-account, 2-zone, 70-day trace is replayed against the actual ownership reducers, including release, accept, decline and offer. Default simulation bytes and RNG consumption are unchanged.

**Contract conflict — service premium:** S1 `servicePay` uses `quality * (1 + realBonus)` before the .8–1.25 clamp. This exceeds the *same unmodified quality* NPC comparison at quality 1, but suppresses the explicit food +20% / ride +10% premium at quality 1.25. Both issues were disclosed in `G0a_REPORT.md`. Changing this export is prohibited by the G0a2 preservation rule; its behavior and owner numbers remain unchanged. The atomic wrapper does not resolve or conceal that semantic conflict. A follow-up contract decision is required before G0a can receive GO.

## Session 2 pure APIs

All functions below are frozen exports with injected inputs, no storage, clock sampling, network or browser access. Structured failures are `{ok:false,code}`; successful structured outputs are deeply frozen. `index.js` re-exports all five new modules. The existing purity scan discovers every file under `js/shared/v2/`. `loadTables(rootURL?,names?)` adds an optional filename list while preserving the original seven-table default.

### NPCs and relationships — `npc.js`

`npcId(interimId)` returns `npc.<interimId>` for `nNN_<slug>` IDs, using the existing NPC validator. `fromInterimNpc(profile)` converts `hp.v2.interim.npc/1`, and `validateNpc(row)` returns true or an error. The row keeps all authored fields, including row/zone/name/role/hours/schedule, voice and relationship lines, gifts, likes/dislikes, biography, personality and metadata. Original ID/format/job/role values are retained in `interimId`, `interimFormat`, `interimJobLink`, `interimRoleTag`. `jobLink` is canonical or null; `roleTag` is canonical when it names a job, otherwise unchanged. Known NPC references become canonical IDs while retaining `interimNpc`.

`INTERIM_JOB_IDS` is the frozen job map. Exact S1 IDs map to themselves; `huong_dan_vien → huong_dan`, `xe_tai_cang → xe_tai`. Missing jobLink becomes null. Unknown non-null job links return `unmapped_job_link`; the generator stops instead of silently dropping them. All 80 current profiles map successfully.

`legacyRefs:[{file,id,kind}]` parses each retained profile's `legacyHint`; `legacyIds` is the unique ID list. Direct NPC IDs and `STORY_ROLES` keys have kind `npc`; `occupations[20]` and `[39]` have kind `voice_role`. In particular Bà Năm's legacy reference is role `39`, not an invented stable NPC entity ID. Every reference is checked against the named source file. Consumers must inspect `legacyRefs.kind`; `legacyIds` is not an entity-only alias map. G12 owns later reference reassignment and removal of out-of-area fishermen/Cát Bà NPCs.

`homeAnchor` is the first home place, falling back to the first schedule place; `workAnchor` is the first work place with the same fallback. Both preserve semantic place fields and have `pos:null`. `lookKitId:null` reserves D4 output. `scheduleBlockAt(npc,gameHourFloat)` wraps modulo 24 and returns one block. Blocks use `[from,to)`, including a midnight-crossing block; validation proves exactly 24-hour coverage with no overlap or gap. Use `gameHourFloat(nowMs)` from the shared clock. Walking, interpolation and physical positions are G12.

`REL_LEVELS` is `[{id,min}]`: la/0, biet_mat/20, quen/60, than/140, tri_ky/260. `relLevel(points)` returns the ID. `relGain(state,{kind,npcId,gameDay,vnDay,liked}) → {state,gained}` accepts `{}` initially and stores `{npcs:{[id]:{points,talkDays,purchaseDays,giftDays}}}`. Game-day keys are signed integers, matching the clock even before its epoch; gift days are valid VN calendar dates. Historical counters are retained so retries or out-of-order days cannot reopen caps. Talk +2 once/game day, purchase +1 at most 3/game day, favour +10, liked gift +6 once/VN day, help +8. Disliked gift adds zero and consumes that day's gift slot (proposal). No absence decay. Talk/gift retries are idempotent; purchase/favour/help receipt idempotency belongs to the authority adapter. Gift purchases must be verified from shop receipts by that adapter.

`relUnlocks(level)` returns cumulative flags: quen adds `.05` discount, streetNews and favours; than adds personalStory, meetings and phoneMessages; tri_ky adds title, personalItemOrDish and shopHelper.

### Sổ — `so.js`

`SO_PAGE_IDS` in `ids.js` is the single namespace map, preserving S1 exports:

| Interim page | Canonical slug | Completion quota | Additional rule |
|---|---|---:|---|
| dia_danh | landmarks | 27 | 23 in play area, 4 waiting |
| cong_trinh | cong_trinh | 40 | Proximity/reading |
| chuyen_cu | stories | 60 | Story evidence |
| am_thuc | am_thuc | 30 | All 3 stamps per dish |
| ca | ca | 16 | 4 rare, weight records; sea gated by Q9 |
| dieu | dieu | 18 | 8 models + 10 flight feats |
| do_hiem | rare | 30 | Rare finds |
| anh | photos | 60 | Separate album capacity 100 |

`SO_PAGES` contains those quotas, localized titles and unlock kinds; total **281**, not the rounded “~290” overview. `SO_STATES=['seen_unconfirmed','confirmed']`, `FOOD_STAMPS=['tim','nem','hoc']`.

`validateSoEntry(entry)` validates `{id,page,state,seenAt,confirmedAt?,stamps?}` with UTC millisecond timestamps; food stamp values are confirmation timestamps. `importSeen({entries},ids,now)` accepts only string IDs, returns only the entry-state whitelist, and never imports money/items or downgrades a confirmation. Valid unknown content IDs remain visible pending entries. `confirmEntry(state,id,{serverConfirmed:true,kind,atMs,stamp?})` requires authority-validated proof; the boolean itself is not authentication. Imported marks are confirmed on the next server proximity pass. Food stamps require proximity/find→tim, taste→nem, cook→hoc; an arbitrary stamp attached to a different proof kind fails. A food entry contributes to completion only when all three stamps are confirmed. Existing confirmation timestamps are retained on retry.

`fromInterimSo(pageFile)` returns converted rows and preserves authored fields. Example: cc01 becomes `so.stories.cc01`, retaining `interimPage:'chuyen_cu'` and `interimId:'cc01'`. The root index selects metadata plus `interimFile`; authored prose remains owned by G13d. Absent interim pages need no fabricated content: quotas remain in `SO_PAGES`, and tables can load independently of the interim files.

`soProgress(state,index) → {pages:{[slug]:{confirmed,total,pct}},overall:{confirmed,total,pct}}`. Percent is 0–100, not a fraction. Only server-confirmed complete entries count. Index rows may supply `progressKey` to deduplicate evidence, `aliases` for later canonical correspondence, or `countsTowardProgress:false` for supplemental entries. Photo/check-in records for the same exact legacy venue share one progressKey, while both permanent source IDs remain stored. Overall percent uses total confirmed / 281, not the unweighted mean of pages.

**Legacy-counting proposal and limit:** the required index retains 89 legacy rows alongside 194 authored rows, so raw row count is not the quota. There are 98 story rows including 38 legacy titles and 40 rare rows including 10 flowers. Current progress saturates at each GDD quota and never drops an entry. This is a disclosed G0 proposal, not a resolved semantic correspondence between old titles/flowers and new G13 entries. G16 must review aliases/supplemental membership before enabling the collector board; the current percent must not be presented as proof that all new authored entries were completed.

### Street events — `events.js`

`validateStreetEvent(type)` validates `{id,title,zoneWeights,durationGameHours:[1,3],jobModifiers:[{jobId,add}],effects}`; IDs are lowercase underscore slugs. Effects are booleans only. `zoneEventsForDay(table,zone,gameDay,seed)` returns 1–2 occurrences `{id,type,zone,gameDay,startHour,endHour,durationGameHours}`. Zones are K1–K8, day is the signed shared-clock day, seed a finite number or string. The deterministic string hash seeds the harness-compatible LCG constants 1664525/1013904223. Weighted selection follows zone affinities. One event uses the full day; two use separate 12-hour intervals. Integer starts and durations 1–3 guarantee no overlap and no crossing into the next day. It samples no ambient randomness.

`activeEvents(table,zone,nowMs,seed)` uses `gameTime` and `gameHourFloat` and half-open intervals. Online and solo must pass the same table/seed/clock to see the same schedule. Scheduling persistence/broadcast is G15; this function creates no timer.

`eventModifiers(table,occurrences,jobId)` returns numeric additive fractions, deduplicating occurrence IDs. Feed them into the existing `shiftPay(...,{modifiers:[...hour,...weather,...event]})`; the sole +35% cap stays in `econ.js`. No event multiplies final pay separately. Tàu vào gives +.20 to boc_xep/lai_cau/xe_tai. Other positive job effects use provisional +.10. Relationship/reputation effects remain flags; any actual relationship help uses `relGain` +8 after verified participation.

### Reputation and weekly cups — `rep.js`

`BOARDS` has exactly job_skill, busy_shop, nice_home, collector, strongest_club. `BOARD_SCHEMA` describes their fields. No board measures wallet or money. `jobBoardScore(shifts)` takes oldest-to-newest records with `{valid,quality,abnormal?,flags?}` and returns `{meanQuality,shiftCount,sampleCount}`: mean of the last 20 valid, non-abnormal, unflagged shifts; count is all valid shifts, zero mean if empty.

`shopBoardCount(visits,{weekKey}) → {customers,weighted,players,npcs}` takes one shop's verified receipt rows `{id,weekKey,kind:'player'|'npc',quality,customerId?,ownerId?,trust?,sameDevice?}`. Receipt IDs deduplicate; player visits require trust≥1, explicit sameDevice:false, no self-purchase, and at most 2 visits/customer/week. NPC visits count. `weighted` sums quality (.8–1.25); player count is counted visits, not unique identities. Multiplication by quality is a G0 scoring proposal, never a payout.

`voteAllowed(votes,voter,targetOwner,weekKey,{trust,sameDevice})` allows at most 3 counted votes by a voter/week, trust≥1, no self-vote and explicit sameDevice:false. Votes carry `{voter,target,weekKey,counted?}`; false means invalidated. Host owns receipt uniqueness and real device evidence.

`weekKey(nowMs)` is the VN Monday's ISO date (proposal). Additive `clock.vnWeekday(nowMs)` returns JS weekday 0=Sunday through 6=Saturday in VN time. `WEEKLY_CUPS` is the table argument for `cupForDay(table,vnWeekday)` and `cupReward(table,kind)`:

| VN days | Kind | Score |
|---|---|---|
| Mon–Tue | job | Best contest-shift quality; rotation bánh đa cua / giao hàng / chụp ảnh / lái cẩu |
| Wed–Thu | fishing | Sum of 3 heaviest fish in the window |
| Fri–Sat | chess | Group knockout |
| Sun | delivery_relay | Total time and quality across 4 legs |

G17 selects the rotation member for the week; a weekday alone does not identify a rotation index. Divisions retain existing `CLUB_BRACKETS` IDs/labels rookie/Tân binh, skilled/Thạo nghề, expert/Cao thủ. Ranked entry requires the Google link. Closed-circuit racing remains separate. `CUP_REWARD_SCHEMA` permits exactly `{decoration:string|null,title:string|null,reputationPoints:integer}`; additional fields are rejected. Current assets are null pending G17 and points=25 is a proposal. There is no money key. Strongest Hội keeps cumulative reputation forever, with a 4-week form view; the existing 2-week decoration-drop season does not reset ranks.

## Bus catalog and isolated server composition

`BUS_EVENTS` in `bus_events.js` is the single deeply frozen catalog. Each row contains exact `fields`, a valid `sample`, `push` target category or null, and optional legacy source. `validateBusEvent(kind,payload)` returns true or a typed error without throwing. Kind syntax is `^[a-z0-9]+(\.[a-z0-9_]+)+$`; unknown kinds and extra payload keys fail. IDs are opaque game IDs; no display names, chat, email or other personal text. Amounts/counters are nonnegative safe integers, quality .8–1.25. Consumers still validate authority, table membership and receipts.

| Kind | Exact payload fields | Push |
|---|---|---|
| v2.legacy.life.drink | accountId, pointId, itemId, amount, requestId | — |
| v2.legacy.life2.checkin | accountId, pointId, requestId | — |
| v2.legacy.quan.sale | accountId (seller), buyerId, dishId, quantity, amount, requestId | — |
| v2.legacy.interiors.enter | accountId, locationId | — |
| v2.legacy.jobs3.shift_paid | accountId, offerId, jobId, amount, xp | — |
| v2.legacy.economy.purchase | accountId, itemId, amount, requestId | — |
| v2.shift.done | accountId, shiftId, jobId, quality, valid, amount | account |
| v2.shop.sale | accountId, shopId, receiptId, quality, amount | account |
| v2.till.filled | accountId, shopId, amount | account |
| v2.lot.changed | area, lotId, occupied | area |
| v2.queue.offer | accountId, lotId, expiresAt | account |
| v2.so.seen / v2.so.confirmed | accountId, entryId | account |
| v2.relationship.gain | accountId, npcId, gained, points, level | account |
| v2.street.start | area, eventId, typeId, gameDay, startHour, endHour | area |
| v2.street.end | area, eventId | area |
| v2.rep.updated | accountId, board, revision | account |
| v2.cup.updated | accountId, kind, weekKey, revision | account |
| v2.needs.buff | accountId, buff, expiresAt | account |
| v2.service.done | accountId, receiptId, counted | account |
| v2.fleet.changed | accountId, vehicleId, revision | account |
| v2.home.changed | accountId, homeId, revision | account |
| v2.story.progress | accountId, chapterId, stepId | account |

Legacy source facts, read-only in G0a2: life.js drink uses `id,point.id,item.id,item.price,b.requestId`; life2.js stamp uses `id,point.id,b.requestId`; quan.js buy uses seller `b.sellerId`, buyer `id`, `d.id,b.quantity,cost,b.requestId`; interiors.js command join uses `id,place.id`; jobs3.js successful finish uses `account,offerId,row.job_id,wage,xp`; economy.js buy uses `account,b.item,-amount,b.requestId`. G0b adds hooks after successful commit and excludes receipt replays. No hook has been added here.

`server/src/game/v2/bus.js`: `createV2Bus({validate=validateBusEvent,log}={}) → {emit,on,size}`. `emit(kind,payload)` synchronously returns boolean, drops invalid events and logs each invalid kind once; validator/logger/subscriber exceptions cannot break other subscribers. Each subscriber gets an independent clone. `on(kind,fn)` returns idempotent off; `size()` counts subscriptions. No timers.

`push.js`: frozen `PUSH_KINDS` derives from the catalog; `createV2Push({bus,send}) → {stop}` subscribes only to push kinds and calls `send({accountId}|{area},kind,payload)`. Stop is idempotent and removes all its subscriptions. Missing injected dependencies throw a programmer-facing TypeError at construction, not during rule validation.

`registry.js`: `async register(app,opts={})`; enable decision is `opts.enabled ?? app.config?.v2?.enabled ?? parseBool(process.env.V2_ENABLED)`. Only boolean true enables; env parser accepts trimmed 1/true/yes/on case-insensitively, default false. Disabled registration makes zero app calls and no database access, routes, timers or bus subscriptions. Enabled registration binds the module singleton, installs push subscriptions and calls `app.provide('v2bus',v2bus)` and `app.onStop(stop)`. `opts.send` defaults to `createAppV2Send(app)`, which emits the numeric `v2push` envelope below; G0b owns the gateway subscriber. `opts.log` is optional.

**G0c lifecycle (G0bF part 1):** the factory APIs above remain supported. The registry provides the exported module singleton `v2bus` from `server/src/game/v2/bus.js`. Its identity is stable across imports and app restarts. Before enabled registration and after stop, `emit` returns false without validating, cloning, logging or delivering; `on` returns an inert disposer and `size` is zero. Environment opt-in alone does not activate an imported module. Registration resolves the flag with the existing precedence, binds a fresh factory bus, installs push subscriptions and provides that same singleton. `bindV2Bus(options)` is a registry lifecycle function returning an idempotent release; a second active app fails with `v2bus_already_bound` rather than taking over listeners. Stop removes push listeners and unbinds; subscribers from the previous app are never copied into a new binding. A failed registration also releases its binding. Factory instances remain independent and enabled for explicit use/tests.

The default `send` is `createAppV2Send(app)` from `push.js`, which converts validated events with `js/shared/v2/push_wire.js` and emits **`app.bus.emit('v2push', message)`**. An explicit `opts.send(target,kind,payload)` retains the original callback API and replaces the default adapter. No `app.bus` subscription, gateway, route, timer or database access is added by this contract package.

### G0c push wire contract

`V2_PUSH_EVENT='v2push'`; `toV2Push(kind,payload)` returns the deeply frozen internal envelope `{target:{accountId}|{area},type,args,caps:CAPS.V2}`, or null for an invalid/non-push/unrepresentable event. `V2_PUSH_CODES` maps the exact dotted string kinds to numeric EVENT codes. `CAPS.V2=32` (bit 5) and EVENT 64–80 are reserved in `js/shared/protocol.js`. Both additions are non-enumerable, preserving legacy enum snapshots and all old codes/bit values. The encoder remains the existing `encodeEvent(writer,type,args)` with at most eight signed int32 args.

The envelope target is server-internal. The gateway must deliver account pushes only to that account's current connection, area pushes only to current sessions in the specified K1–K8 area, and neither to a connection without negotiated CAPS.V2. The resolved server v2 flag must gate both subscription and capability negotiation; attach/RESUME clears this bit just like the existing connection caps. No account ID, opaque resource ID or text is packed into an integer, hashed or broadcast as payload. Client code advertises this bit only after enabled init. These gateway/client hooks belong to G0b and are **not implemented by part 1**.

Frames are resource invalidations with optional numeric hints, not sufficient evidence to apply a state transition or reward. Consumers reload the corresponding authoritative resource, also after reconnect; IDs and receipt details come from that resource. No new HTTP URL or client consumer is defined here. In particular zero-arg Sổ/story frames invalidate the whole corresponding view. Quality is a display hint rounded to thousandths; authority retains the unrounded value. Other single-word numbers must fit int32 exactly; overflow is rejected, never wrapped or silently clamped.

| Dotted kind | EVENT constant / code | Exact args |
|---|---|---|
| v2.shift.done | V2_SHIFT_DONE / 64 | [round(quality×1000), valid ? 1 : 0, amount] |
| v2.shop.sale | V2_SHOP_SALE / 65 | [round(quality×1000), amount] |
| v2.till.filled | V2_TILL_FILLED / 66 | [amount] |
| v2.lot.changed | V2_LOT_CHANGED / 67 | [areaNumber, occupied ? 1 : 0] |
| v2.queue.offer | V2_QUEUE_OFFER / 68 | [expiresLow, expiresHigh] |
| v2.so.seen | V2_SO_SEEN / 69 | [] |
| v2.so.confirmed | V2_SO_CONFIRMED / 70 | [] |
| v2.relationship.gain | V2_RELATIONSHIP_GAIN / 71 | [gained, points, relationshipLevel] |
| v2.street.start | V2_STREET_START / 72 | [areaNumber, gameDay, startHour, endHour] |
| v2.street.end | V2_STREET_END / 73 | [areaNumber] |
| v2.rep.updated | V2_REP_UPDATED / 74 | [board, revision] |
| v2.cup.updated | V2_CUP_UPDATED / 75 | [cupKind, YYYYMMDD of weekKey, revision] |
| v2.needs.buff | V2_NEEDS_BUFF / 76 | [1, expiresLow, expiresHigh] (1 = sang_khoai) |
| v2.service.done | V2_SERVICE_DONE / 77 | [counted ? 1 : 0] |
| v2.fleet.changed | V2_FLEET_CHANGED / 78 | [revision] |
| v2.home.changed | V2_HOME_CHANGED / 79 | [revision] |
| v2.story.progress | V2_STORY_PROGRESS / 80 | [] |
| v2.rep.changed | V2_REP_CHANGED / 81 | [zone K1–K8 → 1–8 else 0, total] (NX169, nối thêm cuối; gateway nhận 64–81) |

areaNumber is 1–8 for K1–K8; relationshipLevel is 0–4 for la/biet_mat/quen/than/tri_ky. Boards are 1–5 for job_skill/busy_shop/nice_home/collector/strongest_club; cups are 1–4 for job/fishing/chess/delivery_relay. Deadline input is a nonnegative safe integer in UTC milliseconds, encoded as `low = expiresAt | 0`, `high = floor(expiresAt / 4294967296)`; decode with `(low >>> 0) + high * 4294967296`. This preserves millisecond precision through Number.MAX_SAFE_INTEGER without a 2038/uint32 wrap. The six legacy fact kinds have no push code.

### G0c `hp-photo-shot` contract (producer hook reserved for G0b)

Dispatch `window.dispatchEvent(new CustomEvent('hp-photo-shot',{detail}))` once for a successful v2 capture. The producer is `js/ui/photo4.js`, after a nonempty PNG Blob is accepted by `rememberPhoto`. Use that function's returned `photoId`, not a second identity. Do not emit for null Blob, a hidden/aborted capture, an obsolete generation, preview thumbnails, re-downloads or group-upload retries. Gate the new event with the client registry's resolved accessor. Existing photo behavior and the `hp3d:photo-taken` event remain available independently.

`detail` has these exact keys (no optional missing keys):

| Key | Type / meaning |
|---|---|
| version | literal 1 |
| photoId | UUID string from the accepted session-local photo record |
| blob | nonempty Blob, type image/png; local pixels, never a URL or a data URL |
| capturedAtMs | nonnegative safe integer UTC milliseconds at the rendered capture |
| width, height | positive integer canvas pixel dimensions |
| position | copied `{x,y,z}` finite world coordinates of the avatar at capture |
| camera | copied `{x,y,z,qx,qy,qz,qw,fov}` from the photo camera, finite values; normalized quaternion; vertical fov in degrees, 0 < fov < 180 |
| landmarkId | existing legacy photo landmark ID string, or null when unspecified |
| tags | copied array of unique strings; currently [] or ['tour'] |

Snapshot metadata in the rendered handler **before** asynchronous `toBlob`; later avatar/camera motion must not change it. Freeze the detail, position, camera and tags; Blob contents are already immutable. Consumers must not revoke producer URLs or retain full-resolution blobs indefinitely. This is a local capture notification, not trusted position, ownership or quest evidence. Server confirmation still requires its own verified state. The event does not upload or persist anything automatically. Part 1 documents this schema only; no producer/listener is wired yet.

### G0c durable lot-refund reference (ledger hook reserved for G0b)

Extend the existing positional API additively as `ledger(q,accountId,key,source,amount,jobId='none',flow='grant',reference=null)`. Only the future enabled `front_refund` path consumes `reference={lotId,purchaseKey}`. It must validate a durable original debit, including refunds below the legacy 1.5M limit. A boolean such as `alreadyRefunded`, an in-memory reducer receipt or a caller-supplied original amount is not proof.

The exact keys match `own.js`'s purchase/refund identity: purchase **`purchase:<lotId>:<claimSerial>`**, refund **`refund:<purchaseKey>`**. Example: `purchase:lot.k1.a:42` → `refund:purchase:lot.k1.a:42`. For the persisted adapter, lotId follows `validId('lot',...)` and is at most 96 ASCII characters; claimSerial is a positive safe integer written in canonical decimal without leading zeros. Both keys fit the existing KEY alphabet and 160-character ledger limit. G8 must persist and increment the lot's claimSerial transactionally across release/reclaim/restart; never reset it to reuse an old purchase identity. The pure ownership reducer's existing purchaseKey is unchanged.

Under the existing account row lock and within the same transaction, the ledger adapter must require source `front_refund`, flow `refund`, positive integer amount ≤50M, an exact reference/key match, and a persisted `wallet_ledger` row at `purchaseKey` with the same account, source `front_buy`, and negative amount exactly `-amount`. The key must embed the supplied lotId and canonical serial. No referenced row, a rental/zero-price holding, wrong account/source/lot/amount, extra reference fields or an arbitrary new refund key fails before writing money. Refunds are the full original purchase debit, as in `own.js`; partial refund splitting is unsupported.

The existing unique idempotency key enforces one canonical refund for the original debit. Retry returns the existing row only after checking its account/source/amount; a changed body conflicts. Never generate a new refund key from the refund requestId. Account deletion removes both rows via existing FKs. This requires no new table or changed old migration. Keep the 2-billion wallet cap; if the full refund cannot fit, retain the entitlement/pending settlement transactionally and retry later rather than discarding it. Other large debit kinds still follow economy.ledger.kinds. While v2 is disabled, the old validation and byte-level behavior remain the implementation requirement. Part 1 supplies the contract; `quest3_store.ledger` is not yet extended.

Composition clarification: registry imports its two new sibling modules; those import only shared v2 contracts. No new module imports an existing server runtime module, and no existing server module imports this directory. A literal reading of “all three import only shared and node built-ins” conflicts with composing the separately requested bus/push factories; this narrowly scoped sibling dependency is disclosed for review.

## Migration 220 and reserved ownership

`220_v2_core.sql` creates exactly two tables, using the runner's search_path in either public or game. No existing table is altered and no account data is inserted. RLS is enabled on both new tables; `protectGameSchema` additionally forces RLS and supplies game.server_only policies and permissions. Public mode retains the ordinary table-owner bypass, tested with a non-superuser owner; forcing public RLS without a policy would block that owner.

| Table | Columns |
|---|---|
| v2_account | account_id UUID PK/FK accounts(id) ON DELETE CASCADE; origin nullable text constrained to sinh_vien/dan_chai/van_phong/tho_cang/bep_que/tai_xe; v2_started_at nullable timestamptz; flags JSONB NOT NULL default object, object CHECK |
| v2_day | account_id UUID FK CASCADE; vn_day date; played_s integer≥0 default0; open_shop boolean defaultfalse; u18_boost_s integer≥0 default0; PK(account_id,vn_day) |

`played_s/60` feeds `isDayPlayed` and the existing minutes-based boost rules; `open_shop` supplies the N3 open-day fact; `u18_boost_s` records consumed boosted seconds. Flags never substitute for feature-owned state. Migrations are forward-only and checksummed; rerunning the runner applies zero new files. Prefix `v2_` avoids existing economy/talent table-count contracts.

Reserved map: **220 G0; 221 G2; 222 G7; 223 G8; 224 G9; 225 G10; 226 G11; 227 G12; 228 G16; 229 G17; 230 G15; 231 G18; 232 G19; 233–236 G21; 237–239 spare.** 220 does not own job XP, houses, lots/queues/tills, fleet, needs state, passive/services, relationships, Sổ state, reputation/cups, street schedules, story progress or talent tables.

## Session 2 tables and downstream rows

All nine tables retain the S1 envelope. The envelope scanner now checks all 16 root tables; nested rule invariants and cross-table references are checked in the new tests. No G13 source or content test changes.

| Table | G0 contents | Later row owners |
|---|---|---|
| foods.json | 30 numbered slots; G13 names/IDs when present; 12 named seed foods/drinks, price bands and satiety proposals, high-quality sangKhoai eligibility, needs.buff reference | G4 remaining detail; G13d prose |
| recipes.json | 8 seed recipes covering all 6 food jobs and coffee variants; cost=floor(seed sale price × imported shops.ingredientsFraction); reference retained | G4 ingredients/steps/remaining recipes, currently empty |
| fish.json | 16 river slots, 4 rare; 4 existing FISH IDs/names/prices; G13 Sổ links and water kinds; no sea rows | G6 weights/catch rules/new prices, null until supplied; G13d prose |
| places.json | 8 GDD zone names; Chợ Sắt hall ~150 stalls; Nhà hát lobby/stage; cart hotspot target40 | G23 interiors; G8/D7 cart positions; pos:null and empty arrays |
| npc_index.json | 80 converted profiles, 8×10, 23 retained; no D4 look kit | G13a authored profiles, G12 runtime, D4 looks |
| events.json | 12 GDD types, affinities, duration/count bounds, additive job effects and flags | G15 2–3 variants/type and positions; empty |
| so_index.json | 8 page quotas; 89 legacy metadata rows +194 current interim metadata rows | G13d prose; G16 missing canonical/alias rows and confirmation |
| transit.json | loops 01/02/03, fare7000, ~24 stops; Bến Bính ferry fare5000, ownerReview:true | G15/D7 stops/route positions; ferry path needs owner review; empty |
| objects.json | bench16→60, tea8→30 at3000, vending20 at8000–12000, fuel4, bus stops~24, ferry1, taps10 free, boards8, additional chess2/court1 | G15/D7/D2 placement maps; zero position rows; effects point to needs.json |

NPC index is generated, never hand-edited: `node tools/v2/gen_npc_index.mjs`; `--check` compares exact bytes. It stops unless all 80 valid profiles exist and roster invariants hold. `generateNpcIndex(rootURL?)` and `serializeNpcIndex(rootURL?)` are exported for tests. All other tables are independent JSON inputs at runtime; optional interim sources are not filesystem dependencies of shared functions.

## Client registry and future phone modules

`js/v2/registry.js` exports `isV2Enabled({search='',buildFlag=false}={})`: true for boolean buildFlag or query v2=1; default false. It never reads ambient location. `createV2Registry() → {init,enabled,registerSolo,solo,features}` owns a private adapter map. `registerSolo(feature,adapter)` takes an object and checks a supplied `.store` with existing `assertSoloStore`; duplicate/invalid registrations return typed errors. `solo(feature)` returns the registered shallow-frozen adapter or null; `features()` returns a frozen sorted list. Nothing registers itself on import.

**G0c lifecycle:** each factory instance exposes `init(gameCtx)` and `enabled()`. Module exports `init(gameCtx)` and `getV2Enabled()` use a single module registry, initially disabled. Init returns that registry and resolves `{search:gameCtx?.v2?.search ?? globalThis.location?.search ?? '', buildFlag:gameCtx?.v2?.buildFlag ?? false}` through the unchanged pure parser. Supplying search `''` suppresses the ambient query. Accessors return the saved boolean without re-reading the URL or context; an explicit re-init updates it. No context mutation, host service, adapter activation, feature import, storage, route, subscription or timer occurs. Isolated factory init never changes the module decision. Reading the module or accessor before init needs no browser globals. G0b owns calling init from the actual game boot and using the resolved decision in hooks.

`js/phone/v2_apps.js` exports frozen `V2_APPS`; each row has `{id,title:{vi,en},icon,accent,module,owner,soloOk}`. Icons reuse the live phone icon vocabulary. Missing modules are future G0b pending screens, with no eager import here.

| ID | Exact module | Owner | Solo |
|---|---|---|---|
| jobs4 | js/phone/jobs4.js | G2 | yes |
| shop4 | js/phone/shop4.js | G8 | yes |
| fleet | js/phone/fleet.js | G9 | yes |
| house | js/phone/house.js | G7 | yes |
| so | js/phone/so.js | G16 | yes |
| album | js/phone/album.js | G16 | yes |
| rep | js/phone/rep.js | G17 | no |
| origin | js/phone/origin.js | G18 | yes |
| npc-contacts | js/phone/npc_contacts.js | G12 | yes |

The hyphenated app ID follows the actual phone validator; BUILD_PLAN's npc_contacts spelling is a module basename only. The new house module is distinct from the existing house-view art helper. Tests import live PHONE_APPS/PHONE_REDIRECTS to prove no collision.

## Proposals, not owner numbers — G0a2 additions

| Proposal | Value / limit |
|---|---|
| Disliked gift | 0 points; consumes one gift slot for that NPC/VN day |
| Relationship counter history | Retain per-day keys to make old retries safe; host may compact only behind a durable replay boundary |
| Legacy photo convergence | checkins/spot evidence for the same exact venue shares one completion key; both IDs persist |
| Legacy excess/quota policy | Confirmed distinct keys capped at the GDD page quota; unresolved legacy/authored correspondence remains a G16 review item |
| Event affinity | weight1 for listed zones (or all8 for rain/breakdown), weight0 elsewhere |
| Event timing | Uniform count1–2, duration1–3 integer hours, non-overlapping half-day partitions when count2; named morning/night variants are G15 |
| Non-port event pay | +.10 per listed job; port arrival +.20 is the GDD value; all share the existing +.35 cap |
| Food bands not specified per dish | Meal seeds use existing economy.living.meal 15000–45000; breadsticks5000–10000; tea/coffee reuse their binding economy bands |
| Satiety | Seed meals45 normal/60 high quality; breadsticks20/30; drinks0/0; high-quality meal eligibility references needs.buff |
| Recipe seed quote | Lower end of sale band; ingredient cost derived from shops.ingredientsFraction, never a second fraction constant |
| Bus headway | 30 game minutes per loop; stops/paths still empty |
| Shop quality weight | Sum each eligible visit's quality (.8–1.25) |
| VN week | Monday start, key is that Monday's ISO date |
| Cup reputation reward | 25; decoration/title assets null pending G17; no money field |
| Bus schema | Versioned v2 dotted kinds, exact scalar payload fields, opaque IDs≤160 characters; synchronous subscribers |
| Purchased-home unpaid utilities | Charge available funds, retain ownership, create no debt |

Owner counts, thresholds, fares, caps and migration ownership remain unchanged. S1 service composition and the legacy correspondence limitation above must remain visible in downstream planning.


## Hooks (G0b)

G0bFFU wires the supplied G0c contracts into the existing runtime. This section describes the opt-in hooks; it does not activate a v2 rules package. The supplied snapshot already reserves the non-enumerable EVENT 64–80 and CAPS.V2=32. G0b preserves these values, the legacy enumerables, PROTO_VERSION=1 and the existing codecs. STATS 0x85 is reused for Bụng no / Sức through STAT.HUNGER / STAT.STAMINA; no new opcode.

| Hook | Runtime location | Disabled / enabled behavior |
|---|---|---|
| Last feature | server/src/main.js:71, :122 | Import/register the existing registry last; its disabled register makes zero app calls. |
| Gateway | server/src/game/gateway.js:59, :819, :1304 | Resolve the documented config/env decision once. Only enabled registration subscribes to V2_PUSH_EVENT and accepts CAPS.V2. Validate the exact target, CAPS.V2, EVENT 64–80 and up to eight signed int32 arguments; malformed messages are inert. Existing attach/RESUME clears caps. |
| Ledger | server/src/game/quest3_store.js:39 | Preserve the legacy CTE, aggregate, deferEconomy, nonnegative balance and 2-billion cap. Load economy.json lazily only for an enabled v2 kind. The singleton's installed push-listener lifetime exposes the registry's resolved enable decision, including config overrides and stop; no second app-less env parser is added. |
| Legacy facts | life.js:168; life2.js:85; quan.js:119; interiors.js:124; jobs3.js:161; economy.js:111, all under server/src/game/ | One emit after the awaited successful transaction per catalog action; none after failed commit or replay. Factory signatures and returned values remain compatible. |
| Client boot | js/main.js:903 | The documented params.get('v2') === '1' guard dynamically imports registry.js, calls init(gameCtx), exposes its resolved accessor as gameCtx.v2 and installs declarations. Only after enabled init does the existing social ACTION.CAPS advertise CAPS.V2, including on reconnect. Exactly three added lines in one block. |
| Phone | js/phone/apps.js:124 | Default install follows the existing registrations. An explicit installPhoneApps(registryModule) checks getV2Enabled before fetching v2_apps.js and registering its nine rows. Feature modules import only on mount. A named mount or default function receives (host,ctx,params) and may return a disposer. Missing modules retain {vi:'Sắp mở',en:'Coming soon'}. Stale mounts and unmounts invalidate pending imports. Existing routes, groups, icons and solo policy are preserved. |
| Capture | js/ui/photo4.js:107, :109 | Snapshot the exact G0c photo schema before toBlob and dispatch hp-photo-shot once after rememberPhoto accepts the Blob, using its photoId. Both snapshot and dispatch use the resolved accessor. Null/hidden/stale captures and group-upload retries emit nothing. |

The six catalog facts are v2.legacy.life.drink (drink), v2.legacy.life2.checkin (stamp), v2.legacy.quan.sale (player purchase, seller account), v2.legacy.interiors.enter (new join), v2.legacy.jobs3.shift_paid (finish with wage/xp/jobId) and v2.legacy.economy.purchase (buy). They have no wire push code. No fishing, kite, meal, arcade or spin event name is invented. Facts contain only the catalog IDs and integer amounts/counters; no names, chat or coordinates. Five factories retain a local fact until db.tx resolves; jobs3 already has a post-transaction point. v2bus.emit remains nonthrowing and inert outside registry binding.

The reserved wire mapping remains: V2_SHIFT_DONE=64, V2_SHOP_SALE=65, V2_TILL_FILLED=66, V2_LOT_CHANGED=67, V2_QUEUE_OFFER=68, V2_SO_SEEN=69, V2_SO_CONFIRMED=70, V2_RELATIONSHIP_GAIN=71, V2_STREET_START=72, V2_STREET_END=73, V2_REP_UPDATED=74, V2_CUP_UPDATED=75, V2_NEEDS_BUFF=76, V2_SERVICE_DONE=77, V2_FLEET_CHANGED=78, V2_HOME_CHANGED=79, V2_STORY_PROGRESS=80. They are unique and disjoint from all legacy own values 1–20, including hidden 17–19. Payload formatting stays in shared/v2/push_wire.js.

With v2 disabled, every source keeps the nonzero integer ±1,500,000 rule. Enabled house_buy/front_buy/shop_upgrade/fleet_buy allow debits down to -50,000,000, while their credits and other sources keep the legacy credit cap. Enabled furniture_buy allows debits down to -2,000,000 and keeps the legacy credit cap. Enabled front_refund requires positive amount ≤50,000,000, flow refund, exact reference {lotId,purchaseKey}, canonical purchase:<lotId>:<positive-safe-serial> and refund:<purchaseKey>. Under the caller's existing account lock, verify the durable same-account front_buy debit equals -amount. Wrong/missing account, lot, source, amount or key fails before insertion. An alternate refund key is rejected; the canonical same body replays already:true. A full wallet leaves the original debit and absent refund available for pending retry; G8 retains its ownership entitlement transactionally. No caller or migration is changed.

Area delivery compares an authority-assigned live session.area to the exact K1–K8 target. This snapshot has no service assigning that membership, and places.json has no coordinates. Unassigned sessions fail closed; the gateway does not infer v2 areas from legacy SPAWNS indexes. G15/R1 must supply authoritative membership before area pushes can reach live players. Account routing is functional independently.

Proof: server/test/v2_g0b_hooks.test.js checks full-FEATURES route/subscriber/timer equality with env unset and 0, zero disabled wire output, exact targeted bytes, capability/reset validation, durable ledger boundaries/refunds and six committed facts with rollback/replay/return equality. tests/v2/g0b_client_hooks.test.mjs checks base enum/routes snapshots, unchanged static imports, guarded bootstrap/CAPS, lazy phone mounts and frozen photo metadata. Both files fail on the supplied base. Evidence also compares 80 legacy wire fixtures byte-for-byte and hashes the unchanged ledger CTE/aggregate/defer body. Existing Activities labels, Board host API v1 and fishing/kite hold files are byte-identical to base. Full-suite and browser limitations are recorded honestly in docs/G0b_REPORT.md; real-GPU review remains a host handoff.

### G0d furniture debit kind (2026-11-06)

`economy.ledger.kinds.furniture_buy` is `{ "direction": "debit", "limit": 2000000, "recordedPurchaseOnly": false, "once": false }`.
Enabled server debits may reach -2,000,000; disabled or stopped registration restores ±1,500,000, even with a cached policy. Server credits retain the 1,500,000 bound.
For G7, the limit is per debit: a quantity purchase is one debit of qty × price and must fit.
Solo follows through `ledgerLimit` with the existing wallet direction check, so furniture credits return `wrong_direction`.
Rent/utilities stay on G10's `v2_daily_cost` source.

### G0bFFUFU follow-up (2026-11-05)

**Area authority dependency — G15/R1:** no current service assigns `session.area`. G15/R1 must supply authoritative live K1–K8 membership before area pushes, including `v2.lot.changed`, can reach players. The gateway compares the exact current `session.area` and requires negotiated CAPS.V2; absent membership fails closed. Client claims, coordinates in an unfilled table and legacy SPAWNS indices are not membership authority. This follow-up assigns no areas. The dedicated `server/test/v2_g0b_hooks.test.js` fixture injects membership only in tests: all K1–K8, exact wire bytes, another area, an unassigned session, a legacy client without CAPS.V2, and changing/clearing membership. It locks delivery behavior, not a live area provider.

**Current ledger lifecycle dependency:** enabled registry registration installs push subscriptions, so `enabled ⇒ v2bus.size()>0 ⇒ v2 ledger limits`; stop removes that gate and restores legacy limits. The dedicated regression pins config overrides of env, the 50M debit boundary while enabled, and rejection above 1.5M when disabled or stopped, even after the policy was cached. `size()` counts subscribers, not an explicit enable flag. For the next G0 contract revision, propose a lifecycle-owned `isEnabled()` accessor independent of subscription count. That is a proposal only: this follow-up adds no accessor and changes neither the ledger nor the bus contract.

**Photo contract precedence:** `hp-photo-shot.detail` includes the nonempty local PNG `blob` and the accepted `photoId`, plus the exact G0c metadata above. G0c takes precedence over the older “no image data” spec wording. One accepted capture produces one event; this local notification grants no authority and performs no automatic upload.

**Catalog boundary:** fishing, kite, meal, arcade and spin actions emit no v2 facts because `js/shared/v2/bus_events.js` defines no event names/payload schemas for them. The project owner must add catalog names and schemas first if those facts are needed; no names are invented here. The six merged legacy facts remain unchanged.

## G0c feature registration (2026-11-06)

The discovery test compares discovery with the explicit list of shipped feature files (G0cT); feature packages never edit it.

`server/src/game/v2/registry.js` exports `V2_FEATURE_FILE`,
`v2FeatureDir(app)`, `loadV2Features(app, {features, dir} = {})`, and the
unchanged `register(app, opts = {})` entry point. `v2FeatureDir` joins a string
`app.paths.serverRoot` with `src/game/v2/features`; without that string it
returns null. `V2_FEATURE_FILE` is `/^[a-z][a-z0-9_]{0,40}\.js$/`.

The enabled registry binds the singleton, creates push subscriptions, provides
`v2bus`, installs its stop hook, then awaits feature loading. A failure releases
the bus and propagates the error, permitting a later fresh registration.
`register` still resolves to undefined. The enable decision remains
`opts.enabled ?? app.config?.v2?.enabled ?? parseBool(process.env.V2_ENABLED)`
and requires boolean true. When disabled it returns before reading paths,
accessing the filesystem or importing feature files, with zero app calls;
legacy routes, timers and registration behavior are preserved.

Feature file contract:

1. One file per owning package, named after the feature (`jobs4.js`, `shop4.js`),
   with the owner tag in its header comment. Only regular files matching
   `V2_FEATURE_FILE` load, ordered by plain string comparison, never locale order.
2. Export an optionally async `register(app, ctx)`. Imports must be inert;
   routes, subscriptions and timers are created only during registration.
3. The frozen context is `{name, enabled: true, bus: v2bus}`. Reuse the resolved
   decision and this singleton instead of parsing a new flag or binding a bus.
4. Use the existing host APIs, lazy service lookup and the owning gameplay
   package. Never import another feature file or edit the fixed FEATURES list.
5. Give every timer cancellation and subscription disposer to `app.onStop`.
   Reverse shutdown order runs feature cleanup before registry bus release;
   unmanaged timers are forbidden.
6. Registrations are awaited in order. Missing `register` rejects with
   `v2_feature_invalid:<name>`; a registration error is wrapped as
   `v2_feature_failed:<name>` with its original `cause`; startup aborts.

The default discovery directory comes from `v2FeatureDir(app)`. Tests can pass
`opts.featuresDir` as a path, a file URL object or a file URL string. The loader
uses `readdirSync` with Dirents, ignores non-files and invalid filenames,
converts file URLs before reading, and imports each absolute file URL. A null,
undefined or missing directory loads nothing; other filesystem errors propagate.
The shipped directory contains README.md only and activates no gameplay adapter.

For isolated tests pass `opts.features: [[name, module], ...]`; the loader's
`features` option takes precedence over `dir`, including an empty list.
Names must match `/^[a-z][a-z0-9_]{0,40}$/`, be unique, and each pair must hold a
module with a `register` function; invalid lists reject with
`v2_feature_invalid:<name>`. `loadV2Features` returns a frozen array of loaded
names in registration order. See `server/src/game/v2/features/README.md` for
the four-line adapter example. I1 owns wiring the existing fleet, needs,
services and origin adapters; later packages own their own feature files.

`tests/v2/fixtures/shop_lots_check.mjs` exports `assertShopLots(tables)`.
It validates the exact shops schema without pinning lots to an empty array:
unique valid lot IDs, no HQ IDs, kinds front/stall/cart, stalls in the configured
stall queue zone, front/cart zones k1–k8 matching their ID prefix, per-zone front
counts and total stalls within table limits, and a valid ownership state.
The `{id, kind, zone}` lot schema and G8/R1 row ownership remain unchanged.

JOB_DAILY_CAP_SOURCES: job_wage, job4_wage, shop4_counter, svc_wage, talent_role_wage
JOB_DAILY_CAP_QUEST_KEY: quest:<accountId>:v2vp.%
earnedToday for shiftPay/counterShiftPay/taskPay = sum of today's (VN day, G0 vnDay, [00:00 +07:00, +24 h)) wallet_ledger rows of the account with amount > 0 and (source in JOB_DAILY_CAP_SOURCES, or source = 'quest' and idempotency_key LIKE JOB_DAILY_CAP_QUEST_KEY with the account id substituted). job_wage = jobs3, job4_wage = G2, shop4_counter = G8 counter shifts, v2vp quest receipts = G18a street tasks. Each package keeps a frozen copy and a test comparing it with these lines.

## KF1a collectible evidence (2026-11-06)

This contract formats evidence already verified by the owning producer. It adds
no acquisition rule. Generated membership comes only from `content/v2/so/dieu.json`,
`content/v2/so/do_hiem.json` and `content/v2/so16/kites_extra.json`, in authored
order. There are 10 feats, 14 models (8 original followed by 6 supplemental) and
30 rare items; catalog total 362, kite quota 18 and overall quota 281 stay intact.
`RARE_ITEM_SOURCES` copies each authored unlock exactly: 24 side stories, 4 jobs,
1 `cho_phien` event and 1 Sổ source. `r18_khung_dieu_tre` belongs to `s_n63_ha`.

`collectibleProof(entryId, {lane, atMs} = {})` returns a deeply frozen DTO:

| ID membership | lane server | lane solo |
|---|---|---|
| `KITE_FEAT_IDS` | `{kind:'flight_feat'}` | `{kind:'flight_feat',serverConfirmed:true,atMs}` |
| `RARE_ITEM_IDS` | `{kind:'find'}` | `{kind:'find',serverConfirmed:true,atMs}` |

Solo requires a safe integer `atMs >= 0`; server forbids `atMs`. Invalid options,
lane, time or membership return `ruleError('invalid_collectible_proof')` without
throwing. Aliases, models, legacy flowers and photo missions are outside this
helper. The server DTO deliberately differs from the G0 solo confirmation DTO.

| Kind | Exact G0 scalar fields | push | source | sample entryId |
|---|---|---|---|---|
| `v2.kite.feat` | `accountId:account, entryId:so, flightId:id` | `null` | KF1b: server/src/game/kite_feats.js after commit | `so.dieu.dt01` |
| `v2.rare.found` | `accountId:account, entryId:so, sourceId:id, receiptId:id` | `null` | KF1c: server/src/game/rare_items.js after commit | `so.rare.r01_thu_cu_that_lac` |

Each new fact requires membership in its corresponding generated array and an
exact plain payload with own scalar fields. No names, chat, client content or
extra fields are accepted. `sourceId` is the authored story/job key, the event
occurrence key, or `so`. `receiptId` / `flightId` is the producer's durable key.
These facts add no push codes: `PUSH_KINDS`, wire rows, EVENT and CAPS are unchanged;
`toV2Push` returns `null` for both.

Generate and verify the committed plain ESM module (no runtime JSON loading):

```sh
node tools/v2/gen_collectible_ids.mjs
node tools/v2/gen_collectible_ids.mjs --out /tmp/collectible_ids.js
node tools/v2/gen_collectible_ids.mjs --check
```

The generator validates every input before writing its sole requested output;
`--check` compares expected bytes without writing and exits 1 on drift. Duplicate
IDs, wrong counts, unknown kinds/methods and missing/extra unlock keys fail closed.

Producer pattern for KF1b/KF1c:

- Verify durable same-account source truth; neither client booleans nor bus payloads are evidence.
- ONE transaction: lock the accounts row `FOR UPDATE` first (G16 order); insert producer evidence/receipt unique per account+entry; then call `app.get('so').confirm(accountId,entryId,collectibleProof(entryId,{lane:'server'}),q)` for newly earned entries.
- After commit call G16 `afterCommit()` first, then `ctx.bus.emit` of the KF1 fact once per newly stored row. Rollback discards both. Replays/duplicates write and emit nothing new. No separate consumer confirms from these facts.
- If `app.has('so')` is false, store evidence with `so_pending=true`; producer reconciliation later confirms pending rows using the same transaction rules. Do not fake confirmation or call G16 HTTP. Reconciliation does not re-emit an already emitted KF1 fact; G16 still emits its first actual confirmation.
- Facts are informational: subscribers must not confirm/pay/grant from them; consumers needing truth reread producer tables.
- Solo has no server bus. Producer calls the active G16 solo backend with `collectibleProof(id,{lane:'solo',atMs})` inside its synchronous G20 store transaction; no facts. Q7 solo-to-online import stays `seen_unconfirmed`.
- No money, XP or inventory; only G16's existing reward rules. Never create an album image, frame or cabinet entry.

Supersedes the kite clause of 'Catalog boundary' for these two kinds; fishing, meal, arcade and spin still emit no facts.
