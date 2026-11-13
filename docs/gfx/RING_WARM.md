# RS1 ring shader enumeration

Ring remains OFF (O0). This import-safe tool has no runtime importer. Pinned base: `194f5a7b33163f27693f21fbf68795b3a9a66194`.

Input SHA-256: `a68590c62f155776afbe6b84c62df0d72e717fc6a4d57511c4008d3d39b5fe0e`. Ten cells decode LITE + FULL; 70 census rows and 7296 explicit Cartesian rows are retained in external `static/static.json`. Committed JSON compresses rows by factory/ABI, without dropping unresolved axes.

## Axes and pruning proofs

- profiles: T2, T3.
- objects: Mesh, BatchedMesh, InstancedMesh.
- layouts: current packed, RS3 pack.
- shadows: cast+receive, receive.
- environments: day-clear, day-rain, night-clear, night-rain.
- fades: settled, mid.
- lods: LITE.lod1, FULL.lod1, LITE.lod2.
- families: card, lod2, library.opaque, library.cut, library.decal, emit, legacy.buildings, legacy.mall, legacy.ground, legacy.roads, legacy.roadsBand, legacy.sidewalk, legacy.sidewalkBand, legacy.props, legacy.leaves, legacy.lamps, legacy.signs, legacy.pools, cityx-ground-gfx2, depth.card, depth.lod2, depth.library.opaque, depth.library.cut, depth.library.decal, depth.emit, depth.legacy.buildings, depth.legacy.mall, depth.legacy.ground, depth.legacy.roads, depth.legacy.roadsBand, depth.legacy.sidewalk, depth.legacy.sidewalkBand, depth.legacy.props, depth.legacy.leaves, depth.legacy.lamps, depth.legacy.signs, depth.legacy.pools, depth.cityx-ground-gfx2.

A predicted key is customProgramCacheKey plus Three parameter deltas: vertexAlphas, batching, instancing, shadow state and light counts. Actual GPU rows retain full cache-key SHA-256. T3/T2 use FULL.lod1 plus LITE.lod2, matching rb1_gpu createRb1Server; LITE.lod1 is also censused but its T1 pool grouping is not a T3/T2 probe. Position/normal storage types alone do not enter WebGLPrograms keys; colour itemSize=4 sets vertexAlphas when vertexColors=true (lib/three.module.js:7612). Current XB3 prepare rejects RGBA; RS3 is conditional, with no warmth claim.

The static matrix keeps day/night × clear/rain × settled/mid explicit. The live harness uses __hp.setTime and weather.force, draws every state, and records exact before/after program keys. Only successful equal-key proofs below justify uniform-only pruning. Card faces/catalogue bank selection are real source inputs; per-chunk card materials retain the same factory key. No profile/define/object-layout equivalence is assumed.

| Profile | Boot | Family | States | Equal-key proof |
|---|---|---|---:|---|
| T3 | day | card | 8 | PASS |
| T3 | day | library.opaque | 8 | PASS |
| T3 | day | lod2 | 8 | PASS |
| T3 | night | card | 8 | PASS |
| T3 | night | library.opaque | 8 | PASS |
| T3 | night | lod2 | 8 | PASS |
| T2 | day | card | 8 | PASS |
| T2 | day | library.opaque | 8 | PASS |
| T2 | day | lod2 | 8 | PASS |
| T2 | night | card | 8 | PASS |
| T2 | night | library.opaque | 8 | PASS |
| T2 | night | lod2 | 8 | PASS |

## Status counts

| Profile | warmed | missing | uniform-only | unreachable | pending-XB8b2 | harness-unfaithful |
|---|---:|---:|---:|---:|---:|---:|
| T3 | 1 | 2 | 1 | 69 | 3 | 2 |
| T2 | 1 | 2 | 1 | 69 | 3 | 2 |

Unreachable rows identify absent chunk kinds, LOD2/decal non-casters and unsupported current object/ABI combinations. RS-conditional rows remain documented for RS3/RS10. Pending-XB8b2 rows model the absent ground key cityx-ground-gfx2 and require a rerun; factory probes do not certify future ring integration.

## MISSING

- T2 depth.card: `aa21b45aabd457c04df85d1ab34f5ab0849a5de0bab9fe28aebeb560f23a9f6d`, `gfx2:xb2:depth:v2:T2:xb2cff:packed:card`, cell -1,-23, first-minus-second Metal render 3.700 ms (/Users/macstudio/hp-world-work/jobs-out/RWARM/live-T2-day/live.json#ring_0/FULL.lod1/-1,-23/kitcard:fallback0/card/0).
- T2 depth.library.opaque: `1a469b6e8d6168ad13795a95c59607a3b3552296ab9a0cd4f098949cb8b1f4ca`, `gfx2:xb2:depth:v2:T2`, cell -1,-23, first-minus-second Metal render 3.400 ms (/Users/macstudio/hp-world-work/jobs-out/RWARM/live-T2-day/live.json#ring_0/FULL.lod1/-1,-23/albedo:512x512/opaque/0).
- T3 depth.card: `31362a8291a22d909e752ec78d722afa8f357ee89f52e5ec8bad723ae1b3f460`, `gfx2:xb2:depth:v2:T3:xb2cff:packed:card`, cell -1,-23, first-minus-second Metal render 3.600 ms (/Users/macstudio/hp-world-work/jobs-out/RWARM/live-T3-day/live.json#ring_0/FULL.lod1/-1,-23/kitcard:fallback0/card/0).
- T3 depth.library.opaque: `8781dc3b257bb8891c2c42634958a03b27b6e931febaa2e80e775e70a30dd781`, `gfx2:xb2:depth:v2:T3`, cell -1,-23, first-minus-second Metal render 3.700 ms (/Users/macstudio/hp-world-work/jobs-out/RWARM/live-T3-day/live.json#ring_0/FULL.lod1/-1,-23/albedo:512x512/opaque/0).

Timing is the nonnegative first-minus-second synchronous render duration for a draw that created a program; retain it as a Metal compile lower-bound proxy, with raw first/second durations in live evidence. It is not a D3D11 result or a decode/upload measurement. Programs created by one draw share a timingGroup; the sum charges that draw once. Per-cell attribution uses the probe cell, and worstCell is the cell with maximum summed missing-program deltas.

## Proposed registerWarm entries

```json
{
  "id": "ring.rwarm.depth.card.T2.015a2339fda47beb",
  "key": "aa21b45aabd457c04df85d1ab34f5ab0849a5de0bab9fe28aebeb560f23a9f6d",
  "family": "depth.card",
  "variant": "015a2339fda47beb",
  "materialSource": "js/gfx/materials/facade_card.js:431",
  "object": {
    "attributes": [
      {
        "name": "cardMetric",
        "itemSize": 4,
        "type": "Float32Array",
        "normalized": false
      },
      {
        "name": "color",
        "itemSize": 3,
        "type": "Uint8Array",
        "normalized": true
      },
      {
        "name": "gfxTint",
        "itemSize": 3,
        "type": "Float32Array",
        "normalized": false
      },
      {
        "name": "index",
        "itemSize": 1,
        "type": "Uint16Array",
        "normalized": false
      },
      {
        "name": "kitCard",
        "itemSize": 4,
        "type": "Float32Array",
        "normalized": false
      },
      {
        "name": "kitGlow",
        "itemSize": 4,
        "type": "Float32Array",
        "normalized": false
      },
      {
        "name": "kitIdentity",
        "itemSize": 4,
        "type": "Float32Array",
        "normalized": false
      },
      {
        "name": "kitNight",
        "itemSize": 4,
        "type": "Float32Array",
        "normalized": false
      },
      {
        "name": "normal",
        "itemSize": 3,
        "type": "Float32Array",
        "normalized": false
      },
      {
        "name": "position",
        "itemSize": 3,
        "type": "Float32Array",
        "normalized": false
      },
      {
        "name": "uv",
        "itemSize": 2,
        "type": "Float32Array",
        "normalized": false
      }
    ],
    "type": "Mesh",
    "castShadow": true,
    "receiveShadow": true,
    "customDepthMaterial": "gfx2:xb2:depth:v2:T2:xb2cff:packed:card"
  },
  "targets": [
    "scene"
  ],
  "profiles": [
    "T2"
  ],
  "tags": [
    "needs-shadow-render"
  ],
  "probe": {
    "id": "ring_0/FULL.lod1/-1,-23/kitcard:fallback0/card/0",
    "env": "day-clear",
    "fade": "settled"
  }
}
```
```json
{
  "id": "ring.rwarm.depth.card.T3.f0e4c5143d04d83d",
  "key": "31362a8291a22d909e752ec78d722afa8f357ee89f52e5ec8bad723ae1b3f460",
  "family": "depth.card",
  "variant": "f0e4c5143d04d83d",
  "materialSource": "js/gfx/materials/facade_card.js:431",
  "object": {
    "attributes": [
      {
        "name": "cardMetric",
        "itemSize": 4,
        "type": "Float32Array",
        "normalized": false
      },
      {
        "name": "color",
        "itemSize": 3,
        "type": "Uint8Array",
        "normalized": true
      },
      {
        "name": "gfxTint",
        "itemSize": 3,
        "type": "Float32Array",
        "normalized": false
      },
      {
        "name": "index",
        "itemSize": 1,
        "type": "Uint16Array",
        "normalized": false
      },
      {
        "name": "kitCard",
        "itemSize": 4,
        "type": "Float32Array",
        "normalized": false
      },
      {
        "name": "kitGlow",
        "itemSize": 4,
        "type": "Float32Array",
        "normalized": false
      },
      {
        "name": "kitIdentity",
        "itemSize": 4,
        "type": "Float32Array",
        "normalized": false
      },
      {
        "name": "kitNight",
        "itemSize": 4,
        "type": "Float32Array",
        "normalized": false
      },
      {
        "name": "normal",
        "itemSize": 3,
        "type": "Float32Array",
        "normalized": false
      },
      {
        "name": "position",
        "itemSize": 3,
        "type": "Float32Array",
        "normalized": false
      },
      {
        "name": "uv",
        "itemSize": 2,
        "type": "Float32Array",
        "normalized": false
      }
    ],
    "type": "Mesh",
    "castShadow": true,
    "receiveShadow": true,
    "customDepthMaterial": "gfx2:xb2:depth:v2:T3:xb2cff:packed:card"
  },
  "targets": [
    "scene"
  ],
  "profiles": [
    "T3"
  ],
  "tags": [
    "needs-shadow-render"
  ],
  "probe": {
    "id": "ring_0/FULL.lod1/-1,-23/kitcard:fallback0/card/0",
    "env": "day-clear",
    "fade": "settled"
  }
}
```
```json
{
  "id": "ring.rwarm.depth.library.opaque.T2.6c38257f5f56dbf2",
  "key": "1a469b6e8d6168ad13795a95c59607a3b3552296ab9a0cd4f098949cb8b1f4ca",
  "family": "depth.library.opaque",
  "variant": "6c38257f5f56dbf2",
  "materialSource": "js/gfx/materials/facade_card.js:431",
  "object": {
    "attributes": [
      {
        "name": "color",
        "itemSize": 3,
        "type": "Uint8Array",
        "normalized": true
      },
      {
        "name": "gfxAux",
        "itemSize": 4,
        "type": "Float32Array",
        "normalized": false
      },
      {
        "name": "gfxLayer",
        "itemSize": 1,
        "type": "Float32Array",
        "normalized": false
      },
      {
        "name": "gfxTint",
        "itemSize": 3,
        "type": "Float32Array",
        "normalized": false
      },
      {
        "name": "index",
        "itemSize": 1,
        "type": "Uint16Array",
        "normalized": false
      },
      {
        "name": "kitBld",
        "itemSize": 1,
        "type": "Float32Array",
        "normalized": false
      },
      {
        "name": "normal",
        "itemSize": 3,
        "type": "Float32Array",
        "normalized": false
      },
      {
        "name": "position",
        "itemSize": 3,
        "type": "Float32Array",
        "normalized": false
      },
      {
        "name": "uv",
        "itemSize": 2,
        "type": "Float32Array",
        "normalized": false
      }
    ],
    "type": "Mesh",
    "castShadow": true,
    "receiveShadow": true,
    "customDepthMaterial": "gfx2:xb2:depth:v2:T2"
  },
  "targets": [
    "scene"
  ],
  "profiles": [
    "T2"
  ],
  "tags": [
    "needs-shadow-render"
  ],
  "probe": {
    "id": "ring_0/FULL.lod1/-1,-23/albedo:512x512/opaque/0",
    "env": "day-clear",
    "fade": "settled"
  }
}
```
```json
{
  "id": "ring.rwarm.depth.library.opaque.T3.0e16ee8ccd86a098",
  "key": "8781dc3b257bb8891c2c42634958a03b27b6e931febaa2e80e775e70a30dd781",
  "family": "depth.library.opaque",
  "variant": "0e16ee8ccd86a098",
  "materialSource": "js/gfx/materials/facade_card.js:431",
  "object": {
    "attributes": [
      {
        "name": "color",
        "itemSize": 3,
        "type": "Uint8Array",
        "normalized": true
      },
      {
        "name": "gfxAux",
        "itemSize": 4,
        "type": "Float32Array",
        "normalized": false
      },
      {
        "name": "gfxLayer",
        "itemSize": 1,
        "type": "Float32Array",
        "normalized": false
      },
      {
        "name": "gfxTint",
        "itemSize": 3,
        "type": "Float32Array",
        "normalized": false
      },
      {
        "name": "index",
        "itemSize": 1,
        "type": "Uint16Array",
        "normalized": false
      },
      {
        "name": "kitBld",
        "itemSize": 1,
        "type": "Float32Array",
        "normalized": false
      },
      {
        "name": "normal",
        "itemSize": 3,
        "type": "Float32Array",
        "normalized": false
      },
      {
        "name": "position",
        "itemSize": 3,
        "type": "Float32Array",
        "normalized": false
      },
      {
        "name": "uv",
        "itemSize": 2,
        "type": "Float32Array",
        "normalized": false
      }
    ],
    "type": "Mesh",
    "castShadow": true,
    "receiveShadow": true,
    "customDepthMaterial": "gfx2:xb2:depth:v2:T3"
  },
  "targets": [
    "scene"
  ],
  "profiles": [
    "T3"
  ],
  "tags": [
    "needs-shadow-render"
  ],
  "probe": {
    "id": "ring_0/FULL.lod1/-1,-23/albedo:512x512/opaque/0",
    "env": "day-clear",
    "fade": "settled"
  }
}
```

### RS6b fix shape (described; not applied)

Use scene-target object entries with the exact geometry attributes and object type, profile and cast/receive flags. Retain customDepthMaterial owners. warmAll only calls compileAsync; after it, render one shadow update on the scene target exactly as kit warm layouts do. Mark depth descriptors needs-shadow-render. Do not pass targets:["shadow"]: core registerWarm throws Unknown warm target, including when facade factories invoke it internally. Do not pass core registerWarm into a per-cell card factory. Register once per profile/family/ABI/variant with stable unique ring.rwarm ids; share the material/owner and unregister once at teardown. A future shadow target API would also need an actual shadow pass; accepting a string alone cannot warm depth.

## Legacy CITYX tile-key result

Legacy warmup uses one tile {key:"0,0",x:0,z:0} (js/cityx.js:64). patchCityxDetail (js/cityx_handoff.js) places tile coordinates in uCityxCell, and its key encodes ground/minRadius/maxRadius/anchorCell rather than tile.key. Ring roads/props/signs/mall/lamps keep their legacy materials by the XB8b2 item 4 contract. The ten ring inputs have no such meshes/props where the census says absent; their status is unreachable for these inputs. No tile-specific compile is inferred. Ground cityx-ground-gfx2 remains pending-XB8b2.

## GPU / tier evidence

| Profile | Env | __hp.tier | __hp.gpu | C0 new | Probes | New |
|---|---|---:|---|---:|---:|---:|
| T2 | day | 2 | ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version) | 0 | 36 | 2 |
| T2 | night | 2 | ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version) | 0 | 36 | 2 |
| T3 | day | 3 | ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version) | 0 | 36 | 2 |
| T3 | night | 3 | ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version) | 0 | 36 | 2 |

Live complete: false; four fresh-boot replay proof: false. All asset failures, page errors, original snapshots, registry entries and per-program attribution are retained in live.json. Every browser uses the caller GPU lease, Metal, port 0 and closes its own resources.

## Rerun commands

Use RB1E=/Users/macstudio/hp-world-work/jobs-out/RB1 and OUT=/Users/macstudio/hp-world-work/jobs-out/RWARM (substitute a new owned evidence directory for future contracts). Run inside one gpulock lease; wrap each command with the job deadline helper.

```sh
node tools/qa/gfx/ring_variants.mjs --static --rb1 "$RB1E" --out "$OUT/static"
node tools/qa/gpulock.mjs run -- bash "$OUT/a3.sh"
node tools/qa/gfx/ring_variants.mjs --live --tier 3 --env day --rb1 "$RB1E" --out "$OUT/live-T3-day"
node tools/qa/gfx/ring_variants.mjs --live --tier 3 --env day --rb1 "$RB1E" --out "$OUT/replay-T3-day" --replay docs/gfx/ring_warm.json
node tools/qa/gfx/ring_variants.mjs --merge "$OUT/static" "$OUT/live-T3-day" "$OUT/live-T3-night" "$OUT/live-T2-day" "$OUT/live-T2-night" --json docs/gfx/ring_warm.json --md docs/gfx/RING_WARM.md
```

Repeat --live for T3/T2 × day/night, merge, then replay the same four fresh boots. After XB8b2 merges, rerun static and the four live/replay lanes with its real ground/material factories. After RS3 merges, rerun with its packed decoder and layouts (vertexAlphas=true); after RS10 merges, rerun real BatchedMesh chunks and batching parameter feeds. Until those implementations exist these rows are conditional/pending, not proofs.

## Limits

- XB8b2 ground factory/integration pending; ring OFF (O0).
- RS3/RS10 future ABI needs rerun.
- D3D11 untested; Metal render deltas only.
- 60 s drive after V0a; no K1 c/d or decode/upload verdict.

K1_RWARM {"t3Missing":2,"t2Missing":2,"t3CompileMsMetal":{"max":3.699999988079071,"sum":7.299999952316284,"worstCell":"-1,-23"},"t2CompileMsMetal":{"max":3.700000047683716,"sum":7.100000023841858,"worstCell":"-1,-23"},"warmable":false,"notWarmable":[],"pendingXB8b2":6,"branch":"none"}
K1 branch evidence: compile component only; a/b-blocked require unwarmable Three internals, warm requires all observed missing programs replayable and >10 ms max or per-cell sum, otherwise none. No K1 c/d or V0a decode/upload verdict.
