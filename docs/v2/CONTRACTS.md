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
| `groupMoneyBonus(economy,members,accountId)` | Verified non-NPC self required; deduplicate accounts then devices. Distinct nonempty device IDs: 1→0, 2→.10, 3→.15, 4+→.20. Members have accountId/deviceId/verified/npc. Host derives the corresponding groupRealPlayers for shiftPay. |
| `talentXpMul(economy,{groupBonusPct=0,u18Active=false})` | `1+min(100,groupBonusPct+50*u18Active)/100`. Takes the existing talent rule's numeric result; does not copy that rule. |
| `u18Boost(economy,{playedMinutesToday})` | `{active,jobXpMul,talentXpMul}`. First 30 minutes only. No money field. Host still enforces 60 min/day. |
| `dailyCap(economy,accountAgeMs)` | 1.5M if strictly younger than 72h; 3.5M thereafter. |
| `livingCostPerHour(economy,rank)` | 35k / 45k / 55k / 65k per real played hour. |
| `ledgerLimit(economy,kind)` | 50M for house_buy/front_buy/shop_upgrade/fleet_buy debits and front_refund credit; other well-formed kinds 1.5M. Direction and refund-only restrictions are in economy.ledger.kinds. |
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

`registry.js`: `async register(app,opts={})`; enable decision is `opts.enabled ?? app.config?.v2?.enabled ?? parseBool(process.env.V2_ENABLED)`. Only boolean true enables; env parser accepts trimmed 1/true/yes/on case-insensitively, default false. Disabled registration makes zero app calls and no database access, routes, timers or bus subscriptions. Enabled registration creates the isolated bus/push, calls only `app.provide('v2bus',bus)` and `app.onStop(stop)`. `opts.send` defaults to a no-op; G0b injects the actual gateway sender. `opts.log` is optional.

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

`js/v2/registry.js` exports `isV2Enabled({search='',buildFlag=false}={})`: true for boolean buildFlag or query v2=1; default false. It never reads ambient location. `createV2Registry() → {registerSolo,solo,features}` owns a private adapter map. `registerSolo(feature,adapter)` takes an object and checks a supplied `.store` with existing `assertSoloStore`; duplicate/invalid registrations return typed errors. `solo(feature)` returns the registered shallow-frozen adapter or null; `features()` returns a frozen sorted list. Nothing registers itself on import.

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

## G0c binding contracts (2026-11-05, G0bF)

This section supersedes the isolated-registry composition notes above. No feature
routes, tables or timers are introduced by these bindings.

### Server singleton and transport

`bus.js` exports a stable frozen `v2bus` with `{emit,on,size,enabled}`. Before an
enabled registration and after stop, `enabled` is false, `emit` returns false
without validation/cloning/logging, `on` returns a no-op unsubscribe, and `size`
is zero. `createV2Bus` still creates an independent, active bus for isolated
consumers/tests. `bindV2Bus({log})` is the registry lifecycle primitive: it binds a
fresh factory bus and returns its idempotent unbind function. A second concurrent
binding throws `v2 bus already registered`; one live app is supported per process.
An old stop/unbind cannot disable a later registration.

`register(app,opts)` keeps the existing flag precedence and disabled zero-call
contract. When enabled it provides **the same `v2bus` object** to
`app.provide('v2bus',v2bus)`. Stop unsubscribes push and releases the binding.
Registration failure also cleans it up. Explicit `opts.send(target,kind,payload)`
remains compatible. The default sender now emits **`app.bus.emit('v2push',
{target,type,args})`**. `target` is exactly `{accountId}` or `{area:'K1'…'K8'}`;
`type` and `args` come from `encodeV2Push`. No raw payload or kind string crosses
this app-bus transport boundary. `V2_PUSH_EVENT` exports the name.

`CAPS.V2 = 32`. Protocol EVENT codes 64–80 are reserved as below; existing codes
and protocol version remain unchanged. Gateway delivery requires both resolved
server enablement and the recipient connection's negotiated V2 bit, reset on
attach/resume like other CAPS. Account pushes go only to that account; area
pushes go only to sessions in that area. No broadcast fallback is permitted.

These are **refresh hints**, not authoritative feature snapshots. A consumer
refreshes its feature state on receipt; string IDs stay in the server bus and
feature snapshots, never hashed/coerced into int32. Duplicate/coalesced hints
must be harmless. There is no new snapshot endpoint in G0c.

`W(n)` below is two signed int32 words `[n|0, floor(n/4294967296)]`, decoded by
`(lo >>> 0) + hi * 4294967296`. It preserves every safe integer, including signed
game days and millisecond timestamps beyond 2038. `Q` is rounded quality×1000
for display only. Boolean arguments are 0/1. Enum indices are zero-based in the
listed order. Every packet has at most eight int32 arguments.

| Kind / EVENT suffix | Code | args |
|---|---:|---|
| v2.shift.done / V2_SHIFT_DONE | 64 | valid, Q, W(amount) |
| v2.shop.sale / V2_SHOP_SALE | 65 | Q, W(amount) |
| v2.till.filled / V2_TILL_FILLED | 66 | W(amount) |
| v2.lot.changed / V2_LOT_CHANGED | 67 | area number 1–8, occupied |
| v2.queue.offer / V2_QUEUE_OFFER | 68 | W(expiresAt) |
| v2.so.seen / V2_SO_SEEN | 69 | empty |
| v2.so.confirmed / V2_SO_CONFIRMED | 70 | empty |
| v2.relationship.gain / V2_RELATIONSHIP_GAIN | 71 | W(gained), W(points), level index |
| v2.street.start / V2_STREET_START | 72 | area number, W(gameDay), startHour, endHour |
| v2.street.end / V2_STREET_END | 73 | area number |
| v2.rep.updated / V2_REP_UPDATED | 74 | board index, W(revision) |
| v2.cup.updated / V2_CUP_UPDATED | 75 | kind index, weekKey as YYYYMMDD, W(revision) |
| v2.needs.buff / V2_NEEDS_BUFF | 76 | buff index 0 (sang_khoai), W(expiresAt) |
| v2.service.done / V2_SERVICE_DONE | 77 | counted |
| v2.fleet.changed / V2_FLEET_CHANGED | 78 | W(revision) |
| v2.home.changed / V2_HOME_CHANGED | 79 | W(revision) |
| v2.story.progress / V2_STORY_PROGRESS | 80 | empty |

Level indices: la/biet_mat/quen/than/tri_ky. Board indices:
job_skill/busy_shop/nice_home/collector/strongest_club. Cup indices:
job/fishing/chess/delivery_relay. `js/shared/v2/push_events.js` exports frozen
`V2_PUSH_CODES` and `encodeV2Push(kind,payload) → {type,args}|null`; invalid or
non-push kinds return null. It samples no clock and performs no I/O.

### Client initialization

`init(gameCtx={})` in `js/v2/registry.js` resolves opt-in from the explicit
`gameCtx.search` and `gameCtx.buildFlag` with the unchanged `isV2Enabled` rule,
and returns the module's registry. `getV2Enabled()` returns the resolved boolean,
initially false. The host supplies `location.search`; neither import nor init
reads ambient browser globals. Reinitializing resolves the supplied flags again.
Factory registries also expose `init`/`getEnabled`, with independent state and
unchanged solo-adapter APIs. Initialization creates no feature side effects.

### Photo notification

The photo host may dispatch `window`'s **`hp-photo-shot` CustomEvent** once after a
successful PNG `toBlob` and local save, only while client v2 is resolved enabled.
A failed/null blob, cancelled generation or duplicate callback emits nothing.
`detail` is `{version:1,shotId,atMs,x,z,landmarkId,tags,blob}`:

- `shotId`: fresh UUID for this capture, not an account ID or filename.
- `atMs`: nonnegative safe integer UTC milliseconds captured at shutter render.
- `x,z`: finite player world coordinates in metres at that same render.
- `landmarkId`: selected legacy landmark ID string, or null when absent. This is
  a claim for later proximity validation, not a server confirmation.
- `tags`: a copied array containing only `tour` when the existing tour tag applies,
  otherwise empty. Future tags require an additive contract revision.
- `blob`: the successful local `Blob` with MIME `image/png`, identical to the saved
  capture. It is not an object URL, base64 payload or uploaded account photograph.

The detail object/tags are frozen. Consumers must manage their own storage and
object URLs; this notification grants no rewards, confirms no Sổ entry and sends
nothing to the server. Existing tour storage and group upload stay independent.

### Durable lot refund reference

The planned eighth optional parameter to `quest3_store.ledger(q,accountId,key,
source,amount,jobId='none',flow='grant',reference=null)` for `front_refund` is
**`{purchaseKey}`**, with no in-memory receipt objects. The durable key grammar is:

- Original purchase source `front_buy`, negative amount, key
  `v2:front_buy:<lotId>:<purchaseUUID>`.
- Refund source `front_refund`, positive amount, key
  `v2:front_refund:<lotId>:<purchaseUUID>`; `reference.purchaseKey` must be the
  exact corresponding purchase key.
- `lotId` satisfies the existing lot grammar and is not `lot.hq.*`; UUID is a
  lowercase canonical UUID. The entire key must satisfy the existing 160-character
  limit. A purchase must also leave room for its derived refund key (purchase key
  ≤157 characters, refund key ≤160), checked before debit. Account identity comes
  from the durable ledger row, not the key string.

With v2 enabled, the adapter must read the original committed `wallet_ledger` row
in the account transaction and require the same account, source `front_buy`,
negative original debit, and refund amount **exactly** its negation, ≤50M. The
refund key is derived from the original key; callers cannot choose another key
to claim a second refund. The unique idempotency key survives restart, and a retry
must return the recorded receipt without adding money or aggregates. Missing,
cross-account, mismatched-amount, wrong-source and invented references fail closed.
The caller holds the account lock, as for every ledger mutation. Purchase, wallet,
lot ownership and refund transitions remain the feature adapter's transaction.
No migration or alternate receipt table is required. With v2 off the old ledger
bounds/behavior must remain exactly as before; G0c defines this contract, not the
live ledger implementation.

## G0bF live wiring and remaining area dependency

The fix round wires the six legacy producers listed above after `db.tx` resolves;
receipt replays and rollback do not emit. `interiors.enter` only emits for a new
room entry, not a renewed lease in the same room. A notification is best effort;
this bus is not a durable outbox and is not a source of exactly-once rewards.
`quest3_store.ledger` now implements the reference contract above and the 50M
negative-only bounds for house_buy/front_buy/shop_upgrade/fleet_buy when enabled.
All other sources retain 1.5M; wallet remains bounded at 2 billion.

Server config reads `V2_ENABLED`, default false; main dynamically registers v2
before legacy features. The gateway negotiates CAPS.V2 only when that registry
is active, and unsubscribes its app-bus handler on stop. Area pushes additionally
require a server service `app.provide('v2areas',{areaOf(x,z)})`; this synchronous
trusted provider must return the canonical K1–K8 ID or null from accepted world
coordinates. It must not use client claims or the unrelated nearestSpawn index.
**No such provider is shipped here:** `content/v2/places.json` has null positions
for every zone, and the original G0b specification is absent from this box.
Without a provider, area pushes are dropped, never broadcast. Account pushes
work without it. This is an explicit remaining integration dependency for G15/D7.

Client main dynamically imports the registry only for `?v2=1`, calls its init,
and places the resolved registry at `gameCtx.v2`. Net opts into CAPS.V2 only for
that resolved flag and emits `net.social.on('v2push', handler)` with `{type,args}`
for the refresh hints. Pending phone apps register locally from `V2_APPS`, keep
the solo policy, and issue no fetch for absent feature modules. Owners replace
those IDs with their real controllers when ready. Photo emits the specified
`hp-photo-shot` after local save; it does not add an upload.
