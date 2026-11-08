# AO1a report — deterministic offline module AO baker

Base is `1fc030da84c7b2108f24e9e25749c621183a5610`; dispatch facts are
`2e449e703866c0fb90c627f48a5693d15ca9bb0e`. The project primer,
`FACTS.md`, `ABI.md`, `CLAUDE.md` and the relevant `KNOWLEDGE.md`
sections were read before implementation. This report certifies the inert
offline baker only. It does not claim a runtime hook, a GPU link, a browser
result, a full catalogue, or Gate B approval.

## Deliverables and source pins

The attachment SHA256SUMS check passed all 6 inputs. Key pins are:

| Input or source | SHA-256 |
| --- | --- |
| attached ABI.md | a7d8bba74515fe3204819ac0e25133e0696672e076f18526b8e75eee450f0c06 |
| attached FACTS.md | cb8586dd247c7ecd4f7ac6f9ad316f122be9d9536ed70afeb201dca892109570 |
| attached representation.json | a284cb3712bd98955147ff9d65c699d3616a362bb68c473aa94bbe75c601c479 |
| attached ao1a_bake.test.mjs | 6d3a6a9ea4808f949ad97462ef7ba6bbbb35906ace884e3b8adab11bbe59d8bd |
| tools/gfx/bake_kit_ao.mjs | 3c18c43f29176c625f5d4bbcd14b34f4b5fe3fb3493e07406b4cba61b96d4688 |
| js/gfx/kits/ao_bvh.js | 1de0e28e0d0fd8d9eed584731955a9438c4ce0e556c701c003b645f6a653481e |
| js/gfx/kits/ao_geometry.js | 4b4ed393f3245ad937e9117a40a7afcba3a713d5fb5a7203f1ea2e92ae7c1c56 |
| js/gfx/kits/plan_core_data.js | a7ed51270058d1d3427bd6824cc8829aac0266dfe23889f648309e483106c243 |

The four implementation files are:

- `tools/gfx/bake_kit_ao.mjs`: callable/API and CLI baker, integer sampler,
  native worker partitioning, source-chain digest, comparison and sample CLI.
- `js/gfx/kits/ao_bvh.js`: project-owned immutable BVH and ray tracer.
- `js/gfx/kits/ao_geometry.js`: canonical geometry, real kit extraction,
  validation, placement and source-owned mapping.
- `js/gfx/kits/ao_sample_data.js`: generated inert default export.

The test and documentation files are `tests/gfx_ao1a_bake.test.mjs`,
`tests/fixtures/gfx_ao1a/portable.json`, `docs/gfx/AO1_ABI.md`,
this report, and the EOF-only AO1a knowledge section. No runtime module
imports the generated sample data. The generated JavaScript is 153,920 bytes,
SHA-256
`ba56a44aa6d80d47479a5ffeb0b68a3078d07f8402a605006ffb1f7501a38f1e`;
its canonical payload SHA-256 is
`d46a461ee9b50a536810a410eea98021f59a28a54e2f10222bd86bef256b8674`.

The measured kit geometry digest is
`4706ca8d06dd54e6a71f3dd4c1f0c819ac4f3dccf22be00f42416ed8e2d56ce0`.
The current noibo tree has no upstream `kitGeometry` field, so the baker
computes the promised static closure: literal imports rooted at
`lod0.js` and `cards.js`, excluding `plan.sources.xb1Files`, plus all
`content/gfx/kits/**` and JSON files in `content/gfx/shopfront/`. The
sorted `path:sha256` lines are hashed without a terminal newline. If the
upstream chain appears, the same closure is recomputed and equality with the
plan value is required; card source files must equal the complete plan source
set. Consumed source hashes and the plan identity are recorded in the generated
catalogue. AO, runtime, worker, flag and batch files are proven outside the
outgoing geometry closure. No upstream generator or data was modified.

The three generated T3 closed samples are exactly
`tube_old/loggia`, `fr_villa/arch_window`, and
`port_warehouse/DOCK`. Real extraction uses
`normalizeKit`, `expandModule`, `assembleBuilding` (including helper
expansion and caps), `primitiveFaces`, `triangulate`, and
`disjointFaces`. The engineering fixture routes are recorded in
`sampleInputs`: `door_upper` to loggia, `arch_window` to arch_window,
and `DOOR_BAY` to DOCK. The cleaned T3 receiver counts and opaque triangle
counts are respectively 12/22, 26/52 and 24/48. T1 has 1/6/24 receivers
and 2/12/48 opaque triangles. Source-labelled dimensions, opening reveals,
profile, closure/state, helper parts, cap pruning and ownership remain in
canonical metre-local frames. Rigid translations and yaw reuse the same
signature; profile/state/config, scale, dimensions, shape and normal changes
produce new identities. Other modules, building shell, streets and
time-of-day never become AO blockers. Transparent glass, unknown cutouts and
partial opacity are excluded conservatively with diagnostics; opaque geometry
may occlude and emissive receivers are neutral.

## Algorithm and ABI

The BVH uses stable centroid median splits, longest-centroid-axis selection
with X/Y/Z tie order, deterministic input triangle ties, at most four
triangles per leaf, owned immutable coordinates and a robust zero-direction
slab test. Rays are normalized to metres and use two-sided dominant-axis
sheared triangle tests. The closed hit interval is
`[epsilonM,maxDistanceM]`; degenerate and coplanar triangles reject without
NaNs, and equal distances select the lowest source triangle ID.

The production settings are engineering settings serialized in the result:
256 rays, 1 m maximum distance, `1e-5` m epsilon, seed 17 and 32-cell
charts. Each module/receiver/sample has an independent integer
FNV-style/xorshift32 stream. Cosine hemisphere sampling is rejection-disk
plus Malley lift and uses arithmetic and `sqrt` only. The origin is offset
along the receiver normal. AO bytes use the required safe-integer expression
`floor((255*(N-hits)+floor(N/2))/N)`. Worker count, task order, wall time,
RSS and stamps are absent from canonical data.

The explicit API is DOM/renderer/network independent:
`bakeKitAO({modules,kitGeometry,config,workers})`. The CLI accepts
`--sample-three --workers 1|2|4 --out <path> [--compare <dir>] [--check]`.
JavaScript output is an inert `export default`; JSON is canonical. The
validator binds payload, source, geometry, config, chart packing and neutral
gutters before mapping. The mapper matches cleaned source ownership, plane and
barycentric coordinates, preserves clipped source identity and sends unknown,
ambiguous, disabled and emit vertices to neutral values. It does not use
nearest-position matching and does not trace rays.

Both representation candidates remain callable and validated. The single
recorded decision is in `docs/gfx/AO1_ABI.md`:

`AO_REPRESENTATION: atlas-r8`

The packed atlas uses endpoint 32x32 face charts, one duplicated gutter
texel, neutral 255, row-major R8, no sRGB, no mips and numeric linear
filtering. It adds a normalized Uint16 vec2 attribute (four bytes per emitted
vertex), one numeric sampler and one R8 atlas. Vertex mode uses a normalized
Uint8 scalar (one byte per emitted vertex), no sampler and no atlas. Existing
vertex colors and canyon AO are independent.

## Packed representation measurement

The packed comparison used all three actual assembled T3 modules, 1,024
cosine rays, a 13x13 off-grid barycentric grid (169 points per cleaned
triangle), a two-sided independent brute-force reference, four edge samples
per edge, and two 96x80 depth-buffer software crops. Reference values were
unquantized hit ratios. The whole comparison took 66.708 s, with peak RSS
226,948 KiB. It was bounded so a workers=4 repeat completes well inside the
60-minute cap. Raw comparison data and PNG/crop evidence are in
`/work/evidence/ao1a/comparison/`.

The comparison API catalogues contain canonical geometry and explicit source
identity. The published CLI additionally records consumed hashes and occurrence
inputs. Complete API costs for all 3 samples together are:

| Representation | Canonical JSON raw/gzip B | Bake ms, workers=4 | Process peak RSS KiB |
| --- | ---: | ---: | ---: |
| vertex-u8 | 29,557 / 2,973 | 319.77 | 170,076 |
| atlas-r8 | 136,593 / 38,332 | 23,774.96 | 187,600 |

RSS is the process high-water mark at each stage. Per-module reference,
mapping and crop times were 9,952.92 / 12,714.04 / 19,676.49 ms for loggia /
arch_window / DOCK, with process peaks 187,600 / 199,444 / 226,948 KiB.

| Module | Vertex MAE / p95 / max | Atlas MAE / p95 / max | Receiver faces |
| --- | ---: | ---: | ---: |
| tube_old/loggia | 0.060794 / 0.233167 / 0.445123 | 0.006844 / 0.033294 / 0.103322 | 12 |
| fr_villa/arch_window | 0.115881 / 0.512762 / 0.998047 | 0.011096 / 0.036443 / 0.554313 | 26 |
| port_warehouse/DOCK | 0.040369 / 0.237897 / 1.000000 | 0.008862 / 0.040859 / 0.320242 | 24 |

| Module | Visible atlas MAE / p95 / max | All-seam atlas MAE / p95 / max | Visible shared-edge atlas MAE / p95 / max |
| --- | ---: | ---: | ---: |
| loggia | 0.004840 / 0.025809 / 0.103322 | 0.008768 / 0.041497 / 0.061869 | 0.013127 / 0.047507 / 0.061869 |
| arch_window | 0.003839 / 0.022276 / 0.217002 | 0.036128 / 0.449398 / 0.543079 | 0.008233 / 0.041444 / 0.058254 |
| DOCK | 0.007775 / 0.039323 / 0.181282 | 0.008217 / 0.042146 / 0.070133 | 0.011152 / 0.051368 / 0.061570 |

| Module | Visible vertex MAE / p95 / max | All-seam vertex MAE / p95 / max | Visible shared-edge vertex MAE / p95 / max |
| --- | ---: | ---: | ---: |
| loggia | 0.028117 / 0.172846 / 0.257030 | 0.033360 / 0.168029 / 0.445000 | 0.026748 / 0.141659 / 0.168029 |
| arch_window | 0.080288 / 0.429068 / 0.630764 | 0.094835 / 0.553757 / 0.762090 | 0.037158 / 0.175438 / 0.207076 |
| DOCK | 0.041413 / 0.260860 / 0.496094 | 0.026257 / 0.161445 / 0.417300 | 0.039504 / 0.228618 / 0.321314 |

Shared-edge error is the absolute difference between candidate and reference
AO jumps, with 28/53/80 visible pairs. Different face normals need not have equal
AO. All-seam rows include hidden boundary samples.

Packed chart+gutter payload versus vertex scalar payload is:

| Module | Vertex raw/gzip | Atlas chart+gutter raw/gzip | LOD0 emitted vertices | Vertex/atlas AO attribute bytes |
| --- | ---: | ---: | ---: | ---: |
| loggia | 48 / 54 | 13,872 / 5,638 | 261 | 261 / 1,044 |
| arch_window | 104 / 93 | 30,056 / 13,037 | 398 | 398 / 1,592 |
| DOCK | 96 / 69 | 27,744 / 9,842 | 330 | 330 / 1,320 |

Atlas wins the measured crease and visible-face errors despite its larger
numeric payload and attribute. The unresolved DOCK all-point maximum is
explained by an authored discontinuity: the platform front intersects each
rubber box by 0.01 m. Samples inside that overlap have AO 0 and transition
to the exposed platform; finite chart filtering smears the boundary. The
dedicated 0.1 mm boundary sweep records atlas maximum 0.536335 at
[1.6249, 0.2, 1.5] inside the overlap, while the outside sweep maximum is
0.190423. This demonstrates a hidden discontinuity consistent with the
historical .5019608 prototype outlier, without reproducing its historical
trigonometric sampler. It is not an approval threshold or a reason to invent
tessellation, albedo darkening or a quality claim. The arch seam maximum is
similarly a hidden trim intersection. The two visible crop maxima for DOCK
are 0.221338 and 0.154231.

All 6 software crops were inspected: four panels show brute reference,
vertex-u8, atlas-r8 and atlas absolute error. Vertex interpolation misses the
loggia recess gradient and arch trim creases; atlas errors concentrate near
boundaries. The exposed DOCK platform stays mostly neutral. These are AO-only
numerical crops, without albedo, scene lighting or a browser appearance claim.

The static T1 sampler audit expanded the actual material hooks and vendored
shader chunks. Core LOD0 uses 5 fragment samplers; the all-optional light,
cloud and weather case uses 11. Adding one atlas sampler gives 6 and 12,
leaving 10 and 4 of the 16-unit limit respectively. The audit is static and
does not claim a link or runtime result. A conservative card declaration
audit has 20 samplers, including four numeric banks; AO1aR/AO1bC must resolve
the actual linked card program before adding a card AO channel. Vertex mode
has no new sampler. `gfxTable`, batching textures and shore are vertex-stage
or excluded from the T1 fragment count; shadows, SSR and postprocess are not
silently counted as fragment samplers here.

## Profile costs and budget headroom

Profile measurements bake both representations against the real samples and
map all emitted LOD0 plus emit vertices. T3 is the only shipped profile;
T2/T2M/T1 rows are engineering estimates, and T0 is disabled. No budget is
raised and the generated catalogue remains unimported, so actual game
increment is 0 for every profile.

| Profile | Representation | JS raw/gzip | Decoded atlas/scalar | AO attributes | Emitted vertices | Hypothetical resident | Bake ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| T3 | vertex-u8 | 46,884 / 7,115 | 248 | 1,017 | 1,017 | 2,282 | 398 |
| T3 | atlas-r8 | 153,920 / 42,677 | 73,984 | 4,068 | 1,017 | 156,104 | 49,384 |
| T2 | vertex-u8 | 46,884 / 7,105 | 248 | 1,017 | 1,017 | 2,282 | 241 |
| T2 | atlas-r8 | 153,920 / 42,561 | 73,984 | 4,068 | 1,017 | 156,104 | 56,855 |
| T2M | vertex-u8 | 46,890 / 7,110 | 248 | 1,017 | 1,017 | 2,282 | 245 |
| T2M | atlas-r8 | 153,926 / 42,700 | 73,984 | 4,068 | 1,017 | 156,104 | 49,718 |
| T1 | vertex-u8 | 32,875 / 5,927 | 124 | 826 | 826 | 1,776 | 145 |
| T1 | atlas-r8 | 92,420 / 18,259 | 41,616 | 3,304 | 826 | 89,840 | 23,440 |
| T0 | either | 0 / 0 | 0 | 0 | 0 | 0 | 0 |

The atlas T3 emitted attributes are 4,068 bytes and its decoded numeric
atlas is 73,984 bytes. The estimated CPU array total is 78,052 bytes and
GPU total is 78,052 bytes; the upper bound adding the JS source UTF-16
string is 385,892 bytes. These are engineering estimates with object heap
overhead excluded. T1 atlas estimates are 44,920 CPU/GPU bytes and 229,760
bytes including the source string upper bound. The sampled mapper matched
336 and neutralized 681 of 1,017 emitted vertices at T3; T1 matched 212 and
neutralized 614 of 826.

Hypothetical resident is retained CPU numeric arrays plus estimated GPU
texture/attributes: T3 vertex is 1,265 CPU + 1,017 GPU bytes; T1 vertex is
950 CPU + 826 GPU bytes. Atlas CPU/GPU copies are equal. Profile process peak
RSS was 121,656 / 127,640 / 162,668 / 162,668 KiB for T3 / T2 / T2M / T1
atlas; these are high-water marks rather than isolated allocation deltas.

The unchanged residency headroom was checked against `BUDGET` and the
material-residency pool sums:

| Profile | Desktop allocated/limit, available | Phone allocated/limit, available |
| --- | ---: | ---: |
| T3 | 178,091,136 / 402,653,184; 224,562,048 | 142,424,832 / 402,653,184; 260,228,352 |
| T2 | 110,279,296 / 268,435,456; 158,156,160 | 91,565,312 / 268,435,456; 176,870,144 |
| T2M | 44,577,920 / 100,663,296; 56,085,376 | 35,658,496 / 100,663,296; 65,004,800 |
| T1 | 16,859,200 / 50,331,648; 33,472,448 | 13,181,600 / 50,331,648; 37,150,048 |
| T0 | 5,943,424 / 16,777,216; 10,833,792 | 3,328,640 / 16,777,216; 13,448,576 |

After subtracting the atlas texture, remaining desktop/phone texture headroom
is 224,488,064 / 260,154,368 B (T3), 158,082,176 / 176,796,160 B (T2),
56,011,392 / 64,930,816 B (T2M), and 33,430,832 / 37,108,432 B (T1).
Conservatively subtracting attributes as well leaves 224,483,996 / 260,150,300;
158,078,108 / 176,792,092; 56,007,324 / 64,926,748; and
33,427,528 / 37,105,128 B respectively. Attributes also belong in the later
total geometry ledger. The source's 1.25 headroom factor is not free bytes;
available bytes here are limit minus allocated bytes.

Disabled/T0 records have zero AO download, resident, attribute and
hypothetical atlas bytes. These rows are not a GPU or full-city residency
claim; actual increment remains zero because the output is inert and
unimported. The source audit has one unavailable external
`types_core.json.gz` input, so no unmeasured full-city regeneration is
claimed.

## Determinism and test gates

The committed portable fixture is 3,919 bytes, SHA-256
`6b08fb9586d3ec4066624e252bbfbb1ca7d013b3de88c6254b30c02733806374`.
It uses rays=64, seed=1729, chartSize=4 and a partial-occlusion injected
fixture. Its expected payload SHA-256 is
`69955cf2ca8756476a921a647b9f48a2b765d61ffcf437a4b4ac3fdb951513b7`.
The new test poisons `Math.random/sin/cos/pow/exp`, bakes the fixture under
30 seconds and compares canonical bytes. Seeded 1,500-ray BVH comparisons
cover grazing, parallel, coplanar, inside, degenerate, epsilon and maximum
distance cases; a positive-normal self-acne case is also covered. Real
mapping tests cover clipped ownership, ambiguity/unknown neutral handling,
rigid reuse, profile identity, stale geometry/config/source rejection,
atlas gutters/overlap, helper-expanded shop geometry and sibling isolation.

The final 7-test run was:

```
node --test --test-concurrency=1 tests/gfx_ao1a_bake.test.mjs
7 pass, 0 fail, 0 skipped, 0 todo, 1.87 s
```

The same final test copied against the pristine base failed only the explicit
missing-baker assertion in each of its 7 tests, with no import or
dependency error (exit 1); evidence is
`/work/evidence/ao1a/red-base-final.tap`. The candidate rerun is
`/work/evidence/ao1a/green-final-rerun.tap`. The earlier inherited base
proof reproduces the two existing named failures: E10 hermetic census and
XB2a static isolation; their details and exit are in
`inherited-base.tap` and `inherited-base-exit.json`.

The attachment test was copied first before implementation; its initial
missing-baker red is retained in `red-base.tap`. The final extended test and
fixture were then copied unchanged into the pristine archive and rerun.
`red-base-exit.json` records exit 1; the log has exactly 7 missing-baker
assertions. No existing test or pin changed.

The five complete whole-output repeats (workers 1, 2, 4, 4 with reversed
task/input order, then workers 1 again) all have 153,920 bytes, whole-JS SHA
`ba56a44aa6d80d47479a5ffeb0b68a3078d07f8402a605006ffb1f7501a38f1e`, and
payload SHA `d46a461ee9b50a536810a410eea98021f59a28a54e2f10222bd86bef256b8674`.
The output check passed with exit 0 and never writes tracked files. Node was
v24.21.0, V8 13.6.233.17-node.53; no other Node/V8 build was executed, so
cross-build portability is supported by arithmetic and committed-byte
fixtures rather than an unrun build claim.

The final selector command is:

```
BASE=$(git rev-list --max-parents=0 HEAD)
node /work/attach/primer/test_select.mjs --base "$BASE" --run
```

Its exact final `TEST_SELECT` line is:

`TEST_SELECT pass=395 fail=2 files=53 ms=390227 skip=17`

The two inherited failures are expected base failures and remain named in
evidence; no new named failure is accepted.

The selector itself exits 1 for those inherited failures. The tee pipeline
status was 0; that is not a passing selector exit. The mandatory acceptance
runner independently reran the same selected tests and each failing file on
base, confirming `new=0, preexisting=2`. Its command exited 0:

`timeout 1500s node /work/attach/primer/accept_check.mjs --tag AO1a --spec /in/task.md --report docs/AO1a_REPORT.md --tests-timeout-sec 1200 --out /work/evidence/ao1a/accept-check.json`

`ACCEPT_SUMMARY ok=1 status=GO fails=-`

## Scope, handoff and limitations

The source/input gate passed 6/6, requires passed 11/11, and the 7
machine-checkable Provides passed. Scope (9 files), brands (0 hits), EOF-only
knowledge and whitespace checks passed after staging. Static audit scanned
1,306 game/server JS files and found no AO imports. The generated sample is intentionally unimported.
No game or renderer budget/flag/material/cache/worker/runtime file was
changed. AO1aR must bind the recorded representation and current
kitGeometry, then perform actual GPU link and runtime behavior gates. AO1b
must expand the full catalogue and AO1bC must resolve card sampler/link costs.
Gate B, hardware performance, browser visuals, direct/emissive/lamp controls
and final AO1 remain held.

Evidence is under `/work/evidence/ao1a/`; raw comparison, gzip points,
software crops, sampler audit, profile checkpoints, repeat log, selector
records and gate logs are retained there. The source audit did not reconstruct
the unavailable external input. No keys, assets, dependencies or network
resources were added.

The box used at most 4 native workers with 1,024 MiB heap limits per worker;
the measured pipeline set the same NODE_OPTIONS heap limit. Observed cgroup
peak after tests was 3,060,510,720 B, scratch archive 382,902,821 B, and
evidence about 4 MiB, below total/scratch/evidence caps. No browser, install,
network fetch or sub-agent was used. Diag is N/A for this inert offline work.
The mandatory self-review is `/work/evidence/ao1a/self_review.md`.

TEST_SELECT: TEST_SELECT pass=395 fail=2 files=53 ms=390227 skip=17
STATUS: GO
