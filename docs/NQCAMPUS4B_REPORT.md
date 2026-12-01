# NQCAMPUS4B — owner B2 corrections and facade depth

Date: 16/11/2026. Branch: `mac/NQCAMPUS4B`. Pinned BASE: `ac3306670e2030e52d5383dc571fad8dd8ba0525` (merged 4AF). Runtime implementation: `aab109503` plus final roof completion `d6bfdfb20`; final validation/report commit: recorded in the local branch log.

Evidence root **E**: `/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS4B`. This report is duplicated verbatim at `docs/NQCAMPUS4B_REPORT.md` and E. The result is an internal B3 draft for owner review. APPROACH §10b is respected: D3 remains one two-storey block; G1 central leaves remain open. No B3 owner approval or release approval is claimed.

## Owner remarks and survey decisions

| Owner remark / task | Delivered change and measured numbers | Evidence |
|---|---|---|
| 0 — freeze the survey | `survey_b3.json` was frozen at 02:54 UTC before the build, with photo IDs, pixel annotations, scale references and uncertainties; D2 has its separate `survey_d2.json`. Every override of v2b is in `deviations.json`, including inherited decisions and the superseding 4B rows. | Both surveys; `camera-fence-solves.json`; `base-archive-proof.json` |
| 1a — D2 protrudes through the fence | Clip only the east end to a line parallel to W1, **2.50 m from its centre line**. Retain the original north face line, west end and south edge line. The raised inside corner planter/tree is restored, bringing campus trees **14 → 15**. | `survey_d2.json`; independent layout oracle; N027/N028/N139 sheets; both aerials |
| 1a/1b — setback and height uncertainty | N139 gives approximately **2.7 ± 2.1 m**; N028 admits an alternative reading **6.2 ± 3.0 m**, with uncertain D2/D3 identification. No two independent solutions agree within 1 m, so the specified **2.50 m** starting decision is retained and both readings are disclosed to the owner. No N141 fence-panel count is converted to setback. Parapet estimate after depth-ratio correction: **9.7 ± 1.4 m**; approved height stays **9.42 m**, because the >1 m / ≤±0.5 m change threshold is not met. | `survey_d2.json`; `cameras_b3.json`; `owner/B3_tom_tat.txt` |
| 1c — D2 needs a red roof | Real `tileFR` hip roof, long ridge along NĐC, **27°** pitch, **1.80 m** inset, ridge **9.42 m**, eaves behind the parapet. Tiles do not rise above its silhouette. They are evident in the aerials and hidden behind the parapet from the fitted N141 street view. | `owner/B3_tren_cao_2.jpg`; `owner/B3_N141.jpg`; emitted tile-range regression |
| 1d — D2 facade | One closed NĐC face: blind arches/pilasters at ground level, **1.60 m** cantilever slab with panel band, glass recessed **0.22 m**, frieze/parapet/cornice. The south west-part face remains closed with blind moulding and iron ladder; T3 west panels have white moulding. D2 still blocks the negative crossing. | N139/N027/N028 sheets; `negative_live_T*.json` |
| 2 — D4 fence alignment | Translate the south loggia endpoint to **0.65 m from W2 centre**, then rotate the complete tile block and eight-bay loggia approximately **−4.21° around that endpoint**. The front is parallel to W2. Lane width: **3.430 m north / 2.204 m south**, above the 2.0 m gate; the south width remains below PC06's rough 3.5–5 m estimate. **North shift not applied:** the N187 fence fit does not identify an unobscured ground/north corner tie. | `geometry-T*.json`; `owner/B3_N187.jpg`; N039/N079 and aerial sheets |
| 3 — clock pediment too steep | Outer dark fascia top: **8.550 m span**, **2.600 m rise**, **31.307° pitch**, base **10.400 m**, apex **13.000 m**, below main ridge **13.100 m**. Verge forward **0.750 m**, vertical fascia **0.45 m**, cream raking moulding **0.30 m**, recessed tympanum, stepped panel/ribs, white ring/stem and two X-braced consoles. Cross-roof planes close back into the continuous main roof through their actual valley. | `gate-summary.json`; [pediment close-up](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS4B/owner/B3_PEDIMENT_phong_to.jpg) |
| 3 — clock position and D6 jog | Static dial centre **10.50 m**, radius **0.52 m**, ring outer radius **0.65 m**. C1 point is the emitted front dial centre; ring/stem/ribs are outside its feature. D6 central projection **0.55 → 0.10 m**, since N041/N062 show no clear return/eave jog. D6 eave remains **10.40 m**; the rough photo reading **11.3 ± 0.8 m** is report-only. | `survey_b3.json`; full-world rays; N041 sheets |

The current specification supersedes the earlier “giữ bề rộng chân trán” reading: the new **8.55 m base is wider** than the old 6 m model. This is stated in the Vietnamese owner summary. The photos, rather than a snap to 8.93 m bay centres, control the toes.

N079, with D4 rendered and the frozen camera unchanged: D8 east-front foot and eave both have **zero D4 occlusion hits**; D4 west wall enters the left frame. Its far-end foot projects to approximately **(161.56, 804.79)** versus photo x≈145 / y650–720: **+16.56 px horizontally, +84.79 px below that range**. This remains a report-only mismatch. See `N079-framing-report.json`.

## Depth tasks

| Task | Final implementation |
|---|---|
| 4.1 C2 | The geometry and clock corrections above, including real fascia/soffit/roof returns at T1. |
| 4.2 arcades | D7/D8/J1/J2 shafts **1.15 × 0.60 m**; D4 **0.80 × 0.45 m**, eight bays retained. Segmental rise/span **0.15**; wing storey **4.05 m**. T3 capitals **0.50 m** high with **0.09 m** overhang and real arch returns. T1 retains box shafts and uses painted/flat arch trim. |
| 4.3 roofs | `roof()` now emits overhang, separate fascia/soffit, ridge caps and **T3 diagonal hip caps 0.16 m wide /0.025 m crest lift** derived from the active roof-plane intersections. D6 **0.70 m**; D7/D8/J2 yard side **0.95 m**; other eligible edges **0.50 m**. D2 is behind its parapet; D1 street side **0**, gatehouse fronts **0.25 m**. No roof leaves the lot or reaches a road. Folded hip-cap rims at acute corners project up to **0.037815 m** past the tile-plane footprint; all required fence/lot/road audits include these vertices and pass (`hip-cap-proof.json`). Gate canopies also have a closed central underside. |
| 4.4 window cards | Preserve the same registered `nq_louvres` material object/key; replace only its map. Authored full-panel frames, inner shadows, sills and green shutters, with arched variants for D6/D3 and per-panel UVs. Map sizes **512² T1 / 1024² T3**; no owner-photo pixels become textures. |
| 4.5 stage | Opening **6.00 m**, reveal **0.25 m**. Canopy front **1.00 m from the base wall**, underside **3.95 m**, clearing the fixed event backdrop at 1.10–1.20 m / top3.80 m. Event-mode capture supplied. |
| 4.6 G1 | Inner pier faces stay at |u|=**2.10 m**; shafts **0.80 m**, pedestrian clear width **1.65 m**, offset **3.725 m**, arch crown **3.50 m**. Board stays in the existing 4.19–4.94 m zone; gatehouses stay fixed. Photo shaft/passage ratio **0.22**, achieved **0.1905**. New opaque dark-backed leaf cell avoids distant dotted bars. Pier front plane and existing event banners remain aligned. |
| 4.7 D6 upper windows | T3 real arched holes, shutter planes **0.225 m** behind the wall, **0.20 m** archivolt / **0.05 m** projection, keystones and **0.15 m** sill projection. |
| 4.8 fences | W1–W3 planes unchanged. All tiers have **0.30 m** coping zone, relief≤**0.10 m**, and **0.18 m** plinth with0.05 m projection. T3 adds0.35 m pilasters,0.50 m capitals and keystones. G1 side panels have coping/plinth. Yard-side relief is included in building clearances. |
| 4.9 upper rails | 0.9 m upper rail/parapet in the pier plane, painted panel cells and coping face. |
| 4.10 D6 linear relief | Horizontal string course/cornice and sill ledges; full-height bay-boundary strips removed. T1 string course is painted to protect its triangle allowance. |
| 4.11 D3 | Remains **two storeys, eave8.60 / ridge10.77 m**. T3 south pilasters, rake/string-course relief and wider side windows; no third storey. |
| 4.12 D1 | **0.18 m inward** street reveals and flush/recessed sills. Street cross-gable gets fascia/moulding without forward projection. Zero outside-lot triangles. |
| 4.13 D8 east end | Close the open end frame with a solid bay, stair arch apertures, blind relief and door. |
| 4.14 yard bands | Vertex colour **#9a5546 → #96584a**, about10% less saturation, same shared `nq_paving` material. Uncalibrated N037 patch ΔE76 **36.8127 → 33.6507**; still more saturated than the photo. `band-colour-measurement.json` records boxes, medians, filtering and lighting limitations. |

The initial depth implementation was committed in `aab109503` at03:50 UTC. Final review completed the diagonal hip caps in `d6bfdfb20`; runtime geometry froze at **05:02 UTC**, before T+170 (**05:36 UTC**). All final native captures, geometry/budget gates and the pinned-base selector were refreshed on that revision. T1 omits arch underside returns/capitals and paints its string course. No mandatory task was dropped.

## Acceptance gates

Native evidence records `__hp.gpu = ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)` and the tier for every measured row. All real GPU work uses the shared gpulock. Node geometry counts are deterministic audits, cross-checked against those native tier builds; shared-host frame time is report-only.

| Gate | Result |
|---|---|
| A1 independent layout/heights | PASS T1/T3: fourteen collision/support envelopes versus an oracle independently derived from numeric JSON. D2/D4 derivations, C1 front point and G1 pedestrian centres are reimplemented in `reference()`, without importing the generator/generated plan. Max Hausdorff **0.044650 m**, max area error **0.229814%** (inherited boundary seating); D2/D4 errors are below10⁻⁸ m. Approved heights retained except the specified C2/C1 corrections. |
| A1 full-world clock sightline | PASS: **[0,0,0] hits at T1 and T3** from the central and both pedestrian eyes to the new dial centre. Campus walls, actual installed tree instances, flagpole and event props are present. `sightline_T1.json`, `sightline_T3.json`. |
| A1 geometry/ground/access | PASS T0–T3: triangles **7571 / 7571 / 15275 / 15275**, calls6; zero NaN, bad normals, degenerates, duplicate triangles, coplanar overlaps or outside-lot triangles. Expected exposed ground5100.847543 m², emitted5099.874283 m²; error **0.0109924%** of8853.97 m² lot. All **11 real-input routes** finish and **nine negative crossings** stay blocked at both tiers. Minimum static route clearance0.453503 m; central route1.846866 m. |
| A2 clearance/parallelism/streets | PASS T1/T3: every selected building/roof/eave/relief vertex clears the overlapping fence spans by≥0.2 m after inner half-thickness and relief; minimum **0.249017 m**. D2 east∥W1, north∥W3; D3 east∥W1; D4 front∥W2; D1 street face∥lot edge within1°. Actual native renderer's **65 nearby road/sidewalk triangles: zero campus overlap hits**. `geometry-T*.json`, `gate-summary.json`. |
| A3 owner corrections/depth | PASS emitted geometry: red D2 `tileFR` roof under parapet; corrected footprint; D4 pivot/alignment; measured C2 fascia profile/front verge/dial; real soffits, wide piers and T3 window reveals. N079 offset and weak camera fits are disclosed rather than promoted to hard gates. |
| A4 budgets | PASS; ledger below. Registry, global caps and material keys remain unchanged. |
| A5 tests/build | New depth regression passes **plain and preloaded**; every one of its six inner primary checks fails on pinned BASE at both tiers. Broad focused plain/preload: each **825 tests,814 pass,1 inherited failure,0 cancelled,10 skip**. The final emitted G1 pier-width assertion and T3 hip-cap checks were rerun in both modes; the six primaries were rerun against BASE. `waterbfs` passes; brand/i18n CI exit0; both build plans errors=[]. `diag`/`tour` retain matched offline errors. Selector details below. |
| A6 scope | All changes are in WRITE_SET. Numeric plan overrides are identical in generator+JSON; plan and site generation reproduce exactly. No content/assets/registry/caps/world/yard-decor/street-prefix/server/traffic edits. No push/deploy/release or asset repin. |

`gate-summary.json`, `layout-summary.json`, `geometry-T0.json` through `geometry-T3.json`, `live_routes_T*.json` and `negative_live_T*.json` contain the underlying rows. `generator-proof.json` and `site-generator-proof.json` prove generated-file reproducibility. A5 broad commands cover `tests/nqcampus*.test.mjs`, `tests/nq/*.test.mjs`, `tests/schoolpack/*.test.mjs`, the two landmark-budget tests and `tests/pages/build_pages.test.mjs`, once plain and once with `--import ./tests/net/register.mjs`. The new file self-loads the register as its first statement and dynamically imports repo modules afterwards.

The sole broad focused failure is `tests/pages/build_pages.test.mjs:263`: `D_portrait_man_ga.webp` has **10650 bytes versus42648**. `base-pages-proof.json` proves the same bytes/hash discrepancy in the pinned BASE blob; it is unrelated to the campus. Full logs: `logs/a5-final-plain.log`, `logs/a5-final-preload.log`. Final new regression logs: `logs/depth-gate-final-{plain,preload}.log`; negative controls: `logs/depth-gate-BASE-{plain,preload}.log`. All six primary failures are real old geometry/map behavior; The horizontal **G1 pier-width probes** at u±2.85 have **0 BASE hits /2 candidate hits**, both tiers; these confirm the widened shafts. The separate G1→clock sightlines remain unobstructed.

Integration: `tools/diag.mjs` exit1 has the same seven offline404 lines as the permitted 4AF BASE evidence; `tools/tour.mjs` exit1 has the same unique404/missing-lechan signatures and supplies27 frames including the opened NQ frame. `tools/waterbfs.mjs` exit0 covers all five waterways. Brand:0 hits. JS i18n CI:9036 inherited findings; content CI:167 inherited findings, exit0. Both `planBuild` targets **phocang/default errors=[]**. No checker was modified. See `diagnostics-comparison.json`, individual logs and `pages-plans.json`.

## Budgets versus 4AF

| Tier | Campus 4AF →4B | Delta / calls | Campus cap | Global raw + actual queued flames | Global cap / remaining |
|---|---:|---:|---:|---:|---:|
| T1 |6696 → **7571**| **+875 /6** |9000 registry;8900 layout; net≤+900|139586 +562 = **140148**|142000 / **1852**|
| T3 |9160 → **15275**| **+6115 /6** |25000 registry|314128 +1056 = **315184**|340000 / **24816**|

The HVT bridge remains separate at58326 triangles. All opt-in landmarks and the actual queued flame are counted; no removal credit or cap change is used. Campus tree count is15. **All8434 roots outside the exact lot are unchanged**, including publication order and canonical scalar hashes; the strip census stays7302 with identical T1/T3 hashes. No centralstrip fixture change is needed (`tree-scope-comparison.json`).

| Native metric, fixed N032/N037 views | T1 | T3 |
|---|---:|---:|
| Renderer calls before→after |375/302 → **375/302**|342/273 → **342/273**|
| Texture bytes before→after |225868245.33 →227260885.33|703549226.67 →709119786.67|
| Texture delta |**1392640 B /1.328125 MiB** ≤2 MiB|**5570560 B /5.3125 MiB** ≤8 MiB|
| Observed frame time |≈16.7 ms, report-only|≈16.7 ms, report-only|

Every native row carries its tier/GPU (`budget-ledger.json`, `scene_candidate_T*.json`). Material/campus calls remain6. The texture change is the per-panel authored window map, replacing the old64² repeating map; no new material is allocated.

Measured exclusive emitted-triangle deltas, including retriangulation/reparented features: arcades **+443/+919**, other roofs **+327/+519**, D2 **+195/+409**, C2/C1 **−126/−96**, fences **−22/+2575**, G1/G2/gatehouses **+33/+33**, D6 window features **+18/+396**, D6 wall/stage/linear relief **−24/+451**, D1/D3/D8 shells **+7/+885**, remainder **+24/+24** (T1/T3). Each buffer triangle is counted exactly once; these groups sum to **+875/+6115**. The custom static dial and T1 simplifications offset added depth. `feature-costs-T*.json` documents the grouping; these are measured final groups, not isolated per-patch estimates.

## B3 owner package and visual self-check

- [Open the B3 review index](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS4B/owner/index.html): all21 sheets, the Vietnamese summary and the walk-frame player are linked locally.
- [Aerial1](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS4B/owner/B3_tren_cao_1.jpg) and [aerial2](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS4B/owner/B3_tren_cao_2.jpg) reuse the exact 4AF cameras. Eight frozen photo comparisons are N032,N037,N039,N041,N042,N075,N079,N136; N079/N136 retain their disclosed supplemental third views.
- Eight fitted close-ups are N027,N139,N141,N028,N187,N031,N073 and PEDIMENT_N041. Every row uses≥4 photo ties, position≤4 m from its seed and eye1.4–1.8 m. `cameras_b3.json` freezes pose/FOV/pitch/roll and ties; `camera-proof.json` independently recomputes their residuals and constraints.
- [Before/after crops](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS4B/owner/B3_truoc_sau.jpg) compare C2, D2 aerial, D4/lane, one arcade bay, one window and a gate-side fence panel. All before pixels come from the existing4AF B2 sheets, with identical raw camera/crop coordinates; BASE was not rerendered for before crops.
- The [pediment detail](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS4B/owner/B3_PEDIMENT_phong_to.jpg) renders fresh native3200×2400 pixels at the unchanged fitted N041 pose/FOV, then crops to1600 px wide. The outer fascia has **898 source pixels**, exceeding500; this is not an enlargement of the original449 px fascia in the1600 px comparison frame. The original fitted comparison remains available.
- `owner/B3_event.jpg` demonstrates canopy/backdrop separation with event decor enabled. `owner/B3_di_bo/` contains **391 JPEG q85 frames,1280×720 at15 fps**, approximately26.1 s, along the attached4AF walk path using real input. The replay completes on P1, within0.156 m of the source endpoint (`walk-replay-proof.json`); no MP4 was encoded here.
- In total **21 owner JPEG sheets**, all1600 px wide, with Vietnamese HTML/canvas captions at13:30. No SVG text or drone/event/satellite source pixels. All sheets were opened through labelled contacts and key details at full size; every walk frame was opened through ten contact sheets. `visual-self-check.json` records per-image hashes, checks and limitations. `owner/B3_tom_tat.txt` has **14 Vietnamese lines**.

| Fitted photo | Ties | RMS px / photo width | Seed displacement | Note |
|---|---:|---:|---:|---|
| N139 |9|42.16 / **2.91%**|2.154 m|Above2% target; strip/end identification uncertain, disclosed.|
| N028 |8|42.73 / **2.95%**|4.000 m|Above target; ambiguous upper-block reading, disclosed.|
| N027 |8|75.64 / **5.22%**|4.000 m|Above target; corner/tree/fence tie ambiguity, disclosed.|
| N141 |4|16.72 /1.15%|4.000 m|Tiles-hidden street check.|
| N187 |8|51.01 / **3.19%**|4.000 m|Refit to expose fence/D4 around existing street-tree/car occluders. No object hidden; original0.29% but trunk-occluded fit retained in alternatives.|
| N031 |5|14.97 /1.03%|2.204 m|Gate proportions.|
| N073 |5|3.93 /0.27%|3.840 m|Arcade proportions.|
| PEDIMENT_N041 |5|14.58 /0.91%|4.000 m|Pediment/clock and roof returns.|

The eight frozen cameras SHA256 is `64ef85f7b049763936e023c91e2e453367aacdb9456d00f423273dfc5a8df1ab`; framing SHA256 is `cc301fe997a88cf38fdb3e2ada90ce504d0c399abd0b873020acfd7a4b667943`. Both are byte-identical to the supplied4AF files. Fitting limitations remain visible on the sheets and are not described as precise photogrammetry.

## Regression selector and base/env failures

The required pinned-base selection was run through the evidence-only `test_select_force_exit.mjs` wrapper, importing the exact supplied `/Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs`. It adds only Node's official `--test-force-exit` to completed test workers, following the explicitly permitted 4AF harness; assertions and selection policy are unchanged. Every selector invocation has a timeout of at least 5400 s; both test runs use 6600 s, exceeding the 90-minute minimum. No full suite was run.

Main: **764/1907 selected, 25 changed files, full=no**. Exact final line (exit1):

```text
TEST_SELECT pass=8348 fail=33 files=763 ms=4125990 skip=23
```

Evidence-tool/report supplement: **86/1907 selected, five explicit files, full=no**: the new depth regression, three final survey/capture/sheet tools, and this report path. The final main run started after roof completion and covers the final runtime; this earlier supplement also covers the report path. Exact final line (exit1):

```text
TEST_SELECT pass=1054 fail=14 files=85 ms=596173 skip=14
```

Main contains **33 failing/cancelled case summaries across 16 files**; supplement contains **14 across 6 files**. **All are base/env; zero unclassified or campus regressions.** Selector headline fail counts include reporter-level wrappers/cancellations; the classified JSON retains each primary assertion and file. The classifications reuse the expressly permitted 4AF BASE logs only where the actual error/diff is identical, with paths/PIDs/time normalized. For every failing file, its complete current bytes equal both pinned `ac3306670` and historical 4AF BASE `c5f28a31196dcf1a86801b0294e9b6dfa64b6dfd`; exact assertions have not been inferred merely from similar names. GFX health uses the exact unique HTTP/console signatures, passing cache profiles and zero page errors.

| Failing test file | Main / supplement case summaries | Base/env reason |
|---|---:|---|
| `server/test/i1a_economy.test.js` | 1 / 0 | Linux /work temporary-fixture path unavailable on this Mac. |
| `server/test/i1e_internal.test.js` | 1 / 0 | Linux /proc fixture unavailable on this Mac. |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 2 / 0 | Inherited synchronous-throw and asynchronous-rejection assertions; the RSS case passes in the final run. |
| `tests/a10_lm_night.test.mjs` | 1 / 0 | Inherited pinned builder-buffer hash mismatch. |
| `tests/gfx_xb2c_health_world_t1.test.mjs` | 1 / 0 | Offline asset HTTP/console set equals BASE; both cache profiles pass, zero page errors. |
| `tests/gfx_xb2c_health_world_t3.test.mjs` | 1 / 0 | Offline asset HTTP/console set equals BASE; both cache profiles pass, zero page errors. |
| `tests/gfx_xb5bsl_slices.test.mjs` | 1 / 0 | Inherited pinned street-plan / callback hash mismatch. |
| `tests/nq/nqname_identity.test.mjs` | 2 / 0 | Inherited pending-promise cancellations with the approved force-exit harness. |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 / 4 | Linux prctl fixture unavailable on macOS. |
| `tests/pages/build_pages.test.mjs` | 1 / 1 | Portrait asset has 10650 bytes instead of pinned 42648; pinned BASE proof also supplied. |
| `tests/pages/rgclean3g_slice.test.mjs` | 2 / 2 | Inherited pending-promise cancellations with the approved force-exit harness. |
| `tests/v2/i1e_activation.test.mjs` | 1 / 1 | Linux /proc process fixture unavailable on macOS. |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 / 2 | Linux fixture process-lifetime path unavailable on macOS. |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 / 4 | Linux /proc process-lifetime fixture unavailable on macOS. |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | 8 / 0 | Linux /opt/box/game-shot.mjs startup / process-lifetime fixture. |
| `tests/world1_ridge_dragons.test.mjs` | 1 / 0 | Inherited Chua Du Hang builder-buffer hash mismatch. |

Full per-case proof: `selector-failures-classified.json`, `selector-late-failures-classified.json`; GFX comparison: `selector-gfx-comparison.json`. Complete logs: `logs/test-select-run.log`, `logs/test-select-late-run.log`. Selected existing browser tests ran headlessly as selected; software-renderer regression fixtures are not used as campus GPU evidence. Native campus GPU claims use Metal under gpulock.

Darwin quarantine (base/env; Linux CI reruns it):

```text
TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs (tools/qa/gfx/xb10_watchdog.mjs đọc /proc (macOS không có) ⇒ không giết con 'node -e while(true) {}' detached; 6 bản làm load Mac 115 lúc 22:50 13/11 (§8e #111), fixed by WDMAC) — base/env, laptop CI chạy lại trên Linux
```

Slot waits were allowed to finish and were not treated as failures. A final pinned-base plan verifies that the union of the completed main selection and evidence-tool/report supplement covers every selected test of the final changed-file set (`selector-coverage-proof.json`). `SELECTOR_FULL_SKIPPED` does not apply: all plans remain `full=false`.


## Test oracles updated

Current file lines are listed below. Authority: owner **B2_FEEDBACK,16/11** and the current NQCAMPUS4B specification, especially its explicit pin-conversion list and APPROACH §8. No test was deleted/skipped and no unrelated assertion/cap was weakened.

| File:line | Before → after | Decision |
|---|---|---|
| `tests/nqcampus4_layout.test.mjs:30` | Original D2 polygon; D4 yard-grid loggia → independently clip D2 to W1 and rotate D4 about translated south endpoint | Tasks1/2, owner fence correction |
| `tests/nqcampus4_layout.test.mjs:41` | C1 reference on base wall → front point offset **+0.792 m**; existing≤0.15 m bbox assertion retained | Task3 front-face dial; centre override11.65→10.50 |
| `tests/nqcampus4_layout.test.mjs:43` | Pedestrian centres±3.6 → JSON override **±3.725** | Task4.6 wider piers/1.65 m arches |
| `tests/nqcampus4_layout.test.mjs:75` | C2 max14.02 → **D6 eave+2.60 =13.00** | Owner pediment remark/task3 |
| `tests/nqcampus4_layout.test.mjs:92` | Ray target world-y13.65 → **Y0+new centre =12.50** | Aim at the actual lowered dial |
| `tests/nqcampus4_layout.test.mjs:93` | Eye offsets±3.6 → **±pedestrianOffset** | Task4.6; three eyes retained |
| `tests/nqcampus_geometry.test.mjs:26` | Gable>ridge+0.3 → **apex∈[ridge−0.6,ridge]** | Owner low/wide pediment; four tileFR normals assertion unchanged |
| `tests/nqcampus_geometry.test.mjs:45` |14 trees → **15** | N139/N027 raised-planter corner tree |
| `tests/nqcampus_geometry.test.mjs:51` | Clock.y11.65 → **10.50** | Task3 clock/eave alignment |
| `tests/nqcampus_followup.test.mjs:44` | Clock feature x extent≤6.1 → **≤8.9** |8.55 m outer verge plus depth; owner16/11 |
| `tests/nqcampus_clock_opposite.test.mjs:53` |14 trees → **15** | Inside corner tree; dial search unchanged, now follows emitted front point |
| `tests/nqcampus4af_review.test.mjs:26` | G1 crown4.1 → **3.5** | N031/task4.6; board bounds unchanged |
| `tests/nqcampus4af_review.test.mjs:46` | Band #9a5546 → **#96584a** |4AF saturation follow-up/task4.14 |
| `tests/nqcampus_access.test.mjs:47` | Plants14/colliders15 → **15/16** | Required corner tree adds its own collider |
| `tests/nqcampus_fufu.test.mjs:59` |14 trees → **15**; title at:56 updated | Same corner-tree decision |
| `tests/nq/nqflagfix.test.mjs:56` |6696/9160 → **7571/15275** T1/T3 | Re-measured campus geometry, still6 calls |
| `tests/lm/nhaken2g_caps.test.mjs:25` |309069/139273 → **315184/140148** T3/T1 | Campus-only delta; actual queued flames/global caps retained |
| `tests/nx142_lm_budget.test.mjs:116` | NQCAMPUS4_DELTA `{3:-5806,1:-1092}` → **`{3:309,1:-217}`** | Same measured geometry delta; other modules unchanged |
| `tools/qa/nqcampus/facts.mjs:37` | Stale C6 “gable above ridge” description → **span8.55/pitch31.5/apex at or below ridge** | Task3 text-only change; obsolete CLI is not claimed fixed |

## Deviations, Incidental and for 4C

`deviations.json` records every change against v2b with photo IDs/owner16/11. The material registry key, street artwork prefix SHA, lot/fence planes, roads, world code, event decor, content, assets, ASSETS_SHA and budget caps remain unchanged. `KNOWLEDGE.md` §5b documents authored T1 panel depth, T3 reveals and roof valleys; §8e documents inner-fence clearance, south-end D4 rotation and the5 mm ground-mask expansion that removes numerical road slivers without moving a street.

**Incidental:** none outside WRITE_SET. The extra corner tree does not change the centralstrip census, so its fixture was not edited.

**For 4C / owner follow-up:** sign table/room numbers, yard props, Y5 fittings, D1 awnings and night lamps remain untouched as scoped. Keep the stated weak camera/setback readings and N079 offset available for owner correction. Yard bands remain darker/more saturated than N037 under uncalibrated lighting. T1 arch capitals/underside returns and geometric string course are intentionally simplified for its+900 allowance; T3 supplies those depth cues. B3 preparation is complete; shipping still needs the owner's explicit “duyệt” through the orchestrator's B3 gate.

STATUS: GO
