# R2bR: NE ring B, offline index

The contract is `hp.ring-b.sector/1`: quadrant `ne`, 450 m squares, playable radius 10000 m. Ring O0 stays OFF; this adapter has no runtime importer, fetch or release wiring. R2e alone owns later aggregation, streaming and active rows.

OWN is the 183 R0 sectors satisfying `ring === 'B' && world !== 'out' && rMin > 6000 && x >= 0 && z < 0`, ordered by `(z,x)`. The LF list with a final newline has SHA-256 `ca5ba2d62cf2ab6841c984e3b6ccc646b1f42149c66623d2fae38cb76fc1ab41`. There are 166 in-WORLD and 17 partial-WORLD keys, disjoint from every ring-A owner. Border cells remain R1's.

`tools/data/ring_b_ne.mjs` exports `buildRingBSector(options)`. It uses `resolveRingRegion({ring:'B'})`, global `partitionRing` and `readHalo`, followed by `ringTerrain` and `ringSurfaceCell` with the complete committed R0 data and a 60 m halo. It calls RSURF's documented `measureRingCell({surface})` adapter, which delegates to `measureCell` and `buildCityxGfx` while retaining the caller's surface through `baseCells`. See [RSURF](RSURF.md). There is no copied generator or replacement terrain policy. Rows and context are never filtered at quadrant edges.

```sh
node tools/data/ring_b_ne.mjs --csv <pinned-csv> --out <external-run> --workers 2
node tools/data/ring_b_ne.mjs --csv <pinned-csv> --out <external-run> --resume --workers 2
node tools/data/ring_b_ne.mjs --out <first-run> --check <independent-run>
```

`--keys 0,-15,0,-16` is a precondition subset. A subset cannot pass the full determinism check. CSV and source metadata are SHA pinned; ownership drift is rejected. Resume requires a matching BASE/input/tool/geometry/terrain fingerprint and verified raw payload digests.

Each run writes `payload/manifest.json` (`hp.gfx.cityx/1`), full-square cell files, optional FULL sidecars, token fallback cards, graph and water. Card set identifiers receive a deterministic cell namespace before catalogues are combined; geometry and packing remain upstream. Payload hashes cover decompressed LF content. Only `index/{sector,seams,rows.proposed}.json` may be copied to `content/cityx/ring_b/ne/`, subject to the 4 MiB cap. Payload stays outside Git.

The 6 km seam uses [RSEAM](RSEAM.md): pin its source R1b seams hash to BASE, and its surface source hash to BASE's `surface.mjs`. Sample the OWN side with `samplePortSide`, preserving each original seam ID and edge ID. Compare to that same side's `a.y` or `b.y`; a terrain fallback is a failure. Tolerance comes unchanged from `tools/gfx/ring_lib/surface.mjs#RING_SEAM_TOLERANCE`: endpointM `0.15000000000000002`, heightM `0.0309765625`. Reverse obligations retain the 120 R1b ports. Peer boundaries and the 10 km edge are recorded for R2e.

Partial-WORLD samples use only `ringTerrain.height`; the index records outside-WORLD sample share and fallback provenance per cell. OSM water and terrain-water stay separate. Unsupported bridges block their cell. Water inventory preserves source holes and does not add water geometry over roads. The first seam key `0,-15` has R0 alleys rather than an asphalt road mesh; RSURF stores these authored concrete strips after the 3600 terrain vertices in ground.

Costs record calls, triangles, geometry bytes, gzip bytes and CPU build/decode timings for T3/T2/T2M/T1/T0. P95 uses `ring_budget.p95`; ratios use `ring_options.json` perCell. Ratios above one for T1/T0 form the far-cell-over list. These measurements make claim `none` and cannot establish runtime fit. XB1R uses full-halo typing, assignment, cellMix and strictAudit; waived-cell G1/G2/W1/W2SS must be zero, and other over-cap cells are listed for HOST.

The hermetic test uses repository sources and temporary synthetic output. Its first test must fail on BASE with `R2b missing 183 of 183 owned keys`. The guarded import catches only this tool's own missing-module URL. Current execution evidence and completion status are in [R2b_REPORT.md](../R2b_REPORT.md).

The 2026-11-13 runs produced 183 cells, 18505 distinct source/kit IDs and 44 explicit building-empty cells. The 509 payload files total 24377067 bytes; the three committed indexes total 1897043 bytes. Independent inventory digest (canonical JSON plus LF): `c56c4038a7c0544196fdaa380ba55f396cb836cd2d960d0e05771177f535701c`. The manifest raw SHA is `4363d9c65f51d204b76b37975e8e5784cc3425f034aa49bc2ec1474dca80b448`. The generated status records the measurement phase; subsequent independent validation is recorded in the report and external `det.json`.

All 120 seam ports pass after sampling retained packed/decompressed cells: maximum dy 0.000499921798705838 m, dxz 0. The 240 peer/outer obligations include 24 to R2a, 4 to R2d and 10 crossings of the 10 km circle. All 17 partial-WORLD cells have outside sample share 0.9 and use the shared terrain fallback. There are 61 non-waived mix over-cap cells for HOST, zero waived cells and no variant exhaustion. Cost evidence has 915 finite rows and 196 T1/T0 over-threshold rows across 143 cells. These counts do not grant runtime activation or a fit claim.
