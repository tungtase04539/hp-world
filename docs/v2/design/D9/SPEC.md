# D9 — Đồ Sơn look: corridor dressing, coast/beach, boats, landmark look sheets (spec sheet)

Claude Design, 05/11/2026. Owner decisions: **Q9** (expand the map to Đồ Sơn before sea fishing; river fishers work from day one), **#28** (all assets/design by Claude Design), **#29** (10 km ring first, then the Đồ Sơn route), GFX **X1–X15** (semi-realistic, 60 fps every TIER, weak devices keep the style with less detail, AI materials, save image cost). Plan row: `BUILD_PLAN.md` D9 → consumers **M1** (corridor), **M2** (coast zone), **G6b** (sea fishing), plus H4 (real-GPU check) and XD7/XB8c (district mix).

Look bible = **XD1** (tokens, palettes, lighting keys, lamps). Building families = **XD2** kits (`tube_old … f12_roadside`), street kit = **XD3**, vegetation = **XD4**, materials = **XD5**, weather = **XD6**. D9 only **adds** what the coast needs and **references** everything else by id; nothing in those packages is redefined (the build script fails if it is).

Provenance: everything is self-made. Real place and landmark names are kept (CLAUDE.md); no brand, company, hotel or shop names; generic sign words only. Geometry comes from **OpenStreetMap** (© OpenStreetMap contributors, ODbL; the repo's committed extracts + an Overpass snapshot of 05/11/2026). Street View imagery is not used here at all; `data/sv_coords_doson.js` only prepares the owner's capture run (internal comparison, never textures, never published). No `<text>` in any SVG: labels live in this file.

**Single source + check:** `src/design.mjs` (hand-written tables) + `src/osm_snapshot.json` (from `node src/geo.mjs`) → `node src/build.mjs` validates against XD1/XD3/XD4/XD5/XD6 and the OSM data, then writes `data/*`, `assets/*.svg`, `img/index.json`. Exit 1 on any rule break (family mix sums, unknown XD ids, OSM-measured road widths, landmark budgets above the `js/lm` registry caps, blue water, SVG text, missing images). It prints `"ok": true` today. **Brand guard:** `node src/brand_check.mjs` runs the repo's own `tools/ci_brand_grep.mjs` (read from branch `noibo`) over every ingestable file (SPEC, backlog, `data/*`, `assets/*.svg`, `img/index.json`): 0 hits today.

## 0. Files

| path | what | consumer |
|---|---|---|
| `data/corridor.json` | ĐT.353 path from the 10 km ring edge (50 m samples, chainage), 6 sections (family mix, overlay, street class, cross-section, median/verge planting, ground cover, lamps), 10 km posts, bridge + junctions on the route, nearby quarters, 4 bus-stop proposals | M1, XD7 |
| `data/cross_sections.json` | 6 road cross-sections (half-sections, OSM-checked) + named town roads → XD3 class / section / overlay | M1, XB6 |
| `data/dressing_rules.json` | 9 D9 overlays in the XD3 `overlays` schema, per-TIER caps, trim priority, seed rule | M1, M2, XB5 |
| `data/items.json` | 37 new items in the D3/XD3 `parts` grammar + 42 colour tokens `ds.*` | M1, M2, XB5 |
| `data/vegetation.json` | coastal species addendum to XD4 (phi lao, thông, dừa, dứa dại, muống biển, keo) + placement rules | XB6, M1, M2 |
| `data/kits_coastal.json` | coastal bands (salt weathering) + 7 coastal sub-kits as presets on XD2 kits + district mix for 5 Đồ Sơn districts | XD7, XB1, XB2, M1, M2 |
| `data/materials_coast.json` | 12 material tokens in the XD1 schema (+ image id + XD5 fallback) and the sea water look (colour ramp, foam, waves per XD6 state, tide, sea fog, world edge) | XB3, X0e, M2 |
| `data/coast.json` | 6 beaches (OSM polygons, labels, measured width, coastline samples with seaward normals, profile, furniture, groyne proposals, buoy line), 5 profiles, seafront roads, fishing landing, moorings, sea zones, night | M2, G6b, H4 |
| `data/landmarks.json` | 6 look sheets: Hải đăng Hòn Dấu, Biệt thự Bảo Đại, Tháp Tường Long, Chùa Hang (Đồ Sơn), Đền Bà Đế, Bến Nghiêng — positions, footprints, heights with certainty, massing, materials, night, budgets, facade rule, legacy to suppress | M2 / js/lm builder, G16 |
| `data/boats.json` | 4 boats (thúng chai, skiff, small wooden trawler, passenger variant), rank map, gear, fleet budgets, bob | G6b, M2, D7 |
| `data/g6b_visual.json` | sea-fishing flow, cameras, PC + touch controls, HUD hooks, feedback, states | G6b |
| `data/so_proposal.json` | Sổ rows for the 4 "chờ mở" landmark slots + 3 extras, places zone, transit stops | M2, G16, G13d |
| `data/golden_scenes.json` | 6 Đồ Sơn golden scenes with eye position + look direction | H4, X0c |
| `data/sv_coords_doson.js` / `.json` | 194 capture points (74 corridor every 150 m, 116 town/seafront, 4 landmarks) in the capture tool's `window.HP_WAYPOINTS` format | owner |
| `data/index.json` | file → consumer map | all |
| `assets/*.svg` | 9 drawing sheets, panel order in §11 | reviewers, consumers |
| `img/*.png` + `img/index.json` | 36 accepted AI images (11 tiling sources, 1 atlas, 10 cards, 1 decal, 1 mask, 12 look frames) + 2 rejected; prompts in `img/prompts*.jsonl` | §10 |
| `_check/*` | PNG renders of every SVG, contact sheets of all images, zoom crops used for the text/logo check | reviewers |
| `src/*` | `design.mjs` (tables), `geo.mjs` (OSM → snapshot), `build.mjs` (validate + generate), `prompts.mjs`, `contact.py`, `brand_check.mjs`; OSM inputs `doson_poi.json`, `doson_geom.json`, `corr_path.json`, `osm_snapshot.json` | — |
| `BACKLOG_IMAGES.md` | what was generated, what is left as optional | — |

## 1. Frame, flags and what is in scope

- **Coordinates:** game metres, origin = Nhà hát lớn (LON0 106.68182 / LAT0 20.85750), **+x east, +z south** (KNOWLEDGE §3). Every position in `data/` is `[x, z]` in this frame; `lat_lon` is given beside it where useful.
- **Flags:** M1 behind `?doson=1` (default off, live payload byte-identical — the CITYX-2 816 KB lesson); M2 has its own sea-zone flag; G6b is hidden while either is off.
- **Split M1 / M2:** M1 = corridor + Đồ Sơn town road net, terrain and typed buildings (overlays `CORR_*`, `TOWN_MAIN`, `SEASIDE_TOWN`, `HILL_ROAD`, `FISHING_VILLAGE` lanes). M2 = everything from the seafront road outward: seawall/promenade (`SEAFRONT`), beaches, groynes, piers, moorings, sea water, Hòn Dấu island, landmarks and Sổ rows.
- **D9 never invents buildings.** Footprints come from Overture/OSM through the M1 pipeline (XB1 typing). D9 says what family each footprint becomes per section/district and how the road is dressed. Only field structures (pond huts, pump houses, aerators, pond lamps) are placed by rule where no footprint exists.
- **Not in D9:** sea fish looks and icons (D5/D2), ferry/đò and road vehicles (D7), Sổ illustrations (D6), the 10 km ring look (XD7), lettering (XD3 generator), buffalo-fighting festival (OQ10).

## 2. Geography summary (from OSM, `data/corridor.json`, `data/coast.json`)

- **Route:** ĐT.353 — Đường Phạm Văn Đồng → Phố Nguyễn Hữu Cầu → Phố Lý Thánh Tông. It crosses the 10 km ring at **[4780, 8792]** (r 10 008 m) and ends at **[11676, 16437]** (r 20 162 m) at the entry of Khu 1: **11 041 m** in the D9 corridor. Phạm Văn Đồng is a dual carriageway, 2 lanes each way, 70 km/h, carriageway centrelines **19.5 m** apart (OSM measured 17.5–21.4 m on 20 samples). In town the two carriageways are **11.5 m** apart (10.2–13.5 m).
- **Peninsula:** coastline from OSM `natural=coastline` (11 ways in the area of interest; land on the left of the way, so the seaward normal is the right-hand normal `(-dz, dx)` in game axes). Hòn Dấu island = coastline way 60897787 (1.4 km perimeter) with the lighthouse at **[13999, 21128]**.
- **Legacy content to replace:** `js/world.js` builds Đồ Sơn placeholders unconditionally (umbrellas + pier from `findShore`, a Bảo Đại box, an octagonal Hòn Dấu tower with a rotating beam) and `js/landmarks.js` anchors the "doson"/"hondau" signs. The 40 m MASK puts the beach ~400 m off (the legacy beach centre sits on a 43 m hill, KNOWLEDGE J4). **M2 builds the shore from the OSM coastline polylines, not from the MASK** (`coast.json → terrainRule`).

## 3. Corridor (M1) — `data/corridor.json`

Chainage `s` = metres along ĐT.353 from the ring edge.

| id | s (m) | r (km) | heading | character (OSM evidence) | XD3 class / overlay | family mix (XD2 kit ids) |
|---|---|---|---|---|---|---|
| `ds_s1_fringe` | 0–1 200 | 10.0–11.2 | 133→149° | urban fringe (residential in 30–90 % of samples) | P / `CORR_VILLAGE` | tube_new .30, tube_90s .20, f11_estate .20, f10_suburban .15, f12_roadside .15 |
| `ds_s2_fields` | 1 200–5 000 | 11.2–14.9 | 147→148° | rice paddies + aquaculture ponds, villages at junctions (no landuse in 88/88 samples; 143 water polygons) | P / `CORR_OPEN` (+`CORR_VILLAGE` where footprints front the road) | f10_suburban .55 (context `ringB_roadside`), f12_roadside .20, tube_90s .15, tube_new .10 |
| `ds_s3_industrial` | 5 000–6 500 | 14.9–16.4 | 146→135° | industrial zone (48–88 of 88 samples) | P / `CORR_INDUSTRIAL` | port_warehouse .60, f12_roadside .15, f10_suburban .15, civic .10 |
| `ds_s4_resort` | 6 500–8 000 | 16.4–17.8 | 137→125° | golf course + new estates, foot of the hills | P / `CORR_RESORT` | f11_estate .40, tube_new .20, f10_suburban .20, fr_villa .10, f12_roadside .10 |
| `ds_s5_town` | 8 000–9 500 | 17.8–18.9 | 110→105° | Đồ Sơn town (Ngọc Xuyên – Hải Sơn), Công viên Đầm Vuông | S / `TOWN_MAIN` | tube_90s .30, tube_new .25, tube_old .10, f10_suburban .10, civic .08, f12_roadside .08, temple .05, market .04 |
| `ds_s6_seaside` | 9 500–11 041 | 18.9–20.2 | 105→121° | entry to Khu 1, hotels, wooded hills | S / `SEASIDE_TOWN` | ds_coast_guesthouse .30, tube_new .20, tube_90s .15, ds_coast_hotel_block .10, ds_seafood_hall .10, fr_villa .08, f12_roadside .07 |

- **Median planting** (XD4 ids): S1 sấu/bàng 12 m; S2 sấu/cất cút/bàng 14 m; S3 sấu/xà cừ 12 m; S4 cau/bàng 10 m; S5 bàng/phượng 10 m; S6 bàng/phi lao 10 m; shrubs `ixora`/`duranta` (XD4 understory).
- **Lamps** (XD1 ids): S1/S2/S4 `street.led_4000` median double-arm every 35–40 m; S3 `street.led_5000`; S5 `street.sodium|street.led_4000` kerb poles 30 m; S6 kerb 30 m + promenade 20 m.
- **Ground cover beside the road:** `ds_paddy` (material `ground.paddy`, seasonal per GQ6: green Feb–Apr and Jul–Sep, ripe May–Jun and Oct, flooded stubble otherwise), `ds_pond` (water polygons from OSM; aquaculture look: flat olive water `#5B5A46`, earth banks `ke_mud_bank`, aerators), `ds_casuarina_belt`, `ds_pine_wood` and XD5 ground ids.
- **On-route features:** small bridge on Phạm Văn Đồng at s ≈ 1 110 (same lanes, parapet 1.1 m, no median planting on the deck); junctions Phố Tư Thủy (2 050), Đường bộ ven biển Hải Phòng (4 920), Đường tỉnh 361 (7 740), Phố Lý Thánh Tông (8 720, 10 660), Phố Yết Kiêu / Phố Lý Thái Tổ (end).
- **Km posts** (`ds_km_post`): 10, at every whole km of chainage (s 1 000 … 10 000), right side of each carriageway, 0.6 m outside the shoulder. Plate = "Đồ Sơn" + remaining km (10 → 1), drawn by the game (canvas, ≤ 2 digits). Cap colour for a provincial road is OQ6.
- **Bus stops (proposal):** `stop.ds.corr_1..4` at s 2 035 / 4 905 / 7 725 / 10 645 (15 m before a junction), `ds_bus_shelter_rural`; town stops `stop.ds.khu1`, `stop.ds.van_huong`. Ids follow the D7 stop pattern `stop.<zone>.<slug>` (`transit.json positions`); the zone `ds` needs the G0 zone extension first (see `so_proposal.json → places`). Transit rows are G15/M2; the GDD needs only one loop-extension stop (`so_proposal.json → transit`).
- **Cross-sections** (`data/cross_sections.json`, sheet `ds_xsections`):

| id | half-section from the axis (m) | check |
|---|---|---|
| `xs_dt353_dual` | median 5.75 (half of 11.5, kerb 0.2, planted) · marginal 0.5 · 2 lanes 7.0 · motorbike shoulder 2.5 · gravel verge 1.5 (MV poles) · ditch 2.0 at −0.8 (→ sidewalk 3–5 m where houses front the road) | centreline separation 19.5 = OSM |
| `xs_town_dual` | median 2.0 (half of 4.0, lamps 30 m) · marginal 0.5 · 2 lanes 6.5 · parking 2.0 · sidewalk 5.0 (+0.15) | 11.5 = OSM |
| `xs_town_single` | lane 3.5 · sidewalk 3.5 | — |
| `xs_seafront` | land: lane 3.5 · sidewalk 4.0 — sea: lane 3.5 · kerb strip 1.5 (lamps 20 m, trees 10 m) · promenade 10 (8–14) · parapet 0.4 × +0.9 + rail · stepped seawall 2.0 dropping 2.0–3.0 m to the sand | promenade top +4.0 |
| `xs_hill_road` | uphill: lane 3.25 · U-drain 0.6 · laterite cut 1:0.75 (stone wall where > 3 m) — downhill: lane 3.25 · shoulder 1.0 + W-beam · fill 1:1.5 | grades ≤ 10 % |
| `xs_village_lane` | concrete 3.5–4.5 · open drain/pond bank | — |

- **Town roads** (OSM names → class/section/overlay) are in `cross_sections.json → townRoads`. Seafront candidates computed from OSM (≥ 150 m within 80 m of the coastline): Phố Yết Kiêu (1 631 m), Phố Vạn Lê (1 261), Phố Lý Thái Tổ (696), Phố Nguyễn Hữu Cầu (2 ways ≈ 1 080), Đường Vạn Hoa (4 ways ≈ 1 030), the Đồi Rồng link (196) → `xs_seafront` + `SEAFRONT` on their sea side.
- **Far look from the corridor** (HLOD/impostors): Đồ Sơn hills read as dark pine green `#3F5A3A` masses with cream specks (villas/hotels); the sea horizon uses the far water colour `#4E5848` and the XD6 haze ×1.5 over open sea. The first glimpse of the sea is around s ≈ 4 500–5 000 on the left (east).

## 4. Roadside dressing (M1/M2/XB5) — `data/dressing_rules.json`, `data/items.json`

Overlays multiply the XD3 class bases (`mult`) and add D9 items. Placement goes through the same XD3 passes and `clearance.js` (nothing in the 0.3–2.6 m body band over a carriageway, at pano camera spots or in front of a non-shop door). Seeds: `hash32(XB1 signature | side id, slot, pass, "d9") → sfc32`, never `Math.random`.

| overlay | when | key multipliers | D9 items (density) |
|---|---|---|---|
| `CORR_OPEN` | open sections, no footprint ≤ 25 m from the kerb | signs .1, quán .15, bikes .1, wires .3 | MV line only (3 conductors, pole_round_12 every 45–60 m, one side); km post 1/km; guardrail where a pond/ditch is < 4 m from the shoulder; pond hut 0–1 per pond ≥ 1 500 m²; aerators 1–4 per pond ≥ 800 m² (running 18:00–07:00, 40 % by day); pond lamps; shrine 0.6/km; pump house 0.4/km at canals; bus shelter 0.6/km; casuarina rows 30–120 m from the road |
| `CORR_VILLAGE` | footprints front the road in S1/S2/S5 | signs .8, awnings .8, quán .9, bikes .7 | seafood stand 1.5/km; XD3 `cart_fruit` 1/km; f12 small petrol station 0.25/km (≥ 3 km apart per side, plain fascia band, no emblem); shrine 0.8/km; bus shelter 0.8/km |
| `CORR_INDUSTRIAL` | S3 | signs .2, quán .3 | boundary wall 2.2–2.5 m + bar top; factory gate 4/km with an f12 guard booth (no insignia, blank name panel); truck lay-by 1/km |
| `CORR_RESORT` | S4 + resort roads | wires .2, bikes .3 | green mesh fence 3 m (no sign/emblem); bougainvillea hedge (XD4 `bougain`) 60 % of length |
| `TOWN_MAIN` / `SEASIDE_TOWN` | town S/T streets; S6 + streets ≤ 400 m from the coast | quán 1.2–1.4, umbrellas 1.1–1.4 | seafood stands 3–4/km; float rental racks on streets leading to a beach; hotel words only KHÁCH SẠN / NHÀ NGHỈ / HẢI SẢN |
| `SEAFRONT` | sea side of `xs_seafront` | XD3 WATERFRONT (no signs/awnings/wires on the sea side), quán 1.5, bikes .3 | promenade lamp 20 m (`street.led_4000`, L3 r 14 m); bench 25 m (G15 sit point facing the sea); beach kiosks 8/km in rows of 2–4; shower rows every 120 m; beach stairs every 60–120 m; bin pairs 40 m |
| `HILL_ROAD` | Đường Vạn Hoa and hill roads | signs 0, bikes .05 | continuous guardrail where the slope > 1:3; viewpoint lay-by every 400–600 m (photo spot candidate for G16); convex mirrors at bends < 40 m radius |
| `FISHING_VILLAGE` | lanes ≤ 300 m from the fishing landing | XD3 class R, signs .3 | net racks, drying racks (07:00–17:00, not in rain), basket stacks, skiffs on blocks 6/km |

**Items** (sizes in metres [w, h, d]; LOD0/T1 triangles; all colours are `ds.*` tokens or XD ids):

| id | vi | size | tris LOD0 / T1 | notes |
|---|---|---|---|---|
| `ds_km_post` | cột cây số | 0.4 × 1.0 × 0.25 | 60 / 12 | body `ds.km_body #E9E6DC`, cap `ds.km_cap_dt #2E7D4F` (OQ6), canvas plate |
| `ds_guardrail_w` | hộ lan tôn sóng | 4.0 × 0.75 | 72 / 12 | per 4 m; W profile via normal strip |
| `ds_bus_shelter_rural` | nhà chờ | 3.0 × 2.6 × 1.6 | 420 / 90 | blank ad frame; G15 stop plate by the game |
| `ds_roadside_shrine` | miếu nhỏ | 0.6 × 1.8 | 260 / 60 | no inscription, no statue detail; offerings card on lunar 1st/15th |
| `ds_pond_hut` | chòi canh đầm | 3.4 × 3.8 | 520 / 120 | warm bulb at night p 0.6 |
| `ds_aerator` | máy sục khí | 2.4 × 0.7 × 1.0 | 380 / card | paddles 1.5 rev/s within 60 m (T3/T2); T1 card only |
| `ds_pond_lamp` | đèn bờ đầm | 0.2 × 3.0 | 40 / 8 | `shop.cool_tube`, L1 + lamp-streak on the pond |
| `ds_pump_house` | trạm bơm | 3.0 × 2.8 × 2.5 | 160 / 40 | — |
| `ds_seafood_stand` | sạp hải sản | 2.0 × 2.6 × 1.2 | 300 / 80 | XD3 `seafood_basins` + `umb_round_24` (p .7) |
| `ds_float_rental_rack` | giá phao bơi | 1.8 × 1.8 | 220 / 50 | plain floats, no prints |
| `ds_boundary_wall` / `ds_factory_gate` / `ds_truck_bay` | KCN | per 3 m / 10 m / 40 m | 48 / 240 / 2 | gate pier panels blank |
| `ds_mesh_fence_green` / `ds_bougainvillea_hedge` | rào / hàng hoa giấy | per 3 m / 4 m | 12 / 24 | — |
| `ds_promenade_lamp` | cột đèn kè | 0.3 × 6.5 × 1.4 | 180 / 40 | `ds.lantern_iron`, L3 |
| `ds_bench_seafront` | ghế đá | 1.8 × 0.45 | 36 / 12 | — |
| `ds_kiosk_beach` | ki-ốt | 2.4 × 2.6 × 2.0 | 800 / 300 | f12 kiosk modules; NƯỚC GIẢI KHÁT / CHO THUÊ PHAO / ĐỒ BƠI; shut 22:00–06:00 |
| `ds_shower_row` | phòng tắm nước ngọt | 6.0 × 2.4 × 1.4 | 420 / 90 | 5 cabins, TẮM NƯỚC NGỌT plate |
| `ds_beach_stair` | bậc xuống bãi | 3.0 × 2.5 × 5.0 | 120 / 40 | risers 0.17, treads 0.32, rail one side |
| `ds_viewpoint_layby` / `ds_mirror_bend` | điểm ngắm / gương cầu | 25 × 4 / 0.8 × 3.0 | 200 / 64 | — |
| `ds_net_rack` / `ds_drying_rack` / `ds_basket_stack` / `ds_tarp_sorting` / `ds_boat_on_blocks` | làng chài | see data | 90 / 2 / 60 / 8 / skiff | cards `ds_card_net_hanging`, `ds_card_drying_rack` |
| `ds_lifeguard_tower` | chòi cứu hộ | 2.0 × 4.6 | 520 / 120 | red `ds.lifeguard_red` / white; CỨU HỘ plate; beach-state flag plain red/yellow, no national flag |
| `ds_umbrella_lounger_set` | ô + ghế nằm | 3.0 × 2.6 × 3.0 | 520 / 140 | XD3 `umb_round_24` tilted 0–14°; folded 19:00–07:00 and in rain/thunderstorm/cold |
| `ds_swim_buoy` | phao giới hạn bơi | Ø 0.3 | 48 / 12 | every 5 m on a rope, bob ±0.08, 1 call per beach |
| `ds_groyne` | kè mỏ hàn | parametric | 1 800 / 500 | crest 3–4 m at y +1.0, sides 1:1.5, rubble `ke_riprap` + concrete cap, tetrapod head Ø 10–14 |
| `ds_tetrapod` | khối 4 chân | 2.0 tip-to-tip | 240 / 60 | instanced, 1.6 units / 10 m² of armour |
| `ds_jetty_concrete` / `ds_jetty_wood` | cầu tàu | w 3–5 / 1.8–2.5 | 1 200 / 600 | deck +2.5 / +1.6, piles 4 / 2.5 m, ladders 12 m |
| `ds_mooring_buoy` | phao neo | Ø 0.6 | 64 / 16 | — |

**Caps per corridor cell (300 m):** T3 220 items · T2 180 · T2M 90 (field items beyond 120 m as cards) · T1 50 (aerators only as cards ≤ 60 m; huts/pump houses LOD1 boxes) · T0 20. Trim priority (T1 ⊂ T3): wires > poles > km posts > guardrails > shelters > signs > awnings > umbrellas > field structures > quán > clutter > decals. All items use XB3/XD3 material classes (concrete, metal_paint, metal_rust, plastic, wood, tre, card, emit, translucent) → **no new draw calls per class**; field structures add ≤ 3 calls per cell (huts/pumps batch, aerators instanced, pond lamps).

## 5. Coast and beach (M2) — `data/coast.json`

### 5.1 Levels and terrain
- **Sea level y = 0** = mean sea level (Vietnam's heights are referenced to Hòn Dấu). OSM `natural=coastline` = mean high water ≈ **y +1.0**. With the wet-sand slope 1:25 the **game waterline lies ~25 m seaward of the OSM coastline**; that band is the wet/swash band.
- **Dry sand** = the OSM beach polygon; its **measured width** (median distance from the coastline to the polygon's landward edge along the landward normal) is `widthM`. M2 scales the profile band [back line → y +1.0] to `widthM` and keeps the profile slopes seaward of the coastline. Blend 25 m into the existing terrain inland.
- Headlands between beaches use `rocky_headland` (rock above +0.8 = `ground.rock_headland`, below = `ground.rock_wet`, instanced boulders 0.6–3 m on the toe).

### 5.2 Beaches (proposal labels; names are real places, Khu assignment to confirm — OQ3)

| id | OSM | centre [x, z] | length × dry width (m) | label (confidence) | profile | furniture |
|---|---|---|---|---|---|---|
| `ds_beach_hai_son` | way/992234116 | [12197, 15541] | 713 × 36 | Bãi Hải Sơn – Ngọc Hải, tạm gọi (low) | `bp_natural` (casuarina belt) | sparse — fishing landing at its north end |
| `ds_beach_khu1_a` | way/693082800 | [11557, 16742] | 232 × 10 | Bãi tắm Khu 1 bắc, near Chùa Hang (medium) | `bp_seawall_narrow` | dense |
| `ds_beach_khu1_b` | way/693082797 | [11563, 17700] | 294 × 34 | Bãi tắm Khu 1 nam (medium) | `bp_seawall_narrow` | dense |
| `ds_beach_khu2` | way/693082790 "Bãi biển Đồ Sơn" | [11831, 18925] | 556 × 40 | Bãi tắm Khu 2, below Bảo Đại hill; Bến Nghiêng (medium) | `bp_wide_groynes` (3 groynes proposed) | dense |
| `ds_beach_khu3_a` | way/693082794 | [12252, 19451] | 222 × 14 | Khu 3 (a) (low) — **QA: OSM polygon is 167 m from the coastline, check on captures** | `bp_cove` | medium |
| `ds_beach_khu3_b` | way/693082795 | [12891, 19586] | 175 × 20 | Khu 3 (b), facing Hòn Dấu (low) | `bp_cove` | medium |

Each beach row carries `coastline` samples `[x, z, nx, nz]` every ~30 m (seaward normal), `groynesProposal` (root at the back line, direction = local seaward normal, length = width + wet band + 65 m, spacing 150–220 m), `buoyLine` (120–145 m from the OSM coastline, floats every 5 m), and the polygon.

### 5.3 Profiles (offset from the back line → y; sheet `ds_beach_profiles`)
- `bp_seawall_narrow`: promenade +4.0 · parapet to +4.9 · seawall toe +1.6 at 2.8 m · dry sand to +1.2 · wet band → 0 · −2.0 at 120 m · −5.0 at 400 m.
- `bp_wide_groynes`: same wall · dry sand +2.0 → +1.4 over 40 m · wet band · −2.0 at 180 m · −5.5 at 500 m; groynes 50–80 m beyond the waterline.
- `bp_cove`: back slope +6 → +3.5 · dry sand to +1.0 at 20 m · −2.5 at 100 m; rock both ends.
- `bp_natural`: casuarina belt 40 m (+3.0) · dry sand +2.6 → +1.1 · −2.5 at 200 m.
- `rocky_headland`: +15 → +0.6 at 12 m → −4 at 60 m.

### 5.4 Furniture, states, caps
- `dense`: 18 umbrella rows per 100 m, 3–6 deep (4 rows only where the dry width ≥ 14 m, at 0.3/0.5/0.7/0.88 × width from the coastline), lifeguard tower every 250 m, buoy line 120 m from the game waterline, bins every 40 m, open 06:00–19:00. `medium`: 8 rows/100 m, 2–3 deep, tower every 400 m, buoys 100 m. `sparse`: no rental furniture (fishing landing).
- **Season** (real calendar, GQ6): furniture/crowd × 1.0 May–Aug, 0.6 Apr & Sep, 0.15 Oct–Mar. Rain/thunderstorm/cold → umbrellas folded, loungers stacked. NE-monsoon months: wrack lines × 2 (`ds_decal_wrack_line`).
- **Caps:** umbrellas / loungers T3 260/520 · T2 200/400 · T2M 120/160 (loungers merged per row) · T1 60/0 (instanced cone + pole, 1 call) · T0 24/0. Beach crowd = NPC4 light crowd idles (≤ 80 on T3).

### 5.5 Fishing landing, moorings, sea zones
- `ds_fishing_landing` (proposal, low confidence — place from captures): north end of `ds_beach_hai_son`; 120 × 40 m open sand; 4–10 beached skiffs, 8–16 trawlers moored 80–220 m out on single buoys 18–30 m apart in 2–3 staggered rows, 6–14 basket boats, tarps, net racks, seafood stands 04:30–09:00 (fish market) and 15:30–18:00. Player mooring slots: Thợ 4, Thợ cả 4, Chủ 12 (persistent, server side).
- Hòn Dấu jetty = OSM way/1487083189 (49.8 × 4.5 m, centre [13746, 20911]); Bến Nghiêng jetty for the Hòn Dấu passenger boat (legacy NPC line).
- **Zones:** swim = waterline → buoy line (no boats); boat = beyond 200 m from any beach waterline; G6b nearshore 300–1 500 m (depth 3–8 m), offshore 1 500–4 500 m (8–15 m); **soft world edge 6 km** from the nearest coast vertex: boat speed → 0 between 5.5 and 6 km, fog-bank shader on that ring, enforced on the server (M2 acceptance).

### 5.6 Sea water look (`materials_coast.json → water`)
- **Never blue** (XD1). Absorption colour ramps with distance to the coastline (M2 builds a shore-distance texture with 8 m cells like `js/water.js`): 0 m `#7A6B4A` surf, stirred ochre → 60 m `#6E6647` → 250 m `#626247` olive → 900 m `#565E48` → 3 000 m `#4E5848` (also the HLOD/horizon plane). Roughness 0.08 calm / 0.16 choppy. Foam `#E6E1D2` from `ds_mask_foam` (tile 5 m, two rotated samples) on the breaker line + swash, coverage 0.15–0.55.
- **Waves per XD6 state** (Hm m / T s / L m): clear .35/5/25 · cloudy .45/5.5/28 · overcast .5/6/30 · drizzle .5/6/30 · showers .7/6.5/34 · thunderstorm 1.2/7/40 · fog .25/5/22 · cold .9/6.5/36 (NE monsoon, whitecaps beyond 400 m) · humid .3/5/24. Breaking where depth < 1.3 H.
- **Per TIER:** T3 3 Gerstner waves within 600 m + foam + XB4 SSR share · T2 3 within 400 m · T2M 2 within 200 m, foam at 0.5×, no SSR · T1 normal map + vertex shore tint + one alpha foam strip · T0 flat ramp. **Calls:** sea ≤ 2 on every TIER (plane + foam strip).
- **Tide:** static in v1 (OQ4 for a ±0.6 m "tide-lite"). **Sea fog:** XD6 river-fog model on the coast, core 6 m, fade 16 m, half inland at 60 m, zero at 180 m; horizon haze × 1.5 over open sea (hides the 6 km edge).
- **Light:** the beaches face east — **sunrise over the sea** is the hero key (05:45/07:00); at 17:20–18:00 the beaches are in the hills' shadow and Hòn Dấu takes the last light. XD1 keys and LUT unchanged.

### 5.7 Night
Promenade lamps 20 m (`street.led_4000`); seafood halls = warm bulbs `shop.warm` + cool tubes `shop.cool_tube` over the tanks (the warm/cool signature of XD1); boat lamp clusters offshore 1–4 km 21:00–04:00 as L1 sprites (T3 40, T2 30, T2M 16, T1 8, T0 4); lighthouse beam (§7.1).

## 6. Materials and vegetation

**New tokens** (`materials_coast.json`, XD1 schema; albedo dark/typ/light sRGB; X0e clamps the de-lit source into this range; XD5 fallback when the D9 image is not ingested yet):

| token | typ | rough | image (D9) | XD5 fallback | note |
|---|---|---|---|---|---|
| `ground.sand_dry` | `#C2B28E` | .85–1 | `ds_mat_sand_dry` | `soil_beach_sand` | hero on T2M (1024) |
| `ground.sand_wet` | `#857A60` | .25–.55 | `ds_mat_sand_wet` | `soil_beach_sand` | hero on T2M; puddle mask yes |
| `ground.mudflat` | `#6A6152` | .3–.7 | `ds_mat_mudflat` | `ke_mud_bank` | north tidal flat |
| `ground.rock_headland` | `#7E705E` | .75–.95 | `ds_mat_rock_headland` | `ke_rubble_stone_a` | triplanar, 4 m tile + macro variation |
| `ground.rock_wet` | `#4E4A3E` | .2–.5 | `ds_mat_rock_wet_algae` | `ke_riprap` | below y +0.8 |
| `prop.tetrapod_concrete` | `#A39C8C` | .85–.95 | `ds_mat_tetrapod_concrete` | `ke_concrete_revetment_b` | algae band: tile U only, v 0 at the waterline |
| `ground.paddy` | `#6E8A3C` / ripe `#C9A64A` | .6–.9 | `ds_mat_paddy_green` / `_ripe` | `grass_wild` | rotate per field polygon |
| `ground.laterite` | `#8C5236` | .85–1 | `ds_mat_laterite_soil` | `soil_dry` | source very saturated → clamp |
| `ground.needle_litter` | `#7A6447` | .88–1 | `ds_mat_needle_ground` | `grass_patchy` | under pines/casuarina |
| `veh.boat_paint` | atlas | .45–.75 | `ds_mat_boat_paint_atlas` (2×2: teal, blue, anti-fouling, off-white) | `metal_ship_hull` | class array "boat" |
| `prop.basket_tar` | `#3A2E24` | .35–.6 | `ds_mat_basket_weave` | — | thúng chai |
| `wall.stone_lighthouse` | `#8F8674` | .75–.92 | (procedural) | `ke_cut_granite_a` | legacy colour kept |

**Texture budget:** the coast zone makes ~14 D9 + ~15 XD5 materials resident. At the §3 sizes (T3/T2 1024, T2M 512 with `sand_dry`/`sand_wet` as 1024 heroes, T1 512, T0 256; 2 maps per material) that is ≈ 37 MiB T3/T2, ≈ 14 MiB T2M, ≈ 9 MiB T1, inside the resident rows when the city cells around are not loaded at the same time. Cards (10) pack at 512 (T3/T2) / 256 (T2M/T1).

**Vegetation** (`vegetation.json`, XD4 schema subset, XD4 LOD radii): `ds_phi_lao` (casuarina, 8–18 m, cards `ds_card_casuarina`, lean away from the NE wind on the beach belt), `ds_thong` (hill pine, 8–20 m, `ds_card_pine`), `ds_dua` (coconut, accent ≤ 10 % near the promenade, `ds_card_coconut_frond`, bark `bark_palm`), `ds_dua_dai` (pandanus on headlands), `ds_muong_bien` (beach morning glory ground cover, flowers May–Oct; T3/T2 ≤ 60 m, T2M 30 m, T1 none), `ds_keo` (acacia strips = XD4 `lop` kit retinted), and XD4 `bang` as the main seafront shade tree. Placement rules: beach belt 3–8 rows at 2.5–4 m, 15–40 m deep, gaps at stairs; hill wood 1 tree / 30 m² (thông .6, phi lao .3, bàng .1); windbreak rows on fields.

## 7. Landmark look sheets — `data/landmarks.json`, sheet `ds_landmarks`

Rule (owner 22/10): **procedural `js/lm/<name>.js` at real dimensions, canvas materials, LOD per TIER; no Meshy.** Images in `img/ds_look_*` / `ds_concept_island_light` are impressions of *these* sheets, never geometry authority. Each module ≤ 60 000 tris T3 / 20 000 T1 / 7 calls (registry); the budgets below are tighter. `node tools/lm_check.mjs <name> --both` must pass. Certainty: `osm_tag`, `osm_geometry`, `web_multi` (≥ 2 sources), `web_single`, `design`.

### 7.1 Hải đăng Hòn Dấu — `ds_lm_hondau` (LM key `hondau`)
- **Position** [13999, 21128] (OSM way/967471570). Tower top **22.7 m** (osm_tag). Built 1892–1898 (web_multi); the current tower may be a post-war rebuild — check on captures (web_single). Vietnam's height datum is named after Hòn Dấu (web_multi).
- **Massing:** octagonal masonry tower Ø 7.7 → 5.6 m, 17.0 m to a corbelled ring, gallery Ø 7.0 with a 1.1 m railing (`ds.villa_trim`), lantern Ø 3.0 × 2.4 (10 panes, iron `ds.lantern_iron #2F4A3C`), dome 1.4 m `ds.dome_dark #2F353D` + vent ball + finial to 22.7 m; slit windows 0.6 × 1.0 on alternate faces at 4 levels; material `wall.stone_lighthouse #8F8674` (no red/white stripes). The tower rises from the middle of the **keepers' building 36.4 × 12.3 m** (OSM way/594845825), eave 4.0 m, clay hip roof 28°, cream stucco `#E3D3AA`, 9-arch veranda facing the jetty, green shutters. Annex 27.8 × 10.1 m, fenced weather yard 19.4 × 16.9 m, jetty 49.8 × 4.5 m — all OSM.
- **Night:** rotating double beam, **1 white flash every 10 s (game characteristic, not the real light list)**, visual range 900 m; lantern L4 4200 K. T3 cone + fog halo · T2 cone · T2M additive cone (10 segments) · T1 glow + sweeping sprite · T0 glow.
- **Budget** 25 000 / 9 000 tris, 6 calls. Keep clear: nothing > 8 m within 40 m of the tower; view cones from Khu 3 and Bến Nghiêng. **Legacy:** suppress the world.js "HẢI ĐĂNG HÒN DẤU" block but keep the `world.lighthouseLamp` / `world.lighthouseBeam` API.

### 7.2 Biệt thự Bảo Đại — `ds_lm_baodai` (EXTRAS.baodai)
- **Position** [11589, 18790]; footprint **28.8 × 17.6 m** (OSM way/693082808, 480 m²), long axis ≈ north–south. On Đồi Vung, Khu 2, ~36 m above the sea (web_multi; the game hill is 32 m — M2 may raise it). Commonly dated 1928 (web_single).
- **Massing:** 2 storeys (4.2 + 3.8 m) on a 1.5 m raised basement; central projecting bay with a terrace; hip roofs `roof.clay_tile` 30°, 0.8 m eaves with modillions, 2 chimneys; walls `ds.villa_wall #E0C890` (inside XD1 `wall.stucco_french`), trims `#E4DED0`, louvres `ds.shutter_green #3E6B4A`; **sea (east) facade = 5-arch loggia on both floors**; 34 × 26 m stone terrace with 0.95 m balustrade, 6 m stair down the slope, curved drive; garden thông + frangipani.
- **Facade rule:** the long facade faces **east, toward the Khu 2 beach** — not the nearest coastline (the bay 113 m to the south-west).
- **Night:** 6 facade uplights 3000 K, 50 % windows warm, terrace globes. **Budget** 45 000 / 16 000, 6 calls. **Legacy:** world.js Bảo Đại box + any old `baodai` GLB (list in `LM_REPLACES` if still registered).

### 7.3 Tháp Tường Long — `ds_lm_tuonglong`
- **Site** OSM way/627899751 (147 × 118 m) centre [9206, 15833]; the tower stands at the site's highest point (confirm on captures). First built under Lý Thánh Tông (web_multi); rebuilt as a **9-storey square tower ≈ 37.14 m**, inaugurated 19/11/2017 (web_multi).
- **Massing:** square base 10.0 m on an 18 × 18 × 1.2 m stone platform with balustrade; storeys 4.6 / 4.2 / 3.9 / 3.6 / 3.4 / 3.2 / 3.1 / 3.0 / 3.0 m, width −0.45 m per storey; each storey a projecting eave of dark glazed tile `ds.tower_eave #4A3E36` with lifted corners (`kit.js tieredVnRoof`); walls `ds.tower_render #D8C7A2`; arched niches 1.2 × 2.0 on every face; gilded finial 4.5 m `ds.gilt #C9A24A` (paint, metalness 0); side hall 12 × 8 m (temple family "chua"). The elevation in `ds_landmarks` sums to 37.1 m (checked by the build).
- **Night:** 4 platform uplights only. **Budget** 30 000 / 10 000, 5 calls.

### 7.4 Chùa Hang (Đồ Sơn) — `ds_lm_chua_hang_doson`
- **Position** [11526, 16579] (OSM node/6507010263, vi wiki "Chùa Hang (Đồ Sơn)"), near Khu 1. **Not the core "Chùa Hàng" (Dư Hàng, `js/lm/chuahang.js`)** — keep "(Đồ Sơn)" in every label and id.
- **Massing:** 3-arch gate (centre 3.2 m), courtyard 14 × 10, front hall 12 × 7 (eave 3.0, curved clay roof, temple family "chua"), shallow natural cave 4 × 3 m in `ground.rock_headland` behind the hall with a warm-lit altar; grey render `ds.pagoda_render #BDB6A6` with XD5 moss decals; incense urn, frangipani.
- **Budget** 20 000 / 7 000, 5 calls.

### 7.5 Đền Bà Đế — `ds_lm_ba_de`
- **Position unknown** (not in OSM). Web: foot of Đồi Độc, end of Bến Xăm, Ngọc Hải (web_single). M2 locates it on the captures; until then the Sổ row stays "chờ" and nothing is built.
- **Massing:** gate with 2 square pillars + lantern finials, courtyard 10 × 8, front hall 9 × 6 with a low curved clay roof and dragon-tip ridge ends (temple "den" style), red doors `ds.temple_red #8E2F24`, ochre walls `ds.temple_ochre #C9A066` with salt decals, a large banyan, boulders and a low sea wall. **Budget** 18 000 / 6 000, 5 calls.

### 7.6 Bến Nghiêng — `ds_lm_ben_nghieng` (LM key `doson`)
- On/near the Khu 2 beach (the OSM `name:zh` of "Bãi biển Đồ Sơn" reads "sloping landing"); exact ramp from captures. History: the last French troops left Hải Phòng from here on 13/5/1955 (repo `docs/KICHBAN_1946_1955.md`, web). Boats to Hòn Dấu leave here (legacy NPC line).
- **Massing:** concrete landing ramp 6 × 40 m at 1:8 into the water, side kerbs, short jetty 25 × 4 m, memorial stele 1.2 × 0.3 × 2.0 on a 3 × 3 m plinth (text by the game — OQ7). **Budget** 8 000 / 3 000, 3 calls. **Legacy:** world.js Đồ Sơn pier + umbrellas + `world.dosonSign` (the sign re-anchors to the new landing).

## 8. Boats (G6b, M2) — `data/boats.json`, sheet `ds_boats`

| id | vi | L × B × D (m) | crew | tris T3 / T2 / T2M / T1 / T0 | look |
|---|---|---|---|---|---|
| `ds_boat_thung` | thúng chai | Ø 2.0–2.4 × 0.55 | 1–2 | 800 / 700 / 400 / 200 / 80 | revolved bowl, tar weave `prop.basket_tar`, tre rim, 1 paddle |
| `ds_boat_skiff` | thuyền gỗ máy đuôi tôm | 6.5–7.5 × 1.6–1.9 × 0.75 (freeboard .45) | 1–3 | 3 000 / 2 600 / 1 400 / 800 / 200 | raised bow +0.35, bow eyes (`ds_card_bow_eye`, 0.35 m), long-tail engine (grey box + 2.2 m shaft), white sheer strake, anti-fouling below the waterline, optional sun cover |
| `ds_boat_trawler_s` | tàu cá vỏ gỗ | 11–14 × 3.4–4.2 × 1.6 (freeboard .8) | 3–6 | 8 000 / 6 500 / 3 500 / 2 000 / 400 | wheelhouse 2.4 × 2.2 × 2.0 cream in the aft third, mast 6 m + boom 4 m, lamp rack 6–12 bulbs (p .5), tyre fenders, deck gear |
| `ds_boat_trawler_s_passenger` | tàu chở khách nhỏ | as trawler | 8 seats | 8 500 / 7 000 / 3 800 / 2 200 / 420 | canvas canopy 6 × 3.2 on 6 posts, 2 benches per side, 2 life rings, no lamp rack |

- **Bow eyes:** same motif as the D7 đò decal (`design/D7/assets/ferry_bow_eye.svg`, vector master) and D5 river boats; `ds_card_bow_eye` is the raster card of that motif for the boat atlas. One owner answer on keeping bow eyes covers D5, D7 and D9.
- **Hull colours:** atlas cell by seed — teal `ds.hull_teal #1F7A70` .4, blue `ds.hull_blue #2F6E8E` .4, off-white `#E6E0D0` .2; anti-fouling `#7A2E22`; trim `#E6E0D0`. Chủ players pick one of the 4 cells + trim for their own boat. **No registration numbers, no names, no flags** (OQ8).
- **States:** moored (bob: heave .05–.15 m, roll 2–5°, pitch 1–3° from the M2 wave state), beached (no motion, tilt per beach slope), underway (bow-wave card + wake ribbon), anchored-fishing, night (masthead white; trawler lamp rack L1 + one L2 point on T3/T2 within 300 m).
- **Rank map (G6b):** học việc = crew seat on an NPC trawler · thợ = rented skiff · thợ cả = skiff + night net kit (lamp pole, 50 m gill net) · chủ = own trawler or passenger variant with a persistent mooring slot.
- **Gear:** throw net (chài) opens to r 2.5–3.5 m, sinks 1.2 s · gill net 50–200 m, floats Ø .15 every 1.5 m orange/white, end pole 2.5 m with a plain orange flag + mooring buoy · pot 0.6 × 0.3 × 0.4 · hand line = the river rod with a heavier sinker.
- **Fleet budget:** one material class "boat" (texture array) → T3 40 boats / 4 calls · T2 32/4 · T2M 20/3 · T1 12/2 (beyond 120 m one billboard per boat) · T0 6/1.

## 9. Sea fishing visuals (G6b) — `data/g6b_visual.json`

D5 covers the 19 other jobs; `ngu_dan_bien` (content/v2/jobs.json, `seaGated`) is specified here.
- **Flow:** fishing landing board → "Ra khơi" prompt (D1 service-prompt pattern) → boat spawns at a mooring slot, board with a 220 ms fade → steer to an area (map pin + 2–4 circling gulls + ripple patch) → anchor (2 s, rope ribbon) → choose gear → mini-game → return; crates visible on deck; sell at the landing (street event "Cá về bến").
- **Cameras:** steering = follow behind/above 9 m back & 4 m up (skiff) / 14 & 6 (trawler), FOV 60, lag 0.25 s, horizon at 38–42 % from the top; fishing = over-the-shoulder from the stern 5 m back, 2.5 m up, target ring on the water; haul pulls back to 8 m.
- **PC:** W/S throttle · A/D rudder · Space (hold 0.4 s) anchor · E interact · 1/2/3 or wheel = gear · hold LMB to charge the cast, release to cast, mouse aims · tap LMB in rhythm to haul (D1 quality meter) · RMB drag orbits.
- **Touch (390 × 844 portrait and landscape, safe areas):** left virtual stick Ø 120 (24 px from the edges; up/down throttle, left/right rudder); right primary button Ø 72 (hold = charge cast, tap = haul), anchor Ø 52 above it, 3-segment gear switch Ø 44 to its left; hit targets ≥ 44 px, spacing ≥ 8 (D1 rule).
- **HUD:** D1 job HUD (rank, quality meter, timer). Request to D2: icons `gear.throw_net`, `gear.gill_net`, `gear.hand_line`, `boat.anchor`.
- **Feedback:** cast = ring splash + 0.3 s foam decal; net sinks 1.2 s; bite = float bob + ripple ring every 0.8 s; good haul = fish flicker cards + spray; miss = empty net drips. Thunderstorm/cold close the offshore area (warning toast, D1 street-event style). Night trips from thợ cả up; drizzle shows rain rings (XD6 ripples).

## 10. Coastal addendum to the XD2 kits — `data/kits_coastal.json`

- **Coast bands:** A ≤ 300 m from the sea — salt decals (`dec_damp_salt` p .5 + `dec_streak_efflor` p .35), rust × 1.6, paint fade +.15, rusty AC p .5, awnings tôn .6 / canvas .4, sea-facing balconies forced p .8; B ≤ 1 500 m — `dec_damp_salt` p .2, rust × 1.2, fade +.06.
- **Sub-kits = parameter presets on existing XD2 modules (no new module meshes, so XB2 batching is unchanged):** `ds_coast_guesthouse` (tube_new; 5–9 m frontage, 25 % double lots, 4–8 floors, full-width balconies, lobby slot, roof lightbox KHÁCH SẠN/NHÀ NGHỈ p .6), `ds_coast_hotel_block` (highrise hotel clamped to 5–15 floors or collective_old 1980s–90s blocks; 30–70 × 12–18 m, continuous balconies), `ds_seafood_hall` (f12 temporary; 10–30 × 8–15 m open hall, eave 3.2–4.0, columns 4–5 m, glass seafood tanks, quán sets × 4–20, fascia HẢI SẢN), `ds_beach_kiosk_row`, `ds_fishing_house` (f10 mix + yard nets/racks/boats), `ds_villa_hillside` (fr_villa on a 1.2–3.0 m terrace plinth, stone retaining wall, stair 2–3 m), `ds_industrial_kcn` (port_warehouse portal/old shed + walls + gate + office block).
- **District mix** for `town_core`, `khu1_seafront`, `khu2_resort_hill`, `khu3_tip`, `ngoc_hai_fishing` is in the JSON (each sums to 1; XD7 owns the final weights).
- **Night:** guesthouses lit 0.75 (May–Aug) / 0.25 (Nov–Feb) of the XD2 tube rule; hotel blocks 0.6 / 0.2; seafood halls warm bulbs + cool tank tubes, one L2 point per 8 m of front.

## 11. Drawing sheets (`assets/*.svg`, PNG renders in `_check/`) — panel order and legend

1. **`ds_map_overview`** (1 px = 10 m, north up): grey = OSM roads; dark olive line with short ticks = coastline (ticks point to the sea); yellow = OSM beaches; red dashed circle = 10 km ring; corridor coloured by section S1 `#B5A08A`, S2 `#8FAF6A`, S3 `#8A8F96`, S4 `#5E9C8C`, S5 `#D9B36C`, S6 `#CF6A4A`; green squares = km posts; teal dots = bus-stop proposals; landmarks: dark-green circle = Hòn Dấu, cream square = Bảo Đại, gold triangle = Tường Long, red diamond = Chùa Hang (Đồ Sơn), dark bar = Bến Nghiêng; scale bar 1 km; north arrow top right.
2. **`ds_corridor_strip`** (1 px = 10 m of chainage): row 1 sections (colours as above); row 2 OSM landuse per 500 m (residential `#D9B36C`, industrial `#8A9096`, golf `#8FAF6A`, park `#5E9C8C`, wood `#3F5A3A`, water `#566E78`, none `#E6DECF`); row 3 family mix per section (stacked, colour per kit id in `build.mjs KIT_COL`); row 4 green ticks = km posts, blue-grey square = bridge, black ticks = junctions, teal dots = bus stops.
3. **`ds_xsections`** (12 px/m), top → bottom: `xs_dt353_dual`, `xs_town_dual`, `xs_town_single`, `xs_seafront` (land left, sea right), `xs_hill_road` (uphill left, downhill right), `xs_village_lane`; red dashed = road axis; bar = 5 m.
4. **`ds_beach_profiles`** (x 3 px/m for the first 160 m, y 12 px/m = vertical × 4): `bp_seawall_narrow`, `bp_wide_groynes`, `bp_cove`, `bp_natural`, `rocky_headland`; teal dashed = y 0; band strip under each (promenade grey, seawall, dry sand `#C2B28E`, wet `#857A60`, swash `#E6E1D2`, surf `#7A6B4A`, casuarina belt `#3F5A3A`); bottom row: groyne cross-section, jetty section.
5. **`ds_coast_khu2`** (1.2 px/m): dark line = OSM coastline; yellow = OSM beach; grey band = wet band to the game waterline (25 m); brown bars + grey circles = groynes with tetrapod heads; orange dotted = swim buoys; coloured dots = umbrella rows; red squares = lifeguard towers; small grey boxes = beach stairs at the back line; thick grey = roads; bar = 100 m.
6. **`ds_boats`** (40 px/m, bow left): skiff, trawler (mast, boom, lamp rack, wheelhouse), passenger variant (canopy, life ring), thúng chai section + plan; teal dashed = waterline; red-brown = anti-fouling.
7. **`ds_landmarks`** (10 px/m, ground line): Hòn Dấu (keepers' building + tower to 22.7 m), Bảo Đại east elevation, Tường Long (37.1 m), Chùa Hang (Đồ Sơn) rock + cave + hall + gate, Đền Bà Đế gate + hall; bar = 10 m.
8. **`ds_items`** (≤ 40 px/m, each item fitted to its cell), row-major in this order: km post, guardrail, bus shelter, shrine, pond hut, aerator / pond lamp, pump house, seafood stand, float rack, boundary wall, factory gate / truck bay, mesh fence, bougainvillea hedge, promenade lamp, bench, beach kiosk / shower row, beach stair, bin pair, viewpoint lay-by, mirror, net rack / drying rack, basket stack, boat on blocks, tarp, lifeguard tower, umbrella + loungers / swim buoy, tetrapod, mooring buoy. Dashed boxes = items that reuse another package's mesh (size only).
9. **`ds_palette`**: the 42 `ds.*` colour tokens in `items.json` order (13 per row); the 12 material triplets dark/typ/light in `materials_coast.json` order; the water ramp 0 / 60 / 250 / 900 / 3 000 m + foam chip.

## 12. Acceptance checks a box agent can run

**D9 package:** `node src/build.mjs` prints `"ok": true` (re-run after any edit; it re-validates every cross-package id).

**M1 (corridor + town):**
1. Flag off → `js/mapdata.js` and the live payload byte-identical; no extra download.
2. Road geometry from OSM: on 20 samples along S1–S4 the generated carriageway centrelines are 19.5 ± 1.5 m apart; S5–S6 11.5 ± 1.5 m; lane widths per `cross_sections.json` ± 0.1 m.
3. Family typing: per section, the histogram of typed footprints matches `familyMix` within ± 0.10 per family (node test over the generated cells); no D9-placed house where no footprint exists.
4. Km posts: 10 at `kmPosts[*].pos` ± 5 m; plate digits ≤ 2; the generated word set passes `tools/ci_brand_grep.mjs`.
5. XD3 clearance tests pass with the D9 overlays (0 items on carriageway / body band / pano spots / non-shop doors); guardrail present wherever a pond edge is < 4 m from the shoulder.
6. Per-cell instance caps per TIER ≤ `dressing_rules.json → caps`; T1 item set ⊂ T3 item set; no new programs after warm-up.
7. Seam at r 10 km with R2 cells: no gap/overlap > 0.05 m in road and terrain; `tools/diag.mjs` + `tools/waterbfs.mjs` clean.

**M2 (coast):**
1. Shore from the OSM coastline: at every `coastline` sample of every beach, terrain y at the OSM coastline = +1.0 ± 0.3 and the y = 0 contour lies 15–35 m seaward; `tools/waterbfs.mjs` shows no leak into land; the player cannot fall off at the coast.
2. Profiles: promenade +4.0 ± 0.2, parapet top +4.9 ± 0.1, seawall toe +1.6–2.0 where `bp_seawall_narrow` / `bp_wide_groynes` apply.
3. Water: sampled albedo/absorption at 0 / 60 / 250 / 900 / 3 000 m from the coast = the ramp ± ΔE2000 6, and B ≤ max(R, G) everywhere; sea ≤ 2 calls on every TIER.
4. Groynes within 10 m of `groynesProposal` (or a written reason); buoy line at `buoyLine.fromOsmCoastlineM` ± 10 m; boats never inside the swim zone; 6 km soft edge enforced on the server.
5. Furniture caps per TIER (§5.4); umbrellas folded 19:00–07:00 and in rain/thunderstorm/cold; season multipliers from the real date.
6. Landmarks: `lm_check --both` within §7 budgets; Hòn Dấu top 22.7 ± 0.3 m; Tường Long 37.1 ± 0.3 m; Bảo Đại walls on the 28.8 × 17.6 m footprint ± 0.5 m, long facade facing east; positions ± 3 m of `landmarks.json → pos`; legacy world.js placeholders gone with `?lmproc=off` still restoring them; `world.lighthouseBeam` API intact.
7. Sổ rows use the `so_proposal.json` ids after the owner's OQ1 answer; `validId('so', id)` passes. The ids follow D6's `so.landmarks.lm_<id>` pattern, so `lm_doson` (beach) and `lm_hondau` are the same rows as D6 `so_art.json` (art: D6 `assets/vista/doson.svg`, `hondau.svg`); `lm_baodai` / `lm_tuonglong` need two D6 sketches if the owner picks them.
8. H4 can shoot `golden_scenes.json` DS1–DS6 (day and night variants) on T3 and the T2M phone profile.

**G6b:**
1. Boat triangles per TIER ≤ §8; a 40-boat fleet ≤ 4 calls on T3, 12 boats ≤ 2 calls on T1.
2. Controls per §9 at 390 × 844 and PC 1280 × 800; touch targets ≥ 44 px.
3. No registration numbers, names, flags or brand marks on boats/gear (visual check + brand grep on any lettering).
4. Job hidden while `?doson` or the sea flag is off; river fishing tests unchanged.

## 12b. Ingestion (BOX, small, no visual edits)

1. `data/*.json` (except `sv_coords_doson.*`) → `docs/v2/design/D9/data/` as the build spec for M1/M2/G6b; M2/G16 write their own content rows from `so_proposal.json` only after OQ1, and G0 adds the `ds` zone before any `stop.ds.*` or Đồ Sơn place row merges.
2. `assets/*.svg` + this SPEC → `docs/v2/design/D9/` (review sheets, not runtime).
3. Texture sources (11 tiles, 1 atlas, 10 cards, 1 decal, 1 mask; `img/index.json kind != concept`) go through X0e/XB3 texture processing into the heavy-asset branch `assets-storage` (CLAUDE.md), then `node tools/check_assets.mjs`. The 12 concept/look frames, `img/prompts*.jsonl`, `_check/` and `src/osm_snapshot.json` stay in hp-world-work.
4. `data/sv_coords_doson.js` is for the owner's capture run only (internal); it is not ingested.
5. Run `tools/ci_brand_grep.mjs` on every ingested text file (`node src/brand_check.mjs` here gives 0 hits today).

## 13. Images (`img/`, details in `img/index.json` and `BACKLOG_IMAGES.md`)

38 generations with `gpt-image-2.5-sunburst`, quality medium (2048² tiles, 2048×1152 frames, 1024–1536 cards), **≈ $0.68**, ledger tags `bulk:ds_*` in `hp-world-work/openai/spend.jsonl`. 36 accepted, 2 rejected (limestone karst peaks behind the fishing landing and the cave pagoda — wrong geography; regenerated as `_r2`). Every accepted image was viewed for legible text, logos, plates and flags (contact sheets + zoom crops in `_check/`). Tiles/atlas/cards/mask are **sources for X0e/XB3** (seam fix, de-light, clamp to §6 ranges); the 12 concept/look frames are **look references only** for the owner, M1, M2, H4 and the landmark builder — never textures, never ingested. `img/prompts*.jsonl` are the exact prompts sent (provenance, also in the ledger); they contain two generic English words (the word for tre, and the number in a storey count) that the repo grep watches as brand tokens; `node src/brand_check.mjs` lists them under provenanceOnly — keep them in hp-world-work, do not ingest them (or add allow rows).

## 14. Owner answers (13/11/2026; questions as asked)

These answers override §5.2 'to confirm', §7.6 'text by the game', §8 'no flags' and §1 'not in D9'; see OWNER_ANSWERS_1311.md

| # | question | answer 13/11 |
|---|---|---|
| OQ1 | (Joint with D6 question 1.) Use the 4 "chờ mở" landmark slots of the Sổ for Đồ Sơn (Bãi biển Đồ Sơn, Hải đăng Hòn Dấu, Biệt thự Bảo Đại, Tháp Tường Long)? Today `js/landmarks.js` has 24 in-area + 3 out (Đồ Sơn, Hòn Dấu, Cát Bà) and D6 drew those 3; this option drops Cát Bà and needs one in-area venue folded to keep 23 + 4 = 27. Chùa Hang (Đồ Sơn), Đền Bà Đế and Bến Nghiêng would need a higher page total. | YES. Use the Sổ landmarks page's 4 "chờ mở" slots for Đồ Sơn per `data/so_proposal.json` `waiting4`: `so.landmarks.lm_doson` (Bãi biển Đồ Sơn), `so.landmarks.lm_hondau` (Hải đăng Hòn Dấu), `so.landmarks.lm_baodai` (Biệt thự Bảo Đại), `so.landmarks.lm_tuonglong` (Tháp Tường Long). Cát Bà leaves the Sổ; Quán Hoa folds into the Nhà hát lớn entry (same square, about 120 m; the card mentions Quán Hoa): 23 + 4 = 27. Only with the Đồ Sơn flag ON; OFF means the Sổ is identical to today. No Sổ row for Chùa Hang (Đồ Sơn), Bến Nghiêng or Đền Bà Đế. Đền Bà Đế has no known position and is not built. |
| OQ2 | Run `tools/streetview-capture` with `data/sv_coords_doson.js` (194 points) so Claude can check scale/colour before M2 builds? Hòn Dấu and Đền Bà Đế may have no Street View. | YES. Capture the 194 points in `data/sv_coords_doson.js`; captures are internal reference only, never used as textures, committed or published. |
| OQ3 | Confirm the Khu 1 / Khu 2 / Khu 3 labels per beach (§5.2). | Use Khu labels exactly as §5.2; confidence marks are notes, not label text; the `khu3_a` QA note stays. |
| OQ4 | Tide: static sea (y 0) + painted wet band in v1. Want a visual "tide-lite" (±0.6 m on the game clock)? It moves M2's swim/boat boundaries. | Static sea (y 0) + painted wet band; no tide. |
| OQ5 | Allow carts/stalls run by players on Đồ Sơn beaches? If yes, G0 must extend the lot id pattern (`lot.(k[1-8]|hq|ring_[ab])`) first. | Player carts/stalls on beaches move to wave 3; lot id pattern unchanged. |
| OQ6 | Km posts on ĐT.353: cap colour (proposed green) and the plate "Đồ Sơn + km" drawn by the game — OK? | YES. Km posts have a green cap; the plate "Đồ Sơn + km" is drawn by the game. |
| OQ7 | Bến Nghiêng memorial stele (13/5/1955): build it with game-drawn text, and which wording (needs an official source)? | YES. Bến Nghiêng stele has only a short game-drawn title (place name + 13/5/1955); never copy the inscription. |
| OQ8 | Fishing boats carry no flags in this design (plain orange pennant on net poles only). Fly the national flag on fishing boats as in real life? | YES. Fishing boats (skiff, trawler, passenger variant) fly the national flag: plain red flag, yellow five-point star, game-drawn. Still no registration numbers, names or other flags; net poles keep the orange pennant. |
| OQ9 | Graves in the fields (very common along real roads) are OFF by default — keep them off? | Field graves stay OFF. |
| OQ10 | The Đồ Sơn buffalo-fighting arena/festival is not designed (large seasonal events were not chosen in decision #11) — keep it out? | The buffalo-fighting arena/festival stays OUT. |
