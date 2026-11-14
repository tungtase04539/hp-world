# R2c — SW ring B (R2cR2)

`hp.ring-b.sector/1` is an offline index. Ring O0 remains OFF. R2e owns
aggregation, streaming and activation of proposed rows. The generator is
`tools/data/ring_b_sw.mjs`; it exports `buildRingBSector(options)`.
No runtime or Pages importer is added.

## Ownership and inputs

Select R0 sectors with `ring === 'B'`, `world !== 'out'`, `rMin > 6000`,
`x < 0`, `z >= 0`; sort by numeric `(z,x)`. SHA-256 of the keys joined with
LF, including the final LF, is
`33d68c42829fe8114bf9497afec0e357c0e53b0dc460d5336d010f1fbe160c9b`.
There are 183 keys: 166 in WORLD and 17 partial. They are disjoint from every
R1 quadrant. Together with R1c's 13 source-ring-B keys they cover all 196
in/partial SW B cells. B-border cells with `rMin <= 6000` remain R1's.

The supplied raw Overture CSV has SHA-256
`32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11`.
The source sidecar, generator, sectors, RSEAM sidecar, RSURF and logical
terrain inputs are pinned in `sources`, together with the box BASE snapshot.
A changed CSV or source sidecar pin is rejected before partitioning.
Classification uses the shared XB1 rules, XB2 geometry/cards and procedural
token fallback. Raw business names are not persisted in building rows.

## Surfaces and context

Each independent generation partitions the entire raw CSV through
`partitionRing`, inside `withDarwinResourceAdapter`. Linux retains the real
cgroup and `/work` checks. Three own worker threads (at most available CPUs)
use separate work directories and the shared `readHalo(...,60)` plus context
rows. No quadrant or radial filter removes halo neighbours. Ownership extends
`resolveRingRegion({ring:'B'})`; R1's builder is not used.
The shared partition retains rows beyond 10 km; R2c reuses its water/sliver
eligibility flags and admits those rows in the full OWN squares and halo.
The region view assigns ownership by key, without cutting outer squares at
the 10 km circle.

`ringTerrain` and `ringSurfaceCell` supply each full 450 m square, then
`measureRingCell` supplies buildings and frozen `hp.gfx.cityx/1` encoding.
Ground is mandatory even for empty building cells. Heights, water predicates,
road clipping, alleys and bridge decks are exclusively RSURF's. An unsupported
surface stops generation and records the key and RSURF owner; no local deck
or terrain substitute is emitted. Ordinary-road water audit must be zero.
Water polygons and graph edges remain separate source inventories.

All 37 source bridges touching OWN must have emitted finite deck hits.
Cầu Đa Độ ways 894916681/894916682 retain their name and layer 2. The deck
sampler and ordinary-road sampler remain distinct above DT361 way 893200190.
Clearance, grade and endpoint rules come from [RSURF.md](RSURF.md), including
`RING_DECK_RULE` and `RING_SEAM_TOLERANCE`; R2c does not redefine them.

Every cell records `outsideWorldShare`, `terrainWetShare`, `osmWetShare`,
`heightSource:'ringTerrain'` and RSURF fallbacks. Shares use RSURF's 900 grid
centre samples. Partial-WORLD terrain is the shared terrain function, with
its existing limitations, rather than interpolated or invented heights.

## Output and seams

The external payload contains a combined deep-valid `manifest.json`
(`hp.gfx.cityx/1`), 183 LITE cell files, optional FULL files, `cards.json.gz`,
`graph.json.gz` and `water.json.gz`. Card set addresses are namespaced by cell
when combining independent outputs; geometry buffers, card layers and LOD
choices are preserved and repacked by the shared schema packer.
Only `sector.json`, `seams.json`, and `rows.proposed.json` are committed, with
a combined limit of 4 MiB. `inventory` hashes decompressed LF text; manifest
transport hashes retain the frozen schema's compressed-byte semantics.

The 116 R1c ports facing OWN use [RSEAM.md](RSEAM.md), whose source SHA and
per-cell surface SHA must match the current sources. The generator classifies
each original port with RSURF, samples the OWN surface at the same inward
point through `samplePortSide`, and compares both the recorded OWN side and
the opposite R1 side. `ports6k` retains source way IDs, finite y, distances,
exact imported tolerance and reverse obligations. Missing/fallback road
surfaces never pass the gate. `deferred` records graph crossings to R2a/R2d
and at 10 km for R2e; its `claim:'none'` does not certify those future seams.
A missing real surface is explicit with null y and a diagnostic terrainY.
Proposed POI rows are source-grounded, `candidatesOnly:true`, `active:false`.

Per-cell five-profile count costs, p95 and ratios to `ring_options.json` are
recorded with `claim:'none'`, including T1/T0 far-cell over lists. Decode and
wall times exist only in external telemetry. No budgets, density or LOD rules
change. XB1R cell mix uses full halo; waived keys receive strictAudit with
G1/G2/W1/W2SS zero. Non-waived family-cap breaches are HOST items. Variant
space exhaustion is a stop, never permission to change variants or density.

## Commands and checks

```sh
node --max-old-space-size=2048 tools/data/ring_b_sw.mjs --csv CSV --out OUT
node --max-old-space-size=2048 tools/data/ring_b_sw.mjs --csv CSV --out AGAIN
node tools/data/ring_b_sw.mjs --check OUT AGAIN
node tools/data/ring_b_sw.mjs --csv CSV --out OUT --resume
node --test --test-concurrency=1 tests/ring_b_sw.test.mjs
```

`--resume` checks the source fingerprint and completed-cell file digests.
`_work/checkpoint.json` records partial progress; successful external builds
may discard `_work` after verification. `--check` requires identical full
inventories and sector indexes, 183 unique keys, mandatory ground, deep-valid
geometry/cards, stable building IDs, graph/water/row ownership, 37 bridges and
all 116 seams before printing `RING_B_DET: PASS`. Timing is excluded from
comparison and committed indexes. See [R2c_REPORT.md](../R2c_REPORT.md) for the
R2cR2 preconditions, acceptance evidence and final status.
