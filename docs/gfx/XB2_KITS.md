# XB2 kit geometry contract

Tóm tắt: bộ dựng dùng bảng biến thể XB1, vật liệu XB3 và ô 300 m. XB2cH nối runtime sau cờ `?gfx2=kits`; mặc định tắt. Các khác biệt thiết kế và phần hình học chưa hoàn chỉnh được ghi ở Open; xem docs/XB2aFUFU_REPORT.md và docs/XB2cH_REPORT.md trước Gate B.

## Data path

`loadCore + prepare → assign → variantOf → layout → assembleBuilding → buildBuildingChunks → createKitCellBatch`.

The pure builders accept data and produce deterministic records/typed arrays in module workers. `batch.js` and `materials/kit_emit.js` use Three; the gated runtime loads it during preparation. The generated plan is inert until the `?gfx2=kits` runtime loads it.

An offline or worker caller supplies `{rec, kitRaw, params, lay}`; `params` is the XB1 variant result, and `lay` is the XB1 layout for that same record. `assembleBuilding({...input, profile, catalog, neighbours?, hour?, state?})` returns the world-space parts, wall/roof faces, window emit records, slots, cap, counts and decisions. `rec.groundHeight` defaults to zero. `neighbours` may override party-edge eaves; plan records already carry them. For chunking, call `buildBuildingChunks(input, {profile, catalog, budget})`; an optional `input.assembly` reuses an existing assembly without mutating it. Changing the profile requires a matching assembly.

## LOD0

Four authored dialects normalize to `{shape, centre, size, rot, double, matRef, texRef, cell, colourRef, tierMin, state, night, rep}`. Every normalized record retains its source. `unknownFields` and `invalidFields` are explicit. Two malformed F10/F11 numeric positions are recovered from the authoring generator, with their overwritten probabilities retained. The untouched JSON and explicit recovery notes remain available for DESIGN. `evalExpr` parses arithmetic, comparisons, booleans, ternaries, string equality and the authored scalar functions; identifiers are exact dictionary keys, including dotted keys, never object traversal.

Frames follow XB1 winding and D3-K's centre-at-pavement slot convention. Walls have mitered thickness, independent bay/storey panels and opening strips, plus exposed party-wall height. Polygon subtraction removes overlapping coplanar faces before triangulation. Roofs preserve RB pins and close their underside/edges. Convex hip footprints, including odd trapezoids and pentagons, use an exact equal-speed straight skeleton: each unique edge plane owns its clipped offset-plane region; collinear segments share one facet. Reflex footprints retain the explicitly labelled finite-edge-distance fallback until general wavefront split events are implemented. Podium setback and tube rear steps split lower/upper masses. Named hash streams place flat-roof clutter, enforce the front clearance and rear tank preference, and face solar panels south.

XB1 handoffs implemented here include F4 per-flat template/detail streams, the F11 indochine `styleRoofMat` override, F12 temporary `subkitAge`, and F11 balcony occupancy keyed per floor. F11 row-wide design/end-cap overrides still require row context and are not claimed equivalent to the authored row grammar.

Tier order is T1 ⊆ T2M ⊆ T2 ⊆ T3. F456 MOBILE / F789 T>=2M / D3-K >=2 include T2M. D3-K TIER values are 1/2/2/3 for T1/T2M/T2/T3. T1 relief becomes front cards, reveals flatten, consoles drop; T2M drops separate glass and side railings; cylinder/clutter limits live in `KIT_RENDER`. T0 emits no LOD0 geometry. Kit caps plus ambient front allowances are read from design JSON. Combined stepped masses sum both component caps and clamp to the whole-building kit cap plus the front allowance. Cap pruning protects every actual part key retained in the immediately lower profile; an unavoidable cap excess is reported instead of breaking nesting. F789 T2 uses T3 and frontage scales the provisional 40 m reference, capped at twice the reference. F12 has caps in every subkit on this base, including temporary and site; the task's older absence note does not match the committed JSON. Mandatory geometry can still exceed a cap; the raw audit lists every exception. F123 caps apply literally to modules (including emit), with the mandatory wall/roof shell counted independently. `cap` retains the authored module ceiling; low profiles use min(lod0Tris, sum of selected source module tris), plus the existing front allowance. `capScope=modules` and `capTris=moduleTris`; other families use `capScope=building` and `capTris=tris`. Always submit/count total `tris=shellTris+moduleTris` for scene budgets. No authored cap/share/radius increased. Coplanar subtraction keeps larger module faces first and clips the shell around them; local-origin signed areas avoid cancellation on thin far-from-origin fragments. Coverage indexes the original convex faces once; folded miter quads split before subtraction, and collinear edge points and buried trim backs are removed.

Canyon AO is normalized Uint8 grey: `1 - a(H/W)*(1-y/H)`, clamped in height, with a linear ramp from H/W=.5 to 3, maximum .38, and half strength on side/rear/party walls. Reveals multiply by .72; roofs/cut/emit stay white. These AO magnitudes are provisional for XB10. Shelter .8 applies to a whole face when its centroid lies below the actual rotated polygon of a balcony/awning/slab face with |normal.y|>.4, within one ground-storey height; other surfaces use 0. The coverage threshold and vertical range are provisional (XB2a). Chunking computes this from faces and ignores coarse shelter hints on incoming parts; uncovered and emit faces get zero. No colour/timing acceptance is inferred from SwiftShader.

`windowLit(id,floor,bay,hour,rules)` shares the integer hash with the emit shader. Hourly re-sampling is 15%, rather than 15% forced boolean flips. A backward search of the deterministic 24-hour refresh schedule keeps the same rule across 23→0; `hour` has no day argument, so the schedule repeats daily. Flats group their two bays, offices have deterministic cleaning floors, and the committed F4/F5 occupancy bands feed the same shader lookup. F123 warm/cool/TV and curtain constants are in `KIT_RENDER`; family rules override them. Villa office-use windows and secondary lights stop at 19:00. Unit rules cover temple hall/lantern/candle/flood/festival, civic uplight/canopy, and tower crown/bar/obstacle lights. Festival state accepts `festival`, `gameDay` (multiples of 15), or `tetWindow`. Crown obstruction blink is 1 Hz/50%, steady on T1. Secondary fixtures use their declared gain without a window curtain factor. Office cleaning floors retain the whole-building identity through split masses. F5 hotel and F10/F11 colour weights come from the committed JSON. D3-K closure is an input (default closed); XB2c supplies state changes. One emit program per profile uses MeshBasic, scene fog/tone mapping and the always-compiled fade chunk. A 1×1 black fade texture means L=0. The standalone token path reuses window, balcony cut/glass railing and warehouse door/cladding planes as their visible neutral interior/emit surfaces (linear interior albedo about .219, neutral #808182), removing the duplicate opaque pane. `budget.windowTokens=false` restores the recessed art path on T3/T2/T2M; T1 always uses the visible card because its cut class is opaque. Preview surfaces participate in coplanar subtraction before routing to emit; the shell must not win a depth tie over a warehouse bay. Opaque emit planes write depth so subsequently drawn inner/back walls cannot paint over them. This is a functional token preview, not an authored-art visual sign-off. F12 painted container/hoarding/shutter and warehouse yard container tokens use explicit dielectric mid-tones. `budget.tokenFallbacks=false` restores catalogue rows, including warehouse door/cladding planes, when art is ingested.

`shopfrontSlots(rec, lay)` returns `{index, edge, frame:{origin,u,out}, vars, anchors}` for each shop bay. Anchors contain world-space `at` points or sidewalk/spill `corners`; their dimensions stay in slot metres. `assemble(slotVars, pluginIdOrRow, {profile, state, pick, family})` returns `{vars, parts, mods, tris, pick, state}` in the slot-local frame. The building assembler chooses deterministic fronts and transforms them through these frames. D3-K backlit signs and front-lit bands use their existing faces as emit skins; LED strips chase at .6 m/s on T2M/T2/T3 and stay steady on T1. `shopLightGrid(slot,plugin,{profile,state,hour,pick,signNight})` returns inert XB4c splats: one open-shop spill (lux × .6) plus a backlit sign (.5 × scheme background), at most three per front. T1 keeps authored pool cards. `assembly.lightGrid` also carries the petrol area-light record (radius .9 × canopy diagonal); there are no scene lights or game hooks. Sign boards remain blank; their faces retain the selected scheme tint in daylight and when unlit. French shop signs clear the authored balcony depth. Backlit scheduling, gains and the shared emit program are retained; sign faces do not inherit window curtains. Lettering consumers should use the anchors rather than infer a position from triangles.

## Placement follow-up (XB2aFUFU)

Optional `rec.parcelFootprint` and `rec.yardFootprint` are world X/Z polygons in metres, in the same coordinate frame as `rec.footprint`. They are caller evidence of available land, never inferred from the building outline. Villa boundary/gate placement uses `parcelFootprint` on T2/T3; `rec.parcelFrontEdge` may select the gate edge, otherwise the closest outward direction to the building front is used. T1/T2M retain facade capacity. Warehouse container rows use `yardFootprint` (or `parcelFootprint`) when the authored yard is enabled, with ISO source sizes/stack mixes and at most 32 columns. Both containment and edge crossings are checked, including concave parcels and building overlap. Parcel/yard dressing stays on the ground mass. None of the 44,056 core plan records currently provides either polygon.

French civic central pavilions project their window bays and add cut wall faces plus a pediment or attic balustrade only when the original cap has conservative headroom. Segmental crowns still use a labelled triangular token approximation; corner pavilions remain open. Market dressing adds one wet counter and one dry platform inside the footprint when they fit, leaving the centre aisle open. Outdoor street stalls belong to XB5. Optional parts are cap-prunable and do not enlarge the cap by adding source modules to its allowance calculation. Tier nesting remains mandatory.

## Night follow-up (XB2aFUFU)

Old tube ground openings use `groundOpen` (18–22, probability .8) or `groundLeak` (night probability .1, narrow shutter slits at reduced gain). A stable 25% subset of 90s tube doors receives a small cap-prunable bulb. Ground fixtures are not repeated on an upper stepped mass. F4 gains the authored .04 altar-red colour share without changing occupancy. `nightColourHex(hour,rules,colour)` resolves family temperature tokens; the shared emit texture stores occupancy/mix plus warm/cool/TV/altar RGB in half-hour columns. F4 uses 2700/6000 K approximations; F5 apartment cool uses 5000 K, office 4000 K and hotel warm 2700 K. Hospital cool uses the 5000 K token. Optional material rule rows may supply `colourBands: [[start,end,{warm,cool,tv,altar}], ...]` using hex colours and half-hour boundaries. No unsupported hourly colour drift is invented when the authoring data supplies only a family temperature. The existing `windowLit` return shape stays `{lit,colour,curtain}`; `colour` may additionally be `altar`.

## Chunks and batches

`buildBuildingChunks(input,{profile,catalog,budget?})` returns `{id,chunks,emit,tris,cap,bytes,partsByTier,missingAtlasCells,materialChoices,decisions}`. Each chunk has one `(poolKey,kind)`, local `uids`, Float32 positions/normals/UV/tint/aux/kitBld, normalized Uint8 RGB, Uint16 `gfxMat`, Uint16/32 indices, a real bbox, tris and bytes. Emit chunks additionally have `kitWin`, `kitWinFB`, `kitNight`, `kitGlow`, `kitFX`. `kitFX` carries animation kind, real-time frequency, strip length and stable phase; batching preserves it in both paths. UIDs/flat slots resolve before upload; the worker does not allocate layers. `chunkGeometry(THREE,chunk,lease)` maps `gfxMat[v] → uids → lease.slots → gfxLayer[v]` immediately before upload, validates the pool/program, and supplies every attribute before mandatory `library.prepare`.

XB3 reads batching parameters per instance. `paramGroups` therefore split each building chunk by `(uid,tint,aux)`, each with unique geometry and one identity instance; canyon AO also prevents sharing geometry across buildings. `createKitCellBatch({THREE,library,profile,cell,poolKey,kind,capacity,multiDraw?,renderer?,emitMaterial?})` returns `mesh/add/remove/has/setVisible/count/stats/flush/dispose`. Capacity.buildings means instances after parameter splitting. Add/remove are transactional with fixed capacities; deletion optimizes above 30% fragmentation. Without WEBGL_multi_draw, main chunks merge once per flush. Emit uses a single merged BatchedMesh instance so the fallback shares its shader variant. Sort is disabled on every profile to preserve triangle order between paths; phones also disable per-object frustum culling. Call flush after mutations. The caller owns the lease: release it after all batches using it have removed their chunks. A supplied shared emit material carries the live hour/time uniforms and is owned/disposed by the caller. Pass `timeUniform` in real seconds for TV flicker (f123 .3 Hz, F10 a stable per-window .5–2 Hz); the game-hour-derived default is a preview fallback.

Meshes use `gfx_kit_l0_<tx>_<tz>_<pool>_<kind>`, `gfxSys='buildings'`, `gfx2=true`, `kitCell=[tx,tz]`, actual bounds, static matrices, profile shadow policy and shared XB3 materials. No name ends in the legacy tile-toggle pattern.

## Plan table

`plan_core_data.js` is generated, schema `hp.gfx.kitplan/1`. This base has 44,056 RB records (24 more than the task snapshot). F10/F11 have no core assignments here; their synthetic fixtures are covered, but this core cost table does not characterize an estate/suburban population. Each row is 12 little-endian bytes: kit u8, front edge u8, retry u16 (`65535='x'`, `65534=null`), ctx dictionary u16, type dictionary u16, street centimetres u16, measured sidewalk centimetres u16. Two-bit edge roles follow runtime vertex order. Sparse party-edge Float32 eaves follow that same order. Runtime RB data supplies vertices, floors, seed/enums. Dictionary data is read-only. Fade index is RB index+1.

`loadPlanTable(module)` decodes data; `recordFromPlan(table,D,b)` rebuilds the XB1 layout inputs and adds plan widths/eaves. Layout sidewalk stays XB1's 3 m default; measured xsection width is separately `roadSidewalkWidth`. Street width uses `2*roadHW(way)`, then twice finite front distance; an unmeasured road uses the documented provisional fallback. Adjacency uses XB1's .3 m collinearity and 1 m overlap. The tallest touching neighbour's own eave is stored; no worker spatial lookup is needed.

Regenerate with `node tools/gfx/kit_plan.mjs --core --out js/gfx/kits/plan_core_data.js` whenever `js/buildings_real.js`, `content/gfx/kits/**`, `content/gfx/type_rules.json`, XB1 code or xsection widths change. Sources hash RB_B64 UTF-8, the kit index, rules, XB1 code inputs, xsection, and every variant-directory JSON including paints. The source dictionary includes both individual variant hashes and an aggregate hash so variant-only edits invalidate caches. Generation checks every record against offline XB1 and includes no timestamp.

The plan also records `sources.kitGeometry`: SHA256 of the sorted `path:sha256` lines for
all files in the static import closure of `lod0.js` and `cards.js` (excluding the existing
`xb1Files`), all `content/gfx/kits/**` files and shopfront JSON. The generator discovers
imports recursively. Regenerate plan and catalogue whenever any of those geometry, placement,
card-surface or authored inputs changes. `cards.sources.kitFiles` must equal the entire plan
source dictionary and `cards.sources.plan` must equal the plan file SHA. `loadCardCatalog`
accepts optional `planSources`; a mismatch selects both token maps with `reason:'stale'`
before any texture load. The runtime supplies these sources; its existing cache signature
already includes the plan file SHA. `--plan --from-bake` refuses stale recorded plan sources.

LOD0 loads the residency pool-address policy at its asynchronous owner boundary. That
policy pins cards and stays outside the static geometry closure, avoiding the cycle
`residency -> cards -> plan -> kitGeometry -> residency`. Static geometry dependencies
remain hashed; changing residency still requires the separate XB3 checks after merge.

## Cost

`node tools/gfx/kit_cost.mjs --all --out /work/evidence/xb2a/cost.json` evaluates the 39 standard/extended views plus eight golden walk cameras. Missing headings use a full circle and are marked upper bounds. All budget values/shares/radii come from `budget.js`; T0 has no invented share. LOD1/2 and their materials are excluded. Box CPU assembly median/p95 are regression data only. The standard table conservatively counts whole building bounds; the probe uses `drawBatchesFor` and the `drawBatches` option of `kitCost` to reproduce Three cell/instance sphere culling exactly for each rendering mode. Shadows are analytic resident LOD0 caster accounting, not a GPU shadow-pass measurement. The probe also rejects frames with no pixel differing from the first pixel (T0 intentionally has no LOD0 geometry). The table below records the XB2a baseline; current follow-up measurements are in `docs/XB2aFUFU_REPORT.md`. `--core-caps` additionally audits all 44,056 records with exact post-clipping counts, checks adjacent-tier nesting and exits 2 if any profile exceeds .5%. It can be combined with `--all`. `budget.countOnly=true` is a QA path returning counts/part keys instead of upload buffers; fixture tests compare it to the full buffer path.

The standard table assumes the selected LOD0 buildings are the resident draw set; it does not bound the submitted triangles of fully populated 300 m cells. XB2c must manage out-of-range instances or rebuild hidden merged geometry, then use the submitted-geometry model to check the actual resident batches. A fragment fade alone does not remove submitted triangles.

| Profile | LOD0 radius m | Worst calls (main + live) | Calls limit | Worst triangles (main + live) | Triangle limit | Max bytes/view |
| --- | --- | --- | --- | --- | --- | --- |
| T3 | 90 | 17 + 42 = 59 | 227.5 | 52392 + 368452 = 420844 | 2100000 | 19298372 |
| T2 | 70 | 14 + 34 = 48 | 175.0 | 36306 + 227794 = 264100 | 1400000 | 12255952 |
| T2M | 40 | 12 + 15 = 27 | 91.0 | 30863 + 28819 = 59682 | 630000 | 4764904 |
| T1 | 25 | 10 + 0 = 10 | 63.0 | 10862 + 0 = 10862 | 350000 | 1728697 |
| T0 | — | 0 + 0 = 0 | 120.0 | 0 + 0 = 0 | 400000 | 0 |

The limits for T3–T1 are the kit shares; T0 is reported against total budget only. No profile exceeds 60% of its kit share in these views. Remaining capacity is not an estimate of LOD1/LOD2 cost.

Historical XB2a full-core audit: T3 128/44056 (0.29054%); T2 124/44056 (0.28146%); T2M 13822/44056 (31.37371%); T1 3129/44056 (7.10232%). XB2aFU remeasurement is retained in `docs/XB2aFU_REPORT.md`; the latest audit and exception data are linked in `docs/XB2aFUFU_REPORT.md`. The following nesting/instance figures also describe the XB2a baseline: nested part-key sets checked for 43,919 kitted buildings, with 0 failures across adjacent profile pairs; main material instances per building (mean / p95 / max): T3 7.518 / 20 / 36; T2 7.518 / 20 / 36; T2M 7.491 / 20 / 36; T1 6.737 / 19 / 35.

XB2aFU historical full-core audit, with the module-only F123 scope above: T3 **20/44056 (0.04540%)**, T2 **23/44056 (0.05221%)**, T2M **110/44056 (0.24968%)**, T1 **79/44056 (0.17932%)**. All profiles meet .5%; adjacent-tier nesting has 0 failures across 43,919 kitted buildings. All **232** per-profile exceptions are listed in `docs/XB2aFU_REPORT.md`. The 47-view cost gate, 45 tests, 28 elevation contrast gates and T3/T1 night close-ups pass; JS/GLSL mismatch count is 0 in each 240,000-case suite. These are standalone functional/count checks; the Open section still applies.

XB2aFUFU latest full-core audit: T3 **20/44056 (0.04540%)**, T2 **23/44056 (0.05221%)**, T2M **107/44056 (0.24287%)**, T1 **82/44056 (0.18613%)**; all profiles meet .5%, with 0 nesting failures. The report links all 232 per-profile exceptions, including 3 new T1 and 1 new T2M civic exceptions from pavilion clipping, and 4 removed T2M tube exceptions. Individual exceptions are not certified as within their own cap. All 52 tests, the 47-view cost gate and 28 sheet elevation/opening gates pass; neither 240,000-case shader suite has a state/colour/curtain/RGB mismatch. See `docs/XB2aFUFU_REPORT.md` for measurements and remaining work.

## For XB2b

Reuse the exact variant/plan inputs, `shopfrontSlots` anchors and `windowLit` identity. `windowLit` takes the stable building ID, zero-based floor and original bay, float game hour and a rules object; it returns `{lit,colour,curtain}`. Rules include `family`, `subtype`, `programme`, `unit`, `floors`, `nightOccupancy`, `shell`/`archetype`, and shop `plugin/state`; explicit `probabilities[24]`, `coolShare` and `tvShare` can override the defaults. `windowSpec` supplies the matching hash/remapped flat bay for card attributes. Logical occupancy is independent of the material’s dusk/dawn brightness ramp; curtains and colour are stable per window while occupancy follows the repeating hourly refresh schedule. LOD1 requested by the source kits: tubes: four facade cards plus roof prism and balcony silhouette; French shop: per-bay fronts/cornice; villa: retain full roof silhouette; collective: per-face albedo/height/glass/emissive mask; highrise: four-floor face bands and crown; warehouse: wall cards, retained roof planes and row-merged containers; civic/market/temple: preserve pavilions, hall/roof silhouettes and compound identity. F10: facade cards + 2–4 roof quads; F11: per-storey bay cards and mansard slopes; F12: canopy/soffit/islands, kiosk front, temporary roof, site frame/net/hoarding cards. Do not bake unresolved atlas crops as if they were authored imagery. XD1 requires albedo × .6 AO for cards.

## For XB2c

Worker-safe modules are expr/dialects/assemble/skeleton/shopfront/night/lod0/plan/render_consts and existing XB1 pure dependencies. Runtime data paths: `content/gfx/kits/<family>.json`, `content/gfx/kits/variant/<family>.json`, variant/paints.json, `content/gfx/shopfront/{shopfront_slot,shopfront_plugins}.json`, `content/gfx/materials.json`, `content/gfx/material_residency.json`, and `js/gfx/kits/plan_core_data.js`. Native JSON module imports are used for shared shop/paint/residency/night data; pure XB3 token/trim dependencies and the batch emit factory use awaited literal import specifiers (top-level await), so wait for module evaluation before use. Fetch URLs still resolve with `new URL(...,import.meta.url)`. References/generators in attachments are never runtime dependencies.

Call `library.acquire`, drain `tick`, remap layers, prepare, add and flush before showing a cell. Register shared-library fade chunks before warm-up. `kitBld=4*fadeIndex+lodLevel`; core fadeIndex is RB index+1, texel zero reserved. Future CITYX/ring ranges start strictly above the core count. LOD0 including emit uses level0; XB2b must encode levels1/2, including XB3 roof chunks. Fade texels store continuous L in R8 as round(L*85), 3=hidden. KIT_DITHER_GLSL uses `kitFade`/`kitFadeWidth`, clamps texture coordinates and always keeps encoded values [0,4). Missing attributes on non-kit meshes therefore keep all fragments. When replacing/resizing the fade texture, update both `kitFade.value` and `kitFadeWidth.value`; these are uniforms and do not change the program key. Bayer phases complement adjacent LODs without gaps/overlap. Use a global texture of at least count+1 texels, width≤2048.

Batched parameters are per instance, so reserve for parameter groups, not just house count. `setVisible` swaps buildings; merged fallback keeps a hidden set and rebuilds on flush. State/hour changes rebuild fronts and update the shared hour uniform as appropriate. Warm XB3's geometry variants plus the one emit BatchedMesh variant against the actual scene/lights/environment/fog/render target before Start; output-colour-space differences create real shader variants. T0 has no emit geometry: the probe explicitly compiles its factory, while the runtime can omit that unused program. Hash attributes are exact 24-bit integers: cast directly to uint, never add .5 at that magnitude.

## Open

XB2aART implements carved French wings/towers/retrofits/canted corners, civic plans and
central/corner/curved pavilions, five highrise crown silhouettes and temple compounds.
LOD1/LOD2 consume the same massing; the catalogue is regenerated and remains unpublished.
Measured acceptance and any failures are recorded in `docs/XB2aART_REPORT.md`.

Still open: reflex hip wavefront split events (the degenerate/concave fallback remains),
market lean-to rows, F12 site-stage detail and tube/collective roof/balcony clutter distributions.
Warehouse yard lanes/gates/floodmasts require supplied yard/parcel polygons; core has none.
Villa low-tier boundaries and real parcel/yard data belong to the data package. F11 row-wide
end caps have no core assignments or endpoint context. DESIGN numeric-p recovery must fix
source JSON. Hourly colour temperatures/lamp spectra have no source data. Light-grid ingestion
is XB4c, legacy shop signs XB5b/G8, trees/gardens XB6 and texture/atlas ingestion X0e/XB3.
Card publication, full-art KTX2, measured LOD cost regressions, inherited card-memory
failures and real-GPU/phone review remain host gates. No budget is changed here.

The previous collective six-column, highrise three-bay/.5 spandrel and 3.8 m cap-divisor selectors are named provisional entries in `KIT_RENDER`, along with roof/clutter alignment and family night-band defaults. Authored expression values remain in source JSON; mathematical indices and unit conversions are not design selectors.

D3-K `img/mat_*` / `img/int_*` textures are absent from XB3; class token substitutions are explicit. The material catalogue also lacks XD2-f789 art and atlas crop metadata. `missingAtlasCells` is a handoff list; authored named/wildcard cells such as `#*` remain strings, never NaN; callers may supply measured `budget.atlasCells[uid][cell]` rectangles. Extra profile program headroom and the remaining listed over-cap exceptions need integration review. This package supplies light-grid records and animated sign geometry; grid ingestion and spatial propagation belong to XB4c. Remaining night prose includes measured lamp spectra/hourly temperature schedules where source data is absent, warehouse shed/annex/skylight/yard lights, full temple multi-hall/lantern distributions, full F10 porch lamp placement, F11 facade/gate lamps/curtain tints, full F12 subkit hours.  Family temperature/altar tokens remain colour approximations rather than measured lamp spectra. Normalization coverage is not placement coverage: unused source modules are retained, but several compound/dressing rules are listed above. F456 per-bay-floor prose ranges are not separately enforced. The current cap audit and its complete exception data are linked in `docs/XB2aFUFU_REPORT.md`; the historical XB2a failure remains in its original report.

D3-K image IDs requiring X0e/XB3 ingestion:

- `img/int_banh_da_cua_a.png`
- `img/int_banh_da_cua_b.png`
- `img/int_banh_mi_a.png`
- `img/int_banh_mi_b.png`
- `img/int_bia_a.png`
- `img/int_ca_phe_a.png`
- `img/int_ca_phe_b.png`
- `img/int_chan_ga_a.png`
- `img/int_che_a.png`
- `img/int_com_a.png`
- `img/int_cua_hang_a.png`
- `img/int_dien_may_a.png`
- `img/int_dien_thoai_a.png`
- `img/int_do_choi_a.png`
- `img/int_do_tho_a.png`
- `img/int_giay_dep_a.png`
- `img/int_hoa_tuoi_a.png`
- `img/int_karaoke_a.png`
- `img/int_khach_san_a.png`
- `img/int_kho_hang_a.png`
- `img/int_kinh_mat_a.png`
- `img/int_lau_nuong_a.png`
- `img/int_may_do_a.png`
- `img/int_my_pham_a.png`
- `img/int_nail_spa_a.png`
- `img/int_nem_hai_san_a.png`
- `img/int_nem_hai_san_b.png`
- `img/int_ngan_hang_a.png`
- `img/int_nha_sach_a.png`
- `img/int_nha_thuoc_a.png`
- `img/int_noi_that_a.png`
- `img/int_pho_bun_a.png`
- `img/int_phong_kham_a.png`
- `img/int_quan_ao_a.png`
- `img/int_quan_ao_b.png`
- `img/int_salon_toc_a.png`
- `img/int_sap_cho_a.png`
- `img/int_sap_cho_b.png`
- `img/int_sua_xe_a.png`
- `img/int_sua_xe_b.png`
- `img/int_tap_hoa_a.png`
- `img/int_tap_hoa_b.png`
- `img/int_tiem_anh_a.png`
- `img/int_tiem_anh_b.png`
- `img/int_tiem_banh_a.png`
- `img/int_tra_da_a.png`
- `img/int_tra_da_b.png`
- `img/int_tra_sua_a.png`
- `img/int_van_phong_a.png`
- `img/int_vang_bac_a.png`
- `img/int_vat_lieu_a.png`
- `img/int_xe_may_a.png`
- `img/mat_acp_panel.png`
- `img/mat_awning_canvas.png`
- `img/mat_awning_canvas_weathered.png`
- `img/mat_canopy_polycarb.png`
- `img/mat_clad_ceramic_cream.png`
- `img/mat_clad_granite_dark.png`
- `img/mat_door_wood_panel.png`
- `img/mat_gate_iron_ornament_mask.png`
- `img/mat_grille_folding_mask.png`
- `img/mat_lightbox_blank.png`
- `img/mat_shopfront_alu_glass.png`
- `img/mat_shutter_alu_new.png`
- `img/mat_shutter_painted_old.png`
- `img/mat_shutter_perforated.png`
- `img/mat_signboard_tin_blank.png`

## XB2aFU validation

Regenerate reviewed fixtures with `node tools/gfx/kit_hashes.mjs`. Two independent files must be byte-equal; the plan generator remains unchanged. Run `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb2a_*.test.mjs`. The standalone probe now gates every kit elevation on a 2nd–98th percentile foreground luminance range > .03 (background excluded), checks 240,000 window-hours plus a separate 240,000 family-rule comparisons in real GLSL, and renders T3/T1 close-ups at 12 m with a visible lit-window brightness delta. All evidence and before/after counts: `docs/XB2aFU_REPORT.md`.

## LOD1

XB2b is a standalone candidate, **not an integration approval**. `cards_data.js` is generated and
`published: false`. The measured gates and outstanding family rules are in `docs/XB2b_REPORT.md`.
XB2b was delivered without game imports. XB2cH now loads its builders through the gated runtime described below.

`node tools/gfx/bake_kit_cards.mjs --plan --out js/gfx/kits/cards_data.js` uses `normalizeKit`,
`recordFromPlan`, `variantOf` and `layout`. The catalogue has a stable source-SHA dictionary,
physical bay/storey dimensions, per-layer window rectangles and per-profile array dimensions.
No timestamp participates in equality. Core records on this base number 44,056; F10/F11 have no
core assignments. Calling `planCards({inputs, materials})` also supports authored family fixtures.
Coverage is **semantic key coverage**, not a certification that every authored silhouette has been
implemented. Every enumerated wall maps to an exact key or an explicit `coverage.nearest` entry.

Keys are JSON tuples `(family, style/generation, wall UID, window kind, bay kind,
ground|typical|top, closure, age texture variant)`. Paint is absent from the key. Shop picks include
the selected opening/crop, closure, awning and blank sign kind. Closed is the bake state; night
occupancy remains a live shader input. Arrays are grouped by family and physical size, at most
256 layers per set. Empty wall surfaces use a repeating one-metre tile for allocation. FULL dimensions are rounded upward to a multiple of 16, so the T1 top mip still has complete
compressed blocks. Each profile drops whole mip levels: T3/T2 64 px/m, T2M 32 px/m (provisional), T1/T0 16 px/m. The
planner reports allocated, block-rounded bytes including every layer and mip at BC7/BC1/BC3 and
ASTC/ETC2 caps. It exits **2** if minimum density does not fit. It does not silently lower density.
The plan's resident limits are 24 MiB T3/T2, 8 MiB T2M and 4 MiB T1. T0 uses the T1 set (XB2b
owner-decision disclosure). A full catalogue is currently over those limits; `--published` refuses it.

Two map kinds use the unchanged X0e encoder and verifier:

| Map | R | G | B | A |
| --- | --- | --- | --- | --- |
| `albedoA` (sRGB RGB) | neutral albedo R × AO | neutral albedo G × AO | neutral albedo B × AO | 128 + 16 × tint + 32 × class |
| `nrao` (linear) | tangent normal X × .5 + .5 | tangent normal Y × .5 + .5 | inset / `insetScaleM` | 255 reserved |

AO strength is .6 (XD1 §8); sunlight is never baked. The card tangent is +X along the edge,
+Y up. PNG row zero is top; the shader explicitly flips V when sampling the array. Class is wall=0, glass=1, backlit=2, LED=3. Decode A as
`code=round((alpha*255-128)/16)`, `tint=code%2`, `class=floor(code/2)`. The initial literal
packing lost dark window RGB in automatically generated mips when tint alpha was zero, and
UASTC mask boundaries failed the numeric precision gate. The candidate therefore moves class
and tint together to biased albedo alpha, keeping numeric alpha constant. This is the task
clause permitting channel relocation, not a threshold waiver. A separate decoded-alpha gate checks
flat interior codes at mips 0/2; boundaries and every failure remain in the evidence. Individual window IDs are **not** compressed into
UASTC: up to eight UV rectangles per layer live in an uncompressed float metadata table and
are combined with geometry's building/floor/bay coordinates. Numeric arrays still have to pass
X0e's normal/height/alpha precision gates; a failed array is diagnostic evidence, never publishable.
The scalar code does not itself prove positional night-window parity; the probe tests that separately.

`loadCardCatalog({catalog,textures,profile,caps})` returns `{catalog,arrays,layerOf,fallback,stats}`.
Await `arrays` before building geometry or reading resident byte totals. The renderer injects
`textures.createDataArrayTexture(data,w,h,depth)`; the pure module can instead return descriptors
inside a worker. Unpublished catalogues or any missing/failed map switch **both** maps to 64²
RGBA8 token cards. Identical token/window patterns share a fallback layer; `layerOf` supplies its
remapped address. Fallback walls retain dark window rectangles, neutral normals, zero height and
flat class colours. `stats().bytes` counts allocated array storage, including fallback, and is checked
against X0b `textureBytes`. Float window/night metadata is separate from those bitmap arrays.

X0e `loadArray` combines individual source layers and rejects prepacked multi-layer inputs.
`createCardTextureAdapter` in the material module handles these prepacked arrays through the same
vendored KTX2 loader, `predictFormat` and `chainBytes`, with one decoder worker. T3/T2 use FULL;
T2M uses LITE; T1/T0 discard one further LITE mip. It validates every selected mip payload and
same-origin URL, and disposes partial loads before token fallback. The caller disposes its adapter.
This adapter is not a change to X0e's loader policy or to any game texture system.

`buildLod1Chunks(input,{profile,cards,catalog})` accepts the same `{rec,kitRaw,params,lay,paints?}`
as LOD0 and the awaited card handle (or generated metadata). Walls are opaque quads; adjacent
identical bays and empty wall bands merge, with UV repetition. A party edge uses
`input.neighbours[edge] ?? rec.partyEaves[edge] ?? 0`, matching LOD0, and retains only the exposed
height. The tube side-window hash uses the same stream and 30% chance. Roof token/paint/pool
selection and encoded building identity delegate to LOD0 chunking. Ground and upper storey
heights come from `lay.storeys`. Chunks carry `cardLayer`, `cardUV`, `cardRect`, `cardMetric`,
`gfxTint`, normalized canyon AO `color`, the night attributes and `kitBld=4*fadeIndex+1`.
The exact encoding is read from LOD0's roof chunk, not re-derived from RB order.

| Family | Current candidate | Authored rule still requiring work |
| --- | --- | --- |
| tube_old / tube_90s / tube_new | storey/bay strips, plain sides merge, simplified roof surfaces | ≤16 whole-house shell for old tubes; balcony silhouette, stepped masses |
| fr_shop | per-bay strips and roof | cornice prism / complete silhouette |
| fr_villa | wall strips and full roof top mesh | boundary wall and complete prism closure |
| collective_old | per-storey bay strips | one face card and cage-depth identity |
| highrise_new | bay/storey strips | four-floor face bands and crown card |
| port_warehouse | bay strips and original roof planes | one wall card and row-merged container stacks |
| civic | end/centre/gallery bay keys | plinth strips, full gallery/compound silhouettes |
| market | kiosk/vent keys, real roof | authored kiosk/vent imagery and compound parts |
| temple | wall cards, curved roof using fewer T1 segments | prop cards and complete compound |
| f10_suburban | walls and roof planes | broader F10 geometry fixtures beyond the core's empty population |
| f11_estate | per-storey bay strips and mansard surfaces | all mansard side closures and row context |
| f12_roadside | ordinary wall/roof candidate | canopy/soffit/islands, frame/net/hoarding and subkit masses |

The clutter atlas row exists but has no measured per-item crop contract. Crossed clutter cards
are explicitly deferred in builder `decisions`; unresolved atlas imagery is not guessed.
Roofs remain XB3 `opaque` chunks with complete `gfxMat/gfxTint/gfxAux/color/kitBld` attributes.
The family triangle table and every known over-budget fixture are in the XB2b report.

`createFacadeCardMaterial({profile,cards,chunks?,wetUniform,hourUniform,fadeTexture?,msaa,registerWarm?})`
uses MeshStandard, vertex colours, standard environment/fog and all five XB3 chunk slots.

| Profile | Card features |
| --- | --- |
| T3 / T2 | albedo, normal, ≤8 parallax steps + one refine in window/door rectangles, fade by 1.5× start radius; seeded 2.5–4 m flat-colour room box; environment reflection |
| T2M | albedo and normal |
| T1 | albedo and live window emission, no normal |
| T0 | albedo only |

Wet response mirrors `wetApply` for vertical faces at w=0,.5,1. World normal determines vertical
exposure. Night occupancy imports XB2a's integer GLSL and rule table; floor/bay grouping and
original building hashes remain live. `light_end` is also available to XB4. A float metadata
texture holds wet parameters and window rectangles, without a third card bitmap map.
Factories have a fixed key `gfx2:xb2:card:v1:<profile>:<chunkHash>` and no instance state in the key.
`registerWarm` receives `{id,material,targets,profiles}`, matching XB3's callback shape.

## LOD2

`buildLod2Chunks(input,{profile,catalog?})` returns the same typed chunk format. It makes exposed
footprint walls, expected mean wall/roof colours, roof surfaces, and window rows from floors/bays.
Night rows share `windowLit` identity; shops retain one logical bay cell. Its standard material has
colour, window emission, fog and wet **darkening only**. It has one fixed
`gfx2:xb2:lod2:v1:<profile>:<chunkHash>` key. T0 omits night emission.

XB8a may also feed the colour-only record below, without kit parameters/layout:

```js
{
  id, seed, index, // index is a globally allocated fade index minus one, not a tile-local index
  footprint: [[x,z], ...], groundHeight: 0,
  eave: 10, floors: 3, groundStoreyHeight: 3.9,
  baysPerFace: [1,0,1,0], frontEdge: 0,
  edgeRoles: ['front','party','rear','side'], partyEaves: {1: 6},
  roofForm: 'flat', roofPitch: 27,
  colours: {wall: '#c0b8a0', roof: '#7a6050'}, family: 'tube_old'
}
```

`index`, `seed`, footprint/eave and both colours are required. XB8a owns the global index allocation
above the core range; XB2b obtains the actual `kitBld` encoding through LOD0, then adds level 2.
Window rows respect unequal ground/upper heights. The candidate does not yet preserve all stepped
masses/crown boxes; see the per-family and triangle limitations rather than treating a generic box
as an authored far representation of every family.

## Card bake runbook (host)

First resolve the card-memory/design gate and missing family semantics listed in the XB2b report.
A full bake currently refuses the over-budget plan. Do not publish a catalogue merely because it
has complete semantic keys. Restore the full X0e ingested texture catalogue and approved source
text-check records, particularly XD2-f789 §6.4; no source rasters are copied from the box to Git.
Use the same Chromium/encoder versions as the evidence when checking byte determinism.

```sh
set -e
# Set these absolute host paths to the approved full inputs and an external output directory.
XB2B_DESIGN=/absolute/path/to/approved-design
XB2B_CATALOG=/absolute/path/to/approved-normalised-catalogue.json
XB2B_OUT=/absolute/path/to/xb2b-host-evidence
# 1. Planning must exit 0 at the binding minimum density and resident caps.
node tools/gfx/bake_kit_cards.mjs --plan --out "$XB2B_OUT/plan.json"
# 2. Full ingestion: use the already documented X0e command/catalogue, jobs=2.
node tools/gfx/ingest.mjs --run --catalog "$XB2B_CATALOG" --src-root "$XB2B_DESIGN" --jobs 2 --out "$XB2B_OUT/ktx2"
# 3. One Chromium per invocation, no simultaneous game/probe browser.
node tools/gfx/bake_kit_cards.mjs --bake --all --ktx2 "$XB2B_OUT/ktx2" --out "$XB2B_OUT/cards-a"
node tools/gfx/bake_kit_cards.mjs --bake --all --ktx2 "$XB2B_OUT/ktx2" --out "$XB2B_OUT/cards-b"
# 4. Compare layer PNG and FULL/LITE KTX2 SHA-256 lists; every X0e qc must pass.
#    Inspect every contact sheet and OCR-spot-check f789 cards. No brands/readable lettering.
node tools/gfx/bake_kit_cards.mjs --plan --from-bake "$XB2B_OUT/cards-a/catalog.json" --out js/gfx/kits/cards_data.js
node tools/qa/gfx/xb2b_probe.mjs --catalog "$XB2B_OUT/cards-a/catalog.json" --out "$XB2B_OUT/probe"
# 5. Only after every quality, memory, program, night and swap gate passes:
node tools/gfx/bake_kit_cards.mjs --plan --published --from-bake "$XB2B_OUT/cards-a/catalog.json" --out js/gfx/kits/cards_data.js
```

The baker renders real T3 LOD0 geometry orthographically, with neighbouring bay context in the
assembled building, crops the target bay, and reads a raw RGBA8 render target. A bake-only XB3
instance registers channel passes before `warm`. Unpublished material rows are isolated in tiny
token pools so one absent row does not demote real sample rows; physical texture tiling and token
parameters are unchanged. The six ingested sample files remain available, but only actually
acquired UIDs contribute imagery. Neither interior `int_*` rows nor invented atlas crops are used.
Each pass has a deterministic repeat readback; each KTX2 is encoded twice and byte-compared.
Output files are `cards-a/assets/gfx/kitcards/<set>.<albedoA|nrao>.ktx2` and the identical-named
`cards-a/assets_lite/` twins. The catalogue and verifier summaries identify each file/hash/layer.
The report derives a host-duration estimate from measured **offline job duration**, not GPU
frame performance or a claim of hardware speed. Full-family complexity still requires host timing.

Measured box sample (raw cards_v2/catalog.json): 64 cards, 1287.05 ms mean total/card including library/warm, 7743.28 ms mean encode/repeat/verify/file. Linear extrapolation for 4989 layers / 108 sets is 162.77 minutes for one full bake, 325.54 minutes for two. This is an offline-job estimate with token substitutions, not GPU timing; real full-family art must be remeasured. The full bake is blocked by memory and precision/visual gates.

Publish all verified FULL/LITE twins together in **one** `assets-storage` commit. On the host run
`node tools/check_assets.mjs` against both trees and the exact candidate pin. Commit the generated
`published: true` catalogue with its matching source/file hashes. Submit the resulting assets SHA
to the serialized repin queue; wait for its merge/check before any later repin. Never put binaries,
PNG contacts or bake output in code Git, and never run two repins in flight. The box performs none
of these publication steps.

## Cost (XB2b addition)

The preceding `## Cost` section is the historical LOD0 baseline. Its implementation remains the
explicit default `kitCost(...)` path; `--lod0-only` runs that path. `--all` now adds LOD1 between
profile radii and LOD2 out to `BUILD_RADIUS` read by name from `js/world.js`. `.lod0` retains the
original result. LOD1/2 use 450 m cells, with 300/450 m call alternatives reported, and LOD1 live
casters are counted only within the existing cascade range. No radius/share/budget is raised.
Worst-view tables, overshoot, and owner options are generated in `docs/XB2b_REPORT.md` from raw
cost JSON. T0 has no kit-share gate and is compared with its total `budgetFor('T0')` ceiling only.
The standalone probe checks measured GL main calls/triangles against `kitCost`'s submitted-batch
model for the exact same camera frames. Global scene/shadow budgets remain a separate cost gate.

Measured combined cost (including live shadow submissions) at each profile's worst-call view:

| Profile | View | LOD0 calls / tris | LOD1 calls / tris | LOD2 calls / tris | Total calls / tris | Calls / tris limit |
| --- | --- | --- | --- | --- | --- | --- |
| T3 | game_6 | 35 / 316324 | 609 / 64874 | 43 / 324527 | 687 / 705725 | 227.5 / 2100000 |
| T2 | game_6 | 29 / 197427 | 664 / 60956 | 43 / 332935 | 736 / 591318 | 175.0 / 1400000 |
| T2M | game_6 | 20 / 44430 | 328 / 28445 | 43 / 345557 | 391 / 418432 | 91.0 / 630000 |
| T1 | game_6 | 10 / 7501 | 244 / 21213 | 43 / 349408 | 297 / 378122 | 63.0 / 350000 |
| T0 | game_6 | 0 / 0 | 214 / 12784 | 43 / 354468 | 257 / 367252 | 120.0 / 400000 |

The worst-triangle view can differ from the worst-call view: T3 764606 / 2100000; T2 684394 / 1400000; T2M 543565 / 630000; T1 496561 / 350000; T0 481492 / 400000. T0 limits are total scene limits, without a kit-share gate. All other rows use the binding kit share. Raw inputs: `cost_current_summary.json` and `cost_current_<profile>.json.gz` in the XB2b evidence. Calls remain over the share on every gated profile; T1 triangles are over as well. These counts do not authorize a radius/budget change.

## For XB2c (XB2b addition)

Await the card handle, then build per-cell geometry; card address remapping must happen **after**
knowing whether fallback was selected. Roof chunks still acquire XB3 leases and pass `prepare`.
Warm the card and LOD2 programs, XB3 roof Mesh/Batched variants actually used, the shared kit
emit variant, and `material.userData.depthMaterial` on the actual target. Attach the latter as
`mesh.customDepthMaterial`; `createKitLodDepthMaterial` also accepts roof geometry and its
existing encoded attribute. Depth uses the same always-compiled dither and a fixed profile key.
D3-K closed security glow, sign/LED gains and animation do not yet match the LOD0 emit path;
these are also visual/night handoff blockers. Point-light distance-shadow variants are not implemented; XB2c/XB4 must account for that before use.

Pass live `{value}` wrappers for the existing wet uniform and game hour. `fadeTexture` defaults
to one texel selecting level 1 for cards or level 2 for boxes, so fallback geometry is visible before
streaming exists. With the real global texture, update `kitFade.value` **and** `kitFadeWidth.value`
on card, LOD2, depth and shared XB3 roof-fade uniforms. Shader keys do not change. Follow XB2a's
reserved texel-zero/global-index convention. No worker/cache/runtime, cross-fade controller or
game hooks are included in XB2b. Leave `published` false until the host gates and repin finish.

## XB2bcFU — additive follow-up (2026-11-07)

This section records the follow-up to the historical XB2b implementation above. The builders
remain standalone, the generated catalogue remains unpublished, and the game has no consumer.
The measured gates and remaining exceptions are in `docs/XB2bcFU_REPORT.md`; the older tables
are retained as historical results.

The runtime catalogue now uses deterministic dictionary columns compressed with gzip/base64.
`cards_data.js` keeps its generated header and default export. `expandCardCatalog` uses built-in
browser/worker decompression; the planner retains physical dimensions, representatives and area
tables tool-side. Semantic keys, layer addresses, profile allocation and fallback statistics are
preserved. This changes packaging, with no density or resident-budget change. Consumers receive
the usable catalogue only after `await expandCardCatalog(...)` has completed; the generated module
therefore uses top-level `await` and callers must await their module/catalogue setup before reading
layers or resident byte totals. Regenerating `cards_data.js` is tool-only: run the bake planner
with `--plan` (and, for a completed bake, `--from-bake`); do not hand-edit the generated module.

Packing version 2 separates three visible pixel classes in albedo alpha: 128 untinted,
192 emission and 240 wall tint. Numeric alpha stays 255. Version 1 remains decodable for older
catalogues. Actual opening rectangles, uint24 hash, floor/bay, family schedule, tint, gain and FX
are copied through the canonical LOD0 attribute encoder into per-instance float metadata.
A representative image cannot assign a different window identity to the instance. Canonical
flat metal/glass rectangles also retain their PBR response and depth relative to those openings.
No additional painted artwork is inferred from these metadata.

The card-only encoder leaves X0e's encoder, decoder and both acceptance thresholds unchanged.
Numeric UASTC/Zstd mip levels are encoded from the same explicit reference resize used by X0e,
then assembled as independent standard KTX2 levels. Albedo stays ETC1S. Bounded deterministic
alpha feedback adjusts encoder inputs while the verifier continues comparing unmodified source
images. Every completed bake retains original-verifier, alpha-code and determinism results;
encoding success is independent of the street ΔE and visible-window gates.

LOD1 face patches address up to four existing array pairs, with no resampling or density change.
`packLod1Entries` groups bindings deterministically per material and cell and remaps only patch
bank addresses. `mergeLod1Cells` then returns `{cell, chunk, ids}` groups for one mesh per material
and cell, with merged typed buffers, remapped face/material indices and preserved `kitBld` values.
It leaves the source chunks reusable. The QA renderer uploads these groups; `kit_cost` counts
the same material/cell groups. Cell size, radii and shares keep the existing policy.

The follow-up adds canonical stepped walls and terrace roofs, balcony slab rows, French cornice
prisms, collective/warehouse face cards, tower bands and crown envelopes, civic plinth strips,
authored villa boundary cards and row-merged warehouse containers. Boundaries and containers
require supplied parcel/yard polygons. Roadside petrol/site variants use their authored masses.
Villa roofs retain their full geometry; temple roofs retain canonical reduced curved geometry.
The basic old-tube shell follows the whole-house prism rule, but irregular and stepped core
footprints can still exceed its ceiling; those are explicit failures in the report. A fixture pass
is not full-core budget certification. Galleries, compound layouts, roof clutter and atlas item
crops still need their authored surface/crop inputs where listed in the report.

For reproducible evidence use two independent output directories with
`node tools/gfx/bake_kit_cards.mjs --bake --out <dir>`, compare PNG/KTX2 hashes, then run
`node tools/qa/gfx/xb2b_probe.mjs --catalog <dir>/catalog.json --out <probe-dir>`.
Regenerate the shipped module only through `--plan --from-bake <dir>/catalog.json`.
SwiftShader establishes functional composition and path consistency; it establishes no physical
colour accuracy, GPU timing or integration approval.

Callers that build against a material library with custom residency/pool capacities may supply
`input.budget` to LOD1. It is forwarded to the internal canonical chunk encoder so flat awnings
and the library lease use the same pool. The public builder signature is unchanged; omitted
budgets retain the original default geometry, metadata, pool keys and counts. The follow-up
retains an independent fixture hash comparison and a thin metal awning regression for this case.

Final bake hashes are retained as produced. A later QA-only change passes that budget in the
probe renderer/count model; `bake-source-equivalence.json` records the prior file snapshots,
their actual bake hashes, the exact one-call replacements and unchanged bake function bodies.
The final probe uses current source hashes. The generated module keeps current planner sources
and the sample bake's actual source dictionary as separate provenance records.

## Runtime

XB2cH restores the runtime hooks behind the existing `?gfx2=kits` opt-in. With no flag,
imports remain inert and no kit preparation, worker, storage, renderer resource or tick runs.
The hook delta is `citygen.js` nine lines, `world.js` five, and `main.js` one Start-barrier line.
The Citygen hook keeps legacy geometry and building metadata until a published kit
program passes real `LINK_STATUS`, location-budget and diagnostics checks. A failed link or
context restore leaves the legacy facade visible and records `fallback`.

Import is inert. `prepareKits` performs the plan/RB/catalogue SHA checks and makes one ON/OFF
decision. The active profile comes from X0d. The worker receives `{op,cell,profile,buildings,
hour,states}` and transfers typed chunk arrays; the idle scheduler is the main-thread fallback.
The shared XB3 material library owns the kit pools. Packed `kitIdentity`/`kitCard` feeds remove
unused card/window attributes before and after XB3 preparation. Geometry without `kitBld` keeps
fade index zero; later packages must preserve that rule.

LOD radii remain `budgetFor(profile).kitLodRadiusM`: T3 `[90,450]`, T2M `[40,300]`, T1
`[25,250]`, and T0 `[null,180]`, with the existing hysteresis. The R8 fade texture reserves
index zero, uses adjacent 500 ms ordered-dither transitions, and releases far cells. The final
fix also prevents a resident detailed facade from being replaced by a nearby coarse shell while
the requested coarse LOD is still streaming.

Warm keeps the actual Mesh/BatchedMesh, emit, card, LOD2 and depth/shadow variants. Player,
assets, horizon and npc4 steps have independent bounded errors; optional 404s do not block kit
warm or readiness. The one-line Start wrapper joins `kitsReady` after core warm, without
a timer bypass. Horizon warm waits for ready terrain and pending silhouettes to drain.
World depth warm uses real world meshes, including hidden parents, and restores their
visibility/culling and shadow camera/matrix state before normal rendering resumes.
Context loss clears coverage, reuploads retained arrays/textures and recompiles before hiding
legacy geometry again.

Shop states read the existing game hour and preserve seeded +/-0.5 hour jitter and the 8% partial
shutter cohort. D3-K slot/plugin inputs were checked against every SHA256 in the XB2-in
manifest for XB2cH; the unspecified pre-opening interval remains provisional at 30 minutes.
Each bay's own state drives its opening. Shop interiors use the binding lux gains without
the residential window-curtain multiplier. Packet cache ABI is `xb2ch-1`.
No PointLights are added. The historical T1 C2 targeted run at 56095e0 measured all six selected
same-pose luminance ratios above 0.8x OFF, but only one LOD0 bay was resident; full night
coverage remains open.

## Cost and acceptance (XB2cFF)

The candidate focused kit suite at b9c46fa is 37/37 with no skips or TODOs. After the intentional hook revert the final suite is 33 pass/4 integration failures, without skips or TODOs. T1 forced-16 box evidence at `t1-ab0.json` on `ab0d57a` has 194
links, zero failures and maximum 15 locations. Its `kitCost` matches all three sampled
views and observed share ratios remain below the provisional T1 share. The same box run measured
`sliceMsP95=38.7` and `tickMsP95=97.6` at C2_night, cache `0/7` hits/misses with an IndexedDB timeout, and
no resident LOD0/LOD1 pair for the swap probe. These are handoff measurements, not acceptance
claims. See `docs/XB2cH_REPORT.md` for the current hookup/identity evidence and review gates;
`docs/XB2c_REPORT.md` retains the XB2cFF history.

| Owner | Remaining handoff |
| --- | --- |
| XB10 | Review all eight golden looks after complete residency; check night and LOD appearance. |
| XB11 | Keep the runtime/data provenance inventory; full card KTX2 and Pages packaging remain open. |
| XB5b/G8 | Review the measured sign offset list and `shopfrontSlots` anchors. |
| XB8 | Keep the record-based LOD2 input contract and CITYX fade indices. |
| XB13 | Continue skipping gfx2 kit roots during far-hide and merge passes. |
| XH1 | Measure GPU submit/frame time, VRAM, phone CPU and memory soak on real hardware. |

Historical XB2cF/pre-alignment measurement: 651 matches, 649 exceeded 0.15 m and 396 were
unmatched. These rejected-attempt numbers are not final XB2cFF placement results. Runtime now
aligns each live atlas instance with the matching footprint edge (including corner side faces)
and restores the original pose on fallback; the probe reads the rendered instance matrix.
See the current report for the post-fix measured subset and remaining unmeasured signs. XB11 must
retain the generated module byte sizes and provenance inventory; the default flip still requires Gate C.


## XB2aART

`massing.js` intersects component plans with the real RB polygon in the street frame.
Ground-level geometry is clipped against that envelope. French avant-corps recess the
flanks; L/T wings, corner towers, added modern storeys and canted corner bays keep their
own roofs and stable floor/bay offsets. Civic plans retain non-convex surveyed outlines,
using roof breaks there; convex footprints host the authored wings and pavilions.
Pavilion eligibility uses the post-clipping count and prunes detail before massing.

F5 podium/setback was already present on base. New crowns, mechanical screens, tanks,
rail and antennas use existing F5 rows and the original variant draw. The authored F5
flat deck takes precedence over incompatible RB shed/gable pins so an open crown remains
open. Temple optional zones are removed in the specified order and each compound exports
survived/dropped parts and tree/bonsai anchors. No tree mesh, lettering or emblem is made.
Curved roofs keep an explicit ridge, including the odd T1 7 × 3 grid's middle-strip split.

LOD1 builds component walls in their exact card-key/edge frames and merges the existing
pools. Villa roofs remain complete; temple roofs keep every hall/gate/bell/tier, with fewer
segments. LOD2 merges component envelopes, roofs and crown/plant tops into existing colour
chunks. T0 uses the same massing as T1. These changes add no material catalogue row or program.
The measured LOD1/LOD2 costs and five highrise T3 sample-colour comparisons fail their
acceptance gates; implementation here is not visual or budget sign-off. See the report.

The sample baker expands compounds into their canonical component inputs before cropping;
use `bakeCards` for these families. `xb2b_probe.mjs --families <comma-list> --catalog <sample>`
filters the street fixture without changing its cameras or ΔE computation.
`xb2aart_silhouette.mjs --root <tree> --out <evidence.json>` measures fixed 0.10 m coverage
and depth. `--neighbours fr_shop,fr_villa,civic,highrise_new,temple` uses 0.5 m front/top hashes
plus the original paint/material tuple. Outputs and previews belong outside Git.
