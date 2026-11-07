# Server integration v2

## I1a

`i1Server(app)` and `createI1EconomyPorts(app)` each memoize one instance per app
in a WeakMap. `ports` is lazy. Adapters call the owning registrar with
`enabled:true` and the registry bus; an explicit disabled context returns before
touching the app. The server's default flag and existing FEATURES order remain
the authority for activation. This is an internal build only.

| Feature | Owner / registration | Provides | Links |
| --- | --- | --- | --- |
| fleet | G9r, I1a adapter | fleet | yes |
| needs | G10, I1a adapter | needs, dailyCosts | yes |
| services | G11, I1a adapter | v2passive, v2services | yes |
| shop4 | G8c, existing adapter composed by I1a | shop4, shop4Queue, shop4Reclaim | yes |
| so | G16c, I1a adapter | so | no |
| world_v2 | G15b, I1a adapter | worldV2 | no |
| abuse | G22, I1a adapter | conditional v2abuse at G22 start | no |
| jobs4 | G2d, existing adapter | jobs4 | no |
| npc80 | G12c, existing adapter | npcRel | no |
| rep | G17a, existing adapter | rep | no |
| origin | G18 via game/quest3_world, pre-wired | v2origin | no |
| homes | G7F via api/homes, pre-wired | homes | no |
| life | G10 via api/life, pre-wired | life | no |
| talents | G19 via api/talents, pre-wired | talents, talentV2 | no |
| quest3 | G18 via api/quest3, pre-wired | quest3 | no |

`I1_FEATURES` and its rows/provides arrays are frozen. `inventory` also lists
future feature files and future names passed to `ready`; they do not become
required participants. Abuse has no unconditional provides because its producer
creates `v2abuse` only after start, with the anticheat collector enabled.

The final awaited `ready(name)` among the links rows installs the fleet passive
cap source, the real G11 `fleet_rental` provider, and G7F's home cost source.
This completes before listen, independently of discovery order. Failed linking
rejects readiness and propagates through G0c as `v2_feature_failed:<name>`.
`whenI1Ready(app)` resolves after linking and all declared provides are present.
One start listener performs only the safety check: it logs the safe code
`i1_incomplete:<names>`, marks the coordinator failed immediately, awaits
`app.stop('i1_incomplete')`, then rejects readiness when registration is
incomplete. Its disposer belongs to app shutdown.

G8, G9 and G11 receive the same G11 passive. Shop4 owns its own capacity source;
I1 adds the fleet source using G9's owned vehicle/slot/driver records. Rates and
the aggregate cap remain in the existing pure rules. G9 with the optional
passive port obtains the delta from unchanged `accrueFleet`, splitting at VN
midnight and driver expiry, then calls `passive.credit` in the same account
transaction. `fleet_accrual` obeys G11's source grammar, and keys include account,
interval and revision. Collection uses `passive.collect` for the fleet bucket;
its internal request ID is SHA-256 of the original G9 ID, accommodating G9's
mixed-case 80-byte IDs within G11's lowercase 64-byte grammar. The G9 public
request ID and durable receipt remain unchanged.
The view reads that shared bucket. Cursor/remainder/day are stored in the
existing `v2_fleet_receipts` record `i1_accrual_cursor`; clients cannot use that
reserved request ID. No integrated path writes `v2_fleet_till` or folds its money.
Without the port the existing G9 till, receipts and behavior remain in use.

Integrated startup executes `SELECT count(*) FROM v2_fleet_till WHERE balance>0`.
Any nonzero result fails `i1_fleet_till_legacy`. For a disposable internal DB,
stop the server, confirm it contains no player data that must be kept, then
manually recreate that ephemeral DB and migrate it before restarting. There is
no automatic deletion, migration, legacy balance transfer or reset endpoint.

The rental target over HTTP is `{vehicle_id:'vehicle.1'}` (G11's lowercase-key
contract). The provider also reads the old direct-call `vehicleId` shape. It
accepts a G9 owned, idle, unassigned vehicle without an active lease. It reads
the authored G11 price/duration, verifies and delivers using G11's supplied q;
G11 alone writes buyer debit, shared passive credit, lease and replay receipt.

`createI1WorldFuel` implements G15's injected fuel port. G15 owns forecourt and
accepted-session checks. The bridge resolves exactly one owned vehicle matching
the accepted class, refusing ambiguous, foreign, shared-reference, passenger,
rental, NPC-driver and container cases. It forwards the original request ID and
km to G9 `transact` once. G9 owns pricing, tank fill, wallet rollback and receipt;
there is no G15 fuel debit or optimistic fill. The ba gac rate is the existing
motorbike rate, 1,000 dong/km; a container tractor is not a player refill.
Extended classes such as ba_gac currently have no canonical accepted movement
mode in G15's VMODE_KIND, so that live authority remains unavailable.

The single wage-source contract is `job_wage, job4_wage, shop4_counter, svc_wage,
talent_role_wage`, plus the unchanged `quest:<accountId>:v2vp.%` exception. All
readers use positive amounts in the same half-open VN day. Talent uses the
shared history once; collected passive money is outside the wage cap.

`jobWeather` converts a schedule state to frozen `{kind,rain,key}`; invalid or
unbound input yields `{kind:null,rain:false,key:null}`. Rain is only
drizzle/showers/thunderstorm; wind is never synthesized. Rank accepts the old
string or object.key and optionally appends G0 event modifiers. `shiftPay` still
owns the only additive modifier cap. I1a does not bind server weather.

B1 and downstream gaps: I1b owns eat/ride providers, observers, job families and
weather/event binding. Only the G7F home daily-cost source exists; no supported
place/helper/driver sources are invented. R2 belongs to
the client integration. R3 preserves pre-I1 producer effects; V2GATE remains a
separate prerequisite before a public build may honor `?v2=1`.

### I1aFU (2026-11-06)

G11's optional `readSnapshot(q,id,day)` seam batches the registered G8/G9 cap
fields, daily earned, both tills and wallet in one SQL statement. G11 still
merges registered sources and runs `passiveCap`; other source names use their
original callbacks. The snapshot is read afresh at mutation boundaries, with
the caller's q. Without injection, all existing G11 reads remain in use.
`withAccount(q,id,work)` takes the real active-account lock and shares it only
while work runs on that q; finally removes the marker even after an exception.
Fleet uses this scope instead of locking the account repeatedly. Receipts,
ledger, earned/till writes, wallet limits and cap rules retain their owners.

The integrated fleet read batches fleet row, cursor and ordered vehicles into
one statement. Save compares the persisted fields loaded in that transaction
and skips unchanged fleet/vehicle/cursor writes. The path without a passive
port keeps its existing reads/writes and results. No schema or pure-rule edit.

Same query fixture as I1a: one owned car, assigned slot, active driver, real G8
capacity source with no shops, fixed time, then one hour accrual and collection.
Counts include every q.one/query/exec and deferred economy write, excluding
setup and BEGIN/COMMIT:

| Request | Direct G9 | I1a before | I1aFU | Added vs direct |
| --- | ---: | ---: | ---: | ---: |
| idle state | 9 | 15 | 5 | -4 |
| accrue state | 9 | 25 | 11 | +2 |
| collect | 13 | 26 | 15 | +2 |

Evidence: `/work/evidence/i1afu/{measure_queries.mjs,query_before.json,query_after.json}`.
The budget regression also checks zero writes on idle polling, rollback-scope
cleanup and an additional future cap source. G11 tests and pure fleet/services/
ownership rules remain byte-identical. These are query counts for this fixture;
they do not certify host throughput or arbitrary multi-day catch-up costs.

R1 pins only non-cap exported definitions in the owned `shop_sim.js`, normalized
to LF: SHA256 `784e766f543c04b1f58b9f8f16463de0878ef0c090d6edf98cb32dc9bce8679c`.
`JOB_DAILY_CAP_SOURCES` and `JOB_DAILY_CAP_QUEST_KEY` are excluded. The actual
SHOP_TYPE_META consumer checks template coverage, counts/budgets, update,
render-once and disposal across all types/fallbacks, tiers and day/night hours.
SHOP4_TEMPLATES and scene geometry are not pinned: their owner may change them
independently. The obsolete whole-scene hash is retired.

Inventory fixtures assert every I1_FEATURES row and discover future rows without
a file count. G12 uses the real app bus including on/disposal; coordinator safety
is unchanged. G16's enabled full-FEATURES fixture uses only discovery to register
Sổ, preserving the 107052B/107053B/JPEG/delete HTTP assertions. V2 unset/0 off
comparison retains identical route/timer/subscription inventories and HTTP/WS
bytes; only PONG serverTime bytes [5,13) vary between two BASE controls.

Follow-up acceptance: client 8/8; server 91/93, with only the pre-existing G11FUFU
ride amount=0 case and its parent failing, reproduced on BASE. No skips or
cancellations; all 13 I1a server tests pass. The report retains the raw commands,
query counts, off comparisons and separately classified historical failures.

## I1b

Attempt B, 07/11/2026. Internal-only; this integration is **PARTIAL**, with the
upstream and validation gaps below. The I1a section remains historical; the
following rows extend its coordinator inventory.

| Feature | Producer | Provides | Links |
| --- | --- | --- | --- |
| jobs4 | G2d + G3h/G4f/G5gc/G6f | jobs4, shop4CounterAdapter, shop4Learning | yes |
| port | G3g | portShips | yes |
| service_jobs | G6f | jobs4Service | yes |
| service_tour | G6g | tourPhoto | yes |
| cups | G17b | clubCups | yes |
| rep | G17a | rep | yes |
| so | G16c | so | yes |
| kite_feats | KF1b | kiteFeats | no |
| rare_items | KF1c | rareItems | no |

The coordinator memoizes its food catalog/counter, job composition and collection
bridge. The existing jobs4 adapter calls `registerJobs4` exactly once with twenty
ordinary plugins: four port, six food, four transport and six service. Its ID
check excludes closed sea jobs and the separate `ca_tau`/`tour_photo` controllers.
Their producer adapters register the mixed routes and cancellable 1 Hz deadline
maintenance. Mixed authority/playtime reads warm before the producer transaction;
the in-transaction port rechecks the same live session and position. No global DB
call is made from that port. Account locks and durable playtime checks remain
with the producers.

`ready()` installs the existing economy links plus G11 eat/ride once, then runs
the initial rep refresh. Cups and collection sources are lazy closures. The last
awaited registering adapter completes links before listen; start only checks
completeness. Forward/reverse/seeded discovery, unknown extra adapters, missing
cups and disposal are covered by real server boots. The origin registrar is
still pre-wired and is never called a second time.

Each ordinary policy calls the actual `talentV2.params(q,account,{jobId})`, then
merges producer fields with producer precedence. Both ordinary accept and group
start first query G19's documented `game.talent_work_slots` in the caller's q,
then invoke G5's lease policy. There is no published read-only G19 guard. No new
talent subscriber, wage engine, cap, price or ledger implementation is added.

I1bBFU scopes talent inputs to `context.run`: a request-local WeakMap keyed by
the transaction q, then account, holds one read view and per-job params promises.
G19 has no batch API. The view batches its eight known read inputs into one SQL
statement through that same q, preserving SQL ordering and each G19 call's
day/season/time filters. G19 still builds the snapshot and computes every job's
params. Unrecognized SQL and other accounts delegate to q. Outside a request
scope, params uses q directly. Nothing survives into another request or q;
rollback, account isolation and complete populated G19 snapshots are tested.

The API's injected context returns only `{weather,streetEvents}` after auth,
account age and authority eligibility pass. `soUnlocked` uses the per-ID policy.
`context.run` scopes one lazily sampled weather snapshot to an HTTP operation,
including its group members; parallel requests cannot overwrite it. The mode is
the actual online v2 `pho` display mode. Before binding, full sampled states from
`createWeatherSchedule(weatherScheduleOptions(true,'pho',...,gameClock))` are
compared with the client and the unchanged expressions in api/so and api/life2
at clear/rain, game-day and VN-day boundaries. Null, throw, stale, import failure
or mismatch records a dry `jobWeather(null)` fallback. No visual/URL weather or
wind threshold is used.

`WEATHER_SAME_VALUE` (G5 integration handoff) is bound through `opts.context` plus
the same source passed to `createTransportServer.weatherOf`. The task explicitly
authorizes this new API port; the older producer snippet recommending an
`app.replace('quest3Authority')` wrapper is not used. G2 rank reads W.key, G5
physics reads W.rain, G3 receives W, G4 receives W.key/kind as its documented
string, and G6 receives state/wind from the same schedule sample. Thus the
pay-rain/dry-physics mismatch is tested with the real G5 task and real G2 offer.
Transport initialObservation uses accepted session position, speed and heading,
never an invented stationary observation. Missing host geometry still refuses
its affected offers. Street events come from trusted position → zoneOf →
streetEventsAt; offers and accept pass them into unchanged shiftModifiers, whose
sum remains capped by shiftPay (peak+night+weather+event fixture included).

G4 `readSo/writeSo` uses canonical G16 entries in q. Only newly added tim/nem/hoc
stamps call `so.confirm(account,entry,{kind,stamp},q)`. G4's provisional emits are
discarded; G16 afterCommit is released after the G4 owning transaction commits.
G4 request/lesson receipts use deterministic UUIDs in existing v2_so_receipt,
with account locking and collision checks. No second Sổ table/store is added.
`shop4Learning.authority` is an internal service, not a new proof-upload route.

G6's new-catch callback calls G16 in the same q and returns a one-shot combined
afterCommit. Rollback, replay and eight concurrent recorders are covered. The
service-card source includes only confirmed canonical story/place entries.
Rep reads real G2 task rows. Cups uses G17's real jobShifts and G6's committed
fishCatches, adapting only `weightG` to G17's `massG`; no synthetic catch ID,
weight, score or duplicated evidence is introduced.

The ride provider is the actual G5 factory, owned by the coordinator; the G5
standalone registrar is never invoked. Its alight observer samples actual
ride.cars session objects at 1 Hz, requires a later accepted passenger state,
rejects reconnects and clears its state/timer exactly once at stop. G11 retains
money, trust/pair/age checks and its premium. G4/G8 eat verification reads actual
ownership/open/claim, learned menu, task and counter evidence inside G11's q;
G10 remains the nutrition owner.

Known gaps / handoff (I1bBFU, 07/11/2026):

- G5's runtime has no published source for rendered potholeRadiusM or crane
  loadingDurationS. The `.6`/`8` values belong only to producer test fixtures.
  Production transport offers also need geometry/access ports and accepted
  observations. The I1b `production_offers.json` spawn probe at (0,0) recorded
  xe_om/taxi `initial_observation_required` and giao_hang
  `initial_context_required`; fixture routes do not certify those live inputs.
- G4 requires trusted find/taste/teacherNear evidence ports. No merged producer
  provides foodProofs; missing proof fails closed. Fixture proof injection proves
  canonical transactions, not a live acquisition flow.
- Update after merge: the inherited G4a/I1c offGraph reds recorded above were true for the box snapshot only; I1fB (9dd00e44) refreshed the pin, so both tests are green on noibo.
- G8 commits counter_submit evidence together with `shop4_counter` wages. Reusing
  it as a second paid G11 meal would double-pay labour. I1 refuses
  `food_shift_already_paid`; an unpaid real-customer order seam is still required.
  Positive eat delivery/+20% at quality1.25 is **not accepted**.
  Named handoff: **G8_UNPAID_CUSTOMER_ORDER**. G8 must publish a function returning
  unpaid server-held task/order/log/elapsed/AFK/learning evidence in the caller's
  q, with durable single-use identity. No such function is published in shop4
  or its docs at this follow-up. I1's exact existing verifier call would remain
  `food.counter.serveCustomer({orderId,foodId,jobId,task,events,elapsedS,afkMs,soState})`;
  G11 would then settle and the existing delivery would call
  `needs.consumeTx(q,order.buyer_id,{kind:'food',id:dish.id,tasty:quality>=food.tables.economy.quality.max,key:'i1:eat:'+order.id})`.
  The real G8/G11 test now checks stable refusal code/status, unchanged ledger,
  open order, needs, service log, passive credit/day/till and repeated refusal.
- G5's published ride verification returns quality1.0. The real G11 +10% path,
  replay, rollback and observer work at that value; quality1.25 cannot be claimed
  without a producer scoring seam.
- G6f/G6g publish no G11 repair/photo/tour provider factories. This is the named
  B1 gap; no providers were invented.
- The only tripped incoming-import assertion is G4a; its replacement allows the
  exact integration roots, retains import purity, and rejects a synthetic eager
  import. Its actual offGraph assertion remains red because the frozen
  js/lm/index.js hash is already stale at BASE. No graph pin was relaxed.

Closed by I1bBFU: the fresh twenty-plugin query regression is covered by a real
HTTP direct/composed budget assertion (at most two added queries), plus byte
comparison of G19 params reaching every real makeTask. The historical I1b
137 → 297 (+160) failure remains in its report. G6's HTTP test retains FEATURES
as its sole registrar and now encloses boot in cleanup; its dedicated gate is
8/8. All three reviewer `Math.ceil(Math.max(...))` duration fixes remain.

See `docs/I1b_REPORT.md` and `/work/evidence/i1b/self_review.md` for commands and
complete results. No public activation, release or push was performed. V2GATE
still blocks public `?v2=1`; I1b does not change the R3 producer hooks.
Follow-up commands, outputs and inherited isolation failures are recorded in
`docs/I1bBFU_REPORT.md` and `/work/evidence/i1bbfu/`.
