AO_REPRESENTATION: atlas-r8

# AO1 offline module data, revision 1

AO1a supplies an inert baker and three engineering module fixtures. The game does
not import these files. Runtime hooks, shader links, hardware limits, visual
approval and the full catalogue belong to subsequent jobs.

The packed comparison selects numeric R8 face charts. The final frozen run used 1,024 cosine samples and a 13 by 13 off-grid barycentric grid (169 points per cleaned triangle), plus boundary and two-view software crops. The prototype motivation is not packed-atlas approval; no quality threshold, tessellation, albedo modification or budget allowance is introduced.

| Real assembled sample (T3) | Vertex MAE / p95 / max | Packed atlas MAE / p95 / max | Receivers |
| --- | --- | --- | --- |
| tube_old/loggia | 0.060794 / 0.233167 / 0.445123 | 0.006844 / 0.033294 / 0.103322 | 12 |
| fr_villa/arch_window | 0.115881 / 0.512762 / 0.998047 | 0.011096 / 0.036443 / 0.554313 | 26 |
| port_warehouse/DOCK | 0.040369 / 0.237897 / 1.000000 | 0.008862 / 0.040859 / 0.320242 | 24 |

Atlas is chosen because it lowers the visible-face MAE to 0.004840, 0.003839 and 0.007775 for loggia, arch_window and DOCK. The DOCK all-points maximum is a hidden discontinuity where the platform front intersects each rubber bumper by 0.01 m; the dedicated edge sweep records atlas max 0.536335 inside that overlap, while visible-face maximum is 0.181282. This is an unresolved geometry discontinuity, not a quality approval.

Both representations remain supported by the baker, validator and mapper. The atlas uses four attribute bytes per emitted vertex (normalized Uint16 vec2), one sampler and one R8 texture. Vertex uses one byte (normalized Uint8 scalar), no texture and no sampler. Existing colors/canyon AO are independent. Including emit vertices, the three T3 sample buildings emit 1,017 vertices: scalar attributes cost 1,017 bytes and atlas coordinates cost 4,068 bytes. The selected 272x272 atlas is 73,984 bytes; the complete generated JS is 153,920 bytes (42,677 gzip).

The static T1 LOD0 fragment audit found five referenced samplers for core and eleven with all optional light, cloud and puddle chunks. One atlas sampler leaves ten and four units respectively against the 16-unit minimum. The list includes Three r186's dfgLUT. The conservative card audit has twenty declarations, including four numeric banks whose linked liveness requires later review. This is a static audit for AO1aR/AO1bC; actual shader link remains their gate.

`canonicalAOModule(module)` accepts explicit local metre geometry and returns a
canonical JSON string containing exactly family, module, profile, state,
receiverFaces and occluderTriangles. Object keys and receiver IDs use code-unit
ordering. Positions keep their exact numbers, with negative zero changed to zero.
Triangles are two-sided and sorted by their three lexicographically sorted
vertices. Face positions retain their source polygon order. IDs carry source
part, primitive face and cleanup piece identity. Rigid world frames are separate
from these descriptors; scaling, different shapes, normals, dimensions, profile
and closure/state change the descriptor.

`extractAOModules(input, options)` calls the existing normalizer/assembler and
uses its surviving parts, helper expansions, source seeds, size/shape changes,
cap pruning, primitiveFaces, triangulate and disjointFaces. Its `input` is the
ordinary kit builder input, optionally with `assembly` already prepared. Extract
in the authoritative local frame before world placement. `placeAOAssembly` moves
that prepared extraction using `{origin,u,out}` without changing canonical data.
Do not inverse-transform world coordinates and round them into a reuse key.
Current kit placement is horizontal, with world Y up; arbitrary source-part
rotations remain inside the module geometry.

A module occurrence includes all its constituent parts. Only its own opaque
triangles can occlude, including sibling parts. Full-building cleanup clips the
receivers but does not add shell, other modules, streets, illumination or time to
the blockers. Explicit shell reveal polygons are assigned through the assembler's
recorded opening rectangle and source module. Unknown ownership stays neutral.
Glass/partial opacity is excluded from blockers. A cutout without exact opacity
coverage is excluded with a diagnostic; there is no fabricated opaque mask.
Emissive receivers are neutral; an opaque emissive box may still block rays.

`buildAOBVH(triangles)` owns and deeply freezes its coordinates, nodes and indices.
Splits use the longest centroid extent (X/Y/Z ties), stable median order and input
triangle ID ties. Leaves contain at most four triangles. `traceAORay` normalizes
its direction and accepts finite distances in the closed interval
`[epsilonM,maxDistanceM]`; epsilon is positive. Zero-direction slabs include their
boundary and avoid division by zero. Dominant-axis sheared triangle tests are
two-sided, include zero edge functions, reject zero determinants, and choose the
lowest input ID for equal nearest distances. Invalid rays throw; coplanar and
degenerate triangles do not yield NaNs or fabricated hits.

`bakeKitAO({modules,kitGeometry,config,workers=1})` works without filesystem IO,
DOM, renderer or network on its API call path. `kitGeometry` is 64 lowercase hex.
Workers may be 1, 2 or 4. The additive option `taskOrder:'reverse'` reverses actual
shard execution for determinism verification and never enters output. The settings are rays=256, maxDistanceM=1,
epsilonM=0.00001, seed=17, chartSize=32 and the recorded representation unless
explicitly supplied. These are engineering settings, not owner targets. RNG is
FNV-style integer mixing followed by xorshift32; streams are keyed by geometry,
receiver, sample ID and seed. Rejection sampling on a disk plus Malley lift gives
a cosine hemisphere using arithmetic and sqrt only. The tangent is cross(ref,n)
where ref is the axis with smallest absolute normal component (X/Y/Z ties).
Origins move epsilon along the receiver normal. Quantization is exactly
`floor((255*(N-hits)+floor(N/2))/N)`, using safe integers. Worker count, task order,
timing, RSS and clocks are absent from data.

The result is canonical JSON with schema `hp.kit-ao/1`, kitGeometry, sources,
config, representation, modules and payloadSha256. Each module key hashes the
canonical geometry string; lookupKey hashes schema, kitGeometry, geometry key and
config. The payload hash covers the entire canonical object excluding itself.
The explicit-geometry API records its injected source digest. CLI adds exact
consumed file hashes, full plan sources and SHA256, source closure mode and sample
inputs before resealing. Pre-upstream kitGeometry hashes the sorted `path:sha256`
static closure rooted at lod0.js and cards.js, excluding plan.sources.xb1Files,
plus all content/gfx/kits files and shopfront JSON. Literal dynamic imports are
included. When plan.sources.kitGeometry exists, recomputation must equal it and
cards.sources.kitFiles must equal the full plan.sources object.
AO1aR must require that upstream chain and rebake against it.

Atlas pack order is module key then receiver ID. Charts are square 32 by 32
endpoint grids in stable face tangent frames; clipped polygon exterior samples
use the closest point on that receiver boundary. One-texel gutters duplicate
edges/corners. The initial reserved tile is neutral255; neutralUV addresses its
center texel. One texture covers the whole bake, with row-major R8, no sRGB,
clamp-to-edge, numeric linear min/mag filtering, and no mipmaps. Mip generation
is disabled to preserve isolation across packed charts. Both UV channels are
rounded to Uint16 before interpolation. No per-chart material or draw group.
Vertex mode omits atlas and stores one base64 byte per canonical position.

`validateAOCatalog(data,{kitGeometry,config,sources,modules})` validates payload,
source/config/geometry/lookup hashes, finite shapes, receiver IDs, chart transforms,
base64, sizes, rect bounds/overlap and neutral bytes. Optional expectations bind
the current inputs. It returns a detached, frozen catalogue; only that catalogue
is accepted by mapping. Source/config/shape mismatches reject before upload.

`mapAOVertices({assembly,chunks,catalog,profile})` accepts the extraction above or
the original kit builder input. It returns `{chunks,matched,neutral,ambiguous,
missing}`. Each returned chunk contains kitAOUV (Uint16 vec2) or kitAO (Uint8
scalar). It leaves the assembly and chunk arrays untouched and never traces rays.
It identifies a source using cleaned face ownership, an emitted triangle's plane,
normal, polygon and barycentrics, then evaluates that source chart. It never uses
nearest-position matching. Clipped vertices retain their source identity.
Emissive, disabled/T0, missing and ambiguous receivers use neutral values. Upload
Float32 precision sets mapping tolerance; canonical coordinates are never rounded.
Callers provide emit chunks explicitly in the chunks array if they need neutral
attributes for them. No neutral attributes are required when AO is disabled.

CLI: `node tools/gfx/bake_kit_ao.mjs --sample-three --workers 1 --out file.js`
(or .json), optionally `--compare directory` or `--check`. JS is an inert default
export. JSON uses the same canonical object and a terminal newline. `--check`
compares bytes without writes; comparison and check cannot be combined. Alternate
representation output requires `--compare`; production output follows the one
recorded choice. The portable partial-occlusion fixture is committed text and is
never regenerated by the tests. Only one Node/V8 build was executed in this box;
the arithmetic and expected fixture enable later build-to-build checks.
