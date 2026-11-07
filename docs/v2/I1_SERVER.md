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

`createI1JobComposition(app)` memoizes one asynchronous composition per app.
The existing jobs4 adapter invokes the G2 registrar once with all 20 eligible
ordinary plugins: four port, six food, four transport and six service plugins.
`ca_tau`, `tour_photo` and the closed sea jobs remain outside that catalog.
The G3g and G6g adapters keep their original mixed controllers, task reservations
and exclusion checks. No G5 `register` or duplicate legacy registrar is invoked.

The coordinator now waits for jobs4, port, service_jobs, service_tour, cups and
rep as well as the I1a linking rows. Sổ and world registration also participate
before the last awaited `ready()`. It installs the counter/learning forwarding
ports before discovery, then links the shared economy, authority weather, real
G17 sources and G11 eat/ride providers before listen. `start` only checks the
complete inventory. Origin and other pre-wired services keep their original
registrars. Future feature names are allowed.

Every ordinary policy calls the actual G19
`talentV2.params(q, accountId, {jobId})`; api/talents.js forwards that target
object to `talentParams`, so a bare string would silently drop its effects.
The producer's offer extras win the merge. The accept hook first reads
`game.talent_work_slots` for an unsettled unexpired slot, then calls the
producer policy in the same q, including G5's taxi lease. G2 applies this
policy both to ordinary accept and group start. G19 retains its sole
completion subscriber.

`createI1JobWeather` samples the G1 schedule using
`weatherScheduleOptions(true, 'pho', ..., gameClock)`, matching the online v2
display and the existing Sổ/life2 samplers. It checks clear, rain, game-day and
VN-day boundary samples before binding. Import, null, throw, mismatch or stale
values yield `jobWeather(null)` and a fallback diagnostic. A read-only async
request scope retains one `{kind,rain,key}` W across SQL awaits and concurrent
ordinary/group requests. The authority context and G5 `weatherOf(at,input)`
consume that same source: this is the G5 `WEATHER_SAME_VALUE` handoff. G4 receives
the state's string kind, G6 its documented weather context, and rank/pay retain
W. No client/debug/visual weather or invented wind threshold enters authority.
G5's current pay-rain versus dry-physics split remains the producer contract;
I1 does not infer a friction model from rain. Trusted position flows through
G15 `zoneOf` and `streetEventsAt`; task/offers pass those occurrences to the
existing modifier calculation and unchanged 0.35 cap. The jobs HTTP context
port accepts exactly `{weather,streetEvents}` after identity validation.

Food learning uses real G4 authority/counter and real G16 state. New canonical
`tim/nem/hoc` stamps call `so.confirm(accountId, entryId, {kind,stamp}, q)` in
the owning transaction. G4 provisional emits are discarded, and only the G16
one-shot callback runs after outer commit. G4 lessons and idempotency receipts
use the existing opaque G16 receipt table with a hashed namespace. No second
Sổ store, nutrition formula, ledger, fee or wage calculation is added.
G6 `onCatches` similarly calls real G16 confirm with its q and returns one
combined callback to the producer's outer commit. Service unlocks use confirmed
place/story evidence. Boards/cups read committed G2 task rows; fishing cups
read `jobs4Service.fishCatches(q,{accountIds,fromMs,toMs})`.

The eat provider checks G8 ownership/open/menu, G16 learned food and trusted
positions, verifies a G4 counter log, then delivers through G10 `consumeTx`
in G11's q. `i1Meals` exposes trusted task/submission ports. G11 alone owns
money, safety/pair/age checks and the +20% premium. Ride uses G5's real
provider and `ride.cars` keyed by actual session objects. Its observer wraps
the existing server `RIDE_LEAVE` handler, records actual alights and restores
the handler on disposal. G11 owns the +10% premium. Providers fail closed
after disposal; no integration frame loop is added. G3's finalizer uses one
disposed 1000ms timer.

I1b remains PARTIAL. G5 has no merged production pothole-radius/crane-loading
port, so affected production offers fail closed (the HTTP test injects the
producer's explicit geometry fixture). G5 ride verification returns quality
1.0, preventing an integrated ride-at-1.25 proof. G12 has no published food
find/taste/teacher evidence provider; absent trusted `foodProofs` refuses new
stamps. G6 repair/photo/tour factories are unpublished: this is the required B1
gap. G3 ordinary boc_xep/tho_han persistence still has the producer's documented
JSONB canonical-order gap. The unallowlisted G4f incoming assertion and stale
landmark hashes in canonical offGraph prevent isolation certification. See
`docs/I1b_REPORT.md` for evidence and complete acceptance status. R1/R2/R3 and
internal-only activation remain binding; V2GATE is still required for public
activation.

The measured I1b query budget is still open: the fresh real HTTP catalog path
uses297 statements versus137 for the same direct producer flow (+160), while
taxi accept is12 versus11 (+1). G19's public per-job params API reads eight
snapshot fields for each of20 eligible offers; no batch/snapshot seam is
published. I1 does not replace G19 or intercept q to bypass those reads.
The unchanged G6 HTTP fixture also appends its raw registrar after discovery,
causing a new duplicate jobs4Service failure; its owning test/registrar are
outside the I1b allowlist. These remain required follow-up gates.
