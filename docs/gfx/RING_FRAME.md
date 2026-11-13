# RFRAME — inside-ring synthetic OFF/ON evidence

Apple M5 Ultra Metal, not phone, not laptop. Pinned base: 194f5a7b33163f27693f21fbf68795b3a9a66194. **Missing K rows are unmeasured; no K1/RADMIT or fit conclusion is available.** This is evidence only; the ring remains O0/OFF. Complete capture: false. Flags: geometryDrift, regenDrift.

## Capture blocker

The K runtime failed before the first synchronized in-ring OFF frame. The inherited card/LOD2 shader exceeds MAX_TEXTURE_IMAGE_UNITS(16) on this Metal backend. No synthetic mesh was present. See full/<profile>_K_failure.json and the pinned-base reproduction retained beside the run. K OFF/ON, overlap, leak, and per-pose measured admission rows are **unmeasured**. No K1(c/d), K7, RADMIT or device-fit conclusion follows. The implementation below describes the intended measurement path; it is not a claim that blocked stages executed.

The exact RB1 controls did run (four frames each), with these measurements and calls/tris drift ratios:

| Profile | Control | Calls | Triangles | Logical MiB | Calls / tris drift |
|---|---|---:|---:|---:|---|
| T3 | C8 | 291 | 2651735 | 1222.054 | 0.000% / 0.095% |
| T3 | compass_0 | 781 | 3074323 | 1215.436 | 0.000% / 0.002% |
| T3 | aerial | 641 | 3043420 | 1239.012 | 0.313% / 0.055% |
| T2 | C8 | 282 | 2635379 | 1107.651 | 1.053% / 0.101% |
| T2 | compass_0 | 781 | 3030192 | 1105.176 | 0.000% / 0.002% |
| T2 | aerial | 593 | 2970347 | 1126.999 | 0.169% / 0.071% |

The harness copies RB1 installSplit (SHA-256 2547e2879d72357de41d349849d7f6a0912d684d37f59a62f9dd2153f3fc005f); the extended function is 631031899887d73e6115c118e9948b4dd15eb5bb9e92a2d801738e9e36a66351. Only absolute in-ring placement, finite terrain fallback, kit-queue settlement, draw taps and placement receipts extend that copy. Control URLs preserve every RB1 query parameter; K adds kits. Viewport 512×384, device scale 1, deterministic seed 314159. Four synchronized main+shadow+post frames follow the original 3-second/3-idle-frame settlement, with kits queue also idle.

Synthetic FULL/lod1 source topology follows STREAM k=1 construction. Packed attributes match the borrowed core card/LOD2 shader ABI, with reserved fade identity 0. Materials and arrays are borrowed without disposal; a single LOD2 factory instance is allowed if no borrowed LOD2 instance exists. Geometries are disposed after every state. No card catalogue is generated or loaded for the ring. This measures counts/allocation, not ring appearance approval or live runtime admission.

Pose eye locations are 15 m grid points at least 3 m from all halo footprints, nearest the selected cell centre; walk yaw targets the nearest building centroid. High views use C8's 300 m eye/pitch/yaw/FOV at the same x,z. Ground uses groundHeightNoDeck; any nonfinite value is 0 and flagged. Player coordinates/clamp distances are retained per row.

| Cell | Ring | x | z | T3 r315 / worst | T3 r450 / worst | T2 r220 / worst | T2 r400 / worst |
|---|---|---:|---:|---:|---:|---:|---:|
| 2,12 | A | 1110 | 5625 | 7/7 | 9/12 | 2/4 | 9/9 |
| 4,-4 | A | 1980 | -1575 | 7/7 | 9/12 | 2/4 | 9/9 |
| -7,-3 | A | -2925 | -1125 | 5/7 | 9/12 | 1/4 | 9/9 |
| -2,-11 | A | -660 | -4740 | 6/7 | 9/12 | 3/4 | 9/9 |
| 14,-15 | B | 6510 | -6555 | 7/7 | 9/12 | 3/4 | 9/9 |
| -15,11 | B | -6540 | 5175 | 7/7 | 9/12 | 2/4 | 9/9 |
| -13,10 | B | -5625 | 4710 | 7/7 | 9/12 | 2/4 | 9/9 |
| -13,14 | B | -5625 | 6525 | 5/7 | 9/12 | 1/4 | 9/9 |

Counts below are calls / triangles / logical unique MiB. HLOD remains present beneath synthetic cells. All full frames retain subsystem main/shadow splits, renderer.info, tier, GPU and gfx2 flags. OFF-again must return within ±1 MiB.

| Profile | View | OFF | Small cells; ON | Small Δ | Current cells; ON | Current Δ | OFF-again ΔMiB |
|---|---|---|---|---|---|---|---|


## (1) HLOD overlap

Resident world-space triangle centroids in the ON-current cell squares, counted once per triangle. Drawn HLOD and resident-under-cell counts are distinct; the latter can include off-frustum triangles. Method per row is retained.

| Profile | View | Drawn r0/r1/r2/r3 tris | Under cells r0/r1/r2/r3 | Under total |
|---|---|---|---|---:|


## (2) Unsized reachable textures (Q8) and (6) texture/target audit

Every OFF texture inventory records constructor, Data/Compressed/Cube/Video/Depth/RenderTarget flags, image class/dimensions, mip levels, format/type, three-hop owner chains, source basename, sharers, stats.js estimate and observed GL storage. Recovered estimates and unresolved allocations stay explicit. Full inventories: full/<profile>_<view>_textures.json.

- T3, RB1 control only: hp-tree-leaves, CanvasTexture, subsystem veg; image undefined; GL 2048×1024, internal format 32856, 12 levels; 11184812 bytes (10.666668 MiB), observed-gl.
- T2, RB1 control only: hp-tree-leaves, CanvasTexture, subsystem veg; image undefined; GL 2048×1024, internal format 32856, 12 levels; 11184812 bytes (10.666668 MiB), observed-gl.

Recovered bytes must be added to the RB1 logical frame lower bound for a complete allocation estimate. See T2_TEX_AUDIT.md for resource tables and proposal-only cuts. Logical frame MiB retains RB1's estimator for control comparability; recovered unknown texture bytes are reported separately, not silently treated as zero.

## (3) post_ui decomposition

Object callbacks observe actual renderer deltas for shadow/main/post. Their sums equal both renderer.info and SPLIT post_ui in all four frames. post_ui includes ui, unclassified scene objects and fullscreen post passes. Full receipts retain grouping by gfxSys, object family and material type.

| Profile | View | Shadow calls | Main calls | Post calls | Sum | gfxSys breakdown |
|---|---|---:|---:|---:|---:|---|
| T3 | C8 | 0 | 32 | 64 | 96 | {"post":{"calls":64,"tris":184720},"other":{"calls":32,"tris":2724}} |
| T3 | compass_0 | 0 | 192 | 30 | 222 | {"post":{"calls":30,"tris":139680},"other":{"calls":192,"tris":5846}} |
| T3 | aerial | 0 | 38 | 224 | 262 | {"post":{"calls":224,"tris":221634},"other":{"calls":38,"tris":4497}} |
| T2 | C8 | 0 | 32 | 59 | 91 | {"post":{"calls":59,"tris":176092},"other":{"calls":32,"tris":2724}} |
| T2 | compass_0 | 0 | 192 | 30 | 222 | {"post":{"calls":30,"tris":139680},"other":{"calls":192,"tris":5846}} |
| T2 | aerial | 0 | 38 | 192 | 230 | {"post":{"calls":192,"tris":181552},"other":{"calls":38,"tris":4497}} |

## (4) Why the old memory-left column is negative

The formula is 0.10 × gpuMemMiB minus the measured ENV allocation. Window cards do not alter either term. Cards are checked later, independently; changing whole to window cards cannot repair this negative column.

| Profile | 10% MiB | RB1 ENV MiB | Recomputed left MiB | Difference from O0 | Binding term |
|---|---:|---:|---:|---:|---|
| T3 | 153.600000 | 394.948385 | -241.348385 | 0.000000000 | combined environment bytes |
| T2 | 102.400000 | 289.878195 | -187.478195 | 0.000000000 | combined environment bytes |

Fresh per-view environment inventories itemize HLOD, water, sky, PMREM/cube and shared render/depth targets in full/*_environment.json and each state's environment receipt. The conservative environment reservation includes shared targets; it is not an incremental ring allocation.

## (5) XB8b2 admission replica (Q7)

Legacy cells/radius/sliceMs are preserved. Ring calls/tris are min(legacy, floor(environment share × whole-frame budget × 0.5)); bytes are 10% of whole-frame memory. Nearest-first selection skips misfits. Combined selection also includes measured OFF environment calls/tris/bytes against the unsplit environment allocation. Per-cell costs use synchronized rendered main+shadow costs and actual resident geometry; fallback is explicitly flagged. Runtime cost API: absent on pinned base. No RADMIT decision is made. Static budgets are 32 calls/300000 tris at T3 and 25/200000 at T2. The 395 MiB fixture admits zero combined cells; blocked K profiles retain null measured environment/cost fields, not inferred in-ring values.

RADMIT_INPUT {"T3":{"environmentUsed":{"calls":null,"tris":null,"bytes":null},"budget":{"cells":20,"triangles":300000,"calls":32,"bytes":161061273.60000002,"sliceMs":3,"radius":900},"byPose":[],"admittedCountsMeasured":false,"perCellP95":null,"ledgerFallback":false},"T2":{"environmentUsed":{"calls":null,"tris":null,"bytes":null},"budget":{"cells":12,"triangles":200000,"calls":25,"bytes":107374182.4,"sliceMs":2,"radius":700},"byPose":[],"admittedCountsMeasured":false,"perCellP95":null,"ledgerFallback":false}}

Controls and all drift ratios are in ring_frame.json. Regeneration compares both main and FULL SHA against RB1 ring_9; regenDrift=true. Existing cells/policies/asset pins are read-only.

GPU lease: {"provider":"tools/qa/gpulock.mjs","attempts":1,"heldDuringCapture":true,"released":true,"browserClosed":true}. Diagnostics: {"page":0,"console":6,"http":0,"allowedAssetMisses":0}. Errors: T3: page.evaluate: Error: RFRAME K kit runtime failed before synchronized capture: Error: kit program is not runnable     at publish (http://127.0.0.1:54419/js/gfx/kits/runtime.js:312:123)     at async drain (http://127.0.0.1:54419/js/gfx/kits/runtime.js:221:2)     at publish (http://127.0.0.1:54419/js/gfx/kits/runtime.js:312:123)     at async drain (http://127.0.0.1:54419/js/gfx/kits/runtime.js:221:2)     at Object.capture (eval at evaluate (:234:30), <anonymous>:78:32)     at async <anonymous>:260:30     at runRingFrame (/Users/macstudio/hp-world-work/macq/wt/RFRAME/tools/qa/mac/ring_frame.mjs:429:30)     at /Users/macstudio/hp-world-work/macq/wt/RFRAME/async file:/Users/macstudio/hp-world-work/macq/wt/RFRAME/tools/qa/mac/ring_frame.mjs:536:20; T2: page.evaluate: Error: RFRAME K kit runtime failed before synchronized capture: Error: kit program is not runnable     at publish (http://127.0.0.1:54419/js/gfx/kits/runtime.js:312:123)     at async drain (http://127.0.0.1:54419/js/gfx/kits/runtime.js:221:2)     at publish (http://127.0.0.1:54419/js/gfx/kits/runtime.js:312:123)     at async drain (http://127.0.0.1:54419/js/gfx/kits/runtime.js:221:2)     at Object.capture (eval at evaluate (:234:30), <anonymous>:78:32)     at async <anonymous>:260:30     at runRingFrame (/Users/macstudio/hp-world-work/macq/wt/RFRAME/tools/qa/mac/ring_frame.mjs:429:30)     at /Users/macstudio/hp-world-work/macq/wt/RFRAME/async file:/Users/macstudio/hp-world-work/macq/wt/RFRAME/tools/qa/mac/ring_frame.mjs:536:20; unexpected page/console/HTTP errors: {"page":0,"http":0,"console":6}.

Gaps: logical allocation excludes driver overhead; synthetic material/face identity is borrowed and is not a fidelity check. Metal results do not establish laptop D3D11 or phone fit. RHITCH owns K1(a)/(b). No owner approval, activation, deployment or RADMIT decision.
