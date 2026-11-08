# Dormant NPC5 runtime

The five `js/npc5/` modules are a library with no game hook. Imports perform no IO, worker creation, preload, DOM access, renderer construction or prototype mutation. They do not import `js/assets.js` or register with XB7. The caller injects the central `assetURL`/`assetLiteURL` policy.

```js
const assets = createNpc5Assets({
  manifest, // npc5-bundle/1, with the runtime fields below
  contract, looks, kit, // optional published source_contract/npc_looks/look_kit
  tier: 1,
  resolveURL: (path, { variant }) => variant === 'lite'
    ? assetLiteURL(path) : assetURL(path),
  fetch: globalThis.fetch.bind(globalThis),
  signal, // optional pool lifetime
  decodeImage, // optional embedded PNG -> {width,height,close?}; no URL fetch
});
const npc5 = createNpc5Renderer({ assets, tier: 1, scene, renderer });
const result = await npc5.bind(actorRoot, { id: 'guide', distance: 12, stateKey: 'WORK' });
await npc5.update({ dt, time, night, wet, cameraPosition,
  actors: new Map([[actorRoot, { clip: 'Idle', dialogue: true, hold, helmet: false }]]) });
npc5.release(actorRoot);
npc5.dispose();
assets.dispose();
```

`bind(slot, look)` accepts a canonical/authored ID or `{id,distance,dialogue,stateKey,clip,hold,helmet,paletteHex}`. Slots are an Object3D, a stable primitive key, or `{id,root}`. A supplied root remains caller-owned. Each result is `{ok,root,error?,cancelled?}`; a failed load leaves the neutral/current visual and the diagnostic error. A new bind, or a changed LOD decision, retries deliberately. An unchanged update never repeatedly fetches a missing asset. `update(frame)` returns a promise for pending reconciliation and helmet work; callers can await it for deterministic QA. Frame actor maps use the normalized slot (Object3D itself, or `slot.id`). A camera vector supplies distances when no explicit distance is given.

`release` invalidates generations, cancels pending fetch/read/decompression work and returns leases. Successful leases stay live until the replacement attaches. Returning to the displayed LOD cancels any replacement still in flight. Stale completions cannot reattach, including release/reacquire of the same slot. `dispose` is idempotent. Renderer disposal leaves a shared asset pool alive unless `disposeAssets:true`; an injected lifetime signal disposes its owner. Clip/root/skeleton pose survives same-rig LOD changes; a changed sex or `runtime.rigId` creates a new rig.

The pool exposes `resolveLook`, `plan`, `acquire`, `reserveRuntime`, `trim`, `info` and `dispose`. `acquire({look,lod,state},{signal})` yields a refcounted lease with parsed `gltfs`, `textureMap`, selected descriptors and `release`. A pool belongs to one tier. Completed unreferenced Hero textures form an LRU; other allocations and unused file buffers are released immediately. `trim` evicts idle allocations. Renderer geometry is shared by stream/part/runtime identity and released on its last reference. The rig retains only cloned bones, binds and clips when a source lease ends.

The published `npc5-bundle/1` remains the source manifest. The runtime extension below is explicit because the source/body receipts do not contain a finished atlas/LOD bundle. These fields are not a claim that host output exists:

| Field | Meaning |
| --- | --- |
| `manifest.sourceContractSha256` | Required when `contract` is supplied; SHA-256 of `JSON.stringify(parsedContract)`. |
| `looks[].states[].parts[full/lite][hero/l0/l1/proxy]` | Part IDs for each explicitly authored state and stream. The published l0/l1 mapping is extended with hero/proxy. No fetch to discover an absent stream. |
| `look.runtime` | `rigId`, measured `sourceCrownHeightM`, optional `faceMorphs`, `hairHelmet`, `reflectiveTrim`, `recognition`. Published look, face, palette, recognition and hair data can be joined from injected `contract/looks/kit`. |
| `part.runtime` | Optional mesh selector `node`/`meshIndex`/`primitive`; tint `format:garment|part`, constant `slots[4]`, `group`, `maskId/lumaId/patternId`, `garmentRoughness[4]`, `footRoughness`, `patternScale[2]`, `patternRect[4]`, `coverage`. |
| Part surface data | `material`, optional `roughness[4]`, `metalness[4]`, `effects[4]`, `fixedHex[3]`. Effects are reflective channel (0 off,1 R,2 G,3 B,4 all), emissive cone, silk sheen, fixed-triplet flag. The last flag is generated from `fixedHex`. O04 bands and silk defaults are derived; G07/G08 lime trim is a look uniform. Only `flashlight` with `emissiveCone:true` emits. |
| Part placement | `runtime.socket` overrides the first published socket. Rigid GLB transforms are metres relative to that socket. Two-hand parts declare both hand sockets or `twoHanded:true` and contain `grip_L`. |
| Texture envelope | Preserve `file:{path,bytes,sha256}` for the embedded KTX2/PNG itself. Add `runtime.envelope:{file:<GLB descriptor>,bufferView,bufferViewSha256?}`. Legacy runtime-only fixtures may instead put the GLB in `file` and use `bufferView`. `contentSha256` always hashes the embedded image bytes. |
| Texture selection | `page:A|B|C|impostor`, `hero:boolean`, `variant:full|lite`, allocation ID and complete mips. Page IDs may also come from the atlas. `samplerMaxLevel` limits sampling; allocated tail mips remain charged. |
| Dropped signatures | Live carrier/proxy parts declare `runtime.signatureIds:[D4 designId]` when a silhouette is integrated/painted. Missing signature metadata fails closed when a published recognition row is supplied. This is a structural check; NK1o certifies visible recognition. |

All parts and textures use relative file descriptors with byte counts and SHA-256. GLB envelopes reject external buffers/images, missing/out-of-range bufferViews/accessors, sparse accessors, unsupported primitive modes/codecs, and malformed skins. If a published `skin` descriptor is present, original ordered joint names and inverse-bind bytes are verified before parsing. Actual meshes must share the original 24-joint rest/bind palette, with all finite weight sums. Merging concatenates vertices; it never welds UV, morph, normal, slot or skin discontinuities. Morph names/deltas survive; rigid props get a single original joint after metre-space socket placement. Each part's triangle count is checked, as are L0 <=8000, L1 <=2000 and proxy exactly four triangles.

KTX2 comes directly from the verified GLB bufferView. Supported data is RGBA8 UNORM, complete mip levels, uncompressed or zlib supercompression 3 using native `DecompressionStream('deflate')`. No Basis/KTX worker or download is created. DFD, ranges, levels, content/optional decoded-mip hashes and padded atlas rectangles are verified. Uploaded DataTextures are linear, clamp-wrapped, with explicit mips and an explicit maximum sampled mip. Hero PNG image buffers use an injected decoder or `createImageBitmap`, require 8-bit noninterlaced layout, and generate a complete GPU mip chain. PNG R/RG/RGB inputs upload as RGBA8; accounting charges that actual expansion. Malformed input releases its reservations.

| Tier | Resident texture limit | First non-Hero payload | Hero cap | Hero LRU reserve |
| --- | ---: | ---: | ---: | ---: |
| T0 | 16 MiB | 2 MiB | 0 | 0 |
| T1 | 32 MiB | 2 MiB | 1 | 4 MiB |
| T2 | 64 MiB | 4 MiB | 2 | 8 MiB |
| T3 | 96 MiB | 4 MiB | 4 | 24 MiB |

Reservations charge pending plus live transition textures, bone textures, generated float morph textures and the full Hero reserve. Hero-cap losers release before winners request. T0/T1 cannot acquire L0 or A/B pages; non-Hero near uses L1, and T1 Hero uses only lite textures <=512. First request is the required stream, with no eager A/B load. `chooseNpc5LOD` delegates distance bands to NPC4 (including four-metre directional hysteresis), then chooses Hero <=7m/dialogue subject to caps; remaining T2/T3 near/mid/far is L0/L1/proxy. Far frame/direction UV selection and authored proxy imagery must arrive in the upstream bundle; this library does not synthesize recognizable art.

`info()` returns resident/pending/charged bytes, allocation refs/state, raw retained buffers, pending file bytes, parsed/merged/actor geometry bytes, lifetime raw and delivered-response payload, requests/failures, initial payload, active per-look submitted calls/triangles, Hero count/pending and disposed state. `transferPayload` counts delivered fetch body bytes, not inaccessible compressed network-wire bytes. Calls/triangles exclude scene shadow passes and retain degenerate hidden-part indices. These are tracked allocations, not measurements of driver overhead or whole-game VRAM. Payload enforcement covers the selected first non-Hero stream; production profile/world-union verification remains upstream/host acceptance.

PackedTint is one actor material with per-draw uniforms and a shared program. Class-A RGBA weights use the skin remainder; PartTint RGB weights use A luma and constant `aSlot`; all16 colours convert from sRGB once. Pattern ink is slot12; each prop keeps its own fixed13–15 triplet. All D4 roughness/metal values include trumpet .25/.8, reflective `.25*uNight` at T2+, silk sheen .3 at T3 and flashlight emission at T2+. Palette/night/rain do not change defines or cache keys. NPC5 preserves prior compile hooks and composes prior keys under XB4 prototype accessors. It is deliberately unregistered with XB7 (`isActorMaterial=false`), so XB4 handles built-in materials without XB7's uniform cloth classifier. The r186 public render-target reset in `bindDraw` refreshes uniforms across adjacent groups using the same material; browser verification of this final path remains open.

Rig order is hold.before -> clip -> D4 age offsets -> build/face morphs/root scale -> hold.apply. Source normalization and all12 metre sockets are preserved. `hold:{propId:<part ID>,right:[x,y,z],...}` follows a merged `grip_L`; external `twoHandProp` is also supported. `helmet:true` (or a RIDING state) lazily calls actual `helmetGeometry`. Helmet vertices join the final existing group and use the actor's material, so L0/L1 keep two/one groups. Hair compress/hide creates a private reversible variant, with extra morph allocation charged. W01 moves to S_BACK; other headwear hides. Shape fit on final D4 art, all-state signatures, production draw budgets and full host LOD/payload verification remain mandatory.

The committed test constructs tiny GLB/KTX2/PNG buffers in memory. It proves API, numeric colour, lifecycle, composition and bounds behaviour. The run's earlier browser harness used multiple launches and only procedural planes; it is not accepted shader-pixel evidence for the final files. No final style, performance, real asset, owner recognition or GPU acceptance is claimed. See `docs/NK1l_REPORT.md` for unresolved gates and next-owner work.
