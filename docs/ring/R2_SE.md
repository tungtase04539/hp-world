# R2dR: SE ring-B offline contract

The target index schema is `hp.ring-b.sector/1`. No index has been admitted: RSURF returns `cell:null` for OWN `16,4`, including bridge way `1008852109` (`layer > 1`). See [the report](../R2d_REPORT.md).

OWN is the exact 262-key, (z,x)-ordered selection of R0 sectors with ring B, world not out, rMin greater than 6000, x and z nonnegative. Its LF-terminated SHA-256 is `84c5978c7e12e0cb36d4532c0ebf7b1221c0be7f9aaea29d7646b0020d59f06a`. B-border ownership stays with R1.

The driver reads the pinned raw CSV through partitionRing inside withDarwinResourceAdapter, then the global readHalo/context path. ringTerrain and ringSurfaceCell supply the full square; measureRingCell receives that exact surface with a ring-B owned-cell region. No generator, terrain, roadnet, kit or surface implementation is copied. The raw-CSV 13,4 probe has 197 buildings, ground, roads and deck 240892516.

The CLI is:

```sh
node --max-old-space-size=2048 tools/data/ring_b_se.mjs --csv <csv> --out <external-dir> [--check <other-dir>] [--resume] [--keys 13,4,14,4] [--workers 6]
```

Workers have a 768 MiB old-generation limit. Cell files are staged and renamed before an atomic checkpoint entry is published. The checkpoint manifest uses `hp.ring-b.checkpoints/1`, keyed by CSV, OWN and current source blob hashes; it is work in progress, separate from a future hp.gfx.cityx/1 payload manifest. A resumed cell requires the complete fingerprint, deep schema validation and every recorded file digest. Spill is deleted before another run.

RSEAM is consumed directly. The cited R1 seams SHA and current surface source must agree; all 180 FACING IDs are checked, class heights and endpoint distances use the unchanged exported RING_SEAM_TOLERANCE. A sample uses RSEAM samplePortSide over the actual RSURF cell and records the reverse obligation. The probe checks 10/180 ports; it cannot certify all 180 consumer surfaces.

The only generated retained cell is diagnostic evidence outside Git. This dependency-blocked revision implements per-cell generation and checkpoints; the complete sector/index emitter is unfinished. No sector.json, seams.json, rows.proposed.json, graph/water handoff or 262-cell determinism result is published. Full index emission, five-profile sector decode costs, all-OWN XB1R strict audits and cross-quadrant/10 km obligations remain unaccepted. R2e owns later aggregation, streaming and active rows. Ring O0 stays OFF; runtime, R1/RSEAM and Pages shipping inputs are unchanged.
