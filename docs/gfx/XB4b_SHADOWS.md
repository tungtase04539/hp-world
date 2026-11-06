# XB4b — cached cascades and contact shadows

These modules are opt-in building blocks. Nothing in the game imports them. XB4H must install and compose them before warm-up under `?gfx2=light`; legacy daynight/main behavior remains active until that integration.

```js
import {installShadows} from '../../js/gfx/shadow/index.js';
const shadows = installShadows({
  renderer, scene, sun, camera, profile, propsLists, registerWarm,
  world, // optional surfaceY(x,z,yRef), also supported by collectContactCasters
});
// Compose shadows.patches after each material's own onBeforeCompile.
shadows.update({dt, camera, sunDir, softDeg, playerPos, teleported});
shadows.info();
shadows.dispose();
```

`profile` is a fixed `T3/T2/T2M/T1/T0` string or an object with `.id`. Input controls never select quality. `sunDir` points from a receiver towards the **active key light**; at night this is the moon direction of daynight's same `sun` object. `softDeg` comes from XB4a `lightAt().shadowSoftDeg` and XD6; there is no locally invented time-of-day look. `world` is an additive optional parameter for correct terrain/bridge height. Without it, a list row must provide `y`; the provisional fallback is flat ground at zero.

## Layout and fits

The allocation follows `GFX_BUILD_PLAN.md` §3, shadows row. Values marked P are `PROVISIONAL (XB10/XH1)`. Draw-call ceilings are always obtained from `budgetFor(profile).callsTotal`; they are not duplicated here or in shadow code.

| Profile | Live receiver ranges / map side | Far static | Dynamic layer | Contact radius / cap | Shadow samplers |
|---|---|---|---|---|---:|
| T3 | 0–50 P, 50–120 m; 2048 each | 120–250 m; 1024 P | Two 2048 viewports in one 4096×2048 atlas | 60 m / 256 P | 4 |
| T2 | 0–50 P, 50–150 m; 1024 P each | none | Two 1024 viewports in one 2048×1024 atlas | 50 m / 192 P | 3 |
| T2M | 0–60 m; 1024 | none | none | 35 m / 128 P | 1 |
| T1 | none | none | none | 25 m / 96 P | 0 |
| T0 | none | none | none | none | 0 |

```js
cascadeLayout(profile) // {live, far, dynamicPass, contact, samplers, ...policy}
fitCascade(index, camera, sunDir, layout, retainedOut)
refreshPolicy(retainedState, {layout, fits, sunDir, position,
                              teleported, invalidated})
// => retained {static: boolean[], reasons: string[], teleported}
softKernel(softDeg, fit, profile, retainedOut)
```

Each fit encloses a camera-centred sphere, including horizontal FOV/aspect, with a 15% P movement reserve. It does not depend on camera yaw or pitch. Right/up/depth coordinates are snapped to map texels in light space. A 0.3-texel move from a snapped centre preserves the fit; crossing a rounding boundary can change a candidate fit by one texel, but does not trigger a cached-map render.

Depth reserves the ray to an 80 m P caster height above the receiver, with an elevation floor of 0.01 P to bound grazing-light depth, a 1 m P near plane and 1 m P depth margin. Camera-like inputs without projection metadata fall back to 55°/aspect1 P; real PerspectiveCamera values take precedence. This is conservative depth coverage, not a promise of acceptable acne/peter-panning at the horizon. Aerial mode overrides every cascade's bounds with the requested box while retaining all map sizes, light counts and program defines.

A cached live map refreshes on initial use, explicit invalidation, teleport (>50 m in one update), a sun step greater than 0.5° P, or snapped-centre displacement greater than 0.15 P × half-size. Far static refreshes on initial use, invalidation, teleport, or a sun step greater than 1° P; ordinary travel does not move it. No timer or camera rotation enters the policy. Static membership changes/removal/visibility changes invalidate maps to remove stale silhouettes.

Far coverage is intentionally anchored. Long travel with a frozen sun can leave its coverage; the shader returns lit outside a map. XB4H must invalidate at explicit world/streaming transitions or teleport. This job does not silently turn the far map into a third live cascade.

## Cache and patch

```js
const cache = createShadowCache({renderer,scene,sun,camera,profile,layout});
cache.patch;
cache.update(frame);
cache.markDynamic(object); // descendants inherit the explicit mark
cache.invalidate();
cache.setAerial({cx, cz, half, asp}); // legacy daynight ground-box shape
cache.setAerial({halfSize:400, center:{x:0,y:0,z:0}}); // explicit light-box radius
cache.setAerial(null);
cache.stats(); // renders/cascade, last shadow draw calls, samplers, mapBytes
cache.info();  // mechanism, sun index, caster counts, layout, callsTotal
cache.dispose();
```

The cache owns RGBA packed-depth targets and proxy scenes. The vendored r186 shadow pass clears a map before rendering and has no public append-without-clear option. Carrier lights therefore cannot retain a static layer and append movers through that pass. Own targets also avoid adding shadowed lights. A separate dynamic atlas allows one sampler for all live dynamic layers.

The original meshes retain their `castShadow`, layers, materials and transforms. Proxies share geometry, instance matrices, skeletons and source world matrices. BatchedMesh proxies borrow source matrix/instance metadata, including XB3's appended parameter rows, and own an independent indirect draw table. They do not use r186 `BatchedMesh.copy`, which mutates image data through a shared `Texture.source`. Batch capacity/geometry replacement requires rebuilding the cache; ordinary matrix/visibility updates are shared.

Dynamic means `subsystemOf(object)` is `traffic`, `npc` or `actors`, or an ancestor/object was passed to `markDynamic`. **`subsystemOf` reads tags on this base; its name rules belong to `tagRoots`, not to the lookup itself.** XB4H must prepare subsystem tags or supply explicit marks before the first update. No dynamic proxy enters a static target. T3/T2 render only the live dynamic layers on every update; T2M/T1 render no dynamic map.

The sun index is resolved using r186's stable shadow/map-first ordering and its directional-light list, then asserted at install. No other visible shadow-casting light is accepted within this allocation. Keep sun membership, layers, `castShadow`, shadowed-light count, fog/output configuration and geometry defines fixed through the session. Colour/intensity remain owned by daynight. The cache suspends the sun's native shadow updates, borrows the first target for the native map binding, and restores the previous binding/matrix/update flags on disposal. It does not change `renderer.shadowMap.enabled`.

A patch has exactly `{id, appliesTo, transform, cacheKey, uniforms, xb3Chunks}`. It applies to built-in lit Lambert/Phong/Standard/Physical materials. All uniform wrappers are shared by reference. The marker makes repeated transforms idempotent; missing or non-unique targets throw `Error('xb4b: missing …')`. Every new GLSL symbol uses `gfx4b_`. The cache key stays constant for the session. It expands the vendored `lights_fragment_begin` chunk and substitutes only the single directional shadow-factor expression; only the resolved sun index selects the cascade function. Other direct lights retain their factors.

```js
const patch = shadows.patches[0];
// Run this block only when patch.appliesTo(material) is true.
const previous = material.onBeforeCompile;
const previousKey = material.customProgramCacheKey();
material.onBeforeCompile = function(shader, renderer) {
  previous.call(this, shader, renderer);
  patch.transform(shader, renderer);
};
material.customProgramCacheKey = () => previousKey + '|xb4:' + patch.cacheKey;
material.needsUpdate = true; // once, before warm-up
```

`xb3Chunks` is **null**: XB3 has no `lights_fragment_begin` extension slot. XB4H applies this same transform after XB3's hook as shown above. The probe compiles and renders a real XB3 token-fallback material in ordinary and batched geometry variants.

Softness is `8 m P × tan(softDeg)` converted to texels, clamped to 1–4 P. T3/T2/T2M use 12/8/4 P disk taps rotated deterministically per pixel; no temporal noise is used. A 5 m P dithered band selects between cascades by view depth. Static and dynamic visibility combine with `min`; the original shadow intensity and normal/bias values remain live uniforms. Two-sided depth is P unless a material supplies `shadowSide`. Custom depth materials retain their hook/key and are adapted to packed depth.

### Still open — dynamic frustum/distance culling for XB4H/XB10

**RECOMMENDATION — NOT IMPLEMENTED in the accepted XB4bFU scope.** Item 3 is measurement only: retain the base `cache.js` and measure its dynamic submissions per group/cascade. The following design is a future XB4H/XB10 investigation, not an accepted optimization or a claim that draw calls have been reduced. **Snapshot limitation:** this box omitted the original noibo cache. Its supplied XB4bFU snapshot still contains the rejected cull code; exact restoration is blocked and the report is NO-GO. “Not implemented” describes the required base-cache target, not a claim that this snapshot has already been restored.

A future implementation could keep a dynamic-only roster, compute each caster's world sphere once per update and reuse it across live cascades. A conservative receiver-distance broad phase would be followed by all six planes of the **retained light camera**. A new candidate fit that has not refreshed the static map must never drive rejection: the dynamic atlas and cached static layer must cover the same light volume. Keep spheres crossing a plane, honour source `frustumCulled=false`, and preserve visibility/layer exclusions.

An upstream caster beyond the receiver far distance can still shadow a near receiver. A proposed margin is `max(0, lightBoxSphereRadius + distance(lightBoxCenter, viewPosition) - live.far)`; add `live.far` and the caster radius for the distance limit. By the triangle inequality this encloses the retained light box. The box must include caster-height/depth reserve, travel since the last retained fit, grazing sun and aerial coverage. A small arbitrary distance cutoff or the main-view camera frustum can drop a real caster. This formula is a recommendation to validate, not code in the accepted cache.

**Stale-instance-bounds caution:** source/main-view instance and batch bounds may be stale or describe a compacted subset. A future cull needs independently owned proxy bounds without mutating the caller's sphere; invalidate them on instance buffer identity/upload-version/count changes, batch matrix-texture uploads and relevant geometry/roster changes. Callers must publish matrix writes with `instanceMatrix.needsUpdate=true`. Recompute animated skin bounds from the current pose, apply world transforms every update, and keep Three's batch indirect-table ownership intact. Profiles without a dynamic target should do no dynamic-bound work. Before implementation is accepted, validate retained-fit edges, upstream/aerial casters, animated poses, replacement/count changes and source opt-outs, then measure the real city on host hardware. Synthetic draw counts do not establish CPU/GPU benefit.

### Still open — XB3 cut depth contract

`cutDepthMaterial(library, poolKey)` is deferred by XB4bFU's explicit contract gate. `XB3_MATERIALS.md` documents the low-level `createPool` helper and the eight-row layer-table layout, but does **not** expose the colour array texture and its actual layer-table texture through a public `library` API indexed by `poolKey`. `library.place()` returns only placement metadata; `library.info().pools` returns allocation metadata. `library.maskArray()` exposes mask textures only. Reading private material uniforms or reaching into the library's closed-over pool map would invent a binding contract.

The missing XB3 contract must specify how an external depth adapter obtains the live albedo/alpha array **and the corresponding RGBA32F layer table** for a given acquired colour pool, including table dimensions, fallback identity and lifetime through acquire/release/dispose. The existing table rows and `gfxLayer`/`gfxAux`/batch feed describe the sampling data, but do not supply those two texture objects. The integration also needs a documented warm registration/lifetime path for the depth material and actual Mesh/InstancedMesh/BatchedMesh variants; `registerWarm` is currently an injected constructor callback, not a returned `library` capability. No new accessor name or private-uniform dependency is assumed here.

Until XB3 publishes that contract, there is no `cut.js`, no depth warm registration, and no existing-module import of a cut adapter. XB3 `cut` layers continue to cast solid depth. The probe's zero late-program result covers the existing opaque/token path, **not alpha-tested array depth**.

`stats().mapBytes` estimates colour + padded depth storage as 8 bytes/pixel. It is not measured VRAM. Render counts include the initial warm-up unless the caller subtracts snapshots. `shadowDrawCalls` covers this cache's last update only, and excludes main/post/contact draws. Diagnostics write only `window.__hp.gfx.shadow = {info,stats}` when that namespace already exists.

## Contact audit and refresh

```js
const audit = collectContactCasters({scene, propsLists, world});
// {audit:[...], sources:[...], records:[...]}; no global lookups
const contact = createContactShadows({profile, casters:audit, maxInstances});
contact.mesh; // one InstancedMesh, or null on T0
contact.update(frame);
contact.stats(); contact.info(); contact.dispose();
```

| Group | Existing contact | Source/action |
|---|---|---|
| Traffic | yes | `traffic_shadow`, existing shared helper/program |
| Remote avatars/bikes | yes | `mp_shadow`; `mp_*` batches excluded from additions |
| Player | yes | `player.blob`; direct sibling disk recognized |
| Ridden vehicles | yes | `blobShadow`; direct sibling disk recognized |
| Procedural NPC branches with a disk | yes | existing black transparent CircleGeometry / `aSA` / `hp-kit-shadow` / explicit tag |
| Props parked cars, bikes, covered bikes | absent | `propsLists.cars`, `.bikes`, `.bikesCov` |
| Props walking/standing/sitting people | absent | `.walkI`, `.standI`, `.sitI`; `props_people*` meshes deduplicated |
| Props stools, carts, coaches, covered vehicles | absent | `.stoolI`, `.cartI`, `.coaches`, `.covered` |
| Other tagged NPC/actor branches | audited | source root names and uncovered branch counts included |

Other props lists (awnings, poles, signs, market dressing, vines, etc.) are not actors. A direct root disk covers that actor/root; a nested disk covers only its branch, preserving uncovered siblings. Call `collectContactCasters` again and recreate contact shadows at a list/streaming replacement boundary. Source arrays and row/object identities are retained, not snapshotted.

Footprints/alpha are P defaults: cars `.95×2.2/.32`, bikes `.4×1/.28`, covered bikes `.5×1.2/.28`, walkers/standers `.32×.42/.23`, seated people `.38×.4/.23`, stools `.25×.25/.2`, carts `.7×1/.25`, coaches `1.3×4.5/.32`, covered vehicles `1×2.4/.3`. Dimensions are ellipse radii in metres. `row.hw`, half `row.len`, geometry shadow metadata or bounds override them. Mesh minimum radii `.15`, group minima `.25/.3` are P footprint safeguards. Actor group bounds are an approximation; authored feet/footprint metadata is preferable.

One mesh reuses exactly `contactShadowGeometry` and `kitShadowMaterial` (`hp-kit-shadow`), with retained `aShA`/matrix buffers. The nearest bounded max heap now scans **at most 32 candidates per update** only after camera displacement >5 m or initial collection. Scan/heap order, radius and capacity are unchanged. For a fixed roster and origin, the final matrices/alpha are byte-identical to XB4b after `ceil(N/32)` updates; tests also compare the nearest set with an independent full sort and pin tie behavior. A 10,000-record roster takes 313 updates rather than 79. The previous selection stays visible and follows live transforms while a refresh runs; the initial selection is empty until the first scan commits. This latency is the tradeoff for the smaller work slice. Moving inputs can be sampled at different frames during a scan.

Scalar samples/origins use retained typed arrays to avoid boxed-number allocation through closure scratch. No sorting, per-frame array/object creation or per-frame list rebuild occurs in `update()`. Warm the actual shared instanced contact geometry, not just a plain material dummy. The per-call CPU benchmark labels `scan+follow`, `commit+follow`, `follow` and `noop` from the actual `stats()` deltas, with an identically timed empty-loop control; raw samples retain every outlier. The follow-up report records mean/p99/max, refresh/non-refresh maxima, counts over 0.3 ms and the 99.99% coverage gate separately. A small scan bound alone does not establish a hard CPU-time maximum.

## XB4H integration checklist

1. Call `installShadows` under `?gfx2=light` before warm-up, after `tagRoots`/scene/material construction; use `cache.markDynamic(object)` for explicit movers before the first map. Pass the active daynight `sun` (also the moon key at night), its receiver-to-key `sunDir`, and `softDeg` from XB4a `lightAt().shadowSoftDeg`. Daynight continues to own colour/intensity. Apply `shadows.patches[0]` after each material's `onBeforeCompile`, check `patch.appliesTo(material)`, and append `|xb4:` plus `patch.cacheKey` to `customProgramCacheKey`. Warm actual instanced/skinned/batched depth and camera/readback variants. Streaming new variants needs its own warm boundary.
2. Under the flag, replace main's periodic `shadowTimer`/cap/floor/`shadowMoved()`/`markShadow()` refresh branch and other legacy `renderer.shadowMap.needsUpdate` writes with `shadows.update(frame)` (which calls `cache.update`) and `cache.invalidate()` for content edits. Route quality-governor `setMap` away from owned target sizes; the profile layout is fixed for the session.
3. Set `renderer.shadowMap.enabled` once for T3/T2/T2M, **off for T1/T0**. Hide the existing player/traffic/remote/ridden contact disks on T0 under the flag as well; this new installer does not own those pre-existing objects. Keep shadow type and light counts fixed before warm-up. Retain the native sun object so daynight continues to control its active sun/moon direction, colour, intensity and visibility.
4. Keep daynight's active-key pose update: `fitShadow` also writes `sun.position` and `sun.target.position` from `_key`; `applySky` does not replace that work. Retain that part (or split it into a pose-only helper); removing the entire call freezes the light direction. Run daynight before `cache.update`. Under the flag, bypass native shadow-camera/map writes and the old disposal/4096 resize inside `setAerial`, while preserving daynight's non-map aerial exposure/fog/environment state. Route `{cx,cz,half,asp}` to `cache.setAerial` and return with `null`. No runtime defines or sampler counts change.
5. Replace `updatePlayerShadow`'s moving-player/ridden-vehicle `castShadow=false` behavior for T3/T2. Classify them dynamically before the first cache render and retain their existing contact blobs without doubling additions. T2M/T1 keep contacts and actors stay absent from all static maps. Props' per-frame `propCast` assignment may remain; the cache never toggles source `castShadow`.
6. Pass `propsLists` and `world.surfaceY` or `row.y`, preserve existing contact tags, and call `collectContactCasters` again at roster/streaming replacement boundaries. Call `cache.invalidate()` on projection/aspect changes and static edits/removal/hiding/streaming. Static instance buffers supplied for cache renders must represent the intended caster set; a buffer compacted only for the main view needs a stable shadow roster. Before a parked object starts moving, give it a dynamic subsystem tag or call `cache.markDynamic(object)`. Run the real scene with assets and a real GPU, including the integration's `diag`/`tour` checks.
7. Leave lightning flash shadow work to the XB4a/XB4d/XB4H integration. The optional XD6 one-frame lightning shadow is not an extra shadowed light in this session.

**Stale-static-shadow trap:** changing an object's transform without a dynamic tag, `cache.markDynamic(object)` or `cache.invalidate()` can leave its old silhouette in a static map until a later policy refresh. `subsystemOf` does not infer movement or run `tagRoots` name rules. Use a tag/mark before continuous motion; use invalidation for an isolated static edit. Do not silently route a mover into the static cache.

Run `node tools/qa/gfx/xb4b_probe.mjs --smoke` for compilation or omit `--smoke` for synthetic correctness/count checks. `--profile T3` narrows a diagnostic run; `--out` selects an evidence directory. Every path frame now retains dynamic draw calls split by `traffic`, `npc`, `actors`, explicit `marked` casters and cascade, alongside total shadow calls; segment totals/min/max are derived from those records. Each segment also records `callsBudget`: per-frame shadow p95/max, their fractions of `budgetFor(profile).callsTotal`, and the count of frames above that budget. Compare per-frame values to `callsTotal`, never the summed route calls. This is a shadow-only lower bound that excludes main/post/contact draws; staying below it does not certify the whole-scene budget. The runner uses one local WebGL2 browser, blocks service workers, asserts source hashes unchanged during the run, records HTTP/request/page/shader errors and saves one 512² PNG per profile. It establishes composition and counts only; SwiftShader provides no aesthetic, colour, frame-time or real-GPU performance acceptance.

Run `node tools/qa/gfx/xb4b_probe.mjs --contact-cpu --out /work/evidence/xb4bfu/cpu` for the separate Node benchmark; this mode launches no browser. It uses a fresh process per profile/input/control, 65,536 warm calls and 32,768 measured calls, numeric WASI thread-CPU/monotonic clocks, retained sample arrays, and an empty loop with the same timing/stat collection. Warm and measured calls execute the identical `recordCalls` body, including every clock read, metadata store and phase branch; warm writes wrap through the retained sample arrays. The child records its explicit GC/young-generation flags, any observed measurement GC, source hash and environment. `--cpu-source <file>` measures a saved contact implementation with the same harness. These are Node CPU measurements, not browser/GPU performance claims.
