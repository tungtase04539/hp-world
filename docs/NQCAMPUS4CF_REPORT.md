# NQCAMPUS4CF — one fix round

The shared atlas remains visible at distance, the night yard reads more clearly, and the Y5 WC walls no longer glow. The final campus has **7,180 triangles at T1 (+484)** and **10,392 at T3 (+1,232)** versus pinned BASE, with **six draw groups** and **zero added texture bytes**. This is an internal draft for the owner; APPROACH's owner release gate still applies.

## Source and scope

- Worktree/branch: `/Users/macstudio/hp-world-work/macq/wt/NQCAMPUS4CF`, `mac/NQCAMPUS4CF`. E: `/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS4CF`.
- Pinned BASE: `ac3306670e2030e52d5383dc571fad8dd8ba0525`. Required `git merge --no-ff fix/NQCAMPUS4C` returned “Already up to date”: that alias still pointed at BASE. The completed `mac/NQCAMPUS4C` head `d04273b9d40cfd492d39a45e2ca3b900fa90eaf2` was then merged with `--no-ff`, producing `76464f56352a49f7e96d7325605029f8ff464281`. No other branch was repointed.
- Final code commit: `a74954be2daa1d0ccc3c6dbcd5880873f7db5b44`. Read CLAUDE.md, campus KNOWLEDGE §5b, the attached original spec, named APPROACH and TEXT_RULE, and the original 4C report/cameras/helpers. BASE controls use the detached checkout at `E/base`, with preinstalled dependencies linked locally; no fetch/install.
- This fix changes only `js/lm/thptnq_detail.js`, its authorized regression, KNOWLEDGE §5b and this report after the original merge. Both original hook files still differ from BASE by exactly one import and one hook each. Kit, plan/generator, world/event code, registry/material keys, assets and asset pins are untouched. The diff against pinned BASE is within A5 plus this report and the explicitly approved access-test exception.
- No push, deployment, release, repin, child agent, sudo or manual process signal occurred. QA servers allocated port 0 and closed with their owned browsers. Evidence/helpers stay in E; existing B3c owner sheets were retained.

## Findings resolved

1. **Shared atlas visibility.** Removed the `bk='near'`, Y1-frame and 240 m override from the detail module. `sign_thptnq|core` retains `core`; inherited doors/tiles/archivolts and the new detail plates remain visible. There is no seventh bucket. The regression checks actual inherited D7/D8 ranges and production `Builder.flush()` output, including absent `userData.farHide`; the worker metadata pass retains its unmodified frame. Four native game shots compare pinned BASE/final at T1/T3 from **280 m horizontally** from Y1 (about **294 m** along the viewing ray). The inherited faces are present in both pairs; atlas meshes have no farHide. See `frames/far_{base,candidate}_T{1,3}.png`, `native/capture-final.json`, and the two owner distance sheets.
2. **Night yard.** The existing atlas emission rises from `(.28,.266,.24)` to `(.30,.285,.257)`, preserving the inherited `.3` red-channel cap. Existing `nq_paving` receives a subtle `(.025,.023,.018)` emissive fill and joins the existing `facadeMats` day/night switch. Standard material properties survive worker/cache hydration; no new map, material, light, shader callback or per-frame loop is introduced. At the frozen N037 camera, 19:30, the fixed yard ROI's decoded PNG luminance changes **42.895 → 58.717 (+36.89%)**. Court markings and yard surfaces are easier to read. Before/after median frame times are both **16.7 ms**, reported only on this shared Mac. See `native/capture-night-final.json`, `native/pixel-comparison.json`, `owner/B3cf_dem_1930.jpg`.
3. **WC glow.** The 21:00 lane frame, eye height **1.6 m**, about **2 m** from the WC door plane, confirmed glowing ochre atlas walls. The three walls now use existing non-emissive `stucco`, `0xf5d497`; doors and plates retain their atlas cells. The fixed wall ROI changes **155.940 → 55.617** while the neighbouring wall remains **52.170**. The result visually matches the adjacent shaded stucco. No footprint, collider, triangle or texture is added. The regression checks all three wall faces and excludes bottom-page swatch UVs from remaining WC atlas faces. See `owner/B3cf_WC_2100.jpg`.
4. **Access pin.** Kept the approved **15 → 22** collider oracle and re-measured it: **8 local colliders + 14 installed trees = 22**, versus BASE's **1 + 14 = 15**. Production worker/cache/fallback installation and T0–T3 layout equality pass.

The initial stronger `.42` atlas setting was this job's failed check against the inherited `.3` cap, not base/env. It was reduced before final validation; all focused tests then passed without editing that cap. Distance shots were already taken in daylight, when emission is zero; final night/WC captures and material values are in `capture-night-final.json`, superseding the earlier night metadata in `capture-final.json`.

## Measured acceptance

Native rows record `__hp.tier=1/3` and `__hp.gpu = ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. Every native run used `node tools/qa/gpulock.mjs run -- ...`, headless Chrome/Metal. Node audits below are CPU measurements, with the corresponding hardware context recorded separately; they are not GPU timing claims.

| Tier | BASE → final campus | Private share / limit | Calls | Complete LM ledger, queued flames included | Global cap |
|---|---:|---:|---:|---:|---:|
| T1 | 6,696 → **7,180** | **+484 ≤ 500**, **7,180 ≤ 8,900** | **6** | **139,757** | **142,000** |
| T3 | 9,160 → **10,392** | **+1,232 ≤ 4,000**, **10,392 ≤ 25,000** | **6** | **310,301** | **340,000** |

- T0/T1/T2/T3 CPU counts: **7,180 / 7,180 / 10,343 / 10,392**, six groups each. All tiers have zero nonfinite values, bad normals, degenerates, duplicate triangles, outside-lot triangles or coplanar overlaps. Ground coverage error is **0.022457%** at T0/T1 and **0.022659%** at T2/T3, below **0.05%**. Footprints, building records, existing doors and stairs compare equal to pinned BASE: `audit_T*.json`.
- All **11 production-input routes**, **nine live barrier attempts** and **three full-world gate→clock rays** pass at **both T1/T3**, including trees and NQ/event props. CPU routes retain minimum clearance **0.453503 m**. See `live-routes.log`, `native/walk_T*.json`, `native/negative-live.json`, `native/rays_T*.json`.
- All three exact budget pins re-measure unchanged from merged 4C. Global totals include the actual queued flame tree; no cap or registry row was raised.
- Texture delta is **0 bytes** in CPU custom-material inventory and paired native scene inventory: T1 far snapshots **215,906,773.33 bytes**, T3 far snapshots **687,296,298.67 bytes**; paired T3 N037 snapshots **703,549,226.67 bytes**. These are unique texture dimension/mipmap accounting, compared at matching poses. There is no added texture allocation or byte repin.
- The original **34 middle-page cells** and **20 vi/en sign entries** are retained. CF adds no visible content string. The original 4C report lists every sign and cell. TEXT_RULE fixed-set checks on all three hooked/detail JS files have `errors=[]`; no checker or allowlist was edited.

## Tests and build evidence

| Gate | Final result | E evidence |
|---|---|---|
| Detail regression, plain `node --test` | **7/7 at T1; 7/7 at T3** | `detail-plain-final.log` |
| Detail regression with `--import ./tests/net/register.mjs` | Same **7/7 per tier** | `detail-preload-final.log` |
| Negative controls | Updated assertions fail on original merged 4C; full detail regression fails both tiers on pinned BASE after successful setup | `detail-merged-before.log`, `detail-base-final.log` |
| Focused campus/4A/4AF/access/geometry + three budget pins, plain / preload | **31/31 in each mode**, zero fail/cancel/skip | `focused-{plain,preload}-final.log` |
| Broader 4AF set, plain / preload | **825 tests: 812 pass, 1 fail, 2 cancelled, 10 skipped**, identical non-green cases on BASE | `a6-{plain,preload}.log`, `pages-identity-base-env.log` |
| Two manifest subtractions + unchanged CIFIX116/rgclean3dfu oracles | **28/28** | `manifest.log` |
| T0–T3 geometry/integrity, native walks/barriers/rays | Pass as measured above | `audit_T*.json`, `live-routes.log` |
| i18n content / JS CI | Exit 0; **167 / 9,036** inherited findings, identical finding fingerprints on BASE | `i18n-*.log`, `i18n-comparison.json` |
| Brand / TEXT_RULE | **0 brand hits**, fixed-set `errors=[]` | `brand.log`, `text-fixed-set.json` |
| phocang and default `planBuild` + local `buildPages` | **errors=[]**, **4,454 files each**; built sign JSON matches; final night code is in output | `pages.json`, `pages.log`, `build-{phocang,default}/` |
| waterbfs | All **five** waterways reachable | `waterbfs.log`, `water_debug.png` |
| Native diag / tour, BASE and candidate | Both exit 1 for the same unique offline 404 diagnostics; no diag gameplay/traffic invariant failure; **27 tour frames per tree**, both NQ frames opened | `diagnostics.json`, `diagnostic-comparison.json`, `diag-*.log`, `tour-*.log` |
| Required selector | **Exit 1: 5,199 pass, 17 non-green, 21 skip; all non-green cases reproduced on BASE** | `test-select.log` |

The focused command is `timeout 900s node --test --test-force-exit [--import ./tests/net/register.mjs] tests/nqcampus*.test.mjs tests/nx142_lm_budget.test.mjs tests/lm/nhaken2g_caps.test.mjs tests/nq/nqflagfix.test.mjs`. The broader command adds `tests/nq/*.test.mjs`, `tests/schoolpack/*.test.mjs` and `tests/pages/build_pages.test.mjs`, with a 1,800-second timeout. The detail file self-loads register as its first statement and dynamically imports repository modules afterward.

Required selector command: `HPW_NO_DEPLOY=1 timeout 9000s node --import E/selector-preload.mjs /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base ac3306670e2030e52d5383dc571fad8dd8ba0525 --run`. The E-only preload adds official Node `--test-force-exit` to test children; it changes no selection/assertion. The run selected **542/1907**, **full=no**; **541 files** ran after the supplied Darwin skip. The full suite was never run. `TEST_SELECT_WAIT 2 slot=1/6` acquired the shared test slot. Existing selected browser tests ran headless, including the origin-choice/UI and font-atlas checks. `SELECTOR_FULL_SKIPPED` is not applicable because the selector did not request FULL.

```text
TEST_SELECT_INFO base=ac3306670e2030e52d5383dc571fad8dd8ba0525 changed=15 selected=542/1907 full=no graph_ms=625 parsed=5429 reparsed=1
TEST_SELECT pass=5199 fail=17 files=541 ms=3239088 skip=21
TEST_SELECT_FAILED server/test/i1a_economy.test.js
TEST_SELECT_FAILED server/test/i1e_internal.test.js
TEST_SELECT_FAILED server/test/nx140_gateway_seq_fuzz.test.js
TEST_SELECT_FAILED tests/nx86_mackit_negative_fixture.test.mjs
TEST_SELECT_FAILED tests/pages/build_pages.test.mjs
TEST_SELECT_FAILED tests/pages/rgclean3g_slice.test.mjs
TEST_SELECT_FAILED tests/v2/i1e_activation.test.mjs
TEST_SELECT_FAILED tests/v2/nx07_migration_scope.test.mjs
TEST_SELECT_FAILED tests/v2/nx75_migration_fixture_lifetime.test.mjs
```

## Base/env classification

The required selector exits **1**, with **15 failures + two cancellations across nine files**. All **17/17** non-green cases reproduce on the pinned BASE on this Mac; the candidate adds no failing case. `selector-classification.json` records the exact matched case names and `unmatchedCases=[]`. The BASE NX140 control additionally hit the pre-existing `resource-baseline` child-RSS ceiling in its seeded case; that case passed in the final selector, as did its asynchronous rejection case.

| File / cases | Matching BASE symptom | Evidence |
|---|---|---|
| `tests/nx86_mackit_negative_fixture.test.mjs:8,34` | Four Linux supervisor/prctl consumer/cleanup failures | `nx86-base.log` |
| `tests/v2/i1e_activation.test.mjs:153` | Detached-grandchild Linux process cleanup | `v2-base-env.log` |
| `tests/v2/nx07_migration_scope.test.mjs:12,17` | Two explicit Linux supervisor host refusals | `v2-base-env.log` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs:32,88,107,207` | Startup cancellation and Linux /proc/prctl ownership fixtures | `v2-base-env.log` |
| `tests/pages/build_pages.test.mjs:175` | Existing portrait byte oracle: **10,650 vs 42,648** | `pages-identity-base-env.log`, `a6-*.log` |
| `tests/pages/rgclean3g_slice.test.mjs:193,243` | Two pending-Promise cancellations after the event loop resolves | `pages-identity-base-env.log` |
| `tests/nq/nqname_identity.test.mjs:151,176` (broader 4AF set) | Same two pending-Promise cancellations | `pages-identity-base-env.log`, `a6-*.log` |
| `server/test/i1a_economy.test.js:50` | Missing Linux `/work/i1a-restart-*` path | `server-base-env.log` |
| `server/test/i1e_internal.test.js:24` | Missing `/proc/self/task/<pid>/children` | `server-base-env.log` |
| `server/test/nx140_gateway_seq_fuzz.test.js` | Swallowed synchronous handler observation: **false !== true** at `:18`, reproduced on BASE. The asynchronous rejection and seeded-sequence cases pass in the selector. | `server-base-env.log`  |
| `tests/fix2fu_watchdog.test.mjs` | Supplied `TEST_SELECT_DARWIN_SKIP` for Linux /proc fixture leakage prevention | `test-select.log` |

The selector's nonzero result is retained. These inherited Mac/environment cases require the laptop's Linux CI after merge; no failing inherited assertion was changed to make the run green.

## Owner frames and visual check

Four **1600×816** JPEG sheets were opened after composition and copied byte-identically into `/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS4C/owner/`, using new names:

- `B3cf_280m_T1.jpg` — BASE/final, inherited atlas faces remain visible at distance.
- `B3cf_280m_T3.jpg` — same proof at T3.
- `B3cf_dem_1930.jpg` — original 4C/final, same frozen N037 camera and night settings.
- `B3cf_WC_2100.jpg` — original 4C/final, WC lane close-up at 21:00.

All captions use Vietnamese canvas text, with no SVG text or external photo pixels. Raw lossless frames, camera metadata, hashes and visual observations are in `frames/`, `cameras_4c.json`, `owner/frames.json`, `owner-copy-check.json` and `visual-self-check.json`. Existing B3c sheets were not deleted or overwritten.

## Test oracles updated

The first six rows below were inherited from the original 4C merge and re-measured unchanged in CF. The access row is the expressly approved scope exception in **NQCAMPUS4CF finding 4**. Other edits remain within original A5; no additional out-of-WRITE_SET oracle was changed.

| File:line | Pinned BASE → final | Authority |
|---|---|---|
| `tests/nq/nqflagfix.test.mjs:56` | Campus T1/T3 **6696/9160 → 7180/10392**, calls **6** | Original exact-budget remeasurement instruction |
| `tests/lm/nhaken2g_caps.test.mjs:25` | Complete T3/T1 **309069/139273 → 310301/139757** | Original budget ledger instruction; caps unchanged |
| `tests/nx142_lm_budget.test.mjs:116` | Campus delta T3/T1 **−5806/−1092 → −4574/−608** | Original budget-pin instruction |
| `tests/nqcampus_access.test.mjs:47` | Installed colliders **15 → 22** | CF finding 4, approved exception; eight local + fourteen tree colliders |
| `tests/pages/rgclean3b_slice.test.mjs:334` | One additional exact include-row subtraction | Original task 1 |
| `tests/pages/rgclean3d_slice.test.mjs:220` | Same one exact include-row subtraction | Original task 1 |
| `tests/nqcampus4c_detail.test.mjs:34` | Shared plate bucket **near → core**; replace 240 m pins with inherited-range and real-flush no-farHide checks | CF finding 1's explicit always-visible correction; all room/order/budget/route assertions retained |

## Incidental

No incidental census, registry, snapshot or count-fixture edit. Generated test artifacts were kept outside the commit. `git diff --check` passes with the original CRLF test files treated as CRLF.

## Handoff

The single fix round is complete. When composing with 4B, preserve the shared atlas's `core` band and the existing six-call contract, then re-measure the merged budgets and owner views as the original task requires. The original 4C report's near-band paragraph is superseded by this report and KNOWLEDGE §5b. Owner approval still governs release; this job did no release work.

STATUS: GO
