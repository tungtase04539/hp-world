# RS5 — borrow the core card catalogue

the six pairs compare fallback-pixel look only, not the published baked cards; do not read them as final facade fidelity (5 of 6 pairs delivered; the most-lod1-buildings pair is missing, see RCARDF-FOLLOWUP)

Proposal: **no ring card bake**, no ring card residency. Resolve ring keys through a deterministic {key,to} table into the existing core catalogue. Ring remains OFF (O0); the owner reviews six T3 pairs and the later r315 FPS test decides wave 2 versus 3. This report makes no owner approval or K1 decision.

## Method

All 1632 A+B checkpoints and 584 owned ring-A payload cells are measured. Exact keys win; otherwise require the same family. Rank lexicographically by semantic cost, fallback-group mismatch, |ln(source aspect / core set aspect)| rounded to 0.001, sRGB D65 DeltaE76 rounded to 0.001, then key string. Source aspect uses checkpoint dimensions.maxW/maxH (then bayWidthM/storeyHeightM); payload-only keys use the first catalogue metadata in fixed nw/ne/sw/se and sorted-cell order. Target uses catalogue set widthM/heightM. Frozen weights: wall 8; bayKind 4; window 4; storey 2; closure 2; style 2; age 1. Shop window is parsed as [plugin,closure,awning,sign,card,crop,flip]: plugin mismatch 2, each other mismatch 1, capped at 4. No-family keys retain their source fallback group.

Core: 108 sets, 4989 keys, 10 fallback groups, published=false. Compare groups by JSON([wallClass,albedo,windowRects,tint]); fallbackN IDs are local namespaces. Two RGBA maps at 64² cost 32768 B/group.

Payloads remove per-record cardKeys and patch.key during compactPlan/compactFaces. Reconstruct with pinned variant seed/context, collision footprint, grammar.layout, cityx heightsFor and cardSurfaces; match every patch rectangle and original fallback group against FULL T3 geometry. 137260 patches verified. Never infer semantic identity from fallbackN alone.

Histogram key counts cover the union of A+B checkpoint keys and payload-only ring-A keys; wall m² sum checkpoint surfaces (payload-only keys carry zero checkpoint area). Building counts include retained LOD1 buildings with no card patches as unaffected and use actual ring-A LOD1 patch keys: a building is different if any of its keys differs in that field; same is the complement, so building counts reconcile. Unmapped keys count as different and are reported separately from the DeltaE buckets. Fields are compared before rounding; aspect may differ for an exact key because its core set dimensions differ. DeltaE buckets are [0,1), [1,3), [3,6), [6,12), [12,infinity). Top ten changed value pairs per field are in ring_cards.json (building counts in pairs may overlap).

## Deviations

Mapped keys: exact 4309, nearest 6503, no-family 297; visible fallback-group changes 41.

| Field | Different keys | Different wall m² | Affected ring-A LOD1 buildings |
|---|---:|---:|---:|
| family | 297 | 16371322.566 | 18 |
| style | 1855 | 17241101.343 | 71 |
| wall | 344 | 16511214.002 | 29 |
| window | 5853 | 18655030.220 | 238 |
| bayKind | 381 | 16590349.019 | 57 |
| storey | 342 | 16584735.229 | 131 |
| closure | 297 | 16371322.566 | 18 |
| age | 300 | 16375290.238 | 18 |
| wallClass | 332 | 16507246.329 | 26 |
| deltaE | 332 | 16507246.329 | 26 |
| windowRects | 303 | 16396986.123 | 18 |
| tint | 298 | 16371731.069 | 18 |
| wet | 332 | 16507246.329 | 26 |
| rough | 332 | 16507246.329 | 26 |
| insetScaleM | 297 | 16371322.566 | 18 |
| aspect | 11108 | 93337865.105 | 966 |

## Per-cell impact

Ring-A LOD1 buildings 972; with a non-exact key 359; with a fallback-group change visible today 8. Affected non-exact buildings/cell p50/p95/max = {"p50":0,"p95":2,"max":3}; visible group-changed buildings/cell = {"p50":0,"p95":0,"max":1}. The plan's “~4” estimate is compared to these actual retained LOD1 counts, not all checkpoint buildings. Overflow chunks 0; payload/checkpoint key mismatch cells 540; reconstruction union mismatch cells 0. Per-cell area shares and mismatch key lists are in ring_cards_full.json.gz.

## Memory versus RB1

Core groups are already resident. Extra borrowing = unique fallback groups needed by no-family keys and absent from core × 32768 B; not compressed file bytes. Whole extra 0.156250 MiB; worst ring-A r315 window 0.156250 MiB.

| Profile | RB1 whole cards MiB | RB1 selected-window maximum MiB (current radius) | Borrowed extra whole MiB |
|---|---:|---:|---:|
| T3 | 1100.260071 | 611.153900 | 0.156250 |
| T2 | 1100.260071 | 555.242798 | 0.156250 |
| T2M | 276.136047 | 127.081329 | 0.156250 |
| T1 | 70.105042 | 29.199890 | 0.156250 |
| T0 | 70.105042 | 23.758972 | 0.156250 |

RB1 T3 r315 selected-window maximum 507.126740 MiB; T3 whole 1100.260071 MiB. RB1 window values cover its selected geometry/building maxima, not all possible card unions.

## K1(c) offline estimate

Enumerate windowPatterns(315) over ring-A owned keys, including translated masks outside the owned region. Sum manifest.profileCosts.T3 calls/tris and geometryBytes + faceBytes (both are reported separately in full evidence). Maxima are independent; geometry-worst window: {"keys":["-1,4","-2,3","-2,4","-2,5","-3,3","-3,4","-3,5"],"cells":7,"cameraXZ":[-765,1965.395010585],"calls":32,"tris":68217,"geometryBytes":25202083,"borrowedBytes":0,"geometryMiB":24.034579277038574}. Tris maximum 68217, calls maximum 34. Borrowed-card maximum 0.156250 MiB. These are offline incremental ring estimates; V0b supersedes them. K1(a)/(b)/(d) require V0a/V0b and are n/a here.

## RCARDF T3 pairs — 5/6 final, six-pair gate remains NO-GO

Generated by ring_cards_shot.mjs; before = payload fallback, after = core fallback with remapChunk. Same FULL geometry/camera, all-visible LOD1 fade, hour 15, wet 0, 1280×720 DPR 1, eye 1.7 m, pitch 8°, FOV 60. The camera is 45 m out from a face containing patches whose fallback group changes. Rank candidates by viewport-clipped projected area of those patches, rather than total wall area. Projection does not model occlusion: the final capture must also have changed share > 0. Include ring-A cells intersecting the camera's 315 m disc; non-card chunks grey. Bank overflows preserve BEFORE in both modes (none measured).

| Pair | Cell | Selection | Changed share (>2 any channel) | Mean absolute RGB diff (byte) | BEFORE control pixels |
|---|---|---|---:|---:|---:|
| 1 | 4,5 | largest-visible-changed-area-1 | 6.527561% | 0.356223 | 0 |
| 2 | 3,5 | largest-visible-changed-area-2 | 4.581055% | 0.944748 | 0 |
| 3 | 4,-3 | largest-visible-changed-area-3 | 10.561957% | 0.716787 | 0 |
| 4 | -1,8 | median-nonzero-visible-area | 0.924479% | 0.186128 | 0 |
| 5 | 3,-2 | lowest-nonzero-visible-area | 1.870009% | 0.118811 | 0 |
| 6 | unfilled | most-lod1-buildings: no unused passing candidate | unmeasured | unmeasured | unmeasured |

One shot-tool gpulock lease, 7.031 s, produced five accepted pairs. Every captured image reports `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`; all five BEFORE controls are pixel-identical. Cell 5,-4 is skipped for FACE_TABLE_LIMIT (306/279 material rectangles); 10,-1 and 7,-3 both measure exactly zero change and are rejected. Deduplication then advances within each selection class. The most-buildings class examines all remaining retained-building cells, including the original -7,-3 (five buildings, no changed patches), but finds no sixth positive pair. This exhausts this run's candidate views; it does not establish that every possible camera would fail. The required most-buildings pair and six-pair gate remain unsatisfied. No second capture lease was taken in this fix round.

The external `jobs-out/RCARDF/shots/pairs.png` contains five real rows and three columns: BEFORE, AFTER, amplified diff. The heatmap uses absolute RGB channel differences, threshold 2, gain 16 and 2×2 max pooling so sparse changes survive reduction. It contains no red crosses or empty pair cells. Native PNGs sit beside `shots/shots.json`, which records their hashes, all 564 skips, camera/face choices, per-pair changed share and mean difference. Complete results and limits are in `docs/RCARD_REPORT.md`. Owner visual approval remains pending.

## RS6a/b handoff

The pinned FULL payloads exceed the current material factory's face-table limits: 5,-4 chunk 1 face 10 (306 material rectangles); 5,-4 chunk 1 face 19 (279 material rectangles); 1,6 chunk 1 face 21 (297 material rectangles); 1,6 chunk 1 face 22 (297 material rectangles). Material limit = 256. The capture harness now records FACE_TABLE_LIMIT with cell, rectangle counts, limits and faces, then takes the next distinct candidate in the same selection class. It preserves the source and never substitutes a placeholder image. Six real positive-diff native pairs remain required for GO; the tool exits nonzero if a class is exhausted. RS6 must split or regenerate the oversized faces losslessly under its own authorized scope.

Apply {key,to} before the fallback path's exact-only layerOf; catalog.coverage.nearest alone does not reach fallbackPixels.addresses. Compact payloads strip semantic keys: RS6a must retain/transfer patch keys or resolve addresses before stripping, rather than guess from local group IDs. Remap chunk.cardSets and every patch bank/layer together; at >4 destination banks split at face/bay boundaries or keep BEFORE, never silently sample bank 4. No-family keys reuse an identical core fallback group when one exists; otherwise they require globally shared, explicitly namespaced residual groups (extra bytes counted here). The measured five residual groups mean literal zero ring-derived fallback residency is not supported; the proposal removes the ring bake and per-cell card catalogue residency. RS6b should borrow the already loaded core arrays, not load ring fallback arrays for every cell. This job changes no runtime, payload, flag, residency policy or budget.

## Inputs and reproducibility

- cardPlanSha256Raw: c06b998fcc0d09d6c1f47643dc38d7edecf1f61badd4e4df51f5c57ce49ada32
- cardPlanSha256Gunzipped: af263f3a7d0ebe70d63dd008c71376c405ee1ba0d88bf1de7d574901521b5d0b
- cardPlanPinMatches: raw
- keyExtremaSha256Raw: 234ddff2d2b9df955467218df99a662065b18c64eae28ca2e755330c6b86c38f
- checkpointsSha256: be6f7ea68504e5ba65e2f13bc2a3f47f285e34aae246dc635d043a989adc07b5
- payloadInventorySha256: 920f81774da62ed73c16d04e8e90eb757da2b8e5866e6182cb0499e7c63b052d
- coreCatalogSourceSha256: 24f4b3a75662ae972dee57ced1ff3d109c5732001e3aaad529bad3a04329c1aa
- rb1ReportSha256: 1f0ee70b4d1c747ac8989c9284d56e1f552b72ea3e3523095efe7db4e8f6be8b

Sector manifests and every used payload are byte/SHA checked. Summary schema hp.gfx.ring-cards/1; full mapping gzip is deterministic, with no clock/path in the compact result. Ring B is checkpoint-level only. No ring bake or baked-look approval is claimed.
