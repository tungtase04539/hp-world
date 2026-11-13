# G15R receiving contracts

These interim contracts accept proposals from R1e, R2e and M2. The pure modules
do not load tables, install consumers, publish destinations or alter transit.
All exports are frozen; successful results contain deeply frozen copies, and
validation never freezes or mutates caller data. No runtime data is added before
the 17/11 freeze ends. Coordinates and distances are metres in the existing
world frame (+x east, +z south).

## Shared batch envelope and ownership

Both batches have exactly `schema, owner, area, source, rows`. `rows` is an
array (an empty proposal is allowed). Each object described below has exactly
the listed keys, including nested objects. Unexpected economics, count or
scheduling fields are therefore rejected with `extra_key`.

| Field | Contract |
| --- | --- |
| `schema` | `hp.v2.destinations/1` or `hp.v2.stop-ext/1`. |
| `owner` | `R1`, `R2` or `M2`, case sensitive. |
| `area` | `ring_a`, `ring_b` or `ds`. |
| `source` | Exactly `{kind, schema, sha256, generator}`. `poi` pairs with `hp.ring.poi/1`; `design` pairs with `d9`. `sha256` is 64 hexadecimal characters. `generator` is a relative repository path with no empty, `.` or `..` segment. |

| Owner | Receiving area |
| --- | --- |
| R1 | `ring_a`, or explicitly delegated B-border rows in `ring_b`. |
| R2 | `ring_b`. |
| M2 | `ds`. Only M2 may propose `beach` or `lighthouse` destinations. |

For an R1 B-border proposal, `ctx.ownedKeys` is an array or Set of the **receiving
row IDs** delegated by the caller. Each proposed `ring_b` ID must appear in it;
missing/empty authorization fails with `ownership`. These are destination or
stop keys, not POI sector strings. This interface does not assign any border
territory. Other owner/area mismatches fail with `owner_area`.

The source digest is checked for shape only. The publishing adapter must verify
the actual source bytes, generator and delegation; pure code cannot read them.
There is no source-content hash pin in the tests.

## Destination rows and API

`long_haul.js` exports `DESTINATIONS_SCHEMA`, frozen `DEST_KINDS`,
`validateDestinationBatch`, `destinationsFor` and `mergeDestinationBatches`.

Each destination has exactly:

```js
{
  id: 'dest.ring_a.airport_8a74ef81622b',
  kind: 'airport',
  label: { vi: 'Sân bay', en: 'Airport' },
  pos: { x: 4463.6, z: 3891.3 },
  access: { x: 4470, z: 3832, node: 14303978767 },
  routeM: 8786.4,
  crowM: 5921.65,
  jobs: ['taxi', 'xe_tai'],
  provenance: {
    sourceId: 'destination_airport:8a74ef81622b',
    sourceIds: ['w627913350']
  }
}
```

This is an example receiving row, not a published destination. The ID matches
`^dest\.(ring_a|ring_b|ds)\.[a-z0-9_]+$`, is at most 80 characters and uses the
batch area. Kinds are `airport, bus_station, hospital, industrial, market, pier,
port, university, beach, lighthouse`. Labels have exactly nonempty `vi,en`
strings and must be real place names or generic kind words. A publisher injects
`ctx.brandHits(text)`, returning an array of hits; any hit produces `brand_label`.
No tool or brand list is imported by the pure modules. Without this port the
validator checks label shape only; publication must supply the policy port.

Positions/access coordinates are finite. `access.node` is a safe integer or
null. `routeM,crowM` are finite and positive. `jobs` is a nonempty unique subset
of IDs with group `transport` in the supplied `ctx.jobs.rows`. The current
table provides `xe_om,giao_hang,taxi,xe_tai`; membership is derived from that
table rather than hardcoded in the validator. Provenance has exactly
`sourceId,sourceIds`; the ID is nonempty and the array contains unique nonempty
strings. A POI receiving `sourceId` is the candidate's `destination_*:<hex12>`
ID; `sourceIds` records its underlying source IDs, rather than repeating that
candidate ID.

`validateDestinationBatch(batch, ctx={})` takes these context ports:

| Port | Meaning |
| --- | --- |
| `poi.destinations` | Required for nonempty POI batches. Each `sourceId` must resolve, the kind must match, and unsnapped `pos` must be within 1 m of the candidate. |
| `jobs.rows` | Required for nonempty batches; controls eligible transport IDs. |
| `origin` | Optional `{x,z}` (extra graph metadata is allowed). Enforces `routeM >= hypot(access.x-origin.x, access.z-origin.z) - 0.5`. No implicit `(0,0)` origin. |
| `ownedKeys` | Delegated receiving IDs for R1 B-border rows, as above. |
| `existing` | Optional array or Set of existing receiving IDs. A collision is `duplicate_existing`. |
| `brandHits` | Optional injected label policy; a throwing port or non-array return is `invalid_context`. |

POI `crowM` uses the unsnapped point measured from `(0,0)`. POI `routeM`
excludes connectors and uses `poi.network.origin`, whose graph position is
currently `(-39.8,-3.7)`. Callers must pass the appropriate origin and must not
silently substitute unsnapped `pos` for graph `access`. The validator does not
invent a new route or recompute distance, pay, ETA or eligibility bands.

`destinationsFor(rows, {jobId, area, minCrowM=0}={})` queries accepted rows.
Omitted job/area filters match all; the minimum distance is inclusive. Results
sort by ascending `crowM`, then code-point ascending `id`, and are copied and
deeply frozen. Invalid filter arguments return frozen
`{ok:false,code:'invalid_query'}`. The caller must validate rows first.

`mergeDestinationBatches(batches, ctx)` validates every batch and rejects
duplicate IDs and duplicate provenance `sourceId`s, within and across batches.
It preserves input batch/row order and returns the same success/error envelope
as validation. It neither deduplicates nor partially accepts proposals.

## Stop extension rows and API

`stop_ext.js` exports `STOP_EXT_SCHEMA`, `validateStopExtBatch` and
`extendedStops`. A row has exactly:

```js
{
  id: 'stop.ring_a.fixture_1', zone: 'ring_a', routeId: '01',
  insertAfter: 'stop.k2.nha_tho_lon',
  name: { vi: 'Trạm nối dài', en: 'Extension stop' }, kind: 'pole',
  osmWay: 1001, x: 60, z: 2, yaw: 0,
  halt: { x: 60, z: 0, yaw: 0 }, graphEdge: [101, 102],
  provenance: { sourceId: 'design:g15r_stop_1', sourceIds: ['design:g15r_stop_1'] }
}
```

This row uses a synthetic path and graph edge and must never be published. IDs
must pass `validStopId(id,{ring:true,ext})`, have the batch area as their zone
key, and agree with `zone`. Names have the same bilingual/brand policy as labels.
Kinds are `shelter` or `pole`; `osmWay` and the two distinct graph-edge nodes are
safe integers. All six placement/halt coordinates and yaws are finite.
Provenance has the same structural rules as destination provenance. Its source
is recorded, but edge existence/source identity must be verified by the future
publisher against its graph; this validator has no graph table port.

`validateStopExtBatch(batch, ctx={})` requires `ctx.transit.routes`, each with
an ID and stop-ID array. `routeId` must exist. Every `03` proposal fails
`route_closed`, regardless of insertion position. `insertAfter` must be on that
route or identify an earlier row of this batch on that same route; forward
references, self references and cross-route references fail. Existing IDs are
collected from route stops, `transit.positions`, optional `transit.stops` and
`ctx.transitGeo.stops`. Collisions fail `duplicate_existing`.

Pass the whole G0 `zones_ext` table as `ctx.zonesExt` to authorize `ds` for this
offline proposal. Internally `extZones(table,{doson:true})` validates it and
provides `ext` to `validStopId`. Missing/invalid tables never authorize
`stop.ds.khu1`. This explicit receiving port does not enable a runtime flag.

Optional `ctx.drivePath` is a raw array of `[x,z]` points, applied to all rows
in this batch. If omitted, the validator uses each route's `drivePath` from
`ctx.transitGeo.routes` when present. Paths use `geo.pathMeasure` and
`geo.projectPath`; a halt more than 1 m off the path fails `halt_off_path`.
Optional `ctx.junctions` contains `{x,z,degree}`; a halt less than 22 m in planar
distance from any degree >= 3 node fails `near_junction`. Exactly 1 m and 22 m
are accepted. A malformed supplied path or junction list is `invalid_context`.
Without geometry ports, only structural validation is possible; publication
must supply the proposed extended drive paths and actual graph junctions.
`ownedKeys` and optional `brandHits` work as for destinations.

`extendedStops(transit, rows)` accepts already validated rows and returns a
deeply frozen **array of copied route objects**, suitable as a future
`transit.routes` projection. Route order and all fields other than the touched
stop lists remain equal to input. Untouched routes, including route 03, remain
deep-equal. Rows attached to the same anchor retain input order; a child chain
stays together before the next sibling. The helper rejects invalid insertion
chains, IDs colliding with transit and closed route 03; it never drops rows.
Invalid projection arguments return frozen `{ok:false,code:'invalid_extension'}`
or `route_closed`. It does not change positions, halts or service counts.

## Deterministic diagnostics

Validators return frozen `{ok:true,rows}` or `{ok:false,errors}`. Every error is
exactly `{index,path,code}`. Index `-1` denotes an envelope/context error;
otherwise it is the input row index. Paths are batch-rooted, for example
`rows[0].id`. Merge errors use flattened row indices and paths such as
`batches[1].rows[0].id`. No rows are returned on failure. Every check that can
be evaluated runs: envelope then context, rows in input order, fields in the
implementation's fixed order, and cross-batch collisions in batch/row order.
Extra keys are reported in sorted order and missing keys in declared order;
diagnostics do not depend on object insertion order or locale. Dependent checks
need valid container/type prerequisites. Multiple errors can share a path.

| Code | Meaning / scope |
| --- | --- |
| `invalid_batch`, `invalid_rows`, `invalid_row` | Expected batch object, row array or row object. Both validators; merge also rejects a non-array batch list. |
| `extra_key`, `missing_key` | Exact-key boundary violation, including nested objects. Both. |
| `invalid_schema`, `invalid_owner`, `invalid_area` | Unknown receiving schema, producer or area. Both. |
| `owner_area`, `ownership` | Invalid owner/area pair or absent R1 B-border delegation. Both. |
| `invalid_source` | Malformed kind/schema pair, digest or generator path. Both. |
| `invalid_id`, `area_mismatch` | Bad ID grammar/length or ID prefix differs from the batch area. Both. |
| `invalid_kind`, `kind_owner` | Unknown kind; destination beach/lighthouse restricted to M2. |
| `invalid_label`, `brand_label` | Missing/empty bilingual text or injected policy hit. Both. |
| `invalid_position`, `invalid_access`, `invalid_distance` | Invalid destination coordinates/node, or nonpositive/nonfinite distance. |
| `route_too_short` | Destination route distance violates the supplied-origin lower bound. |
| `invalid_jobs`, `job_not_transport` | Empty/non-array/duplicate job list or member absent from the injected transport group. Destinations. |
| `invalid_provenance` | Missing/empty provenance ID or malformed/duplicate source ID array. Both. |
| `unknown_source`, `source_kind`, `source_position` | POI candidate missing, kind mismatch or unsnapped-position drift > 1 m. Destinations. |
| `duplicate_id`, `duplicate_source` | Repeated receiving ID; destinations also reject repeated provenance source ID. |
| `duplicate_existing` | Existing destination ID supplied by caller, or existing transit stop. |
| `invalid_zone`, `unknown_route`, `route_closed` | Stop area mismatch, absent transit route or forbidden route 03. |
| `invalid_insert_after` | Stop insertion anchor is absent, later, self or on another route. |
| `invalid_osm_way`, `invalid_pose`, `invalid_graph_edge` | Bad stop OSM ID, placement/halt pose or two-node edge. |
| `halt_off_path`, `near_junction` | Stop geometry violates the 1 m / 22 m gates. |
| `invalid_context` | Required table unavailable, supplied optional port malformed, or label policy failed. Both. |

Fixtures include one rejected proposal for every validator code. Query and
projection argument errors are helper results and are covered directly in tests.

## Fixtures and consumer notes

`tests/v2/fixtures/g15r/` contains ten accepted destination examples referencing
eight real POI kinds across R1/R2 (seven ring_a rows and one ring_b port) plus
two M2 design examples. There are three ring stop rows and one M2
`stop.ds.khu1` row. Stop paths, junctions and edges are synthetic and hermetic.
Broken cases are independent one/two-row proposals and are never runtime data.
All fixture source digests are zero-filled format examples, not source claims.
Tests read repository tables without external inputs, content hash pins,
browser/GPU requirements or broad missing-import suppression. Guarded imports
map only the exact absent target module's `ERR_MODULE_NOT_FOUND` to `{}`.

Consumers must validate complete batches with actual policy/geometry ports,
merge before publishing, query accepted rows and pass display text through
`js/shared/ui_text.js` under the existing UI text rule. This schema code never
renders content. POI `busStops` candidates are not accepted stop rows. No fare,
pay, headway, bus-count or new-route contract is introduced here. Existing
17 canonical / 9 low-tier bus schedules remain unchanged.

## UNAPPLIED post-freeze hunk list

Line anchors below refer to pinned base
`b7f925934f9b4da9f634fa4f67edb824efaefef8`. These are handover intents, not
applied patches; recheck anchors and owners at wiring time.

| File:line | Intent after the freeze |
| --- | --- |
| `content/v2/places.json:4` | Add the `destinations` schema collection and `rowOwners.destinations` identifying R1/R2/M2; append only validated, merged owner batches. |
| `content/v2/transit.json:17` | Project accepted route 01/02 stop orders via `extendedStops`; preserve fares/headways and all of route 03. |
| `content/v2/transit.json:122` | Append accepted stop positions/memberships under the existing G15/D7 stop ownership handoff. |
| `content/v2/transit_geo.json:374` | Publish matching graph-backed extended drive paths and ordered measured halts. |
| `content/v2/transit_geo.json:4105` | Append matching stop geography, halt poses and placement data after actual graph checks. |
| `js/shared/v2/world/schedule.js:10` | Revalidate extended-route plans and matching ordered halts at lines 15–17; retain the existing bus counts, dwell and headway rules. |
| `js/shared/v2/jobs/transport/xe_om.js:236` | Review the core-only `table.anchors.stops` destination source and gate an approved receiving collection for transport jobs. |
| `js/shared/v2/world/objects.js:24` | Review core-only `zoneOf` with G0ds/M1 seeds before any extension area is passed to nearest-zone lookup. |

## Owner questions left open

- R1/R2/M2 and transport owners must decide which eligible job/distance bands,
  pay bands and ETA rules apply to the future long-haul destination collection.
- Transit owners must choose which of routes 01/02 extend and the actual graph
  edges, drive paths, insertion anchors and stop rows. Route 03 remains closed
  to extension beyond the Sân Lạch Tray limit; its published loop is preserved.
- Border delegation must come from the owning producer; this contract chooses
  no sectors. M1 must provide extension zone seeds before `zoneOf` wiring.

These questions do not authorize changed fares, headways, counts or runtime
requests, and this delivery makes no owner-approval claim.
