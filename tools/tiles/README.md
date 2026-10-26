# Detail tiles HPDT v1 (EXP-DATA)

No runtime integration or deployment is part of this package. Keep branch `d-exp-data`
separate until the owner schedules the post-demo merge. Never write generated data
into the code checkout. The existing D13b source snapshot is sufficient offline.

```powershell
node tools/tiles/fetch_malls.mjs C:/Users/Admin/hp-world-work/exp/out/osm_malls.json
python tools/tiles/prepare.py --source C:/Users/Admin/hp-world-work/phaseD/horizon-source --out C:/Users/Admin/hp-world-work/exp/out/source
node tools/tiles/build.mjs --osm C:/Users/Admin/hp-world/tools --source C:/Users/Admin/hp-world-work/exp/out/source --out C:/Users/Admin/hp-world-work/exp/out/detail-v1 --supplement C:/Users/Admin/hp-world-work/exp/out/osm_malls.json
node tools/tiles/validate.mjs C:/Users/Admin/hp-world-work/exp/out/detail-v1
node --test tests/tiles.test.mjs
```

Python conversion requires existing DuckDB, Shapely and Pillow. Building and
validating use Node built-ins and existing repository modules only. No browser,
GPU, API key, or account is required. The optional fetch step uses Overpass; all
build/validation commands run offline. Preparation does not download data.
Use a fresh output directory for a different extent; stale files are not deleted.

## Format and engine handoff

Browser compatibility: HPDT v1 codec `1` is Brotli, codec `2` is gzip (both
lossless). Chrome versions without Brotli DecompressionStream can consume a
derived gzip catalogue using `node tools/tiles/transcode.mjs SOURCE NEW_TARGET`.
This verifies source hashes and regenerates index/hash/manifest totals; the source
and license remain unchanged. Never mix the new payloads with the old index.

`tiles/index.json` is the contract's direct object keyed by `tx_tz`. Entries contain
`bytes`, SHA-256 of the compressed file, nonempty `layers`, and `[minX,minZ,maxX,maxZ]`.
`tiles/manifest.json` holds version, source provenance/checksums, extent, unique
counts, replicated layer counts, bytes and limitations. `tiles/LICENSE.txt` must
accompany the data. Asset storage/pinning is deferred to integration; ASSETS_SHA is
unchanged. Do not publish only an index without its corresponding files/license.

`assets_tiles/<tx>_<tz>.bin` starts with 12 bytes: ASCII `HPDT`, little-endian uint16
version `1`, uint16 codec `1` (Brotli), uint32 decompressed UTF-8 JSON byte count.
The rest is lossless Brotli. `format.mjs` provides the reference encoder/decoder.
Decoder rejects incompatible headers, corrupt streams and output above 64 MiB.
No geometry coordinates are rounded or simplified. Coordinates are **global** game
metres, x east / z south, 250 m cells using floor (also for negative coordinates).
The browser worker needs a Brotli decoder or server content decoding appropriate
to this embedded payload; native `DecompressionStream('brotli')` is not assumed.

The decoded tile has `version`, `id`, `bbox`, and all ten layer arrays:

- `roads`: OSM ID, `pts`, class `c`, full road width `w`, per-side sidewalk `sw`,
  width source, lanes, bridge/layer and shared traffic metadata. `oneway=0` both,
  `1` follows point order, `2` opposes it. Never reverse points and retain `2`.
- `sidewalks`, `kerbs`: road ID, centerline `pts`, side ±1, inner/outer lateral
  offsets and rise in metres. These are descriptors, not meshes. Engine trims
  intersections and builds continuous strips, using shared xsection elevations.
- `junctions`: shared OSM-coordinate nodes, point and incident road IDs. An interior
  shape point only becomes a junction if more than one way shares it.
- `buildings`: polygon `p` (unclosed), `holes`, height, height source, kind, source.
  OSM wins duplicate centers; Overture parts retain separate IDs and holes.
  Source height 2–250 m wins, otherwise floors ×3.3, otherwise explicit inference.
  Conflicting ground-road footprints are rejected whole, never silently shifted.
- `landuse`: 25×25 row-major class samples per tile, origin and 10 m sample step;
  source resolution remains WorldCover **20 m**, year **2021**. Classes 80/90/95
  are water/wetland/mangrove; source class 0 is unknown.
- `water`: closed simple OSM water-way polygons (unclosed `p`). Full multipolygon
  relation assembly remains open; use cover classes for additional coverage.
- `trees`, `props`: deterministic seed, stable ID, center `at`, footprint radius,
  kind and parent road. Shared treePitLine/furnitureLine choose offsets. Reject
  collisions with ground roads, water/unknown cover and accepted footprints.
- `labels`: street names from OSM; retail buildings receive only the generic
  `Trung tâm thương mại`. No business names/logos/brand tags are copied.

Road/sidewalk/building features are replicated into intersecting grid cells using
bounding boxes; full geometry survives a seam. **Deduplicate `(layer,id)` while
resident and reference-count owners**; do not draw the same building twice.
Bounding-box replication deliberately overfetches diagonal features. Trees/props
and junctions own their point's floor cell. Never assume all coordinates lie inside
the tile bbox. Data includes the core to make connectivity auditable: the engine
must keep its existing 1,600 m core ownership and handoff/HLOD rules. This package
does not enlarge BUILD_RADIUS or certify rendering/performance.

## Quality limits

Named Nguyễn Văn Linh and Lê Hồng Phong OSM ways define a contiguous rectangular
extent together with the origin and a 400 m margin. The manifest records the exact
extent. Full named ways are used, not a hand-drawn shopping-center coordinate.
Widths reuse `street_fit.chooseWidths`, OSM width tags and `xsection`; no new pano
fit is inferred outside the evidence. Overture wall-ray width fitting is not run.
Building duplicate removal is conservative centroid containment, not a polygon
union. Whole-footprint rejection leaves gaps requiring later source correction.
No facade imagery, arbitrary branded signs or synthetic replacement buildings are
introduced. Node acceptance covers geometry/data invariants only; engine render,
collision handoff, traffic routing and GPU budgets remain EXP-ENGINE/C2 work.

## EXP-INT local integration (separate `d-expand` branch)

The real source output stays outside Git at
`C:/Users/Admin/hp-world-work/exp/out/detail-v1`. Prepare a **new** output root:

```powershell
node tools/tiles/integrate_data.mjs C:/Users/Admin/hp-world-work/exp/out/detail-v1 C:/Users/Admin/hp-world-work/exp/out/detail-int-v1
node tools/tiles/integration_check.mjs C:/Users/Admin/hp-world-work/exp/out/detail-int-v1 C:/Users/Admin/hp-world-work/exp/out/integration-final-check.json
```

`integrate_data` verifies source hashes, computes nearest ground-road frontage
against the global database (100 m search), and replicates identical `frontEdge`,
`street`, `frontSource` metadata with each building. It preserves footprints,
heights, IDs and all source/license files, regenerates compressed bytes/index
hashes/manifest sizes, and refuses an existing destination. The runtime consumes
this metadata before its compatibility fallback for older raw tiles.
Position-based facade variants use `stable:true`: neighbouring residency does not
change them; unlike the standalone facade selector this mode does not guarantee
that every adjacent lot has a distinct style.

Only after final QA permits browser/GPU use, serve the code and external payload:

```powershell
node tools/tiles/serve.mjs C:/Users/Admin/hp-world-work/exp/out/detail-int-v1 10420
```

This command starts a loopback Node HTTP server and **never opens a browser**.
`/tiles/index.json`, `/tiles/manifest.json`, `/tiles/LICENSE.txt` and
`/assets_tiles/<id>.bin` map to that output. App files map to this worktree;
private/source directories and dotfiles are refused. No ASSETS_SHA, remote asset
storage, deployment or production URL is changed. Browser acceptance is deferred
and described in `phaseD/exp/EXP_INT_REPORT.md`; default URLs leave tiles and all
three expansion landmarks off.

Tracked `tiles/index.json` is an empty placeholder required by the static resource
audit. The local server overrides it with the real external catalogue. Without
that mount, opting in retains core/HLOD and loads no detail-tile payload; the
three procedural landmarks still follow the tiles flag.
