# XB5b6: inactive visual composition

`buildStreetVisuals(plan, options)` in `js/gfx/street/render.js` accepts a finished COMMON plan. It does not register passes, plan placements, change flags or suppress legacy objects. `options.profile` must equal `plan.profile`.

```js
const visual = buildStreetVisuals(plan, {
  renderer,
  camera,
  shadowPasses: 1, // actual directional/spot passes + six per point light
  materialInputs, // optional: inputs for the existing page shared library
});
await visual.ready;
scene.add(...visual.meshes);
await visual.warm(camera, {lightingScene: scene, sceneRT});
visual.update(camera, {night: 0, worldSample});
const costs = dressingCosts(plan, visual.costView(), plan.profile);
// On owner teardown:
visual.dispose();
```

The COMMON return fields are `meshes`, `ready`, `update(camera, view)`, `frameStats()` and `dispose()`. Additional methods are `costView()`, `coverage()` (ready sign IDs), `warm(camera, options)` and a borrowed `library` getter. After context restore, `ready` is a new promise; the mesh array identity stays stable. Mounted parents are restored by stable mesh name. An owner must await the new readiness and warm the restored generation.

`renderer` may arrive later through `update(camera, {renderer})`. A kit-only plan can resolve without a renderer. Signs, parked row bakes and decals await one. The page's asynchronous `sharedMaterialLibrary` is called only after a renderer exists; an injected `library`, matching `tokens` and `texManifest` are also accepted. The composition never disposes that library. `streetMaterials()` retains its existing lazy cached identity and lifetime.

Other options: `castShadow` (default true), `shadowPasses` (default zero for a caller that has no shadow schedule), `maxBufferBytes` (may tighten the owner profile bound), `otherTextureBytes`, `sharedMats.lampGlow` or `lampGlow` (existing lamp exposure conversion), `contextTarget`, `registerWarm`, `signs` (forwarded atlas options), `worldSample`. Inputs are borrowed and never rewritten. Callers should treat a finished plan as immutable. Changing renderer identity or passing a mismatched profile throws.

`ready` waits for font paint/upload, the shared library, required decal leases and parked bakes. Over-cap plans/views and resource overflow throw, releasing owned work. Missing published decal art is diagnosed as `budget.ok=false`, `budget.complete=false`; it is never replaced with unrelated art. As on the dispatch base, T1 ground decals are policy-disabled, and T0 decals are zero. All published callbacks remain synchronous; no promise-producing library factory enters a `registerWarm` factory slot.

`warm()` first uses the real registered material/object variants, then compiles their shadow objects with the r186 shadow context: linear render target, no main-scene fog, unchanged light counts. This extra step is necessary because `warmAll` has a single lighting-scene argument. It uses a four-byte owned target and restores the caller's render target. Lit/depth/point/alpha/night/LOD keys do not depend on item IDs. Do not treat `warmAll` alone, with a fogged main scene, as completion of the street shadow barrier. Corrected real-browser stability is proved for T1/T0 only in this box run; T3/T2/T2M still need a repeat of the corrected probe.

Rendering roles are partitioned before kit geometry: pass-1/2 legacy items; session-2 kit items; lettering faces; parked members/rows; decals; clearance-only records. The existing `buildKitMeshes`, `buildWireMeshes` and `tag` functions remain byte-identical. Session-2 kit geometry uses bounded cell/material/shadow batches with compact selected index ranges. Unselected LODs submit no triangles. Cloth sag, part transforms and whole-item pose/scale are applied before bounds are measured. T1/T0 awnings are single transformed planes. Pass-3 blade poses are adapted privately to the standalone lettering factory's pre-blade convention.

`DRESSING_LIMITS` is frozen and derived from imported budget/share/rule tables and the unchanged `SESSION_LIMITS` reservation:

| Profile | Session-2 calls | Street calls | Session-2 main triangles | Street main triangles |
| --- | ---: | ---: | ---: | ---: |
| T3 | 29 | 57 | 420000 | 900000 |
| T2 | 24 | 48 | 280000 | 600000 |
| T2M | 14 | 27 | 126000 | 270000 |
| T1 | 11 | 21 | 70000 | 150000 |
| T0 | 6 | 12 | null | null |

`dressingCosts(plan, view, profile)` returns `calls`, `activeTriangles`, `submittedTriangles`, `shadowCalls`, `shadowTriangles` (active), `shadowSubmittedTriangles`, `pipelineTriangles`, `session2`, `legacy`, `perPass`, `cells`, `limits` and `budget`. `triangles` aliases active triangles. `callsTotal` includes shadow submissions. Session/street triangle gates use submitted main triangles. Shadow submissions remain separate and also enter pipeline totals. T0 has no invented street triangle share; its whole-world ceiling remains 400000.

For plans containing signs, bikes or decals, update the real composed renderer, then pass its `costView()` snapshot. Missing/nonfinite factory measurements and a stale camera are errors; pure placement records cannot predict asynchronous atlas packing or row-card topology. Kit-only costs can be computed directly. Geometry-derived kit costs cover all 67 source items and all source LODs. `KIT_COSTS` describes the unchanged raw source builder; transformed/clothed composition uses its actual measured geometry model.

Cell gates include sign atlas pages, touched legacy batches and wire cells in the 13 ordinary-call limit, plus two bike calls and one decal call. Calls attributed to passes/cells are non-additive when a physical batch spans them; global totals count that batch once. Per-pass triangles are additive. `frameStats().perPass` also exposes texture/canvas costs; detailed CPU/GPU backing, canvases, shared allocation and lease slots are under `resources`.

`budget.ok` is the bounded local check, including factory completeness and any supplied world sample. `budget.complete` additionally requires nonempty whole-world call/triangle/program/texture measurements. `budget.world` is the unmodified `budget.evaluate` result. Local counts never certify world programs, textures, GPU memory or timing. Shared texture allocation is reported once, separately from owned atlas/card bytes and CPU backing.

The current implementation requires an admitted resident plan; it does not stream the entire city's signs into the bounded atlas. An oversized resident plan is rejected explicitly. Kit culling uses full transformed bounds; specialized lettering/bike distance selection remains the merged factories' anchor-distance policy. No XD3 surface/decal rows are published in the dispatch material catalogue: token class materials render kit silhouettes, while missing decals remain an incomplete gate. XB5b8 owns activation and final XB5b owns actual-world visibility/counts/golden certification.
