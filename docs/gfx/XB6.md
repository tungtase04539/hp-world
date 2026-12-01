# XB6 — calendar vegetation, water and surfaces

Tóm tắt: `gfx2=veg` bật mùa cây theo ngày thật tại Việt Nam, ánh sáng lá, cỏ và lá rụng; `water` bật màu nước phù sa, chi tiết bờ và gợn mưa; `surfaces` bật bảng màu và độ ướt theo lớp mặt. Không có cờ hoặc `gfx2=0` giữ nguyên shader cũ. Xem `docs/XB6_REPORT.md` để biết kết quả kiểm tra và các điều kiện chưa đạt.

## Entry points and flags

Use `?gfx2=1` or a case-sensitive comma list such as `?gfx2=veg,water,surfaces`. Unknown names are ignored; `all`, an empty value and an absent parameter enable nothing. The URL is parsed once. `gfx2Override(map|null)` is a test seam.

This base has X0b budget/stats/subsys and bench files but no X0d flags/profile/warmup. `js/gfx/veg/gfx2.js` therefore implements the specified temporary flag parser. X0d must include **surfaces** in its registry. Profile precedence is gated `qaProfile`, `window.__hp.gfx.profile`, then `TIER` (3/2/1/0 → T3/T2/T1/T0). Touch input is never consulted. In plain Node, the helper avoids the browser device probe and defaults to T0; the test loader supplies its own TIER. No warmup registration is available on this base.

## Calendar

`createSeason({now, data, search})` reads the real date in `Asia/Ho_Chi_Minh`, with a fixed UTC+7 fallback. February 29 folds to February 28. `tick(nowMs)` rechecks after ten real minutes; game midnight never advances this calendar. The date priority is preview, URL `date` / `month`, then real date. `today` explicitly previews today even when a URL date is pinned; clearing preview restores the URL/real source.

```js
const season = createSeason();
season.dateKey();                 // YYYY-MM-DD
season.date();                    // year, month, day, non-leap doy
season.channels('bang', hash);    // foliage, flush, turn, red, flower, fruit, litter
season.bloom();                   // original trees.js bloomShare, no copied formula
season.setPreview('dong');        // or '02-19', null to clear
season.onChange(fn);              // returns unsubscribe; only date-key changes
season.isTet();                   // inclusive -21 … +15 days
season.regrowth('catcut');
```

Presets are `today`, `xuan` (03-20), `ha` (06-10), `thu` (10-15), `dong` (12-28), `tet` (current real year's supplied table). Years outside the table use its last year and log once. Preview never reads or writes storage. Catcut/lop regrowth follows the real date even during preview.

Cyclic keyframes use smoothstep and per-tree date jitter. The supplied monthly table is **unnormalised**: bàng on January 15 has red .95 plus turn .124. The bounded December turn weight also differs from its raw row (.275 versus .314). `rawChannels` reproduces that design table; `channels` reserves red first, then flush, then turn, ensuring their sum is at most one. It is mathematically impossible for all three bounded weights also to stay within ±.03 of that January row. See the report.

XB6FFU owner/Claude Design decision: retain both authored rows (01-15 total 1.074, 12-15 total 1.039). The runtime bounds remain deliberate; no data correction or further approval is pending for these rows.

`mountSeasonChips(container, season)` returns `{element, unmount}`. The control uses DOM buttons and a day slider, fits a narrow container, and resets preview on unmount. It is deliberately not mounted in the game; the photo-mode owner supplies its container and lifetime.

## Tree rendering and atlas seam

The hook installs after the existing tree system is built, then chains the near/depth/impostor callbacks. With the flag off it returns null without allocating season state or changing material keys. `setDate(m,d)`, `getDate()` and `setSeason` delegate to the new engine when enabled; numeric `setSeason` retains a pinned bloom override. `setSeason(null)` restores the date source.

One added instanced attribute, `aSeason = (foliage, flush, turn, redOrFlower)`, follows every regroup copy, including impostors. XB6F uses flower for phượng (sp=2), with the `veg.flower_phuong` ramp and the seasonal atlas flower cell; other species retain red. Record interpolation and visible-buffer copies both yield at a 4 ms deadline, with at most 256 operations per slice. CPU fixture maximum was 2.24 ms for 8,622 records plus 8,800 visible copies. This is a cooperative deadline; the browser under CPU contention exceeded the wall-time target in an earlier smoke revision. The species id is packed into `aInst.z` in multiples of 8; the original phase remains modulo 8. This avoids a seventeenth vertex-attribute slot on minimum WebGL2 implementations. Existing T3/T2 twig cards have kind 0 and remain visible when foliage collapses; no new tree geometry, LOD radii, placement or card counts are introduced.

Placeholder hue changes map texel luminance to the flush/turn/red token ramps. Far trees use the same per-instance coverage and tint, applied to canopy pixels in their existing bake. Their trunks are retained. The final AI atlas needs per-season impostor bakes later.

XB6FFU caps phượng blossom coverage at .70 and blends .25 flush green at peak bloom .8, bounding flush and turn by the remaining coverage. The existing calendar drives the transition, including sparse January flowers. The flower ramp's light stop is orange-red `#E65C3E`; both near and impostor paths consume the same attributes and ramp.

```js
vegAtlasSource();                 // current texture, canvas (if retained), cell map
vegAtlasSource({texture, cells}); // register the legacy atlas fallback
setVegAtlasSource(() => ({
  texture, cells: {bang: {green: [u0,v0,u1,v1], red: [u0,v0,u1,v1]}},
  cellsAreSeasonal: true
}));
```

The provider must keep the existing premultiplied RGBA / linear-tagged atlas contract. The switch changes the texture and uniforms, without creating a season-specific program. The placeholder returns the current canvas texture plus legacy cell rectangles; canvas backing storage still follows the original release/restore lifecycle.

Leaf lighting adds front-face wrap (.35), species-dependent transmission, a sun-luminance cap, and rain/fog attenuation. This base stores crown AO in RGB, not vertex alpha; the initial crown-depth estimate uses that AO. Wind uses species amp/frequency/flutter and the weather multiplier. Transmission is disabled below the sun horizon, including the existing main-light switch to moonlight.

## Understory and profiles

| Profile | Leaf light | Grass | Litter | Rain rings | Shore |
|---|---|---|---|---|---|
| T3 | wrap + shadowed transmission | 30 m, ≤27,000 tufts | 60 m, ≤6,000 | full | animated |
| T2 | wrap + shadowed transmission | 22 m, ≤12,000 tufts | 60 m, ≤6,000 | full | animated |
| T2M | wrap + sun transmission, no shadow lookup | none | 40 m, ≤6,000 | half density | animated |
| T1 | wrap | none | none | off | static |
| T0 | off | none | none | off | static |

Grass uses crossed two-quad cards, 8 m cells, and one InstancedMesh. Density is below the design maxima to reserve the triangle budget: T3 uses a 17×17 lattice per cell (4.516/m²), T2 13×13 (2.641/m²). A shader dither fades only inside the requested radius; cached cells include a movement margin. Static camera updates do not rebuild. The sampler decodes the published LU raster read-only and accepts GRASS only, excluding road plus sidewalk widths, water and current building/landmark footprints. XB6F also excludes current plaza/parking claims, actual raised paving triangles captured before freezeStatic, and rotated tree-pit bounds. The installer passes scene and tree records; paving receives a .2 m tuft margin. No tree-pit, hedge or dressing geometry is modified.

Grass is capped at 108,000 / 48,000 submitted triangles. With the 12,000-triangle litter cap, the combined ceilings are 120,000 / 60,000. The full-lawn lattice produces 102,884 / 38,532 grass triangles at the tested cells. Both roots are tagged `gfxSys='veg'`, have cell bounds, and never cast shadows.

XB6FFU uses linear vertex colours from the lawn token's typical dark green `#58743A` at each blade root to its lighter yellow-green `#7A9452` at the tip. The material stays white to preserve those token albedos; seasonal dry-tip shading still applies.

XB6FFUFU gives both crossed cards upward normals `(0,1,0)` and undoes the DoubleSide fragment normal flip for this tuft volume. The paired 2 m crop removes the dark back-facing blades without changing the token colours, sampler or card topology. Airborne phượng petals use the original procedural alpha silhouette in `veg/petals.js`, a `#D9442A` → `#E2623E` gradient and a 9 × 5.5 cm card with deterministic size/aspect variation. They retain the existing calendar, falling motion and three matrix buffers.

Litter uses one five-cell procedural atlas, `round(litter*6)` placements within .9 crown radius, and a 60% kerb bias where a kerb exists. Street litter fades by 40% at 05:00–06:00 game time, then recovers visually through the day; park records keep their litter. Bàng red leaves, both flower petals, leaflets and pods share the same mesh.

## Water and surface seams

`applyWater2(material, {profile})` chains the existing water shader. It keeps the shore texture and city-night chunk, uses the river/lake tokens, adds a thin 0.3–1.2 m foam/flotsam band and shore-side damp tint, and uses the shared analytic ring normal on supported profiles. No pass, target, material split or mesh is added. `setWaterReflectionSource(texture|null)` stores a future SSR source; it is not sampled yet.

`applyRoadSurfaces(material, {THREE, profile})` and `applyGroundSurfaces(material, {THREE, profile})` use the factory’s Three namespace, preserving CPU-only imports of landuse/road data. `SURFACE_CLASSES`, `ROAD_CLASSES`, `LAND_CLASSES`, and `roadClass(layer, age)` expose the mapping. All eleven ground tokens carry an XD6 wet row and XD5 reference. Road markings are applied after the dry albedo clamp, with their existing masks and wear unchanged. The old single wet factor is replaced by class darkening/saturation/roughness. Blinn-Phong shininess is `clamp(2 / roughness^4 - 2, 2, 256)`.

Puddles use procedural world noise, class eligibility, gutter weight 1 within .6 m tapering to .3 at 3 m, and accumulated fill. On this base E3 overloads ribbon-road `aSurf.w` with lane count; gutter distance there is recovered from half-width minus lateral UV. Soil puddles use a brown tint. The original cell structure and draw calls remain.

The owner-requested `xd6_wet.json` override `xb6fT3Asphalt` now uses wet albedo multiplier .88, specular .13, puddle albedo .03, contrast 1.0 and noise edges [.40, .62] at a 5 m scale. Wider low points, a puddle-only .32 Phong coat approximation, stronger sky/lamp terms and a dim blue night-sky reflection make the pools visible at night. Paint exclusion and eligibility/fill masks still gate the coat. Only T3 asphalt uses these overrides; the shared one-argument mask keeps [.54, .78] for other surfaces/profiles. Its generated runtime data comes exclusively from `tools/gfx/xb6_data.mjs`.

`createWetInput()` / singleton `wetInput()` provide `update(realSeconds, optionalInputs)`, `stepAt(seconds)` and `state() → {wetness, rain, puddleFill}`. The read-only weather uniforms supply current wetness/rain. Showers fill over 480 s, drizzle approaches .35 over 1,500 s, and dry weather drains over 1,500 s. Class drying multipliers are exposed as data; the shared weather source still controls wetness. XB4d replaces this provisional source later.

## QA

Only `__hp.gfx.veg`, `.water`, and `.surfaces` are added lazily; existing GFX keys are preserved. Vegetation exposes `{season, preview, stats}`, water and surfaces expose `{state}`. `stats()` returns tree count, season ticks, grass instances/triangles, litter instances and profile.

The data generator is `node tools/gfx/xb6_data.mjs`; tests compare its in-memory output byte-for-byte with the committed modules. `xb6_shader_sha.mjs --root DIR [--on]` compares all six touched material shader sources, uniform names and cache keys with the archived base. It substitutes only the day/night uniform import to prevent the existing asset-preload side effect in Node.

`xb6_smoke.mjs --root DIR --boot base|identity|t3|t1` uses one Chromium session per invocation, local lite-asset fallback, raw RGBA comparisons and bounded PNG evidence. CPU Chromium is used for composition, shader compilation, geometry/call counts and identity only. It does not establish GPU performance or colour accuracy. The report records measured budgets and remaining acceptance gaps. The utility also pauses the simulation for paired direct renders, retaining `renderer.info.autoReset`; separate passes record program IDs for later compiler-growth audits. Existing evidence proves stable program counts, not zero compiler events.

Measured in this container: paired T3 main calls +1…+2, T1 +0, shadow calls +0 and water 1→1; maximum submitted understory 28,952 triangles. Node lawn-cell rebuild p95 was 1.065 ms (T3 real map) / .274 ms (T2); full lawn .332 / .147 ms, static updates <.001 ms. These are CPU checks, not GPU performance results. Raw 24-view identity exceeded measured noise, T3 had initial missing full-asset requests, and the 300 m flower composition was inconclusive; this package is not cleared for release. See the report’s final status.

XB6F validation: 27 targeted tests pass, including three new regressions that fail on the supplied XB6 snapshot. Six flag-off shader hashes remain unchanged. Controlled 24-view RGBA comparison matches 22 views; cam_high_center and game_6 still differ. Full results, exact design-row conflicts, missing upstream history, and NO-GO status are in the XB6F sections of docs/XB6_REPORT.md.

The subsequent XB6FFU work, supplied baseline limits and fresh evidence are recorded in [XB6FFU_REPORT.md](../XB6FFU_REPORT.md). XB6F's squashed history and the noibo shader re-archive are retained.

XB6FFUFU visual cases run via `xb6f_review.mjs --mode review --followup --base-root DIR --out DIR`. `--hardware` requests 1280×720 and rejects a software renderer. The default 640×360 run is explicitly software QA. `--only wet,far,canopy` selects cases; `--compat-preexisting` is a labelled diagnostic response override, not a product shader fix. Known unmodified shader errors are recorded in [XB6FFUFU_SHADER_NOTES.md](XB6FFUFU_SHADER_NOTES.md). The far case uses road cameras 7 m high and rejects a frame unless temporarily hiding the exact tree changes red crown pixels within bounds computed from its actual `lift`/`cs` fields.
