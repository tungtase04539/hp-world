# XB2aR1 — tower_corner roof closure

Baseline: noibo box snapshot `b0fd3e5b45bc262562629fecd52f8afe95fdd2d6`.
Reference: `/work/attach/XB2aR1-in/ref_XB2aARTccF.diff`, ARTF F3 roof section and roof tests. Evidence: `/work/evidence/xb2ar1/`.

The sky hole is caused by inward-facing gable/rim triangles. Only the `tower_corner` roof boundary normal and its vertex winding change. The world-space cross product is corrected by `-sign(area(rec.footprint))`, retaining the correct clockwise orientation as well as fixing the counterclockwise visual fixture. No new kit pieces, massing, LOD/chunk grouping or kitGeometry chain.

Seven visual regression checks retain the reference's 0.025 m raster and 0.05 m boundary tolerance, and check actual indexed triangle winding as well as normals. Baseline: 2 pass / 5 fail. Candidate: 7 pass / 0 fail / 0 skip. Street coverage checks run independently on T3/T2/T2M/T1; hip and cross_gable top coverage and rotated/reversed footprint rims are covered.

The 29 core tower_corner records are all clockwise: their geometry, part/emit lists and LOD0 counts remain identical at all four tiers. Their 1,247 card surfaces and bake-detail overlays are unchanged (`roof-audit.json`); roof closure is outside the orthographic facade card region. Cards and plan stay unchanged. All 60 synthetic plan/profile/LOD count comparisons are equal; non-target villa plans retain byte-identical assemblies (`fixture-lod-counts.json`). The standard family hash generator reproduces its existing pin exactly. Existing assembly/geometry/XB8b1 tests: 25/25 pass.

The T3 and T1 before/after PNG pairs in `visual/` were inspected: the sky wedge is present on baseline and closed on candidate. The probe uses actual indexed LOD0 buffers, FrontSide Lambert materials and CPU SwiftShader at 480×360. Zero page/request/GL errors. T3 stays 3 calls / 3,378 triangles; T1 stays 3 / 2,116. This is functional geometry evidence, not a GPU timing or material-art verdict.

The full-game smoke retry passed at T1/lite, 320×180, CPU SwiftShader: solo entered, nonblank image inspected, zero page/console/request/GLB errors (`/work/evidence/shots/xb2ar1-retry/`). The first attempt timed out taking its title screenshot and remains in `/work/evidence/shots/xb2ar1/summary.json`. The early selector's world-cache test timed out after 900 seconds; the clean baseline reproduces that timeout at T3, after its T1 reload passes. `waterbfs.mjs` passes. Host-only diag/tour via `tools/qa/launch.mjs` are not used in the box per the supplied environment instructions.

`kit_cost` runs its unchanged exported function with `includeLods:true`, all 47 standard/golden views and live shadows. Every view and entry summary is identical at T3/T2/T1: 4,443 / 2,997 / 203 LOD0 entries and 39,412 LOD1/2 entries per tier. `cost-comparison.json` checks total/main/shadow and each LOD's calls/tris. Counts below are independent per-tier maxima, including live shadows.

| Tier | Calls before → after | Triangles before → after | LOD1 calls before → after | LOD1 triangles before → after |
| --- | ---: | ---: | ---: | ---: |
| T3 | 416 → 416 | 787,153 → 787,153 | 327 → 327 | 86,142 → 86,142 |
| T2 | 406 → 406 | 704,078 → 704,078 | 334 → 334 | 78,616 → 78,616 |
| T1 | 184 → 184 | 511,977 → 511,977 | 128 → 128 | 24,532 → 24,532 |

The assigned noibo nonincrease gate passes at every tier and view. Noibo already exceeds the absolute call-share caps (227.5 / 175 / 63) and T1 triangle cap (350,000) in the combined metric. These historical overages remain; budgets, radii and count rules are unchanged.

Dependent pins were regenerated exclusively with their owner tools. The full XB3R scan covers 43,919 kitted buildings in each of T3/T2/T2M/T1/T0, including the 7,715 open shop states per nonzero tier. Residency changes only the assembly source hash; selections, pool capacities and all other payload bytes remain identical. `material_budget.mjs --check` reports **XB3 residency is current**, using its source-keyed generated cache and independently regenerating typing. AO is regenerated after residency; workers 1 and 4 produce the same 153,920-byte module and payload SHA `2f70cf31bcaf34b4605ea177ea2dd29f35c0aae31ca2c5574020ab03e4219107`. Its atlas and all three module payloads remain identical, excluding source-dependent lookup keys. See `generated-comparison.json`.

Final focused checks: roof **7/7**, AO1a **7/7**, XB3R **8/8**, XB3RFU **2 pass / 0 fail / 1 existing skip** (no CITYX kit path). No assertion, threshold, budget or skip branch was changed. Plan/cards, kit JSON, LOD/chunk code, generators and the standard geometry hash fixture remain byte-identical.

Early selection before pin refresh: `TEST_SELECT pass=1533 fail=5 files=186 ms=1920610 skip=24`. AO1a and XB3R failed on stale pins and now pass. The other three failing files (E10 census, XB2a static isolation, XB2c world health) also fail on the clean root commit, using the same optional inputs: 5 pass / 3 fail / 0 skip. Raw results are `test-select-before-pins.log`, `base-failing-tests.log` and `failure-comparison-early.json`.

Final selection on code commit `b3b9f4e`: `TEST_SELECT pass=1695 fail=2 files=205 ms=1589695 skip=27`, selecting 205/1,226 files (`full:false`). Acceptance passes: `ACCEPT_SUMMARY ok=1 status=GO fails=-`. It independently reran both failing files on the clean base: `tests/e10_hermetic_census.test.mjs` and `tests/gfx_xb2a_provides.test.mjs` both fail there too. Classification: 0 new failures, 2 preexisting, 0 unknown. AO1a/XB3R are green; XB2c world health no longer fails in the final run. The new roof test has zero skips; existing skips and earlier failures are retained. Evidence: `acceptance.json`, `acceptance.log` and `final-test-selection.json`.

Reproduction commands, from repo root:

```sh
node --test tests/gfx_xb2ar1_roof.test.mjs
bash /work/evidence/xb2ar1/run-cost.sh <baseline-or-candidate-checkout> <base-or-candidate>
node /work/evidence/xb2ar1/compare-cost.mjs
node tools/gfx/type_buildings.mjs --core --out /work/evidence/xb2ar1/typing
node tools/gfx/material_budget.mjs --selection used --residency reduced --types /work/evidence/xb2ar1/typing/types_core.json.gz --out content/gfx --evidence /work/evidence/xb2ar1/residency --index-cache /work/evidence/xb2ar1/kit-use-cache --jobs 1
node tools/gfx/material_budget.mjs --check --index-cache /work/evidence/xb2ar1/kit-use-cache --jobs 1
node tools/gfx/bake_kit_ao.mjs --sample-three --workers 1 --out js/gfx/kits/ao_sample_data.js
node tools/gfx/bake_kit_ao.mjs --sample-three --workers 4 --out js/gfx/kits/ao_sample_data.js --check
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_ao1a_bake.test.mjs tests/gfx_xb3r_selection.test.mjs tests/gfx_xb3rfu_guards.test.mjs
node /work/attach/primer/accept_check.mjs --tag XB2aR1 --tests-timeout-sec 3600 --out /work/evidence/xb2ar1/acceptance.json
```

STATUS: GO: tower_corner roof closed, 7/7 visual tests, all requested tier/view costs equal noibo, generated residency/AO checks green, acceptance passes with no new failures; baseline test failures, absolute budget overages and browser limitations are retained above.
