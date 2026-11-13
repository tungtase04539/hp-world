# RSEAM: seam heights at the 6 km ring A/B boundary

`hp.ring.seam-heights/1` is an offline sidecar schema. It never changes the
SHA-pinned R1 `seams.json` inventories. The generator is
`tools/data/ring_seam_heights.mjs`; its only surface and terrain implementation
is [RSURF](RSURF.md), through `ringTerrain`, `ringSurfaceCell`,
`sampleSurfaceY`, `portSurfaceKind`, and `RING_SEAM_TOLERANCE`.

RSEAMR retains `base` as the informational box snapshot id
`8ffd1e1cf20de73f65fb31c9b4d06b979d57098d` (box snapshot id, not a noibo commit),
containing RSURFR and its RSURFRFU timing correction. The generator needs no
Git history. It computes SHA-256 from the working-tree `surface.mjs` bytes and
checks it against the committed sidecars' `sources.surfaceSha256` and every
non-null `cells[key].surfaceSha256`. A mismatch fails before building cells with
a `regenerate sidecars` message. The current computed source SHA-256 is
`b3e9032b954a1adb9d8ea824cb323b182ff6f8bccabb975ee7dfd8be5289ac34`.
The earlier NW/SW reject ports now have two-sided real surface heights; NW
`seam:00087504a170b1f6ac264595` is an R0 alley despite its graph source.
See [the report](../RSEAM_REPORT.md) for the precondition and full-run evidence.
Ring O0 remains OFF.

## Selection and roles

`ringBPorts(seams,sectors,ownedKeysByQuadrant)` takes the four parsed R1 seams
objects, the R0 sectors object, and four arrays of R1 `ownedKeys`. It keeps every
port with `toQuadrant === 'ringB'`, from `ports[]` in NE and `crossings[]`
elsewhere. IDs are unique within each quadrant; the quadrant plus ID identifies
a record. Counts are NW 252, NE 208, SW 166, SE 324, total 950.

OWN means `ring === 'B' && world !== 'out' && rMin > 6000`. The quadrant of
an OWN key uses the signs of its integer x/z indices. A side is `r2:<q>` for
OWN, otherwise `r1:<q>` if the key appears in that quadrant's R1 inventory,
otherwise `none`. R1 lookup uses all four inventories. OWN may be `fromKey`
in SW, so the tool checks both directions. R2 owners are `R2a` NW, `R2b` NE,
`R2c` SW, `R2d` SE.

FACING means either side is OWN: NW 142, NE 120, SW 116, SE 180, total 558.
The other 392 ports describe R1 radial crossings or R1 pairs and remain in the
output. All 950 ports reference 152 distinct cells. The 558 FACING ports have
layer 0 and no bridge flag. The two bridge flags among the remaining ports
still select deck sampling.

## Building and sampling

`buildSeamHeights({quadrants,out,ports,workers,resume,csv})` returns sidecars,
host entries, timings, and a cache fingerprint. `out` is required. Quadrants
default to all four, workers to one; `ports` may be an array of complete IDs or
a CLI-style string. A string matches complete known IDs because IDs themselves
can contain commas. Unknown IDs and invalid quadrants/workers are errors.

Every needed cell with a known role is built once per independent run using
`ringSurfaceCell({key,terrain,ringData,haloM:60})`, with the shared
`ringTerrain({ringData})` and complete committed R0 inputs. There is no quadrant
or ring-radius filter. Only surface cells are built, without building rows,
props, kit generation, or an Overture CSV. `csv` is accepted for the CLI/API
contract and is unused by this RSURF API.

Each side's ray point is clamped 0.02 m inside that cell's square. The sample
kind is always `portSurfaceKind(port)` from RSURF's R0 classification, never
inferred from `port.source`. The shared `sampleSurfaceY(cell,x,z,{kind})`
selects the authored road, alley or deck surface. For alley distance diagnostics
the retained sampler view selects the existing concrete triangles
(`ground.aFac.z === 0`, excluding the first 3600 terrain vertices); it creates
no geometry and does not sample the underlying field or kerbs. RSURF
supplies the top-most vertical hit. Its surface cells represent ground roads
and supported decks, not arbitrary stacked road layers; unsupported cells
remain explicit missing surfaces.

`dxz` is the minimum horizontal distance from the original seam point to a
triangle of the selected class, including projected triangle interiors and
edges. It is null if the class has no triangles. `yTerrain` uses the shared
terrain height at the original point. A missing ray hit records
`terrain-fallback` (or `none` if no finite height exists), never a manufactured
road hit. An unbuilt/unknown-role side records null measurements and `none`.

If either side has `ySource` of `terrain-fallback` or `none`, or either `dxz`
is null, `dy` is null and `ok` is false. Each side's raw y/dxz and the port's
`yTerrain` remain available as diagnostics (rounded only for serialization).
Finite terrain heights never count as seam heights. `validateSidecar` rejects
a forged finite dy for those pairs, ok with null dy on a gated pair, and an
endpoint distance above endpointM on any ok port.
It also checks that each non-null cell source pin agrees with
`sources.surfaceSha256`.

A port **has a height** only when dy is finite, both sides have ySource in
`road|alley|deck`, both dxz are finite and at most endpointM, and dy is at most
heightM. The CLI precondition summary, probe evidence and first coverage test
all use this definition. `hasSeamHeight(port,tolerance)` exposes it to callers.

For two distinct built cells, comparable `dy = abs(yA-yB)` must be within the exported
`heightM`, and both `dxz` must be within `endpointM`. A missing/fallback surface
on any FACING port is also a host entry. Rounded dy must still fit the same
tolerance. The exact tolerance numbers are retained, without rounding or local
overrides:

- `endpointM = 1/20 + 0.1 = 0.15000000000000002` m.
- `heightM = 0.03 + 2**(floor(log2(10900))-23) = 0.0309765625` m.
- Source: `tools/gfx/ring_lib/surface.mjs#RING_SEAM_TOLERANCE`.

Host entries carry ID, quadrant, edgeId, keys, dy, dxz and owner. Missing or
discontinuous shared surfaces belong to `RSURF`; a seam point outside its
declared cell by more than endpointM belongs to its `R1a`–`R1d` inventory
owner. No gate failure admits content.

## Sidecar and cache format

Each accepted `<q>.json` contains:

- `schema`, `quadrant`, `base`: schema version, quadrant, informational box
  snapshot id, not a noibo commit. The `base` field remains byte-identical.
- `sources`: relative seams path, raw seams SHA (equal to the R1 sector
  inventory), raw sectors SHA, and raw working-tree surface.mjs SHA.
- `tolerance`: the two unchanged exported numbers and their source anchor.
- `counts`: ringB, facing, gated (two distinct built cells), pass, host.
- `cells[key]`: role and the SHA-256 of the working-tree `surface.mjs` used to build that
  cell (null for an unsupported/unbuilt surface). This is source provenance.
- `ports[id]`: edgeId, original source, seam kind (`cell`/`radial`), layer,
  bridge, point, facing, r2Owner, `a` fromKey, `b` toKey (null only for the same
  key), yTerrain, dy (null without two comparable real surface sides), and ok.
- Each side has key, role, y, ySource (`road`, `alley`, `deck`,
  `terrain-fallback`, `none`), and dxz. `host` contains that quadrant's failures.

SW source ports do not provide edgeId; its stable diagnostic value is
`source:roadId:piece`. Other original edgeId values are preserved. Missing
seam kind is inferred from the presence of radius. Measurements and point
coordinates are rounded to 0.001; provenance and tolerance remain exact.
Object keys are sorted with binary string order, JSON has one LF, and each
sidecar is at most 1 MiB. No timestamp or host path is serialized.

`surfaceCellSha256(cell)` hashes UTF-8 compact JSON with all object keys
recursively sorted in binary string order, preserving arrays, with no final
LF. A cached cell has the same unmodified meshes/metadata as RSURF returned;
diagnostic timings are excluded from this digest. Cache paths are
`out/cache/<fingerprint>/<key>.json`. The fingerprint includes the box snapshot id,
all four R1 source inventories, sectors/surface hashes, all four terrain R0
logical hashes, the local surface/tool import closure, import-map Three.js,
and the 60 m halo. `--resume` accepts only that fingerprint plus a verified
cell digest. Each independent `out` directory has its own cache.

## Commands and consumption

```sh
node tools/data/ring_seam_heights.mjs --out "$OUT/scratch/first" --workers 2
node tools/data/ring_seam_heights.mjs --out "$OUT/scratch/again" --workers 2
node tools/data/ring_seam_heights.mjs --check "$OUT/scratch/first" "$OUT/scratch/again"
node tools/data/ring_seam_heights.mjs --out "$OUT/scratch/first" --quadrant sw --resume
```

`--ports 'complete-id,complete-id'` selects a diagnostic subset. `--check A B`
requires all four files, exact byte equality, correct schema and counts,
current provenance and tolerance, and the complete expected IDs; a partial
probe cannot produce `RING_SEAM_DET: PASS <sha>`. Its digest covers each
quadrant name plus LF and the sidecar bytes in NW/NE/SW/SE order. Generation
prints `RING_SEAM_GATE: PASS <pass>/<gated> host=0` only without host entries;
host failures exit 1 and remain in the scratch output.

R2aR–R2dR/R1e must first verify provenance and `host:[]`. In particular,
`cells[OWNkey].surfaceSha256` must equal the computed SHA-256 of their working-tree
`surface.mjs`; `sources.surfaceSha256` must agree. The informational `base` field
requires no Git lookup. Rebuild the OWN cell through
RSURF with the identical complete inputs and halo, classify the port with
`portSurfaceKind`, and sample the same inward point. Preserve side direction:
`a` always represents `fromKey`, `b` always represents `toKey`. Compare the
consumer's own RSURF y with the sidecar side whose key equals that OWN key
(`a.y` or `b.y`), within heightM, with dxz within endpointM. SW OWN can be on
either side. The opposite R1 side is then connected through the sidecar's
already-gated dy. A cache cell-content digest from `surfaceCellSha256(cell)`
is separate from this source pin. Do not consume a terrain fallback as a road
or a sidecar built with another surface source. Sidecars are offline inputs only;
there are no js/server importers or runtime/Pages shipping changes.
