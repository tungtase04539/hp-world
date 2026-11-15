# THCSNQ2FUFU — verification acceptance

**GO for this bounded verification follow-up.** G2 has real framebuffer proof, normal LITE boot preserves the sign lift, and every observed regression failure reproduces on the pinned base. The material/font/board geometry needs no change. The original candidate's broader photo/performance verdict remains historical and is preserved verbatim below.

Branch: `mac/THCSNQ2FUFU`. Pinned base: `7871a1d0e13e3ef66da277e13c5ada71cee9876e`. Evidence E: `/Users/macstudio/hp-world-work/jobs-out/THCSNQ2FUFU`. The commit receipt is `E/commit.json`. The file-content precondition `emissive: 0x404040` matches. Only `tools/qa/thcsnq2.mjs` and this report change; `js/lm/thcsnq_materials.js` remains byte-identical to the pinned base.

## Native pixel evidence

Real adapter: **ANGLE Metal Renderer: Apple M5 Ultra**. One native evidence command held `tools/qa/gpulock.mjs` throughout. It saved exactly two task PNGs, both **390×844 framebuffer pixels**, render DPR1, mobile context DPR3. The local server used an ephemeral loopback port, isolated browser contexts and blocked external origins. Both saved images were visually inspected.

- `E/T1-G2-framebuffer.png`: the complete **TRƯỜNG TRUNG HỌC CƠ SỞ NGÔ QUYỀN** is visible. Scanning the physical board's screen band `[0,251,390,282]` finds **26 rendered letters** with inclusive pixel bounds **[31,257,358,275]**. The final N occupies x=350–358 and contains **43 red pixels**, with 31 pixels of viewport margin to its right. The bounds come from framebuffer pixels, never projected atlas texels.
- G2 opaque interiors: ground **RGB(208,203,195)**, glyph **RGB(108,29,35)**; WCAG sRGB relative-luminance contrast **7.081009:1**, above 4.5:1.
- `E/LITE-G1-framebuffer.png`: normal `quality=lite`, with no `qaTier` override, selects **T1**, which is the product's LITE tier (`LITE = TIER <= 1`). G1 ground is **RGB(203,200,196)**, luminance **0.5799058544** and name contrast **7.432227:1**.

| Boot/path | G1 ground RGB | Luminance difference from forced T1 | Worker/cache evidence |
|---|---|---:|---|
| Forced T1 | 203,200,196 | 0% | Cold worker, no fallback |
| Normal LITE cold | 203,200,196 | 0% | Cold worker, no fallback |
| Normal LITE warm | 203,200,196 | 0% | Actual IndexedDB hits=2 |

All three installed snapshots retain **Float32Array**, `normalized=false`, maximum sign vertex colour **3.5**, identical atlas colour hash **3432822725**, identical mesh/index/position/material snapshots, 768 triangles and five draws. The sign lift is not clamped in LITE or the cold/warm worker path. Node regressions additionally preserve the complete colour array through the production hydrator and structuredClone cache at T0/T1/T3. T0 is a Node codec check, not a native GPU claim. The optional ground-colour nudge was omitted; authored #E9E4D4 remains unchanged and contrast passes.

`E/native-verification.json` is the final evidence evaluation. `E/native-verification-raw.json` and `E/native-verification.log` preserve the original capture exit 1: after the three required boots completed, an extra all-workers-disabled diagnostic timed out waiting for world startup. That unsupported extra diagnostic was removed. Final assertions and both PNGs were replayed in plain and preloaded Node; no image was regenerated. Missing local asset404 paths are verified absent on both base and candidate and recorded as **base/env**; there are no other page/shader/HTTP failures. The final browser orchestration was not rerun after removing that extra diagnostic.

## New regression and unchanged caps

The old QA oracle accepted a partial **3.5→3.0 clamp** because it checked only `>=3`. `assertFollowup` now requires the intended **3.5**. `E/clamp-regression.mjs` exercises the actual old/new QA oracles: unmodified geometry passes; the partial-clamp control is incorrectly accepted on base and correctly rejected on this tree. All **six base probes fail at the intended missing-exception assertion** and all **six candidate probes pass**, covering T0/T1/T3 × plain/preloaded Node. This is a regression for the verification oracle; production material bytes are unchanged.

`E/pixel-regression.mjs` re-reads the saved G2 PNG and obtains exactly the native recorded metrics, in both Node modes. Five negative controls reject an erased final N, a cropped viewport, contrast 4.49, absent glyph pixels and invalid RGBA data. `E/pixel-regression.log` records both passing replays. All eight existing THCS architecture/integration cases also pass in the selector at T0/T1/T2/T3.

Registry, global caps, facade, kit, worker codec, sign JSON, material inventory/source pin and KNOWLEDGE retain their protected SHA-256 values (`E/final-checks.json`). Actual school geometry remains **768 triangles T1 / 1072 T3**, five draws; school caps remain **768 / 2048 triangles, six calls** and global caps **142000 / 340000**. No lights, textures, materials, geometry, runtime flags or updaters were added. The school remains opt-in/default off.

## Fresh comparison of all 43 earlier failures

`E/base-export.json` records a clean, independent detached export of the exact pinned base, with a private index, local read-only object alternates, the existing audit exclusion and links to preinstalled dependencies. No stale local noibo ref was used. Exact case names and file mappings were recovered from `jobs-out/THCSNQ2FU/test-select.log` and its summary (`E/prior-43-cases.json`). All **43 original cases execute on each tree** without skips.

Result: **42 identical failures, one identical pass, zero candidate-only failures**. The asynchronous NX140 rejection case now passes on both trees; the synchronous NX140 control still fails the same replay-verification assertion. `E/paired-cases.json` retains raw error events; `E/paired-comparison.json` compares deepest errors, actual/expected values and operators, normalizing only worktree/temp paths, the process ID in `/proc/self/task/<PID>/children`, stack paths and timings. CENTRALSTRIP's actual and expected tree hashes are retained and identical across the pair.

| File | Identical failures | Identical passes |
|---|---:|---:|
| `tests/centralstrip_integration.test.mjs` | 2 | 0 |
| `tests/rel1_worker_imports.test.mjs` | 1 | 0 |
| `tests/v2/i1e_activation.test.mjs` | 1 | 0 |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | 0 |
| `tests/pages/build_pages.test.mjs` | 2 | 0 |
| `tests/pages/glb_parts.test.mjs` | 1 | 0 |
| `tests/pages/rg4b_renames.test.mjs` | 1 | 0 |
| `tests/pages/rgclean3b_slice.test.mjs` | 2 | 0 |
| `tests/pages/rgclean3c_slice.test.mjs` | 1 | 0 |
| `tests/pages/rgclean3d_slice.test.mjs` | 1 | 0 |
| `tests/pages/rgclean3e_slice.test.mjs` | 1 | 0 |
| `tests/pages/rgclean3h_slice.test.mjs` | 1 | 0 |
| `tests/pages/rgclean3i_slice.test.mjs` | 1 | 0 |
| `tests/pages/rgclean3l_slice.test.mjs` | 1 | 0 |
| `tests/pages/rgclean3n_slice.test.mjs` | 2 | 0 |
| `tests/i18n/nx131_js_scan.test.mjs` | 1 | 0 |
| `tests/lm/m2l5_ben_nghieng.test.mjs` | 1 | 0 |
| `tests/lm/nhaken2g_caps.test.mjs` | 2 | 0 |
| `tests/lm/nx142_wave3_register.test.mjs` | 15 | 0 |
| `server/test/i1a_economy.test.js` | 1 | 0 |
| `server/test/i1e_internal.test.js` | 1 | 0 |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 1 | 1 |

The five explicit **base/env** failures are I1e activation (`/proc`), both NX07 Linux/prctl migration cases, server I1a (`/work`) and server I1e (`/proc/self/task/<PID>/children`). The remaining inherited failures are retained without changing assertions. The first NX140 wrapper attempt supplied an uncreated scratch root and stopped at mkdtemp; those invalid setup results remain in `E/paired-cases-initial.json`. The final focused command creates the roots and runs both original NX140 cases once on each tree; only those valid results enter the final comparison.

## Regression selector

```text
TEST_SELECT_INFO base=7871a1d0e13e3ef66da277e13c5ada71cee9876e changed=2 selected=71/1878 full=no graph_ms=540 parsed=5362 reparsed=1
TEST_SELECT pass=921 fail=28 files=70 ms=602422 skip=8
```

The selector completed normally, exit 1, in about ten minutes; it selected a subset and **no full suite ran**. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is base/env; its complete line and all selector metadata are in `E/selector-lines.json`. The 71-file selection executes 70 files after that quarantine. The required timeout was 10,800 seconds, above the 90-minute minimum; the Mac-wide slot wait was allowed to complete.

All **28 selected failures** have fresh base attribution: 27 are among the original 43; the additional CIFIX99 current-tree diagnostic case fails identically on base and candidate (`E/extra-selector-base.json`). Its assertion requires surviving diagnostics even though the checked owner diagnostics are empty. No assertion was edited to suppress it.

Existing browser-driven selector entries were run headless as selected. In particular, both NXJc/NXJcc cases in `tests/v2/fixtures/nxjc/rendered.test.mjs` passed through the existing `headless:true` launcher (`tools/qa/nxj_origin_viewports.mjs:455`). Those existing selector probes are separate from this task's two saved G1/G2 captures. No browser-dependent entry was withheld.

Three test-suite commands total, all bounded; the native evidence command is separate:

```sh
timeout --foreground 10800s python3 /Users/macstudio/hp-world-work/jobs-out/THCSNQ2FUFU/run-verification.py paired
timeout --foreground 10900s python3 /Users/macstudio/hp-world-work/jobs-out/THCSNQ2FUFU/run-verification.py selector
# The selector wrapper runs exactly:
# timeout --foreground 10800s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 7871a1d0e13e3ef66da277e13c5ada71cee9876e --run
timeout --foreground 900s python3 /Users/macstudio/hp-world-work/jobs-out/THCSNQ2FUFU/nx140-focused.py
# Native evidence, two task PNGs:
timeout --foreground 2400s node tools/qa/thcsnq2.mjs --mode verify --out /Users/macstudio/hp-world-work/jobs-out/THCSNQ2FUFU
```

Each internal child test has its own timeout; exact argv/cwd/exit records accompany the logs. The bounded I1e cleanup helpers signalled only six known timer-fixture descendants after rechecking PID start time, ancestry to this job's own runner and cwd within this worktree/E. They stopped leaves before parents and recorded the child.log ownership; no unrelated PID was signalled (`E/owned-fixture-cleanup.json`, `E/live-fixture-cleanup.log`).

## Test oracles updated

None outside WRITE_SET. Inside the owned QA tool, the sign-colour predicate at `tools/qa/thcsnq2.mjs:245` changes `>=3` to `===3.5` to verify the task's explicit no-clamping requirement. No existing test file or unrelated assertion was changed.

## Incidental

None. No census, registry or count fixture was repinned.

## Scope and handoff

`CLAUDE.md`, relevant KNOWLEDGE guidance and the prior THCS reports were read. `APPROACH_THCSNQ2.md` is absent from the worktree, supplied inputs and prior evidence; MAC_ATTACH is empty. A path was requested asynchronously and the explicit follow-up requirements supplied the working contract. The file-content-only precondition passes.

`E/final-checks.json` records scope, protected hashes, material identity and PNG hashes. This report, `E/REPORT.md`, `E/THCSNQ2_REPORT.md` and `E/THCSNQ2FUFU_REPORT.md` have identical content. The final commit is on this job's current branch; its receipt is `E/commit.json`. No push, deploy, release, install, external fetch, credential access or child agent was used.

## Preserved candidate record

<details>
<summary>Historical THCSNQ2 candidate report, including its original NO-GO (unchanged)</summary>

# THCSNQ2 — candidate and acceptance record

The candidate replaces THCS Ngô Quyền's generic entrance and frontage with two permanent gates, a shuttered booth, a curved translucent blue canopy, ochre teaching wings and recessed open arches. Numeric geometry, collision and worker/cache checks pass. Release acceptance fails: all twelve photo comparisons, mobile sign contrast, the initial camera chronology, shared material/import-graph integration and performance remain unresolved. This commit is a reviewable opt-in candidate, not an accepted release.

Pinned BASE and parent: `b43fb259f08e75624c0c6b56b0e64adbfb545c6e`. Branch: `mac/THCSNQ2`. Evidence root (`E`): `/Users/macstudio/hp-world-work/jobs-out/THCSNQ2`. Final commit identity is recorded after committing in `E/commit.json`; source SHA-256 values are in `E/source-manifest.json` and `E/scope.json`. No comparison uses the stale local `noibo` ref.

The bounded session began at `2026-11-14T23:03:09Z`, with a deadline of `2026-11-15T02:03:09Z`. Commands and exits are recorded in `E/commands.jsonl`. `D n` below means `python3 "$E/deadline.py" n`; it clamps subprocess timeouts to the remaining deadline and verifies ancestry and task-owned cwd before cleanup. No push, deployment, installation, download, paid API, subagent or credential access was used.

## Scope, dependencies and contracts

The twelve named WRITE_SET paths are used, plus one minimal test-oracle exception described below. `E/scope.json` expands paths, records BASE/final hashes and checks the actual changed/untracked paths against that allowlist. Registry activation and global caps are unchanged; its sole product edit is the THCS row `{3:2048,1:768,calls:6}`. World, index, shared kit, school kit, school data/decor, UI text, polygon, checker and KNOWLEDGE bytes remain equal to dispatch. `E/contracts.json` records 12/12 REQUIRES, the callable named/default `build(k)` Provides contract, and 10/10 protected-file hashes.

The pinned source includes NHAKEN2G's authorized caps and the merged HOANBIENF/LTSTADEXTFU/CENTRALSTRIP work; `E/predecessors.log` records the history. The proposed graph `THCSNQ2 -> [NHAKEN2, LTSTADEXT, CVHKHU, HOANBIEN]` is acyclic and has no RGBUILD2 edge. **NOT RUN:** actual dispatcher write sets, closed-predecessor receipts and the full current DAG were not supplied. Source history does not certify empty intersections with queued/running jobs or transitive RGBUILD2 independence. `E/scope.json` retains null intersections rather than inventing closure.

No shared integration checker, pin, runtime inventory, world primitive, other landmark, flag, server, traffic, generated asset, policy or golden was edited. Activities, Board API v1 and the fishing/kite split retain their protected upstream code.

## Survey, ownership and construction

Only the nine attached `PHOTOREF_1411/truong_thcs_nq/N173…N181` AI-cleaned JPGs were consulted. Their exact SHA-256 values and uncertainty notes are in `E/survey.json`. No verified THCS originals were attached; repeated views were used to cross-check dark stone, blue caps/canopy and ochre/cream paint. SPEC_THCSNQ2's explicit owner fact authorizes the THCS gate logo. The THPT sleeve/logo permission was not reused. No photo pixels, crops or textures are part of the game or commit.

The legacy/decor anchor identifies the **open cream G2**: `(-351.70794060801586, 285.6753328255232)`, yaw `-2.937136`, decor width `7.8 m`. G1 is `(-366.88509804392237, 288.82237781498674)`, 15.5 m to its right along the frontage. The fixed local frame is G1 with +v toward the street; G2 is u=-15.5. Absolute dimensions are photo-derived estimates calibrated to retained map geometry, not tape measurements. Their numeric agreement with the implementation does not establish the failed image-space fidelity gate.

| Feature | Survey/construction |
|---|---|
| G1 | 11.4 m frontage, 5 m opening; four dark stone piers at u=-5.35/-2.9/2.9/5.35, widths .7/.8/.8/.7 m; upper sign reaches 6.6 m |
| G1 steel | Two closed main leaves and two side panels; .22 m repeat, approximately 23 main bars/eight per side, spear tops and lower bands; solid footprints block crossing |
| G1 roof | Distinct cream shallow eaves at 5.5/3.5 m and blue tile caps; one canopy behind them, 5 m wide, 9 m deep, .8 m crown rise, four/eight curved segments |
| G2 | Three supports with paired pilaster relief, plinths, capitals, dentils and cornice; unequal 5.3/2.6 m openings; steel retracted along jambs; no passage infill |
| Booth/seam | Booth center (-8.1,-.9), 4.8 x 2.7 x 4.1 m, awning at 3.08 m; asymmetric gate roof heights; one two-triangle sidewalk seam, original sidewalk retained |
| Wings | BASE footprint fit on edges 3/4/9/12, original depths 8/7/6.5/5 m and gable/gable/hip/gable roofs; storeys 3/2/2/2, heights 10.8/7.2/7.2/7.2 m, bays 12/6/6/7 |
| Arcades | Twelve real ground arches on the first two wings, .55 m recessed intrados; rays traverse the open arcade; dark openings, white rails/string courses in one repeated atlas |

`build(k)` retains narrow `schoolSuppress('thcsnq')`, metres, merged buffers, TIER LOD and deterministic serializable metadata. There are no added plants, flags, lights or per-frame updaters. World trees and the existing pole/flag remain. Materials use stone roughness .22 and blue canopy opacity .58, transparent, depthWrite=false, forceSinglePass=true; the production worker serializer/cache/hydrator preserve those properties.

The original canvas uses one literal `contentTable(SIGNS, 'content/lm/thcsnq_signs.json')` registration and named `contentText`/`drawUiText` calls. It paints only `TRƯỜNG TRUNG HỌC CƠ SỞ`, `NGÔ QUYỀN` and the combined official name, in NFC. G1 has a blue upper line, dark-red name, pale ground and one original round path logo at left; G2 has red on cream. Existing local Vietnamese font subsets load before worker/fallback painting. The atlas is cached per tier; no external font or per-bay material is added. No new event arch, anniversary badge, slogan, collage, bunting or banner is emitted.

`E/ownership.json` and the real pre-freeze audit `E/native-campus.json` map the single replacement to the old compound. The installed suppressor reports **188 old triangles/seven meshes removed**, with six old procedural masses replaced by 32 finite masses. There are zero legacy school meshes, coincident school triangles at 1e-5 m, duplicate masses/colliders, invalid vertices or uncheckable buffers. The broad campus AABB includes 65 duplicate `props_market_over` triangles in both BASE and candidate; the precise projection/site+.5 m test proves all are outside the site and none involves THCS. Their coordinates remain in evidence.

Real installed yard-route collision sampling checks 215 points at <=.25 m spacing with radii .35 and .8 m (.35 capsule + .45 clearance), with zero blocked points at both tiers. Sidewalk (107 samples) and pole approach (41) also have zero blocked points. Closed G1/piers/walls block the fixture crossings; the overhead canopy adds no ground solid. The new tests verify identical collision across all four tiers. Original world-tree records, non-procedural colliders and non-THCS masses have identical BASE/final SHA-256 values. World tree totals change 8474 -> 8473 only by retiring the old procedural THCS tree; 22 tree draw groups remain. Tran Phu retains exactly one installed tree in cold/warm/fallback modes.

The fixed-date Node integration test runs the existing schools owner at 1 November and 20 November: exactly one decor layer toggles off/on, the G2 anchor is identical and permanent facade buffers do not change.

## Budgets and geometry verification

Headroom was measured at `23:05:00Z`, within the initial fifteen minutes. Dispatch already contained NHAKEN2G's owner-approved **142000/340000** global T1/T3 caps; no cap was raised by this task. Historical 130000/300000 is not substituted for the pinned dispatch state. The measured headroom exceeds the required 62/233 triangles.

| Ledger | T1 | T3 |
|---|---:|---:|
| BASE raw all-module triangles | 130717 | 299037 |
| BASE installed school vegetation | 1124 | 2112 |
| BASE installed total | 131841 | 301149 |
| BASE headroom | 10159 | 38851 |
| Candidate raw all-module triangles | 131377 | 300001 |
| Candidate installed school vegetation | 562 | 1056 |
| Candidate installed total | 131939 | 301057 |
| Installed delta vs BASE | +98 | -92 |
| THCS geometry BASE -> candidate | 108 -> 768 | 108 -> 1072 |
| THCS actual material/mesh draws | 5 | 5 |
| THCS allowance | 768 / 6 calls | 2048 / 6 calls |
| THCS canvas slots + complete mip chains | 1.375 MiB | 5.5 MiB |
| Final global headroom | 10061 | 38943 |

The retired installed tree is kit 4 with pit=0: **562/1056** triangles, verified from actual tree records and kit stats. It is not 568/1062; adding an absent pit would overstate savings. All Ho An Bien vegetation is already included in its emitted module buffers. HVT remains separately reported at 58326 triangles/five calls. `E/buffer-parity.json` proves exact buffers, solids and plant proposals for all 21 non-THCS modules equal BASE at both tiers.

`D 180 node tools/lm_check.mjs thcsnq --both --margin 0.5 --json "$E/lm-thcsnq-final.json"` and `D 300 node tools/lm_check.mjs --json "$E/lm-all-final.json"` exit 0. Both commands also pass with `--root "$E/base"` (`lm-thcsnq-base.json`, `lm-all-base.json`). A1 checks all finite data, valid indices, unit normals, nondegenerate triangles, duplicate triangles, complete projected triangle interiors and triangulated solid interiors against site+.5 m; it does not only sample vertices/centroids. The conservative complete-coverage proof passes all tiers.

## Tests and selector

BASE was exported to `E/base` with preinstalled dependencies/assets linked locally. Both new test files self-load `../net/register.mjs` as their first statement and dynamically import repository modules afterward. Every product read/import/probe in the new QA path resolves via `THCSNQ2_ROOT`.

| Gate/command | Final result and evidence |
|---|---|
| `D 300 node --test --test-concurrency=1 tests/lm/thcsnq2_{photos,integration}.test.mjs` | 8/8 pass, `a1-accept-final-plain.tap` |
| Same with `--import ./tests/net/register.mjs` | 8/8 pass, `a1-accept-final-preload.tap` |
| Same candidate tests with `THCSNQ2_ROOT="$E/base"` | 0/8 pass, assertion RED: missing curved blue G1 canopy; no setup/import failure, `a1-accept-final-base-red.tap` |
| Flat canopy / blocked G2 / duplicated G1 gate / event-text mutations | All four rejected in each tier by the same candidate assertions; the gate mutation duplicates all indexed G1 feature spans |
| Real Metal worker cold/warm/fallback, T1/T3 | Six runs pass; exact geometry, decoded GPU texture pixels, materials, metadata, solids/colliders and THCS0/Tran Phu1, `native-worker.json` |
| Final installed Metal audit | Four BASE/final runs pass, `native-campus.json`, command exit 0 |
| NX125 | 5/5 pass; only THCS cap/sign/access/plant/LOD expectations changed |
| NX142 budget | 2/2 pass; exact THCS delta +660/+964, own-removal allowance <=580/1860, upstream allocations and unchanged global caps retained |
| Wave3 | Nine THCS/worker/hook tests pass; 15 inherited activation inventory failures reproduce on BASE, described below |
| NHAKEN2 oracle exception | 14/14 pass after the one exact normalization, `nhaken2-oracle-final.tap` |
| Entire task-named regression list | 106 tests, 90 pass, 16 fail; all 16 inherited, `named-regressions-scoped-final.tap` |

The task-named command was run under `D 900` with `--import ./tests/net/register.mjs --test --test-concurrency=1` against `tests/lm/{nx125_schools,nx142_wave3_register}.test.mjs`, `tests/{nx142_lm_budget,a1_release_guard,a10_lm_night,a11_lm_budget}.test.mjs`, `tests/pages/{rel2_release_blockers,rg2_release_policy}.test.mjs`, `tests/schools/sc07_integration.test.mjs` and `tests/schoolpack/sp_nq_drift.test.mjs`. No unrelated checks were skipped or weakened. Earlier 31/31 and 105/106 logs predate restoration of the unrelated Wave3 inventory and are superseded by the final 106/90/16 result.

The exact mapped selector command is:

```sh
D 5400 node /Users/macstudio/hp-world-work/macq/jobs/THCSNQ2/incoming/inputs/box-attach/primer/test_select.mjs --base b43fb259f08e75624c0c6b56b0e64adbfb545c6e --run --no-cache
```

Its initial literal selection line and final preview line are:

```text
TEST_SELECT_INFO base=b43fb259f08e75624c0c6b56b0e64adbfb545c6e changed=11 selected=761/1858 full=no graph_ms=1787 parsed=5326 reparsed=5326
TEST_SELECT_INFO base=b43fb259f08e75624c0c6b56b0e64adbfb545c6e changed=13 selected=761/1858 full=no graph_ms=2168 parsed=5326 reparsed=5326
```

The final preview has **full=false**, with no newly selected file versus the initial selection. No full suite or full fallback was run. The run logs `TEST_SELECT_WAIT 2 slot=3/6 crit` and the Darwin watchdog skip as base/env; the slot wait is not a failure. Selected existing browser tests ran headless. The selector's root+net group completed 1927 tests: 1906 pass, 14 fail, seven skipped. Its v2 group stalled after I1e's `/proc`-dependent detached-child test. **The original run reached its 5400-second timeout, exit124**, printing `THCSNQ2_TIMEOUT 5400.0s node` and identifying interrupted `tests/v2/i1e_activation.test.mjs`. There is **no literal aggregate `TEST_SELECT pass=...` footer** and later selected groups did not run; no aggregate green result is claimed. `E/selector-final-state.json` retains the exact command, exit and literal lines. Late THCS-only corrections were independently rerun in A1, the named list and NHAKEN2; the original selector log is not represented as testing those earlier bytes after correction.

## Inherited failures and candidate integration failures

BASE reproductions use the exported checkout **as cwd**, with its own register. Earlier absolute-path runs from the candidate cwd and an unpreloaded v2 run are not used as reliable import/graph comparisons.

| Classification | Evidence and outcome |
|---|---|
| base/env: A10 helper hashes | Same arm64 helper snapshot mismatch, candidate and BASE; one of the 16 named-list failures, `base-selected-node-cwd.tap` |
| base/inherited: Wave3 census | Original inventory omits already-registered `hoanbien`; 15 identical failures on BASE (24 tests: nine pass/15 fail), `base-wave3-census.tap`. Its unrelated inventory stays unchanged |
| base/env: NX86 | Four failures require Linux `prctl`/`/proc`, identical on BASE, `base-selected-node-cwd.tap` |
| base/inherited: XB5bSLFU and ridge | Same exact dispatch-tape/geometry hash mismatches on BASE, `base-selected-node-cwd.tap` (48 tests: 41 pass/seven fail) |
| base/inherited: CENTRALSTRIP browser | Same outside-tree hash at T1/T3, `base-selected-browser-cwd.tap` |
| base/env: XB2c browser health | Same missing horizon land texture at T1/T3; worker/cache/upload checks themselves pass, `base-health-comparison.json` |
| base/env: I1e hang | BASE reproduces `/proc` ENOENT/detached-child failure and remains pending until its D600 bound; this does not certify unrun later selector groups |
| **candidate FAIL: XB9** | BASE passes; new `thcsnq_masonry/atlas/stone/steel/canopy` keys are absent from protected `content/gfx/lm_materials.json`. Runtime material inventory integration remains required |
| **candidate FAIL: offGraph** | Mandated registry row invalidates protected registry source pin in `tools/qa/i1_offgraph.mjs`; LTSTAD guard and eight v2 boundary assertions fail candidate. BASE's eight files pass 33/33 (`base-selected-v2-register.tap`); targeted candidate assertions fail 0/8 (`candidate-offgraph-final.tap`) |

The material inventory and import-graph checker/pins are outside WRITE_SET and explicitly denied. They remain intact. Reusing misleading old bucket names, repinning a denied checker or weakening unrelated assertions would not complete their integration. The NHAKEN2 exact old-row assertion is the sole authorized outside-test update; its original selector failure is superseded by 14/14 green.

## A4 photo, phone and night evidence

`E/cameras.json` records all six numeric world eye/target coordinates, yaw -2.937136, FOV55, 1448x1086/DPR1, clear fixed 10:00, and the exact supplied tuples. The corrected file is identical for BASE/final and both tiers. **Camera chronology FAIL:** G1/G2 were initially misidentified; the origin was corrected after the first renders. `cameras-initial.json`, `initial-*` images and `cameraCorrectionAfterFirstRender:true` remain. This is not described as the required pre-first-render calibration.

Raw images are `E/world-{base,final}-T{1,3}-N{174,176,178,179,180,173}.png`. `comparison-T1.png` and `comparison-T3.png` show attached photo / BASE / candidate in columns, without fitted transforms or masks; fixture images are supplementary. N175/N177/N181 cross-check separation, occlusion and colour. Event arches/anniversary copy, brands, slogans and transient vehicles are excluded from architectural scoring.

Each score vector is layout/scale/colour/silhouette, each /5. Both tiers have the values below; `photo_scores.json` contains twelve individual rows and reasons. **Zero of twelve pass** the per-axis >=3, total >=16 and >=BASE+3, and four verified tie-point requirements.

| Photo | BASE vector / total | Candidate vector / total | Verified ties <=5% diagonal | Main mismatch |
|---|---|---|---:|---|
| N174 | 0/1/2/0 = 3 | 3/2/3/3 = 11 | 1/4 | Sign/pier vertical proportions and eaves silhouette |
| N176 | 0/1/2/0 = 3 | 2/2/3/2 = 9 | 0/4 | Retained frontage/pole obstruct prescribed oblique view; cap/depth shape |
| N178 | 1/1/2/1 = 5 | 1/2/2/1 = 6 | 0/4 | Retained building obscures portal from prescribed eye |
| N179 | 2/2/2/1 = 7 | 3/2/3/3 = 11 | 2/4 | Portal proportions, backdrop arrangement and scale |
| N180 | 1/1/2/1 = 5 | 1/1/3/2 = 7 | 0/4 | Arcade arrangement does not match the photographed yard view |
| N173 | 0/1/2/0 = 3 | 1/1/2/1 = 5 | 0/4 | Gate/booth rhythm obscured by retained street geometry |

`E/tie_points.json` records four manual reference landmarks per view (+/-5 px), their actual geometry/world coordinates, analytic camera projections and residuals. Occluded, out-of-frame or unverified points do not count; N180's facade correspondences are explicitly unverified. The construction is numerically richer than BASE but does not meet photo fidelity. External shops were not moved to clear an image.

Real phone PNGs are 1170x2532 from a 390x844, touch, DPR3 browser context at 10:00; engine render DPR is 1/1.5 for T1/T3, recorded in `native-supplementary.json`. **Phone FAIL:** the full name's right end is clipped. Rendered opaque interior glyph/background sampling in a fixed ROI gives **3.810466:1 T1 / 3.813313:1 T3**, below 4.5:1 (`phone-contrast.json`, coordinates/populations retained). Authored swatch ratios are not substituted for rendered contrast.

At 21:00 the roof remains translucent blue, with a world tree visible through it; no added light/updater is used. The facade atlas/trim is overly bright at night and remains a mismatch. Default-off installed landmark buffers match BASE exactly at both tiers. Fixtures have no page/HTTP errors. Full-world runs encounter inherited unavailable assets; no new boot/page/shader error was observed, but the absolute zero-error acceptance cannot be claimed in this local asset environment.

`native-supplementary-broad-aabb.json` retains the initial exit 1 caused by broad-AABB duplicate classification. The corrected runner uses the precise site boundary and completes ten runs with exit0 (`native-supplementary.json`, `native-supplementary-final.log`). A separate QA placement error caused an intermediate 180-second page readiness timeout (`native-campus-pre-correction.json` and log); it was corrected and the final four-run audit exits0. Neither superseded run is relabelled as green.

## A5 real Metal performance and diagnostics

All native work uses the shared `gpulock` and real **ANGLE Metal Renderer: Apple M5 Ultra**, with recorded actual tier/GPU; no software GPU result is a performance claim. BASE/final share local assets, seeded route 1411, fixed time10/weather clear, viewport1448x1086/DPR1, opt-in school flags and traffic off.

`D 3600 node tools/qa/thcsnq2.mjs --mode perf --out "$E" --base-root "$E/base"` exits 1 after 36 runs. Each tier has three initial BASE noise samples and six interleaved BASE/final pairs (alternating pair order). Each run warms 10 s and samples **30 s total over a seven-bin route**, not 30 s for each view. A single additional three-BASE-sample noise set per tier was made; it was not a repeat of the full paired matrix. That scope is a remaining methodological limitation.

The exact allowance is `min(.05*BASE, max(.02*BASE, 2*BASE_MAD))`, applied to paired median deltas at p50/p95 for frame, render CPU and frame CPU in every view/control bin. Raw samples are in `native-perf.json`; all 84 rows are in `perf-summary.csv`.

| Perf result | T1 | T3 |
|---|---:|---:|
| Passing / failing metric-bin gates | 15 / 27 | 18 / 24 |
| Paired deltas above permitted allowance | 4 | 7 |
| Scene pre-freeze mesh inventory BASE -> candidate | 4863 -> 4864 | 5477 -> 5478 |
| Scene pre-freeze triangles BASE -> candidate | 30905551 -> 30906211 | 38776775 -> 38777739 |
| Scene pre-freeze texture bytes incl mips BASE -> candidate | 139060693.33 -> 139453909.33 | 487485226.67 -> 489058090.67 |

Overall **33/84 pass, 51/84 fail**. Maximum initial noise is 106.25%; after the one noise repeat it remains 31.58%, above5%. Shared-host noise does not prove a candidate regression, but it prevents the requested performance acceptance; several paired deltas also exceed the allowance. **A5 FAIL**, with no performance certification.

Actual `gfx.stats` main-pass draw counters **before postprocess** satisfy BASE+2 in every one of the six pairs, at both p50/p95 in all seven bins (`render-pass-summary.json`). In N174/N176/N178/N179/N180/N173/street-control order, p95 call deltas are `[+1,+1,0,0,-2,0,-1]` T1 and `[+1,+1,0,0,-2,0,0]` T3; the maximum is +1. The same evidence retains actual main-pass triangle counters. T3 postprocess counters are separate; a final compositor's one draw is not substituted for the scene count. The table's pre-freeze scene inventory is a separate mesh/triangle and uncompressed RGBA+mipmap byte estimate. Its triangle totals precede the first tree-instance update and therefore do not include the final installed vegetation delta; the independently measured installed-tree ledger above is authoritative for that saving.

`D 240 node tools/diag.mjs --port <owned-ephemeral-port>` ran candidate (53720) and BASE (55361), each exit1, real Metal, with zero traffic invariant violations. Their seven resource404 console errors are identical; no new JS/shader/page error is observed (`diag-comparison.json`, `diag-final/diag.log`, `diag-base/diag.log`). The servers were task-owned, short-lived and used allocated ephemeral ports.

## Test oracles updated

`tests/nhaken2_integration.test.mjs:38`: before, the protected registry comparison normalized only the NHAKEN2/HOANBIEN rows and NHAKEN2G caps. After, it additionally normalizes **only the exact** mandated `thcsnq: { 3: 2048, 1: 768, calls: 6 }` row back to the historical `thcsnq: { 3: 114, 1: 114, calls: 5 }` before the same byte comparison. Task section3 requires this sole row change; the user's 14/11 **TEST ORACLES OUTSIDE WRITE_SET** rule authorizes the minimal assertion adjustment. The test is retained, other source bytes/allocations/assertions still fail on changes, and the complete file passes14/14. No other outside oracle was changed.

## Incidental

No outside census fixture was repinned. The temporary unrelated Wave3 Ho An Bien inventory addition was removed; its BASE failure is disclosed. Inside WRITE_SET, `tests/nx142_lm_budget.test.mjs` is normalized from CRLF to LF because the default `git diff --check` treats its added CR characters as trailing whitespace. Apart from that cosmetic normalization, only THCS assertions/ledger content changes; upstream/other-landmark assertion content is preserved.

## Final review and handoff

`E/self_review.md` lists every required gate/fact with PASS/FAIL/NOT RUN, commands, exits and evidence. `E/scope.json` checks changed/untracked paths; `E/source-manifest.json` identifies the reviewed product/test/QA bytes. Final `git diff "$BASE" --stat/--check`, the staged allowlist, protected hashes, photo exclusion and `D 180 node tools/ci_brand_grep.mjs` are recorded in `E/final-checks.json` and logs. The E report copy is byte-identical to this report. Commit metadata is in `E/commit.json`; no evidence PNG/JPG or BASE export is committed.

Further work needs a new survey/layout iteration that clears all prescribed image/tie/phone gates, an authorized shared-owner material inventory and source-pin integration, verified dispatcher scope receipts and a quiet matched performance run with the full requested sampling method. None is waived by the green numeric checks or inherited failures. The candidate remains opt-in; no push or deployment was performed.

## THCSNQ2 (2026-11-14)

Identify both physical entrances against retained world geometry before freezing the first camera. Measure the real phone glyph/background pixels and complete triangle/solid interiors; a geometry fixture, authored colour ratio or bounding-box duplicate count alone cannot establish image fidelity or installed-world correctness. Count the installed tree record and its actual pit flag, not an assumed vegetation cost. New material buckets and a mandated registry row require their shared inventory/source-pin owners; keep denied guards intact and record the integration failure.

THCSNQ2FU lesson: the shared night clock overwrites facade emissive intensity, so reduce the serializable emissive colour to control night bloom. Fit both gate inscriptions to the portrait view and lift only the shaded boards' albedo; verify the resulting glyph/background pixels at both tiers. Transferred worker ImageBitmaps can already be vertically flipped: restore atlas orientation before projecting glyph bounds. The original camera chronology and photo scores above remain historical evidence.

STATUS: NO-GO: photo fidelity, mobile sign contrast, camera chronology, shared integration and performance gates remain unresolved.

</details>

STATUS: GO
