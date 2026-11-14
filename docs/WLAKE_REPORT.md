# WLAKERF2F — final shader and owner pin handoff

2026-11-14 · branch `mac/WLAKERF2F` · evidence E: `/Users/macstudio/hp-world-work/jobs-out/WLAKERF2F`.
Pinned base: `a796791254bd164a56a683308ad73c3460a183ad`. Runtime/source commit: `ec27f52bd8109e25ef3a94e14c16f01f879955b9`. The final report-only commit is recorded in E/commit.txt; its runtime and all pin targets have the same bytes as the tested source. No push, deploy, server restart, install, network fetch, child agent, credential access, or foreign-process signal.

**Change and scope.** Dry HLOD neighbour colour now fades continuously to its fallback when the wider alpha support vanishes. The previous hard cutoff produced a 0.130000000 linear-RGB jump in the new regression; final maximum is 0.000000050657. The analytic sdL inner bank fade spans 4 m (two 2 m mask texels), with the dry rim tint narrowed from 1.8 m to 0.9 m. The compiled material key was updated. Geometry and terrain heights are unchanged in this fix round.

The requested `git merge --no-ff fix/WLAKERF2` returned “Already up to date” because that local ref points to `87e5130f…`. The required `ad5aa17cc81c6c1ead815a578547ef62608717d4` object was verified and merged explicitly with `--no-ff`, producing `b308c2206de4b132fb638c689aa1ef93a8b9d15b`. Changes after that merge are only `js/water.js`, `tests/wlake_lakes.test.mjs`, and this report. The supplied branch contributes its inherited 31-path lake/data scope. Chess Board host API v1, Activities tabs, and fishing/kite hold code remain byte-identical to the pinned base.

Read CLAUDE.md and the relevant terrain/water/QA/GPU sections of KNOWLEDGE.md. The referenced original `phaseD/jobs/WLAKERF2.md` was absent from the checkout and supplied commit; the documented narrow WRITE_SET in the handoff and the explicit current findings were followed. The inherited report is retained in E/inherited_WLAKE_REPORT.md and Git at the supplied tip.

**Node gates.** `tests/wlake_lakes.test.mjs`: **13 pass / 0 fail / 0 skip**, both plain Node and with `--import ./tests/net/register.mjs`. The first statement still self-loads the register; repository imports remain dynamic. New assertions execute the compiled colour sampler around its wider-support cutoff and require an analytic inner fade of at least two texels. The extended regression fails on the pinned base (missing lake owner) and on the merged pre-fix tree (measured 0.13 colour step), then passes on final source. Logs: lakes-plain.tap, lakes-preload.tap, base-red.tap, pre-fix-red.tap, gates.json.

The existing ownership gate still checks 1,598,989 samples per tier, with zero missing/multiple/deep-water foreign owners. Added patch geometry remains 8,864 triangles per tier, below the inherited budgets. Analytic SDF error is at most 0.000063108 m; outer ownership-cut colour step is 0.000002418. Own behaviour checks used three primary command groups: plain lake gate; preload plus base/pre-fix controls; required selector. External pin verification and base-failure comparisons are recorded separately. No full suite was run.

**Native frames.** All five requested final-source views were inspected. T3 h2 full and close-up have a continuous ground transition without the previous rectangular colour block or thick pale rim. Phone An Biên has a continuous bank; PC Quần Ngựa is at walk-eye; T1 h1 has a narrow continuous water edge without the former dark stair line. This is a visual/source verification, with no FPS claim.

| View | PNG in E/shots | Source SHA | __hp.tier | PNG size |
|---|---|---|---:|---:|
| t3-h2-full | `ec27f52bd810-t3-h2-full.png` | `ec27f52bd8109e25ef3a94e14c16f01f879955b9` | T3 | 1280×720 |
| t3-h2-close | `ec27f52bd810-t3-h2-close.png` | `ec27f52bd8109e25ef3a94e14c16f01f879955b9` | T3 | 1280×720 |
| t3-quanngua-walk-eye | `ec27f52bd810-t3-quanngua-walk-eye.png` | `ec27f52bd8109e25ef3a94e14c16f01f879955b9` | T3 | 1280×720 |
| anbien-phone-390x844-dpr3 | `ec27f52bd810-anbien-phone-390x844-dpr3.png` | `ec27f52bd8109e25ef3a94e14c16f01f879955b9` | T3 | 1170×2532 |
| t1-h1 | `ec27f52bd810-t1-h1.png` | `ec27f52bd8109e25ef3a94e14c16f01f879955b9` | T1 | 1280×720 |

Every qualified frame records `__hp.gpu = ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`, source SHA, actual viewport/DPR and horizon draw evidence in E/shots.json. Phone CSS viewport is 390×844 at DPR3; PNG is 1170×2532. Every native browser acquired the shared lease through tools/qa/gpulock.mjs. Real horizon assets were served from the provided archive: all **1,684/1,684** manifest entries match bytes and SHA-256, no fallback image, and **0 horizon 404** in the qualified capture runs. `horizon_ground` remained visible and drew in every requested view; response listeners were attached before navigation. E/owner contains four PNGs: h2 full, h2 close, phone, T1 h1; PC remains in E/shots.

Shot allowance: **six total runs** including the final tour, at the six-run limit. Runs 1–3 produced the five requested views. The preliminary tour is counted as run 4 and retained in E/tour-pre: its metadata hook was bypassed by Mac synchronous compatibility loading, so it is explicitly incomplete telemetry and is not an acceptance frame set. The corrected synchronous hook was verified without launching another browser. Run 5 retained complete native telemetry but also requested missing optional audio files; it is retained in E/tour-audio and is not the final acceptance tour. Run 6 is the final-commit visual tour with the normal saved `hp.audio.v1` mute preference enabled before boot, indexed per frame in E/tour-final.json with source SHA, tier/GPU and horizon evidence. No incomplete run was silently dropped from the count.

**Pin patches.** Seven `.patch` files are in E/pin_patches, with exact `git apply --check` / `git apply` order and test commands in E/pin_patches/APPLY.md. They were regenerated against the final noibo-merged tree because the old `.diff` context/provenance no longer matched this pinned base. A clean detached verification checkout passed every apply, then **29/0/0** for LIFE2/qa_sweep/SENS1 and **70/0/0** for source/policy/provenance and the existing mutation oracle: NX78 sidecar isolation additionally passes **11/0/1** (one existing environment skip): **110 pass / 0 fail / 1 skip** total. Tests and owner fixtures remain unedited in the branch commit.

- LIFE2: 125→136; retain all original rows and add eleven generated rows in catalog order.
- qa_sweep: 316→308; only the specified eight lake grid points change the count.
- SENS1: exactly two digests, mapdata and jobs_transport.
- SC07/SC07R: expected `2216e6f1…`; supplied tip actual `d92e188d…`; **final merged actual `8256a15f2b90e517271af6c4ac56a3f7ae3795a488ae57a7c57f7e032af5be24`**. Pinned-base Opera edits make the old d92 hash incorrect for the final merged tree. All five SCHOOLS2011 blocks are byte-identical across base, supplied tip and final source (`source-preservation.json`).
- OPSQ: preserve historical capture sourceHash values; CIFIX76 already separated them from the live-source pin. Only the current-source assertion changes to `4ebcc8314a8959c960e6ca6a6d1ff4178801e694feb6df700f0dcb8fc9fc2441`. The Opera geometry block, foot_surface and quanhoa are byte-identical to the pinned base; the existing source/capture mutation checks all pass with the patch.
- CITYX traffic: exactly 21 provenance fields, semantic payload unchanged; validateCityxTraffic passes. The binary patch applies directly with git apply.
- RG2: eight line-number shifts of +47; text, class and reason unchanged.

Evidence: pin-proof.json, pin-verification.json, pin-counts.tap, pin-f3.tap, pin-nx78.tap. Final-tree patch replay and tested-byte identity are recorded in final-tree-verification.json. The inherited whole-file mapdata/terrain pin exception is kept separate from these verified owner patches; no unrelated owner test is weakened.

**Land reachability.** E/land_reach_poi.json reproduces **390** common dry points that were connected on base and are cut off on the An Biên island, bbox x=1396…1440, z=1058…1100. Four-neighbour BFS uses 2 m cells, radius 2200 m, height ≥1 m including decks, seed (0,0). It checks **7,462 coordinates from 119 source files**: POIs/mapdata landmarks, jobs and venues, NPC anchors/paths, 136 fish spots, 65 kite spots, schools/footprints, benches/seats and spawns. No candidate lies in the conservative bbox expanded by 4 m. Affected POI/job/NPC/fish/kite/school/bench result: **none**. No bridge or spot edit was needed.

**Final tour.** Unchanged tools/tour.mjs is run on the final report commit through the corrected external telemetry hook and an ephemeral local server using the real horizon assets. Result: **exit 1, 27 frames, only the known missing GLB 404s**, accepted by this task. The final per-frame SHA/tier/GPU, response list and native horizon checks are in E/tour-final.json; console output is in tour-final.log. This result does not claim that every landmark view is unobstructed. The final visual tour records the saved mute preference and verifies it in every frame; no audio asset request occurs. Run 5 also encountered optional ambience/SFX/voice 404s; those responses are retained in tour-audio.json and are not hidden or counted as GLB failures. No audio product code or response was modified. The preliminary run produced 27 frames and known GLB load errors.

**Selector and base comparison.** Required command, supervised with a 6,600 second timeout (≥90 min):

```sh
node --import E/selector-loader.mjs /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base a796791254bd164a56a683308ad73c3460a183ad --run --no-cache
```

`TEST_SELECT pass=13089 fail=58 files=1138 ms=2678575 skip=52`

SELECTOR_FULL_SKIPPED: base_coverage.json is read by 57 tests (>40), and the task forbids the full suite. The external adapter substitutes the union of per-file dependency/name selections plus the named regressions; it leaves the repository and primer unchanged, preserves Darwin quarantine and the Mac-wide test lease, and awaits completion before releasing it. The plan selects 1,139 of 1,760 files (1,141 command jobs for plain/preload duplicates), with the original eight named regressions and the expanded 34-file handoff list covered. Existing browser-driven tests ran headless as selected; their software-renderer diagnostics are separate from the native Metal evidence. TEST_SELECT_DARWIN_SKIP is base/env. Slot waiting is not treated as failure.

Raw selector failures are retained. NX140 initially differed (HEAD 0/3, BASE 2/1); one matched retry reproduced all three complete normalized diagnostics identically, 0/3 on both trees (nx140-retry-comparison.json). The raw selector line and initial counts are unchanged. Each was compared on the pinned base with the same command/preload, or covered by a fully passing external owner-patch verification. For the two existing browser health fixtures, the full diagnostic snapshots differ in successful geometry/timing details; the sole failing pass predicate on both trees is the same missing horizon/land.png asset in those fixtures, with profile/phase/cache checks green. This is base/env and does not describe the separately supplied real-asset native captures. Full assertions, pass counts, normalization rules and classifications are in E/failure-comparison.json; no source digest or assertion value was erased.

| Selected test with failure | HEAD pass/fail | BASE pass/fail | Classification |
|---|---:|---:|---|
| `tests/a10_lm_night.test.mjs` | 5/1 | 5/1 | base/env: identical normalized assertion |
| `tests/cityx_traffic_data.test.mjs` | 9/2 | 11/0 | verified external owner patch |
| `tests/doson_rg2ffufu_boot.test.mjs` | 0/1 | 0/1 | base/env: identical normalized assertion |
| `tests/e3b_buildings.test.mjs` | 7/1 | 7/1 | base/env: identical normalized assertion |
| `tests/v2/g5b_integration.test.mjs` | 4/1 | 4/1 | base/env: identical normalized assertion |
| `tests/pages/build_pages.test.mjs` | 32/2 | 32/2 | base/env: identical normalized assertion |
| `tests/pages/cifix76_rg4a_oracles.test.mjs` | 3/2 | 5/0 | verified external owner patch |
| `tests/pages/glb_parts.test.mjs` | 9/1 | 9/1 | base/env: identical normalized assertion |
| `server/test/i1a_economy.test.js` | 6/1 | 6/1 | base/env: identical normalized assertion |
| `tests/gfx_xb2c_health_world_t1.test.mjs` | 0/1 | 0/1 | base/env: same missing horizon asset in existing software-browser fixture |
| `server/test/i1e_internal.test.js` | 6/1 | 6/1 | base/env: identical normalized assertion |
| `tests/gfx_xb2c_health_world_t3.test.mjs` | 0/1 | 0/1 | base/env: same missing horizon asset in existing software-browser fixture |
| `tests/gfx_xb3r_selection.test.mjs` | 7/1 | 8/0 | inherited whole-file mapdata pin: allowed owner follow-up |
| `tests/gfx_xb5bsl_slices.test.mjs` | 12/1 | 12/1 | base/env: identical normalized assertion |
| `tests/pages/rg2_release_policy.test.mjs` | 13/1 | 14/0 | verified external owner patch |
| `tests/v2/i1e_activation.test.mjs` | 0/1 | 0/1 | base/env: identical normalized assertion |
| `tests/linh_seat.test.mjs` | 26/2 | 26/2 | base/env: identical normalized assertion |
| `tests/ltstadafu_artifacts.test.mjs` | 5/1 | 6/0 | verified external owner patch |
| `tests/ds/life2.test.mjs` | 16/1 | 17/0 | verified external owner patch |
| `tests/net/traffic_cd12r_c_ref42.test.mjs` | 1/1 | 1/1 | base/env: identical normalized assertion |
| `tests/v2/nx07_migration_scope.test.mjs` | 1/2 | 1/2 | base/env: identical normalized assertion |
| `tests/nx20_hermetic_inputs.test.mjs` | 24/1 | 24/1 | base/env: identical normalized assertion |
| `tests/schools/sc07_integration.test.mjs` | 7/1 | 7/1 | verified external owner patch |
| `tests/schools/sc07r_legacy.test.mjs` | 12/1 | 12/1 | verified external owner patch |
| `tests/tools/tsport_test_select.test.mjs` | 14/2 | 14/2 | base/env: identical normalized assertion |
| `tests/nx78_cityx_fixture_isolation.test.mjs` | 9/2 | 11/0 | verified external owner patch |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 2/4 | 2/4 | base/env: identical normalized assertion |
| `tests/opsq_square_ground.test.mjs` | 12/1 | 13/0 | verified external owner patch |
| `tests/qa_sweep.test.mjs` | 2/1 | 3/0 | verified external owner patch |
| `tests/ring_a_ne.test.mjs` | 7/1 | 8/0 | inherited whole-file mapdata pin: allowed owner follow-up |
| `tests/ring_a_sw.test.mjs` | 8/1 | 9/0 | inherited whole-file mapdata pin: allowed owner follow-up |
| `tests/sensitive_sites.test.mjs` | 8/1 | 9/0 | verified external owner patch |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 2/4 | 2/4 | base/env: identical normalized assertion |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | 0/8 | 0/8 | base/env: identical normalized assertion |
| `tests/world1_ridge_dragons.test.mjs` | 0/1 | 0/1 | base/env: identical normalized assertion |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 0/3 | 2/1 | base/env: all three failures identical on one matched retry |

**Incidental and cleanup.** No new incidental edits. Four registry baseline lines are inherited from the supplied branch; this round adds no registry/count fixture. No source-text checker, horizon implementation, traffic source, landmark source, protected host API or shared interaction code was edited. Diff/scope checks pass. Scratch base/pre-fix/verification worktrees are job-owned; cleanup is recorded in E/cleanup.json. All requested code and the report are committed on mac/WLAKERF2F.

STATUS: GO
