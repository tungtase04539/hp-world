# G0ds zone registry

`js/shared/v2/zones.js` is the pure gameplay zone vocabulary for M2c and G15R.
It accepts tables and enabled extension lists as arguments; it does not load JSON,
read query parameters, perform I/O, or install runtime consumers. This differs
from R1h's `js/zones.js`, the runtime play-area registry with schema `hp.zone/1`.
The two modules have different contracts and meanings.

## API

All exports are frozen. Arrays, rows, names and subzone arrays returned by
`extZones` are deeply frozen copies; caller-owned tables remain mutable.
Unknown lookups return `null`; validators return booleans. IDs and keys are
case-sensitive. Supply the array returned by `extZones` as `ext`.

| Export | Contract |
| --- | --- |
| `CORE_ZONES` | Ordered `{id:'K1',key:'k1'}` through `{id:'K8',key:'k8'}`; no display names. |
| `RING_KEYS` | `['ring_a','ring_b']`; existing lot/area keys, without display rows. |
| `extZones(table, {doson=false}={})` | Validate the complete G0 extension table, then return rows whose flag is enabled. Only the boolean `doson:true` enables `flag:'doson'`; other flag names stay disabled. Invalid tables return frozen `{ok:false,code:'invalid_zones_ext'}`, even when disabled. |
| `zoneKey(id, ext=[])` | Core ID to key; extension IDs resolve only through the supplied list. |
| `zoneIdForKey(key, ext=[])` | Core or supplied extension key to ID; ring keys have no display ID. |
| `validZoneId(id, {ext=[]}={})` | Accept core IDs and supplied extension IDs. |
| `validZoneKey(key, {ext=[],ring=false}={})` | Accept core keys, supplied extension keys, and ring keys only with `ring:true`. |
| `validStopId(id, {ext=[],ring=false}={})` | `stop.<key>.<slug>` with a recognized key and nonempty `[a-z0-9_]+` slug; at most 80 characters. Ring keys require `ring:true`. |
| `validPlaceZone({zone,sub}, {ext=[]}={})` | Core or supplied extension ID; an optional subzone must belong to that extension row. Core zones have no subzones here. |
| `lotZoneFor(id, {ext=[]}={})` | Core key, supplied extension row's `lotZone`, or `null` for unknown IDs and DS. |

For example, `extZones(table)` is `[]`, so `validStopId('stop.ds.khu1')`
is false. Passing `extZones(table,{doson:true})` explicitly as `ext` permits
`stop.ds.khu1` and `stop.ds.van_huong`. No stop or place placement row is added.

## Data rule

`content/v2/zones_ext.json` uses version 1, owner `G0`, exactly
`schema:{zones:'array'}` and `rowOwners:{zones:'G0'}`, with no extra envelope
keys. Each row has exactly `id,key,name,flag,sub,lotZone,pos`.
IDs match `^[A-Z]{2,4}$`; keys equal the lower-case ID, are unique and cannot
clash with core or ring keys. Names have exactly nonempty `vi` and `en` strings.
Subzone IDs are unique `^[a-z][a-z0-9_]*$` strings beginning with `<key>_`.
Flag names use the same identifier grammar. `lotZone` is null or an identifier;
`pos` remains null. Every row is validated before flag filtering.

The only shipped extension is `DS` / `ds`, named Đồ Sơn in both languages,
with flag `doson` and subzones `ds_corridor`, `ds_town`, `ds_coast`,
`ds_hon_dau`. OQ5, player carts/stalls on the beaches, is OPEN. Consequently
`lotZone:null` is deliberate, `lotZoneFor('DS',{ext})` remains null, and
`validId('lot','lot.ds.x')` remains false. This registry never widens `validId`.
M1 has not supplied corridor seeds, so DS has no position or nearest-seed rule.

## Flag-off = zero consumers

Before the 17/11 core release freeze ends, this change adds files only. No
existing file imports the module or table. No runtime request, query parser,
map data or consumer changes, with or without `?doson=1`. A future adapter must
explicitly load the table and pass the enabled option; the registry never reads
the URL itself. M2c and G15R may import this contract in their separately gated
work. `places.json`, `transit_geo.json`, `ids.js`, `zoneOf` and all consumers
remain byte-identical to the pinned base.

## UNAPPLIED post-freeze hunk list

These are handover intents at pinned base
`079a7d6b7b106f66647e370bc1d227f7f7a529a4`, not applied patches.

| File:line | One-line intent |
| --- | --- |
| `js/phone/rep.js:179` | Filter display zones by the enabled flag before any DS row can enter `places.zones`; review the lookups at lines 11 and 14 too. |
| `content/v2/places.json:17` | Append DS only after the rep panel filters by flag; M2c owns its separate place and stop rows. |
| `js/shared/v2/ids.js:115` | Add a separate `stop` kind backed by this registry; retain the existing lot pattern while OQ5 is open. |
| `js/shared/v2/world/objects.js:24` | Accept enabled extension zones only after M1 supplies corridor seeds; never insert a seedless DS row today. |
| `js/shared/v2/bus_events.js:40` | Validate enabled extension zone IDs through the shared vocabulary. |
| `js/shared/v2/events.js:19` | Pass enabled extension IDs into schedule validation. |
| `js/shared/v2/npc.js:12` | Use the same enabled extension zone predicate for NPC area checks. |
| `js/shared/v2/own.js:17` | Revisit queue keys only after lot policy is resolved; preserve the current OQ5 fence. |
| `js/shared/v2/shop_sim.js:139` | Review the core-only zone predicate alongside the future lot policy. |
| `js/shared/v2/world/shop_demand.js:8` | Review front-lot, venue and fallback area predicates together at lines 8, 12 and 16. |
| `server/src/game/shop4.js:333` | Review server area validation and row filtering at line 346 with G15R and the lot-policy owner. |
| `server/src/db/migrations/230_events.sql:6` | Review the persisted core-zone CHECK through a new forward migration; never rewrite an applied migration. |
| `server/src/db/migrations/243_street_help.sql:9` | Review the street-help area CHECK through a new forward migration. |

Recheck line numbers, flag-off behavior, seeds and server validation at wiring
time. This list does not authorize DS lots, a seed fallback, or runtime wiring
during the freeze.
