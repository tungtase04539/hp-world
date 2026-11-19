# NQROOMS1 — D6 room contents and closed-door fallback

Pinned base: `32ef7417e4f04e4e05337fb98557b674cb937056`. Job branch: `mac/NQROOMS1`. No push, deployment, release, production access, or child agents.

**Stage 1 is NOT complete.** Four D6 ground-floor classrooms and the central lobby have finished, measured contents, but D6 remains closed. The pinned campus deliberately installs blanket shell colliders (`thptnq_campus.js:782–793`, including `D6_shell_ground`). The task also forbids changing existing colliders. This job retains those colliders and adds a visible green double door at the main entrance. Opening the furnished rooms requires a coordinated shell/collision change; setting `D6_OPEN` alone is insufficient.

Closure of the D6 upper floor and upper J1/J2 connections was not proven safe alongside the existing A3 route and rescue targets, so those areas are explicitly deferred for coordination with the shell job. Consequently this branch does not meet “every accessible room furnished or closed.” Do not treat the screenshots as proof of walkable interiors or ship this branch as completed Stage 1.

## Room inventory and stages

| Area | Delivered state | Remaining work |
| --- | --- | --- |
| D6 ground rooms 6, 7, 8, 9 | Furnished behind the closed main entrance | Coordinate removal of only the obsolete shell blockers; prove real walking |
| D6 central lobby and internal corridor | Floor, ceiling, bench, plant, blank notice board | Open coordinated access with shell owner |
| D6 upper 27, 26, 25, 24 | Plan-derived metadata only; no contents or fallback closures | NOT DONE; preserve A3 route and existing safe points |
| D7, ground and upper | Eight closed door pairs, bays 1/4/7/10 on each level | Stage 2 furniture and detailed mapping of rooms 10–16 / 23–17 NOT DONE |
| D8, ground and upper | Eight closed door pairs, bays 1/4/7/10 on each level | Stage 2 furniture and detailed mapping of rooms 1–5 / 32–28 NOT DONE |
| J1/J2 ground | One closed room-boundary pair per junction, behind veranda | Furniture NOT DONE |
| J1/J2 upper | Existing stair connections retained | Closure/furniture NOT DONE |
| D1 hall | Five closed entrance pairs, bays 2–6 | Stage/chairs/curtains NOT DONE |
| D3 gym | South portal closed; inset preserves the existing rescue target | Court/wall bars/benches NOT DONE |
| D2 gym / D4 office | Existing opaque shell walls/doors retained | Furniture NOT DONE |
| Stairs / toilets | Existing shell unchanged | Owned by shell job |

There are **25 new closed pairs**, including D6 main, and **57 separately owned collision volumes**. Exact IDs and dimensions are in `room-inventory.json` in the evidence directory. Counts above describe facade portals, not invented room-number assignments for unfinished blocks.

Stage 1: partial contents/fallback delivery, **NO-GO**. Stage 2: NOT DONE. Stage 3: NOT DONE. No stage is represented as accepted.

## Kit, materials and integration

The new `thptnq_rooms*.js` modules derive D6 geometry from `NQ_PLAN` and use the attached room-map ordering, from the D8/P5 end toward J1/D7/P10. They reuse the existing `nq_lop_hoc` desk/bench/teacher-desk parts and palette. Reference photos were inspected for cream tiles, yellow plaster, white bands, dark desks and green shutters; no photo pixels were copied.

Each furnished room has cream tiled flooring, plaster partitions with a consistent white upper band, a white ceiling with beams, a framed green board and ledge, teacher platform/desk/chair, two columns × five rows of two-seat desks and benches, two tube lights, a clock, blank notice papers, a bin, and rear shutter/curtain dressing. Tier 3 has two fans; tier ≤1 uses simpler desk supports and omits fans. One desk varies deterministically. Chalk consists of abstract strokes. Tribute vases use the existing `decorOn` event state. The rear shutters are decorative closed fittings; opening masonry remains shell work. The inexpensive Lambert tile material does not implement reflective polished flooring.

One deterministic canvas atlas, 1024² at tiers 2/3 and 512² at tiers 0/1, is shared by three merged meshes. The only readable atlas marks are the approved numeric room plates 6–9, drawn through `contentTable` → `contentText` → `drawUiText`. The board and notices contain no readable wording. Existing banner wording visible in the sheets belongs to the unmodified game.

Warm room lighting follows the existing `NIGHT_U`; rooms 6/8 are marked in use, and daylight adds zero emission. This is inexpensive shader shading, with no new point lights, frame updater or shadow passes. No change to `night_glow.js` was necessary.

The only campus edits are one marked import and one marked call after the last existing feature. The hook registers metadata only. Meshes and the new collision terrace install separately at `hp3d:boot-ready`; the ledger is `world.lmProc.built.thptnq_rooms`. The original campus Builder, geometry packet, terrace digest, colliders, drop guards and stair geometry remain unchanged. `js/main.js` remains exactly 1798 lines. The E-key interior code was not edited.

## Reachability and collision evidence

The room-local flood-fill uses a 0.45 m capsule radius and a 0.18 m grid, starting at the 1.6 m doorway. Two merged low desk banks leave a 1.4 m central aisle and cross aisles at both ends. A barrier mutation makes the reachability check fail.

| Ground room | Interior width × depth, m | Reachable / free cells |
| --- | --- | --- |
| 6 | 7.417 × 11.180 | 706 / 706 |
| 7 | 8.267 × 11.078 | 841 / 841 |
| 8 | 8.267 × 10.899 | 832 / 832 |
| 9 | 7.417 × 10.808 | 692 / 692 |

The integration regression builds the real campus and confirms `D6_shell_ground` hits the centres of all four ground classrooms, the lobby and the corridor (`existing-blockers.json`). It then adds the contents terrace to an already-used collision index and positively detects both a desk bank and the visible main-door leaf as solid. All **597 existing rescue targets** remain clear of the new volumes. This is room-local furniture clearance and preservation evidence; it does **not** substitute for movement through the retained blanket blockers.

The required real-input walk through three furnished rooms is **NOT DONE**. Camera placement inside closed rooms is used only for visual inspection. Real keyboard E/Escape entered and exited the existing `nq_hanh_lang` route successfully in every base/candidate tier run; no claim is made that this exercises every classroom interaction.

## Budgets and frame measurements

Actual geometry buffers and the packaged runtime ledger agree, including tribute vases and all fallback door leaves:

| Tier | Contents triangles | Limit | Added draw calls | Atlas |
| --- | ---: | ---: | ---: | --- |
| 3 (also 2) | 8,278 | 22,000 | 3 | 1024 × 1024 |
| 1 (also 0) | 4,278 | 6,000 | 3 | 512 × 512 |

The protected `thptnq` totals stay **23,585 triangles / 6 calls at tier 3**, and **8,847 / 6 at tier 1**: shared-total delta **0 triangles, 0 calls, 0 changed original terraces**. The runtime scene separately pays the contents cost above and one additional collision terrace. No protected total was re-pinned.

Both `__hp.tier` and `__hp.gpu` are recorded in `evidence/receipt.json`. GPU: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`, under the shared gpulock. Tier 3 viewport 1280×800; phone-layout `qaTier=1` viewport 932×430; DPR 1. This is native Mac Metal with phone emulation, not a physical phone or Safari run.

Each view has three batches of 120 frames. Values below are medians of the three batch medians; CPU timing covers the renderer calls only.

| Tier / view | Base frame ms | Candidate frame ms | Frame delta | Base render CPU ms | Candidate render CPU ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| 3 / yard | 16.70 | 16.70 | 0.00% | 2.30 | 2.40 |
| 3 / D6 room | 16.70 | 16.70 | 0.00% | 2.30 | 2.30 |
| 1 / yard | 16.70 | 16.70 | 0.00% | 2.20 | 2.50 |
| 1 / D6 room | 16.70 | 16.70 | 0.00% | 2.10 | 2.40 |

The observed frame-interval delta is within 4%, but the intervals are refresh-capped. Render CPU deltas are +4.35%, 0%, +13.64%, +14.29% respectively on the shared host. Therefore these samples do **not** certify an uncapped ≤4% cost increase. Further paired performance proof is NOT DONE; no faster rerun has been substituted for these recorded results.

## Packaged GPU sheets

Final candidate package: `ffc2afaad5c848a2a90b4b6be893d084d1e59342`. Base package: `32ef7417e4f04e4e05337fb98557b674cb937056`. Served module hashes and sheet hashes are recorded in the receipt.

All eight JPG sheets are game renders only, below 2 MB, in `/Users/macstudio/hp-world-work/jobs-out/ROOMS_SHARED/`:

| Tier | Before | After |
| --- | --- | --- |
| 3 day | [NQROOMS1_base_T3_day.jpg](/Users/macstudio/hp-world-work/jobs-out/ROOMS_SHARED/NQROOMS1_base_T3_day.jpg) (621,212 B) | [NQROOMS1_candidate_T3_day.jpg](/Users/macstudio/hp-world-work/jobs-out/ROOMS_SHARED/NQROOMS1_candidate_T3_day.jpg) (489,855 B) |
| 3 night | [NQROOMS1_base_T3_night.jpg](/Users/macstudio/hp-world-work/jobs-out/ROOMS_SHARED/NQROOMS1_base_T3_night.jpg) (538,865 B) | [NQROOMS1_candidate_T3_night.jpg](/Users/macstudio/hp-world-work/jobs-out/ROOMS_SHARED/NQROOMS1_candidate_T3_night.jpg) (439,390 B) |
| 1 day | [NQROOMS1_base_T1_day.jpg](/Users/macstudio/hp-world-work/jobs-out/ROOMS_SHARED/NQROOMS1_base_T1_day.jpg) (293,221 B) | [NQROOMS1_candidate_T1_day.jpg](/Users/macstudio/hp-world-work/jobs-out/ROOMS_SHARED/NQROOMS1_candidate_T1_day.jpg) (223,934 B) |
| 1 night | [NQROOMS1_base_T1_night.jpg](/Users/macstudio/hp-world-work/jobs-out/ROOMS_SHARED/NQROOMS1_base_T1_night.jpg) (265,751 B) | [NQROOMS1_candidate_T1_night.jpg](/Users/macstudio/hp-world-work/jobs-out/ROOMS_SHARED/NQROOMS1_candidate_T1_night.jpg) (207,287 B) |

Each 3×2 sheet reads left to right: inside-along, inside-out, veranda; cutaway, classroom-board, classroom-door. The fixed veranda view is obstructed by the existing event banner on both base and candidate. The final sheets were inspected after correcting the doorway white-band alignment. Across all four packaged runs: **0 page errors, 0 console errors, 0 HTTP errors**. Individual frames and camera coordinates are under `/Users/macstudio/hp-world-work/jobs-out/NQROOMS1/evidence/`.

Packaging used the requested command with `HPW_NO_DEPLOY=1`, `HPW_WRANGLER=/usr/bin/false`, `--dry-run --out E/dist`. The final dist contains 4,645 files / 1,374.2 MB. The CLI returns 2 because the deliberately false wrapper fails its authentication probe; it still completes the dist build and prints the dry-run command. No credentials were read and nothing was deployed. `E/package-candidate-final.log` and the base package log retain the result. The served code is the commit above; later proof/report-only commits do not alter the package's runtime files.

## Tests

All three new files pass as plain `node --test <file>` and with `--import ./tests/net/register.mjs`, one file at a time. Their first statement self-loads the register.

- `nqrooms1_plan`: 5/5 — production hook, plan counts/doors/no overlap, transformed-plan derivation, capsule flood-fill with negative mutation, explicit fallback inventory.
- `nqrooms1_render`: 5/5 — actual buffers at tiers 0–3, tribute maximum, shared atlas, determinism/readable-text policy, night-uniform contract, immutable campus packet and the unchanged dist text classifier.
- `nqrooms1_integration`: 1/1 — actual campus ledger and rescue points, additionally exercised at tier 1 in both modes.

Fails-on-base controls in both modes: the hook regression fails against `NQROOMS_BASE=<pinned base>`, and the actual production-build regression fails with `TEST_TARGET_ROOT=E/base-git` because the base has no room registration. The controls used a real detached Git worktree at the pinned commit, not a stale noibo checkout; it was removed after all controls completed. These are expected negative controls, not skipped tests.

Direct-reference/mandated gates pass in both modes: `gatesign1_name_board`, `lm/nhaken2g_caps`, `nq/flaggame`, `nqcampus4c_detail`, `nqcampus_geometry`, `nqcollide2_proof`, `nqcollide6_stairs`, `nqtribute1_mounts`, and `nx142_lm_budget`. ESM checks pass for all changed JS. The exact shared collision digest in FLAGGAME initially exposed an overly broad hook; after moving the entire new terrace to runtime, both modes pass without changing the oracle. E10 initially caught the new optional Git input declaration; the test now declares it through `env_gate` and the focused E10 gate passes 3/3.

`nq/nqflagfix` fails identically in both modes on base and branch: actual 8,847 vs stale 8,851 and 23,585 vs stale 23,621. Classified **base/env**, left unchanged.

The escaped sign-table references in `pages/rgclean3b_slice` and `pages/rgclean3d_slice` were also run as complete files, one at a time in both loader modes. Each has only the same old exact-include guard failure reproduced on base. All four new room modules separately produce zero findings under the existing i18n JS scanner (`room-i18n-scan.json`).

Required selector invocation (90-minute timeout, no full suite):

```text
timeout 5400s env TMPDIR=/Users/macstudio/hp-world-work/tmp/NQROOMS1-tests node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 32ef7417e4f04e4e05337fb98557b674cb937056 --run
TEST_SELECT_INFO base=32ef7417e4f04e4e05337fb98557b674cb937056 changed=11 selected=725/2207 full=no graph_ms=1803 parsed=6033 reparsed=6033
TEST_SELECT_WAIT 2 slot=3/6
TEST_SELECT pass=8003 fail=70 files=724 ms=5208664 skip=24
```

The selector completed within its timeout after 86 min 48.664 s, exit **1**. It selected 725 files, ran 724, and excluded one file with `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` for the documented `/proc` Mac hazard; that exclusion is base/env for Linux CI. Existing browser-driven selections ran headless as selected. No full suite or full-suite override was used. The final list contains 34 failing files: **33 base/env** files reproduced at the pinned base and the earlier **E10 declaration failure, fixed and rechecked 3/3**. The exact original transcript and exit result remain in `tests/test-select.log` and `tests/test-select-result.json` under the job results directory.

The selector took its 11-file snapshot before the additional integration regression and this report existed. The final integration regression was therefore run separately in both loader modes and both acceptance tiers; the final runtime and repaired E10 contract have the focused rechecks described above. The initial selector transcript is retained unchanged.

The final failing files reproduce in a separate pinned-base Git worktree, except the repaired `tests/e10_hermetic_census.test.mjs` declaration described above:

| Test file | Identical base/branch failure | Classification |
| --- | --- | --- |
| `centralstrip_integration` | Existing updater count 19 vs expected 18, both tiers | base/env |
| `cvhflag1_runtime` | Old `world.js` byte expectation; existing scene totals differ by −4 at T1 / −36 at T3 | base/env |
| `gfx_xb5bsl_slices` | 206,449-byte dispatch tape SHA `c665cb47…` vs `8344fb6b…` | base/env |
| `gfx_xb9_mapping` | Missing `thptnq:thptnq:stucco` mapping | base/env |
| `nx86_mackit_negative_fixture` | macOS lacks Linux `prctl`; four fixture cases fail before spawning the consumer | base/env |
| `park1_world` | Unchanged `js/lm/kit.js` SHA `a19ca5ea…` vs old `b3384002…`, both tiers | base/env |
| `ring_a_ne`, `ring_a_sw` | Unchanged `js/bridges.js` SHA `947a3507…` vs old `ef8c5d11…` | base/env |
| `trong1_drum` | Existing atlas operation SHA `ff94d5b9…` vs old `12099b24…`, tiers 0–3 | base/env |
| `v2/i1e_activation` | `ENOENT` scanning Linux `/proc`; 10/11 pass on base, cleanup fixture fails and hangs | base/env |
| `v2/nx07_migration_scope` | Two cases reject macOS: NX75 supervisor requires Linux `/proc` and `prctl` | base/env |
| `v2/nx75_migration_fixture_lifetime` | Four Linux-supervisor cases fail (including the expected-boundary timeout); two pass | base/env |
| `v2/nx76_phone_fixture_ownership` | All eight cases fail because the Linux `/opt/box/game-shot.mjs` owner is absent | base/env |
| `pages/build_pages` | Existing `assets/art/cde/D_portrait_man_ga.webp`: 10,650 bytes vs expected 42,648 | base/env |
| `pages/cifix112_registered_school_oracles` | Replayed memory controls reject the old exact sign-include expectation, in both child loader modes | base/env |
| `pages/cifix116_cultural_sign_manifest` | Six replayed guards expect one exact reviewed sign include, actual zero | base/env |
| `pages/rgclean3b_slice`, `pages/rgclean3d_slice` | Same exact sign-include guard, actual zero vs expected one | base/env |
| `i18n/nx131_js_scan` | Existing repository inventory fails the version:1 baseline comparison; new room modules have zero findings | base/env |
| `lm/m2l2_baodai` | Disposable overlay omits required existing JSON content, including `content/lm/thptnq_signs.json` | base/env |
| `nq/nqflagfix` | Stale campus totals: 8847/23585 vs 8851/23621, reproduced in both loader modes | base/env |
| `nq/nqgate1fufu` | Stale campus totals at all four tiers: 8793/8847/20097/23585 vs 8797/8851/20133/23621 | base/env |
| `nq/nqoe_cert` | Existing female uniform GLB SHA `93a262d0…` vs old `15d0c407…` | base/env |
| `nqo/nqoc_build` | Existing CPU skinning extractor lacks `remoteSoleMatrices` | base/env |
| `schoolpack/cifix88_uniform_storage`, `schoolpack/sp_nq_drift` | Legacy schoolpack flagpole height 11.4 vs live 17.4 (`legacy_drift`) | base/env |
| `schoolpack/sp_nq_pack`, `schoolpack/sp_scaffold` | Existing `board_templates.json:/ui/kind/en` moderator-brand warning | base/env |
| `server/test/i1a_economy` | Hard-coded `/work/i1a-restart-XXXXXX` temporary directory is absent on macOS | base/env |
| `server/test/i1e_internal` | Linux `/proc/self/task/<pid>/children` is absent on macOS | base/env |
| `server/test/m4_settle` | Existing reward result 12,000 vs old expectation 10,000 | base/env |
| `server/test/nx140_gateway_seq_fuzz` | Injected faults: `minimizedReplay.verified` false at lines 18/33; valid sequence: `child-rss-ceiling` at `resource-baseline`, line 44 | base/env |
| `server/test/srvimg_image` | Same three missing image inputs: `content/traffic/hvt_turnaround.json`, `js/hvt_turnaround.js`, `js/lm/cau_hoang_van_thu_turnaround.js` | base/env |

First-group base controls use the same loader mode as the selected group. Full assertion output is retained under `selector-controls/`; no source pin or assertion was changed to make these pass. These inherited failures are not the reason for this job's NO-GO.

The I1e base control reproduces the failure in plain mode. Its Linux-only cleanup left a parent/grandchild timer pair running on each checkout. Only those four fixture PIDs were sent SIGTERM after verifying their ancestry to this session's timeout commands, start times, and cwd inside this worktree. `selector-controls/i1e-owned-cleanup.json` records each check. The test workers then exited with the original `/proc` failure and the selector continued; no other job process was signalled.

## Commits and integration notes

These are partial Stage 1 commits, not completed-stage approvals:

| Commit | Change |
| --- | --- |
| `9f5448e97` | D6 kit and explicit fallback doors |
| `ccaf30be7` | Entire collision terrace separated from the pinned packet; tribute vases |
| `3901c278c` | Room-map ordering and explicit base-input test contract |
| `512180b8f` | Lobby/corridor ceiling seam closure |
| `ffc2afaad` | Consistent wall band after Metal inspection; final runtime package |
| `94298b2a1` | Final capture-refresh tooling and documented acceptance limits |
| `2520d4357` | Positive checks for existing D6 blockers and late-added furniture/door collision |

No Stage 2 or Stage 3 implementation commit exists. The remaining proof/report commit is recorded by branch HEAD. Before enabling access, the shell integrator must coordinate D6 blanket blockers, upper-floor safe routes, real wall openings and camera collision, then complete the real-input walk and performance acceptance. Do not simply toggle `D6_OPEN` or re-pin the old campus totals.

## Test oracles updated

None. No existing test assertion, shared geometry pin, hash-pinned source, release checker, manifest, CSS or interior behavior was edited.

## Incidental

None. `KNOWLEDGE.md` is append-only. Evidence and packaged dist remain outside Git under ignored `E/` and the named jobs-out directories. This report is mirrored byte-for-byte to `E/NQROOMS1_REPORT.md` and `/Users/macstudio/hp-world-work/jobs-out/NQROOMS1/NQROOMS1_REPORT.md`. The detached base worktree and both job-owned temporary directories were removed after their processes completed (`final-cleanup.json`). The final dist remains at `E/dist`, linked from `/Users/macstudio/hp-world-work/jobs-out/NQROOMS1/dist`.

STATUS: NO-GO: Stage 1 access and complete fallback coverage are unproven under the retained shell colliders; three-room walking and uncapped performance acceptance remain NOT DONE.
