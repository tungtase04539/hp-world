# ROADCLEAR1 report

**Partial delivery; the city-wide zero-offender / zero-blocked-step gate is not met.** The completed changes remove erroneous night-park posts/strips and the sidewalk wedge at both city-side HVT ramp mouths. This report does not certify every road, landmark, collider or sidewalk.

## Scope and source

- Worktree/branch: ROADCLEAR1 / mac/ROADCLEAR1. Pinned base: 32ef7417e4f04e4e05337fb98557b674cb937056. No noibo comparison, push, release, deployment, production access or child agents.
- Commits: 46374fb50 Khai báo đầu vào bake và hoàn thiện công cụ đối chứng; 0841a2163 Giữ ánh sáng hợp lệ và bổ sung bằng chứng đối chứng dọn đường; 7cb1ed943 Dọn đèn công viên khỏi lòng đường và cắt vỉa hè chồng dốc cầu. Report generated at HEAD 46374fb50c33818aaf5f14cd84d80ed336e84954; packaged version: {"sha":"46374fb50c33818aaf5f14cd84d80ed336e84954","date":"2026-11-19T15:32:30Z"}.
- js/main.js remains 1798 lines. No edits to mapdata, schools/campus, CSS, protocol or server. E/ is ignored and not committed.

## Completed rules

1. night_parks formerly trusted axis-aligned GARDENS rectangles which cross real streets. Before emission, each physical post and decorative strip now tests its entire scaled footprint against the production road query and HVT bridge envelope, including the middle of long bars and a 0.12 m setback. Invalid park decoration is dropped; valid instances retain their matrices/order. These decorative fixtures belong in parks, so they are not moved into arbitrary sidewalk slots. No manual ID deletion.
2. A removed post loses its own light pool. Lighting from valid trees/posts may legitimately illuminate asphalt; its placement matrices and colors are preserved byte-for-byte. The original PARK1 static triangle ledger still passes without a count repin. This supersedes the first, overly broad candidate which removed all road-overlapping pools.
3. bridge_clearance exposes candidates from its existing spatial index. clipBridgePaving subtracts each height-aware bridge prism from roadnet sidewalk triangles, interpolating all position/normal/UV/material attributes and retaining sidewalks beneath high decks. It clips surfaces, not whole tiles. The two world hooks operate before mesh emission. Deck asphalt, lane markings, existing bridge edge/parapet geometry, traffic graph, colliders and movement functions are unchanged. There is no covering overlay or z-fighting patch. Ground-only paving intersections and other authored plaza surfaces remain outside this completed fix.

## Numeric regression: completed producers

Independent probes use the actual emitted geometry and production road queries. Paving is rasterised at ≤0.15 m, with >0.15 m horizontal penetration and 1 mm tolerance at the buried height-cut boundary. The new test self-loads register as its first statement.

| Tier | Physical night instances before → after | Physical night road overlaps before → after | HVT sidewalk triangles overlapping ramps before → after |
| --- | ---: | ---: | ---: |
| 1 | 368 → 278 | 89 → 0 | 20 → 0 |
| 3 | 592 → 460 | 129 → 0 | 20 → 0 |

Three new behavioral assertions pass in plain and preloaded mode on both tiers: physical footprint clearance, ramp paving clearance, and exact preservation of valid tree lighting / removal of orphan pools. Both defect assertions fail on the actual pinned-base checkout in both modes and tiers (4/4 runs recorded; see base-checkout-regressions.json). The source provenance test also passes in both modes.

At tier 3, 153 instances are removed: 52 posts, 80 strips, 21 orphan pools; 0 moved. Of the 132 physical removals, 129 intersect the road and three violate the additional setback. Every other audited tree/prop footprint record is unchanged, including its publication order (SHA-256 22d10fc54c98a554bb321fae4d3f9e3302d016c74c423689046664b740be0e21).

These are named park areas, not administrative district totals; district-wide classification is NOT DONE.

| Park area | Moved | Posts removed | Strips removed | Orphan pools removed |
| --- | ---: | ---: | ---: | ---: |
| An Biên | 0 | 7 | 8 | 0 |
| Nguyễn Văn Trỗi | 0 | 6 | 12 | 0 |
| Nguyễn Bỉnh Khiêm | 0 | 10 | 16 | 4 |
| Nguyễn Du | 0 | 17 | 25 | 9 |
| Kim Đồng | 0 | 10 | 16 | 7 |
| Tố Hữu | 0 | 2 | 3 | 1 |

## City inventory and movement: incomplete acceptance coverage

The first pre-change census and movement sweep are saved in inventory-before.json.gz. The expanded night-light census replays the immutable pinned base and is saved in inventory-before-expanded.json.gz, with offenders-before.svg. The final counterpart is inventory-after.json.gz and offenders-after.svg in /Users/macstudio/hp-world-work/jobs-out/ROADCLEAR1. Full footprints, mesh names, sample coordinates and nearby colliders are retained in the JSON.

The table below is a **tier-3 screening census**, not a count of certified defects: it covers ordinary trees and near-LOD prop instances, plus night decoration. Trees use 0.45/0.55 m trunk-disc approximations; prop footprints come from the existing geometry helper. It does not yet subtract legitimate parking bays/medians, classify every landmark/building mesh, distinguish crossings, validate 1.2 m walking corridors, apply every green shader deformation, or prove >0.10 m kerb penetration. “No road hit” does not mean OK. Light pools/banners may overlap a road without being physical obstacles. ON A CROSSING and WALK WIDTH <1.2 m are **UNMEASURED**, not zero.

| Kind | Centre on carriageway before → after | Kerb-overlap candidates before → after | No road hit before → after |
| --- | ---: | ---: | ---: |
| tree:1 | 2 → 2 | 52 → 52 | 1369 → 1369 |
| tree:0 | 5 → 5 | 80 → 80 | 1342 → 1342 |
| tree:5 | 0 → 0 | 10 → 10 | 343 → 343 |
| tree:4 | 0 → 0 | 7 → 7 | 327 → 327 |
| tree:8 | 0 → 0 | 5 → 5 | 180 → 180 |
| tree:12 | 0 → 0 | 16 → 16 | 524 → 524 |
| tree:9 | 0 → 0 | 13 → 13 | 332 → 332 |
| tree:3 | 0 → 0 | 57 → 57 | 907 → 907 |
| tree:2 | 0 → 0 | 59 → 59 | 779 → 779 |
| tree:18 | 0 → 0 | 19 → 19 | 496 → 496 |
| tree:10 | 0 → 0 | 9 → 9 | 314 → 314 |
| tree:19 | 1 → 1 | 7 → 7 | 287 → 287 |
| tree:14 | 0 → 0 | 0 → 0 | 6 → 6 |
| tree:16 | 0 → 0 | 0 → 0 | 152 → 152 |
| tree:6 | 0 → 0 | 28 → 28 | 482 → 482 |
| tree:17 | 0 → 0 | 2 → 2 | 139 → 139 |
| tree:11 | 0 → 0 | 0 → 0 | 7 → 7 |
| tree:15 | 0 → 0 | 0 → 0 | 1 → 1 |
| tree:7 | 0 → 0 | 3 → 3 | 118 → 118 |
| tree:13 | 0 → 0 | 2 → 2 | 4 → 4 |
| night_parks_posts_0:0 | 50 → 0 | 1 → 0 | 249 → 248 |
| night_parks_edges_0:0 | 50 → 0 | 28 → 0 | 214 → 212 |
| night_parks_wash_0:0 | 19 → 0 | 30 → 28 | 166 → 166 |
| night_parks_wash_1:0 | 0 → 0 | 29 → 29 | 0 → 0 |
| props_bike_scooter:0 | 0 → 0 | 348 → 348 | 3454 → 3454 |
| props_bike_underbone:0 | 0 → 0 | 1244 → 1244 | 5566 → 5566 |
| props_bike_bigscooter:0 | 0 → 0 | 588 → 588 | 1440 → 1440 |
| props_car_sedan:0 | 568 → 568 | 3 → 3 | 11 → 11 |
| props_car_suv:0 | 248 → 248 | 2 → 2 | 8 → 8 |
| props_car_mpv:0 | 141 → 141 | 0 → 0 | 9 → 9 |
| props_car_hatch:0 | 489 → 489 | 0 → 0 | 5 → 5 |
| props_car_truck:0 | 124 → 124 | 0 → 0 | 0 → 0 |
| props_car_van:0 | 157 → 157 | 8 → 8 | 0 → 0 |
| props_cars_covered:0 | 9 → 9 | 0 → 0 | 0 → 0 |
| props_bike_cov:0 | 0 → 0 | 57 → 57 | 272 → 272 |
| props_furniture:0 | 0 → 0 | 0 → 0 | 663 → 663 |
| props_furniture:1 | 0 → 0 | 0 → 0 | 720 → 720 |
| props_furniture:2 | 0 → 0 | 0 → 0 | 125 → 125 |
| props_furniture:3 | 0 → 0 | 0 → 0 | 888 → 888 |
| props_furniture:4 | 0 → 0 | 0 → 0 | 34 → 34 |
| props_furniture2:3 | 0 → 0 | 0 → 0 | 34 → 34 |
| props_clutter:0 | 0 → 0 | 0 → 0 | 1219 → 1219 |
| props_clutter:1 | 0 → 0 | 0 → 0 | 728 → 728 |
| props_clutter:2 | 0 → 0 | 0 → 0 | 316 → 316 |
| props_clutter:3 | 0 → 0 | 0 → 0 | 9 → 9 |
| props_clutter:4 | 0 → 0 | 0 → 0 | 114 → 114 |
| props_clutter:5 | 0 → 0 | 0 → 0 | 77 → 77 |
| props_market_over:0 | 0 → 0 | 0 → 0 | 1412 → 1412 |
| props_market_over:1 | 0 → 0 | 0 → 0 | 277 → 277 |
| props_market_over:4 | 0 → 0 | 0 → 0 | 263 → 263 |
| props_market_ground:0 | 0 → 0 | 0 → 0 | 830 → 830 |
| props_market_ground:1 | 0 → 0 | 0 → 0 | 1071 → 1071 |
| props_market_ground2:2 | 0 → 0 | 0 → 0 | 595 → 595 |
| props_market_ground2:3 | 0 → 0 | 0 → 0 | 1584 → 1584 |
| props_market_ground2:0 | 0 → 0 | 0 → 0 | 330 → 330 |
| props_market_ground2:1 | 0 → 0 | 0 → 0 | 497 → 497 |
| props_spill:1 | 0 → 0 | 0 → 0 | 18 → 18 |
| props_spill:5 | 0 → 0 | 0 → 0 | 15 → 15 |
| props_spill:0 | 0 → 0 | 0 → 0 | 62 → 62 |
| props_spill:3 | 0 → 0 | 0 → 0 | 32 → 32 |
| props_spill:4 | 0 → 0 | 0 → 0 | 16 → 16 |
| props_spill:6 | 0 → 0 | 0 → 0 | 320 → 320 |
| props_green:0 | 0 → 0 | 4 → 4 | 3773 → 3773 |
| props_vines:0 | 0 → 0 | 4 → 4 | 216 → 216 |
| props_banners:0 | 19 → 19 | 0 → 0 | 0 → 0 |
| props_gates:0 | 5 → 5 | 0 → 0 | 0 → 0 |
| props_aframes:0 | 0 → 0 | 0 → 0 | 278 → 278 |

The production tryMove/resolveAll functions were extracted unchanged from main.js and exercised in the real tier-3 offline world fixture, both directions, radius 0.45/0.8/1.25 m. Coverage is the 1750 m core, ground street lane half-width centres and both sidewalk centrelines, 2 m station spacing / 0.4 m steps. This is **not yet every lane of every multi-lane street**, and the fixture explicitly has NQ/v2 off. A tier-1 city movement sweep is NOT DONE. Block attribution currently identifies nearby circle colliders; footprint/landmark and guard attribution is incomplete.

| Mode | Blocked/deflected before | After | After with nearby circle collider |
| --- | ---: | ---: | ---: |
| Walk, r=0.45 | 11708 | 11708 | 8540 |
| Motorbike, r=0.8 | 2710 | 2710 | 2580 |
| Car, r=1.25 | 5904 | 5904 | 5778 |
| Total / 452128 steps | 20322 | 20322 | 16898 |

The complete movement result is byte-identical before/after (true; SHA-256 8563c4f012cd9df1f05a96aa78775d97a07240d95c1cd97cc8132ed08182cafe). Broad collider deletion would also erase real walls/rails without a mesh-owner mapping, so it is not included. The existing HVT production movement sweep remains green; no city-wide zero is inferred from it.

## Packaged real-GPU evidence

Dry runs used HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false node tools/deploy_pages.mjs --project phocang --commit HEAD --dry-run --out E/dist. The base package uses the explicit pinned SHA. The deliberate false wrangler command causes exit 2 after successfully producing the dist; no credentials are read and no deployment runs. Final package: 4642 files, 1374.2 MB. All game captures use gpulock and native Apple M5 Ultra / ANGLE Metal, ephemeral local HTTP ports, server=off and blocked external requests.

T3 PC and mobile/touch qaTier=1 use 1280×720 captures. Four comparison sheets, each <0.5 MB, are in ROAD_SHARED. These are contact sheets of actual captures, not generated game imagery. Twelve surveyed locations are shown; they are not certified as the city's twelve worst locations because the global inventory is incomplete. The HVT city-side ramp mouth is first; it and the central-strip crossing have both day and night views.

| # | View | Target x,z | Tier-3 pair (tier-1 pairs use the same basename) |
| --- | --- | --- | --- |
| 1 | hvt_east_night | 49.0, -940.0 | [before](/Users/macstudio/hp-world-work/jobs-out/ROAD_SHARED/ROADCLEAR1-before-t3-survey/hvt_east_night.jpg) / [after](/Users/macstudio/hp-world-work/jobs-out/ROAD_SHARED/ROADCLEAR1-after-t3-survey/hvt_east_night.jpg) |
| 2 | hvt_west_night | -170.0, -936.0 | [before](/Users/macstudio/hp-world-work/jobs-out/ROAD_SHARED/ROADCLEAR1-before-t3-survey/hvt_west_night.jpg) / [after](/Users/macstudio/hp-world-work/jobs-out/ROAD_SHARED/ROADCLEAR1-after-t3-survey/hvt_west_night.jpg) |
| 3 | central_crossing_night | 485.5, -234.0 | [before](/Users/macstudio/hp-world-work/jobs-out/ROAD_SHARED/ROADCLEAR1-before-t3-survey/central_crossing_night.jpg) / [after](/Users/macstudio/hp-world-work/jobs-out/ROAD_SHARED/ROADCLEAR1-after-t3-survey/central_crossing_night.jpg) |
| 4 | anbien_west_night | -170.0, 108.5 | [before](/Users/macstudio/hp-world-work/jobs-out/ROAD_SHARED/ROADCLEAR1-before-t3-survey/anbien_west_night.jpg) / [after](/Users/macstudio/hp-world-work/jobs-out/ROAD_SHARED/ROADCLEAR1-after-t3-survey/anbien_west_night.jpg) |
| 5 | anbien_east_night | -86.0, 175.5 | [before](/Users/macstudio/hp-world-work/jobs-out/ROAD_SHARED/ROADCLEAR1-before-t3-survey/anbien_east_night.jpg) / [after](/Users/macstudio/hp-world-work/jobs-out/ROAD_SHARED/ROADCLEAR1-after-t3-survey/anbien_east_night.jpg) |
| 6 | nvt_north_night | 124.5, 24.0 | [before](/Users/macstudio/hp-world-work/jobs-out/ROAD_SHARED/ROADCLEAR1-before-t3-survey/nvt_north_night.jpg) / [after](/Users/macstudio/hp-world-work/jobs-out/ROAD_SHARED/ROADCLEAR1-after-t3-survey/nvt_north_night.jpg) |
| 7 | nvt_south_night | 135.5, 116.0 | [before](/Users/macstudio/hp-world-work/jobs-out/ROAD_SHARED/ROADCLEAR1-before-t3-survey/nvt_south_night.jpg) / [after](/Users/macstudio/hp-world-work/jobs-out/ROAD_SHARED/ROADCLEAR1-after-t3-survey/nvt_south_night.jpg) |
| 8 | nbk_north_night | 325.0, -89.0 | [before](/Users/macstudio/hp-world-work/jobs-out/ROAD_SHARED/ROADCLEAR1-before-t3-survey/nbk_north_night.jpg) / [after](/Users/macstudio/hp-world-work/jobs-out/ROAD_SHARED/ROADCLEAR1-after-t3-survey/nbk_north_night.jpg) |
| 9 | nbk_south_night | 290.0, 39.0 | [before](/Users/macstudio/hp-world-work/jobs-out/ROAD_SHARED/ROADCLEAR1-before-t3-survey/nbk_south_night.jpg) / [after](/Users/macstudio/hp-world-work/jobs-out/ROAD_SHARED/ROADCLEAR1-after-t3-survey/nbk_south_night.jpg) |
| 10 | nguyendu_east_night | 540.5, -76.0 | [before](/Users/macstudio/hp-world-work/jobs-out/ROAD_SHARED/ROADCLEAR1-before-t3-survey/nguyendu_east_night.jpg) / [after](/Users/macstudio/hp-world-work/jobs-out/ROAD_SHARED/ROADCLEAR1-after-t3-survey/nguyendu_east_night.jpg) |
| 11 | kimdong_south_night | 627.5, -241.0 | [before](/Users/macstudio/hp-world-work/jobs-out/ROAD_SHARED/ROADCLEAR1-before-t3-survey/kimdong_south_night.jpg) / [after](/Users/macstudio/hp-world-work/jobs-out/ROAD_SHARED/ROADCLEAR1-after-t3-survey/kimdong_south_night.jpg) |
| 12 | kimdong_north_night | 638.5, -429.0 | [before](/Users/macstudio/hp-world-work/jobs-out/ROAD_SHARED/ROADCLEAR1-before-t3-survey/kimdong_north_night.jpg) / [after](/Users/macstudio/hp-world-work/jobs-out/ROAD_SHARED/ROADCLEAR1-after-t3-survey/kimdong_north_night.jpg) |

| Tier | Package | Frames | Page/console errors | Largest median frame interval, ms | Largest p95, ms |
| --- | --- | ---: | ---: | ---: | ---: |
| 3 | before | 14 | 0 | 16.7 | 16.8 |
| 3 | after | 14 | 0 | 16.7 | 16.8 |
| 1 | before | 14 | 0 | 16.7 | 16.8 |
| 1 | after | 14 | 0 | 16.7 | 16.8 |

These are short, capped frame-cadence observations, not an uncapped GPU benchmark. No cadence regression is observed at the captured views. The continuous real-input motorbike route through four main streets is **NOT DONE**; still camera captures do not substitute for it. PROMO_SHARED/ROAD_NOTE.txt received the first owner-ramp pair at 22:04:42 +07 (first saved census log: 21:57:33 +07); a final note supersedes the earlier lighting counts.

## Traffic and diagnostics

- Existing traffic_jam_metrics ran a 16-bubble survey, then the twenty junctions with the highest observed physical crossing counts, for three simulated minutes each on base and branch. All twenty have 0 vehicle overlap and 0 wrong-way samples. Non-timing results are identical: true. Only wallS and fleet.ms are excluded from equality. The existing absolute jam acceptance still fails identically on base (42 findings); this is a regression comparison, not certification of long-run traffic flow. Full results and the selection definition are in traffic-top20-*.json.
- tools/diag.mjs on the final local packaged branch: all entity/vehicle/traffic checks clean, native Metal, 0 JS errors (diag-final.log).
- tools/waterbfs.mjs: all five destinations reachable; water_debug.png in the external results folder.

## Tests

All 24 changed JavaScript/ESM files pass node --input-type=module --check through stdin. git diff --check is clean; a byte-prefix comparison confirms KNOWLEDGE.md is append-only. See final-source-check.json.

Required gates were run one file at a time, plain and preloaded. Final reruns cover the narrowed lighting filter and the PARK1 preservation ledger.

| File | Plain T3 | Preloaded T3 |
| --- | --- | --- |
| tests/roadclear1_surfaces.test.mjs | PASS | PASS |
| tests/roadclear1_provenance.test.mjs | PASS | PASS |
| tests/hvt1_gate_clearance.test.mjs | PASS | PASS |
| tests/hvt1_bridge_clearance.test.mjs | PASS | PASS |
| tests/hvt1_turnaround.test.mjs | PASS | PASS |
| tests/hvt1_world_provenance.test.mjs | PASS | PASS |
| tests/hvt1_tree_provenance.test.mjs | PASS | PASS |
| tests/hvt1_props_provenance.test.mjs | PASS | PASS |
| tests/centralstrip_geometry.test.mjs | PASS | PASS |
| tests/centralstrip_integration.test.mjs | RED (see classification) | RED (see classification) |
| tests/centralstripf_regression.test.mjs | PASS | PASS |
| tests/centralstripffu_regression.test.mjs | PASS | PASS |
| tests/centralstripffufu_regression.test.mjs | PASS | PASS |
| tests/park1_world.test.mjs | RED (see classification) | RED (see classification) |
| tests/thcsnq1_world.test.mjs | PASS | PASS |
| tests/thcsnq1_provenance.test.mjs | PASS | PASS |
| tests/gfxn3_props_identity.test.mjs | PASS | PASS |
| tests/kehoe_paving.test.mjs | PASS | PASS |
| tests/gfx_xb4c_sources.test.mjs | PASS | PASS |

The direct-reference search found 104 test files. After reusing the named gates above, it completed 186 additional file/mode runs (16 red; every red is immediately replayed on the actual pinned base in the same mode). See reference-gates/results.json and its individual logs for assertions, missing fixture details and base comparison. Legacy plain-mode module-resolution failures also reproduce on the base. build_pages hits the same old asset-size assertion and/or the five-minute per-file deadline; this bounded run is not reported as a pass. These checks supplement the named gates and the transitive selector; they do not run the full suite.

The final dependency plan selects 879 files, full=false. The eleven files added relative to the earlier saved 868-file plan were also run separately in both modes (22 file/mode runs, 1 red); this conservatively covers the delta from the running 873-file selector. All eleven pass in their selector-normal mode; the extra plain-mode gfx_bench check fails identically on the base because it requires the preload. See delta-gates-results.json. The incidental source-registry correction and final provenance assertion are included in those reruns.

centralstrip_integration is also red on the pinned base (old per-frame updater/whole-scene oracle). park1_world is red on the base's unrelated js/lm/kit.js hash; its PARK1 triangle/call provenance assertions pass on the final branch. No unrelated oracle is weakened. Full logs are under E/roadclear-tests, copied with the handoff evidence. Base classification propagates through child tier fixtures and is also backed by a real detached base checkout.

The required Mac selector uses the pinned base, a 5400-second timeout and its Mac-wide test slot. Waiting is not a failure reason. The full suite was not requested or run. Selected legacy browser tests run headless as selected; their rendering mode is not used as hardware proof.

The original CLI reached its outer 90-minute timeout during server/test/nx112_u18_cohort.test.js; it did not emit a completed aggregate line. Its first four groups finished, and 138 earlier server files completed before that interrupted file. The saved process argv verifies the original server selection. A separate 10800-second invocation resumes the 119-file suffix from the interrupted file, using the same installed selector runTests, quarantine, serial configuration and Mac-wide slot manager. The one later-added server file was already green in the delta runs. The TEST_SELECT aggregate below belongs to this resumed suffix, not to a fictitious uninterrupted whole run. Original and resumed logs, selection, status and the small resume wrapper are included in the handoff.

The inherited I1e Linux /proc cleanup failed identically on base and branch and left its own interval fixtures running. Cleanup receipts record creation time, current descendant chain to this session and cwd inside this worktree for each of 12 literal PIDs before SIGTERM. Those fixture-cleanup signals targeted neither a selector/test runner nor any process from another job; the I1e assertions and source stayed unchanged. The original selector's later outer timeout is recorded separately above.

```text
TEST_SELECT_INFO base=32ef7417e4f04e4e05337fb98557b674cb937056 changed=13 selected=873/2206 full=no graph_ms=1027 parsed=6032 reparsed=3
TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs (tools/qa/gfx/xb10_watchdog.mjs đọc /proc (macOS không có) ⇒ không giết con 'node -e while(true) {}' detached; 6 bản làm load Mac 115 lúc 22:50 13/11 (§8e #111), fixed by WDMAC) — base/env, laptop CI chạy lại trên Linux
TEST_SELECT pass=1211 fail=14 files=119 ms=1055374 skip=3
```

Selected-test base replays:

| File | Base result | Classification |
| --- | --- | --- |
| tests/centralstrip_integration.test.mjs | RED on base | base: old updater-count assertion is 19 versus 18 at both tiers; unchanged failure. |
| tests/park1_world.test.mjs | RED on base | base: unchanged js/lm/kit.js hash mismatch; final branch PARK1 geometry ledger remains green. |
| tests/cvhflag1_runtime.test.mjs | RED on base | base: historical world-byte oracle and the same four installed landmark ledgers fail; no new landmark changes. |
| tests/e3b_buildings.test.mjs | PASS on base | base/env: sparse worktree lacks unchanged tracked audit/herokit_keep_v1.json; full base passes, identical missing-fixture base replay reproduces ENOENT |
| tests/entry1_release.test.mjs | RED on base | base: exactly one reviewed sign include, 0 versus 1; unchanged assertion. |
| tests/gfx_xb2c_health_world_t1.test.mjs | RED on base | base/env: existing software-renderer cache test times out at the second-load renderer phase (60000 ms). |
| tests/gfx_xb2c_health_world_t3.test.mjs | RED on base | base/env: existing software-renderer cache test times out at the second-load renderer phase (60000 ms). |
| tests/gfx_xb5bsl_slices.test.mjs | RED on base | base: same legacy dispatch-tape hash mismatch. |
| tests/gfx_xb9_mapping.test.mjs | RED on base | base: same thptnq:thptnq:stucco mapping assertion; school files untouched. |
| tests/j13a_allocation.test.mjs | RED on base | base: unchanged board3d source-byte budget exceeds 220 KiB. |
| tests/nx86_mackit_negative_fixture.test.mjs | RED on base | base/env: Linux prctl symbol is unavailable on macOS; same four failures. |
| tests/pubfix1_regressions.test.mjs | PASS on base | Transient runner/git-worktree error in selector. Actual base PASS and final branch PASS in both isolated modes; no source or assertion change. |
| tests/rel2fix1_regression.test.mjs | RED on base | base: same historical authentication/include oracle mismatches; task does not change those files. |
| tests/ring_a_ne.test.mjs | RED on base | base: js/bridges.js pin 947a3507 versus expected ef8c5d11; bridges.js untouched. |
| tests/ring_a_sw.test.mjs | RED on base | base: same js/bridges.js pin mismatch; bridges.js untouched. |
| tests/ring_prep_final_data.test.mjs | PASS on base | Transient runner/git-worktree error in selector. Actual base PASS and final branch PASS in both isolated modes; no source or assertion change. |
| tests/streetbake2_sources.test.mjs | PASS on base | Branch regression fixed: one incidental registry row for the new source. Final plain and preload reruns PASS; no test assertion changed. |
| tests/trong1_drum.test.mjs | RED on base | base: same middle-page atlas hash mismatch at T0/T1/T2/T3; school geometry assertions pass. |
| tests/world1_ridge_dragons.test.mjs | RED on base | base: same Chua Du Hang builder-buffer hash 170ccab5 versus expected c9644952. |
| tests/v2/i1e_activation.test.mjs | RED on base | base/env: /proc enumeration fails on macOS in selector and both direct-reference modes. 12 literal fixture PIDs were checked for creation time, ancestry to this session and cwd inside this worktree before SIGTERM; selectors/test assertions were not terminated or edited. See i1e-owned-cleanup-actions.json. |
| tests/v2/nx07_migration_scope.test.mjs | RED on base | base/env: both migration catch-up fixtures require Linux /proc and prctl(PR_SET_CHILD_SUBREAPER); darwin rejected identically. |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | RED on base | base/env: the same four Linux-owned-supervisor fixture failures on macOS. |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | RED on base | base/env: the same eight before-hook failures requiring the Linux fixture supervisor. |
| tests/pages/cifix127_entry_manifest.test.mjs | RED on base | base: six old exact-include manifest oracle failures; current brand-art includes already differ on the pinned base. |
| tests/pages/nx300_static_pin.test.mjs | RED on base | base: unchanged client asset pin 76247b71 versus expected 9073cf7f. |
| tests/pages/nx83_release_fixture_lifetime.test.mjs | RED on base | base/env: the interruption fixture also fails with kill EPERM on macOS. |
| tests/pages/rgclean3b_slice.test.mjs | RED on base | base: exactly one reviewed sign include, 0 versus 1, unchanged. |
| tests/pages/rgclean3d_slice.test.mjs | RED on base | base: exactly one reviewed sign include, 0 versus 1, unchanged. |
| tests/pages/cifix112_registered_school_oracles.test.mjs | RED on base | base: both nested memory-oracle controls hit the old reviewed-sign include assertion, 0 versus 1. |
| tests/pages/cifix116_cultural_sign_manifest.test.mjs | RED on base | base: all six controls hit the same old reviewed-sign include assertion, 0 versus 1. |
| tests/i18n/nx131_js_scan.test.mjs | RED on base | base: the reviewed inventory-baseline comparison is already false on the pinned base. Changed-source literal findings are byte-identical to base (including all 943 existing world findings); the new source has zero. See i18n-changed-source.json. |
| tests/lm/m2l2_baodai.test.mjs | RED on base | base: the disposable overlay omits current school-sign and post-office label JSON imports; same missing-module failure. |
| tests/nq/nqgate1fufu.test.mjs | RED on base | base: the same old school gate geometry-count assertions fail at all four tiers; no school edits. |
| tests/nq/nqoe_cert.test.mjs | RED on base | base: unchanged nq_hs_female.glb hash 93a262d0 versus expected 15d0c407. |
| tests/nqo/nqoc_build.test.mjs | RED on base | base: unchanged runtime-motion fixture throws remoteSoleMatrices is not defined. |
| server/test/i1a_economy.test.js | RED on base | base/env: unchanged fixture hard-codes /work/i1a-restart-*; mkdtemp fails with ENOENT on this Mac. |
| server/test/i1e_internal.test.js | RED on base | base/env: unchanged cleanup assertion reads /proc/self/task/<pid>/children, absent on macOS; same ENOENT. |
| server/test/m4_settle.test.js | RED on base | base: same unchanged reward-cap assertion, 12000 versus expected 10000; no server/economy edits. |
| server/test/shared_constants_drift.test.js | RED on base | base: the same old source regex cannot locate BUILD_RADIUS in world.js; both modes reproduce on base. Reused the direct-reference base run. |
| server/test/nx140_gateway_seq_fuzz.test.js | RED on base | base/env: both branch failures reproduce on base: minimizedReplay.verified=false at line 18 and child-rss-ceiling/resource-baseline for the seeded case. Base also fails the asynchronous control, which passes on branch. This is not a clean fuzz result. |
| server/test/shuttle_duo.test.js | PASS on base | base/env: midnight-dependent fixture. Actual base and isolated branch pass after midnight (branch plain/preload). Separate Date-only controls on unchanged base reproduce each original assertion value: first at 23:58 +07, second at 23:59 +07; simulated match time crosses the VN day cap. The 23:58 whole-file control has a different later second assertion, retained explicitly in shuttle-midnight-control.json. No test/source edits. |
| server/test/srvimg_image.test.js | RED on base | base: exactly the same three missing HVT1 image-copy inputs: content/traffic/hvt_turnaround.json, js/hvt_turnaround.js and js/lm/cau_hoang_van_thu_turnaround.js. The new road_clearance module is not a missing input. No server or image manifest edit. |
| server/test/talent_core_http.test.js | PASS on base | Intermittent 9-versus-10 XP assertion in the aggregate run. Actual base PASS and isolated final branch PASS in both modes. Cause is not established; no source or assertion change. See isolated-server-reruns.json. |
| server/test/talent_v2_flag.test.js | RED on base | base: same XP assertion, 19 versus expected 20; server/reward source unchanged. |
| server/test/talent_v2_jobs4.test.js | RED on base | base: same six XP/reconciliation assertion failures (including 19 versus 20 and 23 versus 24); server/reward source unchanged. |
| tests/pages/build_pages.test.mjs | RED on base | base: the same unchanged D_portrait_man_ga.webp asset-size assertion (10650 versus 42648); both direct-reference modes also reach the five-minute deadline on branch and base. Bounded red, not PASS. |

## Test oracles updated

- tests/hvt1_oracles.mjs:2 and :26: add the separately proven ROADCLEAR1 undo step before the existing HVT1 undo. Before: HVT1 directly reconstructed the old world source. After: remove exactly the two marked paving-hook additions first, then run the unchanged HVT1 reconstruction. Authority: this task's fifth surface class and required provenance pattern for minimal world-owned generator hooks. tests/roadclear1_provenance.test.mjs recovers the entire base world SHA cb6cc1bdda35eb5ddeee57fcac259d1f8ffac30e92d0c5ead787b42bd4798d0f and rejects missing, duplicated or unrelated edits. Existing HVT1/THCSNQ1 hashes remain unchanged.
- No other existing test assertion, source hash, tree hash or traffic payload pin is changed.

## Incidental

- js/gfx/street_qa/plans.js:117 adds one source-registry row for js/road_clearance.js. The static bake-closure test found the new dependency missing. Authority: the task's CENSUS INCIDENTAL exception (one line; no assertion logic changed). The existing streetbake2_sources test now passes in both modes, and the new provenance test removes that exact row and recovers the pinned-base registry hash b0f304678f551c9a3bfb09daa9975f131c3414be7dcd2d3451c93e537942ee8e. See *.registry-plain/preload.log.

## NOT DONE

- Complete five-class inventory for every placed instance, true footprint ownership, parking/median/equipment exceptions, administrative district totals and ranked city-wide worst spots.
- Zero carriageway/crossing/kerb offenders for all spawners, nearest-valid sidewalk relocation, the 1.2 m corridor rule, parked vehicle/bay and shop-line rules, landmark street clear zones, building footprint trimming and orphan collider repair.
- Zero blocked steps over every lane and sidewalk at both tiers with complete instance attribution. The measured core still has 20322 failed probes.
- Ground-road/median/plaza/landmark paving clipping beyond the emitted roadnet sidewalks at bridge approaches; explicit generic kerb regeneration for those remaining surfaces.
- The continuous four-street real-input ride and outer-ring audit.

These omissions, not Mac slot waiting or inherited test failures, prevent city-wide acceptance. The two completed producer fixes and their evidence can be reviewed independently; do not advertise this branch as a fully cleared city.

STATUS: NO-GO: city-wide inventory/rules remain incomplete and 20322 core movement probes still fail.
