# ROADCLEAR2 report — item A (paving on carriageways), finished after the interrupted job

Worktree/branch: ROADCLEAR2 / mac/ROADCLEAR2. Base: 7c480818545901bafb7939fe1bcbb3cfebddc8cd (ROADCLEAR1 head). No push, deploy, production access. js/main.js = 1798 lines, untouched. E/ not committed.

Commits: `25d74799e` (original job: clipper + sidewalks, park plazas, lake promenade, authored yards), `33baafdc8` (WIP save of its tools), `141ee3bf0` (this continuation: quay coping + parterre flower dots, classified numeric gate), plus the report commit. `141ee3bf0` is the commit that carries item A as far as it goes.

## Rule
`road_clearance.createCarriagewayClipper` indexes the rendered roadnet asphalt/concrete triangles (aSurf layer <= 1; pedestrian-paved ways are not carriageway). Registered paving producers are clipped against those triangles in a -0.5 ... +0.8 m height window with full attribute interpolation; roadnet sidewalks and the lake promenade get a closing kerb face down to the asphalt on newly exposed edges. No overlay, no id deletion, no change to roadnet topology, markings, colliders or `surfaceAt` (walk height unchanged). Producers hooked: roadnet sidewalks, `garden_lawn` stone plazas, lake promenade, general-compound yard/joint/drive/patch, and — new in `141ee3bf0` — `riverbank_cap` (quay coping crossing streets at ground-level bridge mouths, 14 cm proud of the asphalt) and `parterre_r4_flowers` (dots coplanar with the asphalt).

## Counts (0.15 m raster, connected patch > 0.05 m², whole built city; tier 1 and tier 3 give the same patch counts)
| Producer (mesh) | Class | Base patches / m² | HEAD patches / m² |
| --- | --- | ---: | ---: |
| roadnet sidewalks `sidewalk_*` | paving | 274 / 2180.68 | 0 / 0 |
| stone park plazas `garden_lawn` | paving | 6 / 1218.13 | 0 / 0 |
| authored yards `general_*_yard/joint/patch/drive` | apron | 39 / 383.63 | 0 / 0 |
| quay coping `riverbank_cap` | quay | 7 / 111.46 | 0 / 0 |
| parterre flower dots `parterre_r4_flowers` | detail | 3 / 17.68 | 0 / 0 |
| `centralstrip_paving` | paving | 2 / 7.00 | 0 / 0 |
| `lake_promenade` | paving | 12 / 1.62 | 0 / 0 |
| **landmark aprons `lmp_svd_lachtray_*`, `lmp_hoanbien_flat`** | apron — **NOT FIXED** | 8 / 19.98 (T1 19.91) | 8 / 19.98 |
| building bases / objects: `general_*_plinth` 2/46.26, `centralstrip_stucco` 4/7.54, `fab_main_*` 6/5.44, `general_*_bed` 1/4.14, `riverbank_plinth` 2/2.02 | item B (footprint/collider) — not done | 15 / 65.41 | 15 / 65.41 |
| `rails` | legit rail | 90 / 340.51 | unchanged |
| `median_block` (MEDIANS map data) | legit median | 28 / 200.74 | unchanged |
| `lqd_median_curb` + `lqd_median_hedge` (designed dual-carriageway median) | legit median | 136 / 338.24 | unchanged |
| `hvt_island_hedge` | legit island | 4 / 0.45 | unchanged |
| **All candidates** | | **624 / 4885.5** | **281 / 965.3** |

Paving-class offenders: base 351 patches / 3,940.2 m² -> HEAD 8 patches / 19.98 m² (both tiers). The acceptance number (0) is NOT reached: the 8 remaining patches are landmark aprons built by the asynchronous landmark pipeline (js/lm/index.js, hash-pinned, flushes after `releaseClearance`); hooking them needs the clipper kept alive and a pinned-file provenance change — not done in the time box.
The two medians authored in world.js (`lqd_median_*`) are not defined by the road model itself; they are classified legit because they are the designed kerb+hedge median of a dual carriageway whose two ribbons merge into one asphalt band — a reviewer may disagree.

## Regressions checked
- Area ledger (`tools/qa/roadclear/roadclear2_area.mjs`, T3, base -> HEAD upward area): sidewalks -2,228.5 m²; plazas -4,513.6 m² (1,218 m² of it was visible, the rest was already buried under asphalt); lake promenade -27.2; yards -384.0; quay coping -111.7; parterre -96.1. Nothing is removed outside rendered road triangles (by construction of the clipper).
- Pedestrian-paved ways (road layer > 1) are not clipped (unit test in `roadclear2_clipping`).
- Walk height/collision: no collider or `surfaceAt` change; `hvt1_gate_clearance`, `hvt1_bridge_clearance`, `thcsnq1_world`, `gfxn3_props_identity`, `centralstrip*` regressions green.
- `tools/waterbfs.mjs` clean (all destinations reachable). `tools/diag.mjs` on the packaged build under gpulock: "TẤT CẢ THỰC THỂ OK — 0 lỗi JS", tier 3, Apple Metal.
- Not measured: the production movement sweep after the change (item B tooling); frame time beyond the capture receipts (max median 16.7 ms / p95 16.8 ms before and after, both tiers).

## Tests (one file at a time; tier 3 plain + preload unless noted)
Green: `roadclear2_surfaces` (T1+T3, plain+preload; 7/7), `roadclear2_clipping`, `roadclear2_provenance`, `roadclear1_surfaces` (+T1 plain), `roadclear1_provenance`, `hvt1_gate_clearance`, `hvt1_bridge_clearance`, `hvt1_turnaround`, `hvt1_world_provenance`, `hvt1_tree_provenance`, `hvt1_props_provenance`, `centralstrip_geometry`, `centralstripf_regression`, `centralstripffu_regression`, `centralstripffufu_regression`, `thcsnq1_world` (+T1 plain), `thcsnq1_provenance`, `gfxn3_props_identity` (+T1 plain), `streetbake2_sources`, `kehoe_paving`, `repo_hygiene_evidence`.
`roadclear2_surfaces` on the base (base modules replayed with `roadclear2_base_register.mjs`): 6 of 7 red on T1 and T3, plain and preload (all six zero-groups).
Red, identical on base (same failing tests and same assertion text in the base checkout, both modes) — base/env: `centralstrip_integration` and `park1_world`.
These gates ran without the Mac `mac_compat.mjs` node preload (CPU only); captures and diag ran with it. `test_select` was not run.

## Proof
Packaged build of `141ee3bf0` (`E/dist`, fake wrangler exit 2 as expected). Captures on Apple Metal through gpulock, tier 3 and qaTier=1, 36 frames each (13 places of the original job + owner crossing + 4 new quay/parterre places, day and night), 0 page errors in all four receipts. Before frames: base package `7c4808185`.
Sheets: `~/hp-world-work/jobs-out/ROAD_SHARED/ROADCLEAR2-final-tier{3,1}-sheet{1..5}.jpg` (each < 0.6 MB); frames in `ROADCLEAR2-final-after-t{3,1}`, `ROADCLEAR2-final-before-t{3,1}`, `ROADCLEAR2-before-t{3,1}-street`.
What the sheets show (inspected by eye: tier-3 sheets 1, 3, 5 and tier-1 sheet 5): a03 the lawn-coloured slab covering half the street is gone; a04 the pale yard slab across the alley is gone; a09, a10, a12 the tiled sidewalk slabs lying on the asphalt are gone; b03 the grey quay coping band across the road at the bridge mouth is gone on both tiers; kerbs along the cut edges are present. Still visible: at a09 and a12 a thin pale sliver remains in the middle of the road (sidewalk lying in a gap between road ribbons — no asphalt triangle under it, so the gate does not count it); at b01 a flush thin grey line remains across the road where the coping was; at b04 the parterre lawn still runs under shop buildings (not a carriageway; pre-existing) and the before/after difference is barely visible from that camera. Tier-3 sheets 2 and 4 and tier-1 sheets 1–4 were not inspected by eye.

## NOT DONE
- Item A remainder: 8 landmark-apron patches (about 20 m²) at Lạch Tray stadium and the Hoàn Biên lake; sidewalk slivers in roadnet gaps (a09, a12) that the triangle-based gate cannot see.
- Item B entirely (blocked vehicle steps, collider attribution, prop moves, footprint trimming incl. the 15 building-base/object patches above) and item C (ride).
- `test_select --run`.

STATUS: NO-GO: A còn 8 mảng nền địa danh ≈ 20 m² (SVĐ Lạch Tray, Hoàn Biên) và vài mảnh vỉa hè trong khe roadnet; 343/351 mảng mặt lát (3.920 m²) đã sạch ở cả hai tier; B và C chưa làm
