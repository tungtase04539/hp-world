# XB3 material API and integration contract

This library is inert until constructed. No game module imports it. The integration owner enables it behind GFX2 and supplies a profile ID from X0d; touch input never selects quality. The generated catalogue is `content/gfx/materials.json`, provenance is `content/gfx/provenance.json`, and fixed capacities are in `content/gfx/material_residency.json`.

## Construction and cell lifetime

```js
import { createMaterialLibrary } from './materials/library.js';
const library = createMaterialLibrary({
  renderer, profile, catalog, residency,
  texManifest,                 // object, same-origin URL, or absent
  wetUniform: WEATHER_WET_U,    // passed by XB2 / XB4-H; XB3 never imports weather.js
  msaa: sceneTarget.samples > 0,
  registerWarm,                // optional X0d registerWarm, passed by the hook owner
});
await library.ready;
const lease = await library.acquire(cellMaterialIds);
// acquire reserves slots and transcodes; tick uploads complete colour/nrao pairs.
// Keep a cell hidden until its queued uploads have drained.
function frame() { library.tick(); }
const placement = library.place('XD5/wall_plaster_white_a');
const material = library.material(placement.poolKey, placement.kind);
const mesh = new THREE.Mesh(geometry, material);
geometry.userData.gfxMaterialId = 'XD5/wall_plaster_white_a';
library.prepare(geometry); // mandatory, also for geometry subsequently added to BatchedMesh
for (let v = 0; v < geometry.attributes.position.count; v++) {
  library.setInstance(geometry, v, 'XD5/wall_plaster_white_a', {
    paintHex: '#A9CBB8', shelter: 0.8, mode: 0, offset: [0.21, 0.13],
  });
}
// Before Start: supply the actual scene, lights, fog, environment and shadow policy.
await library.warm(renderer, camera, scene);
// Unload this cell only after its meshes stop rendering:
library.release(lease);
// At the library's end of life: remove/dispose consumer meshes, then:
library.dispose();
```

`ready` completes manifest/capability setup and pool allocation. `acquire(ids)` returns `{slots:[{uid,poolKey,kind,layer,...}]}`; IDs can be a catalogue UID or an unambiguous local ID. The promise completes transcoding/queueing, not the frame-sliced GPU uploads. `tick(n?)` uploads at most `n` layer pairs; the default comes from catalogue `render.uploadSlice`. `stats().pendingUploads` is the drain signal for the integration's loading barrier. The application must call `tick` while loading as well as every active frame. `release` is refcounted, rejects a repeated release, and leaves data cached until LRU reuse. Overflow throws with the pool key; a failed reservation rolls back the whole lease.

`place(id)` returns `{poolKey,kind,layer}`. A texture row has `layer:null` until acquired, and again after its last lease is released. Flat slots (`flat:glass`, `flat:metal`) need no texture lease. `material(poolKey,program,opts?)` caches exactly one material per pair/program. Only `name` and values equal to the fixed state are accepted in `opts`; maps, envMap, defines, opacity, skin, morph and instance/batch colour options are refused.

`capacities` is an optional numeric capacity or `{[poolKey]:capacity}` override for QA and small scenes. Production uses the residency profile and effective capability set. Pools not present in the measured residency set have zero reserved capacity: `ready` leaves them unallocated and `acquire` throws instead of inventing a capacity. Consumers needing these optional ground-decal shapes or T0 non-ground rows must supply an explicitly budgeted capacity plan. Mask pools are allocated on `maskArray()` or mask acquisition, not during ordinary material setup.

`info()` returns profile, effective transcode caps, selected `extraMipSkip`, pool keys/targets/capacities, allocation state, fallback pools and program keys. `stats()` reports GPU `allocated` separately from `cpuRetainedBytes`. The CPU total includes destination copies (`cpuBytes`), layer tables (`cpuTableBytes`), queued source mips (`cpuPendingBytes`) and the extra batch parameter rows (`batchParamBytes`). Existing counters retain their meanings. The only diagnostic key directly assigned by XB3 is `window.__hp.gfx.mat={info,stats}`. Its texture-system dependency owns its separate X0e `.tex` diagnostic. Neither replaces the `gfx` object.

## Attribute feed and mapping

`prepare(BufferGeometry | InstancedMesh | Mesh)` creates missing attributes explicitly. Never rely on WebGL generic attribute defaults. Existing compatible attributes are preserved; incompatible instance/vertex layouts throw. `prepare` supplies UV and computes normals only if absent. Set `geometry.userData.gfxMaterialId` when a geometry has no material yet; otherwise prepare can choose the first live row in its material's pool. A plain geometry without a row hint uses the library's first acquired row. Always write all intended vertex/instance values before displaying a multi-material selection.

| Attribute | BufferGeometry / merged mesh | InstancedMesh | Default |
|---|---|---|---|
| `gfxLayer` | vertex float | instance float | `place(row).layer` |
| `gfxTint` | vertex vec3 | instance vec3 | `(0,0,0)` sentinel |
| `gfxAux` | vertex vec4 | instance vec4 | `(0,0,0,1)` |
| `color` | normalized Uint8 RGB per vertex | normalized Uint8 RGB per vertex | white |

`color` is canyon AO from XB2, independent of paint tint. `vertexColors` is always enabled for opaque/cut. `instanceColor`, `BatchedMesh.setColorAt`, RGBA vertex colours, morph targets and skinned meshes are forbidden in this family. XB7 needs its own explicitly budgeted actor programs for skin/morph.

`gfxAux=(shelter,mode,offsetU,offsetV)`. Shelter zero is exposed; an awning typically supplies 0.7–0.9. `setInstance(target,index,id,{paintHex?,shelter?,mode?,offset?})` writes one vertex on a plain geometry or one instance on InstancedMesh. Validate acquired placement against the mesh's pool before combining geometry. Its default offset is `[0,0]`; prepare's explicit missing-attribute default remains the specified `(0,0,0,1)`.

| Mode | Coordinates |
|---:|---|
| 0 | dominant world-normal box axes, metres divided by tileM |
| 1 | world top XZ, metres divided by tileM |
| 2 | authored UV in metres divided by tileM; XB2 aligns roof UVs to slope |
| 3 | authored unit UV for atlas cells/cards |
| 4 | trim U in metres divided by tileM; V already inside its strip |

Non-tiling layers clamp U/V in the shader; U-only layers clamp V. Samplers themselves repeat. World box tangent frames choose an orientation for each signed normal axis. Authored modes use derivatives; their bitangent points toward image row zero, matching X0e's OpenGL normal convention. Bevels can reveal dominant-axis seams. Per-building UV offsets must be world anchored and seeded by the consumer.

## BatchedMesh

```js
library.prepare(sourceGeometry);
const batch = new THREE.BatchedMesh(maxInstances, maxVertices, maxIndices, material);
const geometryId = batch.addGeometry(sourceGeometry);
const instanceId = batch.addInstance(geometryId);
batch.setMatrixAt(instanceId, matrix);
const feed = library.batchParams(batch);
feed.set(instanceId, materialId, {paintHex, shelter, mode, offset});
// feed.texture is an RGBA32F DataTexture, also batch._matricesTexture in r186.
```

The r186 vertex ID is `getIndirectIndex(gl_DrawID)`; its own fallback maps gl_DrawID to `_gl_DrawID` without ANGLE multi-draw. XB3 preserves the square matrix region and its width, then appends two RGBA texels per maximum instance: `(layer,tint.r,tint.g,tint.b)` and `(shelter,mode,u,v)`. The original square occupies `width*width` texels; parameters start there. Three binds `batchingTexture` per draw even when multiple batches share a material, so this avoids stale per-material sampler bindings. No extra program key or custom per-material texture is introduced. The extra rows are counted separately in `stats().batchParamBytes`; normal BatchedMesh matrix bytes remain the engine's responsibility.

Do not resize or copy a prepared batch. Rebuild it and call `batchParams` again; `.set` rejects changed capacity/texture identity. Bounds, instance transforms, visibility and sorting remain Three's own mechanisms. One batch must contain one acquired pool/program. The probe compares three differently textured/tinted walls with the vertex-attribute feed.

## Tokens, wet response and trim helpers

```js
import {createTokens,clampLum,paintLinear} from './materials/tokens.js';
const tokens=createTokens(catalog);
tokens.token(tokenId);
tokens.resolve(idOrUid);
tokens.variantForAge(family, age);
tokens.tintFor(paintHex, row);
tokens.layerParams(row, profile);
import {wetParams,wetApply} from './materials/wet.js';
wetApply({albedoLin,rough}, wetness, shelter, vertical, wetParams(tok));
import {stripUV,remapGeometryV} from './materials/trim.js';
stripUV(row, stripIndex, v);
remapGeometryV(geometry,row,stripIndex);
```

These helpers have no Three, DOM, worker, network or game dependency. Class values are XD1 over XD5; an authored XD5 row metal override remains effective. The builder finds overrides by comparing row `tokens.metal` with XD5 `tk.json`, not a nonexistent `metalOverride` source field. Tint is paint sRGB converted to linear divided by token typical linear RGB. Only tint-enabled textures receive that multiplier. The resulting luminance is clamped back into XD1 dark..light. Flat slots use linear paint directly, or token typ for the zero sentinel. Age never enters GLSL: two-state XD5 families switch at 0.45; four-state plaster uses quartiles.

XD6 wet rows override XD1 wet values. The common surface exposure is `(1-shelter)`, multiplied by 0.55 on vertical faces. Slopes interpolate that factor with `abs(worldNormal.y)`. Albedo is multiplied by `mix(1,albedoWetMul,w*exposure)`, then its saturation relative to linear luminance by `mix(1,satWetMul,w*exposure)`; roughness mixes toward `roughWet` at the same exposure. Porosity is metadata for XD6, not an extra wet multiplier. XD1 fallback keeps its original porous darkening and roughness target, with neutral saturation and provisional dryTimeMul=1. T0 applies darkening only. `wet.uniform` is the supplied object; `wet.set(w)` clamps a finite value to 0..1. XB2/XB4-H must pass the existing `WEATHER_WET_U` exported by `js/weather.js`.

Use `row.measuredStrips=textureManifestRow.strips` and `row.loadedH=selectedHeight` when available. X0e measured `rawPx/px/v0/v1` already includes its inset and is not inset twice. Nominal strips use 6 px at 2048, scaled with loaded height, so their normalized inset stays 6/2048. `remapGeometryV` updates only the existing UV V component.

## Pool and layer table

```js
import {createPool,writeLayerTable,TABLE_ROWS} from './materials/pool.js';
const pool=createPool({key,capacity,profile,renderer,w,h,levels,target,
  mapKind,flatSlots,withTable,anisotropy,fallback,cpuBacked});
const layer=pool.acquire(uid); // optional second argument pins a twin to this layer
pool.setParams(layer, params);
pool.enqueue(layer, neverUploadedSourceTexture);
pool.tick(n);
pool.release(uid);
pool.bytes();
pool.dispose();
```

Colour pool keys are `albedo:WxH`, `albedoA:WxH`, `decal:albedo:WxH`, `decal:albedoA:WxH`, and `mask:WxH`, shared across all render classes. Decal opaque and alpha payloads need distinct arrays because X0e's ETC2 transcode targets differ. Each material colour pool has its own paired `nrao:<colour-key>` with identical slots; T0 has none. The primary colour allocator chooses the LRU slot and pins its nrao twin to that slot. Live or pending-upload slots cannot be evicted. No array grows after creation.

The target, size and mip chain must match exactly. All maps use X0e `pickVariant`, effective `predictFormat`, and runtime anisotropy policy copied by the builder from `tex_rules.json`. Colour/decal pools are sRGB; nrao/masks have no colour space. Actual chain bytes use block rounding and allocated depth, never just occupied layers. The residency tool additionally reserves token-fallback storage and layer tables. Card rows have albedo only by X0e contract: their nrao twin slot is reserved but never sampled/uploaded, using neutral normal/AO and token roughness. This prevents an intentionally absent card nrao from forcing the entire shared pool into token fallback.

If the manifest or any required file in a pool is unpublished, that entire pool is a 4×4 RGBA8 DataArrayTexture with the same program. Token albedo stores sRGB typ; metal-mask alpha stores token metalness; nrao stores neutral XY, roughTyp and AO=1. The library logs once per construction and lists these pools. Empty mask fallback is black (no puddle coverage). Flat slots are additional table columns, not array layers, so they do not add texture capacity.

**Observed r186 limitation:** the requested no-copy destination allocates with `source.dataReady=false`, and Node tests verify the per-mip `copyTextureToTexture(src,dst,null,Vector3(0,0,layer),0,level)` contract. Actual Chromium testing found that the vendored renderer binds compressed arrays but omits `isCompressedArrayTexture` from its later `isDst3D` check. The copy issues a 2D upload and fails. Its format conversion also omits destination colour space. XB3 does not change the vendor: the pool detects these source contracts and uses the specified CPU-backed `addLayerUpdate` fallback on this build. `uploadFallback`, `uploadPath`, `cpuBytes` and `cpuRetainedBytes` expose this cost. Pools accept `releaseCpuAfterUpload`; when the selected upload path has copied the layer, the source texture releases its mip data immediately. This option cannot bypass the r186 guard: X0a must fix and verify both branches before a host accepts no-copy memory claims. CPU-backed destination arrays retain their allocated chain bytes; token arrays retain only their small RGBA8 layers. Tables report their separate `cpuTableBytes`.

`createPool({releaseCpuAfterUpload:true})` clears the owned source mip buffers after the entire layer uploads; the library enables this option. Direct pool users default to retaining source data. The CPU layer-update path keeps the destination's full chain for later uploads, and token arrays keep their data for later fills. Neither `cpuBacked:false` nor the release option can override a detected vendor limitation. Upload failure retains the queued source for retry.

X0a hand-off: include `dstTexture.isCompressedArrayTexture` in `copyTextureToTexture`'s `isDst3D` branch and pass `dstTexture.colorSpace` to `utils.convert(dstTexture.format, dstTexture.colorSpace)`, including sRGB colour/decal destinations. Verify compressed and RGBA targets, every mip/layer and source disposal on a real GPU before accepting the copy path. `lib/**` is unchanged by this follow-up.

The HUD `stats.textureBytes` agrees for token arrays, float tables and CPU-backed compressed arrays. For a no-copy compressed array it counts mip 0 × capacity only. XB3's `hudGap` is the missing lower mip chain, exposed per pool. The budget tool counts the full mip chain from the declared dimensions/levels even when mip data is absent. X0b needs an explicit allocated-mip descriptor/count in its counter; it must not rely on nonexistent CPU mip data.

Each colour pair owns an RGBA32F DataTexture, nearest filtered, width `capacity+2` for material pairs (the two flat slots), width `capacity` for decals, height 8. Masks have no layer table. VERTEX-stage `texelFetch` supplies flat varyings; no per-fragment table fetch occurs.

| Row | R | G | B | A |
|---:|---|---|---|---|
| 0 | tile metres U | tile metres V | token rough midpoint | metal / row override |
| 1 | environment multiplier | linear luminance dark | linear luminance light | token normalStrength metadata |
| 2 | wet albedo multiplier | wet saturation multiplier | wet roughness | puddle flag |
| 3 | dryTimeMul | porosity | tiling: 0 none, 1 U, 2 UV | noTex |
| 4 | metal-mask flag | cutout flag | detail flag | tint-enabled flag |
| 5 | typical linear R | typical linear G | typical linear B | XD1 porous-darkening flag |
| 6 | noNrao (X0e cards) | reserved | reserved | reserved |
| 7 | reserved | reserved | reserved | reserved |

Vertex code folds row 6's flag into the flat cutout value's second bit to save a varying. Normal strength is already applied by X0e processing, so XB3 does not multiply it a second time. Flat glass env=0.6 is the XD2 proposal where XD1 has no env value; other layers use 1. Flat metal/glass PBR values use their XD1 tokens ahead of XD2's proposal constants.

## Program family and extensions

```js
library.registerChunk('light_end', {
  id:'xb4-cloud', code:'reflectedLight.directDiffuse *= cloudFactor;',
  uniforms:{cloudFactor:{value:1}},
});
// In standalone use:
import {createChunks} from './materials/chunks.js';
const chunks=createChunks();
chunks.register(slot,{id,code,uniforms});
chunks.hash(); chunks.code(slot); chunks.uniforms(); chunks.lock();
```

Slots: `vertex_pars` after vertex `common`; `vertex_end` after `fog_vertex`; `frag_pars` after fragment `common`; `light_end` after `lights_fragment_end`; and `fog`, which replaces `fog_fragment` only when registered. `light_end` has `reflectedLight`: cloud shadow scales direct diffuse/specular; a light-grid contribution must add to reflected light or evaluate its BRDF there, not merely change already-consumed irradiance. Puddle application is XB4d's responsibility; `maskArray()` returns the allocated `{poolKey,texture}` objects to sample with that owner's chunk code. Uniform objects stay live. Duplicate IDs, conflicting uniforms, multiple fog replacements, and registration after `warm` throw.

The stable FNV hash includes sorted slot/ID/code. `customProgramCacheKey` is exactly `gfx2:xb3:v1:<kind>:<profile>:<chunkHash>`; only Three adds the geometry variant. The named exported GLSL blocks in `city_pbr.js` are the future TSL-port boundary. Every include replacement checks its target, and tests inspect the vendored ShaderLib. Standard fog remains by default. No per-material envMap is set: keep `scene.environment`'s texture identity stable, including across time/weather updates.

| Profile | Material programs warmed | Detail / numeric maps |
|---|---|---|
| T3 | opaque × 3, cut × 3, decal InstancedMesh | full + separate hero size; detail on |
| T2 | same | hero top mip skipped by X0e; detail on |
| T2M | same | LITE, detail off |
| T1 | opaque × 3, decal InstancedMesh | numeric normal/AO only inside 25 m; token roughness |
| T0 | opaque × 3 | albedo only, no nrao allocation or decals |

The three geometry variants are Mesh, InstancedMesh and BatchedMesh. `programKeys()` lists these logical keys with a final geometry-variant suffix. Counts are 7/7/7/4/3. The current owner caps and half-budget flags are read from `budget.js` and included in the residency report; they are not copied into implementation. Depth/PMREM programs are engine programs in addition to this family. Warm uses the actual target scene, compiles all family variants, then renders once to initialize actual shadow programs. Dummy casters use the plain Mesh variant; batch/instance shadow variants are warmed when the target scene uses those casters. Changing light counts, fog type, environment type, clipping, MSAA, shadows or renderer output configuration after warm can create engine variants; the integration must keep those session states fixed and rewarm before switching them.

Opaque is FrontSide, cut is DoubleSide, decal is FrontSide. Both opaque/cut use DoubleSide for the solid shadow pass. On T3/T2/T2M the opaque program has an inert alphaTest=0.5 (its diffuse alpha stays 1) so the cut and opaque depth passes share a key. T1/T0 alphaTest is zero and cut alpha is ignored. Cut alphaToCoverage is enabled only when the caller explicitly says MSAA is on and the profile is T3/T2. The box used MSAA off. `transparent`, `premultipliedAlpha`, `fog`, `toneMapped`, `flatShading`, and vertex-colour state are fixed per kind. No custom depth material exists; cut layers cast solid shadows until XB4b addresses them.

Detail normal uses the same nrao layer at ×4, strength 0.35 fading over 2–10 m. Allowed tokens are plaster paint, French stucco, bare concrete, concrete yard, both asphalts and soil, including XD2 rows mapped to those wall tokens. Trims, cuts, cards, tiles, pavers, brick and clay roofs are excluded. T1 computes gradients before its distance branch and samples with textureGrad; its roughness stays the token midpoint before wet response. Upload slices, detail constants, side choices and other provisional values are in catalogue `render` with their sources for XB10.

## Decals

```js
const batch=library.decalBatch('rgba', capacity); // or 'poster'; nullable by profile
await library.acquire(decalIds); // keep the returned lease and release it with the cell
// Drain tick before showing the batch.
batch?.setDecal(i,{id,matrix,hostId,opacity:1,flipX:false});
```

A batch is one InstancedMesh unit quad and one decal-size/target pool. Its first `setDecal` chooses the pool; subsequent mixed-size/target entries throw. `gfxDecal=(absoluteRoughness,opacity,flipX,posterFlag)`, with roughness `clamp(host token midpoint + row.roughOffset,0.04,1)`. `hostId` accepts a token ID or material ID. X0e stores premultiplied linear RGB: XB3 unpremultiplies before lighting and lets Three premultiply the final colour once. Decals use geometric normals, depthWrite=false and polygon offset. Posters discard below alpha 0.5 and force output alpha to one; they share the fixed decal blend/depth state, so caller ordering still matters. T1 posters return null; facade decals remain allowed, with the consumer responsible for at most one per building. T1 ground decals are unavailable. T0 returns null for every decal kind. `emit`/glow cards belong to XB2/XB4c, not this shader.

## Generation, residency and publishing handoff

```sh
node tools/gfx/build_materials.mjs --design <reviewed-X0e-design> --xd6 <XD6> --out content/gfx
node tools/gfx/type_buildings.mjs --core --out <evidence>/typing
node tools/gfx/material_budget.mjs --catalog content/gfx/materials.json --types <evidence>/typing/types_core.json.gz --residency reduced --selection used --jobs 1 --index-cache <external-cache> --out content/gfx --evidence <evidence>
node tools/gfx/material_budget.mjs --check --types <evidence>/typing/types_core.json.gz --index-cache <external-cache>
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_ktx2.test.mjs tests/gfx_xb3_*.test.mjs
node tools/qa/gfx/xb3_probe.mjs --smoke
node tools/qa/gfx/xb3_probe.mjs --ktx2 <encoded-samples> --out <evidence>
node tools/qa/gfx/xb3_probe.mjs --cost --ktx2 <encoded-samples> --out <evidence>
```

The builder imports X0e normalized rows and retains its UIDs. It rejects missing visual checks and records every exclusion. The catalogue retains numeric tokens, identifiers and machine-readable decisions only; there are no desc/meaning/label/note fields. A natural-material ID that matches the existing brand scanner is excluded with a hash reference instead of changing its UID or editing the scanner. Exact accepted/refused counts, hashes and all DESIGN review mappings are in `docs/XB3_REPORT.md` and the catalogue's `unmapped`, `ambiguities`, `exclusions`, `wetMapping`, and `paletteFamilies` fields.

The optional `--deferrals <file>` input (API: `deferrals`) defaults to none and remains available for future owner deferrals. No list is active since X0eT2 (07/11/2026): decision C accepts the 15 rows previously deferred under decision B and removes `tools/gfx/catalog_deferrals.json`. Use a design copy containing the reviewed visual textcheck for the build above. A future deferral file uses schema `hp.gfx.catalog-deferrals/1`, with UID-keyed `rows` containing `{reason:"DEFERRED_RESIDENCY_BUDGET",by:"owner",at:"YYYY-MM-DD"}`; only that reason code is allowed. A deferred accepted row becomes `{pkg,id,file,reason,refused:true}` and has no provenance row; any UID that is not accepted throws `STALE_DEFERRAL:<uid>`. The builder reads an explicitly supplied input through `read()` and records its hash in both documents under source tag `tools/gfx/catalog_deferrals.json`. Omitting the flag preserves fixture behaviour and includes all otherwise accepted rows. Catalogue acceptance does not publish KTX2 or wire xd2-f789 kit references; those remain host publication and resolver follow-ups (see `docs/X0eT2_REPORT.md`).

Regenerate `content/gfx/material_residency.json` in the same commit whenever catalogue rows, kit/variant/paint/shopfront JSON, `plan_core_data.js`, `cards_data.js`, or kit code that decides uids changes. Run typing and the commands above; the plan must cite the new source hashes and report `pass:true`. `--check` regenerates the recorded selection and quality option in a temporary directory, compares bytes, and exits 0 if current or 1 with a profile/caps allocation and changed-pool table if stale. Only a differing `XB1/types_core.json.gz` source SHA is tolerated (gzip container differences between platforms); both hashes are printed. Without `--types`, check creates fresh core typing in its temporary directory. It never overwrites the committed residency.

XB3RFU recorded the earlier four-source drift and its external fresh plan. X0eT2F regenerated the committed `used`/`reduced` plan against the current kit sources; the capacity table below is the resulting current plan. The host A/B recipe remains in `docs/XB3RFU_REPORT.md`; X0eT2F owns this regeneration and E3c2 must use the current hashes.

Residency defaults to `--selection used`. `kit_use.mjs` imports the actual LOD0/LOD1/LOD2 builders and indexes all kitted core plan records with default build options and paints. LOD0 unions closed and all authored shop states (currently open); LOD1/LOD2 contribute a profile-wide far uid union, including T0 roof leases. For each grid corner the tool counts the surrounding 4×4 cells (300 m each), plus one empty block. Since `R0 × 1.08 < 150 m`, both XB2c readings (disc plus a one-cell ring, or disc expanded by 300 m) fit the block at the nearest corner. Pool capacity is the maximum over **all** these blocks, so it bounds any culling centre. Each block also includes the unchanged XD5 street-ground union, all masks and the XB3 facade-decal reserve for its families. The 39 standard/d13 and golden views are checked separately against every reserved pool and recorded in `worstView` and `views_vs_capacity.json`; `worst` now describes a block and lists its counted `rowUids`. There is no `rowIds` key.

Headroom (largest fit from 1 to 1.25), rounding to four, the 256-layer cap, pool keys, format costs, fallback/table bytes and owner budgets are unchanged. `--residency reduced` applies the existing extra mip skip at T3–T1; `--residency default` restores full resolution. T0 has no LOD0 near set or facade decals but does reserve the far roof set. Kit cards retain their separate XB2 budget. `--selection family` reproduces the former family/view upper bound byte for byte and is for comparison. `--jobs 1` is the supported index mode; multiple builder workers are deliberately unavailable to bound memory. The measured uncached profile builds took 84.27 min with one process, whose peak RSS including serialization was 1414.9 MiB (see `docs/XB3R_REPORT.md`); an external `--index-cache` avoids that cost on identical inputs. Its key hashes the catalogue, plan, cards, every kit/variant/paint/shopfront JSON and transitive kit code inputs, budget and texture rules, profiles, states and sample indices. Never commit the cache. Changing a key input recomputes the index.

A consumer that acquires XB3 rows other than kit chunk uids, ground rows and masks must reserve its own capacity (like XB9 `landmarkCapacities`); the residency no longer reserves every family row. XB2c core kits are covered with the indexed default options. XB8b2 CITYX LOD1 roofs are **not covered by `--check`**, which indexes core plan buildings only: XB8b2 must prove its roof uids are a subset of the profile `far` set or reserve its own capacity like XB9. XB5/XB6 acquire no additional XB3 rows today. A non-default kit art/build option requires a fresh capacity proof.

`tests/gfx_xb3rfu_guards.test.mjs` checks `R0 * (1 + h) < cellM / 2` with the real profile radii from `js/gfx/budget.js` and cell size from `render_consts.js`. Until a runtime hysteresis declaration exists under `js/gfx`, it pins the tool's documented `h=0.08` and R0 values (90/70/40/25 m; T0 has no LOD0 disc), and explicitly skips the separate live-hysteresis check. New hysteresis expressions must be read explicitly; the test cannot silently fall back to .08.

The same file skips its CITYX roof subset check while no CITYX module path exists under `js/gfx/kits`. When XB8b2 adds one, supply `tests/fixtures/gfx_xb3rfu_cityx_roofs.json`: schema `hp.gfx.cityx-roof-proof/1`, `complete:true`, current `{file,sha256}` sources for the adapter and core residency inputs, and every profile's `{cityxLod1RoofUids,far}` from complete CITYX LOD1 and core `kitUseIndex` builder inventories. The guard rejects missing/stale inventories and any roof uid outside that profile's far set. This subset proof does **not** extend `--check` to CITYX building counts, residency or capacity; those remain XB8b2's responsibility.

When the original XB1 typing evidence is unavailable, `--from-residency <recorded-plan.json>` reprices its recorded pool maxima. It verifies the available source hashes, preserves the XB1 source hash and labels the inherited view ranking in `replannedFrom`. It does not rerun spatial selection. Every reduced pool retains its original dimensions in `source`, so `--residency default` can restore the original texture sizes. The CLI emits both capability caps and all per-pool capacities, allocated bytes and `fits`.

The QA tool serves only local repo/evidence files, creates its own sample-size capacities, and uses one Chromium. Images have no drawn text; legends are JSON. Contact legends label dry high sun, wet high sun, dry low sun and wet low sun; the black reference is `T*-0.png` (dry high sun). It tests centre texels against X0e's Node decode, all token colours, signed world-axis slope symmetry plus slope response, batch/mesh equality and allocated bytes. Its `?cost=1&passes=N&profile=T3` page path uses full-screen variants and optional timer queries on a host GPU. Software runs only prove the mode executes and omit timing numbers. `fabricMaterial()` is module-local and depends on citygen/game setup; XH1 must compare it in-game. CPU SwiftShader proves composition, not performance or colour accuracy.

REL2/XB11 must add a Pages row covering at least `content/gfx/{materials,material_residency}.json` (and provenance when publishing the ground-rule file). X0e separately requires `content/gfx/textures.json`, decoder WASM and paired KTX2 asset publication. Existing `js/**/*.js` already ships the code. XB3 does not edit the Pages manifest or publish any raster/KTX2.

Open owner items: X0a compressed-array destination plus `sRGBColorSpace` in `convert(dstTexture.format, dstTexture.colorSpace)`; X0b no-copy HUD chain gap; XB4b cut shadows; XB2/XB4c emit/glow cards; XB4d puddle placement/masks/ripples and windward/leeward wetness; X0d hook supplied by XB2/XB4-H; DESIGN's XD2 HSV tint note conflicts with binding XD5 linear tint; all wet/alias/provenance mismatches. Texture/file identity, release hooks and scene environment must be established before integration. No source art, generated raster or KTX2 is committed by XB3.

## Measured capacity plan

The current-source X0eT2F `reduced`/`used` plan fits all ten combinations. Every entry uses headroom 1.25. Values are desktop / phone allocated layer capacities; zero means the pool is absent. Core far roof leases are included at every profile, including T0. Current measured allocations and block/view winners are in `docs/X0eT2_REPORT.md`; the historical XB3R family comparison remains in `docs/XB3R_REPORT.md`.

| Pool | T3 | T2 | T2M | T1 | T0 |
|---|---|---|---|---|---|
| albedo:1024x1024 | 28 / 28 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| albedo:1024x576 | 4 / 4 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| albedo:128x128 | 0 / 0 | 0 / 0 | 0 / 0 | 24 / 24 | 0 / 0 |
| albedo:128x72 | 0 / 0 | 0 / 0 | 0 / 0 | 4 / 4 | 0 / 0 |
| albedo:256x144 | 0 / 0 | 0 / 0 | 4 / 4 | 0 / 0 | 4 / 4 |
| albedo:256x256 | 0 / 0 | 0 / 0 | 64 / 64 | 72 / 72 | 52 / 52 |
| albedo:512x288 | 4 / 4 | 4 / 4 | 4 / 4 | 0 / 0 | 0 / 0 |
| albedo:512x512 | 64 / 64 | 88 / 88 | 28 / 28 | 0 / 0 | 0 / 0 |
| albedoA:128x128 | 0 / 0 | 0 / 0 | 0 / 0 | 20 / 20 | 0 / 0 |
| albedoA:256x256 | 0 / 0 | 0 / 0 | 20 / 20 | 0 / 0 | 8 / 8 |
| albedoA:512x512 | 20 / 20 | 20 / 20 | 0 / 0 | 0 / 0 | 0 / 0 |
| decal:albedo:144x256 | 0 / 0 | 0 / 0 | 20 / 20 | 0 / 0 | 0 / 0 |
| decal:albedo:288x512 | 20 / 20 | 20 / 20 | 0 / 0 | 0 / 0 | 0 / 0 |
| decal:albedoA:128x128 | 0 / 0 | 0 / 0 | 0 / 0 | 60 / 60 | 0 / 0 |
| decal:albedoA:128x72 | 0 / 0 | 0 / 0 | 0 / 0 | 16 / 16 | 0 / 0 |
| decal:albedoA:144x256 | 0 / 0 | 0 / 0 | 16 / 16 | 0 / 0 | 0 / 0 |
| decal:albedoA:256x144 | 0 / 0 | 0 / 0 | 16 / 16 | 0 / 0 | 0 / 0 |
| decal:albedoA:256x256 | 0 / 0 | 0 / 0 | 60 / 60 | 0 / 0 | 0 / 0 |
| decal:albedoA:288x512 | 16 / 16 | 16 / 16 | 0 / 0 | 0 / 0 | 0 / 0 |
| decal:albedoA:512x288 | 16 / 16 | 16 / 16 | 0 / 0 | 0 / 0 | 0 / 0 |
| decal:albedoA:512x512 | 60 / 60 | 60 / 60 | 0 / 0 | 0 / 0 | 0 / 0 |
| decal:albedoA:72x128 | 0 / 0 | 0 / 0 | 0 / 0 | 16 / 16 | 0 / 0 |
| mask:128x128 | 0 / 0 | 0 / 0 | 20 / 20 | 20 / 20 | 20 / 20 |
| mask:128x72 | 0 / 0 | 0 / 0 | 4 / 4 | 4 / 4 | 4 / 4 |
| mask:256x144 | 4 / 4 | 4 / 4 | 0 / 0 | 0 / 0 | 0 / 0 |
| mask:256x256 | 20 / 20 | 20 / 20 | 0 / 0 | 0 / 0 | 0 / 0 |
| nrao:albedo:1024x1024 | 28 / 28 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| nrao:albedo:1024x576 | 4 / 4 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| nrao:albedo:128x128 | 0 / 0 | 0 / 0 | 0 / 0 | 24 / 24 | 0 / 0 |
| nrao:albedo:128x72 | 0 / 0 | 0 / 0 | 0 / 0 | 4 / 4 | 0 / 0 |
| nrao:albedo:256x144 | 0 / 0 | 0 / 0 | 4 / 4 | 0 / 0 | 0 / 0 |
| nrao:albedo:256x256 | 0 / 0 | 0 / 0 | 64 / 64 | 72 / 72 | 0 / 0 |
| nrao:albedo:512x288 | 4 / 4 | 4 / 4 | 4 / 4 | 0 / 0 | 0 / 0 |
| nrao:albedo:512x512 | 64 / 64 | 88 / 88 | 28 / 28 | 0 / 0 | 0 / 0 |
| nrao:albedoA:128x128 | 0 / 0 | 0 / 0 | 0 / 0 | 20 / 20 | 0 / 0 |
| nrao:albedoA:256x256 | 0 / 0 | 0 / 0 | 20 / 20 | 0 / 0 | 0 / 0 |
| nrao:albedoA:512x512 | 20 / 20 | 20 / 20 | 0 / 0 | 0 / 0 | 0 / 0 |

The shader clamps non-tiling coordinates to texel centres even though the array sampler repeats. `setInstance` rejects a material/pool/program mismatch when passed a mesh; merged BufferGeometry consumers must enforce that grouping before drawing.

The supplied XB3B base already exempts `js/gfx/materials/` from the X0e isolation scan. The required combined KTX2/XB3 command passes on this follow-up; the earlier failure remains recorded as historical evidence in `docs/XB3_REPORT.md`.
