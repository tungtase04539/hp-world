# M2L3 — Tháp Tường Long thủ tục

Completed deliverable: dormant procedural landmark, CPU regression and four-tier fixtures, terrain placement printer, disposable landmark-check overlay, and isolated Metal viewer/capture tools. Registration belongs to M2.

Base / checkout-before-edits: `d05b30ab25d4f1cdb481c4381459d480289bbbba`. Branch: `mac/M2L3`.
Landmark Git blob: `6c144b03abc5a38ee0be1f47a8e1f7e96aef5a1e`. Viewer Git blob: `02a3a497b3e8b0c25e65c7204ad473bdd92ba218`. Test Git blob: `16d81827f267b70b936319bde3ed9d1fddb48480`.
The containing commit identifies this report; its exact SHA is also saved in the external `commit.txt` after commit. Evidence root: `/Users/macstudio/hp-world-work/jobs-out/M2L3`.

## Authority and number → source

| Numbers / decisions | Source |
|---|---|
| Ten footprint points, site centre `[9206,15833]`, OSM way/627899751, reference OBB 147.3 × 118.4 m / 32°, sea hint `[-0.811,0.585]` | `docs/v2/design/D9/data/landmarks.json`, `ds_lm_tuonglong`; site polygon is copied exactly and deeply frozen |
| Tower 37.14 m; nine storeys; base 10.0 m; taper 0.45 m/storey; 1.2 × 2.0 m niches on four faces; 4.5 m painted gilt finial | D9 SPEC §7.3 and landmark look sheet; certainty `web_multi` for tower height |
| Storey heights 4.6, 4.2, 3.9, 3.6, 3.4, 3.2, 3.1, 3.0, 3.0 m, summing to 32.0; crown 0.64 m | M2L3 TASK 1 and verified facts; height balance 32.0 + 0.64 + 4.5 = 37.14 |
| Platform 18 × 18 m, nominal 1.2 m datum; rail 0.95 m and clear stair gap 4 m | D9 SPEC §7.3 / M2L3 TASK 1 |
| One-metre OBB-centred grid; 1 m platform/hall margins; platform ground range ≤ 2.5 m; highest mean; ties within 0.05 m favour distance to site centre; 20 m downhill probes | M2L3 TASK 1 placement contract; OBB rule matches `index.js::obbOf` |
| `yTop=max(lo+1.2,hi+0.15)`; skirt to edge minimum minus 0.6 m; stair rise ≤ 0.17 m; hall gap `max(6, stairRun+3)` | M2L3 TASK 1 terrain contract |
| Hall 12 × 8 m, family `chua`, eave 3.0 m; 4 corner uplights | D9 §7.3 and M2L3 TASK 1 |
| Render `#D8C7A2`, dark tile `#4A3E36`, gilt `#C9A24A`, metalness 0 | M2L3 verified palette / D9 material IDs; gilt uses the kit's flat Lambert bucket |
| Budgets T3 30000 / T1 10000 / 5 calls; stricter deliverable ceilings 27000 / 9000 | D9 look sheet and M2L3 TASK 1 |
| Tread 0.32 m, reveal 0.18 m, eave overhang 0.85 m / corner lift 0.32 m / thickness 0.10 m; 0.20 m platform cap | Original procedural design in this module, bounded by the task |
| Hall plinth 13 × 9 m, clearance 0.35 m, buried bottom 0.4 m; roof rise 2.25 m, overhang 0.85 m, corner lift 0.60 m, flare 0.45 m, sag 0.18 m | Original procedural design, rendered with the existing kit's curved VN roof |
| Hall clay calibration `#E2B59C` / underside `#9A7658` | KNOWLEDGE §5b procedural tile calibration; remaining joinery, stone, trim and niche colours are original design |
| Baluster pitch 0.90 / 0.44 m; eave subdivisions 8/12/16 × 2/3; lathe segments 10/16/20; six/twelve arch segments; finial radius profile and moulding/joinery dimensions | Original LOD and silhouette design, not surveyed ornament |
| Lamps at local ±7.6 m, 0.34 × 0.20 m housings / 0.25 × 0.06 m lenses; wash 0.28 to height 37.14 m | Original implementation of the four-uplight requirement through `.light()` and kit night channel |
| Numeric epsilons, topology indices, 256-step search bound, and shading scalars | Algorithmic constants in the authored implementation |
| Viewer 240 m patch / 120 subdivisions (2 m); four 58 m diagonals; 1.7 m eye height and distance before the stair; 300 m sea-side radius | M2L3 TASK 4 plus isolated QA framing choices; not production terrain changes |

No reference photographs or captures were supplied. Materials use the kit's self-drawn procedural canvases. The runtime builder imports only `three` and `./kit.js`.

## Placement rule and result

The pure planner reproduces the minimum-area, long-axis OBB rule. It enumerates integer metre offsets from that OBB centre. Exact rectangle containment rejects concave notches between sample points. Each platform has 361 terrain samples. A face must admit a measured whole-tread stair and the 12 × 8 m hall with its 1 m margin. The hall is centred on local +Z, with its doors facing the tower.

Candidate score is mean platform ground. A global best-score band of 0.05 m selects the closest candidate to `[9206,15833]`; this avoids a non-transitive pairwise comparator. The reported top five repeat that ranking for the remaining candidates. Entrance face maximizes the dot product with the central-difference downhill vector over 20 m; ties use the supplied sea hint. The committed orientation is 4.171 radians and face 3, west-northwest.

```js
export const PLACE = Object.freeze({"x":9271.708,"z":15815.7,"th":4.171,"face":3,"lo":14.568,"hi":17.066,"mean":15.791});
```

Feasible candidates: **8309**. `tools/doson/m2l3_place.mjs --print` reproduces the block exactly (`place.txt`).

| Rank | X | Z | Mean ground | Low | High | Face |
|---|---:|---:|---:|---:|---:|---:|
| 1 | 9271.708 | 15815.700 | 15.791 | 14.568 | 17.066 | 3 |
| 2 | 9270.843 | 15821.015 | 15.691 | 14.467 | 16.966 | 3 |
| 3 | 9271.018 | 15818.786 | 15.714 | 14.492 | 16.989 | 3 |
| 4 | 9271.193 | 15816.557 | 15.737 | 14.516 | 17.011 | 3 |
| 5 | 9270.852 | 15815.184 | 15.706 | 14.488 | 16.976 | 3 |

Live build: platform top 17.216089 m; ground low/high 14.567812 / 17.066089 m; skirt bottom 13.967812 m. Sixteen stair risers are 0.162446 m, run 5.120 m, with foot at measured ground 14.616953 m. Hall centre is local +Z 21.120 m and its plinth top is 15.026245 m. Platform, tower and hall each provide one solid. Every emitted vertex lies inside the site polygon (maximum outside distance 0 m).

`build()` samples foundations at the frozen position and never runs the placement search. Raising the supplied ground callback by 8 m raises the live platform by exactly 8 m. Its explicit `k.frame(..., yTop)` avoids the context's clamped lowland datum.

## Geometry and CPU regression

| TIER | Tris | Calls | Bad normals | NaN | Tip above platform (m) | Float32 geometry hash |
|---|---:|---:|---:|---:|---:|---|
| 0 | 8652 | 5 | 0 | 0 | 37.140 | `29356615a16454cad79f63d63898bb7d0914ac34bc9588dc93136211b459b244` |
| 1 | 8652 | 5 | 0 | 0 | 37.140 | `29356615a16454cad79f63d63898bb7d0914ac34bc9588dc93136211b459b244` |
| 2 | 18494 | 5 | 0 | 0 | 37.140 | `074f5f46641faf855ba26e8a13c51e847030155f07c2a32c523958b4e5a74007` |
| 3 | 21316 | 5 | 0 | 0 | 37.140 | `6811f7c0084a136fe00d20cd21954d6978f50d227cc44534ce1ac8ae7bb1c547` |

Five buckets only: stone, stucco, flat, tileVN and wood. T0/T1 use dark niche quads and wider-spaced geometric balusters; T2/T3 have 36 arched reveals. T3 adds hall ridge dragons and denser eave/finial sampling. Open eave annuli avoid hidden full-roof interiors. The platform cap meets the skirt without coincident coloured top faces.

The fixture hash covers bucket names, Float32 p/n/c/uv/emission data and Uint32 indices, matching renderer precision rather than final double bits. Independent builds match; actual flushed calls and night channels are checked. Tests also inspect storey/hall/platform corners, 80 lit vertices clustered into four fixtures, 3 solids, ground/skirt/stair constraints, all tier limits, flags, static import closure and forbidden operations.

First test was written before the landmark: base-red produced `M2L3 tower height NaN` (`base-red.log`). Final tests: **6 pass, 0 fail, 0 skip** both plain and with the register preload (`test-plain.log`, `test-final.log`). No browser is used by the new tests.

## Checker overlay and captures

`node tools/doson/m2l3_lmcheck.mjs --out <external dir>` copies js, lib, tests/net and the original checker. It adds one TARGETS row and one budget row after exactly-once anchors, plus the descriptor import. The current base has no root package.json, so the overlay receives only a local ESM descriptor. `content/talent/group/catalog.js` is copied as the existing i18n import's dependency. Production files remain inputs. Both tiers pass; `lmcheck/overlay-evidence.json` records anchors and package handling. The overlay is removed even on failure; `flagoff.txt` confirms absence.

Captures used `node tools/qa/gpulock.mjs run -- node tools/doson/m2l3_shot.mjs --tier N --out ...` for N=1,3. Both report **ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)**, headless Metal, zero console/page errors and six PNGs. The capture helper uses an ephemeral loopback port and its own disposable browser profile. The renderer totals include the viewer's 28,800-triangle terrain patch.

| Tier | View | Calls | Renderer tris | Luma mean | Luma stddev |
|---|---|---:|---:|---:|---:|
| 1 | diagonal_1 | 6 | 37452 | 177.215 | 30.687 |
| 1 | diagonal_2 | 6 | 37452 | 176.787 | 29.370 |
| 1 | diagonal_3 | 6 | 37452 | 173.490 | 27.618 |
| 1 | diagonal_4 | 6 | 37452 | 174.492 | 29.475 |
| 1 | stair_eye | 6 | 37452 | 174.982 | 43.667 |
| 1 | sea_300m | 6 | 37452 | 188.234 | 20.841 |
| 3 | diagonal_1 | 6 | 50116 | 177.287 | 30.393 |
| 3 | diagonal_2 | 6 | 50116 | 176.887 | 29.060 |
| 3 | diagonal_3 | 6 | 50116 | 173.622 | 27.291 |
| 3 | diagonal_4 | 6 | 50116 | 174.596 | 29.160 |
| 3 | stair_eye | 6 | 50116 | 175.419 | 42.764 |
| 3 | sea_300m | 6 | 50116 | 188.237 | 20.835 |

All twelve final images were opened and inspected; `visual.md` names each observation. Nine levels, finial, continuous roofs, grounded skirt and the stair/hall relationship are visible across the six views. At the nearby 1.7 m eye point the upper eaves naturally hide the finial; the diagonals and 300 m view establish the full silhouette. The far view's finite ground-patch edge is part of this isolated viewer.

## A0–A7 and regression evidence

| Gate | Command / evidence | Result |
|---|---|---|
| A0 | Read CLAUDE, KNOWLEDGE §5b/LMPROC and D9 §7 / §12 M2.6; contracts evaluated against pinned base, RegExp m, `requires.json` | 12/12 pass |
| A1 | Pinned `git grep` over tests/tools/js, `census.txt` | No prior matches; no required edit outside WRITE_SET |
| A2 | `dl 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/lm/m2l3_tuonglong.test.mjs`; also plain Node | Required base-red, then 6/6 final, no skips |
| A3 | `dl 300 node tools/doson/m2l3_place.mjs --print`; `dl 900 node tools/doson/m2l3_lmcheck.mjs --out "$OUT/lmcheck"` | PLACE matches; T3 21316/30000, T1 8652/10000, 5/5 calls, overlay gone |
| A4 | gpulock capture command above, T1/T3; `shots_t1/views.json`, `shots_t3/views.json`, `visual.md` | Twelve inspected PNGs, Apple Metal, zero errors, luma stddev > 4, calls 6 |
| A5 | `flagoff.txt`, hash-object sentinels and Pages selectFiles comparison | mapdata/registry/index/index.html hashes equal base; only added shipped file is `js/lm/ds_tuonglong.js`; runtime flags inert |
| A6 | Named eight-file regression, scanners, bare checker, supplied selector | See base/env classification below; zero owned failures |
| A7 | `git diff --name-status` / `--stat`, `git status`, Provides regexes, `self_review.md` | New files within WRITE_SET; all four Provides symbols pass |

The named regression has 64 passes and one unchanged A10 geometry hash failure on both the task tree and pinned-base worktree. The two differing helper hashes (spire and roseWindow) are identical between these Mac runs; no kit code changed. This is **base/env** under the Mac rule (`regression.log`, `regression-base.log`).

Bare `tools/lm_check.mjs` matches base exactly: **281874/300000 T3**, **125141/130000 T1**. `check_i18n_js.mjs --ci` and `ci_brand_grep.mjs` exit 0; i18n reports the same 9071 inherited strict findings, and the new builder has none. Its inventory reports 982 owner files versus 981 on base, exactly the one added JavaScript module; every finding line is identical. Brand scan: zero hits / zero stale entries. Staged E10/NX225/asset checks pass 16/16 (`census-staged.log`).

The supplied selector at the MAC_ATTACH path requested FULL because the fixture was reached by 43 tests (>40), including broad repository scans. **SELECTOR_FULL_SKIPPED**: the task forbids the full suite. The unmodified selector's exported graph, reachability, stem matching and run planner are used to run the union selected for each changed file: **380/1661 files, full=false**. `selection-final.json` retains the original FULL decision; `selection-per-file.json` records every file-specific decision and union; `selection-run.mjs` records the requested `--base d05b30ab25d4f1cdb481c4381459d480289bbbba --run --no-cache` invocation and applies this explicit exception. The first four groups completed 145 files. The 235-file server group was moved to a fresh bounded run before the first 2400-second command deadline; partial server results are excluded from the aggregate. The resumed serial server group received a separate bounded 15-minute watchdog handoff; `selector-watchdog-handoff.json` records verified ancestry/cwd and completion, and the original timeout supervisor was paused during that handoff. `selection-completion.json` records the four completed groups plus the complete resumed server group. Existing browser-driven tests selected by that union run headless as selected, including the real v2 origin layouts; the new CPU gate stays browser-free.

```
TEST_SELECT pass=3685 fail=26 files=380 ms=5034709 skip=16
```

All 27 recorded failing cases below reproduce on the pinned Mac base with the same diagnostic after normalizing process IDs and owned scratch paths, and unchanged test source (`base-env.json`).

| File | Cases | Cause / evidence |
|---|---:|---|
| tests/a10_lm_night.test.mjs | 1 | ARM double-precision helper hashes; regression-base.log |
| tests/fix2fu_watchdog.test.mjs | 3 | Linux /proc is absent; watchdog-base.log |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | Linux prctl is unavailable; selected-root-base.log |
| tests/ui3_fonts.test.mjs | 1 | Existing @font-face in tools/qa/nq/nq20_wall_view.html; selected-root-base.log |
| tests/v2/i1e_activation.test.mjs | 1 | Linux /proc child cleanup; i1e-base.log |
| tests/v2/nx07_migration_scope.test.mjs | 2 | NX75 Linux supervisor refuses darwin; selected-v2-base-matched.log |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | Linux supervisor / startup cancellation; selected-v2-base-matched.log |
| tests/pages/build_pages.test.mjs | 2 | Inherited HEAD release gate errors; login path is stub-only; selected-pages-base.log, selected-pages-stub-base.log |
| tests/pages/glb_parts.test.mjs | 1 | Same inherited HEAD release gate errors; selected-pages-base.log |
| tests/pages/nx83_release_fixture_lifetime.test.mjs | 3 | Unchanged fixture lifetime assertions reproduce; selected-nx83-base.log |
| server/test/i1a_economy.test.js | 1 | Linux /work fixture path is absent; selected-i1-base.log |
| server/test/i1e_internal.test.js | 1 | Linux /proc/self/task/<pid>/children is absent; selected-i1-base.log |
| server/test/nx140_gateway_seq_fuzz.test.js | 3 | Handler observer and child RSS harness failures; selected-nx140-base.log and selected-nx140-base-repeat.log |


The first NX140 base run exposed a closed-auth variant; a second, isolated base run reproduced the selected child-RSS-ceiling variant with the same runtime flags and child result. Both base logs are retained.

NX83 append-barrier and helper-liveness metadata also match exactly between the task tree and base (`nx83-base-comparison.json`).

The unmodified Linux watchdog tests required cleanup of their own leaked fixtures on this Mac. Every signal was preceded by verification of the PID's ancestry to this job's shell and a cwd inside this worktree or its own evidence base worktree; the PID/ancestry/cwd audit is external. No process belonging to another job was signalled. Pre-existing dependency links are mirrored into the detached evidence base to match the Mac test environment; no dependency installation is performed.

## Unapplied M2 integration hunks

These rows are review material only and are not applied in this job. M2 must consume `dsRegistration(search)` only when it returns DS_LM for `?doson=1`, and apply the zone's distance gate consistently to inventory, loading, claims and building. Keep the current registry's synchronous/pure contract when designing that integration.

```diff
 // js/lm/registry.js :: LM_MODULES
+  ds_tuonglong: 'ds_tuonglong.js',
 // js/lm/registry.js :: LM_BUDGETS
+  ds_tuonglong: { 3: 30000, 1: 10000, calls: 5 },
 // js/lm/index.js :: TARGETS (descriptor imported by the future integration)
+  ds_tuonglong: { key: 'tuonglong', title: 'Tháp Tường Long', legacy: {}, site: DS_LM.site },
 // M2 zone adapter, before registering/claiming/building the descriptor
+  const descriptor = dsRegistration(search);
+  if (descriptor && dosonDistanceGate) { /* M2 zone registration */ }
```

The current 19-key inventory and LM_OPT_IN stay as dispatched. LM_TOTAL_BUDGETS cannot absorb a reserved additional 30000 T3: 281874 + 30000 = 311874 > 300000. Even the actual 21316 triangles would total 303190. T1 also exceeds its current total if added directly. M2 needs a separate Đồ Sơn total and distance gate; these individual rows cannot be applied alone.

M2 must claim POLY and suppress M1 buildings inside it before constructing the landmark. Restore the existing flag-off behavior when the zone is disabled. D9 M2.6's `pos ± 3 m` is inapplicable to the tower centre here: pos is the OSM site's centre, while the task explicitly derives the tower position from the highest feasible terrain plateau.

## Gaps and Incidental

The real entrance/site gate and the historic hilltop remain unconfirmed without reference captures. The chosen face and location follow the terrain/facade rule; roof ornament and finial profile are authored procedural design. This job establishes native Mac geometry/rendering evidence; the Linux merge CI remains the cross-platform follow-up.

Incidental: none. There are no edits outside WRITE_SET and no census assertion changes. Source/model registration is deferred to M2.

## M2L3 (2026-11-13)

On a hill, always give makeCtx.frame an explicit live foundation datum: its default baseAt clamps to 2.6 m. Use an offline constrained placement search and a frozen descriptor so build only samples local foundations. Annular eaves keep nine storeys readable without hiding nine complete roofs inside masonry. Keep low-tier geometric balusters sparse to retain the five-bucket limit. A disposable copied registration lets the original checker audit an unregistered module. For portable geometry fixtures, hash renderer precision rather than incidental final bits of CPU doubles. Linux process-supervisor regressions need explicit Mac base comparisons and strictly owned fixture cleanup.

KNOWLEDGE.md is read-only for this task; this lesson is recorded here.

STATUS: GO
