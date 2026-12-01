# RIVERBANK1 report

Completed on mac/RIVERBANK1 from pinned hotfix base 0b2e05dbcd31bf45419c76d0aadce314dcd70fc7. Final runtime: a7645042b05dbbfd3374ab7d44e512e9d426efb3. Generated 2026-11-19T09:38:34.549Z.

The complete Dao Ha Ly and inner Tam Bac river polygons now have zero sampled exposed-ground clusters beyond the 1.2 m bank allowance at PC tier 3 and phone tier 1. The city portions of western Tam Bac and Cam are also clean. The broader all-water requirement is NOT COMPLETE: regional western Tam Bac, outer Cam, Cau Tre and eight outer water bodies remain flagged. A final 2,800 m survey reaches all 31 registered bodies; the long Cam and western Tam Bac polygons continue beyond that survey. These limits are the reason for NO-GO; inherited test failures are not the reason.

## Implementation

- js/lakebank.js builds a 64 m cell index of exact bank segments and center parity. Each RGBA32F header stores an offset, edge count and inside bit; following texels store local segment endpoints. The fragment uses exact distance and half-open crossings, including holes. Maximum local edge count is 9; the 2 m lookup margin exceeds the 0.97 m cut threshold. No tile interpolation or tile boundary seam is introduced.
- One 1024 x 6 nearest-filtered RGBA32F texture adds 98,304 bytes (96 KiB) with no mipmaps. The original lake R8 atlas remains 1,119,708 bytes, byte-identical: SHA-256 7c09fe3c99a7c35e51ce581843d182c879fd04479467e5e2383c3a108a0f6279. Combined bank payload: 1,218,012 bytes. The rule adds one sampler and no mesh, render pass or draw call.
- Bounded city rivers and Cam continue through R_POLY_END=1950 m. Other long regional polygons retain R_POLY=1750 m because their terrain/coastline model differs. The full Ha Ly tail and confluence have existing underwater navigation terrain: 493 probes beyond 1.2 m, 661 at 0.971 m, plus 1,328 Cam blend-bank probes are all below water. Western Tam Bac fails that safety check with 186 dry samples; Cau Tre is about +1.8 m inside its polygon. Applying the raw city polygon rule there would erase terrain that gameplay still treats as dry.
- js/water.js binds the shared sampler through the existing coverLakeGround hook and bumps the shader cache key. Raised inner Tam Bac uses TB_LEVEL * tbRamp; submerged ground is retained. riverbank=off disables the new rule; lakebank=off disables both generations.
- Existing lake clipping matches at 19,663 shore probes, in addition to the atlas hash. Paving and lake wall geometry remain unchanged. No collision, navigation, world.js, mapdata.js, main.js, gameplay, content or CSS changes; main.js remains exactly 1798 lines.

## Sweeps

The packaged GPU sweep samples actual visible ground triangles every 2 m along each bank and every 0.2 m inward to 12 m. It respects HLOD visibility/radial ownership, ground texture alpha and WLAKE ownership. A cluster contains consecutive samples deeper than 1.2 m; WLAKE retains its existing 0.46 m slope adjustment. Values >=12 m reach the scan cap and are lower bounds, not exact maxima. Counts differ from LAKEBANK1 because this sweep fixes visibility and long-river bbox filtering and scans farther inward. This remains a finite sampling proof.

City domain (radius 1750 m), clusters before -> after:

| Water body | T3 | T1 |
|---|---:|---:|
| 0 Song Cam | 17 -> 0 | 23 -> 0 |
| 1 Song Tam Bac | 22 -> 0 | 20 -> 0 |
| 16 Song Dao Ha Ly | 27 -> 0 | 22 -> 0 |
| 17 Song Tam Bac | 14 -> 0 | 36 -> 0 |

All 31 registered water bodies have shoreline samples in the final expanded radius 2800 m survey below. This covers the complete extents of the 29 bounded bodies, including the ten outer polygons missed by the earlier 2000 m survey. The long Cam and western Tam Bac polygons are only surveyed inside this radius (their furthest vertices are 13.7 km and 10.7 km away). Worst gap is in metres beyond the polygon edge using the slope adjustment above. Regional flags include terrain/water-model disagreement and have not all been visually classified as hard-edge slabs.

| ID | Water body | Shore samples | T3 clusters | T3 worst m | T1 clusters | T1 worst m |
|---:|---|---:|---:|---:|---:|---:|
| 0 | Song Cam | 4913 | 50 -> 31 | >=12 -> >=12 | 50 -> 26 | >=12 -> >=12 |
| 1 | Song Tam Bac | 3599 | 30 -> 10 | >=12 -> >=12 | 28 -> 10 | >=12 -> >=12 |
| 2 | Kenh | 637 | 0 -> 0 | 0.0 -> 0.0 | 0 -> 0 | 0.0 -> 0.0 |
| 3 | Kenh | 96 | 0 -> 0 | 0.0 -> 0.0 | 0 -> 0 | 0.0 -> 0.0 |
| 4 | Ho Sen | 290 | 0 -> 0 | 0.0 -> 0.0 | 0 -> 0 | 0.0 -> 0.0 |
| 5 | Ho Tam Bac | 880 | 0 -> 0 | 0.0 -> 0.0 | 0 -> 0 | 0.0 -> 0.0 |
| 6 | Kenh Cau Tre | 1237 | 3 -> 3 | 5.4 -> 5.4 | 3 -> 3 | 5.4 -> 5.4 |
| 7 | Ho Ban Nguyet | 58 | 0 -> 0 | 0.0 -> 0.0 | 0 -> 0 | 0.0 -> 0.0 |
| 8 | unnamed | 165 | 0 -> 0 | 0.0 -> 0.0 | 0 -> 0 | 0.0 -> 0.0 |
| 9 | Ho Tien Dung | 178 | 0 -> 0 | 0.0 -> 0.0 | 0 -> 0 | 0.0 -> 0.0 |
| 10 | unnamed | 388 | 5 -> 5 | >=12 -> >=12 | 5 -> 5 | >=12 -> >=12 |
| 11 | Ho Tien Nga | 463 | 0 -> 0 | 0.0 -> 0.0 | 0 -> 0 | 0.0 -> 0.0 |
| 12 | be boi Viet Tiep | 84 | 0 -> 0 | 0.0 -> 0.0 | 0 -> 0 | 0.0 -> 0.0 |
| 13 | unnamed | 317 | 2 -> 2 | 5.8 -> 5.8 | 2 -> 2 | 5.8 -> 5.8 |
| 14 | unnamed | 91 | 3 -> 3 | 7.6 -> 7.6 | 3 -> 3 | 7.6 -> 7.6 |
| 15 | unnamed | 425 | 5 -> 5 | >=12 -> >=12 | 3 -> 3 | >=12 -> >=12 |
| 16 | Song Dao Ha Ly | 1884 | 28 -> 0 | >=12 -> 0.0 | 24 -> 0 | >=12 -> 0.0 |
| 17 | Song Tam Bac | 2001 | 14 -> 0 | >=12 -> 0.0 | 36 -> 0 | >=12 -> 0.0 |
| 18 | unnamed | 186 | 2 -> 2 | >=12 -> >=12 | 2 -> 2 | >=12 -> >=12 |
| 19 | unnamed | 74 | 0 -> 0 | 0.0 -> 0.0 | 0 -> 0 | 0.0 -> 0.0 |
| 20 | unnamed | 518 | 0 -> 0 | 0.0 -> 0.0 | 0 -> 0 | 0.0 -> 0.0 |
| 21 | unnamed | 308 | 2 -> 1 | 5.4 -> 2.0 | 2 -> 1 | 5.4 -> 2.0 |
| 22 | unnamed | 957 | 0 -> 0 | 0.0 -> 0.0 | 0 -> 0 | 0.0 -> 0.0 |
| 23 | unnamed | 27 | 1 -> 1 | 7.7 -> 7.7 | 1 -> 1 | 7.7 -> 7.7 |
| 24 | unnamed | 27 | 1 -> 1 | 7.8 -> 7.8 | 1 -> 1 | 7.8 -> 7.8 |
| 25 | unnamed | 146 | 0 -> 0 | 0.0 -> 0.0 | 0 -> 0 | 0.0 -> 0.0 |
| 26 | unnamed | 581 | 0 -> 0 | 0.0 -> 0.0 | 0 -> 0 | 0.0 -> 0.0 |
| 27 | Ho An Bien | 1707 | 0 -> 0 | 0.0 -> 0.0 | 0 -> 0 | 0.0 -> 0.0 |
| 28 | Ho Quan Ngua | 716 | 0 -> 0 | 0.0 -> 0.0 | 0 -> 0 | 0.0 -> 0.0 |
| 29 | ho Lam Tuong | 255 | 0 -> 0 | 0.0 -> 0.0 | 0 -> 0 | 0.0 -> 0.0 |
| 30 | Ho Ong Bao | 481 | 0 -> 0 | 0.0 -> 0.0 | 0 -> 0 | 0.0 -> 0.0 |

Inputs and outputs: evidence/sweep_base_t3.json, sweep_base_t1.json, sweep_after_t3.json, sweep_after_t1.json (1750 m); outer_base_t3.json, outer_base_t1.json, outer_after_t3.json, outer_after_t1.json (2000 m); regional_base_t3.json, regional_base_t1.json, regional_after_t3.json, regional_after_t1.json (2800 m). All four final regional runs have zero page errors; evidence/gpu_regional_results.json records their completion.

## Remaining work / NOT FIXED

The whole-river/all-world acceptance item remains NOT DONE. Regional western Tam Bac still has large slabs; outer Cam, Cau Tre and bodies #10, #13, #14, #15, #18, #21, #23 and #24 remain flagged. Correcting those areas safely needs coordinated regional terrain and water shoreline changes: clipping terrain that remains dry in groundHeightNoDeck would leave invisible walkable ground. No zero-gap claim is made for these areas or for the long Cam/western Tam Bac banks beyond 2800 m. The shader-only fix is complete for the validated city river domains; the wider terrain correction cannot be safely completed within this job and its write set.

Remaining T3 cluster representatives (up to 20 per body; T1 details are in regional_after_t1.json):

| Body | Coordinate x,z | Sample worst m |
|---|---|---:|
| 0 Song Cam | -1213.5, -1979.1 | >=12 |
| 0 Song Cam | -1092.3, -1915.1 | >=12 |
| 0 Song Cam | -1087, -1892.5 | >=12 |
| 0 Song Cam | -1091.3, -1818.8 | >=12 |
| 0 Song Cam | -1051.1, -1806.3 | >=12 |
| 0 Song Cam | 1054.8, -1710.8 | >=12 |
| 0 Song Cam | 1303.9, -1851.2 | >=12 |
| 0 Song Cam | 1481.6, -1951.4 | >=12 |
| 0 Song Cam | 2005.2, -1844.3 | >=12 |
| 0 Song Cam | 1918.1, -1783.2 | >=12 |
| 0 Song Cam | 1910.9, -1765.3 | >=12 |
| 0 Song Cam | 1867.8, -1801.8 | >=12 |
| 0 Song Cam | 1684.5, -1689.3 | >=12 |
| 0 Song Cam | 1573.3, -1611.1 | >=12 |
| 0 Song Cam | 1542, -1570.2 | >=12 |
| 0 Song Cam | 1560, -1554.3 | >=12 |
| 0 Song Cam | -1370.1, -1692.6 | >=12 |
| 0 Song Cam | -1620.6, -1573.4 | >=12 |
| 0 Song Cam | -1665.8, -1603 | >=12 |
| 0 Song Cam | -1564.1, -1741 | >=12 |
| 1 Song Tam Bac | -1734.5, 531.6 | >=12 |
| 1 Song Tam Bac | -1998.5, 611.4 | >=12 |
| 1 Song Tam Bac | -1971.5, 444.1 | >=12 |
| 1 Song Tam Bac | -1802.7, 448.6 | >=12 |
| 1 Song Tam Bac | -1674.1, 515.7 | >=12 |
| 1 Song Tam Bac | -1972.7, 508.9 | 9.2 |
| 1 Song Tam Bac | -1990.6, 710.8 | 8.4 |
| 1 Song Tam Bac | -1867.1, 587 | 7.6 |
| 1 Song Tam Bac | -1828.9, 564.8 | 4.8 |
| 1 Song Tam Bac | -1955, 666.2 | 2.0 |
| 6 Kenh Cau Tre | 1921.8, 122.4 | 5.4 |
| 6 Kenh Cau Tre | 1938, 133.3 | 5.4 |
| 6 Kenh Cau Tre | 1915, 128.5 | 5.3 |
| 10 - | 979.6, -1735.2 | >=12 |
| 10 - | 1075.1, -1783.3 | >=12 |
| 10 - | 1196.2, -1869 | >=12 |
| 10 - | 1011.8, -1777.1 | >=12 |
| 10 - | 1055.9, -1770.9 | 11.7 |
| 13 - | 821, -1997.7 | 5.8 |
| 13 - | 832.5, -1999.6 | 5.8 |
| 14 - | 848.8, -1929.5 | 7.6 |
| 14 - | 834.1, -1924.7 | 7.6 |
| 14 - | 828.8, -1992.7 | 5.8 |
| 15 - | 1277.2, -1991 | >=12 |
| 15 - | 1305.7, -1887.6 | >=12 |
| 15 - | 1492.2, -1993.3 | 6.8 |
| 15 - | 1352.2, -1915.2 | 5.2 |
| 15 - | 1390, -1937.6 | 2.0 |
| 18 - | -1998.3, 1176.7 | >=12 |
| 18 - | -1980.5, 1205.3 | >=12 |
| 21 - | 1007.6, -1686.5 | 2.0 |
| 23 - | -1905.8, -706.6 | 7.7 |
| 24 - | -1934.5, -750.8 | 7.8 |

The initial 1750 m candidate also left two Ha Ly clusters. That candidate and its raw screenshots are retained in E/core_initial; the final complete-Ha-Ly proof supersedes it. The final comparison gallery includes the same outer coordinates so the correction and remaining limits can both be inspected.

## GPU and Safari proof

All real GPU work runs through tools/qa/gpulock.mjs. Chrome reports ANGLE Metal on Apple M5 Ultra. Safari is the native macOS Safari 27.2 browser, WebGL2, qaTier=1. This proves the phone quality path on this Mac; no physical phone performance claim is made. Chrome phone viewport is 932 x 430 at DPR 2; Safari actual viewport is 932 x 518 at DPR 1.

| Browser / tier | Added GPU bytes | Index build ms | Complete cold bank build ms | Max ground fragment samplers |
|---|---:|---:|---:|---:|
| Chrome 0 | 98304 | 3.0-3.0 | 53.7-53.7 | 7 / 16 |
| Chrome 1 | 98304 | 3.2-3.6 | 57.0-62.0 | 7 / 16 |
| Chrome 3 | 98304 | 2.9-3.8 | 53.8-56.7 | 8 / 16 |
| Safari 1 | 98304 | 2-3 | 75-98 | 7 / 16 |

Added memory is below 6 MB at T3 and 2 MB at T0/T1. Every complete cold build is below 300 ms. Ground shader counts are 8 at T3 and 7 at T0/T1, including the new river sampler; base maxima are 7/6. Hardware and the WebGL2 guaranteed fragment limit are both 16. All observed ground programs link successfully.

Final Chrome framebuffer probes: T0 10747 samples / 0 mismatches; T1 10747 samples / 0 mismatches; T3 10747 samples / 0 mismatches. Native Safari: 10747 samples / 0 mismatches. Probes include cell boundaries, shore distances, lake controls and raised-water levels. Final capture receipts have zero page/shader/observer errors.

## Packaged images and gameplay checks

[Open the paired gallery](/Users/macstudio/hp-world-work/jobs-out/RIVERBANK1/gallery.html). The external image index records camera, target, day/night, profile and source receipt for every frame. There are 604 PNGs / 302 before-after pairs: 576 canonical frames across Chrome T3, Chrome T1 and native Safari T1, plus 28 diagnostic outer-region frames at T3.

The canonical set covers all seven requested coordinates, eight distinct extra sweep defects (two each for Cam, western Tam Bac, Ha Ly and inner Tam Bac), all 24 BRIDGE_WAYS endpoints plus both Binh arch feet, both v2 ferry piers and five core river fishing anchors, in day and night. The bridge frames use wider approach cameras above the actual deck. Ferry proof enables v2 and records the real transit debug states; only the onboarding DOM overlay is hidden. Obscured onboarding and early top-down bridge frames remain raw attempts, not the accepted gallery.

All 302 pairs have identical recorded camera and target coordinates (evidence/paired_camera_audit.json). Visual review shows the intended wedges removed and no new deck, ramp or pontoon disconnection in the paired views. An existing flat blue area landward of the south ferry pier is visible in both base and branch captures; its cause is not established here. Some far bridge views also retain coarse regional ground and foliage occlusion. These images document preserved behavior and the stated bank corrections, not a complete visual cleanup of every bridge or pier area.

Requested coordinates: (-1239.4,-83.1), (-808.6,-1081.5), (-837.9,-1088), (-523.1,-99.9), (-598.7,-1026.4), (-569.1,-857.9), (-638.3,-1048.9). Fishing, boats, pontoon/ramp alignment and bridge approaches are visible in the gallery. Regional leftovers are disclosed above.

node tools/diag.mjs passes on packaged base and final builds at full/lite quality: all entities OK and zero JS errors. node tools/waterbfs.mjs reaches all five destinations. Geometry, collision, navigation and transit source bytes are unchanged. The static test server uses ephemeral loopback ports and server=off.

Packaging command: HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false node tools/deploy_pages.mjs --project phocang --commit HEAD --dry-run --out E/dist. The complete 4612-file, 1369.1 MB package is produced. The wrapper exits 2 because the explicitly disabled wrangler cannot authenticate; no deployment occurs. Tested package hashes and version are in evidence/final_runtime_ready.json. A final HEAD rebuild is checked for identical packaged runtime bytes after the report commit.

## Tests

The new regression self-loads tests/net/register.mjs as its first statement. All 6 cases pass plain Node and with --import; copying the same final test onto the actual pinned-base checkout fails all 6 in both modes. Its four river cases cover 21,869 no-gap probes, with additional exact-distance, cell seam, hole, dry-land, submerged-ground, raised-water, atlas/memory and lake-preservation checks.

Named and direct-reference files run one file at a time in both modes on the final runtime:

| File | Plain node --test | With register preload |
|---|---|---|
| tests/riverbank1_shore_cover.test.mjs | PASS | PASS |
| tests/lakebank1_shore_cover.test.mjs | PASS | PASS |
| tests/wlake_lakes.test.mjs | PASS | PASS |
| tests/a15_water_edges.test.mjs | PASS | PASS |
| tests/j4_water.test.mjs | PASS | PASS |
| tests/gfx_water2.test.mjs | base/env | PASS |
| tests/streetbake2_sources.test.mjs | PASS | PASS |
| tests/e10_hermetic_census.test.mjs | PASS | PASS |
| tests/hf1811_repin_provenance.test.mjs | PASS | PASS |
| tests/centralstrip_geometry.test.mjs | PASS | PASS |
| tests/centralstrip_integration.test.mjs | base/env | base/env |
| tests/centralstripf_regression.test.mjs | PASS | PASS |
| tests/centralstripffu_regression.test.mjs | PASS | PASS |
| tests/centralstripffufu_regression.test.mjs | PASS | PASS |
| tests/cifix83_wlake_integration.test.mjs | base/env | base/env |
| tests/hoanbien_geometry.test.mjs | PASS | PASS |
| tests/kehoe_paving.test.mjs | PASS | PASS |

Inherited direct-test failures: gfx_water2 plain lacks the Three loader (preload passes); centralstrip_integration retains the same old geometry/updater assertions on base; cifix83_wlake_integration retains stale source pins for unchanged cards_data.js / bake_kit_cards.mjs. No new source pin mismatch is hidden by that failure. E10 passes after removing the initial test-only git loader helper.

Final selector plan selects 653/2182 files, full=no. The required --run began with 650 selected files; the additional plan files were run separately in both modes: e9_xq_labels, gfx_ao1a_bake, gfx_cifix71_ao_freshness, gfx_gbrhffu_handoff and solo_public. E9 includes its real-font headless browser check under gpulock; plain mode has the same missing-Three-loader failure on base, preload passes 13/13. No full suite was run.

Required selector receipt:

    TEST_SELECT pass=7436 fail=33 files=649 ms=3985097 skip=24

TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs is base/env (/proc watchdog; Linux CI reruns it). Slot waits were allowed under timeout 5400. The client I1e /proc fixture failed and left owned children: only those verified descendants were stopped, with immediate parent/cwd proof retained; the same failure was reproduced on base. Baseline comparisons share the same server dependencies; early missing-dependency baseline attempts are retained separately and are not the final classification.

| Selected failing file | Classification |
|---|---|
| server/test/i1a_economy.test.js | base/env: Linux /work/i1a-restart fixture path is unavailable. |
| server/test/i1e_internal.test.js | base/env: Linux /proc/self/task child enumeration fails on macOS. |
| server/test/m4_settle.test.js | base/env: Same reward assertion: actual 12000 versus expected 10000. |
| tests/cifix83_wlake_integration.test.mjs | base/env: Stale cards_data.js source pin; complete 288-entry audit finds no new pin mismatch. |
| tests/gfx_xb5bsl_slices.test.mjs | base/env: Same stale street-planning legacy dispatch-tape hash on base. |
| tests/i18n/nx131_js_scan.test.mjs | base/env: Existing text inventory baseline fails; owned-source audit is unchanged (lakebank 0, water 2). |
| tests/lm/cifix105_oracles.test.mjs | base/env: Same stale whole-scene triangle oracles at T1 and T3. |
| tests/nq/nqoe_cert.test.mjs | base/env: Same female-rig asset hash mismatch. |
| tests/nqo/nqoc_build.test.mjs | base/env: Existing CPU sole fixture cannot resolve remoteSoleMatrices. |
| tests/nx86_mackit_negative_fixture.test.mjs | base/env: Linux prctl symbol is unavailable on macOS. |
| tests/pages/build_pages.test.mjs | base/env: Same local portrait asset byte mismatch: 10650 versus 42648. |
| tests/qa/nx265_d13_evidence.test.mjs | transient: 20 s selector timeout; base and branch reruns pass 64/64 in both modes. |
| tests/ring_a_ne.test.mjs | base/env: Stale cards_data.js source pin. |
| tests/ring_a_sw.test.mjs | base/env: Stale cards_data.js source pin. |
| tests/v2/i1e_activation.test.mjs | base/env: Linux /proc scan fails on macOS; verified owned fixture cleanup is recorded. |
| tests/v2/nx07_migration_scope.test.mjs | base/env: NX75 fixture supervisor requires Linux /proc and prctl. |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | base/env: Same held-startup assertion and unsupported Linux supervisor failures. |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | base/env: Linux-box fixture /opt/box/game-shot.mjs is absent. |

NX265 is a transient 20-second timeout under selected-suite load: its branch reruns pass 64/64 in both modes, and base passes 64/64. Remaining selected failures are classified from paired base output, not from an assumption that unrelated files cannot regress. The owned i18n source audit also confirms lakebank.js has 0 -> 0 findings and water.js 2 -> 2, so the existing inventory failure does not hide a new finding here.

ESM syntax checks use node --input-type=module --check < file for every changed JS/MJS file; git diff --check passes. KNOWLEDGE.md is append-only and its entire pinned-base prefix is byte-identical. Final accept_check runs with --no-tests after the required selector and base comparisons. For a NO-GO report, that tool validates the report status and does not enter its GO-only gates; its result is a report-format check, not an additional test-suite pass or release approval.

## Test oracles updated

None. No existing assertion or hash pin was changed. The new lake atlas pin records the pinned-base bytes as a new preservation regression.

## Incidental

None. Product/QA/test changes remain inside WRITE_SET. The report is the explicitly requested docs/RIVERBANK1_REPORT.md, mirrored byte-for-byte to E/RIVERBANK1_REPORT.md and the external job report. E evidence is ignored and is not committed.

## Handoff

Completed code and this report are committed on mac/RIVERBANK1. No push, deploy, release, rebase, production/container access, credentials access or child agents. The 1750 m city result and the completed Ha Ly/inner Tam Bac result are usable review evidence; they do not establish the requested all-water clearance.

STATUS: NO-GO: regional bank gaps remain outside validated river domains; long-river banks beyond 2800 m remain unverified.
