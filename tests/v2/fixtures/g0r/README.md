# G0R hand-authored intake fixtures

These are contract samples, not placement data or owner allocations. The 12 JSON
files contain 16 rows in total (3 R1 + 2 R2 + 11 across ten broken batches).

The following fixed IDs were selected from `tools/data/ring/poi_candidates.json`:

| Batch | Kind | Source ID | Sector |
| --- | --- | --- | --- |
| r1 | front | front:001419b5b54d | -11,-1 |
| r1 | stall | market:1731f49ff95b | 2,3 |
| r1 | front, B border | front:05009e0d6890 | -14,-3 |
| r2 | front | front:005881c17659 | -2,15 |
| r2 | stall | market:0c22795e02c6 | -13,13 |

Manual derivation rule: copy `x,z` into `pos`, copy sector/ring/zone, use
`lot.<zone>.g0r_<source ID with colon replaced by underscore>`, and put the
building ID (front) or concatenated `src.osm` + `src.buildings` (market) into
`provenance.sourceIds`. Front doors equal `pos` with yaw 0; frontage is copied.
Stall labels copy the real market name into both languages; these fixtures do
not claim an authored English translation. Queue suffixes distinguish fronts
and individual markets for testing only. The B-border sector crosses radius
6000 in `sectors.json`; the test explicitly supplies it in `ctx.ownedKeys`.

`poiSha256` hashes the complete POI file after CRLF and lone CR are replaced by
LF, preserving the final newline. `placementSha256` is null. `source.generator`
points to this manual recipe, not to a claimed production generator.

Each broken batch has one semantic defect:

| File under broken/ | Defect | Expected code |
| --- | --- | --- |
| zone_ring.json | B source with a consistently renamed A zone/id/queue | zone_ring |
| r2_ring_a.json | R2 claims an A row | owner_zone |
| unowned_border.json | R1 claims a B sector outside supplied ownedKeys | owner_zone |
| outside_tile.json | pos.x equals the source tile's excluded upper edge | position_tile |
| unknown_source.json | well-formed front source ID absent from POI | unknown_source |
| missing_market.json | stall marketId omitted | missing_key |
| missing_door.json | front door omitted | missing_key |
| duplicate_id.json | distinct front/stall sources share one lot ID | duplicate_id |
| existing_collision.json | test context already contains the supplied ID | duplicate_existing |
| extra_key.json | unrecognised row key | extra_key |

Broken samples otherwise retain source coordinates. The outside-tile sample
deliberately changes one coordinate to exercise rejection; it is never accepted
or projected. No accepted fixture invents positions outside its source tile.
