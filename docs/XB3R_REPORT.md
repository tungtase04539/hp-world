# XB3R — actual core kit texture residency (2026-11-07)

The committed plan uses `selection: "used"`, keeps `residencyOption: "reduced"`, and fits all ten profile/caps combinations. The 83-row what-if also fits all ten. Owner budgets, mip choices, headroom rules, row data and every runtime file are unchanged. The required suite preserves all 153 baseline successes and the same two inherited failures; 7 new tests pass. No browser/GPU run, dependency installation, publication or push.

Base: archived root `f138345d2b47005fc791e907a62c7a096437c11b`, locally tagged `noibo` before edits. All content anchors were rechecked on this G5aKFU-containing tree; host ancestors are unavailable. Evidence paths below are relative to `/work/evidence/xb3r/`. Tool output and raw measurements, rather than host probe numbers, supply every table.

## Preconditions P0–P4

| Gate | Result | Evidence |
| --- | --- | --- |
| P0 | PASS: every REQUIRES pattern matches; `DECISION: B 2026-11-07` present | `preconditions.json` |
| P1 | PASS: both input SHA256SUMS manifests | `XB3R-in_sha256.log`, `X0eT-in_sha256.log` |
| P2 | PASS: original family tool reproduces committed JSON byte for byte; no stale source | `base_family/material_residency.json`, `base_family.log`, `preconditions.json` |
| P3 | PASS: 43,919 kitted plan records agree with fresh typing by stable id; zero mismatch | `plan_bound.json`, `typing/` |
| P4 | PASS: T3/T2/T2M/T1 effective radii 97.2/75.6/43.2/27 m, all <150 m | `plan_bound.json` |

Typing SHA (committed and fresh): `a6d4a43488272c37125324d560128c2e08dae43df98bdc9bf3acb1431aa1b957`. No typing-hash exception or stale-source fallback was needed for P2. `render_consts.js` has no numeric kit LOD hysteresis, so h=.08 is the specified XB2c provisional value.

## Selection, bound and consumers

`kit_use.mjs` imports loadCore/loadKits, loadPlanTable/recordFromPlan, variantOf/layout, shopfrontSlots, the actual LOD0/LOD1/LOD2 builders and the default cards export. All 43,919 kitted core records use paints and default build options. Near is the LOD0 uid union for closed plus all authored shop states where slots exist (currently open); T0 has no near. Far is the profile-wide LOD1/LOD2 catalogue uid union over all core kit buildings, including T0 roofs. Only flat:glass, flat:metal, emit and KITCARD/* are ignored; other unknown uids and builder failures throw, with the building id for builder failures.

For cell width m=300 and corner c nearest to p, each coordinate of p differs from c by at most m/2. Since r=R0(1+h)<m/2, the small disc meets only the 2×2 cells adjacent to c. Adding a one-cell Chebyshev ring gives cells i−2…i+1, j−2…j+1. Under the other reading, r+m<1.5m; together with the m/2 offset from c, its extent stays strictly inside c±2m. Thus every resident cell under either reading lies in the same 4×4 block for every real p, including corner ties. The 1 m brute-force grid at T3 and T1 independently exercises both readings and negative-coordinate translations; the analytic inequality covers positions between grid points.

The tool enumerates 202 blocks (every corner with a nonempty block plus one empty block). Each block adds its near set, the global far set, the unchanged union of XD5 street ground classes, all masks, and the unchanged facade-decal branch of selectRows for its kitted families. Capacity is the independent maximum of each pool across all blocks, followed by unchanged headroom/round4/cap256/fallback/table allocation. `worst` is the block with greatest selected used bytes; `worstView` is measured separately. Counted `rowUids` are sorted; no `rowIds` key is emitted. The `cell` call-share comparison counts that cell’s near plus facade-decal reserve, excluding global ground/masks/far. BuildingCount remains all 44,056 core records; the index has only the kitted records.

Consumers acquiring other rows must reserve their own capacity, as XB9 landmarkCapacities does. XB2c core/default kits are covered. XB8b2 CITYX LOD1 roofs are not covered by --check (core plan only): prove roof uids ⊆ profile far or reserve capacity separately. XB5/XB6 acquire no additional XB3 rows today.

## Index cost and reproducibility

| Profile | Buildings | Near/far distinct uids | LOD0 closed/open builds | Seconds | Cumulative process peak MiB |
| --- | --- | --- | --- | --- | --- |
| T3 | 43919 | 61/4 | 43919/7715 | 1368.430 | 1145.1 |
| T2 | 43919 | 61/4 | 43919/7715 | 1317.645 | 1232.4 |
| T2M | 43919 | 61/4 | 43919/7715 | 1187.560 | 1316.7 |
| T1 | 43919 | 62/4 | 43919/7715 | 972.567 | 1316.7 |
| T0 | 43919 | 0/4 | 0/0 | 210.131 | 1316.7 |

Full profile build time: 5056.332 s (84.27 min), excluding initial imports/cache serialization. Each profile also built both far builders for every kitted building. These are offline tool costs, not game/GPU performance. One index process (`--jobs 1`); worker threads and jobs=2 are not implemented. The sample ran alongside the full index; observed aggregate Node RSS peaked at 2215.7 MiB, below 4096 MiB (`memory.jsonl`). The collector initially missed Node’s MainThread process name; `monitor_note.json` records the correction, and zero samples are not used as peak evidence. Independent resourceUsage peak RSS was logged throughout. Kernel VmHWM was also sampled through serialization and process exit (`index_process_peak.json`).

The complete full-index process peaked at 1414.9 MiB, including final serialization (`index_process_peak.json`).

Far uid sets at this source snapshot (XB8b2 must use a current set after later kit changes):

| Profile | Far uids |
| --- | --- |
| T3 | `XD2-F10-12/f10_roof_tile_fishscale`; `XD2-f123/xd2_roof_flat_concrete`; `XD5/roof_clay_flat_a`; `XD5/roof_clay_flat_b` |
| T2 | `XD2-F10-12/f10_roof_tile_fishscale`; `XD2-f123/xd2_roof_flat_concrete`; `XD5/roof_clay_flat_a`; `XD5/roof_clay_flat_b` |
| T2M | `XD2-F10-12/f10_roof_tile_fishscale`; `XD2-f123/xd2_roof_flat_concrete`; `XD5/roof_clay_flat_a`; `XD5/roof_clay_flat_b` |
| T1 | `XD2-F10-12/f10_roof_tile_fishscale`; `XD2-f123/xd2_roof_flat_concrete`; `XD5/roof_clay_flat_a`; `XD5/roof_clay_flat_b` |
| T0 | `XD2-F10-12/f10_roof_tile_fishscale`; `XD2-f123/xd2_roof_flat_concrete`; `XD5/roof_clay_flat_a`; `XD5/roof_clay_flat_b` |

Raw index: `index/index.json.gz`; progress/timings: `index_full.log`, `index_smoke.log`. The cache key hashes all read inputs, including transitive kit code, plan/cards, catalogue, kit/variant/paint/shopfront JSON, budget, texture rules, profiles, states and sample indices. Timing/RSS are excluded from deterministic bytes. No index/cache is committed. A separate ten-building T0 audit proves miss → hit for identical inputs, then a new key and an actual rebuild after changing the catalogue (`cache_audit.json`).

Determinism: a cache-hit rerun reproduced the generated residency byte for byte (`repeat/`, `repeat.log`, `determinism_residency.json`). Fresh uncached every-10th-plan-index builds match the cached full index for all building fields in every profile, plus their states and far uid union. The same sample under the 83-row catalogue is identical; only its catalogue source hash differs. This explicitly audited catalogue substitution was used to seed a separate cache entry for what-if (a), after the equality proof; ordinary cache key mismatches still recompute. An additional uncached sample after regenerating the used plan proves that excluding the generated residency from the index key affects only pool addresses, not uids (`determinism_after_used.json`, `sample_after_used.json.gz`). Jobs=1 versus jobs=2 is inapplicable because no worker pool is implemented. `determinism_samples.json`, `sample_committed.json.gz`, `sample_cat83.json.gz` retain the proof.

| Profile | Fresh sample buildings | Full-sample equality | 83-row equality |
| --- | --- | --- | --- |
| T3 | 4395 | True | True |
| T2 | 4395 | True | True |
| T2M | 4395 | True | True |
| T1 | 4395 | True | True |
| T0 | 4395 | True | True |

## Base family versus committed used allocation

Catalogue SHA: `04d948cc013991556c54f96394a07c1e074a00982d2ee08d7e3c09027400e607`. Residency SHA: `e58af43c2657e44e02f99187d49391bf64682e7b8663aff0a7075d88b147f962`. All 75 non-typing sources are real files with current hashes (`numbers.json`). Every final headroom is the allocator’s multiplier; free bytes are a separate quantity. Limits and fallback/table accounting are unchanged.

| Profile/caps | Family B | Used B | Limit B | Headroom family → used | Fits family → used | Family worst | Used worst block | Used worst view |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T3/desktop | 401077760 | 175293696 | 402653184 | 1 → 1.25 | True → True | street_extra_3 | block:-1,0 | pano_062_h090 |
| T3/phone | 398729728 | 140326496 | 402653184 | 1.2 → 1.25 | True → True | street_extra_4 | block:1,-1 | pano_062_h090 |
| T2/desktop | 267724416 | 110279296 | 268435456 | 1 → 1.25 | True → True | street_extra_4 | block:-1,0 | pano_062_h090 |
| T2/phone | 259735008 | 91565312 | 268435456 | 1.25 → 1.25 | True → True | street_extra_4 | block:1,-1 | pano_062_h090 |
| T2M/desktop | 100005696 | 43877632 | 100663296 | 1.15942029 → 1.25 | True → True | high_1 | block:-1,0 | pano_062_h090 |
| T2M/phone | 86899872 | 35133024 | 100663296 | 1.25 → 1.25 | True → True | high_1 | block:1,-1 | pano_062_h090 |
| T1/desktop | 37575040 | 16158912 | 50331648 | 1.25 → 1.25 | True → True | pano_014_h180 | block:2,-2 | pano_092_h000 |
| T1/phone | 29714272 | 12656128 | 50331648 | 1.25 → 1.25 | True → True | pano_014_h180 | block:2,-2 | pano_092_h000 |
| T0/desktop | 3642560 | 3992960 | 16777216 | 1.25 → 1.25 | True → True | cam_high_center | block:-1,-1 | cam_high_center |
| T0/phone | 1825632 | 2001216 | 16777216 | 1.25 → 1.25 | True → True | cam_high_center | block:-1,-1 | cam_high_center |

Per-pool cells below are **family layers/capacity → used layers/capacity**; “—” means the pool is absent. The independent maxima need not occur at the single worst block. Full descriptors, bytes and winning count positions are in the generated JSON and `numbers.json`.

### desktop pools

| Pool | T3 | T2 | T2M | T1 | T0 |
| --- | --- | --- | --- | --- | --- |
| albedo:1024x1024 | 42/44 → 20/28 | — → — | — → — | — → — | — → — |
| albedo:1024x576 | 1/4 → 1/4 | — → — | — → — | — → — | — → — |
| albedo:128x128 | — → — | — → — | — → — | 50/64 → 18/24 | — → — |
| albedo:128x72 | — → — | — → — | — → — | 12/16 → 2/4 | — → — |
| albedo:256x144 | — → — | — → — | 16/20 → 1/4 | — → — | — → — |
| albedo:256x256 | — → — | — → — | 165/192 → 48/60 | 124/156 → 53/68 | 27/36 → 31/40 |
| albedo:512x288 | 16/16 → 1/4 | 17/20 → 2/4 | 1/4 → 1/4 | — → — | — → — |
| albedo:512x512 | 212/212 → 48/60 | 234/236 → 68/88 | 42/52 → 20/28 | — → — | — → — |
| albedoA:1024x1024 | 7/8 → — | — → — | — → — | — → — | — → — |
| albedoA:128x128 | — → — | — → — | — → — | 54/68 → 14/20 | — → — |
| albedoA:256x256 | — → — | — → — | 69/80 → 15/20 | 9/12 → — | — → — |
| albedoA:512x512 | 100/100 → 15/20 | 100/100 → 15/20 | 5/8 → — | — → — | — → — |
| decal:albedo:144x256 | — → — | — → — | 16/20 → 16/20 | — → — | — → — |
| decal:albedo:288x512 | 16/16 → 16/20 | 16/16 → 16/20 | — → — | — → — | — → — |
| decal:albedoA:128x128 | — → — | — → — | — → — | 36/48 → 47/60 | — → — |
| decal:albedoA:128x72 | — → — | — → — | — → — | 10/16 → 10/16 | — → — |
| decal:albedoA:144x256 | — → — | — → — | 10/12 → 10/16 | — → — | — → — |
| decal:albedoA:256x144 | — → — | — → — | 10/12 → 10/16 | — → — | — → — |
| decal:albedoA:256x256 | — → — | — → — | 38/48 → 47/60 | — → — | — → — |
| decal:albedoA:288x512 | 10/12 → 10/16 | 10/12 → 10/16 | — → — | — → — | — → — |
| decal:albedoA:512x288 | 10/12 → 10/16 | 10/12 → 10/16 | — → — | — → — | — → — |
| decal:albedoA:512x512 | 44/44 → 47/60 | 44/44 → 47/60 | — → — | — → — | — → — |
| decal:albedoA:72x128 | — → — | — → — | — → — | 10/16 → 10/16 | — → — |
| mask:128x128 | — → — | — → — | 15/20 → 15/20 | 15/20 → 15/20 | 15/20 → 15/20 |
| mask:128x72 | — → — | — → — | 2/4 → 2/4 | 2/4 → 2/4 | 2/4 → 2/4 |
| mask:256x144 | 2/4 → 2/4 | 2/4 → 2/4 | — → — | — → — | — → — |
| mask:256x256 | 15/16 → 15/20 | 15/16 → 15/20 | — → — | — → — | — → — |
| nrao:albedo:1024x1024 | 42/44 → 20/28 | — → — | — → — | — → — | — → — |
| nrao:albedo:1024x576 | 1/4 → 1/4 | — → — | — → — | — → — | — → — |
| nrao:albedo:128x128 | — → — | — → — | — → — | 50/64 → 18/24 | — → — |
| nrao:albedo:128x72 | — → — | — → — | — → — | 12/16 → 2/4 | — → — |
| nrao:albedo:256x144 | — → — | — → — | 16/20 → 1/4 | — → — | — → — |
| nrao:albedo:256x256 | — → — | — → — | 165/192 → 48/60 | 124/156 → 53/68 | — → — |
| nrao:albedo:512x288 | 16/16 → 1/4 | 17/20 → 2/4 | 1/4 → 1/4 | — → — | — → — |
| nrao:albedo:512x512 | 212/212 → 48/60 | 234/236 → 68/88 | 42/52 → 20/28 | — → — | — → — |
| nrao:albedoA:1024x1024 | 7/8 → — | — → — | — → — | — → — | — → — |
| nrao:albedoA:128x128 | — → — | — → — | — → — | 54/68 → 14/20 | — → — |
| nrao:albedoA:256x256 | — → — | — → — | 69/80 → 15/20 | 9/12 → — | — → — |
| nrao:albedoA:512x512 | 100/100 → 15/20 | 100/100 → 15/20 | 5/8 → — | — → — | — → — |

### phone pools

| Pool | T3 | T2 | T2M | T1 | T0 |
| --- | --- | --- | --- | --- | --- |
| albedo:1024x1024 | 42/52 → 20/28 | — → — | — → — | — → — | — → — |
| albedo:1024x576 | 1/4 → 1/4 | — → — | — → — | — → — | — → — |
| albedo:128x128 | — → — | — → — | — → — | 50/64 → 18/24 | — → — |
| albedo:128x72 | — → — | — → — | — → — | 12/16 → 2/4 | — → — |
| albedo:256x144 | — → — | — → — | 16/20 → 1/4 | — → — | — → — |
| albedo:256x256 | — → — | — → — | 165/208 → 48/60 | 124/156 → 53/68 | 27/36 → 31/40 |
| albedo:512x288 | 16/20 → 1/4 | 17/24 → 2/4 | 1/4 → 1/4 | — → — | — → — |
| albedo:512x512 | 212/256 → 48/60 | 234/256 → 68/88 | 42/56 → 20/28 | — → — | — → — |
| albedoA:1024x1024 | 7/12 → — | — → — | — → — | — → — | — → — |
| albedoA:128x128 | — → — | — → — | — → — | 54/68 → 14/20 | — → — |
| albedoA:256x256 | — → — | — → — | 69/88 → 15/20 | 9/12 → — | — → — |
| albedoA:512x512 | 100/120 → 15/20 | 100/128 → 15/20 | 5/8 → — | — → — | — → — |
| decal:albedo:144x256 | — → — | — → — | 16/20 → 16/20 | — → — | — → — |
| decal:albedo:288x512 | 16/20 → 16/20 | 16/20 → 16/20 | — → — | — → — | — → — |
| decal:albedoA:128x128 | — → — | — → — | — → — | 36/48 → 47/60 | — → — |
| decal:albedoA:128x72 | — → — | — → — | — → — | 10/16 → 10/16 | — → — |
| decal:albedoA:144x256 | — → — | — → — | 10/16 → 10/16 | — → — | — → — |
| decal:albedoA:256x144 | — → — | — → — | 10/16 → 10/16 | — → — | — → — |
| decal:albedoA:256x256 | — → — | — → — | 38/48 → 47/60 | — → — | — → — |
| decal:albedoA:288x512 | 10/12 → 10/16 | 10/16 → 10/16 | — → — | — → — | — → — |
| decal:albedoA:512x288 | 10/12 → 10/16 | 10/16 → 10/16 | — → — | — → — | — → — |
| decal:albedoA:512x512 | 44/56 → 47/60 | 44/56 → 47/60 | — → — | — → — | — → — |
| decal:albedoA:72x128 | — → — | — → — | — → — | 10/16 → 10/16 | — → — |
| mask:128x128 | — → — | — → — | 15/20 → 15/20 | 15/20 → 15/20 | 15/20 → 15/20 |
| mask:128x72 | — → — | — → — | 2/4 → 2/4 | 2/4 → 2/4 | 2/4 → 2/4 |
| mask:256x144 | 2/4 → 2/4 | 2/4 → 2/4 | — → — | — → — | — → — |
| mask:256x256 | 15/20 → 15/20 | 15/20 → 15/20 | — → — | — → — | — → — |
| nrao:albedo:1024x1024 | 42/52 → 20/28 | — → — | — → — | — → — | — → — |
| nrao:albedo:1024x576 | 1/4 → 1/4 | — → — | — → — | — → — | — → — |
| nrao:albedo:128x128 | — → — | — → — | — → — | 50/64 → 18/24 | — → — |
| nrao:albedo:128x72 | — → — | — → — | — → — | 12/16 → 2/4 | — → — |
| nrao:albedo:256x144 | — → — | — → — | 16/20 → 1/4 | — → — | — → — |
| nrao:albedo:256x256 | — → — | — → — | 165/208 → 48/60 | 124/156 → 53/68 | — → — |
| nrao:albedo:512x288 | 16/20 → 1/4 | 17/24 → 2/4 | 1/4 → 1/4 | — → — | — → — |
| nrao:albedo:512x512 | 212/256 → 48/60 | 234/256 → 68/88 | 42/56 → 20/28 | — → — | — → — |
| nrao:albedoA:1024x1024 | 7/12 → — | — → — | — → — | — → — | — → — |
| nrao:albedoA:128x128 | — → — | — → — | — → — | 54/68 → 14/20 | — → — |
| nrao:albedoA:256x256 | — → — | — → — | 69/88 → 15/20 | 9/12 → — | — → — |
| nrao:albedoA:512x512 | 100/120 → 15/20 | 100/128 → 15/20 | 5/8 → — | — → — | — → — |

## Views, family compatibility and --check

All 470 profile/caps/view combinations pass every per-pool layer/capacity comparison (39 standard/d13 + 8 golden positions). Raw evidence: `used/views_vs_capacity.json` and `used/residency_views.json.gz` (blocks, views and cells). The block proof supplies the all-position bound; views are an additional check.

Final-code --selection family reproduces `/work/xb3r/base_family/material_residency.json` byte for byte (`final_family/`, `final_family.log`, P2 reference retained under evidence). `--check --index-cache /work/xb3r/index-cache`, with no --types, creates fresh temporary typing and exits 0 on the final tree. With `--catalog /work/xb3r/cat83/materials.json` it exits 1 and prints all ten profile/caps rows, including allocation, fits and changed pools (`check_final.log/.exit`, `check_cat83.log/.exit`). The catalogue source change is stale even when the allocations happen to be identical. `check_typing_note.json` and `typing_note_pipeline.log` also demonstrate an actual check with a synthetic sentinel typing SHA in an external copy: exit 0, both hashes printed, committed bytes unchanged. The new tests exercise exact comparison, the sole typing-source-SHA exception with both hashes, another source SHA, changed pool capacity and formatting noise. Check writes only its temporary output and the explicitly external cache; committed bytes stay unchanged.

## What-if tables (evidence only)

The following tables did not change catalogue rows, deferrals, mip skips or the committed quality option. Column headroom is the allocator multiplier; free MiB = (limit − allocatedBytes)/1048576.

### (a) All 83 visually passed rows

Rebuilt the supplied design plus X0eT textcheck and XD6 with no --deferrals. The same 1-in-10 sample proved identical kit uids before audited index reuse. This is the capacity evidence for X0eT2 accepting the 15 deferred material rows. Files: `cat83_materials.json`, `cat83_build.log`, `used83/`.

| Profile/caps | Allocated B | Limit B | Headroom | Free MiB | Fits |
| --- | --- | --- | --- | --- | --- |
| T3/desktop | 175293696 | 402653184 | 1.25 | 216.827 | True |
| T3/phone | 140326496 | 402653184 | 1.25 | 250.174 | True |
| T2/desktop | 110279296 | 268435456 | 1.25 | 150.829 | True |
| T2/phone | 91565312 | 268435456 | 1.25 | 168.677 | True |
| T2M/desktop | 43877632 | 100663296 | 1.25 | 54.155 | True |
| T2M/phone | 35133024 | 100663296 | 1.25 | 62.495 | True |
| T1/desktop | 16158912 | 50331648 | 1.25 | 32.590 | True |
| T1/phone | 12656128 | 50331648 | 1.25 | 35.930 | True |
| T0/desktop | 3992960 | 16777216 | 1.25 | 12.192 | True |
| T0/phone | 2001216 | 16777216 | 1.25 | 14.091 | True |

### (b) f789 wired future bound

Started from (a), then added every xd2-f789 material row for each civic/market/temple family present in every block, including T0 as a deliberately conservative future bound. Counting, pool maxima and allocation use the unchanged exported functions. This is a bound for the specified hypothetical wiring, not a change to the resolver. Files: `future_wired/`, `future_wired.log`.

| Profile/caps | Allocated B | Limit B | Headroom | Free MiB | Fits |
| --- | --- | --- | --- | --- | --- |
| T3/desktop | 273189248 | 402653184 | 1.25 | 123.466 | True |
| T3/phone | 219346880 | 402653184 | 1.25 | 174.815 | True |
| T2/desktop | 174620416 | 268435456 | 1.25 | 89.469 | True |
| T2/phone | 145419872 | 268435456 | 1.25 | 117.317 | True |
| T2M/desktop | 68372864 | 100663296 | 1.25 | 30.795 | True |
| T2M/phone | 54908864 | 100663296 | 1.25 | 43.635 | True |
| T1/desktop | 25974336 | 50331648 | 1.25 | 23.229 | True |
| T1/phone | 20635744 | 50331648 | 1.25 | 28.320 | True |
| T0/desktop | 12052416 | 16777216 | 1.25 | 4.506 | True |
| T0/phone | 7438432 | 16777216 | 1.25 | 8.906 | True |

### (c) Full-resolution default option

Generated --residency default --selection used with the committed catalogue and cached actual kit index. This is owner information; reduced stays committed. Files: `quality_default/`, `quality_default.log`.

| Profile/caps | Allocated B | Limit B | Headroom | Free MiB | Fits |
| --- | --- | --- | --- | --- | --- |
| T3/desktop | 539113280 | 402653184 | 1 | -130.138 | False |
| T3/phone | 432286464 | 402653184 | 1 | -28.260 | False |
| T2/desktop | 346172608 | 268435456 | 1 | -74.136 | False |
| T2/phone | 287580576 | 268435456 | 1 | -18.258 | False |
| T2M/desktop | 134821696 | 100663296 | 1 | -32.576 | False |
| T2M/phone | 108112640 | 100663296 | 1 | -7.104 | False |
| T1/desktop | 52852672 | 50331648 | 1 | -2.404 | False |
| T1/phone | 48339296 | 50331648 | 1.20754717 | 1.900 | True |
| T0/desktop | 3992960 | 16777216 | 1.25 | 12.192 | True |
| T0/phone | 2001216 | 16777216 | 1.25 | 14.091 | True |

The actual committed-catalogue index resolves zero xd2-f789 uids at every profile (`numbers.json` indexFacts). The 83-row sample likewise adds none. The f789 dialect package mapping is null and kit references such as civ.wall.ochre are not row ids; the nine accepted f789 decals enter through the unchanged family reserve. XB3R changes no resolver/art wiring. The family upper bound overflowed by reserving unused family rows.

## Tests and changed measured pins

| Tree | Files | Tests | Pass | Fail | Skip | Exit |
| --- | --- | --- | --- | --- | --- | --- |
| base | 32 | 155 | 153 | 2 | 0 | 1 |
| final | 33 | 162 | 160 | 2 | 0 | 1 |

The identical inherited failures are:

- `vendor integrity, inert runtime imports, game isolation and WebGL2-only new code`
- `XB2a static isolation: no game consumer, pure workers, brands and allowlist`

The KTX2 isolation case rejects js/gfx/xb4_install.js’s existing textures import; the XB2a isolation case rejects existing js/gfx/kits/cards.js. Both source/test files are untouched. Every baseline success remains green, with no test removed or assertion weakened. `tests_comparison.json` records every name/outcome and the exact red-list equality.

Changed existing tests (only the two authorized cases in gfx_xb3_budget.test.mjs): the reduced-residency recount now resolves every worst.rowUids entry through the catalogue and compares pools/usedBytes; the quality case retains reversible options, complete T0 equality and the unknown-option throw, with only these measured pins changed:

| Pin | Old | New |
| --- | --- | --- |
| T0 desktop allocatedBytes | 3642560 | 3992960 |
| T0 phone allocatedBytes | 1825632 | 2001216 |
| T0 complete pool tuple list | [["albedo:256x256",256,256,9,36],["mask:128x128",128,128,8,20],["mask:128x72",128,72,8,4]] | [["albedo:256x256",256,256,9,40],["mask:128x128",128,128,8,20],["mask:128x72",128,72,8,4]] |
| default fits by profile/caps | T0 only (both caps) | {"T0":{"desktop":true,"phone":true},"T1":{"desktop":false,"phone":true},"T2":{"desktop":false,"phone":false},"T2M":{"desktop":false,"phone":false},"T3":{"desktop":false,"phone":false}} |

7 new passing synthetic/coupling tests in gfx_xb3r_selection.test.mjs:

- `XB3R 4x4 block bounds both cell residence readings at every metre (T3 and T1)`
- `XB3R block rows use only its 16 cells, global far, ground/masks and the family decal reserve`
- `XB3R kit uid filtering ignores only flat glass/metal, emit and KITCARD addresses`
- `XB3R reserves independent pool maxima across all blocks and records the counted rowUids`
- `XB3R --selection family dispatch equals the old selectRows path on synthetic rows`
- `XB3R --check comparison permits only the typing-container SHA and reports stale pools/sources`
- `XB3R committed residency selects used rows, cites the committed catalogue and has no rowIds`

The new file runs in 0.837 s (<10 s), uses no full-city build and needs no fixture files. No other test is edited. The required command (plus every other test reading material_residency) is expanded in tests_base_run.json and tests_final_run.json:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb3*.test.mjs tests/gfx_xb9_*.test.mjs tests/gfx_xb2a_*.test.mjs tests/gfx_xb2b_*.test.mjs tests/gfx_budget*.test.mjs tests/gfx_ktx2*.test.mjs
```

All 32 baseline files (final adds gfx_xb3r_selection.test.mjs):

```text
tests/gfx_budget.test.mjs
tests/gfx_budget_eval.test.mjs
tests/gfx_ktx2.test.mjs
tests/gfx_ktx2_probe.test.mjs
tests/gfx_xb2a_assemble.test.mjs
tests/gfx_xb2a_batch.test.mjs
tests/gfx_xb2a_expr.test.mjs
tests/gfx_xb2a_followup.test.mjs
tests/gfx_xb2a_geometry.test.mjs
tests/gfx_xb2a_night.test.mjs
tests/gfx_xb2a_plan_cost.test.mjs
tests/gfx_xb2a_polish.test.mjs
tests/gfx_xb2a_provides.test.mjs
tests/gfx_xb2a_shopfront.test.mjs
tests/gfx_xb2b_cards.test.mjs
tests/gfx_xb2b_lods.test.mjs
tests/gfx_xb2b_materials.test.mjs
tests/gfx_xb2b_provides.test.mjs
tests/gfx_xb3_budget.test.mjs
tests/gfx_xb3_catalog.test.mjs
tests/gfx_xb3_deferrals.test.mjs
tests/gfx_xb3_ktx2.test.mjs
tests/gfx_xb3_pool.test.mjs
tests/gfx_xb3_programs.test.mjs
tests/gfx_xb3_pure.test.mjs
tests/gfx_xb3_static.test.mjs
tests/gfx_xb9_audit.test.mjs
tests/gfx_xb9_boot.test.mjs
tests/gfx_xb9_convert.test.mjs
tests/gfx_xb9_mapping.test.mjs
tests/gfx_xb9_shared.test.mjs
tests/gfx_xb9_worker.test.mjs
```

## Scope, assets, brands and default path

Only the eight allowed files change; no fixture files were needed. `static_gates.json` verifies the allowlist, append-only KNOWLEDGE, protected hashes, no runtime edits, no KTX2/GLB/texture manifest. In particular budget.js is byte-identical, SHA `8d66cddb6c54faa1eef59f1e1d2142c36dd75a846bcdaac2c86a566f5e7035ed`. Materials/provenance/deferrals and all other content are unchanged.

`node tools/check_assets.mjs` exits 1 on base and final, with byte-identical stdout/stderr (stdout SHA `85b43ca4cc362d043b9918487f9b55b0f981cd405c3990173ce81b974115041e`). The archived box lacks the pinned assets-storage Git object; this is the required equality check, not a claim that unavailable assets passed. The changed-file brand scan has no new hits (`brand_comparison.json`); added-line secret scan has zero matches (`secret_scan.json`). No API keys are written.

The default game path is unchanged. shared.js:11–13 fetches residency only when loadMaterialInputs is called; gfx/lm/index.js:4 returns before that call without the materials flag, and js/lm/index.js:201–203 gates that import. lod0.js:2 statically imports residency but has only the internal lod1.js/lod2.js incoming runtime-source imports; no default game entry imports the kits. flags.js starts with an empty set for an absent gfx2 query (also ?gfx2=0), verified in static_gates.json. All js files are unchanged; `default_path.log` records the source anchors and incoming kit imports. No diag/tour or browser/GPU run was performed.

Changed files:

- `KNOWLEDGE.md`
- `content/gfx/material_residency.json`
- `docs/XB3R_REPORT.md`
- `docs/gfx/XB3_MATERIALS.md`
- `tests/gfx_xb3_budget.test.mjs`
- `tests/gfx_xb3r_selection.test.mjs`
- `tools/gfx/kit_use.mjs`
- `tools/gfx/material_budget.mjs`

## Reproduction and handoff

```sh
node tools/gfx/type_buildings.mjs --core --out /work/evidence/xb3r/typing
node tools/gfx/kit_use.mjs --jobs 1 --index-cache /work/xb3r/index-cache --out /work/xb3r/index.json.gz
node tools/gfx/material_budget.mjs --catalog content/gfx/materials.json --types /work/evidence/xb3r/typing/types_core.json.gz --residency reduced --selection used --jobs 1 --index-cache /work/xb3r/index-cache --out content/gfx --evidence /work/evidence/xb3r/used
node tools/gfx/material_budget.mjs --check --index-cache /work/xb3r/index-cache
node tools/gfx/build_materials.mjs --design /work/xb3r/design83 --xd6 /work/attach/X0eT-in/XD6 --out /work/xb3r/cat83
```

The evidence scripts reproduce table extraction, sample equality/audited reuse, the f789 future bound and all gates; raw logs and compressed indices remain under evidence. The caches and temporary design/output directories themselves are not committed.

Open items for the orchestrator:

1. X0eT2 accepts exactly the 15 deferred rows; what-if (a) is its capacity evidence. This job retains decision B’s catalogue/deferrals.
2. Run material_budget --check after merging XB2bcFU (LOD1/LOD2/cards), XB2c if it regenerates plan/cards or changes default build options, XB2aART (parts/plan/cards), XB10b if it patches kits, XB8c1 (budget EOF is a cited source; expect only source-SHA regeneration if values stay unchanged), E3c2 (regenerating used now costs one uncached full index), and any catalogue change. Non-default options need an explicit new capacity proof.
3. XB8b2 CITYX LOD1 roofs are outside the core index/check: prove their uids are contained in the profile far set or reserve separately like XB9.
4. XB2a follow-up must wire xd2-f789 resolver references and rerun the capacity gate; use what-if (b) as the specified future bound. No wiring decision is made here.
5. Owner decides whether any full-resolution default combinations from (c) should be selected. Reduced remains the shipped option.

STATUS: GO
