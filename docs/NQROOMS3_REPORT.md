# NQROOMS3 - one room across its windows

Pinned hotfix base: `3ccafb054ab0d186c07e144c8a522bf6812123b1`. Branch: `mac/NQROOMS3`. Packaged runtime: `74fe54aaf`; subsequent commits contain tests, QA tools and this report only. A catalogue opening can include a door and several glazed panes; existing single-bay corner classrooms keep their mapped extent. The cumulative delivery SHA is in `ROOMS3_SHARED/ROOMS3_NOTE.txt` and `PROMO_SHARED/ROOMS3_NOTE.txt`.

## Result and rendering rule

32 numbered classrooms P1-P32 now have one shared room-space volume each. The facade apertures are views of that volume: one right-hand teaching wall/blackboard, one 0.9 m teacher platform, desk rows with ceiling fans on two or three depth planes, and back-wall cabinets. The existing D6CORE1 classroom-shell polygons supply the dimensions and partitions. Texture coordinates belong to room planes; no camera perspective or desk/board origin is restarted at a window.

All 179 furnished openings reference 69 shared room ranges in the existing `nq_opening_frames|core` batch. There are no new scene objects, textures, materials, draw calls, renderer hooks or per-frame room calculations. Concave floors use polygon triangulation, artwork is inset within masonry, and other facade apertures remain open. L1 furniture aliases P11, removing its duplicate board. The old NQROOMS2 per-window painter remains exported for compatibility but is no longer called by the campus builder.

D6 has 15 yard screens sampling its actual 2.2 m corridor, plus two stair windows sampling the actual central stair. Classroom interiors appear only behind the inner corridor doors/windows. S2/S8/S9 remain physical stair halls. Stable room-ID seeds determine night occupancy; all openings of one room agree. Opaque closed shutters do not expose a separate lit interior. Existing night leaf closure remains intact.

Runtime edits are limited to the two permitted campus modules and their interior representation. No wall/door/stair/collision geometry, main loop, camera, HUD, road, content table or outside-campus runtime source is edited. No new user-facing text or photo pixels are shipped.

## Room-to-opening table

The pre-code table was published before runtime edits at 2026-11-20 10:02:08 UTC: `jobs-out/NQROOMS3/ROOM_TO_OPENINGS.md`, with `E/precode-room-table.json`. The final table follows; exact frame bases and polygons are in `jobs-out/NQROOMS3/final-room-catalogue.json`. Attachment sources: owner `SO_DO_PHONG_HOC.md`, plan_v2b.json, owner_facts.json, B3_DEPTH_SURVEY.md and the supplied campus photos. These are reference inputs, not redistributed game assets.

### Final catalogue

Generated from the final production builder. Units are metres in the shared facade frame recorded in final-room-catalogue.json. u0/u1 are partition boundaries; depth is near-far. Classroom teaching wall is u1, with one 0.9 m platform at floor+0.15 m. All listed openings of a room share its geometry and light state. Ground/upper windows behind opaque shutters do not render room views.

| Room | Type / host | u0 .. u1; depth | Floor .. ceiling | Corridor doors | Openings |
|---|---|---|---|---|---|
| D1-1/row0 | library / D1 | -0.838 .. 12.733; 15.714 | 0.095 .. 6.060 | D1_entry_0 | D1_edge2_0_0, D1_edge2_0_1, D1_edge2_1_0, D1_edge2_1_1, D1_entry_0 |
| D1-2/row0 | library / D1 | 12.733 .. 16.977; 15.714 | 0.095 .. 6.060 | D1_entry_1 | D1_entry_1 |
| D1-3/row0 | hall / D1 | 16.977 .. 21.221; 15.715 | 0.095 .. 6.060 | D1_entry_2 | D1_entry_2 |
| D1-4/row0 | hall / D1 | 21.221 .. 25.466; 15.715 | 0.095 .. 6.060 | D1_entry_3 | D1_entry_3 |
| D1-5/row0 | hall / D1 | 25.466 .. 38.198; 15.715 | 0.095 .. 6.060 | D1_entry_4 | D1_edge2_0_7, D1_edge2_0_8, D1_edge2_1_7, D1_edge2_1_8, D1_entry_4, D1_edge3_0_0, D1_edge3_0_1, D1_edge3_0_2, D1_edge3_0_3, D1_edge3_1_0, D1_edge3_1_1, D1_edge3_1_2, D1_edge3_1_3 |
| D1-1/row2 | library / D1 | -0.838 .. 12.733; 15.714 | 6.195 .. 9.160 | - | D1_edge2_2_0, D1_edge2_2_1, D1_edge2_2_2 |
| D1-2/row2 | library / D1 | 12.733 .. 16.977; 15.714 | 6.195 .. 9.160 | - | D1_edge2_2_3 |
| D1-3/row2 | hall / D1 | 16.977 .. 21.221; 15.715 | 6.195 .. 9.160 | - | D1_edge2_2_4 |
| D1-4/row2 | hall / D1 | 21.221 .. 25.466; 15.715 | 6.195 .. 9.160 | - | D1_edge2_2_5 |
| D1-5/row2 | hall / D1 | 25.466 .. 38.198; 15.715 | 6.195 .. 9.160 | - | D1_edge2_2_6, D1_edge2_2_7, D1_edge2_2_8, D1_edge3_2_0, D1_edge3_2_1, D1_edge3_2_2, D1_edge3_2_3 |
| D1-1/row3 | library / D1 | -0.838 .. 12.733; 15.714 | 9.295 .. 12.360 | - | D1_edge2_3_0, D1_edge2_3_1, D1_edge2_3_2 |
| D1-2/row3 | library / D1 | 12.733 .. 16.977; 15.714 | 9.295 .. 12.360 | - | D1_edge2_3_3 |
| D1-3/row3 | hall / D1 | 16.977 .. 21.221; 15.715 | 9.295 .. 12.360 | - | D1_edge2_3_4 |
| D1-4/row3 | hall / D1 | 21.221 .. 25.466; 15.715 | 9.295 .. 12.360 | - | D1_edge2_3_5 |
| D1-5/row3 | hall / D1 | 25.466 .. 38.198; 15.715 | 9.295 .. 12.360 | - | D1_edge2_3_6, D1_edge2_3_7, D1_edge2_3_8, D1_edge3_3_0, D1_edge3_3_1, D1_edge3_3_2, D1_edge3_3_3 |
| gym | gym / D2 | -0.000 .. 16.538; 10.154 | 0.095 .. 8.610 | D2_gym_entry | D2_gym_entry, D2_edge2_0_0, D2_edge2_0_1, D2_edge2_1_0, D2_edge2_1_1, D2_edge3_0_0, D2_edge3_0_1, D2_edge3_1_0, D2_edge3_1_1, D2_edge4_0_0, D2_edge4_0_1, D2_edge4_0_2, D2_edge4_1_0, D2_edge4_1_1, D2_edge4_1_2, D2_north_1_0, D2_north_1_1, D2_north_1_2, D2_north_1_3, D2_north_1_4 |
| D3-gym-0 | gym / D3 | 0.000 .. 18.534; 10.431 | 0.095 .. 4.260 | - | D3_west_0_0, D3_west_0_1, D3_west_0_2, D3_west_0_3, D3_edge2_0_1, D3_edge2_0_2, D3_edge2_0_3, D3_edge2_0_4, D3_edge2_0_5, D3_edge3_0_0, D3_edge3_0_1, D3_edge3_0_2 |
| D3-meeting | hall / D3 | 18.534 .. 22.528; 10.431 | 0.095 .. 4.260 | D3_south_2 | D3_west_0_4, D3_south_0, D3_south_1, D3_south_2, D3_edge2_0_0 |
| D3-gym-1 | gym / D3 | 0.000 .. 22.528; 10.431 | 4.395 .. 8.560 | - | D3_west_arch, D3_south_3, D3_edge2_1_0, D3_edge2_1_1, D3_edge2_1_2, D3_edge2_1_3, D3_edge2_1_4, D3_edge2_1_5, D3_edge3_1_0, D3_edge3_1_1, D3_edge3_1_2 |
| D4-1/row0 | office / D4 | -0.388 .. 5.087; 4.034 | 0.095 .. 4.460 | D4_edge2_0_1 | D4_edge1_0_0, D4_edge2_0_0, D4_edge2_0_1 |
| D4-4/row0 | office / D4 | 5.087 .. 7.631; 4.081 | 0.095 .. 4.460 | D4_edge2_0_2 | D4_edge2_0_2 |
| D4-2/row0 | office / D4 | 7.631 .. 10.174; 4.127 | 0.095 .. 4.460 | D4_edge2_0_3 | D4_edge2_0_3 |
| D4-5/row0 | office / D4 | 10.174 .. 15.261; 4.221 | 0.095 .. 4.460 | D4_edge2_0_4 | D4_edge2_0_4, D4_edge2_0_5 |
| D4-3/row0 | office / D4 | 15.261 .. 17.805; 4.267 | 0.095 .. 4.460 | D4_edge2_0_6 | D4_edge2_0_6 |
| D4-6/row0 | office / D4 | 17.805 .. 20.349; 4.310 | 0.095 .. 4.460 | D4_edge2_0_7 | D4_edge2_0_7 |
| D4-1/row1 | office / D4 | -0.388 .. 5.087; 4.034 | 4.595 .. 8.960 | D4_edge2_1_1 | D4_edge1_1_0, D4_edge2_1_0, D4_edge2_1_1 |
| D4-4/row1 | office / D4 | 5.087 .. 7.631; 4.081 | 4.595 .. 8.960 | - | D4_edge2_1_2 |
| D4-2/row1 | office / D4 | 7.631 .. 10.174; 4.127 | 4.595 .. 8.960 | D4_edge2_1_3 | D4_edge2_1_3 |
| D4-5/row1 | office / D4 | 10.174 .. 15.261; 4.221 | 4.595 .. 8.960 | - | D4_edge2_1_4, D4_edge2_1_5 |
| D4-3/row1 | office / D4 | 15.261 .. 17.805; 4.267 | 4.595 .. 8.960 | D4_edge2_1_6 | D4_edge2_1_6 |
| D4-6/row1 | office / D4 | 17.805 .. 20.349; 4.310 | 4.595 .. 8.960 | - | D4_edge2_1_7 |
| P6 | classroom / D6 | 0.008 .. 8.931; 11.286 | 0.095 .. 4.760 | D6_ground_entry_1 | D6_ground_entry_1, D6_room_window_0_1 |
| P7 | classroom / D6 | 8.931 .. 16.968; 11.183 | 0.095 .. 4.760 | D6_ground_entry_2 | D6_ground_entry_2, D6_room_window_0_2 |
| P8 | classroom / D6 | 23.220 .. 31.257; 11.011 | 0.095 .. 4.760 | D6_ground_entry_6 | D6_ground_entry_6, D6_room_window_0_6 |
| P9 | classroom / D6 | 31.257 .. 40.106; 10.914 | 0.095 .. 4.760 | D6_ground_entry_7 | D6_ground_entry_7, D6_room_window_0_7 |
| P27 | classroom / D6 | 0.008 .. 8.931; 11.286 | 5.095 .. 10.160 | D6_corridor_entry_1 | D6_corridor_entry_1, D6_room_window_1_1 |
| P26 | classroom / D6 | 8.931 .. 16.968; 11.183 | 5.095 .. 10.160 | D6_corridor_entry_2 | D6_corridor_entry_2, D6_room_window_1_2 |
| P25 | classroom / D6 | 23.220 .. 31.257; 11.011 | 5.095 .. 10.160 | D6_corridor_entry_6 | D6_corridor_entry_6, D6_room_window_1_6 |
| P24 | classroom / D6 | 31.257 .. 40.106; 10.914 | 5.095 .. 10.160 | D6_corridor_entry_7 | D6_corridor_entry_7, D6_room_window_1_7 |
| P10 | classroom / D7 | 0.000 .. 4.037; 7.832 | 0.095 .. 3.810 | D7_opening_0_0 | D7_opening_0_0 |
| P11 | classroom / D7 | 4.037 .. 8.073; 7.803 | 0.095 .. 3.810 | D7_opening_0_1 | D7_opening_0_1 |
| P12 | classroom / D7 | 12.110 .. 20.183; 7.745 | 0.095 .. 3.810 | D7_opening_0_4 | D7_opening_0_3, D7_opening_0_4 |
| P13 | classroom / D7 | 20.183 .. 28.256; 7.688 | 0.095 .. 3.810 | D7_opening_0_6 | D7_opening_0_5, D7_opening_0_6 |
| P14 | classroom / D7 | 28.256 .. 32.292; 7.630 | 0.095 .. 3.810 | D7_opening_0_7 | D7_opening_0_7 |
| P15 | classroom / D7 | 32.292 .. 40.365; 7.601 | 0.095 .. 3.810 | D7_opening_0_9 | D7_opening_0_8, D7_opening_0_9 |
| P16 | classroom / D7 | 40.365 .. 44.402; 7.544 | 0.095 .. 3.810 | D7_opening_0_10 | D7_opening_0_10 |
| health | health / D7 | 44.402 .. 48.438; 7.515 | 0.095 .. 4.010 | D7_opening_0_11 | D7_opening_0_11 |
| P23 | classroom / D7 | 0.000 .. 4.037; 7.832 | 4.145 .. 7.310 | D7_opening_1_0 | D7_opening_1_0 |
| P22 | classroom / D7 | 4.037 .. 8.073; 7.803 | 4.145 .. 7.310 | D7_opening_1_1 | D7_opening_1_1 |
| P21 | classroom / D7 | 12.110 .. 20.183; 7.745 | 4.145 .. 7.310 | D7_opening_1_4 | D7_opening_1_3, D7_opening_1_4 |
| P20 | classroom / D7 | 20.183 .. 28.256; 7.688 | 4.145 .. 7.310 | D7_opening_1_6 | D7_opening_1_5, D7_opening_1_6 |
| P19 | classroom / D7 | 28.256 .. 32.292; 7.630 | 4.145 .. 7.310 | D7_opening_1_7 | D7_opening_1_7 |
| P18 | classroom / D7 | 32.292 .. 40.365; 7.601 | 4.145 .. 7.310 | D7_opening_1_9 | D7_opening_1_8, D7_opening_1_9 |
| P17 | classroom / D7 | 40.365 .. 44.402; 7.544 | 4.145 .. 7.310 | D7_opening_1_10 | D7_opening_1_10 |
| D7-service-1-11 | service / D7 | 44.402 .. 48.438; 7.515 | 4.145 .. 7.510 | - | D7_opening_1_11 |
| P1 | classroom / D8 | 4.160 .. 12.479; 8.973 | 0.095 .. 3.810 | D8_opening_0_1 | D8_opening_0_1, D8_opening_0_2 |
| P2 | classroom / D8 | 12.479 .. 24.958; 8.778 | 0.095 .. 3.810 | D8_opening_0_4 | D8_opening_0_3, D8_opening_0_4, D8_opening_0_5 |
| P3 | classroom / D8 | 24.958 .. 37.437; 8.487 | 0.095 .. 3.810 | D8_opening_0_7 | D8_opening_0_6, D8_opening_0_7, D8_opening_0_8 |
| P4 | classroom / D8 | 37.437 .. 45.756; 8.196 | 0.095 .. 3.810 | D8_opening_0_10 | D8_opening_0_9, D8_opening_0_10 |
| P5 | classroom / D8 | 45.756 .. 53.729; 8.001 | 0.095 .. 3.810 | D8_opening_0_11 | D8_opening_0_11, D8_opening_0_12 |
| P32 | classroom / D8 | 4.160 .. 12.479; 8.973 | 4.145 .. 7.310 | D8_opening_1_1 | D8_opening_1_1, D8_opening_1_2 |
| P31 | classroom / D8 | 12.479 .. 24.958; 8.778 | 4.145 .. 7.310 | D8_opening_1_4 | D8_opening_1_3, D8_opening_1_4, D8_opening_1_5 |
| P30 | classroom / D8 | 24.958 .. 37.437; 8.487 | 4.145 .. 7.310 | D8_opening_1_7 | D8_opening_1_6, D8_opening_1_7, D8_opening_1_8 |
| P29 | classroom / D8 | 37.437 .. 45.756; 8.196 | 4.145 .. 7.310 | D8_opening_1_10 | D8_opening_1_9, D8_opening_1_10 |
| P28 | classroom / D8 | 45.756 .. 53.729; 8.001 | 4.145 .. 7.310 | D8_opening_1_11 | D8_opening_1_11, D8_opening_1_12 |
| G1a-service-0 | office / G1a | -0.003 .. 3.301; 3.630 | 0.095 .. 3.210 | G1a_door | G1a_door |
| G1b-service-0 | office / G1b | -0.003 .. 3.301; 3.630 | 0.095 .. 3.210 | G1b_door | G1b_door |
| A2-1 | hall / J2 | -10.305 .. 6.124; 12.312 | 0.095 .. 4.010 | J2_hall_entry_0 | J2_hall_entry_0 |
| A2-2 | hall / J2 | -10.305 .. 6.124; 12.312 | 4.145 .. 8.060 | J2_hall_entry_1 | J2_hall_entry_1 |

### Existing physical corridor and stair views

| Space | Openings |
|---|---|
| D6-corridor-0 | D6_opening_0_0, D6_opening_0_1, D6_opening_0_2, D6_opening_0_6, D6_opening_0_7, D6_opening_0_8 |
| D6-corridor-1 | D6_opening_1_0, D6_opening_1_1, D6_opening_1_2, D6_opening_1_3, D6_opening_1_4, D6_opening_1_5, D6_opening_1_6, D6_opening_1_7, D6_opening_1_8 |
| D6-stair | D6_stair_rear_glass, D6_stair_window |

D6 corridors retain the 2.2 m section, central hall and the actual inner room doors/windows. S2/S8/S9 are physical stair halls without classroom atlas volumes. Their open arcade bays remain unaltered.

### Closed shutters

These opaque openings retain their geometry and have no room projection or independent emission. Assignment of a hidden room behind a closed shutter is not invented.

| Host | Closed opening IDs |
|---|---|
| D1 | D1_edge0_0_0, D1_edge0_0_1, D1_edge0_0_2, D1_edge0_0_3, D1_edge0_0_4, D1_edge0_0_5, D1_edge0_0_6, D1_edge0_0_7, D1_edge0_0_8, D1_edge0_1_0, D1_edge0_1_1, D1_edge0_1_2, D1_edge0_1_3, D1_edge0_1_4, D1_edge0_1_5, D1_edge0_1_6, D1_edge0_1_7, D1_edge0_1_8, D1_edge0_2_0, D1_edge0_2_1, D1_edge0_2_2, D1_edge0_2_3, D1_edge0_2_4, D1_edge0_2_5, D1_edge0_2_6, D1_edge0_2_7, D1_edge0_2_8, D1_edge0_3_0, D1_edge0_3_1, D1_edge0_3_2, D1_edge0_3_3, D1_edge0_3_4, D1_edge0_3_5, D1_edge0_3_6, D1_edge0_3_7, D1_edge0_3_8, D1_edge1_0_0, D1_edge1_0_1, D1_edge1_0_2, D1_edge1_0_3, D1_edge1_1_0, D1_edge1_1_1, D1_edge1_1_2, D1_edge1_1_3, D1_edge1_2_0, D1_edge1_2_1, D1_edge1_2_2, D1_edge1_2_3, D1_edge1_3_0, D1_edge1_3_1, D1_edge1_3_2, D1_edge1_3_3 |
| D4 | D4_edge0_0_0, D4_edge0_0_1, D4_edge0_0_2, D4_edge0_0_3, D4_edge0_0_4, D4_edge0_1_0, D4_edge0_1_1, D4_edge0_1_2, D4_edge0_1_3, D4_edge0_1_4, D4_edge3_0_0, D4_edge3_1_0 |
| D6 | D6_rear_0_0, D6_rear_0_1, D6_rear_0_2, D6_rear_0_3, D6_rear_0_5, D6_rear_0_6, D6_rear_0_7, D6_rear_0_8, D6_rear_1_0, D6_rear_1_1, D6_rear_1_2, D6_rear_1_3, D6_rear_1_5, D6_rear_1_6, D6_rear_1_7, D6_rear_1_8 |
| D7 | D7_rear_0_1, D7_rear_0_2, D7_rear_0_3, D7_rear_0_4, D7_rear_0_5, D7_rear_0_6, D7_rear_0_7, D7_rear_0_8, D7_rear_0_9, D7_rear_0_11, D7_rear_0_12, D7_rear_1_1, D7_rear_1_2, D7_rear_1_3, D7_rear_1_4, D7_rear_1_5, D7_rear_1_6, D7_rear_1_7, D7_rear_1_8, D7_rear_1_9, D7_rear_1_11, D7_rear_1_12 |
| D8 | D8_rear_0_0, D8_rear_0_1, D8_rear_0_2, D8_rear_0_3, D8_rear_0_4, D8_rear_0_5, D8_rear_0_6, D8_rear_0_7, D8_rear_0_8, D8_rear_0_9, D8_rear_0_10, D8_rear_0_11, D8_rear_1_0, D8_rear_1_1, D8_rear_1_2, D8_rear_1_3, D8_rear_1_4, D8_rear_1_5, D8_rear_1_6, D8_rear_1_7, D8_rear_1_8, D8_rear_1_9, D8_rear_1_10, D8_rear_1_11 |
| J1 | J1_rear2_0_0, J1_rear2_0_1, J1_rear2_1_0, J1_rear2_1_1 |
| J2 | J2_rear2_0_0, J2_rear2_0_1, J2_rear2_1_0, J2_rear2_1_1, J2_rear3_0_0, J2_rear3_0_1, J2_rear3_1_0, J2_rear3_1_1 |

### Survey limits and corrections to the pre-code table

The attached room map fixes P1-P32 order and D1/D2/D4 uses; existing D6CORE1 shell footprints fix classroom partitions. Entry records locate the doors. Exact toilet, staff-room and library subdivisions are not surveyed. The named map places teacher waiting/WC near J2, but no safe separate opening assignment exists, so J2 remains the existing hall entries. No toilet, stair, door or wall geometry is invented.

The pre-code table was published at 10:02:08 UTC. Final corrections: D7 upper service uses bay 11 only and has no blackboard/platform; S8 bay 12 remains clear. D1 lower rows 0/1 are one double-height space; rows 2/3 remain separate. D3 follows owner facts: gym space with the south-end ground meeting room; its inferred split sits in the common gap between east/west apertures. Service/library/office partitions use gaps between assigned apertures, not door-centre midpoints. These are interior rendering assumptions, not historical assertions or masonry changes.

## Budgets and immutable collision

| Tier | Pinned base triangles | NQROOMS2 allowance | Final triangles | Delta vs base | Calls |
|---|---:|---:|---:|---:|---:|
| 0 | 15666 | 15088 | 14662 | -1004 | 8 |
| 1 | 15720 | 15142 | 14716 | -1004 | 8 |
| 2 | 32157 | 31345 | 30845 | -1312 | 8 |
| 3 | 35645 | 34833 | 34333 | -1312 | 8 |

Every tier has zero invalid values, bad normals, degenerate triangles, duplicate triangles and out-of-lot vertices. The actual collision hash remains `b95c8bbdd00e7b77d8f771e4ccf0c67083d9352bf43229f4da8bf8a1adb9535c`, equal to the pinned base on this Mac. Existing tests that pin `5ee27290...` fail on the base too; they were not repinned. Actual opening rays, routes and stair closure checks pass. Every emitted position, normal, colour and UV outside the opening batch and the replaced L1 furniture is identical to base at T1/T3 (seven other batches, canonical hashes in the census). Exact geometry hashes and deltas are in `PROMO_SHARED/ROOMS3_NOTE.txt` and the census JSON files.

## Packaged GPU proof

`HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false timeout 900 node tools/deploy_pages.mjs --project phocang --commit HEAD --dry-run --out E/dist` built the final 4,666-file / 1,374.6 MB package. Exit 2 comes from the deliberately false authentication command; the package completed. No real Wrangler/authentication, push, deployment, release, server restart, production access or child agent was used.

Native ANGLE Metal / Apple M5 Ultra, through gpulock, ephemeral loopback ports, packaged base and candidate, external requests blocked, traffic off, fixed seed and cameras. Desktop tier 3 is 1280x960; phone qaTier=1 is 390x844. Times are frozen at 12:00/21:00. Each of three paired fresh boots per condition uses 30 warmup and 150 measured frames. EXT_disjoint_timer_query_webgl2 measures one complete frame, following NQROOMS2's documented Metal overlap correction. Per-pass values remain in receipts but are not summed for acceptance.

| Tier / time / camera | Base run medians ms | Candidate run medians ms | Base median | Candidate median | Delta ms |
|---|---|---|---:|---:|---:|
| 3 / day / yard_west | 2.399999, 2.202249, 2.197833 | 2.208750, 2.211875, 2.210124 | 2.202249 | 2.210124 | +0.007875 |
| 3 / day / D7_veranda_0 | 3.302125, 3.096916, 3.098083 | 2.903416, 2.883541, 2.852874 | 3.098083 | 2.883541 | -0.214542 |
| 3 / night / yard_west | 3.700958, 3.675791, 3.717458 | 3.801416, 3.694625, 3.720249 | 3.700958 | 3.720249 | +0.019291 |
| 3 / night / D7_veranda_0 | 5.179750, 5.176833, 5.190833 | 5.041833, 4.881208, 4.895833 | 5.179750 | 4.895833 | -0.283917 |
| 1 / day / yard_west | 0.906749, 0.909958, 0.883125 | 0.917374, 0.919708, 0.897583 | 0.906749 | 0.917374 | +0.010625 |
| 1 / day / D7_veranda_0 | 1.224749, 1.224208, 1.221625 | 1.248624, 1.247624, 1.228708 | 1.224208 | 1.247624 | +0.023416 |
| 1 / night / yard_west | 0.924083, 0.912583, 0.894416 | 0.923375, 0.929458, 0.903125 | 0.912583 | 0.923375 | +0.010792 |
| 1 / night / D7_veranda_0 | 1.227291, 1.220458, 1.233250 | 1.241125, 1.251625, 1.238833 | 1.227291 | 1.241125 | +0.013834 |

GPU acceptance limit is +0.1 ms: all eight conditions pass. All 24 final boots have zero page, console and HTTP errors.

Evidence is under `/Users/macstudio/hp-world-work/jobs-out/ROOMS3_SHARED/`. `rooms3_verified2_*_capture.json` and `rooms3_verified2_timing.json` are final receipts. `sheet_rooms3_verified2_candidate_r1_T{1,3}_{day,night}_{camera}.jpg` gives 40 paired sheets plus eight adjacent-window continuity sheets: D7/D8 rows, D6 corridor floors, yard clock view, adjacent P12 windows and three P2 windows. Visual review confirms that P2 window 1 sees the rear portion, window 3 sees the single teaching wall, and D6 retains its corridor. Individual JPEGs are retained.

Supplementary `rooms3_aux_*` receipts and 24 paired sheets cover D1 library, D2 gym, D3 meeting room, D4 office and J2 hall on both tiers/day/night, also with zero page/console/HTTP errors. The D1 close-up is partly occluded by the existing facade pier; it is supplemental evidence.

The first D7 before/after pair completed at 10:09:07 UTC, within 30 minutes, and is retained as `ROOMS3_FIRST_D7_BEFORE_AFTER.jpg` with its capture receipts. Intermediate `rooms3_final_*` and `rooms3_accept_*` captures are superseded: the first series used an earlier runtime; both were interrupted with a closed browser during base run 2. The final orchestrator uses asynchronous child processes and acquires/releases gpulock separately for each capture so the lease heartbeat can continue. The interrupted series are excluded from final timing acceptance.

## Tests, both Node modes

New room regression: all five cases pass at T0/T1/T2/T3, both plain `node --test` and `node --import ./tests/net/register.mjs --test`. Each new file self-registers before dynamic repo imports. A real detached checkout of the pinned base, with the new test copied in, fails all five cases in both modes; the code is not mocked. Exact-hunk provenance tests pass in both modes and authenticate every unchanged byte of the two runtime files, including preservation of an unrelated sibling addition.

The 53-file named/reference/failed-selector regression set ran sequentially, with 240-second per-file timeouts, in both modes. Updated assertions were rerun after their final edits. Existing selected browser sign-pixel tests ran headless with real GPU through gpulock. No full suite ran. Detailed logs and results are in `jobs-out/NQROOMS3/validation/`. Shared count/hash pins were left intact as required.

Final file classifications: 26 PASS, 8 shared pin, 17 base/env, and 2 base + shared pin. All remaining red files have a recorded baseline run in both modes. All 18 changed JavaScript/ESM files pass `node --input-type=module --check`; js/main.js remains unchanged at exactly 1798 lines.

| Test file | Plain / preload | Classification and evidence |
|---|---|---|
| tests/cvhflag1_runtime.test.mjs | RED / RED | base + shared pin: Inherited CVH source/ledger pins also fail on base; only the permitted campus subtotal changes here. |
| tests/d6core1_provenance.test.mjs | RED / RED | base/env: Same inherited campus final-source hash and older main.js ancestry mismatch on base; NQROOMS3 exact undo passes. |
| tests/d6core1_section.test.mjs | PASS / PASS | PASS: Both modes green. |
| tests/d6core1_stair.test.mjs | PASS / PASS | PASS: Both modes green. |
| tests/d6core1_stair_edges.test.mjs | PASS / PASS | PASS: Both modes green. |
| tests/d6core1_upper.test.mjs | PASS / PASS | PASS: Both modes green. |
| tests/d6core1_wings.test.mjs | PASS / PASS | PASS: Both modes green. |
| tests/e10_hermetic_census.test.mjs | PASS / PASS | PASS: Both modes green. |
| tests/gatesign1_name_board.test.mjs | PASS / PASS | PASS: Both modes green. |
| tests/gfx_patch_audit.test.mjs | PASS / PASS | PASS: Both modes green. |
| tests/lm/cifix108_nhaken2g_ledger.test.mjs | RED / RED | shared pin: Pinned all-landmark/campus triangle subtotal; campus is -1004/-1312 triangles at T1/T3. |
| tests/lm/cifix93_profile_budget.test.mjs | RED / RED | shared pin: Pinned upstream module subtotal; 313595 becomes 312283 at T3. |
| tests/lm/nhaken2g_caps.test.mjs | RED / RED | shared pin: Exact ledger subtotal changes only by the measured campus delta; hard caps still pass. |
| tests/nq/flaggame.test.mjs | RED / RED | base + shared pin: Shared campus count/hash pins; base already has an inherited static-geometry/collision pin failure. |
| tests/nq/integ2_shell.test.mjs | RED / RED | shared pin: Exact campus count 35645 becomes 34333; actual shell and unrelated buffers are unchanged. |
| tests/nq/nqend1_provenance.test.mjs | RED / RED | base/env: Same older NQEND1 exact-hunk mismatch on pinned base. |
| tests/nq/nqflagfix.test.mjs | RED / RED | shared pin: Exact T1/T3 campus totals change to 14716/34333; flag buffers are identical. |
| tests/nq/nqgate1.test.mjs | PASS / PASS | PASS: Final production assertions green at all four tiers/both modes; native headless sign-pixel assertions passed in both earlier full-file runs. |
| tests/nq/nqgate1fufu.test.mjs | RED / RED | shared pin: Exact campus totals differ; gate returns, world UV and ornament checks pass. |
| tests/nqcampus4_layout.test.mjs | PASS / PASS | PASS: Both modes green. |
| tests/nqcampus4c_detail.test.mjs | RED / RED | shared pin: Only exact campus triangle counts differ; detail geometry, 11 routes and atlas checks pass. |
| tests/nqcampus_followup.test.mjs | PASS / PASS | PASS: Both modes green. |
| tests/nqcampus_fufu.test.mjs | PASS / PASS | PASS: Both modes green. |
| tests/nqcampus_geometry.test.mjs | PASS / PASS | PASS: Both modes green. |
| tests/nqcollide2_proof.test.mjs | PASS / PASS | PASS: Both modes green. |
| tests/nqcollide6_stairs.test.mjs | PASS / PASS | PASS: Both modes green. |
| tests/nqo/nqoc_build.test.mjs | RED / RED | base/env: remoteSoleMatrices is undefined in the unchanged NQO runtime-motion fixture, also on base. |
| tests/nqroof1_envelope.test.mjs | PASS / PASS | PASS: Both modes green. |
| tests/nqrooms2_interiors.test.mjs | RED / RED | base/env: Only the inherited 5ee27290 collision pin fails; actual base and branch both hash b95c8bbd. All updated interior/parallax checks pass. |
| tests/nqrooms2_narrow.test.mjs | PASS / PASS | PASS: Both modes green. |
| tests/nqrooms2_night.test.mjs | PASS / PASS | PASS: Both modes green. |
| tests/nqrooms2_paint.test.mjs | PASS / PASS | PASS: Both modes green. |
| tests/nqrooms2_provenance.test.mjs | RED / RED | base/env: Same historical NQROOMS2 source hash drift on base; new exact-hunk undo passes independently. |
| tests/nqrooms2_stair_shell.test.mjs | PASS / PASS | PASS: Both modes green. |
| tests/nqrooms3_provenance.test.mjs | PASS / PASS | PASS: Both modes green. |
| tests/nqrooms3_rooms.test.mjs | PASS / PASS | PASS: Both modes green. |
| tests/nqtribute1_mounts.test.mjs | PASS / PASS | PASS: Both modes green. |
| tests/nqwall1_stairwell_closed.test.mjs | RED / RED | base/env: Same inherited 16b9d14e collision pin versus actual 93b923d2; wall, soffit and portal ray tests pass. |
| tests/nqwin1_clock.test.mjs | RED / RED | base/env: Only inherited collision hash pin; actual clock opening rays and trim pass. |
| tests/nqwin1_facades.test.mjs | PASS / PASS | PASS: Both modes green. |
| tests/nqwin1_openings.test.mjs | RED / RED | base/env: After room-level light oracle update, only inherited collision hash remains; 4008 rays and removal controls pass. |
| tests/nqwin2_budget.test.mjs | RED / RED | base/env: Only inherited collision hash; all-tier budgets, shutters, side facades, 4008 rays and negative controls pass. |
| tests/nqwin2_cards.test.mjs | PASS / PASS | PASS: Both modes green. |
| tests/nx142_lm_budget.test.mjs | RED / RED | shared pin: Exact upstream landmark subtotal includes the reduced campus count. |
| tests/nx20_hermetic_inputs.test.mjs | RED / RED | base/env: Same Mac floating-point last-bit differences in unchanged G5b legacy geometry fixture. |
| tests/nx86_mackit_negative_fixture.test.mjs | RED / RED | base/env: Linux prctl/subreaper fixture is unavailable on Darwin, also on base. |
| tests/pages/build_pages.test.mjs | RED / RED | base/env: Same portrait asset byte-size pin and 240-second build-test timeout on base; final authorized dry-run package succeeds. |
| tests/pages/cifix112_registered_school_oracles.test.mjs | RED / RED | base/env: Same unchanged tools/build_pages.mjs historical hash pin on base. |
| tests/pages/rgclean3b_slice.test.mjs | RED / RED | base/env: Same unchanged tools/build_pages.mjs historical hash pin on base. |
| tests/staircam1_provenance.test.mjs | RED / RED | base/env: Same inherited NQEND1 reviewed-hunk mismatch on base; camera/main sources are unchanged. |
| tests/trong1_drum.test.mjs | PASS / PASS | PASS: Both modes green. |
| tests/v2/nx07_migration_scope.test.mjs | RED / RED | base/env: Linux /proc and prctl supervisor is unavailable on Darwin, also on base. |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | RED / RED | base/env: Same Darwin supervisor/startup fixture failures on base. |

### Selector

The unscoped runtime graph selected 755/2279 files. The task explicitly forbids that long selector/full-suite run, so the executed selector was scoped to the named/direct-reference files: `timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 3ccafb054ab0d186c07e144c8a522bf6812123b1 --files-from E/direct-tests.txt --run --test-timeout 240000`. It selected 136/2281 files (full=no); one Darwin quarantine left 135 executed files. The final direct reruns above supersede intermediate implementation failures from that selector. Its raw result is retained, not presented as green:

```text
TEST_SELECT pass=1271 fail=66 files=135 ms=812470 skip=18
```

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is the declared macOS /proc environment quarantine. Base/environment failures were reproduced on the pinned detached checkout. Waiting for a Mac test slot was not treated as a failure. SELECTOR_FULL_SKIPPED does not apply: this selection never decided FULL.

## Test oracles updated

Authority for every update below: NQROOMS3 owner decision, 20/11 17:20, requiring one room volume across its windows, one blackboard and night state per room, while preserving budgets. No unrelated assertion or shared numerical/hash pin is weakened.

| File:line | Before | After / reason |
|---|---|---|
| tests/nqrooms2_interiors.test.mjs:26 | At least 10 triangles per opening pocket | Shared classroom range has at least 14; other shared rooms at least 4, with real secondary-facade masonry/apertures. Ranges and lighting must match the owning room. |
| tests/nqrooms2_interiors.test.mjs:68 | Each ray must hit its individual opaque backing | Ray must hit shared room artwork, actual host boundary masonry, or a real opposite aperture of that same room. Three camera offsets and depth parallax remain mandatory. |
| tests/nqwin1_openings.test.mjs:51 | 40-60 percent of windows lit independently | 40-60 percent of rooms lit; every glazed opening must match its room. Closed shutters have no exposed room emission. |
| tests/nqcampus_geometry.test.mjs:44 | L1 has six underside triangles in a separate fan mesh | L1 aliases P11; six room-space fans and actual authored fan-blade ink remain. Removes the duplicate board/furniture representation. |
| tests/nqcampus_geometry.test.mjs:59 | Only one exact authored canvas drawImage copy allowed | Also permit the exact room-canvas emission copy; external images and arbitrary drawImage calls remain forbidden. |
| tests/nq/nqgate1.test.mjs:107 | Only the old authored canvas copy allowed | Require exactly one new room-canvas copy as well; retain rejection of all other copies/external images. |
| tests/d6core1_provenance.test.mjs:32 | D6 undo directly hashes current source | First undo only exact NQROOMS3 hunks; all historical byte/hash assertions remain. |
| tests/nqrooms2_provenance.test.mjs:17 | D6/NQROOMS2 undo directly reads current source | Compose exact NQROOMS3 undo first; do not repin inherited baseline drift. |
| tests/nqend1_oracles.mjs:8 | D6/NQROOMS2/NQEND1 undo chain | Compose exact NQROOMS3 undo first, preserving every unrelated source byte. |

## Incidental

`tests/e10_hermetic_census.test.mjs:16`: one allow-list row for the new bounded, offline Git provenance test. No census assertion logic changes. This is the only incidental registry edit.

## Commits and handoff

```text
f7faef107 NQROOMS3: gom nội thất theo thể tích phòng qua các ô cửa
5d3c33b79 NQROOMS3: khớp lớp chiếu với biên phòng và bục giảng
3df039d0e NQROOMS3: kiểm chứng bảng phòng, chung phép chiếu và hoàn tác từng hunk
9effa3d63 NQROOMS3: giữ ô thang cạnh phòng y tế và kiểm quạt trong atlas chung
c172d71c0 NQROOMS3: phân loại nhà thể chất và phòng họp theo thông tin chủ trường
a29244e13 NQROOMS3: giữ liên tục nội thất qua các mặt cửa sổ của cùng phòng
74fe54aaf NQROOMS3: không phát sáng phòng riêng sau cửa chớp đóng
f9d28a89e NQROOMS3: kiểm ánh sáng theo phòng và giữ nhịp khóa GPU khi đo
f4ddc2de1 NQROOMS3: hoàn tất bộ ảnh so sánh các loại phòng
```

The tested runtime is immutable in the final package; later test/report commits do not alter it. `beforeNQROOMS3(source,file)` is exported from `tools/qa/nqrooms3/oracles.mjs`, with exact reviewed hunks and pinned hashes in source_hunks.json. Shared integration should use the delta note instead of changing shared pins in this job.

## NOT DONE / limits

- Exact toilet, teacher waiting room, lab and tradition-room subdivisions are not specified by the supplied opening map. No invented room coordinates or labels are shipped. J2 hall and existing service/office assignments remain documented approximations; Khu B/P33-P46 is outside the supplied lot.
- The representation is atlas ink on shared room-space planes, not full navigable furniture geometry. Existing enterable cells, collision and campus architecture are unchanged.
- The full suite and the 755-file unscoped selector are intentionally not run under the task prohibition. Inherited base/environment and explicitly exempt shared totals/hashes remain red and are recorded above.

STATUS: GO
