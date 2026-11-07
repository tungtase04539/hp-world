# QA1 — traffic and pedestrians in the core world

Report-only sweep, 2026-11-07. Two new browser observations are CONFIRMED; one CPU acceptance-gate excess needs triage. No game repair was applied.

## Run identity

- Archive base: `3c5f26801aaeeef680ff1ffe8cd3c894b1431206`; local `noibo` tag points to this root. The archive has no historical `noibo` ancestry, so the task's original `14c5a5b5` cannot be independently resolved here.
- Started 07:50 UTC; browser checks ended 08:57:39 UTC. Report finalized at 09:08:37 UTC; total wall time 78.62 minutes. First partial report committed at T+10 (`f62fbf2`), with another checkpoint `b73bc11`.
- Chromium package `/opt/box/chromium.version`: `156.0.8078.73-1~deb12u1`; browser reports `156.0.8078.73`; executable `/usr/bin/chromium`.
- Launcher: unmodified `tools/qa/launch.mjs::openGame`, `software:true`, seed **314159**, 640×360, **DPR 1**, blocked service workers, `--no-sandbox --disable-dev-shm-usage`. No fallback launcher was needed. Smoke used `/opt/box/game-shot.mjs`.
- **10 fresh browser boots**: smoke 1, stock diag 2, T1 day 1, spawn repeat 1, T1 night 1, interactions 1, T0 day 1, rider recheck 1, active crossings 1. Browsers ran sequentially and closed in `finally`.
- GPU on all measured observation boots: `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)`. T1 was verified as `__hp.tier=1`; the no-quality cross-check verified tier 0.
- All evidence paths below are relative to **`/work/evidence/qa1/`**. Raw logs, samples, PNGs, source hashes and final helper sources are retained there; helpers ran from `/work/qa/`.
- All five REQUIRES passed (`requires.json`). Traffic SHA256 `ed9f3721d72cc9392c623c6d5ca54a4331a43435fb9df9cd8c4cc9a6e59ffcb0` matches CD12Rb's frozen traffic source. Primer, box instructions, KNOWLEDGE §8/newest traffic notes and CD12Ra/Rb/Rc/E1c open sections were read.

## Coverage

All six §3 groups ran. Counting the requested executions gives 26 units: water 1, diag 2, traffic suite 1, CPU tools 3, T1 poses 12, crossings 2, ride 1, T0 poses 3, hygiene 1. Conservatively discounting ride collision/lane-snap exposure and complete network hygiene for stock diag leaves **24/26 evaluable (92.3%)**. GO means the sweep ran, not that its findings passed acceptance.

| §3 item | Result | Evidence |
|---|---|---|
| 1: water BFS | done; exit 0, five destinations reachable | `waterbfs.log`, `water_debug.png` |
| 1: diag, two fresh boots | done; both exit 1 solely for missing committed herokit keep file; traffic payloads collected | `diag-1.log`, `diag-2.log`, `diag-comparison.json` |
| 1: Node traffic reference | done; 151 tests: 133 pass, 1 inherited fail, 11 skip, 6 TODO | `traffic-tests.log`, `traffic-test-names.json` |
| 2: jam metrics | done; 15 simulated minutes at each of three real-network centers, exit 1 for one D4 gate | `jam-metrics.json`, `jam-metrics.log`, `cpu-summary.json` |
| 2: wave metrics | done; exit 0, eight links above the absolute gate | `wave-metrics.json`, `wave-metrics.log` |
| 2: dead ends, plan only | done; exit 0, 54 degree-one nodes / 27 coverage bubbles; turnaround violations not measured in plan mode | `deadends-plan.json.gz`, `deadends-plan.log` |
| 3: T1 10:00, eight specified poses | done; 325 observed frames / 16.25 simulation s / 967.609 wall s, 16 world PNGs inspected | `t1-day/`, `browser-summary.json` |
| 3: T1 21:00, spawn/C2/C5/busy junction | done; 161 frames / 8.05 simulation s / 442.761 wall s, eight PNGs inspected; lamp channels/uniform checked | `t1-night/` |
| 3: wrong side/off-road/overlap/wrong-way/walk surfaces/heights/furniture | done within recorded windows; park clearance finding below; all other invariant alerts zero | per-pose JSONs and both PNGs; `parked-sat-repro.json` |
| 3: >60 simulated-second immobility with a free lane | browser verdict skipped: each window advances about 2 simulation s; CPU long-run stuck60 counter is zero | `browser-summary.json`, `cpu-summary.json` |
| 3: red entry, lights and near-view popping | done as bounded observations; zero agent-ID/frustum transitions; rider representation pop found; CPU red/conflicting-green counts zero | per-pose samples; `t1-recheck/cam_spawn.json`; night summaries |
| 4: two crossings from spawn | done, then two extra crossings to obtain approaching-traffic exposure; avoidance observed, no building/water push or JS error | `interactions/`, `active-crossings/`, `interaction-summary.json` |
| 4: first nearby rideable | mounted bicycle and drove 48.409 wall s; collisions/lane snapping inconclusive: only 0.531 m sampled travel and no AI within 12 m | `interactions/ride.png`, `interactions/summary.json` |
| 5: T0 10:00, three poses without quality | done; 120 frames / 5.965 simulation s / 321.043 wall s; six PNGs inspected | `t0-day/` |
| 6: console/request/GLB hygiene | done on eight instrumented boots; stock diag network/asset history blocked by its CLI interface and counted as a limit | `console-hygiene.json`, all boot summaries, `server.log` |

## Browser method and pose matrix

Actual observation URLs:

- Day T1: `http://127.0.0.1:8177/index.html?quality=lite&qa=1&aq=0&timefreeze=1&time=10&weather=clear`
- Night T1: `http://127.0.0.1:8177/index.html?quality=lite&qa=1&aq=0&timefreeze=1&time=21&weather=clear`
- Day T0: `http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&time=10&weather=clear`

Every matrix/repro uses seed 314159 and 640×360/DPR 1. Each pose calls `__hp.teleport(x,z,yaw,pitch,dist)`, settles 20.005–22.813 wall s, then observes at least 40 frames and 40 wall s. The observer samples `traffic.check()`/`stats()` at the first frame after each 5 s interval, plus beginning/end samples; CPU scheduling makes actual gaps longer. Two screenshots have a separate ≥10.004 s wait between first capture completion and second capture start. Exact `performance.now()` capture brackets and every sample are retained.

Fixed poses disable the public camera-occlusion adjustment to preserve the specified camera; interactions enable it. C2/C5 cameras come from `resolveRoute()` and override the route's default hour/weather with the task's 10:00/21:00 clear conditions. The chosen busy view is `tools/qa/views_std.json::pano_001_h270`. Population entries are maximum bikes+cars / walkers; `parkHit` is the maximum check counter, not unique collisions.

| Pose | Teleport x,z,yaw,pitch,dist | Day frames / wall s / sim s | Day population | Day parkHit | Night frames / wall s / sim s | Night parkHit |
|---|---|---:|---:|---:|---:|---:|
| cam_spawn | `0,60,0,.12,12` | 41 / 94.741 / 2.05 | 65+9 / 10 | 1 | 40 / 108.827 / 2.00 | 1 |
| street_s482 | `-165,482,0,.07,7` | 40 / 134.216 / 2.00 | 31+4 / 10 | 0 | — | — |
| junction_quanhoa | `-20,162,1.2,.09,9` | 41 / 125.725 / 2.05 | 62+8 / 10 | 0 | — | — |
| high_center | `-150,150,.6,.55,160` | 41 / 135.943 / 2.05 | 64+8 / 10 | 0 | — | — |
| lake | `-500,230,2.4,.45,120` | 40 / 125.283 / 2.00 | 43+5 / 10 | 2 | — | — |
| C2 — Phố Cầu Đất | `313,482,-2.2873380008913005,0,.1` | 40 / 98.462 / 2.00 | 49+7 / 10 | 1 | 41 / 110.884 / 2.05 | 1 |
| C5 — Phố Điện Biên Phủ | `492.25,-452.4,-1.5858186708363828,0,.1` | 41 / 99.601 / 2.05 | 45+6 / 10 | 2 | 40 / 90.161 / 2.00 | 1 |
| pano_001_h270 | `-211.7,114.1,-4.71238898038469,.02,.1` | 41 / 153.637 / 2.05 | 61+8 / 10 | 2 | 40 / 132.889 / 2.00 | 3 |

Each row has `t1-day/<pose>.json` and `<pose>-1.png`, `<pose>-2.png`; the four night rows have the same names under `t1-night/`. Day samples/pose: 16,21,22,22,21,19,18,22; night: 19,21,15,21. Full `stats()` objects, groups, checks, agent IDs and ground values are in those JSONs.

Across all 17 matrix/repro windows: **687 frames / 34.3149 simulation s / 1950.6635 observation wall s**. `wrongSide`, `offRoad`, `wrongWay`, `walkInBuilding`, `walkOnRoad`, moving-agent `overlap`, `outside`, `underwater` and recoveries were zero. All sampled rendered vehicle heights were surface+0.11 m; no >0.7 m surface-height outlier was found. No additional furniture clipping was identified in the pictures. The largest native vehicle stationary counter was 2.3812 s. These are sample/window bounds.

Per-frame near-frustum agent-ID monitoring found zero appearance/disappearance/dormancy events within 60 m. This does not check representation completeness: QA1-01 retains the same bike IDs while their riders appear. High-center/lake cameras are above the 60 m near-camera test volume, so that particular pop check has little exposure there. The first day helper did not serialize `controlRef`/red-entry events or camera matrices; the repeat/night/T0/recheck helpers added those fields. Their red-entry event lists are empty; day screenshots and CPU safety telemetry supply the other red-entry observations.

All nine sampled vehicle kinds retain head/tail lens channels 25–28 by day and night. `KIT_U.uNight` and `dayNight.night` are 0 at 10:00, 1 at 21:00; the shader applies these channels at `js/models_kit.js:1334`. The inspected night pairs show no additional missing-light case. Tiny/distant lamps and partially obscured views do not establish that every individual lens is visible.

### T0 comparison

| Pose | T1 population | T0 population | T0 frames / wall s / sim s | T0 parkHit |
|---|---:|---:|---:|---:|
| cam_spawn | 65+9 / 10 | 65+9 / 6 | 40 / 92.451 / 1.9649 | 0 |
| C2 | 49+7 / 10 | 49+7 / 6 | 40 / 98.541 / 2.0000 | 1 |
| pano_001_h270 | 61+8 / 10 | 61+8 / 6 | 40 / 130.050 / 2.0000 | 1 |

The six-walker T0 budget differs from T1's ten as expected. No T0-only defect was identified. The three-view T0 route and eight-view T1 route have different intervening histories; parkHit differences are observations, not an isolated causal A/B claim. No quality parameter or qaTier override was used for T0; its verified tier0 selects the lite asset policy.

## Findings

| ID | Sev | Status | Title | Repro (URL + seed + viewport + pose/steps) | Evidence | file:line hypothesis | Fix size | Owner | Known? |
|---|---|---|---|---|---|---|---|---|---|
| QA1-01 | S2 | CONFIRMED | Moving foreground scooter is bare before its rider appears | `http://127.0.0.1:8177/index.html?quality=lite&qa=1&aq=0&timefreeze=1&time=10&weather=clear`; seed 314159; 640×360/DPR1; tier1, GPU above; teleport `(0,60,0,.12,12)`, settle 20 s, compare early pair; fresh boots `t1-repeat` and `t1-recheck` | Both `cam_spawn-1.png`/`-2.png` pairs and rider crops under those two directories; recheck JSON `riderFrames` | `js/npc4.js:569` selects skinned/bare-bike mode before readiness; `:648` returns with neither model nor fallback, while `js/traffic.js:1170` draws the bare bike | M | free | new |
| QA1-02 | S3 | CONFIRMED | Moving bike intersects parked-car clearance OBB | Same full day URL: `http://127.0.0.1:8177/index.html?quality=lite&qa=1&aq=0&timefreeze=1&time=10&weather=clear`; seed 314159; 640×360/DPR1; tier1, GPU above; teleport `(0,60,0,.12,12)`, observe frame 10; fresh `t1-day` and `t1-repeat` | Both spawn JSONs; `parked-obb.json`, `parked-sat-repro.json`; context PNGs, contact is outside near view | `js/traffic.js:1064` approaches parked lateral clearance at a bounded rate while forward motion continues; `:1357` detects the remaining overlap | S | free | new |
| QA1-03 | S3 | seen-once | CPU D4 green-hold gate exceeds 40% at J(220,401), approach −39.3° | Node-only: URL/viewport/DPR/GPU N/A; T1, seed314159; real-network center `(260,450)`, 15 simulation min; exact jam command below. No matching browser reproduction claimed | `jam-metrics.json` → last center / J(220,401) / approach−39.3; `cpu-summary.json` | `js/traffic_control.js:543` pedestrian holds and `:547` exit-full holds explain most recorded time; need blocker provenance before calling either wrong. Gate is `tools/qa/traffic_jam_metrics.mjs:428` | M | free | new |

### QA1-01

1. Open the full day URL in a fresh seeded browser, choose male, enter solo, teleport to spawn, settle 20 wall s, capture two views with a 10 s gap.
2. Expected: a moving nearby road bike includes a rider. Actual: the red scooter is visibly empty in both fresh first images; an orange-clothed rider appears in both second images.
3. Recheck bike ID32 is skinned, non-far and inside the frustum at 13.11–13.63 m during frames 1–8; neither `rider:32:mesh` nor fallback group exists. It moves at 6.58–8.93 m/s; frame9 has the visible mesh. IDs7/8/41 also have initial missing representations.
4. After settling, missing riders remain at frames5–9 (at least one of the four IDs). ID32 is absent at `performance.now()` 151.702–156.757 s, sim0.25–0.40 s, then present at159.472 s, sim0.45 s. This is an observed interval, not a load-time performance finding.
5. Recheck screenshot brackets: first frames6–11 / perf152.211–167.578 s; second15–20 / perf177.642–186.997 s. The repeat brackets are frames5–11 then14–18; screenshot capture is not assigned an invented exact frame.
6. Evidence: `t1-repeat/rider-crop-{1,2}.png`, `t1-recheck/rider-crop-{1,2}.png` (nearest-neighbor crops only), original PNGs and recheck rendered-frame trace. No failed model request accompanied this.
7. Suggested fix, not applied: coordinate rider-source readiness with bare-bike selection while preserving the existing Meshy family policy; do not mark a rider as represented before a usable rider exists.

### QA1-02

1. Use the full day URL/seed/pose in the table and inspect frame10 in both fresh spawn JSONs: `parkHit=1`, example `[-164,103]`, the same underbone ID24.
2. Expected: clearance from the parked body. Actual agent position `(-163.8642379904,103.2988264258)`, v9.79764445 m/s; parked car `(-166.9123134695,102.5930375635)`, heading−1.371210499, length4.6 m, half-width1.08 m.
3. Independent SAT on rendered x/z and bike half-length1.05/half-width0.48 gives minimum overlap margin **0.259727 m**, still intersecting with 0.05 m tolerance, identically in both boots. Source extents: `js/traffic_rules.js:86` and `:91`.
4. First boot lacks serialized rendered heading; the second proves rendered and simulation headings agree to about1e−15 rad at the identical saved pose. `scripts/parked_sat.py` preserves this assumption.
5. This is a clearance-OBB intersection, not proof of exact mesh-triangle penetration. It is about172 m from the spawn camera, outside the required 60 m near view; no screenshot is presented as a close contact image.
6. Other poses have parkHit maxima1–3; they are not counted as independently confirmed findings. Suggested fix: investigate forward clearance while lateral parked avoidance converges; no code applied.

### QA1-03

1. Run the jam command below on the unchanged real road network; its own output is `acceptance.pass=false`, `D4 J(220,401)/-39.3: held >40%`.
2. Recorded green T447 s, held181.8 s plus still-not-held0.8 s: **40.85%** against a40% limit. Queue max16; approach crossed116 vehicles.
3. Held flags: ped83.8 s, exitFull80.5 s, conflict10.5 s, forcedGap4.5 s, red2.5 s. These explain waiting categories and do not prove an available lane or an incorrect hold.
4. No second fresh browser reproduced this 15-minute aggregate; keep `seen-once`, S3. This is a tool-gate finding for triage, not a third established game defect; a relationship to known P0-3 cannot be established here.
5. Suggested next diagnostic: attribute held intervals to actual pedestrian/exit blockers before proposing a controller change. No exclusion, retirement, timer or controller behavior was changed.

## Baseline and CPU results

`waterbfs` reached Cửa sông Cấm, Bến Nghiêng Đồ Sơn, Hòn Dấu, Bến Cát Bà and Vịnh Lan Hạ. Its generated PNG was moved out to evidence; no generated repo file is included.

Both stock `diag` boots printed exactly the following problem (full lines retained in each log):

```text
VẤN ĐỀ:
herokit: không đọc được tệp keep audit/herokit_keep_v1.json (keep phải là tệp cam kết trong audit/): Command failed: git show HEAD:audit/herokit_keep_v1.json
fatal: path 'audit/herokit_keep_v1.json' does not exist in 'HEAD'
 → chạy: node tools/gen_herokit.mjs audit/pano_read_v1 audit/fp_plan.json
```

This missing audit is primer-known; the suggested generation command was not run. In each run `check()` returned vehicles74, walkers10; wrongSide/offRoad/wrongWay/walkInBuilding/walkOnRoad/overlap/outside/parkHit/underwater all0, examples[]. `stats()` returned bikes65, cars9, walkers10, honk0, recovered0. Groups in both: scooter24, underbone30, bigscooter11; sedan2, hatch2, suv1, mpv0, van1, truck3; walk_ped10; all skin/far groups0. Full objects are in `diag-comparison.json`.

Raw stats differences were `near=.4443379772` vs `.4455320480` and `ms=.583` vs `4.31`; census/check counters matched. These are determinism/timing notes, with no performance inference. The unmodified diag CLI uses1280×720/DPR1, no browser RNG seed, and no blocked-SW option. It used the full day URL via `HPW_QA_EXTRA`; traffic itself has its native fixed PRNG. No diag screenshot was taken. These exceptions are disclosed rather than relabeled as the seeded 640×360 matrix.

The traffic suite's single failure is `E3 scope: export and road-index contracts remain local`, at `tests/net/traffic_cd12c_mapdata_scope.test.mjs:12` (buildingsFileSHA256 differs from the inherited pin). It is the same pre-existing failure named by `docs/CD12Rc_REPORT.md:113`, not missing ENV and not a new QA1 finding. All133 pass names, the failure, eleven skip names/reasons and six TODO names/reasons are recorded verbatim in `traffic-test-names.json`. Skips comprise seven rejected E2 repairs, one CD12Rb NO_CANDIDATE heading hypothesis, one CD12Rc missing-prior integration case and two rejected E1b repairs; TODOs are six reverted E3 road/ref42 assertions. `tests/helpers/env_gate.mjs` was checked; no missing-ENV failure was promoted into a defect. TODO checkmarks are counted as TODO, not pass.

CPU tools were read before running and finished within about1.5 minutes wall time overall. They use the real road graph with flat CPU test surfaces, no rendered parked props or browser NPC models. This bounds their geometry/visual evidence.

| Tool / center | Own result | Safety / violation counts |
|---|---|---|
| Jam `(-5,72)`, 15 min, 18000 steps | overall gate fails only at the third center; max light wait79.2 s | overlap0, wrong-way0, red-entry0, conflicting-green0, >60 s stationary episodes0, box episodes≥10 s0, recoveries0 |
| Jam `(150,-455)`, 15 min, 18000 steps | max light wait56.9 s | same zero safety counts |
| Jam `(260,450)`, 15 min, 18000 steps | D4 fail in QA1-03; max light wait109 s | same zero safety counts |
| Wave, eight links | exit0; mean0.5786257862, minimum direction0.3870967742, absolute gate≥0.25 | no direction violates the absolute gate; historical baseline/improvement are null |
| Dead-end plan | exit0; 54 degree-one nodes, 27 bubbles at coverage radius180 m | no turnaround-violation result: full30-minute-per-bubble mode deliberately not run |

Light-wait duration includes creeping/progress and is not an unmoving/free-lane episode. No historical wave improvement is claimed without its absent baseline.

## Player interactions

All interactions use the full day URL, seed314159, 640×360/DPR1, T1 and the GPU above. Each fresh interaction boot starts at `(0,60,0,.12,12)`. Public teleport advances across the real signalized arm in ≤2 m steps: `(cx-dz*lateral, cz+dx*lateral, .8,.12,10)`, lateral from `-(hw+1.2)` to `+(hw+1.2)`; extra runs pause18 wall s halfway. Arm directions, exact targets, player positions and nearby-agent samples are stored.

| Walk | Crossing center / junction | Steps | Frames / wall s / sim s | Result |
|---|---|---:|---:|---|
| opera_south_arm | `(-33.1195355,93.1034838)` / `(-35,79)` | 9 | 7 / 26.151 / .35 | no AI within20 m: yielding inconclusive; displacement0 |
| quanhoa_east_arm | `(-1.0874191,159.0408887)` / `(-20,162)` | 8 | 5 / 18.717 / .25 | no AI within20 m: yielding inconclusive; max displacement.165 m |
| extra opera_NE | `(-16.1167151,63.5500396)` / `(-35,79)` | 10 | 11 / 42.465 / .55 | IDs7/8/32/41 approach; player-avoid target max1.48886 m, actual max.32943 m; displacement0 |
| extra Opera west junction east arm | `(-198.8304914,113.4416374)` / `(-211,116)` | 8 | 9 / 38.660 / .45 | IDs24/60 nearby; target max.64743 m, actual max.27 m; max displacement.165 m |

No blocked-footprint sample, ground departure (ground2 m), water push or JS error occurred. The extra runs demonstrate player avoidance and some speed changes, but their short simulation spans cannot certify a full stop-and-yield cycle for every vehicle. Evidence: `interaction-summary.json`, per-step/frame traces, four named crossing PNGs, all inspected.

The closest rideable was bicycle index3 at `(-6.33900892,2,74.49015461)`, heading3.39079633. Teleport alongside, pressE, then W30 s, W+D6 s, S12 s. E mounted successfully (`E — Xuống xe đạp`); 16 samples span20 frames/about1 simulation s, peak recorded speed.98605 m/s and sampled travel.53114 m over48.409 wall s. No AI was within12 m, so traffic collisions/lane snapping remain inconclusive. With camera occlusion enabled, player/camera footprint-blocked samples were zero and the inspected `interactions/ride.png` showed no camera intrusion at this location.

## Known items checked

| Known item | Result in QA1 | Evidence / limit |
|---|---|---|
| CD12Rb P0-4 waiting-pedestrian display, NO_CANDIDATE / owner decision pending | not reproduced as a sustained visible waiting-display episode at these poses; not counted new and no approach attempted | inspected day/night pairs; no retirement object in matrix samples; about2 simulation s/pose cannot reproduce the historical long episodes |
| E1c impossible-window retirement after min(C,60) | no disappearance attributed to retirement in these windows; no sampled agent had a retire object; remains known | per-pose JSONs and zero near-frustum ID transitions; E1c rule at `js/traffic.js:811`, prior report retains its visible-disappearance/in-view records |
| CD12Ra P0-2 b25/b10, T1b22 | exact historical sites/harness seeds not covered; no new reproduction claim | fixed core matrix and CPU centers differ; source/runtime preserved |
| CD12Rb/Rc P0-3 pedestrian exclusion | remains known; QA1-03 records ped holds but does not isolate an exclusion defect | jam blocker categories; no candidate/fix |
| M2 Phố Ga `(684,13)` | listed by dead-end enumeration only; historical timeout not tested | plan includes node489; plan does not simulate the85 s case |
| M4 bridge lamp `(-487,-481)` | skipped: exact bridge geometry pose is outside this matrix | no owner/real-GPU frame requested or run |
| T3b7/b9 road data, Rc ref42 | T3 not run; inherited scope fail/skip/TODO recorded, no repair claim | traffic test logs and CD12Rc known failure |

These checks do not close, supersede or copy any existing defect into another work item. No known P0-4/retirement finding is counted among the two new confirmed observations.

## Console and asset hygiene

`console-hygiene.json` deduplicates all eight instrumented boots: **0 pageerror, 0 console.error, 0 HTTP error, 0 final failed GLB**, and zero same-origin JS/GLB failures in the seven seeded boots. One smoke request was canceled: `fetch http://127.0.0.1:45725/assets_lite/N1_Nam.glb net::ERR_ABORTED`, first URL `http://127.0.0.1:45725/index.html?quality=lite&timefreeze=1&time=10&weather=clear&qa=1`, pose boot/default spawn, seed unset, 640×360/DPR1, tier1/GPU above. It was retried successfully; smoke's own `sameOriginFailed.glb=[]`, `assetFetch.failedCount=0`, pass=true. It is recorded as a transient cancellation, not silently removed or called a new confirmed defect.

Stock diag has no page/console error in either output, but its unmodified CLI does not retain the requestfailed/assetFetchLog history. Server HTTP logs alone cannot prove every cancellation or failed last load; complete all-ten-boot network hygiene is therefore not claimed. No forced qaTier≥2 or missing-full-asset exception was used. Smoke had its own auto-port server before the single port8177 server; they did not overlap.

## Commands and exits

All commands ran from `/work/repo`; timeout wrappers are included. `commands.jsonl` retains start times, wall duration, exact argument vectors and log paths. For stock diag, `HPW_QA_EXTRA='&aq=0&timefreeze=1&time=10&weather=clear'` was set; CPU jam/dead-end runs used `HP_TIER=1`. No install, push, release or game-tool edit was performed.

| Command | Exit / result |
|---|---|
| `git tag noibo $(git rev-list --max-parents=0 HEAD)` | 0; local archive-root tag |
| `node /opt/box/game-shot.mjs --name smoke --path '/index.html?quality=lite&timefreeze=1&time=10&weather=clear' --shots 1` | 0; first attempt succeeded, no second smoke needed |
| `node tools/waterbfs.mjs` | 0 |
| `timeout 900s node tools/diag.mjs --port 8177 --quality lite --software` (twice) | 1 / 1; identical missing-herokit problem |
| `timeout 1200s node --import ./tests/net/register.mjs --test --test-concurrency=1 'tests/net/traffic*.test.mjs'` | 1; 133 pass / 1 known fail / 11 skip / 6 TODO |
| `timeout 1200s node --import ./tests/net/register.mjs tools/qa/traffic_jam_metrics.mjs --minutes 15 --centers '-5,72;150,-455;260,450' --seed 314159 --instr --assert --out /work/evidence/qa1/jam-metrics.json` | 1; one D4 failure, retained |
| `timeout 120s node --import ./tests/net/register.mjs tools/qa/traffic_wave_metrics.mjs --out /work/evidence/qa1/wave-metrics.json` | 0 |
| `timeout 120s node --import ./tests/net/register.mjs tools/qa/traffic_deadends.mjs /work/repo /work/evidence/qa1/deadends-plan.json.gz plan` | 0; plan only |
| `node --import ./tests/net/register.mjs /work/qa/crossing_plan.mjs` | first1 (helper selected an unsupported shape); corrected0, both logs retained |
| `timeout 3000s node /work/qa/sweep.mjs t1-day` | wrapper143; Node child survived, completed8/8 and `summary.pass=true`; child OS exit unobserved (`t1-day-wrapper.json`) |
| `QA1_VIEWS=cam_spawn timeout 700s node /work/qa/sweep.mjs t1-repeat` | 0 |
| `timeout 1800s node /work/qa/sweep.mjs t1-night` | 0 |
| `timeout 900s node /work/qa/interactions.mjs` | 0 |
| `timeout 1200s node /work/qa/sweep.mjs t0-day` | 0 |
| `QA1_VIEWS=cam_spawn QA1_RIDERS=1 timeout 700s node /work/qa/sweep.mjs t1-recheck` | 0 |
| `timeout 600s node /work/qa/active_crossings.mjs` | 0 |
| `python3 /work/qa/analyze.py` | 0; preliminary saved-sample analysis |
| `python3 /work/qa/aggregate.py` | final0; prior helper-only missing-field/schema errors corrected; raw browser data retained |
| `python3 /work/qa/parked_sat.py` | 0; two independent saved-pose SAT calculations |
| `python3 /work/qa/interaction_summary.py` | 0 |
| `python3 /work/qa/hygiene.py` | final0; first1 because smoke summary and browser log have different shapes, corrected in helper |
| `python3 /work/qa/crop_png.py <original> <crop> 0 170 270 250 3` (four images) | 0 each; nearest-neighbor derivation only |
| `python3 -m http.server 8177 --bind 127.0.0.1` | served all non-smoke browser probes; background OS exit unobserved; stopped by SIGTERM |
| `kill -TERM 1031` | 0; owned server stopped after checks (`server-shutdown.json`) |
| `python3 /work/qa/finalize.py` | 0; 57 source/scope/report/evidence checks passed (`report-validation.json`) |
| `git diff --check` | 0 after final report cleanup |

The repo's launcher and CPU tools ran unchanged. Jam `--instr` is the tool's documented scratch-copy instrumentation outside the repo, not a production edit. `scripts/sweep_v1.mjs` preserves the original day observer, `scripts/sweep_matrix.mjs` the matrix/repeat observer, and `scripts/sweep.mjs` the final observer with optional rendered-rider tracing. Final helper sources are copied under `scripts/`; analysis helper errors do not count as game exceptions.

## Limits and delivery

SwiftShader provides functional evidence only. No FPS, frame-time, draw-call or performance defect is asserted. `timefreeze` freezes the sun/time of day; traffic signal/retirement clocks use Date.now-derived `trafficNow()` while movement is frame-stepped with a50 ms cap. Wall seconds, native stationary counters and integrated simulation seconds are distinct. A fixed Math.random seed does not freeze asynchronous asset readiness or real-time signal phase.

Only lite assets were available. Day/night pictures and ground/OBB checks do not replace exact mesh collision tests or real-GPU visibility review. The coach banner covers part of the upper-middle image; the foreground rider evidence remains visible. Small simulation spans limit >60 s stall/retirement/yield conclusions. No owner frames, real-GPU shots, fix round or FOLLOWUP file were created.

Repository delivery is only `docs/qa/QA1_REPORT.md`; source/assets/tools/tests are unchanged. Evidence and provenance remain outside the repository, below the250 MB allowance. The final scope and evidence manifest are in `final-scope.json` and `manifest.json`.

STATUS: GO
