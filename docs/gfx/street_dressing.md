Bộ phố XD3 chỉ bật qua `?gfx2=street` hoặc `?gfx2=1`.
Dữ liệu nguồn giữ nguyên; sinh runtime bằng `tools/gfx/street_rules.mjs`.
Hai lượt hiện tại đặt cột, phụ kiện và dây; chưa đặt đồ của phiên XB5b.
Profile chỉ cắt tập đã sinh, không đổi seed hay vị trí đồ còn giữ.
Đọc báo cáo XB5 để biết các ngoại lệ hình học và phần kiểm ảnh còn thiếu.

# Street dressing

`buildStreetDressing(input, ctx)` adapts the calibrated legacy pole lists after their ground heights are assigned. It builds a serializable plan, creates street meshes, and returns `plan`, `meshes`, `update(camera)`, `stats()`, `frameStats()`, and `dispose()`. The props hook suppresses only legacy pole variants, their glass and cables; the existing lamp pools keep their original anchors.

Data is generated with `node tools/gfx/street_rules.mjs --in content/gfx`; use `--check` in CI. Insertion order is retained deliberately: material class order defines `aMat`. The provenance block pins the original XD3 attachment bytes, while tests pin the parsed values. Runtime imports the generated literals and performs no JSON requests. The generated `seed.scheme` prose uses a Unicode escape to retain its authored value without introducing a forbidden literal in runtime source.

## Pass contract for XB5b

`PASSES` in `place.js` contains `{id: 1, name: 'poles', run(state)}` and `{id: 2, name: 'wires', run(state)}`. Append passes 3–8 with their existing XD3 ids. Never insert profile conditions into generation. A pass receives `state.input` (query callbacks and legacy evidence), `state.items`, `state.wires`, `state.seq`, shared `state.anchors`, and `state.stats`. Each emitted item has a stable id, kind, kit id, world transform, side id and global sequence. Reserve a unique id suffix in each pass. Increment `state.seq` for every emitted record. Generate the T3 set in stable order, then add monotone profile filters after generation. Non-wire items currently remain identical on all profiles.

`rng(sideId, slot, passId)` hashes UTF-8 parts joined by U+001F using FNV-1a. Its sfc32 stream is initialized with fixed xor salts and warmed 12 rounds. Side ids are `ri:si:side`. Family and building signatures are intentionally absent until XB1 supplies them. Geometry and transforms must never depend on the number of random draws made by another slot.

`placeStreet` is independent of Three.js. The synthetic fixture shows callbacks for building footprints, road surface, park/open frontage, obstacles, pano discs and ground height. `opp` can be a side index or a legacy side object. Plan records never contain these objects or callbacks. Colliders are returned separately and installed by the adapter. Legacy kind-2 poles retain the old anchor; both proposed shaft positions are checked, with failed twins becoming a round pole and meter cluster.

## Geometry and rendering

`buildItemGeometry(item, lod, opts)` handles every XD3 primitive and returns position, normal, linear colour, metre UV and `aMat`. `opts.materialKey` extracts opaque or emissive components; `legacyLamp` fits the LED/sodium heads to the existing pool anchor. LOD0 uses authored parts and radial segment counts. LOD1 removes details or uses cards where the triangle target requires it. LOD2 is a shaft plus top box for actual pole structures; attachments have no LOD2 geometry. Cards remain neutral planes until XB3 supplies assets.

The declared kit frame is +Z toward the road. Three's active +90-degree rotation converts it to legacy +X before applying legacy heading. Single-pole arms were authored along X in XD3, so their geometry and wire attachment coordinates are normalized together. Twin shafts remain separated along the street. Canopy clearance applies to canopy surfaces; supports remain rooted at ground. Low authored canopies are raised and poles extended. These adjustments do not modify normalized content.

One InstancedMesh per LOD and material key merges kit variants, with `aVar` compared against `aVariant`. The same collapse is installed on depth and point-distance materials. Failing to do this creates shadows from every unused variant. Statistics expose both visible variant triangles and submitted triangles, because the degenerate variants still cost GPU vertex processing. Materials are cached lazily and available through `streetMaterials()`.

Wire meshes use one 300 m cell each, with near strands and the far collapsed bundle in the same geometry. Each segment is two triangles; its width is max(physical diameter, one pixel in world space) and its alpha is diameter / rendered width. Far bundles crossfade over 0.85–1.0 times the profile near radius and have alpha at most 0.6. All wire meshes disable raycasting, receive fog, avoid depth writes and use render order 2. Orthographic views use 4000 m shader bounds.

Culling uses a 50 m CPU grid for items, reruns after 2 m movement or 3 degrees rotation, and compacts instance attributes. Entire wire cells whose nearest bounds exceed the shader's cull radius are omitted as an additional zero-contribution rejection. All street objects are non-Lambert and carry `gfxSys='street'`, `gfx2=true`, `dyn=true` and the `gfx_street_` prefix. Shadow intent is restored every frame after world freezing.

## QA

Use `?qa=1&gfx2=street&qaTier=3`; `qaProfile=T2M` selects the mobile budget at tier 2. `gfx2street=nowires` and the boolean preboot `window.__hpGfx2Street` override are honored only by `qaAllowed()`. Touch input never selects quality. Once the page API exists, `__hp.gfx.street` exposes `plan`, `stats`, `frameStats`, and `setVisible('wires'|'kit', boolean)` without replacing the existing `__hp.gfx` object.

`tools/qa/gfx/street_shots.mjs` boots once per invocation and visits all saved camera views in a single browser. The isolated-box server uses supplied lite assets at all tiers and disables MSAA in the served device module. These harness substitutions are identical for baseline and final and never alter the repository's device or asset modules. `--alias` runs the no-post RenderTarget metric at C2 walk and three selected tangle views. `wire_alias.mjs` records the variance after background subtraction and the pixel coverage mask; it must not be treated as an art review or device benchmark.
