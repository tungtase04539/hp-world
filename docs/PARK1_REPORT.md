# PARK1 - Park behind the exhibition centre

Base: `85378188b62810f8abdefee4b7b9a054b460174b`. Branch: `mac/PARK1`. Implementation commit: `d19b42d7a`.
Evidence root: `/Users/macstudio/hp-world-work/jobs-out/PARK1`.
No push, deployment, production access, container, downloaded model/texture, or child agent.

## Result and cause

The rear exhibition parcel is now a formal, shaded, walkable park. The existing exhibition building, eastern forecourt and parking remain byte-identical. The existing early-tree and late-environment hooks in `js/lm/centralstrip.js` install the new `js/lm/trienlam_park.js`; the street-bake source manifest declares the new world dependency.

The parcel was already in generated `PARKS[11]`:

```json
[[-368,162],[-314,151],[-301,207],[-355,218],[-368,162]]
```

It is approximately 55.1 by 57.5 map metres, west of the east-facing exhibition facade. The exhibition footprint is `[[-303.3,148.4],[-291.7,204.6],[-281.9,202.6],[-293.5,146.4]]`. `js/lm/trienlam.js:4` documents that facade direction. The existing park claim is present (`js/world.js:18011`); this was not missing OSM landuse or a building footprint claim. The detailed builder at `js/world.js:22010` iterates the six named `GARDENS`, which omit this parcel. The earlier centralstrip extent also stopped at x=-340, inside this rear park. The base therefore had a sparse grassy parcel with seven generic interior trees, rather than the formal photographed garden. No generated map data or pinned world/landmark source was edited.

Installed: four hedge-framed lawns with 2.6 m openings, four shrub rows, low kerbs, red/cream brick paving, two 5.6 m cross paths and three sidewalk connectors; twelve existing-system xacu/phuong trees (15.5-17.9 m tall, 7.5-8.7 m crown radii); ten classic five-globe lamps; six benches and three bins. Two original 128 x 128 canvas textures and existing shared materials supply all new surfaces. Geometry merges into five mesh/material groups; trees reuse existing instanced batches, with lower detail at T1.

Sidewalk entry points are `[-342.3435,149.8141]` (Quang Trung), `[-326.3216,220.8092]` (Nguyen Duc Canh), and `[-371.3461,191.9523]` (western cross street). Paths and lawns retain the source terrain height. There is no broad park collision footprint: trunks use 0.55 m circles, furniture circles are at most 0.31 m. Ten non-instanced globe clusters use the exact shared `lampGlow` material, so the existing day/night registry creates light pools and halos. No dynamic lights, timers, frame updaters or NPC routing code were added; existing sidewalk pedestrians continue using their current routing.

The garden between the exhibition centre and Quan Hoa already has planted beds, hedges and shade trees. The lake-corner promenade was already paved and lit. The only added corner detail is a 7.8 x 0.42 x 0.7 m low blue seat at `[-388.6,181.4]`, on the existing 2.27 m walking surface. Flower kiosks, streets and other landmarks were retained.

## Visual proof

- [Four photo/game comparisons](/Users/macstudio/hp-world-work/jobs-out/PARK1/photo-vs-game.html): owner photographs 133553, 133825, 133614 and 133848, with HTML captions. Architectural/landscape matching, not survey-calibrated camera poses. All eight supplied photographs informed the review; no photographed advertising, business name or licence plate entered game assets.
- [Before/after gallery](/Users/macstudio/hp-world-work/jobs-out/PARK1/gallery.html): 42 final screenshots, including true top-down and six surrounding views. Canonical folders are `before-final/` and `after/`; earlier `before/` and `draft/` are exploratory captures.
- PC: TIER 3, 1280 x 720, 10:00 and 19:30. Phone profile: qaTier=1, 390 x 844 CSS/drawing-buffer pixels, DPR 3, 10:00. Actual GPU: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`.
- Capture receipts: `before-final/frames.json`, `after/frames.json`. Both report `ok=true`, zero page/console errors, zero failed HTTP responses. Fixed camera poses, seed 314159, frozen time and local-only resources. The existing NQ/school flags are explicitly 0 in both arms, matching the established whole-world fixture; the park is installed through the unconditional central-strip hook.
- All PARK1 screenshot, timing and diagnostic browser runs used `node tools/qa/gpulock.mjs run -- ...` and an ephemeral loopback port. No software renderer or production URL was used for this evidence.

## Budgets

Main scene render measurements immediately after the real renderer call; full raw data in `budgets.json` and `budgets.csv`. Allocated texture bytes come from the runtime memory meter, not just a sum of visible texture images.

| Tier / view (10:00) | Draw calls before -> after | Triangles before -> after | Allocated texture bytes before -> after | Frame median ms before -> after |
|---|---:|---:|---:|---:|
| T1 / rear | 294 -> 299 (+5) | 981,275 -> 994,280 (+13,005) | 298,515,857 -> 298,690,617 | 16.7 -> 16.3 |
| T1 / garden | 240 -> 245 (+5) | 971,313 -> 984,318 (+13,005) | 298,515,857 -> 298,690,617 | 16.2 -> 16.5 |
| T1 / front | 205 -> 210 (+5) | 937,574 -> 949,135 (+11,561) | 298,515,857 -> 298,690,617 | 15.9 -> 15.9 |
| T3 / rear | 533 -> 538 (+5) | 2,930,077 -> 2,954,365 (+24,288) | 1,038,994,813 -> 1,039,169,573 | 16.6 -> 16.4 |
| T3 / garden | 478 -> 483 (+5) | 3,009,811 -> 3,034,099 (+24,288) | 1,038,985,597 -> 1,039,160,357 | 16.2 -> 16.6 |
| T3 / front | 338 -> 343 (+5) | 2,583,747 -> 2,608,035 (+24,288) | 1,038,974,077 -> 1,039,148,837 | 16.5 -> 16.8 |

Across all seven phone views, the maximum increase is +5 calls and +13,005 triangles, below +6 calls/+25,000 triangles. New texture allocation is exactly +174,760 bytes at both tiers. T3 day main views gain +24,288 triangles; night adds another 20 triangles for the ten shared light pools and retains +5 calls. No additional post-processing pass is introduced.

Three timing repeats per viewpoint/tier (`timing-repeat.json`, `before-perf/frames.json`, `after-perf/frames.json`) give frame-median changes of -0.2 to +0.1 ms, against per-window median absolute deviations of 1.2-1.8 ms. Frame cadence stays 16.3-16.6 ms. CPU render-submit times vary with shared-host load (including 1.1-1.3 ms before versus 2.0-2.6 ms after in the repeated T1 arm); these are not GPU timer-query measurements. The initial paired captures show T1 render-submit increases of 0.1-0.2 ms. No frame-cadence regression is observed within the measured noise.

The independent full-world census reports T1 +9,593 static triangles/+5 mesh groups, T3 +16,985/+5; instanced vegetation groups remain 22. These are whole-world installed counts, distinct from camera/frustum renderer totals. `preservation.json` proves exact equality of all 8,490 tree records outside the approved polygon, all landmark geometry/call ledgers, traffic signals and road-marking buffers at T1/T3.

## Tests and diagnostics

New regressions self-load the register as their first statement and import browser modules dynamically. Both plain `node --test <file>` and `node --import ./tests/net/register.mjs --test <file>` pass on the branch and fail against the pinned base with the intended missing-park assertions:

- `tests/park1_plan.test.mjs`: 3 tests; mapped parcel/facade ownership, tree/route plan, conserved terrain area, supported furniture height, finite nondegenerate geometry, thin solids and shared globe material.
- `tests/park1_world.test.mjs`: T1 and T3, four inner tests each. Actual production installation; 1,674 capsule samples per tier across the sidewalk paths; all ten lamps discovered by the real night registry; unchanged pinned producers and landmark ledgers; exact runtime provenance for the historical oracle allowance.

Direct existing tests ran one file at a time in both modes: centralstrip geometry, centralstripf, centralstripffu, centralstripffufu, streetbake2_sources, gfx_xb10ardy_street, gfx_xb5bpln_injection, gfx_xb5bpln_contract, pages/czp2_release_refs, plus the three extra selectors introduced by the KNOWLEDGE append (e9_xq_labels, gfx_gbrhffu_handoff, solo_public). All pass with their required loader. The older gfx_xb10ardy_street, gfx_xb5bpln_injection and e9_xq_labels tests fail identically without preload on the base: unresolved `three`; no new test has that limitation. Logs are indexed by `direct-regression-results.json`, `added-tests.json`, `new-test-results.json`, `final-world-test-results.json`, and `final-oracle-test-results.json` (the latter covers the final provenance and negative-control revision). The adjusted CIFIX105 caller ran separately in both modes; `cifix105-replay-results.json` records its remaining base snapshot failures.

`tools/diag.mjs` passes on both base and branch using Metal: all entity/traffic invariants OK, zero JS errors (`diag-before.log`, `diag-after.log`). `tools/waterbfs.mjs` reaches all five destinations (`waterbfs.log`, `water_debug.png`). The terrain-area regression and unchanged road buffers independently cover local holes/road cuts. ESM syntax checks use `node --input-type=module --check < file`; `git diff --check` is clean. `js/main.js`, all pinned world producers and all existing landmark modules remain untouched.

## Regression selector

Required command (90-minute timeout, one worker):

```sh
TMPDIR=/Users/macstudio/hp-world-work/tmp/PARK1 HPW_NO_DEPLOY=1 timeout 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 85378188b62810f8abdefee4b7b9a054b460174b --run --concurrency 1
```

The host-specific instruction requiring this command takes precedence over the older embedded instruction to omit the long selector. This is a filtered selection, not the full suite. Initial selection: 665/2122, `full=no`; final selection including the report and both oracle files: 668, with the three added tests run separately in both modes. The changed oracles and strengthened PARK1 world test were also rerun separately after the selector had already run their earlier revisions. No full suite was run.

Selected existing browser checks ran headless as selected: both DOM cases in `tests/v2/g17b_cups_tab_dom.test.mjs` and the DOM case in `tests/v2/nx276_needs_d2_glyphs.test.mjs` passed. They disable GPU rendering and provide DOM regression evidence only. The new PARK1 tests remain Node-only; the separate Metal captures provide the visual/GPU proof.

```text
TEST_SELECT pass=7552 fail=34 files=664 ms=4900851 skip=25
```

The selector exited 1: 34 failing cases across the 17 files below. Its 664 executed files exclude the one Darwin quarantine from the initial 665-file selection; 25 conditional test cases were skipped. The log includes the earlier versions of the two adjusted oracle files. Their final direct reruns retain only the inherited base snapshot failures, and all remaining failures below reproduce on the pinned base. PARK1 regressions pass in both modes. `selector-final-result.json` records the exact result and failure-file reconciliation.

| File | Branch failure and pinned-base result | Classification |
|---|---|---|
| server/test/i1a_economy.test.js | Same durable-reopen fixture fails before DB startup: ENOENT for mkdtemp /work/i1a-restart-XXXXXX. | base/env |
| server/test/i1e_internal.test.js | Same rejected-options case fails on reading /proc/self/task/<pid>/children before its startup-timeout probe; only that case was replayed on base. | base/env |
| server/test/m4_settle.test.js | Same line 27 reward-total assertion: 12,000 versus 10,000. The fixture freezes its cap clock on November 17 while ledger timestamps use the current database date. | base date-dependent fixture |
| server/test/nx140_gateway_seq_fuzz.test.js | Same two cases fail: asynchronous rejection replay is not verified (line 33); seeded valid sequences report child-rss-ceiling at resource-baseline (line 44). Both targeted base replays ended normally. | base/env |
| tests/centralstrip_integration.test.mjs | After the permitted PARK1 allowance, both tiers fail the same pre-existing whole-scene triangle cap on base and branch; the park-specific provenance tests pass. | base snapshot |
| tests/cvhflag1_runtime.test.mjs | Same outside-CVH js/world.js byte pin mismatch; PARK1 does not edit world.js. | base pin |
| tests/e10_hermetic_census.test.mjs | Same four pre-existing ungated NQ test inputs; staged PARK1 tests add no finding. | base contract |
| tests/gfx_xb5bsl_slices.test.mjs | Same 206,449-byte dispatch tape hash: actual c665cb47... versus expected 8344fb6b.... | base pin |
| tests/lm/cifix105_oracles.test.mjs | The extracted-oracle caller was adapted to pass the PARK1 allowance. Both modes now reach the same pre-existing whole-scene triangle cap as the base; its metadata/hash cases pass. | base snapshot after compatibility fix |
| tests/nq/nqoe_cert.test.mjs | Same assets/n2/nq_hs_female.glb hash mismatch: actual 93a262d0... versus old certified 15d0c407.... | base asset pin |
| tests/nqo/nqoc_build.test.mjs | Same CPU motion-probe ReferenceError: remoteSoleMatrices is not defined. No related source was changed. | base test fixture |
| tests/nx86_mackit_negative_fixture.test.mjs | Same four failures: Python cannot resolve prctl on Darwin. | base/env |
| tests/pages/build_pages.test.mjs | Same portrait ledger mismatch at line 263: assets/art/cde/D_portrait_man_ga.webp is 10,650 bytes versus the old 42,648-byte expectation. Release planning itself has no errors, including the new park module. | base asset pin |
| tests/v2/i1e_activation.test.mjs | Same missing /proc census and cleanup hang; smoke-only base replay bounded at 60 seconds. | base/env |
| tests/v2/nx07_migration_scope.test.mjs | Same two NX75 unsupported-Darwin supervisor failures; the forward-DDL mutation case passes with the existing PGlite dependency available. | base/env |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | Same four failures: Linux-only supervisor and startup event it cannot produce. | base/env |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | Same eight startup failures: missing /opt/box/game-shot.mjs before any browser session. | base/env |

Base replay logs are `base-*.log`; selector output is `test-select.log`. These failures are retained for Linux CI. The PARK1 changed/new tests and physical/runtime proofs are green. Earlier intermediate base-I1e logs with Git overrides are not used to classify unrelated fixture assertions; only its separate smoke-only replay is the environment control.


`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is the selector's documented macOS `/proc` skip. The unchanged I1e smoke cleanup fixture also fails because `/proc` is absent, leaves an active census interval and hangs its worker. Its selector-owned detached child PID 1689 was stopped only after recording the live ancestry to session 73163 and cwd inside PARK1; the worker then exited and the selector continued. Receipts: `selector-owned-child-cleanup.json` and `selector-owned-worker-cleanup.json` (the latter records no signal because the worker had already exited). A separate pinned-base smoke-only replay reproduces the same failure/hang; it was bounded to 60 seconds.

## Test oracles updated

Owner decision: PARK1 task 2 mandates replacing the rear parcel west of x=-340 with large shade trees and furniture; task 4 explicitly permits its bounded rendering cost. The user permits minimal obsolete-oracle updates outside WRITE_SET for this mandated behavior change.

- `tests/centralstrip_integration.test.mjs:79`: old outside-strip hashes T1 `843f5900...7c71b0`, T3 `7941fcaf...da3c7c` -> exact new hashes T1 `8bbf2e53...db036`, T3 `e738dad9...e43b5d`; count remains 7,350. That old boundary includes part of the newly approved park.
- `tests/centralstrip_integration.test.mjs:80`: subtract only the approved +3,270/+7,321 vegetation triangles before applying the original cap; vegetation call cap unchanged.
- `tests/centralstrip_integration.test.mjs:81`: subtract only +9,593/+16,985 installed scene triangles before the original historical allowance.
- `tests/centralstrip_integration.test.mjs:82`: subtract only +5 installed mesh groups before the original call allowance.
- `tests/lm/cifix105_oracles.test.mjs:76`: its extracted assertion previously received only assert/census/base/process/console; now it also receives the actual world and the same literal PARK1 allowance. This prevents an undefined-variable error introduced by the mandatory oracle adjustment.
- `tests/lm/cifix105_oracles.test.mjs:109`: the negative vegetation fixture changes from old cap +1 to approved cap +1; its call cap remains unchanged.
- `tests/lm/cifix105_oracles.test.mjs:112`: the negative whole-scene fixture changes from old cap +1 to approved cap +1. All original tree mutations and unrelated assertions remain intact.

The exact constants at line 15 are validated by `tests/park1_world.test.mjs:74`: a fresh child loads the immutable pinned-base centralstrip producer, verifies outside-park tree identity, all landmark ledgers and traffic, and checks every numeric delta. It also executes the real updated assertion against that immutable task control, then rejects five mutations beyond the approved limits. This is a runtime provenance replay, not an unchecked re-pin. The old whole-scene triangle assertion still fails on the untouched pinned hotfix base and on the adjusted branch, including its CIFIX105 caller; that unrelated historical mismatch was retained.

## Incidental

No incidental census, generated-data, asset, source-text-policy or pinned runtime-file edits. The only outside-WRITE_SET assertion edits are listed above. KNOWLEDGE.md was appended in binary mode and its complete prior byte prefix was verified unchanged. Evidence E/ is ignored and not committed.

## Execution incident and host cleanup

During a base-only I1e fixture replay, I incorrectly passed Git environment overrides intended for read-only provenance. The fixture's `git init/config/add` then rewrote shared `core.worktree`, the author identity, and PARK1's index. I removed the accidental shared worktree setting, restored the identity recorded by the initial HEAD reflog (`Mac Studio <macstudio@Mac.lan>`), reapplied PARK1's existing sparse-checkout rules, and restaged only the seven authorized files. HEAD stayed at the pinned base throughout recovery; all seven deliverable hashes matched the saved snapshot. Receipt: `git-metadata-recovery.json`, recorded at 2026-11-18 18:42:23 UTC (01:42:23 local on 19/11). The base archive now has an isolated `.git`, so further tests need no Git environment override. No other job's worktree/history was inspected; concurrent jobs should review any Git operations they performed during this incident.

Base-only Linux fixture replays left orphan PIDs 8767, 8768, 10244 and 10245, with cwd `/Users/macstudio/hp-world-work/tmp/PARK1/base`. They were observed at 01:48 local time with their top parents now PID 1. The binding host rule requires a live ancestry chain before signalling; these were left untouched and operator cleanup was requested. At 02:02 local time all four PIDs were absent; a subsequent scoped cwd check after the packaging replay found no remaining process in that directory. I sent no signal to those four PIDs. Receipts: `base-orphan-cleanup-required.json` and `base-orphan-resolution.json`. After the selector completed, scoped cwd checks at 19:47 UTC found no remaining process in the owned base, base/server, temp root or worktree/server directories. The entire owned temp root was removed without following directory symlinks. Receipts: `final-owned-cwd-check.json` and `temp-cleanup.json`. No additional process signal was sent.

STATUS: GO
