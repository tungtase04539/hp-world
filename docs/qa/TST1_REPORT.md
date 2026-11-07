# TST1 flaky-test sweep

**NO-GO: the required sweep is incomplete.** S1 and S4 have fewer than three completed full runs. The two allowed test files retain their base bytes; no unverified timing change is applied.

Base: `424ac04d18f387e41dc8651ffb52f80d6e9bf25b` (single archive root; the local `noibo` tag was created at job start). Evidence root: `/work/evidence/tst1/`. Checkpoint reports were committed after the first run and during measurement. The model API interruption was resumed from the saved results, without restarting completed loops.

## Environment, commands and budget

Node **v24.21.0**, Linux x64, **4 CPU quota** (`400000 100000`; host reports 24 CPUs), **6,979,321,856-byte memory cap**. Initial host load was `52.84 54.51 54.47`; the next slow suite started at `58.23 56.15 56.74`; later isolated loops generally saw a one-minute load around 3–6. `NODE_OPTIONS`, `HP_TEST_STRICT`, `CI`, and `TZ` were unset. No packages, network calls, Docker/test:pg, production flags, thresholds, retries, or shared helpers were added. One heavy suite/file runs at a time.

The following literal globs are passed to Node. All completed executions use dual reporters: `--test-reporter=tap --test-reporter-destination=/work/evidence/tst1/run<k>/<suite>.tap --test-reporter=spec --test-reporter-destination=stdout`. Final and isolated runs use the corresponding `final/`, `base/`, and `targeted/` destinations. Spec output, exact argv, wall time, and the load sampled before each execution accompany the TAP files.

| Suite | Command (repository root unless stated) | Files |
|---|---|---:|
| S1 | `node --import ./tests/net/register.mjs --test --test-concurrency=1 "tests/*.test.mjs" "tests/net/*.test.mjs"` | 568 |
| S2 | `node --test --test-concurrency=1 "tests/v2/*.test.mjs"` | 236 |
| S3 | `node --test "tests/pages/*.test.mjs" "tests/wave7*.test.mjs"` | 15 |
| S4 | `cd server && node --test --test-concurrency=1 "test/*.test.js" (the exact npm test script, with reporters)` | 267 |
| S5 | `node --test --test-concurrency=1 "tests/ai/*.test.mjs" "tests/char/*.test.mjs" "tests/ds/*.test.mjs"` | 20 |

`tests/talent/*.test.mjs` matched no file and was dropped from S5; the ai/char/ds globs remain. The supplied root/net preload and ENV gate were read and preserved. ENV skips are unavailable-input evidence, never passing cases. The per-suite file inventory is in `inventory.json`.

Start was **09:20:04 UTC**. Run 1 consumed 1302.23 s for S1, 693.04 s for S2, and 66.99 s for S3; S4 then remained incomplete after about 40 minutes. Thus run 1 missed T+35 before S4/S5 could finish. Repetitions were stopped at **10:55:04 UTC (T+95)**, preserving partial output. Full five-run coverage and the minimum three S1/S4 runs cannot be recovered inside the 150-minute cap. These are unmet acceptance conditions, rather than a claim that isolated success substitutes for them.

## Run matrix

Cells are **pass / fail / skip / TODO**. A missing terminal summary is explicitly partial and does not count as a completed suite.

| Suite | Execution | P/F/S/T | Wall seconds | Exit / status | Load before start |
|---|---|---|---:|---|---|
| S1 | run1 | 3214/18/119/8 | 1302.23 | 1 | `52.84 54.51 54.47 36/2653 397` |
| S2 | run1 | 1464/70/11/0 | 693.04 | 1 | `58.23 56.15 56.74 58/2596 9293` |
| S3 | run1 | 116/0/7/0 | 66.99 | 0 | `13.97 31.25 45.69 9/1759 14201` |
| S4 | run1 | 940/2/7/0 (emitted only) | 2390.71 | partial / interrupted | `14.20 28.02 43.60 13/1756 17008` |
| S5 | run1 | 257/0/46/0 | 13.65 | 0 | `3.35 4.42 6.49 4/1088 23031` |
| S3 | run2 | 116/0/7/0 | 62.41 | 0 | `3.57 4.42 6.46 4/1078 24434` |
| S5 | run2 | 257/0/46/0 | 13.86 | 0 | `4.48 4.54 6.37 4/1090 27275` |
| S3 | run3 | 116/0/7/0 | 61.23 | 0 | `4.14 4.46 6.32 4/1092 28668` |
| S5 | run3 | 257/0/46/0 | 13.61 | 0 | `4.73 4.57 6.24 4/1089 31478` |
| S3 | run4 | 116/0/7/0 | 65.65 | 0 | `4.49 4.53 6.20 4/1091 32879` |
| S5 | run4 | 52/0/9/0 (emitted only) | 11.59 | partial / interrupted | `4.94 4.72 6.15 4/1099 35724` |
| S1 | final | 3214/18/119/8 | 874.91 | 1 | `2.51 3.43 4.41 5/1004 40297` |

**Completed full executions, including the final check:** S1=2, S2=1, S3=4, S4=0, S5=3. S4 partial run 1 reached both scoped files (gateway TAP439–441 and sibling TAP753–754), all passing. Its two emitted failures are listed below; unseen later server tests have no outcome claim. S3 and S5 repeat in the same order and environment. The budget guard interrupted S5 run 4; its first emitted results remain available, but it is excluded from completed-run totals.

## Isolated file loops and classification

| Original file | Completed executions | Exit 0 / nonzero | Wall min / median / max (s) |
|---|---:|---:|---:|
| `server/test/gw_busy_mount.test.js` | 30 | 30 / 0 | 20.99 / 21.42 / 22.64 |
| `server/test/move_busy_mount_acc.test.js` | 30 | 30 / 0 | 22.91 / 23.16 / 23.86 |
| `server/test/ops_netprobe.test.js` | 20 | 0 / 20 | 19.00 / 19.66 / 20.70 |
| `tests/net/nametags.test.mjs` | 20 | 13 / 7 | 3.81 / 4.17 / 5.57 |

Each in-scope command is `cd server && node --test --test-concurrency=1 test/<file>` with the same two reporters. Every test in the file executes. The interrupted gateway iteration 30 from the API cutoff is preserved under `base/interrupted/`, excluded from the 30 completed iterations, and rerun once. No assertion is retried inside a test. Isolated nametags and netprobe runs use the full original files, with the net preload for nametags.

The machine-readable per-test ledger is `classifications.json` / `parsed_runs.json`: full nested names, source mapping, each emitted outcome, and complete failure diagnostics. Classification means **observed only**: `stable-pass` = no observed failure; `stable-fail` = no observed pass; `flaky` = both; `crash` = process signal. Most S1/S2 names have only one full baseline observation, so these labels do not establish long-run stability. Interrupted-run emitted results remain identifiable by their path; unfinished cases are never inferred to pass.

| Observed classification | Distinct names with source key |
|---|---:|
| crash | 1 |
| flaky | 1 |
| skip/todo | 197 |
| stable-fail | 89 |
| stable-pass | 5902 |

Source mapping is complete for every failing, flaky, and signaled name. 48 dynamically generated passing/skipped names currently retain a null file mapping in the ledger; raw TAP and the ordered suite inventory preserve them. That is an additional limit of this incomplete sweep.

## Flaky table

| File / full name | Failure count | Distinct messages | Evidence / diagnosis |
|---|---:|---|---|
| `tests/net/nametags.test.mjs` — 0 cấp phát mỗi khung ở vòng nóng (96 người đi trong đám đông dày) — nametags.js và remote_avatars.js | 7/22 | cấp phát 333.7 B/khung (nametags 0.0): {"remote_avatars.js:frame":31.9,"remote_avatars.js:markRange":301.7}<br>cấp phát 334.0 B/khung (nametags 0.2): {"remote_avatars.js:frame":32.1,"remote_avatars.js:markRange":301.7,"nametags.js:flush":0.2}<br>cấp phát 336.4 B/khung (nametags 2.3): {"remote_avatars.js:frame":32.4,"remote_avatars.js:markRange":301.7,"nametags.js:emit":2.1,"nametags.js:flush":0.2}<br>cấp phát 336.7 B/khung (nametags 0.2): {"remote_avatars.js:frame":32.6,"remote_avatars.js:markRange":304,"nametags.js:flush":0.2}<br>cấp phát 337.1 B/khung (nametags 0.0): {"remote_avatars.js:frame":34.9,"remote_avatars.js:markRange":302.2}<br>cấp phát 337.2 B/khung (nametags 0.0): {"remote_avatars.js:frame":32.2,"remote_avatars.js:markRange":305}<br>cấp phát 339.8 B/khung (nametags 0.0): {"remote_avatars.js:frame":34,"remote_avatars.js:markRange":305.8} | See investigation below and the per-test ledger. |

## Stable-fail observations: base-red list

The table lists every observed failing name without an observed pass. The first diagnostic is retained; file-level import failures may report `test failed` with exit 1 in TAP, with the preceding module-resolution error in the same raw file. These are ordinary process exits, not native aborts. ENV skips and TODOs are excluded. Existing static pins, missing host inputs, and missing bare `three` resolution are not repaired under TST1.

| File | Full name | F / observations | First failure line |
|---|---|---:|---|
| `tests/a9_trees.test.mjs` | J5 corridor sites, all placement records and total TIER 1 triangles retain the base contract | 2/2 | Expected values to be strictly equal: — + '131e0f5e2a6e6a6c47a4c08555d9a513ed1cf958564e2798723955e48cd39ab2' |
| `tests/d5_brand.test.mjs` | all shipped VI/EN keys and text are complete and intact | 2/2 | Expected values to be strictly deep-equal: — + [ |
| `tests/e10_hermetic_census.test.mjs` | E10 every pinned Git, host or box input declares its environment contract | 2/2 | Ungated external inputs: — tests/e3c1_contract.test.mjs: box default path |
| `tests/e15_vehicle_lamps.test.mjs` | E15 allowed shader statements are pinned; interfaces and texture reads equal base | 2/2 | Expected values to be strictly deep-equal: — 'varying vec3 vViewPosition;', |
| `tests/e3b_buildings.test.mjs` | E3b A: toàn bộ hero keep có số phận, không còn mất không giải thích | 2/2 | ENOENT: no such file or directory, open '/work/repo/audit/herokit_keep_v1.json |
| `tests/e3c1_contract.test.mjs` | E3c1 REQUIRES verified against saved immutable BASE | 2/2 | Command failed: /usr/local/bin/node /work/attach/E3c1-in/check_contracts.mjs --root /work/base-ro --phase requires — node:internal/modules/cjs/loader:1568 |
| `tests/e3c1_contract.test.mjs` | E3c1 Provides plus shapesContain | 2/2 | Command failed: /usr/local/bin/node /work/attach/E3c1-in/check_contracts.mjs --root /work/repo --phase provides — node:internal/modules/cjs/loader:1568 |
| `tests/e3c1_pinned.test.mjs` | E3c1 sink step placement/exclusions/padding/report; shops reason list unchanged | 2/2 | ENOENT: no such file or directory, open '/work/base-ro/js/cellsink.js |
| `tests/e3c1_strips.test.mjs` | E3c1 gate gap coverage remains passing | 2/2 | ENOENT: no such file or directory, open '/work/base-ro/js/anchorwalls.js |
| `tests/e3c1_strips.test.mjs` | E3c1 unconditional creation / real queue / direct flush-delete / collider loop identical | 2/2 | ENOENT: no such file or directory, open '/work/base-ro/js/world.js |
| `tests/gfx_capture_gate.test.mjs` | X0aF parity refuses mismatched noise tier, MSAA, state and incomplete captures | 2/2 | Expected values to be strictly deep-equal: — + [ |
| `tests/gfx_patch_audit.test.mjs` | X0a all static shader targets exist | 2/2 | Expected values to be strictly deep-equal: — + [ |
| `tests/gfx_xb2a_provides.test.mjs` | XB2a static isolation: no game consumer, pure workers, brands and allowlist | 2/2 | js/gfx/kits/cards.js |
| `tests/j11_phone_fit.test.mjs` | every J11 CSS rule excludes the desktop HUD | 2/2 | css/phone.css: [data-pho-clock-well] |
| `tests/j12b_spots.test.mjs` | two generator runs produce byte-identical checked-in outputs | 2/2 | Expected values to be strictly deep-equal: — 'bcf50718968105390fccbc410058ad4f1119ddcc4ed24c60e2c41e56d553c389', |
| `tests/j13a_allocation.test.mjs` | frame annotations reject allocation syntax; blank river and lazy byte budget | 2/2 | The expression evaluated to a falsy value: — assert.ok(total+fs.statSync(new URL('../css/ui3/board3d.css',import.meta.url)).size<220*1024) |
| `tests/net/traffic_cd12c_mapdata_scope.test.mjs` | E3 scope: export and road-index contracts remain local | 2/2 | Expected values to be strictly equal: — + '6bdec7763c879fa7ff9d95eae67e98a3558b2ffc2ea5e7d8d9f89f556a89eaec' |
| `tests/v2/contracts.test.mjs` | shared modules stay pure, frozen exports and no live imports | 1/1 | /work/repo/js/shared/v2/collectibles/rare_items.js |
| `tests/v2/g15c_events_meshes.test.mjs` | tests/v2/g15c_events_meshes.test.mjs | 1/1 | test failed |
| `tests/v2/g15c_runtime.test.mjs` | G15c importing world modules has no DOM, fetch, timer or interaction effects | 1/1 | Cannot find package 'three' imported from /work/repo/js/v2/world_meshes.js |
| `tests/v2/g15d_meshes.test.mjs` | tests/v2/g15d_meshes.test.mjs | 1/1 | test failed |
| `tests/v2/g15d_movement.test.mjs` | tests/v2/g15d_movement.test.mjs | 1/1 | test failed |
| `tests/v2/g15d_transit.test.mjs` | tests/v2/g15d_transit.test.mjs | 1/1 | test failed |
| `tests/v2/g16a_catalog.test.mjs` | tests/v2/g16a_catalog.test.mjs | 1/1 | test failed |
| `tests/v2/g16b_content.test.mjs` | tests/v2/g16b_content.test.mjs | 1/1 | test failed |
| `tests/v2/g17b_cups_tab_dom.test.mjs` | G17bF DOM: 390/1280 px, readable controls, named relay teams and flag-off parity > 390 px day | 1/1 | The input did not match the regular expression /pc-btn/. Input: — 'u3-button u3-button-secondary i1-phone-button primary' |
| `tests/v2/g17b_cups_tab_dom.test.mjs` | G17bF DOM: 390/1280 px, readable controls, named relay teams and flag-off parity > 390 px night | 1/1 | The input did not match the regular expression /pc-btn/. Input: — 'u3-button u3-button-secondary i1-phone-button primary' |
| `tests/v2/g17b_cups_tab_dom.test.mjs` | G17bF DOM: 390/1280 px, readable controls, named relay teams and flag-off parity > 1280 px day | 1/1 | The input did not match the regular expression /pc-btn/. Input: — 'u3-button u3-button-secondary i1-phone-button primary' |
| `tests/v2/g17b_cups_tab_dom.test.mjs` | G17bF DOM: 390/1280 px, readable controls, named relay teams and flag-off parity > 1280 px night | 1/1 | The input did not match the regular expression /pc-btn/. Input: — 'u3-button u3-button-secondary i1-phone-button primary' |
| `tests/v2/g17b_cups_tab_dom.test.mjs` | G17bF DOM: 390/1280 px, readable controls, named relay teams and flag-off parity | 1/1 | 4 subtests failed |
| `tests/v2/g17b_cups_tab_dom.test.mjs` | one DOM-only page: flag off stays identical; enabled cups, ranking, gates, actions, polling and solo card | 1/1 | page.waitForSelector: Timeout 30000ms exceeded. — Call log: |
| `tests/v2/g1_clock.test.mjs` | tests/v2/g1_clock.test.mjs | 1/1 | test failed |
| `tests/v2/g3a_isolation.test.mjs` | G3a boot import graph and flag decision retain reviewed base bytes outside the explicit dormant allowlist | 1/1 | fatal: Needed a single revision — 128 !== 0 |
| `tests/v2/g3a_props.test.mjs` | tests/v2/g3a_props.test.mjs | 1/1 | test failed |
| `tests/v2/g3b_mount.test.mjs` | tests/v2/g3b_mount.test.mjs | 1/1 | test failed |
| `tests/v2/g3b_props.test.mjs` | tests/v2/g3b_props.test.mjs | 1/1 | test failed |
| `tests/v2/g3c_isolation.test.mjs` | G3c leaves dormant G3a files byte-identical to the delivered baseline | 1/1 | js/jobs4/port/props.js — + '7d6fb93ec7e1fb40da4efa85759e402124b901281b260c075748c128f3cb01ec' |
| `tests/v2/g3c_layout.test.mjs` | G3c stage rectangles: portrait gauges, four bracket labels, predictor and controls never overlap | 1/1 | portrait-controls corner-1 clipped outside stage |
| `tests/v2/g3d_mount.test.mjs` | tests/v2/g3d_mount.test.mjs | 1/1 | test failed |
| `tests/v2/g3e_mount.test.mjs` | tests/v2/g3e_mount.test.mjs | 1/1 | test failed |
| `tests/v2/g3f_mount.test.mjs` | tests/v2/g3f_mount.test.mjs | 1/1 | test failed |
| `tests/v2/g3h_ui.test.mjs` | tests/v2/g3h_ui.test.mjs | 1/1 | test failed |
| `tests/v2/g4b_geometry.test.mjs` | tests/v2/g4b_geometry.test.mjs | 1/1 | test failed |
| `tests/v2/g4b_hud.test.mjs` | tests/v2/g4b_hud.test.mjs | 1/1 | test failed |
| `tests/v2/g4b_isolation.test.mjs` | tests/v2/g4b_isolation.test.mjs | 1/1 | test failed |
| `tests/v2/g4c_isolation.test.mjs` | G4c isolation: both plugins and mounts exist and import with no registration, timer or listener | 1/1 | Cannot find package 'three' imported from /work/repo/js/jobs4/food/tra_da.js |
| `tests/v2/g4c_mounts.test.mjs` | tests/v2/g4c_mounts.test.mjs | 1/1 | test failed |
| `tests/v2/g4c_stage.test.mjs` | tests/v2/g4c_stage.test.mjs | 1/1 | test failed |
| `tests/v2/g4f_isolation.test.mjs` | tests/v2/g4f_isolation.test.mjs | 1/1 | test failed |
| `tests/v2/g5aK_callers.test.mjs` | G5aK caller regression: port keeps its real G14 composition | 1/1 | Cannot find package 'three' imported from /work/repo/js/jobs4/port/stevedore_props.js |
| `tests/v2/g5aK_callers.test.mjs` | G5aK caller regression: service keeps its real G14 composition | 1/1 | Cannot find package 'three' imported from /work/repo/js/jobs4/port/stevedore_props.js |
| `tests/v2/g5aK_callers.test.mjs` | G5aK caller regression: food keeps its real G14 composition | 1/1 | Cannot find package 'three' imported from /work/repo/js/jobs4/port/stevedore_props.js |
| `tests/v2/g5aK_transport_kit.test.mjs` | tests/v2/g5aK_transport_kit.test.mjs | 1/1 | test failed |
| `tests/v2/g5b_geometry.test.mjs` | tests/v2/g5b_geometry.test.mjs | 1/1 | test failed |
| `tests/v2/g5b_integration.test.mjs` | tests/v2/g5b_integration.test.mjs | 1/1 | test failed |
| `tests/v2/g5b_trailer.test.mjs` | tests/v2/g5b_trailer.test.mjs | 1/1 | test failed |
| `tests/v2/g5d_acceptance.test.mjs` | G5d route.js regression: rejects non-permutation and directed no-path; stable ties never cross a gap | 1/1 | Cannot find package 'three' imported from /work/repo/js/jobs4/transport/xe_tai.js |
| `tests/v2/g5d_acceptance.test.mjs` | G5d giao_hang.js regression: factory replay rejects wrong door; all ranks/roles have immutable seeded assignments | 1/1 | Cannot find package 'three' imported from /work/repo/js/jobs4/transport/xe_tai.js |
| `tests/v2/g5d_acceptance.test.mjs` | G5d delivery boundaries: committed permutation cannot change windows/baseline; remote/moving/duplicate and foreign relay logs fail | 1/1 | Cannot find package 'three' imported from /work/repo/js/jobs4/transport/xe_tai.js |
| `tests/v2/g5d_acceptance.test.mjs` | G5d xe_tai.js regression: wrong gate answer rejected; five fields, 0–2 seeded mismatches, corrections and required phases | 1/1 | Cannot find package 'three' imported from /work/repo/js/jobs4/transport/xe_tai.js |
| `tests/v2/g5d_acceptance.test.mjs` | G5d parking solver edges and rank calibration: no client grade, optional stages renormalized | 1/1 | Cannot find package 'three' imported from /work/repo/js/jobs4/transport/xe_tai.js |
| `tests/v2/g5d_acceptance.test.mjs` | G5d common authority boundary rejects fast reactions, uniform intervals and teleports in both plugins | 1/1 | Cannot find package 'three' imported from /work/repo/js/jobs4/transport/xe_tai.js |
| `tests/v2/g5d_acceptance.test.mjs` | G5d route_sheet.js regression: only local permutations; keyboard/drag and bulky 3×3 load have bounded COMMON commit | 1/1 | Cannot find package 'three' imported from /work/repo/js/jobs4/transport/xe_tai.js |
| `tests/v2/g5d_acceptance.test.mjs` | G5d gate_slip.js regression: comparing five real fields never accepts unchecked stamp | 1/1 | Cannot find package 'three' imported from /work/repo/js/jobs4/transport/xe_tai.js |
| `tests/v2/g5d_acceptance.test.mjs` | G5d gate_props.js regression: exactly two prop kinds, D5 bounds/budgets and valid-stamp-only 80°/1.2s; shared resources survive disposal | 1/1 | Cannot find package 'three' imported from /work/repo/js/jobs4/transport/xe_tai.js |
| `tests/v2/g5d_acceptance.test.mjs` | G5d mountGiaoHang/mountXeTai regressions: injected monotonic observations, no fake times, camera/input/scene cleanup on remount | 1/1 | Cannot find package 'three' imported from /work/repo/js/jobs4/transport/xe_tai.js |
| `tests/v2/g5d_acceptance.test.mjs` | G5d source/table/layout contracts and G0 named modifier-port fixture; flag-off bytes equal archive root | 1/1 | Cannot find package 'three' imported from /work/repo/js/jobs4/transport/xe_tai.js |
| `tests/v2/g5d_acceptance.test.mjs` | G5d configured ranks calibrate average/sloppy with telemetry damage and fixed original baseline | 1/1 | Cannot find package 'three' imported from /work/repo/js/jobs4/transport/xe_tai.js |
| `tests/v2/g5d_acceptance.test.mjs` | G5d delivery rank calibration through scoreLog uses actual late/damaged/detoured logs | 1/1 | Cannot find package 'three' imported from /work/repo/js/jobs4/transport/xe_tai.js |
| `tests/v2/g5d_acceptance.test.mjs` | G5dBF D2.19: main-network starts reach gate, six bays and docks for both truck ranks | 1/1 | Cannot find package 'three' imported from /work/repo/js/jobs4/transport/xe_tai.js |
| `tests/v2/g5d_acceptance.test.mjs` | G5dBF D1.6: fixed seed average/sloppy delivery logs calibrate all ranks and roles through scoreLog | 1/1 | Cannot find package 'three' imported from /work/repo/js/jobs4/transport/xe_tai.js |
| `tests/v2/g5d_acceptance.test.mjs` | G5dBF D3: truck finish uses the trailer parking anchor, with a complete mounted replay | 1/1 | Cannot find package 'three' imported from /work/repo/js/jobs4/transport/xe_tai.js |
| `tests/v2/g5d_acceptance.test.mjs` | G5dBF D2.21: reordered driving log retains locked windows and start-to-finish baseline | 1/1 | Cannot find package 'three' imported from /work/repo/js/jobs4/transport/xe_tai.js |
| `tests/v2/g5d_acceptance.test.mjs` | G5dBF D2.18: physical rack fit uses D5 parcels and D7 cargo envelopes, including oversize rejection | 1/1 | Cannot find package 'three' imported from /work/repo/js/jobs4/transport/xe_tai.js |
| `tests/v2/g5f_geometry.test.mjs` | tests/v2/g5f_geometry.test.mjs | 1/1 | test failed |
| `tests/v2/g5f_isolation.test.mjs` | tests/v2/g5f_isolation.test.mjs | 1/1 | test failed |
| `tests/v2/g5f_resources.test.mjs` | tests/v2/g5f_resources.test.mjs | 1/1 | test failed |
| `tests/v2/g9_phone.test.mjs` | G9FU fleet phone entry mounts the real localized fleet app in the phone shell frame | 1/1 | The expression evaluated to a falsy value: — assert.ok(host.children[0].textContent.startsWith(title)) |
| `tests/v2/g9_phone.test.mjs` | G9 real Chromium Fleet phone: widths, contrast, populated desktop scroll, shell detents and transaction replay | 1/1 | page.waitForFunction: Timeout 15000ms exceeded. |
| `tests/v2/i1a_offgraph.test.mjs` | tests/v2/i1a_offgraph.test.mjs | 1/1 | test failed |
| `tests/v2/i1c_boot.test.mjs` | I1c registry factory stays pure, singleton enabled bootstrap is real and missing content is inert | 1/1 | The input did not match the regular expression /content\/v2\//. Input: — "Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'three' imported from /work/repo/js/v2/vehicle_kit.js" |
| `tests/v2/i1c_boot.test.mjs` | I1c lifecycle installs ports once, readiness does not open another origin picker, teardown releases glue | 1/1 | Cannot find package 'three' imported from /work/repo/js/v2/vehicle_kit.js |
| `tests/v2/i1c_boot.test.mjs` | I1c account switch during preflight discards startup and restores producer options without mutation | 1/1 | Cannot find package 'three' imported from /work/repo/js/v2/vehicle_kit.js |
| `tests/v2/i1c_qa.test.mjs` | I1c actual off graph proves helper/IIFE guards and all four pinned computed closures | 1/1 | Expected values to be strictly deep-equal: — + [ |
| `tests/v2/i1c_world.test.mjs` | tests/v2/i1c_world.test.mjs | 1/1 | test failed |
| `tests/v2/migration_220.test.mjs` | migration 220: public, twice, prefix isolation, origins, constraints, cascade and RLS | 1/1 | Expected values to be strictly equal: — 242 !== 232 |
| `tests/v2/migration_220.test.mjs` | migration 220: game, twice, prefix isolation, origins, constraints, cascade and RLS | 1/1 | Expected values to be strictly equal: — 242 !== 232 |
| `server/test/fleet_running.test.js` | G9r migration 240: real migrate twice, partial-DDL retry, selective backfill, constants, CHECKs and existing RLS | 1/1 | Expected values to be strictly deep-equal: — '240_fleet_running.sql', |
| `server/test/ops_netprobe.test.js` | /probe answers PING, closes on anything else, enforces the per-socket limits | 21/21 | Expected values to be strictly equal: — 1 !== 0 |

## Process terminations

| File / process | Signal / exit | Interpretation |
|---|---|---|
| `tests/net/interior_lifecycle.test.mjs` | SIGTERM; runner exit 1 | External termination of a diagnosed baseline deadlock; not a native Wasm abort and not a passing execution of its four cases. |
| S4 run 1; S5 run 4 | Explicit budget interruption; no terminal summary | Administrative stops, not natural flakes. |
| Gateway isolated iteration 30 before resume | API-cutoff interruption; no terminal summary | Preserved separately and replaced by one completed iteration. |
| Node 24 / PGlite native Wasm teardown | No native abort observed in the available server prefix / isolated loops | Full S4 coverage is missing; absence in that prefix does not disprove the documented failure. No Wasm preload was applied. |

## In-scope timing investigation and unapplied candidates

Both scoped files are byte-identical to `noibo`, including every assertion and scenario sample. No fix was applied, so there is no 60/60 post-fix claim or separate fix commit. The following candidates are **not verified**: the required 60 full-file runs and whole S4 proof could not fit. They are report output only, not permission for an integrator to apply an unverified change under this tag.

**Gateway farming:** the test at `server/test/gw_busy_mount.test.js:106–111` advances the client by 1000 ms but paces the real server with guessed 20/200/300 ms sleeps. `gateway.js:663–664` records the processed sequence and samples `app.nowMs()` only on socket delivery; `validate.js:72–85` decays points using that server time; `js/shared/move.js:325–374` limits effective client time by server time. A host stall can change point decay and movement credit before the next jump, or leave the last assertion ahead of processing. This is the timing hypothesis for the historical failure, **not a reproduced natural flake in this run**. A candidate freezes the accepted server clock, advances both clocks by one second per original 8 m step, waits for the real ACTION bucket, and waits for the exact processed STATE sequence. Every existing assertion line and all eight steps are retained. Owner **TST1**, size **S**, **not verified**.

```diff
--- a/server/test/gw_busy_mount.test.js
+++ b/server/test/gw_busy_mount.test.js
@@ -18,6 +18,15 @@
 import { SPAWNS } from '../../js/shared/spawns.js';

 const OPERA = SPAWNS[0];
+// Wait for socket delivery and real rate-bucket refill.
+async function waitFor(check, message) {
+  const deadline = performance.now() + 2000;
+  while (!check()) {
+    if (performance.now() >= deadline) throw new Error(message);
+    await sleep(5);
+  }
+}
+
 // place the account, then let the session start at that spot
 async function placed(s, nick, x, z) {
   const g = await guest(s, nick);
@@ -99,16 +108,21 @@
     assert.deepEqual((await B.c.wait(isAction(1))).args, [1, ACTION_RESULT.OK]);
     const C = await connectPlayer(s, 'Nhay chan', { auth: await placed(s, 'Nhay chan', OPERA.x, OPERA.z) });
     const sess = s.app.get('sessions').get(C.account.id);
+    // Eight 8 m / 1 s steps on both clocks. Host stalls must not refill the
+    // movement budget or decay the points before the next jump is processed.
+    let now = s.app.nowMs();
+    s.app.nowMs = () => now;
     let t = clk(), x = OPERA.x;
     for (let i = 0; i < 8; i++) {
+      await waitFor(() => sess.bAction.retryAfterMs() === 0, 'wait timeout');
+      now += 1000;
       C.c.action(10 + i, ACTION.MOUNT, 5);                           // farm a BUSY reply …
       assert.deepEqual((await C.c.wait(isAction(10+i))).args, [10 + i, ACTION_RESULT.BUSY]);
-      await sleep(20);
       x += 8; t += 1000;
+      const seq = C.c.seq & 0xffff;
       C.c.state({ clientMs: t, x, z: OPERA.z, state: MODE.WALK });   // … then jump 8 m on foot
-      await sleep(200); // Stay inside the 5/s ACTION budget; test movement, not silently dropped rate-limited actions.
+      await waitFor(() => sess.lastSeq === seq, '8 m/s on foot must still be corrected');
     }
-    await sleep(300);
     assert.ok(C.c.drain(S2C.CORRECT).length >= 1 || sess.v.corrections >= 1, '8 m/s on foot must still be corrected');
     assert.ok(sess.v.pointsNow > 0 || sess.v.corrections >= 1, 'the jumps were scored, not dropped');
   } finally { await s.app.stop(); }
```

**Sibling:** `server/test/move_busy_mount_acc.test.js:25` assumes READY finished after 30 ms. Its helper at `:34–38` sends STATE, sleeps 45 ms, reads corrections/entity state, then the caller advances `k.T` (`:65`, `:73`, `:78`, `:85`). If delivery crosses that timer, `gateway.js:661–665` can consume the STATE at a later injected time; `:665–668` may also see an obsolete correction epoch. The next assertion at test `:82`, `:98–99`, or `:129–137` can inspect an earlier sample. This is a concrete ordering hazard but no natural failure has yet been observed. The candidate waits for active READY, real STATE budget, exact `lastSeq`, and matching CORRECT/close before advancing the fake clock. It retains the same samples, ten attempts, thresholds, and every original assertion line. Owner **TST1**, size **S**, **not verified**.

```diff
--- a/server/test/move_busy_mount_acc.test.js
+++ b/server/test/move_busy_mount_acc.test.js
@@ -1,8 +1,8 @@
 // ACCEPTANCE (G4, written blind before the fix) — MOVE-BUSY-MOUNT-MODE-POINT:
 // an honest E-spam on a shared cyclo held by someone else must not earn violation points / a CORRECT, while a client
 // that spoofs the busy vehicle (or farms the BUSY reply for slack) still gets nothing accepted and is corrected.
-// Real server + real sockets + real Validator/vehicles, fake server clock (app.nowMs), 45 ms real pacing per message
-// (STATE rate bucket 25/s).
+// Real server + real sockets + real Validator/vehicles, fake server clock (app.nowMs); await each processed STATE
+// and the real STATE rate bucket (25/s) before the next message.
 import { test } from 'node:test';
 import assert from 'node:assert/strict';
 import { bootCore, guest, joinTicket, Client, sleep } from './core_util.mjs';
@@ -14,6 +14,15 @@
 const LAT = 30;          // one-way latency: client stamp = server time − LAT
 const REF = 5;

+// Wait for socket delivery and real rate-bucket refill.
+async function waitFor(check, message) {
+  const deadline = performance.now() + 2000;
+  while (!check()) {
+    if (performance.now() >= deadline) throw new Error(message);
+    await sleep(5);
+  }
+}
+
 async function player(s, nick, x, z) {
   const g = await guest(s, nick);
   await s.app.db.query('UPDATE characters SET pos_x = $1, pos_z = $2, yaw = 0 WHERE account_id = $3', [x, z, g.account.id]);
@@ -22,19 +31,29 @@
   c.hello(j.body.ticket);
   await c.op(S2C.WELCOME); await c.op(S2C.WORLD);
   c.ready();
-  await sleep(30);
-  return { c, account: g.account, sess: s.app.get('sessions').get(g.account.id), ep: 0, corr: 0, req: 10 };
+  const sess = s.app.get('sessions').get(g.account.id);
+  await waitFor(() => sess.state === 'active', 'READY did not activate the player');
+  return { c, account: g.account, sess, ep: 0, corr: 0, req: 10 };
 }
 // fake clock + message helpers
 function rig(s) {
   const k = { T: Math.ceil(s.app.nowMs()) + 200 };
   s.app.nowMs = () => k.T;
   // a real client applies every CORRECT (new epoch) before its next STATE
-  const sync = (P) => { for (const m of P.c.drain(S2C.CORRECT)) { P.corr++; P.ep = m.epoch; P.snap = { x: m.x, z: m.z }; } };
+  const applyCorrect = (P, m) => { P.corr++; P.ep = m.epoch; P.snap = { x: m.x, z: m.z }; };
+  const sync = (P) => { for (const m of P.c.drain(S2C.CORRECT)) applyCorrect(P, m); };
   k.st = async (P, o) => {
     sync(P);
+    await waitFor(() => P.sess.bState.retryAfterMs() === 0, 'STATE rate budget did not refill');
+    const seq = P.c.seq & 0xffff;
     P.c.state({ clientMs: (k.T - LAT) & 0xffff, corrEpoch: P.ep, ...o });
-    await sleep(45);
+    // Freeze k.T until this exact STATE has run through the synchronous handler.
+    // Then apply its CORRECT before the next STATE, even if reply delivery lags.
+    await waitFor(() => P.sess.lastSeq === seq, 'STATE was not processed');
+    if (P.sess.state === 'closed') await waitFor(() => P.c.closed !== null, 'socket did not close');
+    else if (P.ep !== P.sess.corrEpoch) {
+      applyCorrect(P, await P.c.wait((m) => m.op === S2C.CORRECT && m.epoch === P.sess.corrEpoch, 2000));
+    }
     sync(P);
   };
   k.act = (P, type, target) => { const id = ++P.req; P.c.action(id, type, target); return id; };
```

No injected-delay control is counted as natural evidence. Prepared copies under `injected/` have not been executed unless a separate control log explicitly says otherwise. Increasing a sleep, retrying an assertion, or changing a threshold is not a proposed applied fix.

## Out-of-scope diagnosis and proposed patches

**Lifecycle deadlock — owner free, size XS, report only.** `tests/net/interior_lifecycle.test.mjs:7` strips runtime imports and omits `getV2Enabled`; `js/interior/index.js:14` calls it in `roomScene`, reached from `:34`. The resulting ReferenceError enters cleanup at `:36`, which calls the deferred leave in test `:26`. The test is still awaiting its first enter at `:27`, so it cannot reach `leaving.resolve()`. This is a deterministic fixture dependency error. The first worker was stopped after **172.9 s wall / 0.14 s CPU**. The final check uses a disclosed 30 s watchdog for the same exact worker; `hang-terminations.json` preserves both events rather than erasing the baseline failure.

The minimal patch supplies the missing dependency while keeping the legacy mall fixture explicitly v2-disabled. The external control changes only this dependency and its absolute source path; it does not edit the repository.

```diff
--- a/tests/net/interior_lifecycle.test.mjs
+++ b/tests/net/interior_lifecycle.test.mjs
@@ -5,7 +5,7 @@
 // Execute the real room controller; replace only rendering/import dependencies.
 const source=fs.readFileSync(new URL('../../js/interior/index.js',import.meta.url),'utf8').replace(/^import .*;\r?\n/gm,'');
 const prelude=`const mountClubRoom=()=>{},readSoloFunds=()=>({balance:0}),mountTourBreakfast=()=>{},playArcade=()=>{},createRoomScene=()=>({update(){},dispose(){}}),createEntrances=()=>({places:[],dispose(){}}),placeById=()=>null,MALL_ZONES=[],GOODS=[],ARCADE={},addInteraction=()=>{},on=()=>{},closePhone=()=>{},openPhone=()=>{};`;
-const {initInteriors}=await import('data:text/javascript;base64,'+Buffer.from(prelude+source).toString('base64'));
+const {initInteriors}=await import('data:text/javascript;base64,'+Buffer.from('const getV2Enabled=()=>false;'+prelude+source).toString('base64'));
 const place={id:'mall',kind:'mall',x:0,z:0,label:'Mall'};
 const snapshot=()=>({location:'mall',roomId:1,cell:0,shard:0,people:[{account_id:'a',display_name:'A',x:2,z:7,cell:0}],items:[],messages:[]});
 const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};};
```

External patched control exit: **0**; raw output: `controls/interior-lifecycle-patched.tap`.

**Known performance cases:** nametags belongs to the **E5 line** and is report only. The first S1 allocation measurement passed at **31.707 B/frame total / 0 B/frame nametags**. This base already imports `tests/net/helpers/steady_performance.mjs`, which synchronously compiles the measured functions; the older historical warm-up race must not be assumed to persist. `tests/j13b_ai.test.mjs` belongs to **E9b**; its first S1 slice case passed on attempt 0 at **p95 3.008 ms / max 4.093 ms**. The pre-existing three-attempt loop and thresholds were left intact. No chess timing failure was observed in either S1 execution, so no threshold/retry patch is proposed for it.

**E5 nametags remeasurement:** the required isolated loop completed 20/20 executions: **13 pass / 7 fail**. Every failure was the unchanged case `0 cấp phát mỗi khung...` at `tests/net/nametags.test.mjs:239–265`; the other six cases passed. Failure messages were allocation totals **333.7–339.8 B/frame** (`remote_avatars.js:frame` 31.9–34.9 B and `markRange` 301.7–305.8 B, occasionally small `nametags.js:emit`/`flush` samples), while successful runs stayed below the original 64 B/frame limit. **Root cause: unknown after 15 minutes; best hypothesis is V8 optimization/inlining changing the allocation path while heap sampling runs.** At `js/net/remote_avatars.js:842–845`, each frame clears `ib.updateRanges` and pushes the preallocated range object. The test’s synchronous compile barrier is at `tests/net/helpers/steady_performance.mjs:15–20`, and sampling/threshold comparison is at `tests/net/nametags.test.mjs:247–265`. Passing and failing runs both reported `beginStatus=81, frameStatus=81`, so those two top-level compilation barriers do not distinguish the outcomes. The extra observed allocation is attributed to `markRange`; array backing-store churn is a hypothesis, not an established explanation of the alternating outcomes. Owner **E5**, size **S**, report-only candidate: keep the existing one-element range when it is already the same object, and clear/push only after a renderer has cleared the list. It preserves the upload protocol and all assertions but is **not verified 60/60** here.

```diff
--- a/js/net/remote_avatars.js
+++ b/js/net/remote_avatars.js
@@ -841,7 +841,11 @@
 // Tải một đoạn instance bằng updateRanges công khai; tái dùng range cấp sẵn sau mỗi upload.
 function markRange(ib, n) {
   const u = ib.hpUpdateRange;
-  u.count = n; ib.updateRanges.length = 0; ib.updateRanges.push(u);
+  u.count = n;
+  // Keep the existing one-range list; clearing it needlessly discards its backing store.
+  if (ib.updateRanges.length !== 1 || ib.updateRanges[0] !== u) {
+    ib.updateRanges.length = 0; ib.updateRanges.push(u);
+  }
   ib.needsUpdate = true;
 }
```

A normal external copy with this candidate passed once at **32.4 B/frame total / 0 B/frame nametags**. A separate `--no-turbo-inlining` experiment was intentionally discarded: it changed the V8 environment and failed at roughly 3.3 KB/frame in both copies, so it is not evidence for or against the candidate. The normal single pass is useful control evidence only; it is far short of the required 60/60 proof.

**Native Wasm teardown:** owner **free / shared QA preload**, size **XS** if a future reproduction warrants it. The documented QA-only serial-Wasm flags are `--no-wasm-tier-up --no-wasm-async-compilation --wasm-num-compilation-tasks=1` (KNOWLEDGE.md:10205). No native abort was observed here, no preload was added, and a flag-only rerun would have to retain the original crash evidence and identical assertion names.

**Other base-red items** are listed above with their first failure line. Owners of static pins/content/UI (E3c1, E10, E15, X0/XB2, G0/G3/G4/G5/G9/G17, I1) must evaluate their own contracts; loosening assertions or updating hashes merely to hide these failures is not an acceptable flake patch.

## Final comparison, scope and verification

The final S1 uses the identical command, preload, globs and environment. `final-comparison.json` records **18/18 identical failure names** between run 1 and final S1, with zero names only in either run. A full final S4 could not be completed; therefore “all base-green tests remain green” is not certified. The unchanged test/runtime bytes do not replace the required measurement. No applied candidate means no 60/60 proof is advertised.

`node tools/ci_brand_grep.mjs` reports one existing hit at `js/gfx/profile.js:4`; that source is unchanged. The scanner only scans runtime js/, so the report addition introduces no scanned-source hits. `git diff --check` and the final scope audit passed before the closing commit. Only `docs/qa/TST1_REPORT.md` is changed against `noibo`; runtime, helpers, package files, fixtures, KNOWLEDGE.md and both scoped tests keep their base bytes. No dependencies, keys, push, release, FOLLOWUP file or out-of-scope edit is included.

## KNOWLEDGE handoff

TST1 cannot certify the five-run sweep: S1/S4 lack three completed full runs inside the measured box budget.
Both BUSY files passed 30/30 isolated executions; neither test changed.
Synchronize test progress with processed STATE sequence, matching CORRECT/READY, and the real rate bucket before advancing an injected clock.
The legacy interior lifecycle fixture deadlocks because its stripped-import prelude omits getV2Enabled; a minimal unapplied dependency patch is included.
Nametags failed 7/20 alone with extra markRange allocation; the V8/allocation cause remains unproven and the E5 candidate is unapplied.
The lifecycle SIGTERM is a disclosed deadlock intervention; no native PGlite Wasm abort was observed in the incomplete server coverage.

STATUS: NO-GO: fewer than three completed full S1 and S4 runs; full final S4 comparison unavailable
