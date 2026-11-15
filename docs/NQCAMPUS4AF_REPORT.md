# NQCAMPUS4AF — B2 campus fix round

The F1–F6 corrections are complete as an internal draft for owner review. The owner package has been regenerated and visually checked. Shipping still requires the owner's B2/B3 approval under APPROACH; this job performs no push, deployment, release or asset repin.

## Inputs, ancestry and scope

- Pinned regression base: `c5f28a31196dcf1a86801b0294e9b6dfa64b6dfd`; the local `noibo` ref was never used as the diff target.
- Completed 4A `85360bebb191aebc223bc54afe29379be3cc8d8a` was merged first in `a055185c5`. Scope for this fix round is measured against that merged tree, as APPROACH §11 requires.
- Implementation commits: `ab5c93834`, `6e2f4c9d5`; the final incidental census correction is `4b5b17753`. The final report is a subsequent documentation-only commit.
- Read CLAUDE.md, relevant KNOWLEDGE.md and the supplied APPROACH_NQCAMPUS4.md / pointer. The APPROACH and N036/N129 files arrived in the attachment directory during verification and have now been read/viewed; there is no remaining missing-input blocker. Source paths and hashes are in `E/reviewer-input.json`.
- F2 explicitly supersedes APPROACH trap 10's earlier closed-central-leaf instruction and authorizes the generic pier banners. The owner approval gate remains in effect.
- Positions continue through the numeric v2b copy → generator → generated plan/site. The final generated plan reproduces byte for byte (`plan-reproducible.json`). No world coordinates were added to the model. Lot, streets, sidewalks, LM_POLY, mapdata, other landmarks, registry/budget rows, global caps and ASSETS_SHA are unchanged in this round. The only event module edit splits the existing registered headline across the two G1 pier cards, as F2 requires.
- E = `/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS4AF`. Owner photos stay in E and are used only as evidence/sheet panels. All model textures are authored; no drone, satellite, event-reference or third-party photograph is used.

## F1–F5 changes and measured evidence

| Finding | Final result | Before/after evidence in E |
|---|---|---|
| F1 D3 | One two-storey block on the unchanged v2b polygon; eave **8.60 m**, ridge **10.77 m** throughout, replacing the 12.70/15.36 m south tower. North hip / south gable, ochre pediment with white rim. Four green door leaves including transom **2.80 m**, three red steps to **0.48 m**, flanking windows, cornice centre **3.48 m**, one high arched green window. West: large ground windows and one wide upper arched window; east: two rows. D2 retained. PC03 override logged against N036/N075/N129/N028. | [F1 crop](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS4AF/crops/F1_D3.jpg); `preview/D3_front.jpg`; `survey_d3.json`; `deviations.json` |
| F2 G1 | Ochre piers with white base/capital/trim, real segmental opening: spring **3.00 m**, crown **4.10 m**, ridge **6.92 m**. Cream street board has exactly the two required red name lines, reading correctly. Main leaves open inward; thin **0.07 m** colliders lie beside the piers. Central clear opening **4.20 m**; both pedestrian arches **1.80 m** with open leaves. Side walls connect to gatehouses. The registered event headline is split into vertical “Tri ân” / “20/11” pier banners. | [F2 crop](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS4AF/crops/F2_G1.jpg); `owner/B2_N032.jpg`; `owner/B2_G1_bo_sung.jpg` |
| F3 G2 | Real segmental arch, spring **2.90 m**, crown **3.95 m**, passage **5.60 m**. Ochre piers, blank cream board and retained red-tile roof. | [F3 crop](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS4AF/crops/F3_G2.jpg); `owner/B2_N136.jpg` |
| F4 yard | M1–M5 keep their footprints and use **#9a5546**, the existing authored interlocking paver joints and paving material/roughness. X1 keeps its diameter and becomes two **0.12 m** dark-red rings, inset separation **0.32 m**, **0% fill**; pavers remain visible through the centre. No disc, logo or text. | [F4 crop](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS4AF/crops/F4_yard.jpg); `owner/B2_N037.jpg`; topdown and aerials |
| F5 apparent canopy | Identified as **D7_arcade**, with D7_floor_1 / D7_roof soffits. The old D9 pose was inside D7 at a grazing angle. Actual crown-to-soffit separation is **0.020 m in every bay at both tiers**; no intersection or coplanar overlap was found. Geometry is retained and a yard-side second view is supplied. | [F5 second view](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS4AF/crops/F5_D7.jpg); `owner/B2_D7_soffit.jpg`; emitted-vertex regression |

N036 survey: at 1448×1086, the central door including transom is approximately 146 px; threshold-to-cornice approximately 168 px. The 2.8 m reference gives approximately **3.22 m above the threshold**, with ±0.3 m uncertainty for perspective/occlusion. The chosen model band is 3.48 m above grade (3.00 m above the top step). Upper heights use F1's explicit 8.6/10.77 m decision; the partially masked photograph is not presented as a precise rectified upper-height survey. N129 confirms the low tile eave and wide upper arched window. See `survey_d3.json` and `review/N036_D3_survey.jpg`.

## F6 and owner package

`E/cameras.json` remains byte-identical to 4A: SHA256 `64ef85f7b049763936e023c91e2e453367aacdb9456d00f423273dfc5a8df1ab`. The eight comparison sheets retain their frozen photo pose. N079 and N136 themselves now contain a third T3 panel and a small frozen T1 panel.

- N079: the extra view discloses in Vietnamese that D4 is hidden for this capture. The capture removes only rendered D4 triangles (325 stucco, 260 sign, 48 louvre, 9 roof), reveals the D8 gable/lane, then restores all indices. Runtime geometry/colliders are unchanged. Evidence: `capture-hidden-D8_D4_bo_sung.json`.
- N136: the extra pose shows all four D1 window rows and the D9 ramp. Both original frozen views remain unchanged.
- The primary owner images are [aerial 1](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS4AF/owner/B2_tren_cao_1.jpg) and [aerial 2](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS4AF/owner/B2_tren_cao_2.jpg). `owner/` contains **15 JPEG sheets**, all **1600 px wide**: topdown; eight frozen comparisons; G1/D8_D4/D9 supplements; the F5 D7 second view; two new T3 aerials. Captions/legends use HTML/canvas, with no SVG text. Time is **13:30**.
- Aerial 1: camera `[-164,47,278]`, target `[-230,1,268]`, horizontal FOV 104°, approximately 45 m above grade and pitch −34.6°, east of G1 looking WNW. Aerial 2: `[-190,47,201]` toward `[-240,0,260]`, FOV 100°, from the street corner looking SW. All **26,822 emitted vertices plus lot corners** fit both frames; maximum absolute NDC x/y **0.9383/0.7371** and **0.6319/0.9004** (`framing.json`).
- `owner/B2_di_bo/`: **391 JPEG q85 frames**, 1280×720 at 15 fps, approximately **26.1 s**. Real production input follows sidewalk → open G1 centre → Y4 → axis → X1 → S1 → P1; it finishes on P1 at y=2.8. No MP4/ffmpeg was used. Playback/telemetry are included.
- `owner/B2_tom_tat.txt` has **13 Vietnamese lines**. All 15 owner images and five crops were opened. Every walk frame was reviewed through ten contact sheets, with six full-resolution keyframes also opened; the NQ tour frame was opened. F1–F5 are visible in the relevant sheets. `visual-self-check.json` records image hashes and observations.

## Gate results

All campus measurements below use the delivered geometry. Native captures identify `__hp.gpu = ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)` and record their tier. GPU work holds the shared gpulock. Wall-clock frame time on this shared host is not a certification gate.

| Gate | Result and evidence |
|---|---|
| A1 footprints | PASS T1/T3. Fourteen emitted collision/support envelopes against the independently transformed numeric reference; maximum Hausdorff **0.044650 m**, maximum area error **0.229814%**. D3 footprint unchanged. `layout-summary.json`, focused layout tests. |
| A2 heights/details | PASS T1/T3, including new whole-length D3 **8.6/10.77**, south gable/steps, actual G1/G2 arch rays, open leaves, D1 four rows, existing D4/D9/P1/clock details. `regression-plain-final.log`, `regression-preload-final.log`, A6 logs. |
| A3 full-world sightline | PASS: three eye points including the central passage, **[0,0,0] hits at both T1 and T3**, with the complete rendered scene, trees and event props present. `sightline_T1.json`, `sightline_T3.json`. |
| A4 geometry | PASS T0/T1/T2/T3: **6696/6696/9111/9160 triangles**, six calls, zero invalid values, bad normals, degenerates, duplicate triangles, outside-lot vertices or coplanar overlaps. `geometry-T*.json`. |
| A4 ground/streets | PASS. Expected exposed ground **5074.570079 m²**, emitted **5073.721756 m²**, error **0.0095813% of lot area**; maximum support seating error .04 m. Actual renderer's **65 nearby road/sidewalk triangles: zero overlap hits** T1/T3. D8–D4 lane minimum **2.445230 m**. |
| A5 walking | PASS T1/T3: all **11 routes** finish with real input; static capsule radius .35 m, spacing .25 m, minimum clearance **.453503 m** at S8. New central route clearance **1.848377 m**; Y4→D3 remains available. All **nine negative walks** block: four frontage panels, two gatehouses, D2, B1 and P1 edge. `live_routes_T*.json`, `negative_live_T*.json`. |
| A6 focused tests | New F1–F5 regression passes both plain Node and preloaded, at T1/T3. It fails on pinned BASE and exact 4A for actual old geometry/access, not a setup error. The new test self-registers first. Broad focused plain/preload: each **823 tests, 810 pass, 1 fail, 2 cancelled, 10 skip**; the three inherited failures reproduce on pinned BASE (portrait-size fixture and two NQNAME pending-Promise cancellations). No new/changed campus assertion fails. |
| A7 budgets | PASS; see ledger below. Global caps and registry rows unchanged. |
| A8 integration | `waterbfs` PASS (all five waterways), also rerun under an outer GPU lease. `diag`/`tour` reproduce the same unique offline 404 diagnostics on pinned BASE; tour supplies 27 frames including NQ. Brand and both i18n CI checks exit 0; planBuild **errors=[]** for phocang and default. |
| A9 owner review package | PASS for preparation/visual self-check; owner approval to ship is still pending. Frozen cameras retained, all sheets rerendered, F6 third panels and both aerials supplied. |
| A10 scope/regression | Own changes fit 4A's scope plus the five-line incidental census fixture below. Full selector run and a supplement for that final fixture are recorded below; no full suite was run. |

The broad A6 command covers `tests/nqcampus*.test.mjs`, `tests/nq/*.test.mjs`, `tests/schoolpack/*.test.mjs`, both landmark-budget tests and `tests/pages/build_pages.test.mjs`, once plain and once with `--import ./tests/net/register.mjs`. Logs: `a6-plain-final.log`, `a6-preload-final.log`, `a6-BASE-final.log`. The new negative controls are `regression-BASE-final.log` / `regression-4A-final.log`; both fail at both tiers. The final census tests pass **8/8** in `census-updated.log`.

## Budget delta versus 4A

| Tier | Campus 4A → 4AF | Delta | Campus cap / calls | All-landmark raw + actual queued flames = ledger | Global cap / headroom |
|---|---:|---:|---:|---:|---:|
| T1 | 6381 → **6696** | **+315** | 8900 / **6 ≤ 8** | 138711 + 562 = **139273** | 142000 / **2727** |
| T3 | 8651 → **9160** | **+509** | 30000 / **6 ≤ 8** | 308013 + 1056 = **309069** | 340000 / **30931** |

`budget-ledger.json` includes queued flames exactly as `tests/lm/nhaken2g_caps.test.mjs` does. Native N032/N037 render calls are unchanged versus 4A: T1 **375/302**, T3 **342/273**. Measured texture bytes are unchanged: T1 **225868245.33**, T3 **703549226.67**, delta **0 bytes** at both views. Materials/campus calls remain six; no new texture is allocated. `scene-deltas-vs-4A.json` records tier/GPU for each row.

The six seeded legacy yard trees remain absent with procedural campus active; `?lmproc=off` restores the identical six records at both tiers. Procedural mode retains fourteen surveyed campus roots (`legacy-trees-final.json`, `legacy-trees-comparison.json`). An independent full-world comparison against pinned BASE proves that **all 8434 roots outside the exact NQ lot retain identical scalar records and publication order**, using the existing canonical 0.1 mm hash method. T1 hash `e429f76543853a043e3f089987fff0dc1b0fb5d1089fd7146b4a00d12cbaa219`; T3 `86c997896f8c843505e5e10281fb5131463bbbec9264fbc8cee8c0cf87a5eba9`. See `tree-scope-comparison.json`.

## Selector and inherited failures

Required command: `timeout 6600 node E/test_select_force_exit.mjs --base c5f28a31196dcf1a86801b0294e9b6dfa64b6dfd --run`. The E-only wrapper invokes the supplied `/Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs` and adds only official Node `--test-force-exit` to test children. Selection and assertions are unchanged. Initial selection: **895/1906 files, full=no**. The final plan remains the exact same 895 files; no newly selected test was missed after the capture/census edits (`selector-plan-comparison.json`).

```text
TEST_SELECT pass=9661 fail=38 files=894 ms=4125021 skip=30
TEST_SELECT pass=847 fail=4 files=72 ms=494670 skip=4
```

The first line is the required pinned-base selector run (`test-select.log`, exit 1); the second is the final census-file supplement (`test-select-census-final.log`, exit 1). The first selected 895 files and ran 894 after the documented Darwin quarantine; the supplement selected 73 and ran 72. Their nonzero exits are retained honestly.

The initial run's four CENTRALSTRIP/CIFIX105 cases exposed the old strip snapshot. This is a campus census change, not base/env: four required NQ roots cross z=260 while every root outside the exact NQ lot remains identical. The permitted five-line fixture correction makes both files pass, and its selector supplement was run on the final code commit.

The initial run reports **38 failing/cancelled cases in 19 files**: **four resolved census cases** and **34 inherited base/env cases in 17 files**. The final fixture supplement has four inherited cases and no campus failure. No case remains unclassified; case locations and raw-log matches are in `selector-failures-classified.json` and `selector-supplement-classified.json`.

| Selected file | Cases | Classification / matching failure | Pinned-BASE proof or resolution |
|---|---:|---|---|
| `server/test/i1a_economy.test.js` | 1 | Linux /work/i1a-restart-XXXXXX missing. | `selector-BASE-server.log` |
| `server/test/i1e_internal.test.js` | 1 | Linux /proc/self/task/PID/children absent. | `selector-BASE-server.log` |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 2 | Same minimizedReplay.verified=false at line 18 (isolated BASE/candidate reruns) and child-rss-ceiling/resource-baseline at line 44. | `selector-BASE-nx140-throw.log`, `selector-BASE-nx140.log` |
| `tests/a10_lm_night.test.mjs` | 1 | Inherited exact floating-point/hash oracle failure. | `selector-BASE-root.log` |
| `tests/centralstrip_integration.test.mjs` | 2 | Resolved: old 7298-tree strip snapshot; final census rerun passes. | `census-updated.log`, `test-select-census-final.log` |
| `tests/e3b_buildings.test.mjs` | 1 | Missing audit/herokit_keep_v1.json; reproduced in the same sparse-input environment, restoring our BASE archive copy afterwards. | `selector-BASE-e3b-matched-env.log` |
| `tests/gfx_xb2c_health_world_t1.test.mjs` | 1 | Both cache profiles pass; same unique missing-asset/console errors fail aggregate (selector-gfx-comparison.json). | `selector-BASE-root.log` |
| `tests/gfx_xb2c_health_world_t3.test.mjs` | 1 | Both cache profiles pass; same unique missing-asset/console errors fail aggregate (selector-gfx-comparison.json). | `selector-BASE-root.log` |
| `tests/gfx_xb5bsl_slices.test.mjs` | 1 | Same pre-existing hash mismatch. | `selector-BASE-root.log` |
| `tests/lm/cifix105_oracles.test.mjs` | 2 | Resolved: old campus-dependent strip census; final census rerun passes. | `census-updated.log`, `test-select-census-final.log` |
| `tests/nq/nqname_identity.test.mjs` | 2 | Two identical pending-Promise cancellations. | `a6-BASE-final.log` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | Linux prctl supervisor unavailable on Darwin. | `selector-BASE-root.log` |
| `tests/pages/build_pages.test.mjs` | 1 | Same D_portrait_man_ga.webp size 10650 versus expected 42648. | `a6-BASE-final.log` |
| `tests/pages/rgclean3g_slice.test.mjs` | 2 | Two identical pending-Promise cancellations. | `selector-BASE-other.log` |
| `tests/v2/i1e_activation.test.mjs` | 1 | Linux /proc absent. | `selector-BASE-v2.log` |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | Linux /proc/prctl supervisor requirement. | `selector-BASE-v2.log` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | Linux /proc/prctl supervisor requirement and identical startup assertion. | `selector-BASE-v2.log` |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | 8 | Linux /opt/box/game-shot.mjs owner fixture unavailable. | `selector-BASE-v2.log` |
| `tests/world1_ridge_dragons.test.mjs` | 1 | Same Chùa Dư Hàng buffer hash mismatch. | `selector-BASE-root.log` |

NX140 detail: the first BASE run passed the synchronous probe and failed the asynchronous one, demonstrating probe variability. A throw-only rerun on each tree then failed the **same line 18 assertion** (`false !== true`). The valid-sequence case fails identically on both with `child-rss-ceiling`, case `resource-baseline`, at line 44. No server or fuzz-helper source changed (`nx140-source-comparison.json`). The inherited asynchronous-only failure on the BASE rerun is additional context, not included in the candidate's 34-case count.

Selected existing browser tests were run headlessly as required. Their software-renderer test output is only a regression result; all campus GPU/image claims above come from the native Metal captures. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is the selector's known /proc quarantine, classified base/env for Linux CI to rerun. Waiting for a test slot was allowed; no full suite was requested or executed and SELECTOR_FULL_SKIPPED is not applicable.

`diag` returns exit 1 with the same seven offline 404 lines on candidate and BASE. `tour` returns exit 1 with the same two unique error signatures (404 and missing lechan asset), 14 candidate/18 BASE retry lines. `waterbfs` is exit 0 on both. Brand: zero hits. JS i18n strict debt: **9036 on both**, zero new or removed fingerprints; content CI has 167 inherited findings and exits 0. Source/text provenance checks pass **20/20**. Evidence: `diagnostics-comparison.json`, `selector-gfx-comparison.json`, `i18n-comparison.json`, individual raw logs, `pages-plans.json` and `integration-text.log`. No text-checker code was changed.

## Incidental

`tools/qa/centralstrip/baseline.json:7`, `:8`, `:58`, `:59`, `:108`: **five changed lines**, no assertion logic changed. T1/T3 outside-strip count **7298 → 7302**, hashes **52719962… → bd92d7e1…** / **5673e60b… → 0458dc7f…**, with an explanatory note. These are the four surveyed NQ roots crossing the strip census boundary; the exact campus lot, all 8434 external roots, global vegetation/cost/call caps, traffic and protected palms remain unchanged. This uses the task's CENSUS INCIDENTAL allowance and APPROACH §8's measured-oracle rule. Full before/after hashes are in the fixture diff and `tree-scope-comparison.json`.

The 4A import already contained its separately documented one-line material census entry (`content/gfx/lm_materials.json`); this round does not edit that file. No other incidental edits were made.

## Test oracles updated

No test was deleted/skipped and no unrelated assertion or cap was weakened. References below are current file lines; the two count-ledger files outside the narrow model scope were already 4A-owned oracles.

| File:line | Before → after | Cited decision |
|---|---|---|
| `tests/nqcampus4_layout.test.mjs:8` | Old route helper → F2 route helper | F2 open central route |
| `tests/nqcampus4_layout.test.mjs:67` | D3 split 8.6/12.7 eaves, 10.77/15.36 ridges → one 8.6/10.77 block | F1 photo override of PC03 |
| `tests/nqcampus4_layout.test.mjs:103` | Ten routes → eleven including G1_central | F2 |
| `tests/nqcampus4_layout.test.mjs:108` | Central leaves must block → central clearance ≥ .45 m | F2 explicitly reverses the old closed-gate oracle |
| `tests/nqcampus_fufu.test.mjs:53` | 11 stair features → 12 | F1 adds three supported D3 red steps |
| `tests/nq/nq11_yard.test.mjs:109` | 1520/1784/6056/6944 → 1532/1796/6068/6956 triangles | F2 two pier cards replace one passage card |
| `tests/nq/nq11_yard.test.mjs:244` | Same old triangle vector → same measured new vector; off-window subtraction retained | F2 |
| `tests/nq/nq11_yard.test.mjs:373` | Awning cards indexed 5,6 → 6,7; height requirement retained | F2 extra pier card shifts later card indices |
| `tests/nq/nqflagfix.test.mjs:56` | Campus 6381/8651 → 6696/9160, still six calls | F1–F3 measured geometry |
| `tests/lm/nhaken2g_caps.test.mjs:25` | Ledger 308560/138958 → 309069/139273 | F1–F3; actual queued flames and caps retained |
| `tests/nx142_lm_budget.test.mjs:116` | Campus delta −6315/−1407 → −5806/−1092 | F1–F3; no budget-row change |
| `tools/qa/centralstrip/baseline.json:7` and `:8` | T1 7298 / 52719962… → 7302 / bd92d7e1… | Required 4A v2b trees, APPROACH §8; incidental census |
| `tools/qa/centralstrip/baseline.json:58` and `:59` | T3 7298 / 5673e60b… → 7302 / 0458dc7f… | Same measured campus-only change |

## Remaining owner items

B2 is ready for the orchestrator to send to the owner. The owner has not yet written “duyệt”; no OWNER_APPROVED line is claimed. Night yard lighting/contrast and HUD/minimap overlap remain 4B work exactly as dispatched. B2 geometry keeps the simplified authored surfaces appropriate to this massing review.

STATUS: GO
