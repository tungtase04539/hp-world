# CITYX GFX2 data contract — hp.gfx.cityx/1

This is the offline XB8b1F contract. Read `docs/XB8b1F_REPORT.md` for the
measured acceptance status; a successful generator alone is not approval to
publish a dataset. XB8b2 owns the eventual `content/cityx/gfx2/` data commit and
runtime adapter. XB8c1 consumes the costs and decoded buffers. Neither task
needs to edit this generator to supply a new region or decode its output.
E6/E7 remain cancelled/folded; `XB8_E6_HANDOFF.json` is the ownership record.
The current dataset is a scratch product, never a committed content payload.

## Reproduce and validate

Run from the repository root with Node 24 and the existing dependencies. No
browser, network or package installation is needed. Use the licensed attached
CSV, whose SHA-256 is
`83afe6992b938fa3234c1dce61eabf1274d7e52792be242fc70cc5359b1a7d92`.

```sh
node --max-old-space-size=1536 tools/gen_cityx.mjs \
  --csv /work/attach/XB8b1-in/data/ov_cityx.csv --out /work/xb8b1f-legacy
node --max-old-space-size=1536 tools/gen_cityx.mjs \
  --csv /work/attach/XB8b1-in/data/ov_cityx.csv --gfx2 --out /work/xb8b1-a
node --max-old-space-size=1536 tools/gen_cityx.mjs \
  --csv /work/attach/XB8b1-in/data/ov_cityx.csv --gfx2 --out /work/xb8b1-b
node tools/qa/gfx/cityx_inventory.mjs --dir /work/xb8b1-a \
  --compare /work/xb8b1-b --out /work/evidence/xb8b1f/inventory.json
node --max-old-space-size=1536 tools/qa/gfx/cityx_validate.mjs \
  --dir /work/xb8b1-a --legacy /work/xb8b1f-legacy \
  --csv /work/attach/XB8b1-in/data/ov_cityx.csv \
  --out /work/evidence/xb8b1f/validation.json
node --import ./tests/net/register.mjs --test --test-concurrency=1 \
  tests/gfx_xb8b1_*.test.mjs
```

A/B must use empty, distinct output directories. The generator writes a
manifest even when the final 60 MiB gate fails, then exits nonzero; inspect
per-cell sizes, do not publish that directory. A triangulation or non-finite
geometry failure is collected with its ID, cell, input and profile in
`failures.json`. `build-audit.json` contains accepted record counts and every
exact-duplicate boundary workaround. It has no clock, host path or randomness.
`cityx_inventory` hashes every regular file, including FULL files, catalogue,
manifest and build audit. Never compare only the 104 main filenames.

Default generation has no `kit` or `gfx2` object and no `--legacy` switch. Its
104 cell gzip files remain byte-identical to the snapshot. The inherited
manifest `sources.rbSha256` discrepancy is documented in the report; consumers
must not mistake cell equality for whole-manifest equality.

## Ownership and inputs

Coordinates are metres, east +X and south +Z, with the Opera House origin
106.68182° E, 20.85750° N. Projection is
`x=(lon-106.68182)*111320*cos(20.85750*pi/180)` and
`z=-(lat-20.85750)*110574`. Tile width is 450 m; bounds are X -2250..4050,
Z -900..3150. The core owns r<1600. The existing RB identity owns the band
through 1750; Overture owns r>1750. Classification is XB1 `prepare/classify`,
with named render styles (`legacyRS` for RB), followed by global assignment
including the complete 60 m neighbourhood, `variantOf`, `layout`, XB2 LOD1
T3/T1 and LOD2 T1. The raw UUID is supplied to source-specific classification
rules (including the existing mall UUID); stable geometry IDs are retained
for assignment, variation, ordering and output. No classifier API is patched.

The source collection stage records UUID and original WKT hash when accepting
a raw CSV row, before road clipping. It does not guess identity from proximity.
Each accepted Overture ID is
`cx:<uuid>:<source-projected-ring-sha256[0:16]>:<accepted-ring-sha256[0:16]>`.
The source ring is projected/rounded to centimetres in original order. The
accepted footprint is the exact legacy collision ring. Tagged height/floors
win over inferred values; `layout` storeys are adjusted to retain the eave.
RB `fadeIndex` is the original global index +1. Non-core fade indices start
after 44056 and are assigned by stable ID order. They are never tile-local.

The shared raw inputs are `tools/data/cityx_osm.mjs`, `js/mapdata.js`,
`js/buildings_real.js`, terrain, roadnet/road marks/sidewalk APIs, type rules,
kit JSON/variants/paints, the material catalogue and XB5 `STREET_RULES`.
Business/name/operator tags are not serialized. Output tags contain only
class, subtype and building category. The validator independently reparses raw
CSV WKT/UUID/height/floors, decodes RB, regenerates road triangles from raw road
arrays through the owner roadnet API, and compares protected legacy data.

The sole owner-file repair is the failure-only triangulation retry in
`js/gfx/kits/assemble.js`: inclusive ear-boundary testing after the original
algorithm fails. Existing successful geometry hashes are unchanged. An exact
repeated boundary vertex is a separate zero-length wall-frame problem; six
source records require an explicitly listed geometry-only duplicate removal.
Source/collision rings and source tags/heights/floors remain unchanged.

## Region API

```js
import {buildCityxGfx, planCityx, CITYX_REGION}
  from './tools/gfx/cityx_build.mjs';

const region = {
  ...CITYX_REGION,
  tile: 450,
  bounds: {minX: -2250, maxX: 4050, minZ: -900, maxZ: 3150},
  coreRadius: 1600,
  bandRadius: 1750,
  owns: ([x,z], record) => /* boolean */ true,
  ownership: record => /* core | rb-band | cityx | caller region */ 'cityx',
  landuseAt: (x,z,record) => null,
  waterAt: (x,z) => false,
  roadEmission: ({roads,alleys,areas,region}) => ({roads,alleys,areas,cells})
};
const plan = await planCityx({region, rows, roads, alleys, areas});
const manifest = await buildCityxGfx({region, rows, outDir: scratchDir});
```

Callbacks are invoked, not placeholders. Default land use maps actual CITYX
area kinds to `green`, `brownfield` and `parking`, and water uses terrain water.
Emitted roads are used for frontage context; emitted `cells` are actual legacy
mesh/collision containers passed into the writer. A synthetic-region test
checks both classification context and byte-exact emitted road output. Future
ring tools can supply their own cells/height geometry and source records,
without editing `gen_cityx.mjs`. CITYX collection may also be supplied via
`collected`, containing `tiles`, source records, the terrain/detail context,
front allocation, `groundAt` and packing/prop helpers. `baseCells` or
`region.cells` is the explicit non-CITYX file-writer input.

Without `outDir`, `buildCityxGfx` returns a plan, card catalogue, diagnostics,
context and optional actual geometry. `planCityx` disables geometry and removes
output paths. Input order is canonicalized before XB1 assignment. The public
planning result keeps complete layout/variant parameters for diagnostic use;
wire cells omit recomputable copies.

## Manifest and files

`manifest.json` has `schema: "hp.gfx.cityx/1"`, `region`, `sources`, `tiles`,
`histograms`, `e6`, `sharedCards`, `diagnostics`, `sidecars` and `legacyKeys`.
A tile contains `key`, integer `x/z`, `file`, gzip `sha256`, `downloadBytes`,
four `tierCosts` ordered T0,T1,T2,T3, and all five `profileCosts` keys
T3,T2,T2M,T1,T0. Optional FULL fields are `fullFile`, `fullSha256`, `fullBytes`.
A FULL file exists only if the actual T3 and T1 entries differ. A missing FULL
file means T3 uses the same decoded entries as T1.

`sources` records CSV bytes, the committed legacy manifest, and SHA-256 of the
builder, schema, generator, detail context and repaired assembler. Tool hashes
are captured before the long cell pass. The card catalogue also carries its
owner source hashes. Hashes are content hashes, not Git ancestry assertions.
`diagnostics` carries family/render-style histograms, assignment results,
card coverage, per-cell deterministic cuts and exact footprint-workaround IDs.
A diagnostic value is not a validator pass flag.

Final XB8b1F source SHA-256 values (raw bytes; generator is LF):

| Source | SHA-256 |
| --- | --- |
| `js/gfx/kits/assemble.js` | `fd4110653ae3cfc7a642d78eae04169beb9a06227e8d47a7882425ec27135374` |
| `tools/gen_cityx.mjs` | `6435a2dd7b29e1df4f35f4e00e1f64c0d5fabe981c3d19f57b7e28ced92ffb89` |
| `tools/cityx_detail.mjs` | `b8bf49f230c7d1deda6a57d57aa5d72d61a48908cd92c177907d8efdfa9bdfb1` |
| `tools/gfx/cityx_build.mjs` | `168d02c276e58797d3063db8be3cc641f23273b8f8ec29910aba80d97b825f3b` |
| `tools/gfx/cityx_schema.mjs` | `a4d85d8a7fd226b90927ab400e78de1c8422f0a3d69273c3b04b72f544ab4014` |

`cards.json.gz` contains the complete `hp.gfx.kitcards/1` catalogue and a
`runtime` projection. The catalogue remains unpublished: the exact owner
full/lite planned texture-memory numbers and failed density/bake gate are
preserved as diagnostics. `runtime.mode` is `procedural-fallback`; its ten
shared RGBA array-texture sets are actual owner `fallbackPixels` results,
serialized once, with key/set/layer addresses. Geometry uses those same
addresses. Full card bake/publication is a separate HOST operation; these
fallback textures do not claim the published artwork/density gate passed.

Each decoded cell retains `key,x,z,buildings,props,junctions,meshes,fronts,
alleys,nav` and adds `kit`. `buildings` remains the six-field legacy collision
tuple `[footprint,height,code,wall,roof,seed16]`. `props` remains
`[x,z,kind,yaw]`. Front tuples are `[edge,sourceRoad,roadClass,distance,sign]`.
Road, sidewalk, junction, alley/nav and mall buffers remain byte-preserved.
Only the first 900 regular ground quads change; the appended authored ground
surfaces remain intact. New counted signage/awnings uses `meshes.fronts`.
The replaced legacy building render mesh is not submitted. Its night arrays
are retained in `kit.legacyNight`; cells containing RB also retain the entire
old building mesh in `kit.legacyBand` as an archive, not a second draw.

`kit.plan` records stable/source IDs and hashes, `src`, ownership,
`sourceExact`, optional tagged height/floors, exact height/floors/eave,
`buildingIndex` into the preserved collision array, geometric context,
classification family/kit/sub/rule, named `legacy` style/code, global
`fadeIndex`, `variant:{k,seed,ctx}`, and `retainedLod`. The footprint is read
from `buildings[buildingIndex][0]`; the original uncut source ring is verified
by the raw CSV hash rather than downloaded twice. Reconstruct parameters with
`variantOf(pinnedVariants[kit],seed,k,ctx)` and layout with the pinned kit/API.

`kit.lod1` and `kit.lod2` have `{profile:'T1',entries}`. FULL has
`{lod1:{profile:'T3',entries,levelById}}`. Entries contain a merged material/cell
`id`, member building `ids`, actual `tris/bytes`, and `chunks`. A chunk retains
owner material/pool/kind/card metadata, bounding box, typed attributes and
indices. The chunk `bytes` count is actual vertex/index bytes; face-table
texture bytes are separately measured in profile costs.

The download cut ranks records within each cell by landmark status, height
>=30 m, main-road frontage <=12 m, any street frontage <=12 m, height,
frontage length, then road distance; stable ID breaks ties. It retains
`ceil(cellRecordCount / 256)` LOD1 records, with zero for an empty cell,
and uses the actual LOD2 shell for other buildings. Per-cell rounding makes
the measured share differ from the nominal 1/256 quota; the final report
and `diagnostics.geometryCuts` record exact counts. Every accepted record is
still built at all three required LODs before the cut. This is a substantial
detail reduction, not an artwork quality acceptance. `levelById` selects level
1 for retained IDs; default is 2.
A common LOD2 batch is shared by T0/T1/T3; selected LOD1 chunks are added for
higher profiles. The kit fade identity hides the selected buildings' LOD2
faces. Costs conservatively charge all submitted triangles, including hidden
faces. Downstream must preserve this selection or it will double-render.

## Wire packing and decoder

Use `decodeCityxDocument` and `decodeCityxBuffer` from
`tools/gfx/cityx_schema.mjs` in Node. The schema module is a Node tool; a browser
adapter owns the same small inverse operation and must not import Node fs.

```js
const mainDoc = JSON.parse(gunzipSync(mainBytes));
const cell = decodeCityxDocument(mainDoc);
const full = fullBytes
  ? decodeCityxDocument(JSON.parse(gunzipSync(fullBytes)), mainDoc)
  : {lod1: {...cell.kit.lod1, profile: 'T3'}};
const positions = decodeCityxBuffer(cell.kit.lod2.entries[0].chunks[0].positions);
```

A packed document has `encoding:'hp.gfx.cityx.pack/1'`, `base`, `data`,
`buffers`, `faces` and `entries`. Main `base` has zero dictionary lengths
(an absent `entries` count means zero). FULL `base` is the
exact dictionary lengths of its main file. `{$buffer:i}` references a typed
buffer, `{$faces:i}` a card-face table and `{$entry:i}` a complete LOD entry.
An entry contains normal nested buffer/face references and is shared between
LOD1, LOD2 and FULL when equal. FULL indices address the
concatenation of main dictionaries and FULL-only rows. References replace
whole values and have exactly one key. No cycles, external paths or implicit
network lookup are allowed. Equal T3/T1 typed arrays are stored once.

A buffer row is `{type,size,data,codec:'xor-shuffle/1'}`. `type` is an allowed
JS typed-array name, `size` is the tuple width and `data` is base64. Before
base64, bytes are grouped by component byte position and XOR-delta encoded
against the previous tuple. For component width `w`, element count `n`, tuple
width `s`, original bytes `a`, packed bytes are:

```text
packed[k*n+i] = a[i*w+k] XOR (i >= s ? a[(i-s)*w+k] : 0)
```

Decode in increasing `i`, using already restored bytes at `i-s`. This is
lossless, including Float32 signed zero. Endianness is the normal little-endian
asset format. After unpacking, buffer objects have only `type,size,data` and
contain the original bytes. `decodeCityxBuffer` copies those bytes into an
aligned array and checks tuple alignment. Attribute widths are positions/
normals/colors/tint 3, UV 2, facade/night/glow/metric/rect 4, and index/material/
encoded-building/window-seed 1. Every index must address an existing vertex.

Card faces keep only shader-consumed fields: metric/depth, window/display
`fullRect,hash,floor,bay,night,glow,tint,fx,depth`, patch
`rect,bank,layer,repeat,wet,surface,lum`, and material
`fullRect,albedo,metal,wet,rough,surface`. Tool-only vertices, local frames,
keys and redundant clipped rectangles are removed. Bank/layer addresses are
validated against the actual shared texture sets; face and material indices
are validated against their tables. Global card keys retain exact semantic
coverage, including plain walls, in the catalogue.

## E6 mapping and measurements

Relief uses deterministic 2-D value noise at 240,120,60 m wavelengths. The
weights are .15,.25,.60; the gain responds to `GFX2_RELIEF.broadAmplitude`
(default 3, retune range 2.6–3.4), clamped by maxRise 4.8. Both outer bounds
and r=1849 seam use `fade=60`. The 22 value denotes maximum percent slope,
not a fade distance. Water, occupied ground and road masks remain active.
Render and `groundAt` use the same 15 m grid and diagonal. Ground carries a
15 mm visual lift; `kit.propGround` is the measured contact height.

The avenue correction records every lowered/impossible vertex and maximum
lowering, never silently truncates a correction over 0.1 m. The validator
reports both penetration failures and strict 20–30 mm gap failures at 0.5 m
samples, including cells 3,-1 and 4,-1. The strict failure count owns the gate.
The fit uses the emitted `roads` and `roadsBand` surfaces, including the band
lift. Rejected nearby fits disclose the nearest required correction, signed
`lower` (negative means raising), the 0.1 m per-vertex limit, and whether the
water-bank mask prevents a fit. Rejections are counted once per grid vertex;
they do not exempt a sample from the strict gap gate.

All dry land vertices of height >=0.5 use grass kind; per-vertex colour/cover
ramps replace the old whole-quad choice. There is no extra shader or draw.
The validator counts four-neighbour switches, colour-channel steps and all
15 m slopes, and separately discloses inherited water-bank slopes.
Land roughness excludes an edge with a water endpoint or an endpoint below
0.5 m, as authorized by XB8b1FFU. `bankEdges` and `bankSlopeFailures` retain
those measurements, `allSlopeFailures` counts every edge, and
`relief.literalAllEdgePass` preserves the original all-edge result. Six relief
patches must retain range 3.6–4.0 m and RMS slope 5–6%.

Awning eligibility is shophouse front + street/alley distance <=12 m + wall
span >=3 m, ranked by stable ID and XB5 class/ground-use/family density.
Signs are allocated by stable ID with caps **per artwork variant** of 4/cell,
8/every sliding 2x2 and 55 m same-variant spacing; there are 20 variants.
This is the inherited sign-system meaning (a global cap of 4/cell could not
produce 3,676 signs). The total gate is ±12% of 3,676. Plain walls carry no
unallocated lettering. Overture style/code checks are separate from the RB
band, whose source identity remains preserved. The six allowed Overture codes
are 0,2,3,5,6,7; style decisions use names, never numeric enum coincidences.

T0 prop selection applies existing `cityxLodRecords` first, then per-kind
stride 4 at 4,2 and stride 8 at 5,5. Other profiles retain the normal filters.
Actual selected prop geometry and actual merged kit buffers are charged for
T3,T2,T2M,T1,T0. `geometryBytes` includes vertex/index and prop-instance bytes;
`faceBytes` is the allocated RGBA Float32 face-table texture; `bytes` is their
sum. `residentBytes` adds actual shared card pixels. `transientBytes` charges
an additional geometry/face-table copy. Dataset totals count the shared card
textures once, not 104 times. The report also lists planned full/lite catalogue
costs, which are not the resident fallback texture allocation.

The validator invokes unchanged `cityxSelect`/`cityxBudget` limits for each
isolated cell, checks all 336 adjacent T0 pairs against 80,000 triangles,
and checks the complete gzip set against 60 MiB. BUDGET/SHARES and runtime
limits are never enlarged. `measurementCoverage` is true only if actual
source, decoded geometry, policy, terrain, preservation and budget checks pass.
Unmeasured input or a failed predicate makes exit status nonzero.

## Traffic provenance and handoff

`tools/gen_cityx.mjs` is in `tools/gen_cityx_traffic.mjs` SOURCE_FILES.
`tools/cityx_detail.mjs` and `js/gfx/kits/assemble.js` are not. After **any later
edit to any SOURCE_FILES entry**, regenerate the traffic sidecar outside the
repository, inspect its inflated diff, then use the traffic validator/tests:

```sh
node tools/gen_cityx_traffic.mjs --out /work/scratch/traffic.json.gz
node --import ./tests/net/register.mjs --test --test-concurrency=1 \
  tests/cityx_traffic_data.test.mjs
```

For this fix round only `content/cityx/traffic.json.gz` may change: the allowed
diff is the generator LF source hash and pure derivatives of that hash. Road,
collision and behavioural data must not change. The report records the exact
inflated diff. Subsequent generator edits invalidate that pin again.

XB8b2 must retain source identities, collision data, profile selection,
archive-versus-render distinction, card addresses and the common/FULL buffer
references. It owns runtime hooks and the single future GFX2 data commit,
after the external release gates. XB8c1 can import the Node decoder and rerun
`cityx_validate --dir ... --legacy ... --csv ...`; it must use measured actual
costs and disclose unpublished card artwork. HOST owns real GPU/render/phone
review and full card bake. No Node result here asserts those external gates.

Runtime cards are the **327,680-byte procedural fallback**. Before approving
these data, **XB8b2/host must require real-GPU phone and PC shots**, at both
**day 10:00 and night 21:00**, of **a shophouse street and the avenue**. That is
eight required scene/device/time combinations. Offline geometry and fallback
texture measurements do not provide visual approval.
