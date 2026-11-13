# RWARM — RS1 enumeration

STATUS: NO-GO: A3 baseline card/LOD2 programs exceed Metal fragment texture-unit limit 16

Pinned base / dispatch HEAD: `194f5a7b33163f27693f21fbf68795b3a9a66194`; branch: `mac/RWARM`. No diff used the stale local noibo ref. Evidence root E: `/Users/macstudio/hp-world-work/jobs-out/RWARM`.

RB1 input SHA-256: `a68590c62f155776afbe6b84c62df0d72e717fc6a4d57511c4008d3d39b5fe0e`; every ring file/fullFile hash passes. Harness SHA-256: `4d1159d6e4140d57361610a24a6ea0f08d43dba6163dcb9d9f26e33f38758fea`. JSON SHA-256: `81a7163af2ec6d7bf7869fae86573a979d5ac890539c30e39e486a182d5b2ef9`; 41139 bytes (limit 65536). Source fingerprints are in ring_warm.json and static/static.json.

Decoded all ten cells including smallest -1,-23 and ring_9 = 14,-15. 7296 explicit Cartesian rows (3648 per profile), 70 census rows, 78 chunks. All observed raw attribute shapes are retained, including normalized flags and index storage.

| LOD / kind | Chunks |
|---|---:|
| FULL.lod1/card | 10 |
| FULL.lod1/lod2 | 10 |
| FULL.lod1/opaque | 17 |
| LITE.lod1/card | 10 |
| LITE.lod1/lod2 | 10 |
| LITE.lod1/opaque | 11 |
| LITE.lod2/lod2 | 10 |

| Profile | warmed | missing | uniform-only | unreachable | pending-XB8b2 | harness-unfaithful |
|---|---:|---:|---:|---:|---:|---:|
| T3 | 1 | 2 | 1 | 69 | 3 | 2 |
| T2 | 1 | 2 | 1 | 69 | 3 | 2 |

Counts describe compact evidence rows; the external matrix retains every object/layout/shadow/environment/fade axis. Pending rows cover absent XB8b2 ground and LOD2 instance contracts. Conditional RS3/RS10 rows are not runtime reachability or warmth claims.

## Native evidence and missing programs

- T2/day: __hp.tier=2; __hp.gpu=ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version); C0=0; probes=36; new programs=2; /Users/macstudio/hp-world-work/jobs-out/RWARM/live-T2-day/live.json.
- T2/night: __hp.tier=2; __hp.gpu=ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version); C0=0; probes=36; new programs=2; /Users/macstudio/hp-world-work/jobs-out/RWARM/live-T2-night/live.json.
- T3/day: __hp.tier=3; __hp.gpu=ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version); C0=0; probes=36; new programs=2; /Users/macstudio/hp-world-work/jobs-out/RWARM/live-T3-day/live.json.
- T3/night: __hp.tier=3; __hp.gpu=ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version); C0=0; probes=36; new programs=2; /Users/macstudio/hp-world-work/jobs-out/RWARM/live-T3-night/live.json.

- T2 depth.card: `aa21b45aabd457c04df85d1ab34f5ab0849a5de0bab9fe28aebeb560f23a9f6d`, cell -1,-23, 3.700 ms Metal render delta, `gfx2:xb2:depth:v2:T2:xb2cff:packed:card` (/Users/macstudio/hp-world-work/jobs-out/RWARM/live-T2-day/live.json#ring_0/FULL.lod1/-1,-23/kitcard:fallback0/card/0).
- T2 depth.library.opaque: `1a469b6e8d6168ad13795a95c59607a3b3552296ab9a0cd4f098949cb8b1f4ca`, cell -1,-23, 3.400 ms Metal render delta, `gfx2:xb2:depth:v2:T2` (/Users/macstudio/hp-world-work/jobs-out/RWARM/live-T2-day/live.json#ring_0/FULL.lod1/-1,-23/albedo:512x512/opaque/0).
- T3 depth.card: `31362a8291a22d909e752ec78d722afa8f357ee89f52e5ec8bad723ae1b3f460`, cell -1,-23, 3.600 ms Metal render delta, `gfx2:xb2:depth:v2:T3:xb2cff:packed:card` (/Users/macstudio/hp-world-work/jobs-out/RWARM/live-T3-day/live.json#ring_0/FULL.lod1/-1,-23/kitcard:fallback0/card/0).
- T3 depth.library.opaque: `8781dc3b257bb8891c2c42634958a03b27b6e931febaa2e80e775e70a30dd781`, cell -1,-23, 3.700 ms Metal render delta, `gfx2:xb2:depth:v2:T3` (/Users/macstudio/hp-world-work/jobs-out/RWARM/live-T3-day/live.json#ring_0/FULL.lod1/-1,-23/albedo:512x512/opaque/0).

- BASE LINK FAILURE T2/day: gfx_kit_card_T2 — FRAGMENT shader texture image units count exceeds MAX_TEXTURE_IMAGE_UNITS(16); gfx_kit_l2_T2 — FRAGMENT shader texture image units count exceeds MAX_TEXTURE_IMAGE_UNITS(16) (/Users/macstudio/hp-world-work/jobs-out/RWARM/live-T2-day/live.json).
- BASE LINK FAILURE T2/night: gfx_kit_card_T2 — FRAGMENT shader texture image units count exceeds MAX_TEXTURE_IMAGE_UNITS(16); gfx_kit_l2_T2 — FRAGMENT shader texture image units count exceeds MAX_TEXTURE_IMAGE_UNITS(16) (/Users/macstudio/hp-world-work/jobs-out/RWARM/live-T2-night/live.json).
- BASE LINK FAILURE T3/day: gfx_kit_card_T3 — FRAGMENT shader texture image units count exceeds MAX_TEXTURE_IMAGE_UNITS(16); gfx_kit_l2_T3 — FRAGMENT shader texture image units count exceeds MAX_TEXTURE_IMAGE_UNITS(16) (/Users/macstudio/hp-world-work/jobs-out/RWARM/live-T3-day/live.json).
- BASE LINK FAILURE T3/night: gfx_kit_card_T3 — FRAGMENT shader texture image units count exceeds MAX_TEXTURE_IMAGE_UNITS(16); gfx_kit_l2_T3 — FRAGMENT shader texture image units count exceeds MAX_TEXTURE_IMAGE_UNITS(16) (/Users/macstudio/hp-world-work/jobs-out/RWARM/live-T3-night/live.json).

All four real lanes finished; C0 created zero programs in every kit and XB3 layout. Four fresh replay boots created zero programs after the four depth descriptors were registered and a shadow update rendered. The card/LOD2 programs are already present in W before the harness and remain non-runnable. Accordingly complete/replayComplete/warmable certification flags remain false; this is a required FAIL, not a missing-data or GPU-admission-only result.

The initial T3/day attempt is retained at live-T3-day-attempt-1/live.json. Before the baseline link diagnostic stopped that attempt it observed the same two missing depth key hashes, with card delta 3.100000023841858 ms and opaque depth delta 69 ms. The final four-lane dataset below uses the retried capture with a single matching harness source hash. These lower-bound render deltas are sensitive to prior driver work; a fresh browser does not establish a cold driver cache. Do not discard the initial 69 ms observation or treat the later <4 ms values as a cold-compile guarantee.

Timing records first-minus-second render duration only for a draw creating a program. Programs sharing one draw share timingGroup and are charged once in sums. worstCell is the maximum per-cell sum. This is the compile component proxy requested by RS1, not a decode/upload or total-main-thread verdict.

### Allowed asset load failures

- /assets_lite/npc4_P1_l0_f0.glb — HTTP 404.
- /assets_lite/npc4_P2_l0_f0.glb — HTTP 404.
- /assets/audio/ambience/ambience-rain.ogg — HTTP 404.
- /assets/audio/ambience/ambience-street.ogg — HTTP 404.
- /assets/audio/sfx/sfx-gust.ogg — HTTP 404.
- /assets/horizon/land.png — HTTP 404.
- /assets/lechan.glb — HTTP 404.
- /assets/N1_Nam.glb — HTTP 404.
- /assets/n2s/N1_body_male.glb — HTTP 404.
- /assets/npc4_P2_l0_f1.glb — HTTP 404.

### Link-failure ownership and replay limits

The failing visible programs existed in W before C0/probes; each live.json records their ids, cache keys and LINK_STATUS. Both tiers and both environments reproduce the limit. Their custom keys include the existing xb4 shadow/cloud/light-grid suffixes. No shader, texture budget, flag or runtime file was changed to bypass the native limit. The four proposed depth entries are replay-demonstrated, but warmable=false remains the overall uncertified result because the visible card and LOD2 programs cannot link.

## Proposed registerWarm entries / RS6b hazards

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

Use the descriptors in docs/gfx/RING_WARM.md. Scene-target entries must retain actual attributes, Mesh/BatchedMesh/InstancedMesh identity, cast/receive flags, profile and customDepthMaterial. warmAll has no shadow pass: issue one real shadow update for needs-shadow-render entries. Both facade factories reproduce Unknown warm target if given core registerWarm, because their depth registration uses shadow. Separate real factory calls without automatic registration from one stable deduplicated owner registration; repeated per-cell card ids throw. These fixes are described, never applied.

Legacy CITYX warm uses tile 0,0. patchCityxDetail keeps coordinates in uCityxCell; its cache key encodes ground/radii/anchorCell, excluding tile key. The ten ring payloads contain no legacy meshes/props. Source and optional real factory key checks are recorded without claiming future ring integration.

## Verification

- PASS A0: requires.json + inputs.json; 39 checks. Command: `node E/deadline.mjs 60 node E/a0.mjs`.
- PASS A1: a1-final.log, a1-plain.log, a1-final-base-red.log. Command: `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_rwarm_variants.test.mjs`.
- PASS A2: a2.log + static/static.json. Command: `node tools/qa/gfx/ring_variants.mjs --static --rb1 RB1E --out E/static`.
- FAIL A3: a3.log, a3-admission1.log, a3-admission2.log, live/replay directories if present. Command: `node E/deadline.mjs 3600 node E/a3_queue.mjs`.
- PASS A4: a4.json. Command: `merge twice; compare JSON and Markdown bytes`.
- PASS A5: a5-regression.log, a5-brand.log, a5-selector.log, base-compare.json. Command: `named regression, brand grep, supplied test_select --base PIN --run --no-cache`.
- PASS A6: a6.json. Command: `git diff --quiet PIN -- js content lib assets index.html KNOWLEDGE.md; scope/Provides`.

`TEST_SELECT pass=804 fail=18 files=58 ms=1488671 skip=10`

Selector full=false, 58 files. 18 failing test cases have identical normalized cause bodies on detached pinned BASE; zero added failures. Sixteen are base/env (Linux /proc, prctl/supervisor fixtures or shared GPU-admission timeouts); two are inherited Pages source-text/refusal findings. Existing selected browser tests were attempted headless through gpulock, as required. No full suite ran.

The selected Linux watchdog fixtures retained their own processes after /proc errors. Cleanup only signalled explicit PIDs after rechecking descent from this session’s recorded shell and cwd inside RWARM/base; process-audit.json and process-cleanup.json retain the verification. No process was selected for signalling by name, port, command line or base SHA.

Incidental: none. No existing file was edited. Runtime/content/assets/lib/index.html/KNOWLEDGE.md remain byte-identical to pinned BASE; js has no ring_variants importer. The temporary detached BASE worktree was removed after comparison (base-cleanup.json). Seven new tests pass plain and preloaded with zero skips. Both real warmup hazard tests are green on BASE; the five export/ABI/id/determinism tests fail on BASE with RWARM missing assertions.

## Gaps and reruns

D3D11 untested. The 60 s boundary drive belongs after V0a. K1 c/d belongs to V0b; this report never decides those branches or decode/upload cost. After XB8b2, rerun actual LOD2 instances + cityx-ground-gfx2; after RS3 rerun packed RGBA ABI; after RS10 rerun actual BatchedMesh ring feeds. Full commands are in RING_WARM.md and E/a3.sh.

Mac compatibility replaces gpulock with mac_gpulock. Its CLI hard-caps lease admission at 180 s and command runtime defaults to 300 s; the owned queue wrapper calls the same acquireGpu API with a bounded wait, then the required CLI with --timeout-sec 3600. The entire attempt is still bounded by E/deadline.mjs 3600, uses the inherited physical lease and opens at most one Chrome at a time. Failed admission attempts acquired zero leases and opened zero browsers.

## RWARM (2026-11-13)

Per-cell card ownership does not imply a distinct shader: faces, hour, wetness and fade live in uniforms. Geometry ABI still matters: RGBA colour selects vertexAlphas, and batching/instancing select different Three programs. Prove active-key equivalence in a faithful control before pruning uniform axes.

The registry accepts scene/post/screen, never shadow. Retain the exact object layout and customDepthMaterial, warm via scene entries and explicitly render shadow maps. Keep stable unique ids per profile/family/ABI rather than registering each cell. XB8b2 LOD2 instances and cityx-ground-gfx2 stay pending until their actual integration exists. KNOWLEDGE.md is read-only; this lesson is recorded here.

K1_RWARM {"t3Missing":2,"t2Missing":2,"t3CompileMsMetal":{"max":3.699999988079071,"sum":7.299999952316284,"worstCell":"-1,-23"},"t2CompileMsMetal":{"max":3.700000047683716,"sum":7.100000023841858,"worstCell":"-1,-23"},"warmable":false,"notWarmable":[],"pendingXB8b2":6,"branch":"none"}
K1 branch evidence: observed final matching-harness dataset only; baseline sampler-limit failures block certification and a final K1 decision. Initial failed-attempt 69 ms delta remains in the evidence above. max/worstCell sums T3={"missing":2,"max":3.699999988079071,"sum":7.299999952316284,"worstCell":"-1,-23","worstCellSum":7.299999952316284,"timingGroups":2}, T2={"missing":2,"max":3.700000047683716,"sum":7.100000023841858,"worstCell":"-1,-23","worstCellSum":7.100000023841858,"timingGroups":2}; replayComplete=false; pending contracts excluded from live proof.
STATUS: NO-GO: A3 baseline card/LOD2 programs exceed Metal fragment texture-unit limit 16
