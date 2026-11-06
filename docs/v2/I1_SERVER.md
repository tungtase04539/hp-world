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
place/helper/driver sources are invented. The required limit of two additional
queries per request is not met by the current G11 passive API (see query_budget
evidence and the I1a report); optimizing that seam needs an owner follow-up.
R1 allows only the shop_sim wage constant edit in its flag-off consumer graph,
with the real interior behavior projection checked against BASE. R2 belongs to
the client integration. R3 preserves pre-I1 producer effects; V2GATE remains a
separate prerequisite before a public build may honor `?v2=1`.
