# D7 cart placement geometry design context

Source: C:/Users/Admin/hp-world-work/design/gameplay-v2/design/D7/SPEC.md
SHA256 (original bytes): 39ae67d0ef31f5b7bf6ea35925229b9594e66ae018167fc1e302240a6952ebe6
Excerpts are read-only approved design context; original line numbers retained.

Lines 28-30:
```text
28: **Frames.** The world frame is the game frame (KNOWLEDGE §3): metres, +x east, **+z south**, origin at the centre of Nhà hát lớn. Yaw 0 faces +z, and local +Z maps to (sin yaw, cos yaw), as in `benches.js` and `spawns.js`. Vehicles use the `js/models_kit.js` frame: +Z is the nose, **+X is the vehicle's LEFT**, wheels sit on y = 0, and the origin is under the footprint centre (for the trailer, under the king pin). Street objects use the XD3 frame: origin at the footprint centre on the ground, with +z toward the carriageway or the water.
29: 
30: **Zones.** The zone of a point is the zone of its nearest seed in `zones.json`. The ids are `K1`…`K8` in `places.json`. Lot rows use the lower-case form `k1`…`k8`, which is required by `own.js queueKind /^k[1-8]$/`.
```

Lines 34-72:
```text
34: ## 1. Street fronts and cart hotspots (G8)
35: 
36: ### 1.1 Fronts (120 = 15 × 8)
37: Each front was picked from a real building footprint in `js/buildings_real.js`. The rules were:
38: - The building has an `EDGE.FRONT` wall 4.2–40 m long that faces a named street within 14 m. The street is class p, s or t, or an r street named "Phố …". It is never a ngõ or alley.
39: - The wall line sits at the street's facade line (|d − (hw + sw)| ≤ 2.5 m). The sidewalk is at least 2.0 m wide; the chosen fronts have 3.0–7.5 m.
40: - The span is S = min(L − 0.6, 8.0) ≥ 3.4. The chosen spans are 3.8–8.0 m.
41: - The door is at least 12 m from a junction. The sidewalk in front of it is clear of buildings and water.
42: - The building is not a landmark, compound, market parcel, office or gate.
43: - Fronts are at least 30 m apart within a zone and at least 20 m apart across zones. A zone has at most 4 fronts on one street and at least 3 streets.
44: - The door zone stays clear of bus stops, the ferry shed and every other front.
45: - Scoring prefers ground-floor shops (119 of 120), 2–5 storeys, s/t streets, sidewalks of 3 m or more, real footprints rather than generated ones (8 fronts sit on generated "SYNTH" infill buildings, flagged as `building.synth`), and nearness to a hotspot.
46: 
47: Streets per zone:
48: - K1: Quang Trung, Mê Linh, Cầu Đất, Hoàng Văn Thụ, Đinh Tiên Hoàng, Trần Hưng Đạo, Hai Bà Trưng, Nguyễn Đức Cảnh, Phan Bội Châu.
49: - K2: Điện Biên Phủ, Hoàng Văn Thụ, Đinh Tiên Hoàng, Trần Quang Khải, Bến Bính.
50: - K3: Tam Bạc, Quang Trung, Phan Bội Châu, Ký Con, Nguyễn Thái Học, Cát Cụt, Nguyễn Đức Cảnh.
51: - K4: Bến Bính, Cù Chính Lan, Thế Lữ, Nguyễn Thượng Hiền, Phạm Phú Thứ, Bạch Đằng.
52: - K5: Lương Khánh Thiện, Trần Phú, Phạm Ngũ Lão, Minh Khai, Trần Quang Khải, Trần Bình Trọng, Lê Lợi.
53: - K6: Hoàng Diệu, Lê Thánh Tông, Trần Khánh Dư, Trần Phú, Trần Hưng Đạo, Minh Khai.
54: - K7: Tô Hiệu, Chùa Hàng, Dư Hàng, Hồ Sen, Hàng Kênh.
55: - K8: Lạch Tray, Lê Lợi, Chu Văn An, Lê Quang Đạo, Đông Khê.
56: 
57: **Record (fronts.json):** `id` (`lot.k1.f01`…`lot.k8.f15`, numbered clockwise from the zone's first seed), `zone`, `street`, `roadClass`, `osmWay`, `roadHalfWidth`, `sidewalkW`, `door{x,z}`, `yaw` (facing the street), `u`, `n`, `span`, `frontLen`, `wallA`, `wallB`, `building{hintIndex, floors, synth, groundUse, corner, centroid}`, `doorZone{c,u,hu,hn}` and `doorRects[]`.
58: - **Frame for D3 §6:** origin = `door` on the wall line (`place.wallX/wallZ`), u along the wall, n out to the street. The D3 sidewalk rule then applies with `sidewalkW` from this record, and the D8 sign spans S.
59: - **Door zone:** the full opening plus 0.6 m on each side, across the whole sidewalk plus 0.3 m over the kerb. Carts, street objects and stops never enter it. `doorRects` is the same area cut into axis-aligned slices of at most 1.5 m. Pass them as `frontDoors` to `own.js cartPlacementOk`, because G0 invents no clearance of its own.
60: - **Matching at load:** buildings can be regenerated, so `hintIndex` is only a hint. G8 matches the FRONT edge of a real building whose midpoint is within 1.5 m of `door` and whose direction is within 10° of `u`. If nothing matches, keep the D7 coordinates and log a warning. Never move a lot silently.
61: - **Rows:** `shops_lots_rows.json` has exactly `{id, kind:"front", zone}`, because the G0 validator rejects unknown fields. Geometry goes in a G8-owned detail file (suggested name `content/v2/lots_geo.json`). Chợ Sắt stall lots map from D3 ids (`cs-1A-01` → `lot.k3.cs_1a_01`, kind `stall`, **zone `cho_sat`**: G0 `shops.queue.stallZone` is `cho_sat` and `own.js queueKind` treats any `k1`…`k8` zone as a front queue, so a stall row with zone `k3` would join the wrong queue).
62: - **States** follow D3 §6: vacant/offer (shutter down plus a "Cho thuê" board), open, closed, and temp_closed. Solo mode shows every front as vacant until it is bought or rented.
63: 
64: ### 1.2 Cart hotspots (40 = 5 × 8)
65: Each target was snapped to the best walkable point within 45 m: a sidewalk at least 2.4 m wide or a plaza/garden, at least 1 m from buildings, water and landmarks, and off the carriageway. Hotspots are at least 55 m apart. The centre `x,z` uses `radius: 25` (the D1 §3.4 hint distance) and `limit: 3` (G0 `cart.hotspotLimit`). The kinds are market, station, port, square, temple, school, hospital, pier, lake and street. The ids are `hs.<zone>.<slug>`, for example `hs.k3.cho_sat_cong_bac`, `hs.k5.ga_hai_phong`, `hs.k6.cong_cang` and `hs.k8.cong_viet_tiep`. Names (vi/en) are in the file.
66: 
67: **G8 acceptance:**
68: - (a) Lot rows load and pass `validateRuleTable('shops')`, and ids pass `validId('lot', …)`.
69: - (b) For every front, the point `door + 1.0·n` is on the sidewalk, not in a building and not on the carriageway. The D7 self-check already proves this, and G8 re-asserts it on the live data.
70: - (c) `cartPlacementOk` rejects a cart centre inside any `doorRects` and accepts one at a hotspot centre when fewer than 3 live carts are inside.
71: - (d) The D3 front props fit the `sidewalkW` of each record, or are dropped.
72: - (e) The map layer "Chỗ bán" shows the 120 squares and the 40 dashed rings at the positions in this file (D1 §16).
```
