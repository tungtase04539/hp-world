# R2d: SE ring B, upstream capability stop

The intended index schema is `hp.ring-b.sector/1`. No sector index or payload is
published by this checkpoint. The driver is the TASK 1 failing reproducer; it
does not implement the stopped 262-cell generation pipeline.

Pinned base: `fcfceecdf2ff6e93d58dfa6e1137716461986da7`.
OWN: 262 cells, all WORLD `in`, ordered by `(z,x)`.
SHA-256 of LF-joined keys with final LF:
`84c5978c7e12e0cb36d4532c0ebf7b1221c0be7f9aaea29d7646b0020d59f06a`.
The set is disjoint from every ring-A index. Its union with R1d's 13 source-B
border cells is exactly the 275 SE ring-B cells. Twenty OWN cells touch R1d.

## Reproduce the blocker

Run the Node-only driver with the frozen CSV and a fresh directory under the
job's scratch directory. It first calls R1d with one B-owned fixture key, then
calls the shared `measureCell` path with an owned-key extension of
`resolveRingRegion({ring:'B'})`. R0 road/alley/water context is unfiltered.

```sh
node --import ./tests/net/register.mjs tools/data/ring_b_se.mjs \
  --csv "$CSV" --out "$OUT/scratch/reproducer"
```

Expected exit: 1, `R2D_UPSTREAM_CAPABILITY`, owner **XB8c1**. Evidence is written
to the output directory's `capability.json`; no `sector.json` is created.

On the pinned base, the R1d call rejects `input, out and scratch are required`:
its API does not accept the requested ownership override. The shared fallback
accepts B ownership for `13,4` and produces one typed synthetic building with
deep-valid `hp.gfx.cityx/1` buffers. The decoded cell has `meshes:{}` and no
ground. `roadEmission()` returns source arrays without generated square cells.
Real R0 bridge `240892516` intersects this cell (`bridge:yes`, layer 1,
`inPieces:false`) and has no rendered deck in this output.

[R1_SE.md](R1_SE.md) explicitly records that ground/road/water/bridge surface
meshes have no merged ring builder. `tools/gfx/ring_lib/cell.mjs` builds the
cost fixture from an empty surface cell. `tools/gen_cityx.mjs` retains the
fixed CITYX bounds and 5100 m road emission; it is not an exposed ring-square
adapter. R2d cannot supply those surfaces by extending ownership alone without
forking code owned by XB8c1.

The 6 km seam also lacks the required upstream height/tolerance fields: R1d's
committed ports contain 2D points, source IDs and direction, without endpoint
heights or recorded matching tolerances. Owner **R1d** must provide those fields
before R2d can certify reciprocal obligations. No seam PASS is claimed here.

## Resume contract

`--check` and `--resume` reject this stopped checkpoint: no complete inventory
or completed cells exist. Re-run the owner task after a shared full-square
builder and the R1d seam contract are available. Do not promote the synthetic
fixture to a generated cell, treat schema validity as surface completeness,
or substitute this fixture's costs for the 262 by 5 profile ledger.

See [R2d_REPORT.md](../R2d_REPORT.md) for the final gates and evidence.
