# G0R ring lot intake contract

`hp.v2.ring-lots/1` is the interim receiving format for batches authored by R1e
and R2e. G0R supplies pure validation and projections in
`js/shared/v2/ring_lots.js`. It adds no runtime importer, lot rows, allocations,
queue policy, caps or requests. Placement authority remains D10/D7/XD7 and the
R1/R2 owners. R0 `frontCap` and `stallsEstimate` remain estimates.

## Batch and row schema

All objects have exact own keys. Required batch keys:

```text
{
  schema: 'hp.v2.ring-lots/1',
  owner: 'R1' | 'R2',
  source: {
    poiSchema: 'hp.ring.poi/1',
    poiSha256: <64 hex characters>,
    placementSha256: <64 hex characters> | null,
    generator: <repo-relative path>
  },
  rows: [Row, ...]
}
```

`poiSha256` describes SHA-256 of the complete `poi_candidates.json` text with
CRLF/lone CR normalised to LF, including its final newline when present. Hex
case is accepted either way. The caller verifies hash authenticity and the
generator/placement source before intake: this pure module checks their shape
and performs no file access or hashing. A generator path uses nonempty slash
separated ASCII path components; absolute paths, backslashes, empty components,
`.` and `..` components are rejected. Null placement hash records that the batch
does not claim a placement revision; it conveys no placement approval.

Every Row requires `id`, `kind`, `zone`, `queueZone`, `sector`, `pos` and
`provenance`. `label` is optional. Fronts additionally require `door` and
`frontage`; stalls require `marketId` and must omit `door`/`frontage`. Fronts
must omit `marketId`.

| Field | Contract |
| --- | --- |
| id | `validId('lot', id)` and prefix `lot.<zone>.` |
| kind | `front` or `stall` |
| zone | `ring_a` or `ring_b`, equal to `ring_` + lowercased sourceRing |
| queueZone | `^ring_[ab](?:\.[a-z0-9_]+)?$`; equals zone or starts with zone + `.` |
| sector | canonical integer `x,z` key present in ctx.sectors |
| pos | exact `{x,z}`, both finite; in `[sector.x*450,(sector.x+1)*450)` × `[sector.z*450,(sector.z+1)*450)` |
| door | front only: exact `{x,z,yaw}`, all finite, planar distance to pos ≤ `225*sqrt(2)`; yaw is passed through in radians |
| frontage | front only: finite and greater than zero |
| marketId | stall only: `market:<12 lowercase hex>`; equals provenance.sourceId |
| label | exact `{vi,en}`, nonempty strings, real market name only; prohibited on fronts |
| provenance | exact `{sourceId,sourceRing,sourceIds}` |
| provenance.sourceId | front: `front:<12 lowercase hex>`; stall: `market:<12 lowercase hex>` |
| provenance.sourceRing | `A` or `B`, matching sector.ring |
| provenance.sourceIds | nonempty array of nonempty strings identifying upstream sources |

When POI is supplied, fronts must resolve by sourceId in `ctx.poi.fronts` and
stalls by marketId in `ctx.poi.markets`, with the same sector and source ring.
Positions may be placement-map positions within that source tile; exact POI
coordinate equality is a fixture derivation rule, not a production constraint.
For labelled stalls, `vi` must equal the resolved real market `name`; `en` is
the owner's faithful translation. Unnamed markets must omit label. Without POI,
the caller remains responsible for authenticating the real name. Brand checks
run only through the optional injected `ctx.brandHits(text)` for each language.
Pass `brandHits` from `tools/ci_brand_grep.mjs` at the tooling/test boundary;
shared code never imports tools. A checker that throws or returns a non-array
fails closed with `brand_check`. No callback means no brand certification.

## Context and ownership

```text
ctx = {
  sectors: <sectors.json .sectors array>,
  ownedKeys?: <array or Set of R1 B-border sector keys>,
  poi?: {fronts:[...], markets:[...]},
  existingLots?: <shops.lots array>,
  brandHits?: text => [{...}, ...]
}
```

Rows always need sector context. Empty batches are valid. Default empty
context does not silently accept an unknown tile. Invalid supplied context is
reported as `invalid_context`; sector rows need a unique consistent key,
integer x/z and A/B ring. Existing lot IDs must be unique against the batch;
the existing array is never changed.

R2 rows may only be `ring_b`. R1 may submit A rows and B rows only in explicitly
supplied `ownedKeys`. R1 B-border rows keep `sourceRing:'B'` and `zone:'ring_b'`.
G0R does not derive or grant ownedKeys, assign R1/R2 cells, or turn estimates
into quotas. During merge, a sector cannot be claimed by different owners.
Queues may span separate sectors: shared queue names do not themselves decide
ownership or restrict kind. Owner and zone rules still apply to every batch.

## API, result and deterministic order

- `validateRingLotBatch(batch, ctx={})` returns deeply frozen
  `{ok:true,rows}` or `{ok:false,errors:[{index,path,code}]}`. It collects all
  detectable errors. Success rows preserve input order, with detached nested
  objects; input objects are never frozen or mutated.
- `toShopLots(rows)` takes validated rows and returns a deeply frozen array of
  exact `{id,kind,zone}` objects, sorted by ID, suitable for the current shops
  table schema.
- `toLotsGeo(rows)` takes validated rows and returns a deeply frozen
  `{schema:'hp.v2.ring-lots-geo/1',rows:[{id,sector,pos,door?,queueZone,provenance}]}`
  sorted by ID. All geometry/provenance objects are detached copies. Kind,
  frontage, label and marketId do not enter the geometry projection.
- `mergeRingLotBatches(batches,ctx={})` returns the same success/error envelope
  as validation, with success rows sorted by ID. It validates every batch,
  rejects cross-batch duplicate lot IDs and sourceIds and cross-owner sector
  claims. Multiple stalls from one market may be grouped within one batch;
  a market source cannot be split across batches, including same-owner ones.
  Existing lot collisions are checked for every batch. The caller must merge
  an owner's fragments before final handoff when they share a source.
- `ringLotCounts(rows)` takes validated rows and returns deeply frozen
  `{[queueZone]:{front:n,stall:n}}`, including zero for the other kind. Keys
  are sorted, counts have no caps. It does not infer market or owner quotas.

Sorts use JavaScript string comparison, independent of locale. Errors sort by
numeric index, then path, then code. Index is zero based in the input rows;
envelope/context errors use -1. Paths use `rows[0].pos.x` syntax (root object
path is empty). Merge prefixes paths with `batches[n].` and uses flattened row
indices, retaining -1 for envelope/context errors. Invalid parents prevent
checking their children; other independent fields/rows are still checked.
One missing field may generate a missing-key error and a type/value error.
The two projections and counts expect previously accepted rows.

## Stable error codes

| Code | Meaning |
| --- | --- |
| object_required | Expected a non-null object rather than an array/scalar |
| array_required | rows or batches is not an array |
| missing_key | Required own key absent |
| extra_key | Key outside the exact object shape, including kind-specific fields |
| invalid_context | Supplied context entry has invalid structure |
| schema | Incorrect batch schema |
| owner | Owner is neither R1 nor R2 |
| source_schema | Incorrect POI schema declaration |
| sha256 | Hash is not exactly 64 hex characters, or placement hash is neither hex nor null |
| generator_path | Generator is not an allowed repo-relative path |
| lot_id | ID fails validId('lot') |
| id_zone | Lot ID prefix disagrees with zone |
| kind | Kind is neither front nor stall |
| zone | Zone is neither ring_a nor ring_b |
| zone_ring | Zone disagrees with provenance.sourceRing |
| owner_zone | R2 A row, or R1 B row outside ownedKeys |
| queue_zone | Queue name is malformed or belongs to another zone |
| sector_key | Sector key has invalid syntax |
| unknown_sector | Sector key is absent from context |
| finite_number | pos/door coordinate or yaw is not a finite number |
| position_tile | Position is outside the source sector's half-open tile |
| door_distance | Front door is farther than half the tile diagonal |
| frontage | Frontage is not finite and positive |
| market_id | Stall marketId is malformed |
| source_id | Source ID format disagrees with kind |
| source_ring | sourceRing is neither A nor B |
| sector_ring | sourceRing disagrees with sector.ring |
| source_ids | Upstream sourceIds is empty or contains empty/non-string items |
| market_source | Stall sourceId and marketId disagree |
| unknown_source | Front sourceId or stall marketId is absent from supplied POI |
| source_sector | Resolved POI source belongs to a different sector |
| source_ring_mismatch | Resolved POI source has a different ring |
| label | Localised label is empty or not a string |
| market_label | Label appears on a front or disagrees with a resolved real market name |
| brand_label | Injected brand checker found a hit |
| brand_check | Injected brand checker threw or returned an invalid result |
| duplicate_id | Repeated lot ID within a batch or across batches |
| duplicate_existing | Lot ID already exists in ctx.existingLots |
| duplicate_source | Source ID occurs in more than one batch |
| owner_conflict | Different batch owners claim the same sector |

## Example

This one-row contract sample copies a real A-front candidate. It is not a
runtime lot allocation. Queue granularity here is illustrative.

```json
{
  "schema": "hp.v2.ring-lots/1",
  "owner": "R1",
  "source": {
    "poiSchema": "hp.ring.poi/1",
    "poiSha256": "81ebfa7971152cf8c29ef8057cac24aa0195bf3ff6d3dc0959845bfea35b19e3",
    "placementSha256": null,
    "generator": "tests/v2/fixtures/g0r/README.md"
  },
  "rows": [{
    "id": "lot.ring_a.g0r_front_001419b5b54d",
    "kind": "front",
    "zone": "ring_a",
    "queueZone": "ring_a.fronts",
    "sector": "-11,-1",
    "pos": {"x": -4620.55, "z": -362.36},
    "door": {"x": -4620.55, "z": -362.36, "yaw": 0},
    "frontage": 5.251598966547625,
    "provenance": {
      "sourceId": "front:001419b5b54d",
      "sourceRing": "A",
      "sourceIds": ["38e727b4-52df-4a14-9966-9650ad4334b1"]
    }
  }]
}
```

The fixture recipe and ten broken cases are documented in
`tests/v2/fixtures/g0r/README.md`. There are only 16 fixture rows in total.

## UNAPPLIED post-freeze hunk list

These are owner follow-ups; none is applied by G0R. References are verified
against pinned base `079a7d6b7b106f66647e370bc1d227f7f7a529a4`.

| File:line | Intent after freeze |
| --- | --- |
| content/v2/shops.json:198 (row owner at :26) | R1/R2 author lot rows through toShopLots after their placement approvals; retain the exact row shape and agree any rowOwners update with G0. No G0R rows are written. |
| js/shared/v2/own.js:17 (queue callers :101, :108, :210) | Resolve approved ring queue zones and front/stall kind using trusted geometry/policy, preserving core queues, per-kind holding rules and limits. A regex alone cannot determine kind for all allowed ring queue names. |
| js/shared/v2/shop_sim.js:139 | Extend request-zone validation to the agreed ring queue names and preserve core request checks. |
| js/shared/v2/world/shop_catalog.js:29 | Keep the :29-30 core_counts invariant scoped to eight core zones × 15 fronts and 150 stalls; compose ring lots separately without adding them to core counts. |
| tests/v2/contracts.test.mjs:33 | Extend assertShopLots and ownership/provenance coverage for the approved ring placement handoff. |
| tests/v2/fixtures/shop_lots_check.mjs:14 | Teach stall/front zone and count checks (:14-24) about ring intake without treating ring supply as core quotas. |
| tests/v2/g0c_shop_lots.test.mjs:15 | Add ring acceptance and rejection coverage under the new ownership policy. The historical lots `[]` pin is already replaced by assertShopLots on this base; do not restore it. |
| B1 queue simulation handoff | Rerun B1 using ringLotCounts and approved queue policy/supply alongside core supply. The B1 file/command and owner figures must be supplied by B1; this job does not invent them. |

## Open questions for owners

- R1e/R2e/B1 must decide ring queue granularity, naming, and trusted mapping to
  front/stall kinds. G0R validates the namespace without choosing that policy.
- XD7 and R1/R2 must provide ring front/stall quotas. Estimates are not owner
  numbers, and the receiving module imposes no quota.
- Placement approval/hash provenance and the final authoritative R1 B-border
  ownedKeys remain producer inputs. No owner approval is claimed here.
