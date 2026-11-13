# M2L4 — Chùa Hang (Đồ Sơn)

Date: 2026-11-13. Branch: mac/M2L4. Pinned base: `d05b30ab25d4f1cdb481c4381459d480289bbbba`. D9I merge ancestor: `77b6e52823e7a09ec815877838a1ef96e44b1b7a`. Module Git blob: `3293d00eefbcc556791d5ad14906a353d477b6df`. Final commit receipt: `/Users/macstudio/hp-world-work/jobs-out/M2L4/commit.txt`.

Procedural, worker-safe landmark built with the shared canvas material kit. Production remains unregistered: no existing runtime file, registration table, flag parser, world placeholder or shared helper was edited. The module's default export has only `build`. All acceptance activation is disposable. No installation, publication, push, external asset download or owner approval is claimed.

## Sources and dimensions

S = `docs/v2/design/D9/SPEC.md` §1, §6, §7.4, §12 M2.6; J = its `data/landmarks.json` row `ds_lm_chua_hang_doson`; SH = `assets/ds_landmarks.svg`, 10 px/m, y470, x1070–1410; O = supplied OSM node/way geometry, © OpenStreetMap contributors, ODbL; d = specified procedural design choices. The module's Vietnamese header attributes each set.

| Feature | Result (metres) | Source |
| --- | --- | --- |
| Frame | [11526,16579], theta0.4615; +Z road normal (0.4453,0.8954) | S; O node6507010263, way1319774609, nodes847694153→8656055377 |
| Street clearance | all local z≤4; road axis11.07m away, half corridor7m | O; S cross_sections xs_town_single |
| Gate | central opening3.20/apex3.80; side1.40×2.60; piers0.70, depth1.20; roofs5.0/4.2 | S/J, SH, d |
| Courtyard | 14×10, z−0.6…−10.6; walls1.2; urnØ0.9×1.2 on0.4 plinth | S/J, d |
| Hall | 12×7, z−10.6…−17.6; floor+0.30, eave3.0, ridge6.0, overhang0.8; four columns, three open door bays | S/J, SH, d |
| Rock | x−9…15, facez−19; crest14→16.5→12; back to groundz−34; base3m below minimum ground | SH, d |
| Cave | x+6; mouth4×3; sill+0.6; walking depth3.0 with0.5 rear altar recess; altar1.6×0.8×1.0 | S/J, SH, d |
| Vegetation | two self-built frangipani, ≤500 triangles each | S, d |

Colours: render #BDB6A6, roof target #6E4A3C (vertex albedo compensates kit tile shading), openings #4A3E36, cave #2A211A, paving #B5AFA4, rock #7E705E/#4E4A3E. Seeded vertex variation supplies rock streaks and moss. Altar warm emission and red lantern emission share existing `material|core` buckets with Builder night channels and `B.light()`.

Ground is sampled on a1m grid of the courtyard/hall union, without the legacy baseAt clamp. Floor y0=max+0.05; terrain fixture y0=28.021861268434563. Stone skirts reach groundMin−0.5; rock reaches groundMin−3. Forecourt risers stay≤0.17 with at most30; larger drops set the terrace flag plus `info.warn`, but the retaining geometry fails the extra stress fixture described below. An east-side paved approach links the hall to the cave in0.15m rises.

Deviation: the cave sill follows the task's+0.6m design value; SH draws+2.0m. A0.5m recess behind the3m walking tunnel accommodates the0.8m altar while preserving the specified triangle–AABB clear volume through z−21.5. The kit gate adapter retains tamQuan's three roofs while enforcing exact pier width/depth, the5.0/4.2 roof heights and the centre clearance. No copied inscription or lettering is drawn.

## Geometry and tests

| Tier | Terrain triangles | Flat triangles | 1:6 slope triangles | Calls | Limit/floor |
| --- | ---: | ---: | ---: | ---: | --- |
| 0 | 4200 | 4200 | 4220 | 4 | 7000 / 2500 |
| 1 | 4200 | 4200 | 4220 | 4 | 7000 / 2500 |
| 2 | 10554 | 10554 | 10574 | 4 | 20000 / 9000 |
| 3 | 13392 | 13392 | 13412 | 4 | 20000 / 9000 |

Plain Node and explicit preload each pass8/0/0. The identical final test on the detached pinned base fails0/8/0, first assertion `M2L4 module missing`. CPU overlay lm_check passes T3/T1; its stock fallback limits are supplemented by the tool's explicit module BUDGET checks. The overlay also copies the one content catalogue imported transitively by existing i18n code, preventing unrelated missing-import warnings.

Tests inspect actual buffers: finite channels/indices, unit normals, site/street bounds, gate/cave/hall-door triangle–AABB clearance, ray-probed gate dimensions, courtyard/hall/eave/ridge/mouth dimensions, terrain/foundation depths, outward back slope normals, all eight solid rings, three colliders, two tree budgets, emission masks and twice-built SHA-256 buffers on every tier/ground fixture. Import tests allocate zero canvases/materials before build; immutable exports and production import/registration absence are checked.

## Blocking findings and visual validation

**Owned failure:** the required overflow terrace is not safe for an arbitrary ground function. The post-freeze stress fixture `local z>3 ? -100 : 2` buries86 upward forecourt vertices, maximum3.69m. It sets terrace=true and warns, but still emits30 descending stairs rather than a retaining terrace. Evidence: `overflow_probe.json`/`.log`. This was found after Feature stop T+110; module and test remain frozen at07:07:56UTC (`feature-freeze.json`). A concrete two-file correction is retained as `terrace_correction.patch`; its disposable candidate passes8 tests and reproduces all12 normal fixture buffer hashes (`terrace-candidate.tap`, `terrace-candidate-comparison.json`). It is **unapplied**: the requested exception to the cutoff has no reply. The passing repository test checks overflow metadata but misses buried surfaces on that extra fixture. Do not integrate this revision until corrected and revalidated.

Native GPU evidence uses ANGLE Metal on Apple M5 Ultra, one browser boot at a time, acquired through the shared gpulock. Many bounded attempts expired while all host leases were busy; those are not GPU measurements. Runtime-only QA adjustments are explicit: the current1600m build-radius freeze removes the four already-published Do Son meshes, and PLAY_RADIUS clamps the player back downtown. The checker retains references to those exact removed meshes, restores them after boot without altering their geometry/materials, holds the declared camera through the existing director API, and centres lighting on that camera. Camera height is based on the sampled floor. The unmodified flag-OFF run uses neither registration overlay nor mesh restoration. Static assets missing from this sparse checkout are served from the repository's pinned ASSETS_SHA objects; no asset download or install occurs.

Earlier HTTP403, clamped-camera and culled-mesh captures are retained in explicitly excluded archives; they do not validate the landmark. This runtime restoration is a diagnostic accommodation beyond the requested two source overlays, so strict A4 integration acceptance remains unclaimed. Source/tool validation fixes after the cutoff are recorded; landmark features stayed frozen.

| Mode | GPU | Calls | Triangles | Console errors | Tool result |
| --- | --- | ---: | ---: | ---: | --- |
| T3 | ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version) | 4 | 13392 | 0 | diagnostic pass |
| T3n | ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version) | 4 | 13392 | 0 | fail |
| T1 | ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version) | 4 | 4200 | 0 | diagnostic pass |
| flagoff | ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version) | 0 | 0 | 0 | diagnostic pass |

| Capture | Global luma standard deviation | Altar/rock mean luma ratio |
| --- | ---: | ---: |
| T3/V1 | 50.772 | — |
| T3/V2 | 41.305 | — |
| T3/V3 | 61.722 | — |
| T3/V4 | 26.859 | — |
| T3n/V1 | 7.093 | — |
| T3n/V2 | 17.856 | — |
| T3n/V3 | 5.396 | — |
| T3n/V4n | 3.530 | 1.199 |
| T1/V1 | 20.661 | — |
| T1/V2 | 47.334 | — |
| T1/V3 | 54.024 | — |
| T1/V4 | 28.169 | — |

Native night cave failure: global luma standard deviation **3.530<4**; projected altar/rock mean ratio **1.199<1.5**. The first failed frame's offline calculation reconstructs the exact documented camera/projection; the final checker records the failed-shot metrics before asserting. Existing worker serialization in js/lm/idle_build.js copies only p/n/c/u/i and base materials; hydration omits Builder.flush's lmNight attribute and nightMaterial shader wrapper. Source inspection therefore identifies a shared worker-path integration blocker. Those files are read-only in this task. Do not treat nonzero raw emission masks as a native night pass.

All twelve restored PNGs were viewed against the sheet and internal impression. T3/V1 and courtyard views show the three-bay gate, urn, four-column hall and rock. T3/T1 V2 are obstructed by coarse horizon buildings; T1/V1 is almost entirely blocked. Numerical luma checks alone do not pass this visual review. Flag-OFF passes with zero matching requests, NAME absent from planned/built, Apple Metal and zero console errors.

See look_notes.md for individual PNG observations and limitations. No owner or visual approval is claimed.

## Regression

Named regression list:81 pass,1 fail,0 skip. Existing a10 helper raw-buffer hashes differ on native arm64 identically on the pinned base (roseWindow/spire); the shared helper source was untouched. Default lm_check geometry matches the base, excluding timing: T3 total281874; T1 total125141. Brand CLI passes. i18n CLI has the same9071 findings as the base; only the scanned-file census rises981→982, and the new module has zero findings.

The requested attached selector reports **full=false**,379 selected files of1661, and the four authorized changed paths. Two exact bounded `--run --no-cache` invocations reached2400s; existing Linux watchdog fixtures hang after /proc assertions. The controlled second run completed144 non-server files and124 server files; the selector's own exported runner resumed the remaining111, including the interrupted nx111 file. The union covers379; this is a resumed selection, not a single green selector invocation. No full suite was run.

Actual final resume summary (`test-select-resume.log`):

`TEST_SELECT pass=1153 fail=3 files=111 ms=1198932 skip=3`

The3 skips are existing selected tests; the new regression has0 skips. Coverage split and exact remaining filenames: `selector-resume-plan.json`; raw timeout logs: `test-select-run.log`, `test-select-final.log`.

| Existing failure | Pinned-base evidence / classification |
| --- | --- |
| a10 roseWindow/spire raw hashes | `base-a10.tap`; same arm64 values, base/env |
| fix2fu_watchdog, i1e activation smoke | `base-linux-controlled.tap`; same /proc ENOENT assertions, base/env |
| nx86 negative fixture | `base-nx86.tap`; four Linux prctl failures, base/env |
| v2 nxjc rendered fixture | `base-nxjc.tap`; two GPU-lease acquisition timeouts, base/env |
| nx07 migration scope, nx75 fixture lifetime | `base-migrations-bridged.tap`; same six Linux supervisor startup failures, base/env |
| pages build_pages, glb_parts, nx83 lifetime | `base-pages-final.tap`, `pages-base-comparison.json`; same six failed cases and754 source-context messages, base/env |
| server i1a economy, i1e internal | `base-server-prefix.tap`; same missing /work path and /proc task enumeration, base/env |
| server nx140 gateway fuzz | `base-nx140.tap`, `base-nx140-retry.tap`; same sync/async handler failures in retry and child RSS ceiling in first base run; each failing case reproduced, pass/fail outcomes timing-dependent |

Base comparisons use the detached pinned checkout with local dependency symlinks, never the stale noibo ref. No dependency installation was performed. The selected existing browser tests ran headless as selected. The pages release fixture invokes only its dry-run stub; no deployment command or server restart was issued. Base/env failures alone do not determine this NO-GO; the owned overflow defect does.

Live failed fixture cleanup verified each exact PID's ancestry and worktree/evidence cwd before signals; receipts are retained. Previously orphaned fixture PIDs no longer satisfy the live-ancestry condition and were not signalled; the explicit cleanup exception request has no reply. The detached base registration was removed; its data remains in E/base_fixture_hold to preserve those cwd inodes (base-worktree-removal.json). No other job's process, port, temporary data or GPU lease was altered.

## Incidental

No incidental repository edit. The i18n CLI's emitted census count increases solely because the new file exists; no fixture/assertion or scanner was changed.

## INTEGRATION

M2 must activate only under the Do Son flag supplied by M1c. Do not add an unconditional default activation. This task adds no production rows. Required future rows:

```js
// LM_MODULES, guarded by the Do Son activation policy:
ds_chua_hang_doson: 'ds_chua_hang_doson.js',
// LM_BUDGETS:
ds_chua_hang_doson: {3:20000,1:7000,calls:5},
// TARGETS:
ds_chua_hang_doson: {"key":"ds_chua_hang_doson","title":"Chùa Hang (Đồ Sơn)","legacy":{},"site":[[11501.46,16552.11],[11524.74,16540.54],[11542.11,16575.46],[11518.83,16587.03]],"center":[11526,16579]},
```

Do not put `target: TARGET` on the default module: index/lm_check interpret `mod.target` as a registry name. At index.js:261, append `|| target.center` to the centre expression, or add `LM_CENTROID.ds_chua_hang_doson=[11526,16579]`; otherwise priority scheduling receives an undefined centre. The overlay demonstrates the fallback. M2 must also extend the Do Son build/retention and playable bounds under the flag: the current freeze removes meshes beyond BUILD_RADIUS=1600 and the movement clamp pulls the player to PLAY_RADIUS. The QA-only restore/director adjustments are not a production solution. The custom frame itself always uses the OSM origin and theta.

M2 must update a11 `baseNames` and its entry-centre fixture if this landmark joins that tested list, and audit Do Son flag OFF/ON totals. Existing LM_TOTAL_BUDGETS are T3=300000/T1=130000. At the measured terrain counts, adding this one module unconditionally would produce T3=295266, T1=129341; the declared new hard caps reserve20000/7000, so capacity must be considered across all five Do Son landmarks. No total cap is raised here. LM_REPLACES gets no row: there is no replacement asset owned by this task. M2 separately owns world placeholder suppression, horizon/terrain retention at this site and the game's localized landmark sign. The shared worker packet must also preserve the night attributes/material shader; the current worker path discards them, so fixing only the new module cannot deliver the native night requirement.

## M2L4 (2026-11-13)

Lesson for the read-only KNOWLEDGE ledger: kit tamQuan base/cap overhang and side roof overhang can intrude into a nominally open centre arch. Test full triangle–AABB volumes and ray-probe the actual opening; unit normals alone also miss a reversed crest cap. Use a disposable TARGETS/centre overlay and explicit module budget checks to validate an unregistered module without changing production activation. New tests outside root/net/v2 must self-load register before dynamic repository imports, and pass plain Node as well as preload mode.

Evidence: `/Users/macstudio/hp-world-work/jobs-out/M2L4` (requires/census, red/green TAPs, geometry hashes, lmcheck, baseline comparisons, selector logs, GPU/shot records and self_review.md). Source/base and final commit receipts are retained there. No owner or visual approval is claimed.

STATUS: NO-GO: overflow terrace buries walkable surfaces; native night luma and visual integration fail

## M2L4F fixes

2026-11-13; branch `mac/M2L4F`; CPU lane, GPU=0. Pinned base `1fe5db9191cf9b2ee2a5d2f7301227cceb4d3813`; reviewed M2L4 source `d25fef3ef`. The sections above preserve the original M2L4 evidence. This section records the authorized fix round; the shared worker/night and Do Son retention/play bounds remain M2 integration work.

The requested `git merge --no-ff fix/M2L4` returned “Already up to date”: that local ref points to unrelated ancestor `d05b30ab2`, with none of the four deliverable files. Local history contained the reviewed four-file deliverable on `mac/M2L4`, commit `d25fef3ef`; its source matches the supplied F1 patch and findings. Merged that exact commit with `--no-ff` as `e19358d25038ff4ffcfce50287bfebc4e00241c2`. Its metadata was amended with the required co-author trailer as `8d54cfa068cf632730c9cca6d98fda5d81c52d10`, with an identical tree (`merge-commit.json`). Both the merge delta and the final pinned-base delta contain only WRITE_SET paths. No ref was moved on another branch.

### Fixes and regression proof

F1: applied the supplied retaining-terrace patch. Overflow now emits one floor at y0, zero stair risers, rise=0, landingY=y0 and the existing warning. On `local z>3 ? -100 : 2`, T3 has 264 upward-facing stone vertices, zero buried vertices and zero below-ground depth. The new surface test checks all four tiers. The F1-only stage preserves all 12 original normal-fixture buffer hashes exactly; see `f1-normal-hash-comparison.json`, `before-fixes.tap` and `f1-green.tap`. F2 subsequently changes rock buffers intentionally.

F2: one metre-space seeded noise field from `rng(hashStr(NAME))` displaces the front shell, subdivided end caps and back slope. Two-metre smooth tapers reach grade at x−9/+15; the interior crest anchors remain 14/16.5/12 m at x−7/+3/+13. Crest ripple vanishes at those anchors. The shell retains x−9…15, the z−19 cave face, ground closure at z−34, the buried base and the unchanged 4×3 m cave mouth centred x+6 with sill+0.6. Vertex colours sample warped oblique x/y/z streaks, grain and moss separately at each vertex while preserving kit AO, so colour is continuous across cell diagonals. T3 end-cap x spans are 0.28779/0.29549 m. Tests assert displacement, tapered ends and colour variation within more than 80% of front triangles, plus the existing geometry, clearance, collision, emission, finite-channel, unit-normal and deterministic-buffer checks. The back-slope normal probe excludes the newly curved buried end caps.

F3: the cave and existing paved approach retain their positions. No optional accent was added.

Failing first: the complete final test file on the clean pinned base fails 0 pass/10 fail/0 skip with `M2L4 module missing`. Against the reviewed module, the two focused new regressions fail 0/2/0 with `overflow terrace floor below ground` and `rock end cap is a planar vertical cut`. Final plain Node and explicit register preload both pass 10/0/0. The test's first statement self-loads `../net/register.mjs`; repository imports follow dynamically. Evidence: `base-red.tap`, `reviewed-source-red.tap`, `acceptance-plain-final.log`, `acceptance-preload-final.log`, `base-red-results.json`.

| Tier | Terrain triangles | Flat triangles | 1:6 slope triangles | Calls | Cap / floor |
| --- | ---: | ---: | ---: | ---: | --- |
| 0 | 4364 | 4364 | 4384 | 4 | 7000 / 2500 |
| 1 | 4364 | 4364 | 4384 | 4 | 7000 / 2500 |
| 2 | 11376 | 11376 | 11396 | 4 | 20000 / 9000 |
| 3 | 14214 | 14214 | 14234 | 4 | 20000 / 9000 |

`node tools/ds_lm/chua_hang_doson_check.mjs --lmcheck --out E/lmcheck` exits 0: T3=14214, T1=4364, four calls each; NaN=0, badNormals=0, farVerts=0. The checker also enforces the module's tighter 20000/7000/5 budgets. The existing inertness/import-allocation test passes. Production registry/index/world/worker sources remain untouched.

Four offline software previews compare reviewed/final front and back views, generated directly from CPU triangles and interpolated vertex colours on flat ground. Viewed all four; the final rock has rounded shoulders meeting grade and continuous oblique colour variation. The internal attached impression was viewed only as a look reference. No attachment is copied into the repository or report. See `cpu-*-*.png` and `look_notes.md`. These previews omit textures, world integration and GPU lighting; no new GPU measurement, A4 capture, owner approval or visual approval is claimed.

### Checks and selected regressions

All 12 pinned-base contract/absence/ancestor checks pass (`requires.json`); runtime/tools/test census=0 on the pinned base (`census.txt`). D9I ancestor `77b6e52823e7a09ec815877838a1ef96e44b1b7a` is recorded by `NOIBO_MERGED D9I` in `requires.log`.

Named regression list: 81 pass/1 fail/0 skip. The one a10 roseWindow/spire raw-buffer hash failure has exactly the same failing assertion and hash diagnostics on the pinned base; classified base/env. Brand CLI exits 0. i18n CLI exits 0 with the same 9071 existing strict findings on both trees; only its emitted owner-file census changes 1000→1001. The new module has zero scanner findings. Default lm_check exits 0 and matches the pinned base per module, excluding build timing: totals T3=281874/T1=125141. See `baseline-comparison.json`, `named-*.log`, `brand-final.log`, `i18n-*.log`, `lm-default-*.json`.

Attached MAC_ATTACH selector: full=false, 393 selected files of 1683, four changed paths, pinned base unchanged. The requested --run --no-cache invocation used a 2400 s outer deadline and --test-timeout 120000; it exited 124 during the server group, with no final TEST_SELECT footer. Its original first eight root files (including the Mac /proc watchdog failure) plus the exported attached runner's bounded resume cover all 393 selected files. The resume used two independent file lanes, 180 s per file (660 s for the selected rendered browser fixture), with all 385 tool footers recorded. No full suite ran. Existing selected browser tests ran headless; they are regression coverage, not new landmark GPU/A4 evidence.

Actual raw resume summary:

`TEST_SELECT_RESUME pass=3763 fail=23 files=385 skip=16 footers=385`

Actual attached-runner TEST_SELECT line for the new landmark regression:

`TEST_SELECT pass=10 fail=0 files=1 ms=4320`

The initial 180 s file bounds were insufficient for NX110 ownership and Pages. Sufficient-bound retries give NX110 7/0 on both trees and Pages 32/2 on both trees. Replacing those two initial file results yields 3796 pass/23 fail/16 existing skips across the 385 resumed files. The new/changed landmark file has zero skips. Pages' actual final footer is `TEST_SELECT pass=32 fail=2 files=1 ms=276408`; its base footer has identical counts and failing names. All failures from the 13 initially red resumed files have matching failed assertions on the pinned base; NX110 is resolved by the longer run. NX140's base additionally fails its synchronous-handler canary; every final failed case is reproduced on base. These are base/env, with no owned failure.

| Existing failure group | Pinned-base evidence |
| --- | --- |
| FIX2FU watchdog / I1e activation | same /proc assertions; unchanged fixture source, base-watchdog.log and base-selected-files/355.log |
| I1a economy / I1e internal | same /work and /proc failures, base-selected-files/075.log and /085.log |
| NX86 negative fixture | same four Linux supervisor failures, base-selected-files/289.log |
| NX07 / NX75 migration fixture | same scope/lifetime failures, base-comparison-summary.json |
| Pages / GLB parts / NX83 lifetime | same release/asset/supervisor assertions, pages-*-retry.log and base-comparison-summary.json |
| Ring NE / SW inventory pins | identical committed inventory failures, base-selected-files/308.log and /311.log |
| NX140 gateway sequence fuzz | every final failed case reproduced, with one additional base canary failure, base-selected-files/128.log |

See selector-coverage.json, selector-resume-plan.json, selector-results.jsonl, selected-files/, base-selected-files/ and base-comparison-summary.json. The interrupted original run is retained in test-select.log; no successful footer is invented for it. Cleanup signals were restricted to exact owned PIDs after fresh ancestry and worktree/evidence cwd checks (owned-signals.jsonl, stalled-fixture-cleanup.json, timeout-ownership.jsonl). A detached Linux watchdog fixture lost live ancestry after its parent exited; no later signal was sent. Its base snapshot data is retained at E/base_fixture_hold to preserve its cwd inode; base-worktree-removal.json records removal of only this job's detached registration.


### Incidental

No incidental repository edit. The i18n output census rises solely because the new module exists; no census fixture, assertion, scanner or shared helper was changed.

### INTEGRATION — M2 tasks

M2 owns `js/lm/idle_build.js` worker serialization/hydration of `lmNight` and the night material. Historical A4 V4n luma std=3.53 and altar/rock mean ratio=1.199 describe the old worker path; main-thread flush retains the emission. Preserve both attributes and material through the worker packet, then re-shoot A4 night. This fix round makes no worker edit and no new night claim.

M2 must extend the Do Son build/retention radius beyond the 1600 m freeze and extend PLAY_RADIUS, then re-shoot A4. The existing registration/flag/centre-fallback handoff above still applies. The final unregistered module adds 14214/4364 terrain triangles: unconditional addition to current default totals would produce 296088/129505, while its declared per-module caps remain 20000/7000. M2 must audit combined flag ON/OFF capacity, a11 fixtures and LM_TOTAL_BUDGETS across all Do Son landmarks.

Lesson for the read-only KNOWLEDGE ledger: capture ordinary-fixture hashes before a targeted overflow fix, verify that isolated stage byte-for-byte, then record intentional later geometry changes separately. Rock-end shape tests should inspect emitted surfaces and per-vertex colours, while retaining independent dimension/clearance/budget gates.

Evidence: `/Users/macstudio/hp-world-work/jobs-out/M2L4F`. `self_review.md` covers TASK 1–3/A0–A6 under this round's CPU-only acceptance. The final commit receipt is `commit.txt`. Report copies `E/M2L4_REPORT.md` and `E/M2L4F_REPORT.md` match this repository report byte-for-byte. Commit contains only WRITE_SET paths, with a Vietnamese message and the requested co-author trailer. No push, deploy, install, download, shared source edit or child agent was used.

STATUS: GO
