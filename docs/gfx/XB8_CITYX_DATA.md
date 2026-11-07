# XB8b1 CITYX GFX2 data

**PARTIAL implementation; no validated dataset.** The preserved footprint in `tests/fixtures/gfx_xb8b1/xb2_failure.json` is rejected by XB2 rear-step triangulation in LOD1 T3/T1 and LOD2. The regression fixture documents the refusal. Full A/B generation and per-profile costs are unavailable. Descriptions below cover the intended schema and draft interfaces; consult `docs/XB8b1_REPORT.md` for limitations.

The draft offline format is `hp.gfx.cityx/1`. The opt-in generator writes
104 intermediate cells first and then attempts to add `kit`. A failed run
can therefore leave mixed intermediate files and a legacy manifest. Such a
directory must be rejected, not consumed. No files were written to `content/**`.

## Reproducer

From the repository root, with the supplied CSV available:

These are the acceptance commands, not successful dataset reproducers in this
revision. The first command fails at the owner API described below. Use a new
empty output directory; existing output is not a recovery checkpoint.

```sh
node --max-old-space-size=1536 tools/gen_cityx.mjs \
  --csv /work/attach/XB8b1-in/data/ov_cityx.csv --gfx2 --out /work/xb8b1-a
node --max-old-space-size=1536 tools/gen_cityx.mjs \
  --csv /work/attach/XB8b1-in/data/ov_cityx.csv --gfx2 --out /work/xb8b1-b
node tools/qa/gfx/cityx_inventory.mjs --dir /work/xb8b1-a \
  --compare /work/xb8b1-b --out /work/evidence/xb8b1/inventory.json
node tools/qa/gfx/cityx_validate.mjs --dir /work/xb8b1-a \
  --legacy /work/base/content/cityx \
  --csv /work/attach/XB8b1-in/data/ov_cityx.csv \
  --out /work/evidence/xb8b1/validation.json
```

`gen_cityx.mjs` without `--gfx2` is the legacy generator and has no GFX2
branch in its output. The GFX2 route is the only route that imports
`tools/gfx/cityx_build.mjs`.

## Region and ownership

`CITYX_REGION` in `tools/gfx/cityx_build.mjs` is the reusable region contract:

```js
{
  tile: 450,
  bounds: {minX: -2250, maxX: 4050, minZ: -900, maxZ: 3150},
  coreRadius: 1600,
  bandRadius: 1750,
  owns(point, record),
  ownership(record),
  roadEmission({roads, alleys}),
  waterAt(x, z),
  landuseAt(x, z)
}
```

The required ownership rule excludes `r < 1600`; the RB band through
1750 m remains core-owned and must appear once with its RB identity.
Overture belongs outside 1750 m and inside the bounds. These are intended
invariants, not a completed independent identity audit of the draft. A future
ring builder can pass another region object. The current `landuseAt` callback
returns null, and custom-region road emission is not integrated. The builder
has no import of the legacy generator; the direct fixture planner runs in Node.

## Input context and identity

`buildCityxGfx({region, rows, roads, alleys, areas, water, kits, materials,
streetRules})` accepts XB1 building records. If `rows` is omitted, the attached
CSV is joined to the existing CITYX cells through `loadCityx`. Every accepted
record is sorted by stable source ID and geometry hash before `prepare`,
`classify`, `assign`, `variantOf`, and `layout`. Assignment uses the XB1
60-metre neighbourhood relation; a reversed input array therefore produces the
same plan. The original source UUID is in `sourceId`, the normalized stable
record ID is in `id`, and the footprint hash is in
`sourceGeometrySha256`. Names are removed from the serialized GFX2 plan.
The draft joins by seed and proximity; its correctness across the full input
is unverified. It does not yet consume the generator's collected provenance.

Explicit source height and floor values remain in `height` and `floors`.
The required behavior is to fill only missing values with XB1 defaults.
`source`, `ownership`, `streetClass`, `frontDistance`, and the legacy render
projection are retained in the plan. RB fade indices remain in the core range;
non-core records start after the 44,056 core entries and never alias them.

## Cell and manifest schema

The intended manifest is an object with `schema`, `region`, `sources`, `tiles`,
`sidecars`, `histograms`, `e6`, and `diagnostics`. Each tile has:

```js
{
  key, x, z, file, sha256, downloadBytes,
  tierCosts: [T0, T1, T2, T3],
  profileCosts: {T3, T2, T2M, T1, T0},
  fullFile?, fullSha256?, fullBytes?
}
```

The 104 main files keep the legacy keys and tuple formats exactly:
`key`, `x`, `z`, `buildings`, `props`, `junctions`, `meshes`, `fronts`,
`alleys`, and `nav`. They add only `kit`. `kit.plan` contains source-safe
records, `kit.lod1` is the T1/LITE entry bank, `kit.lod2` is the T1
silhouette bank, and `kit.cardKeys` is the exact card-key set referenced by
the cell. Typed arrays are encoded as `{type, size, data}` little-endian
base64 buffers. Indices are triangles and `kitBld` contains the global
`4 * (fadeIndex) + lod` encoding used by XB2.

The required FULL shape, when T3 and T1 LOD1 differ, is
`<x>_<z>.full.json.gz` containing only
`{lod1:{profile:"T3",entries}}`. Equal arrays are stored once. Inventory
counts sidecars from the directory and never assumes a fixed 105-file total.
`tools/gfx/cityx_schema.mjs` implements partial structural/hash checks.
It does not fully decode/validate buffer values, bounds of indices, materials,
legacy tuples, cards or FULL payloads. The current writer also wraps FULL
entries differently from LITE entries. This schema is not an acceptance gate
until those gaps are resolved; the directory validator fails closed.

## Cards and variants

Card surfaces are planned with `planCards` over the same prepared records and
the supplied `content/gfx/materials.json`. A record's `cardKeys` are the
surface keys returned for its own layout; cell `cardKeys` is their sorted
union. A chunk may refer only to keys in that union. No browser-only citygen
module, atlas bake, or business name is imported by the builder.

The assignment result stores `k`, signature, forced status, and sampled
parameters. `variantOf(kit, variantSeed, k, ctx)` is the replay path. Layout
uses the original footprint and front edge, so the source footprint and
floor count remain independent audit fields. Family distribution is reported
separately from the render-style histogram; it is never corrected by
reclassifying records.

## Folded E6 mapping

The GFX2-only context in `tools/cityx_detail.mjs` carries broad amplitude
3 m, maximum rise 4.8 m, 24 m clearance, 60 m fade, and a 15 m triangulated
grid. `height` and `groundAt` share the same diagonal interpolation. Road
and footprint masks, water, bounds, and the 1849 m seam remain owners of
their contact datum. Avenue lowering is not implemented or measured in this draft.

The standalone awning helper limits eligibility to shophouse families and street or alley
fronts at most 12 m away. Stable ID ranking uses `STREET_RULES` class,
ground-use, and family density. Sign caps remain four per cell, eight in
each sliding two-by-two cell neighbourhood, with 55 m same-variant spacing.
The required plain-wall lettering suppression is not certified. GFX2 stride metadata is `4,2 -> 4`
and `5,5 -> 8`; legacy `cityx_policy.js` guards are not changed.

## Source pins and split ownership

The supplied CSV SHA-256 is
`83afe6992b938fa3234c1dce61eabf1274d7e52792be242fc70cc5359b1a7d92`.
The baseline legacy manifest records the input hashes for RB, CITYX OSM
roads/alleys/areas, and generator inputs. The draft GFX2 source block is
incomplete; final source/tool hashes are retained in the external evidence. The
E6 cancellation record is [XB8_E6_HANDOFF.json](XB8_E6_HANDOFF.json).
The committed RB pin and actual dispatch RB string digest differ even in the
pre-change baseline; this unresolved provenance mismatch is documented in
the report. Equal cell bytes do not certify manifest parity.

XB8b1 owns the offline projection, schema, inventory, validator, diagnostics,
and GFX2-only detail policy. XB8b2 owns the runtime consumer and the single
GFX2 data commit after Gate B. Full card bake/publication, HOST GPU tours,
and release pin changes remain outside this job.

## Incomplete predicates

The supplied generator branch has relief/awning/stride policy helpers, but its sign allocator still uses the unchanged legacy eligibility and density. XB5 awning policy is not wired into generated fronts. Contour kind continuity, bounded avenue lowering, actual stride filtering and complete legacy-plus-kit cost accounting are not implemented. `landuseAt` returns null. Source UUID joins include unresolved records; the full source/explicit-height oracle is not certified.

The validator deliberately fails with `measurementCoverage=false` for missing measurements. Earlier no-geometry/compact scratch runs and their historical green metadata-only validation are invalid for acceptance. Compact LOD substitution was removed; output requires actual XB2 T3/T1 LOD1 and LOD2 buffers. No owner API is repaired or bypassed. The manifest still lacks some required source pins and complete type/E6 statistics; schema validation is incomplete for decoded values, tuple/index/material references and sidecar shapes. FULL sidecar shape and profile accounting require owner follow-up before b2/c1 consumption.
