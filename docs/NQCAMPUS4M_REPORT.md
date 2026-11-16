# NQCAMPUS4M — merged campus integration and B3 owner draft

The merged geometry, D1 street shutters and local night lighting are implemented and committed. The rendered draft contains all 25 requested sheets and 391 walking frames. **The original-photo comparison is incomplete:** MAC_ATTACH contains only N037, N057 and N146; 17 other required originals are missing. Eighteen comparison sheets explicitly show a missing-photo panel. This report does not certify a complete B3 owner package.

## Source, authority and scope

- Worktree/branch: `/Users/macstudio/hp-world-work/macq/wt/NQCAMPUS4M`, `mac/NQCAMPUS4M`. E is `/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS4M`.
- Pinned BASE and initial HEAD: `abc8e03b115de9a293856b2c2352ade7f47425b6`. Its history contains both `3fc202fec merge(NQCAMPUS4B)` and `abc8e03b1 merge(NQCAMPUS4CF)`, including the original 4C work. No additional merge was necessary. The stale local noibo ref was never used as a comparison target.
- Code commits: `ffe06ac54` (D1/night integration fixes) and `f22337c1fa12ee90a23fb19467ae3a2f497f371e` (final texture cap). `E/source-provenance.json` records all eight source/test hashes at the latter commit.
- Read CLAUDE.md, campus KNOWLEDGE §5b and its geometry traps, the attached APPROACH, B2 feedback, 4B/4C/4CF reports, cameras, framing, walk, surveys, atlas cells and photo links. The owner's superseding B2 decisions in the attached feedback govern the 2.5 m D2 setback, south-end D4 rotation and 8.55 m pediment span.
- Runtime edits are confined to `js/lm/thptnq_campus.js`, `js/lm/thptnq_campus_materials.js` and `js/lm/thptnq_detail.js`, authorized by task 1b's explicit `js/lm/thptnq*.js` extension. Test edits are the three named pins, `tests/nqcampus4c_detail.test.mjs` and the new `tests/nqcampus4m_integration.test.mjs`. This report is the only other tracked edit.
- Lot/plan/generator, streets, registry/budget caps, content/sign table, world/event code, assets and ASSETS_SHA remain byte unchanged. No child agent, install, fetch, push, deployment, release, sudo or manual process signal was used. Local QA servers use ephemeral ports. Helpers, base archives and outputs stay in E.
- APPROACH's owner gate remains binding: these are internal draft sheets. This job neither records nor implies `OWNER_APPROVED NQCAMPUS4 B3`.

## Merged-tree integration

The geometry hook runs after 4B's building geometry and before mesh finishing (`thptnq_campus.js:611`). The atlas hook runs after inherited painting and before the final restore (`thptnq_campus_materials.js:164`). Both hooks execute in focused tests and real worker-backed game boots. The shared atlas remains in its always-visible core bucket after 4CF.

The following actual mesh measurements agree at T1/T3. Coordinates are XZ metres; gaps are signed distances from the named face, not distances to an obsolete pre-4B polygon. Full endpoints, normals, heights and feature ranges are in `E/audit_T*.json`.

| Item | Host face after 4B | Gap / envelope |
|---|---|---:|
| D2 gym label | D2 west, `[-222.9,225.13] → [-221,234.34]` | 0.026 m |
| D4 office label | D4 east, `[-197.372911,315.132239] → [-199.643518,294.910794]` | 0.026 m |
| D4 door skin | Same rotated D4 face | 0.024 m |
| D1 hall label | D1 south, `[-266.34,245.85] → [-228.93,238.13]` | 0.026 m |
| D1 retracted awnings | D1 north, `[-232.16,222.48] → [-270.39,230.37]` | −0.220…−0.065 m; intentional wall pockets |
| Y5 sink | D1 south face basis | 0.040…0.460 m |
| Y5 canopy | D1 south face basis | 0.120…3.680 m; supported canopy |
| D1 umbrella | D1 east entrance basis | −0.0645…1.4045 m; freestanding and grounded |
| Room plates 10–15, 19, 21, 22 | D7 veranda door planes | 0.006 m ahead of each door skin |
| Room plate 23 | J1 upper-deck door plane | 0.006 m ahead of the door skin |

No floating wall sign/plate/awning or room plate hidden behind a reveal was found. All ten numbered plates are the nearest surface under rays cast toward their host doors; their existing 6 mm plate/door separation remains. The D2/D4 translation/rotation acceptance tests also pass.

The 34 `DETAIL_CELLS` are byte-equal to attached 4C `atlas_cells.json`. They do not overlap 4B's leaf cell `[0.02,2.055,0.38,0.375]`; inherited atlas triangles sample none of the detail cells. The four U manhole additions are correctly treated as new 4C ranges, not inherited painted users. **No atlas repack or cell-UV change was necessary.** The lamp diffusers alone now sample reserved bright texels in the new paving emission map.

## Task 1b fixes

**D1 street face:** the cadastral clamp left T1's north cards about 0.000024 m from the opaque wall. The fix cuts all **4 × 9 openings** and recesses their shutters **0.08 m** at T1. T3 retains 4B's existing reveal. Every shutter has an outward-facing first ray hit ahead of opaque wall geometry; the 36 checks pass at both tiers. `owner/B3_N146.jpg` uses 4C's unchanged fitted camera. Compared with attached N146, all four rows now read; the photo's shutters remain taller/larger and its mouldings richer than the inherited simplified model.

**Night:** a single **256×256** baked emissive map at both tiers adds soft yard pools at plan points Q1/Q2/Q3 (radius **3.8 m**) and T7 (**4.0 m**). The existing paving material, six draw groups and existing day/night switch are reused. Q heads have outward-wound shells with radii **0.27/0.21 m**, top **4.52 m** above plan ground and **0.03 m** shell clearance. T7 bulbs share the bright texels. Three old T3 opaque pool discs were removed. There is no new dynamic light or per-frame campus callback.

The identical N037 camera at 19:30 has readable D6, podium and red bands. Fixed display-sRGB Rec.709 mean luminance is reported on a 0–255 scale, without exposure/postprocessing changes. BASE here is the already-merged 4CF tree, which already supplied ambient yard fill.

| Fixed region | T1 BASE → final | T3 BASE → final |
|---|---:|---:|
| Whole N037 frame | 52.062 → 51.881 | 48.697 → 48.680 |
| D6 facade | 64.034 → 64.205 | 59.933 → 60.228 |
| Podium | 69.815 → 69.515 | 63.835 → 63.619 |
| Red band | 56.766 → 56.342 | 52.777 → 52.400 |
| Q1 local pool | 59.372 → 67.442 | 58.691 → 66.399 |
| Q2 local pool | 68.124 → 87.090 | 71.456 → 87.338 |
| T7 local pool | 70.372 → 73.843 | 66.526 → 70.918 |
| Visible Q2 lamp head | 101.886 → 128.710 | 105.737 → 200.924 |

This is a local-light improvement; the whole-frame mean does not increase. Q1's head is tree-occluded and Q3 is outside N037's frozen frame. The unchanged aerial cameras at night and N126/T7 night close-ups show the other pools/heads. Evidence: `luminance.json`, `pool-luminance.json`, `native/lights/`, `owner/B3_dem.jpg`.

**PC16 report-only omission:** D1's south ground parking hall (gầm để xe) with its column system, shown in N057, is still not modelled. It is explicitly listed for the next round in the N057 caption and Vietnamese summary, as instructed; this integration job does not add it.

## Exact budgets and texture allowance

| Measured pin / gate | Pinned BASE | Final | Binding cap |
|---|---:|---:|---:|
| Campus T1 | 8,058 | **8,502** | 8,900 (stricter than registry 9,000) |
| Campus T3 | 17,391 | **17,361** | 25,000 |
| Campus calls, both tiers | 6 | **6** | 6 |
| Global T1, queued flame included | 140,635 | **141,079** | 142,000 |
| Global T3, queued flame included | 317,300 | **317,270** | 340,000 |
| NX142 campus delta T1 | 270 | **714** | Other module deltas unchanged |
| NX142 campus delta T3 | 2,425 | **2,395** | Other module deltas unchanged |

Final global sums are **140,517 + 562** queued-flame triangles at T1 and **316,214 + 1,056** at T3. HVT remains reported separately by the unchanged ledger. T1 headroom is 921 global / 398 campus triangles. The original 4C private allocation remains **487 ≤ 500** at T1 and **2,086 ≤ 4,000** at T3 after accounting separately for the authorized +444 D1 opening triangles.

Native same-pose inventory against **4AF `ac3306670`**, counting unique resident RGBA8 maps plus generated mip chains, gives the following. This measures texture dimensions/mips, not driver VRAM. All-scene deltas include the unrelated inherited blackboard width increase since 4AF (+1 MiB T1 / +4 MiB T3); it has not been silently excluded.

| Tier | Campus texture delta | All-scene texture delta | Cap |
|---|---:|---:|---:|
| T1 | +1.661458 MiB | **+2.661458 MiB** | +3 MiB |
| T3 | +5.645833 MiB | **+9.645833 MiB** | +10 MiB |

`E/texture-bytes.json` uses the final 256² map inventory, superseding the earlier 512² trial. The final map sizing was necessary to keep the complete T3 delta below 10 MiB.

## Acceptance, tests and build

Every native capture records `__hp.tier=1/3` and `__hp.gpu = ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`, under the shared gpulock. CPU audits are labelled as such; no quiet-host FPS claim is made.

| Gate | Result | Authoritative E evidence |
|---|---|---|
| 4A/4AF/4B/4C focused acceptance + three pins + new regression, plain / preload | **22/22 each**, zero fail/cancel/skip | `focused-{plain,preload}-cap-final.log` |
| New regression on pinned BASE, plain / preload | Fails both tiers after setup: T1 shutter visibility and missing local-night map; T3 missing local-night map | `regression-base-{plain,preload}-cap-final.log` |
| Broader 4AF set, plain / preload | 832 tests: **819 pass / 1 fail / 2 cancel / 10 skip**; same portrait oracle and NQNAME cancellations on BASE | `broader-{plain,preload}.log`, base controls |
| Independent reference footprints/heights, street parallelism, fence clearance | Pass; no plan/height changes in 4M | Focused layout/depth tests, `audit_T*.json` |
| Geometry T0/T1/T2/T3 | **8,502 / 8,502 / 17,361 / 17,361**, six calls; invalid/normals/degenerates/duplicates/outside all zero | `audit-final.log`, `audit_T*.json` |
| Ground, coplanarity, road/sidewalk and fence | Ground error **0.023868% low / 0.024070% high**, below 0.05%; all overlap/street/fence hits zero | `audit_T*.json` |
| Full-world G1→clock, three eye points, both tiers | **[0,0,0] hits**, including trees and event props | `native/rays_T{1,3}.json` |
| Production-input routes / negative crossings, both tiers | **11/11 reached**, **9/9 blocked** per tier | `native/walk_T*.json`, `native/negative_T*.json` |
| Sign rule / brand / i18n CI | Existing single 20-entry sign table retained; **0 brand hits**; JS **9,036** and content **167** inherited findings, byte-identical to BASE, both exit 0 | `brand.log`, `i18n-{js,content}{,-base}.log` |
| phocang + default planBuild and local buildPages | **errors=[]**, 4,459 files each; shipped sign table byte-equal to source | `pages-final.json`, `pages-final.log`, `build-final-{phocang,default}/` |
| waterbfs | All five waterways reachable, exit 0 | `waterbfs.log`, `water_debug.png` |
| Native diag / tour, T1 + T3, BASE + candidate | Eight completed runs; zero traffic invariants and no new JS/shader error; exit 1 from inherited offline assets | `diagnostics-v4.json`, `diagnostics-comparison.json`, `diag-v4-*.log`, `tour-v4-*.log` |
| Selected NXJc browser replay | **2/2 pass**, headless native Metal; prior selector attempts timed out waiting for GPU | `nxjc-retry.log`, `nxjc-retry/` |
| Required selector | Exit **1**; **4,525 pass / 20 non-green / 20 skip**, 485 files; 18 base/env cases and two GPU-wait cases resolved on replay | `test-select-final.log`, `selector-classification.json` |

Focused files are `tests/nqcampus4{_layout,b_depth,af_review,c_detail,m_integration}.test.mjs` plus the three named pins. The broader set also covers `tests/nqcampus*.test.mjs`, `tests/nq/*.test.mjs`, `tests/schoolpack/*.test.mjs` and `tests/pages/build_pages.test.mjs`. Both modes run with official Node `--test-force-exit`. The new regression's first statement self-loads `./net/register.mjs`; repository imports follow dynamically. Its rays check actual shutter/front-face/clearance geometry and its night checks cover plan-anchored painting, diffuser UVs/winding, material persistence and the six-call limit.

The broader run preceded only the final texture-size adjustment; both final focused runs and final native captures include that adjustment. The successful 8 GiB local build supersedes the earlier combined-build heap exhaustion. The first diagnostic driver had an invalid nested lease and was retired; only subsequent completed native runs are acceptance evidence.

The final stock diag/tour runs preserve their actual exit 1. All **24 unique missing asset paths** requested across the eight runs are absent on **both** the pinned BASE and candidate; every logged issue is an HTTP 404 or the resulting `lechan.glb` retry failure. No traffic invariant or unexpected JS/shader error is present. Random weather, NPC and voice choices produce different missing-path subsets; they do not make new asset gaps. The four final NQ tour images were opened: all use the same tour placement with **82%** tree occlusion. The candidate's rain/overcast differs from the BASE's fair weather because the stock tour retains random weather; these frames are not used for the frozen owner comparisons.

## Selector and base/env classification

Required command: `HPW_NO_DEPLOY=1 timeout 9000s node --import /Users/macstudio/hp-world-work/jobs-out/NQCAMPUS4M/selector-preload.mjs /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base abc8e03b115de9a293856b2c2352ade7f47425b6 --run`. The E-only preload adds official `--test-force-exit` to test children, without changing selection/assertions. The final run selected 486/1911 files, full=no, before the report-only edit; **485** ran after the supplied Darwin skip. Existing selected browser tests ran headless. No full suite was run; `SELECTOR_FULL_SKIPPED` is inapplicable. `TEST_SELECT_WAIT 1 slot=1/6` acquired the shared test slot; waiting is not a NO-GO reason.

```text
TEST_SELECT_INFO base=abc8e03b115de9a293856b2c2352ade7f47425b6 changed=8 selected=486/1911 full=no graph_ms=585 parsed=5442 reparsed=3
TEST_SELECT pass=4525 fail=20 files=485 ms=3349884 skip=20
```

The pinned BASE control tree lives only in `E/base`, with preinstalled dependencies/assets linked locally and a separate E-only Git metadata directory. Early archive omissions were repaired from pinned tracked files before authoritative controls. They are not product failures.

| Existing non-green case | Matching BASE evidence / classification |
|---|---|
| `tests/nx86_mackit_negative_fixture.test.mjs`, four supervisor cases | Linux prctl/supervisor failures: `base-nx86-complete.log` |
| `tests/v2/fixtures/nxjc/rendered.test.mjs`, two cases | Shared GPU lease wait exceeded the existing 180 s deadline. Unchanged assertions pass **2/2** headless on Metal with an E-only 20-minute lease-wait wrapper: `nxjc-retry.log`; classified resolved-on-replay |
| `tests/v2/i1e_activation.test.mjs:153` | Linux `/proc` detached-grandchild fixture: `base-controls-first.log` |
| `tests/v2/nx07_migration_scope.test.mjs:12,17` | Explicit unsupported Darwin/Linux supervisor refusal: same control |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs:32,88,107,207` | Same startup cancellation and Linux `/proc`/prctl ownership failures: same control |
| `tests/pages/build_pages.test.mjs:175` | Existing portrait byte oracle **10,650 vs 42,648**, reproduced on BASE |
| `tests/pages/rgclean3g_slice.test.mjs:193,243` | Same pending-Promise cancellations: `base-pending-oracles.log` |
| `tests/nq/nqname_identity.test.mjs:151,176`, broader set | Same pending-Promise cancellations: `base-pending-oracles.log` |
| `server/test/i1a_economy.test.js:50` | Missing `/work/i1a-restart-*`: `base-server-platform.log` |
| `server/test/i1e_internal.test.js:24` | Missing `/proc/self/task/<pid>/children`: same control |
| `server/test/nx140_gateway_seq_fuzz.test.js:9,39`, final selector | Both failures reproduce: the synchronous replay check fails when its clean control breaches the 1 GiB OS RSS cap; the seeded case reports `child-rss-ceiling` / `resource-baseline`. The asynchronous case passes this selector. `base-nx140-repeat.log`, `nx140-resource-comparison.json` |
| `tests/fix2fu_watchdog.test.mjs` | Supplied `TEST_SELECT_DARWIN_SKIP`, base/env; laptop CI reruns Linux |

The selector's real **exit 1** is retained: **18 failures + two cancellations across ten files**. Its `fail=20` counter includes the two cancellations. Exact case-name classification covers all **20/20** cases: **18 base/env**, **two resolved on headless replay**, `unmatchedCases=[]`, `unparsedFailedFiles=[]`. The earlier `test-select.log` remains as a superseded pre-cap run. No unrelated test oracle, source checker or allowlist was edited. These inherited/environment cases are not the reason for NO-GO.

NX140 is intermittent on this host: the first complete BASE control passed **3/3**, then the unchanged BASE reproduced the synchronous and seeded failures, followed by **three identical asynchronous-case failures**. Its recorded BASE pre-client OS peak RSS spans **1,017.047–1,043.125 MiB** against the unchanged **1,024 MiB** ceiling. A direct candidate replay fails the same three assertions for that resource reason; all attempts remain in E. Server and `js/shared` sources are byte unchanged. No resource cap or fuzz assertion was adjusted.

## Owner package and visual check

`E/owner/` has 25 JPEG sheets, all **1600 px wide**: two aerials; eight frozen rows N032/N037/N039/N041/N042/N075/N079/N136 with the N079/N136 supplements; eight 4B close-ups including the cropped pediment; five 4C close-ups including **B3_N146.jpg**; **B3_dem.jpg**; and **B3_truoc_sau.jpg**. Game pixels were captured at 13:30, or 19:30 for night, with the supplied camera records unchanged. `E/visual-self-check.json` verifies 52 matching frozen camera records and records each sheet's hash, dimensions, observed details and honest photo availability.

The before/after sheet contains the eight requested pairs: C2, D2 aerial, D4/lane, arcade bay, window, fence, a room-19 sign and yard. Left panels are **fresh game renders of 4AF ac3306670**, at identical cameras/crops, because original B2 image files were not attached. Captions state this explicitly. N079's supplemental render hides D4 only, as its inherited camera specifies; the main views retain D4. No drone/event/satellite reference-photo pixels were used. Captions are authored Vietnamese Canvas2D text, with no SVG text.

`E/owner/B3_di_bo/` contains **0000.jpg–0390.jpg**, **15 fps, 1280×720, JPEG q85**, plus `walk.json`. This is an interpolated replay of the supplied 4AF sampled path, with the last tangent held during the endpoint pause. It is not substituted for movement acceptance: the separate eleven routes use production inputs. All 391 frames were opened through ten contact sheets, with no black frames or wall crossing observed. `B3_tom_tat.txt` has eleven Vietnamese lines, including dimensions, 4C additions, PC16 and inherited camera-fit limitations.

All 25 owner sheets were opened individually; all 391 walking frames were inspected in contact sheets. The self-check therefore covers **416 images**, and distinguishes render inspection from unavailable original-photo comparisons. The final **416/416 JPEG hash and dimension** recheck is in `E/image-integrity.json`. N037/N057/N146 were compared with their attached originals. **Missing originals:** N027, N028, N031, N032, N035, N039, N041, N042, N073, N075, N079, N124, N126, N136, N139, N141 and N187. N041 is used twice, so 17 missing originals affect 18 of the 21 comparison sheets. Labelled placeholders preserve review honesty but do not satisfy the requested photo panels.

Inherited LOW items retained for the owner: N027/N028/N139/N187 fitted-camera residuals exceed 2%; N079's D4 foot residual is about 85 px; the two D2 setback readings remain uncertain. Cameras are frozen by this task. The stock tour NQ view has about 82% landmark tree occlusion on both trees; the supplied owner cameras provide the review views. PC16 remains an explicit next-round omission.

## Test oracles updated

All updates below implement the exact changed behaviour required by **NQCAMPUS4M task 1b(a,b)** or the mandatory remeasurement in **task 2**. No test was deleted/skipped and no unrelated cap/assertion was weakened. No out-of-WRITE_SET oracle exception was needed.

| File:line | Before → after | Cited decision |
|---|---|---|
| `tests/nq/nqflagfix.test.mjs:56` | Campus T1/T3 **8058/17391 → 8502/17361**; calls remain 6 | Task 2, actual merged geometry |
| `tests/lm/nhaken2g_caps.test.mjs:25` | Global T3/T1 **317300/140635 → 317270/141079** | Task 2, queued flames and caps retained |
| `tests/nx142_lm_budget.test.mjs:116` | Campus delta `{3:2425,1:270} → {3:2395,1:714}` | Task 2, other module deltas retained |
| `tests/nqcampus4c_detail.test.mjs:59` | Existing-atlas marker/gap .005 → paving-night marker/gap .03 | Task 1b(a), visible lamp shells |
| `tests/nqcampus4c_detail.test.mjs:60` | Shell radius .245 → .27 m | Task 1b(a), visible lamp shells |
| `tests/nqcampus4c_detail.test.mjs:65` | Paving emission red `< .04` → `≤ 1.25`; new regression also requires bright diffusers | Task 1b(a), visible local pools/heads |
| `tests/nqcampus4c_detail.test.mjs:67` | `emissiveMap === null` → named baked local-night map | Task 1b(a), static pools with existing switch |
| `tests/nqcampus4c_detail.test.mjs:116` | Private-share T1 baseline **7571 → 8015**; T3 remains 15275 | Task 1b(b), +444 D1 openings separated from 4C's unchanged private cap |

## Incidental

None. No census/registry fixture was changed. KNOWLEDGE.md is outside the task's explicit write set, so the implementation notes and lessons are recorded here.

## Remaining acceptance gap

Supply the 17 missing authorized owner originals to replace the labelled photo panels, then perform and record their original-photo comparisons. The code fixes and rendered views are reviewable; the complete requested photo-comparison package is not yet deliverable from the supplied inputs. No additional geometry feature is proposed in this integration round.

STATUS: NO-GO: 17 required owner originals are missing; the B3 photo comparison is incomplete
