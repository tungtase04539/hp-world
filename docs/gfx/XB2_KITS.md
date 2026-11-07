# XB2 kit geometry contract

Tóm tắt: bộ dựng độc lập, chưa nối vào game. Giữ bảng biến thể XB1, dùng vật liệu XB3 và ô 300 m. Các khác biệt thiết kế và phần hình học chưa hoàn chỉnh được ghi ở Open; xem docs/XB2aFUFU_REPORT.md và các báo cáo lịch sử trước khi tích hợp.

## Data path

`loadCore + prepare → assign → variantOf → layout → assembleBuilding → buildBuildingChunks → createKitCellBatch`.

Only `batch.js` and `materials/kit_emit.js` import Three. Other kit modules accept data and produce deterministic records/typed arrays in module workers. The generated plan is inert: no game import was added.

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

Worker-safe modules are expr/dialects/assemble/skeleton/shopfront/night/lod0/plan/render_consts and existing XB1 pure dependencies. Runtime data paths: `content/gfx/kits/<family>.json`, `content/gfx/kits/variant/<family>.json`, variant/paints.json, `content/gfx/shopfront/{shopfront_slot,shopfront_plugins}.json`, `content/gfx/materials.json`, `content/gfx/material_residency.json`, and `js/gfx/kits/plan_core_data.js`. Native JSON module imports are used for shared shop/paint/residency/night data; pure XB3 token/trim dependencies and the batch emit factory use awaited native module-URL imports (top-level await), so wait for module evaluation before use; resolve fetch URLs with `new URL(...,import.meta.url)` in the worker loader. References/generators in attachments are never runtime dependencies.

Call `library.acquire`, drain `tick`, remap layers, prepare, add and flush before showing a cell. Register shared-library fade chunks before warm-up. `kitBld=4*fadeIndex+lodLevel`; core fadeIndex is RB index+1, texel zero reserved. Future CITYX/ring ranges start strictly above the core count. LOD0 including emit uses level0; XB2b must encode levels1/2, including XB3 roof chunks. Fade texels store continuous L in R8 as round(L*85), 3=hidden. KIT_DITHER_GLSL uses `kitFade`/`kitFadeWidth`, clamps texture coordinates and always keeps encoded values [0,4). Missing attributes on non-kit meshes therefore keep all fragments. When replacing/resizing the fade texture, update both `kitFade.value` and `kitFadeWidth.value`; these are uniforms and do not change the program key. Bayer phases complement adjacent LODs without gaps/overlap. Use a global texture of at least count+1 texels, width≤2048.

Batched parameters are per instance, so reserve for parameter groups, not just house count. `setVisible` swaps buildings; merged fallback keeps a hidden set and rebuilds on flush. State/hour changes rebuild fronts and update the shared hour uniform as appropriate. Warm XB3's geometry variants plus the one emit BatchedMesh variant against the actual scene/lights/environment/fog/render target before Start; output-colour-space differences create real shader variants. T0 has no emit geometry: the probe explicitly compiles its factory, while the runtime can omit that unused program. Hash attributes are exact 24-bit integers: cast directly to uint, never add .5 at that magnitude.

## Open

Selected authored ornaments now include French shop balconies/consoles/pilasters/string courses/parapets, villa quoins/veranda, civic cornice/fins/stairs, tower crown members, and temple burner/stone lanterns/gate members/ridge ornament. Full placement still needs French retrofit/projecting wings, real parcel data and low-tier villa boundaries, subtype-specific crown silhouettes, warehouse yard lanes/gates/masts and full compound layout, civic corner/curved pavilions, complete market dressing, temple helper roofs and multiple halls, F12 scaffold/net/crane/yard/foundation/sag, and complete per-family facade decal/clutter distributions. These need continuation before visual sign-off. Two F10/F11 parts have overwritten numeric positions in design JSON; their original positions are recovered from the reference generator at lines179/245 and should be corrected by DESIGN at source. The historical XB3 static test bans literal consumer imports across all js, which is wider than this task’s no-existing-consumer boundary. Native module-URL imports retain the required dependency; our static audit separately proves the real boundary. Reflex hip wavefront split events and shallow inset polygons still need continuation. F11 row-wide design/end-cap overrides remain open because no row endpoint context is supplied.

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
