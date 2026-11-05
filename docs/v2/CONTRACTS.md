# Gameplay v2 shared contracts — G0a session 1

Version 1. Owner: G0. Binding inputs: owner-approved `GDD.md`, `OWNER_DECISIONS_GAMEPLAY.md` (#1–30, Q1–12, N1–3), BUILD_PLAN §0 and G0, supplied read-only in `/work/attach/gameplay-v2/`. This is an additive contract layer. Nothing in the live game imports it. G0b will wire it; this package writes no player data and performs no migration.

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

The GDD's “30 titles” is an overview count: live data has 31 D4 titles, the demo title and six badges. No legacy progress is dropped. The mappings define permanent keys; Session 2 so_index will supply entries.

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

## Session 2 pending

Exactly these files/work remain; no runtime registry or migration is shipped in S1:

1. `js/shared/v2/npc.js`, `so.js`, `events.js`, `rep.js`, `bus_events.js`, and their `index.js` re-exports.
2. `content/v2/foods.json`, `recipes.json`, `fish.json`, `places.json`, `npc_index.json`, `events.json`, `so_index.json`, `transit.json`, `objects.json` (80 NPC rows, 23 kept NPC mappings).
3. `server/src/game/v2/registry.js`, `bus.js`, `push.js`: V2_ENABLED unset means no routes/timers/subscribers.
4. `server/src/db/migrations/220_v2_core.sql` and its new PGlite test under `tests/v2/`; v2_ prefixes, safe deletion FKs, no ALTER of existing tables.
5. `js/v2/registry.js`, `js/phone/v2_apps.js`; hyphenated phone app IDs, collision tests.
6. `KNOWLEDGE.md` section `## G0a (2026-11-05)` in Session 2 only.

G0b existing-file wiring is a separate later package and is not Session 2 work.
