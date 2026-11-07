# QA5 — interiors and internal v2 shifts

Date: 2026-11-07 UTC. Base commit: b8d3f36ae9b3e38812d24cfa248c6c8b723ea6c3; local tag noibo points to this archive root. Chromium: 156.0.8078.73 at /usr/bin/chromium. Renderer: CPU ANGLE SwiftShader only. Assets: assets_lite, untracked. Network: offline solo, server=off. No game source was changed.

Browser path used: /usr/bin/chromium through /opt/box/game-shot.mjs, repository tools/qa/g0b_boot_smoke.mjs, or playwright-core at /usr/local/lib/node_modules/playwright-core/index.mjs. Custom world probes used tools/qa/launch.mjs openGame with software=true, blockServiceWorkers=true, seed 314159, DPR 1. Viewports were PC 1280x720, portrait 390x844, and landscape 844x390. Stage harnesses kept their documented clocks and seeds: g3h pinned stage clock, g6 seed g6-stage:<job>:reference with manual task-relative milliseconds, g5d traffic source 0x5eed1234, and g6f seed 1864377873. All v2 URLs used v2=1 only.

The run window was 08:03:47–09:49:19 UTC, 105m32s wall span. There were 1 initial game-shot boot, 2 G0b loads, 1 legacy world boot, 3 v2 portrait world attempts (two failed driver attempts and one completed), 2 fresh default-gate browsers, and 1 G3h default-world helper boot. Stage commands were run once each for G3h, G4e, G4f preflight, G5d, G6, and G6f preflight; the custom G6 service probe ran twice. Evidence is under /work/evidence/qa5/.

## Coverage

| §3 subject | Layout and time | Result | Evidence |
|---|---|---|---|
| Flag-off default boot and resource gate | PC 1280x720, default URL, seed 314159 | done; two fresh browsers both fetched js/v2/registry.js, which is QA5-01; no content/v2, js/jobs4, or v2 phone app was exposed | default-gate/fresh-pair.json, g0b-off/boot_smoke.json |
| Flag-off interior place list | PC, 10:00 | done; 65 places were read from __hp.interior.places | world/legacy-pc-10-r1.json |
| Home | PC, 10:00 | done; real prompt, four movement controls, view, leave, HUD/input restoration | world/legacy-pc-10-r1.json, world/legacy-pc-10-r1-home.png |
| Shop/quán: CÀ PHÊ rb-20834 | PC, 10:00 | done; real prompt, four directions, counter interaction, leave and restoration | world/legacy-pc-10-r1.json, world/legacy-pc-10-r1-shop.png |
| Arcade: mall rb-4191 | PC, 10:00 | done; mall event place used, three arcade start/input/exit paths exercised, leave and restoration | world/legacy-pc-10-r1.json, world/legacy-pc-10-r1-arcade.png |
| Special/club place | PC, 10:00 | skipped club because no club place exists in the solo place list; mall event stage was checked as the available special fallback | world/legacy-pc-10-r1.json, world/legacy-pc-10-r1-special.png |
| Interior leak cycles | PC, 10:00; home, CÀ PHÊ, mall; 3 cycles each | done; scene children stayed 1286 and no continuing growth was established | world/legacy-pc-10-r1.json, leak table below |
| Legacy interiors | portrait 390x844, 10:00 | skipped; the custom portrait world driver was not completed before the time checkpoint | no evidence generated |
| Legacy interiors and known lighting | PC and portrait, 21:00 | skipped; no night world run was started after the portrait driver failures | no evidence generated |
| G0b flag off | PC | done functionally; boot entered and browser errors/failed requests were empty, but the stock diagnostic had its expected missing keep fixture and the default resource leak | g0b-off/boot_smoke.json, g0b-off/diag_off.txt |
| G0b flag on | PC | done through app registration; entered with all nine v2 app ids, but the old harness stopped at its stale “Pending screen changed: jobs4” assertion | g0b-on/boot_smoke.json |
| v2 apps in own boot | portrait 390x844, 10:00 | done for app-open coverage: jobs4, shop4, house, fleet, so, album, rep, origin, and npc-contacts were requested. Eight opened; rep is correctly unavailable in solo. Jobs4 showed jobs4_controller_unavailable and therefore had no cards to enumerate | world/v2-portrait-10-r3.json, world/v2-portrait-10-r3-phone-*.png |
| Jobs4 card states | portrait and PC | expected (I1 owns); the board cannot obtain a controller in this base. js/phone/jobs4.js:23-30 requires game.jobs4 or a supplied transport/tables; js/v2/integration/solo.js:12-13 says I1f adds jobs later | world/v2-portrait-10-r3.json, js/phone/jobs4.js:23-30 |
| v2 home light state and hint | portrait 390x844, 10:00 | done; far from the switch, the toggle was disabled, aria-pressed=true, and the POL1 hint was readable | world/v2-portrait-10-r3.json, world/v2-portrait-10-r3-home-light.png |
| Real-world v2 shift, wallet and reload | PC | expected (I1 owns); the Jobs4 controller was unavailable, so no shift could be started or settled from the real phone | world/v2-portrait-10-r3.json, docs/I1d_REPORT.md:15 |
| Port group | PC 1280x720 and portrait 390x844 in g3h stage | partial/blocked at stage-harness scope; 11 captures, 25 budget rows, no stage errors or failed requests, but captures did not reach a completed shared pay receipt, so minimal completion, production wiring, and settlement remain unverified | stages/g3h/stage-summary.json, stages/g3h/*.png |
| Food group | PC/portrait | blocked; g4f preflight cannot read /work/attach/G4f-in/D5/data/minigames.json and budgets. A separate g4e browser preflight stopped on its harness assertion gauge vertical clipping: Khô | stages/g4f-preflight/command.log, stages/g4e/browser.json |
| Transport group | PC/portrait | blocked; g5d world traffic boot was clean, but the unchanged shooter requires /work/base/tools/diag.mjs and ran zero job cases | stages/g5d/summary.json |
| Service group: musician, photo, guide, mechanic, market, fishing | PC and portrait keyboard/touch stage sessions | done at stage-harness scope; all 12 sessions recorded quality 1.25 and valid=true, 18 layout checks passed, and cleanup counters were zero. The command exit was 1 only because its final helper gate timed out and a later touch probe saw a closed page | stages/g6/summary.json |
| Console and request hygiene | all completed boots and stage sessions | done for completed browser records: no application pageerror, console.error, failed same-origin request, or final failed GLB was recorded. Harness closure, missing fixtures, and missing base paths are listed as limits | smoke1/qa5-smoke1/summary.json, world/*.json, stages/*/summary.json |

The final coverage is below the required 80 percent because legacy portrait/night, food, transport job cases, and the fully wired real-world shift were skipped or blocked. Findings do not determine the verdict.

### Interior leak counts

Values are renderer.info.memory geometries/textures after leaving. Scene direct children stayed at 1286 in every sample. Streaming and near-door prefetch explain small warm-cache changes; no unbounded leak is established.

| Place | Before | Cycle 1 | Cycle 2 | Cycle 3 |
|---|---:|---:|---:|---:|
| Home | 784/143 | 783/141 | 783/141 | 779/140 |
| CÀ PHÊ rb-20834 | 779/140 | 783/138 | 783/138 | 783/138 |
| Mall rb-4191 | 783/138 | 796/141 | 796/141 | 795/140 |

## Findings

| ID | Sev | Status | Title | Repro (URL + seed + layout + input script) | Evidence | file:line hypothesis | Fix size | Owner | Known? |
|---|---|---|---|---|---|---|---|---|---|
| QA5-01 | S1 | CONFIRMED | Default boot fetches a module under js/v2 | /index.html?quality=lite&qa=1&aq=0&timefreeze=1&time=10:00&weather=clear&server=off; seed 314159; PC 1280x720; fresh browser, navigate, choose Nam, enter solo, inspect Resource Timing and requests | default-gate/fresh-pair.json, g0b-off/boot_smoke.json, world/legacy-pc-10-r1.json | js/interior/index.js:2 and js/home.js:11 statically import js/v2/registry.js; the guarded dynamic import at js/main.js:918 cannot prevent those module-graph fetches | M | free | known: docs/I1c_REPORT.md:24 records the same static registry reachability |

### QA5-01 detail

1. Two fresh Chromium browsers used the same URL, seed, viewport, and offline settings.
2. Expected by §3.1: no request under js/v2/, js/jobs4/, or content/v2/ when v2=1 is absent.
3. Actual in both browsers: /js/v2/registry.js appeared in Resource Timing with initiatorType script.
4. The completed default boot also entered solo with no v2 DOM or v2 phone app; the prohibited module fetch is sufficient for S1.
5. Suggested fix: move the registry dependency behind an off-safe guarded seam in legacy home/interior composition. No fix was applied.

## Known items checked

| Known item | Result | Evidence or limit |
|---|---|---|
| G0b resource-pressure default timeout | not reproduced | smoke boot entered with hpReadyMs=69146; legacy and v2 boots also reached the game |
| G0b V2GATE remains internal | not reproduced as a public leak; v2 was only added to explicit v2 URLs | smoke1 and g0b-off have no v2 UI; default module leak is QA5-01 |
| G3fFUFU ship portrait framing and floating plinth; G3b forklift framing | not reproduced as a new game finding; g3h stage had no assertion errors, and no real-GPU or owner frames were taken | stages/g3h/stage-summary.json; CPU stage evidence cannot close the deferred real-GPU polish |
| G3e welder polish | not reproduced in this sweep; the g3h stage captured tho_han without a browser error, but this does not close the blocked polish item | stages/g3h/portrait-tho_han.png |
| G4e food gauge wrapping and nem_cua_be dispose race | gauge wording is present in the known harness failure: g4e reported gauge vertical clipping: Khô; no new finding is raised. The nem_cua_be race was not exercised because G4f input was unavailable | stages/g4e/browser.json, stages/g4f-preflight/command.log |
| G8c lamp shade | not checked; no shop4 interior was mounted in the blocked production path | world/v2-portrait-10-r3.json |
| G7FFUFU light-switch hint | not reproduced; the v2 home portrait showed the hint and disabled far-state toggle | world/v2-portrait-10-r3-home-light.png |
| Shop4 portrait lookAt (H4) | not checked; the shop4 phone app opened, but no shop4 interior was mounted because the real Jobs4/controller path was unavailable | world/v2-portrait-10-r3.json |

## Console hygiene and deduplicated limits

The smoke, legacy PC, v2 portrait r3, G0b browser loads, G3h, and G6 completed sessions recorded zero pageerror, console.error, failed same-origin request, and final GLB errors. First non-browser or harness failures were:

- g0b-off diagnostic: audit/herokit_keep_v1.json is absent from this archive; the diagnostic marks expectedFixtureOnly=true.
- g0b-on: the historical smoke assertion stopped at Pending screen changed: jobs4 after the app became available.
- v2 portrait r1: rotateHint intercepted the appearance click. The revised r3 driver dismissed rotateDismiss and completed the app sweep.
- G4f: required D5 attachment files are absent.
- G5d: /work/base/tools/diag.mjs is absent; its world traffic snapshot itself had wrongSide=0, offRoad=0, wrongWay=0, walkInBuilding=0, walkOnRoad=0, overlap=0, outside=0.
- G6: the final box helper timed out waiting for __hp after the stage sessions; a later touch call saw a closed page. Its 12 recorded sessions and 18 layout records remained valid.
- G4e: the stage assertion stopped after the first ca_phe capture at gauge vertical clipping: Khô; this is retained as known/harness evidence, not a separate game finding.

CPU SwiftShader frame times, FPS, draw calls, and memory timing are not performance evidence. Lite assets limit visual coverage. server=off leaves online authority, server settlement, and reconnect untested. Stage harnesses are isolated compositions and do not prove real phone wiring. No real-GPU shots or owner frames were taken. v2 remains internal.

## Commands and exit codes

| Command | Exit | Evidence |
|---|---:|---|
| node /opt/box/game-shot.mjs --name qa5-smoke1 --path "/index.html?quality=lite&timefreeze=1&time=10:00&weather=clear&server=off" --shots 1 --w 640 --h 360 | 0 | smoke1/qa5-smoke1/summary.json |
| node tools/qa/g0b_boot_smoke.mjs ... off | 1 (browser passed; expected fixture diagnostic failed) | g0b-off/boot_smoke.json |
| node tools/qa/g0b_boot_smoke.mjs ... on | 1 (stale jobs4 pending assertion) | g0b-on/boot_smoke.json |
| node /work/qa/world.mjs legacy pc 10 1 | 0 | legacy-pc10/command.json |
| node /work/qa/service.mjs 1 | 1 | service-r1/command.json |
| node /work/qa/service.mjs 2 | 1 | service-r2/command.json |
| node tools/qa/g3h_shots.mjs --root /work/repo --out /work/evidence/qa5/stages/g3h | 0 | g3h/command.json |
| node tools/qa/g6_shots.mjs --jobs musician,photo,guide,mechanic,market,fishing --out /work/evidence/qa5/stages/g6 | 1 (final helper gate) | g6/command.json |
| node tools/qa/g4f_shots.mjs --out /work/evidence/qa5/stages/g4f --helper /opt/box/game-shot.mjs | 1 (missing attachment) | g4f-preflight/command.json |
| node tools/qa/g5d_shots.mjs --out /work/evidence/qa5/stages/g5d | 1 (missing /work/base/tools/diag.mjs) | g5d/command.json |
| node tools/qa/g6f_boot_smoke.mjs --out /work/evidence/qa5/stages/g6f | 1 (missing /work/base-g6f/tools/diag.mjs) | g6f-preflight/command.json |
| node tools/qa/g4e_shots.mjs --out /work/evidence/qa5/stages/g4e ... | 1 (harness gauge assertion) | g4e/command.json |
| node /work/qa/world.mjs v2 portrait 10 1 | 1 (rotateHint driver failure) | v2-portrait/command.json |
| node /work/qa/world.mjs v2 portrait 10 3 | 0 | v2-portrait-r3/command.json |
| node /work/qa/default-gate.mjs, first attempt before static server was ready | 1 | commands.jsonl; rerun below replaced its command.json |
| node /work/qa/default-gate.mjs, rerun with the static server | 0; confirmed=true, two fresh browsers | default-gate/fresh-pair.json |
| node --check /work/qa/common.mjs /work/qa/world.mjs /work/qa/service.mjs /work/qa/default-gate.mjs; python3 -m py_compile /work/qa/run.py | 0 | helper sources copied below |
| git diff noibo --name-only before final commit | 0; exactly docs/qa/QA5_REPORT.md | repository state |

Helper sources used by custom probes were copied to /work/evidence/qa5/scripts/common.mjs, world.mjs, service.mjs, run.py, and default-gate.mjs after the final world-driver change. No helper or asset was copied into the repository.

STATUS: NO-GO: coverage below 80 percent because legacy portrait/night, food, transport, and the fully wired real-world v2 shift cells were skipped or blocked
