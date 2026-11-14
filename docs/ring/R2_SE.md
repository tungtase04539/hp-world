# R2d: southeast ring B, offline contract

R2dR2 produces the index schema `hp.ring-b.sector/1`. Ring budget choice O0 remains OFF. There is no runtime import or fetch. R2e owns later quadrant aggregation, streaming and active rows; this package supplies inactive source candidates only.

OWN is the exact 262-key, (z,x)-ordered selection of R0 sectors with `ring === 'B'`, `world !== 'out'`, `rMin > 6000`, `x >= 0`, `z >= 0`. The LF-terminated key SHA-256 is `84c5978c7e12e0cb36d4532c0ebf7b1221c0be7f9aaea29d7646b0020d59f06a`. B-border cells remain R1's; no ring-A owned key is emitted.

## Shared generation path

`tools/data/ring_b_se.mjs` exports `buildRingBSector`, `verifyOwnedKeys`, `verifyCsvPin`, `seamInputs`, `buildCell`, `validateCell`, `reusableCell`, `inventory`, `costs`, `sourcePayloads`, `handoffPorts`, `portOwner`, `emitSector` and `checkSectors`.

The raw CSV is pinned to `32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11`, checked against its source sidecar and R0b. `partitionRing` runs through `withDarwinResourceAdapter`, retaining its existing resource guards. Global `readHalo(...,60)` and context rows cross quadrant boundaries. Assignment uses all eligible halo records before selecting the emitted cell. Dry, non-sliver footprints in the outer fringe remain eligible: OWN consists of full squares, including parts beyond the 10 km circle. The independent partition-row census records these fringe counts.

All ground and road surfaces come from `ringTerrain` and `ringSurfaceCell`. Building base heights are queried through that same terrain. The exact surface is passed to `measureRingCell`; XB1 typing, variation, XB2 LOD/cards, token fallback, geometry and packed buffers remain shared upstream implementations. This driver has no copy of generator, terrain, roadnet, kit or surface code. Empty building cells still contain a full ground square and explicitly record `empty`/`sourceRecords`.

Every R0 bridge way must have diagnostics and a deck in every OWN cell listed by `bridges.json`. Elevated decks retain their names and layer. They use the exported `RING_DECK_RULE`, including its documented clearance-short diagnostics, rather than surveyed heights. Ordinary-water overlap must be zero. See [RSURF](RSURF.md), [the RSURFBF report](../RSURF_REPORT.md) and [RSEAM](RSEAM.md).

## CLI and checkpoints

```sh
node --max-old-space-size=2048 tools/data/ring_b_se.mjs --csv <csv> --out <external-dir> [--keys 13,4,16,4] [--resume] [--workers 6]
node --max-old-space-size=2048 tools/data/ring_b_se.mjs --csv <csv> --out <first-dir> --check <again-dir>
```

Workers accept 1 through 6, each with a 768 MiB old-generation limit. The main process uses the caller's limit. Partitioning and the two full runs are sequential. Raw spill is removed in `finally`; no first-run spill is retained for the next partition.

The output root `manifest.json` is `hp.ring-b.checkpoints/1`, separate from `payload/manifest.json`. Its fingerprint includes CSV, OWN, global halo, upstream geometry sources, this driver, `surface.mjs`, the SE RSEAM sidecar and immutable R1 seams. A pre-RSURFB checkpoint cannot resume. Reuse checks every file digest, deep validation and decode measurements. Cells are staged and renamed before their complete checkpoint entry is atomically published. Timing/RSS/decode measurements remain outside deterministic payloads.

## Handoff and index

A complete run writes `payload/` with the frozen `hp.gfx.cityx/1` manifest, all cells and FULL sidecars, shared fallback cards, per-cell surface diagnostics, `graph.json.gz` and `water.json.gz`. Catalogue addresses receive per-cell namespaces; packed geometry is unchanged. Graph edges and water polygons are selected by whole-square global 60 m bounds, keeping complete edges, endpoint nodes, polygon holes, bridge names and layers. Water is source data; this package adds no water mesh over roads.

`index/` contains exactly three whole JSON documents, totaling at most 4 MiB:

- `sector.json`: `hp.ring-b.sector/1`, quadrant `se`, tile 450, playableRadius 10000, exact ownedKeys, sourceRingByKey, worldByKey, source hashes, payload manifest hash, complete inventory, cell counts/audits, recorded costs and status.
- `seams.json`: 180 immutable R1-facing IDs and edgeIds, consumer measurements, reverse obligations, unchanged tolerance, and source-grounded R2b/R2c/world/10 km port records for R2e.
- `rows.proposed.json`: `hp.ring-b.rows-proposed/1`, source R0 candidate IDs, `candidatesOnly:true`, `active:false`; no active runtime rows. Display/locality names (including `near`) stay with source review by R2e; IDs, coordinates and source references remain. Bridge names are preserved separately.

Only these index documents are admitted under `content/cityx/ring_b/se/`. Payloads remain external at `/work/evidence/ring_b/se/`. Inventory hashes use decompressed UTF-8 with LF; compressed hashes and byte counts also remain available. The recorded BASE is the isolated box snapshot (the Git root commit).

RSEAM provenance and every non-null cell source pin must match the current surface. All 180 FACING ports retain the original planar endpoint and edgeId. Their own real road/alley/deck hit must agree with the sidecar within exported `endpointM=0.15000000000000002` and `heightM=0.0309765625` metres. Terrain fallback never passes this seam gate. Peer/outer ports are obligations for R2e, without an unmeasured peer-height claim.

Costs have 262 by five profile rows: calls, triangles, geometry bytes, LITE/FULL gzip and local decode milliseconds. p95 and ratios use `docs/gfx/ring_options.json` perCell. A far-cell overage means any ratio exceeds one at T1 or T0; it is recorded without a fit claim. XB1R runs `cellMix` on the full halo and `strictAudit` for waived OWN members. G1/G2/W1/W2SS must be zero; unwaived over-cap cells are HOST entries. Variant exhaustion stops the run.

`--check` requires independent directories, current fingerprints, all 262 unique OWN cells, deep schema/geometry validation, a full-square source census, per-cell bridge coverage (81 distinct ways, 13 elevated), graph/water/source equality, 180 measured seams, proposed candidates and peer obligations, 1310 finite cost rows, and equal complete index/payload inventories. Only then does it print `RING_B_DET: PASS <sha>`.
