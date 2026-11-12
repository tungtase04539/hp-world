# NX221 — T1 CPU frame-cost hotspots on macOS

DEFAULT has all 6 poses × 3 fresh boots measured on native Metal. DIETS_ON: MEASURED. 36 raw profiles, 0 page errors, 0 console errors, 0 external requests attempted/blocked. This is measurement tooling and evidence; product code is unchanged. No owner performance approval is claimed.

The largest stable repo function is store.js copy at 13.387% median share (DEFAULT/day_cam_street_low). The stats harness's subsystem gather itself reaches 6.936% (DEFAULT/day_cam_street_low), so that observer cost must remain visible. All six CPU-frame p50 diet deltas are within noise under the documented spread rule.

## Host, source and fixture

- Label: **Apple M5 + 4x CPU throttle, not a phone**. Observed CPU/GPU: Apple M5 Ultra; ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version).
- Native darwin/arm64; Node v24.22.2; Chrome 157.0.8103.51; viewport 1280×720, DPR 1; headed and foreground. Display preflight: unlocked=true, awake=true.
- Pinned base / measured product source SHA: `f0f47516e1ff2abe7b1259c07a04af97edda6f7e`. No stale local branch ref was used as a diff target. Current job branch: `mac/NX221`.
- Evidence OUT: `/Users/macstudio/hp-world-work/jobs-out/NX221`; raw gzip profiles are under `prof/raw/` and never enter the commit.
- Asset SHA: `0120be106238e95d8db230ce960061a1defa15ec`; local commit + assets-storage ancestry checked, per-SHA cache under OUT, no fetch or payload substitution.
- Capture: 2026-11-12T09:08:25.284Z to 2026-11-12T09:17:26.925Z. Each state has three separate sequential Chrome lifetimes; the A2 gpulock wrapper owns the lease for the entire run. `HPW_MAC_GPU_LEASE` was set; its value/owner identity was not read or copied.
- Real rAF settle ≥3 s for every pose; stats.start + split(true), CDP CPU rate 4, 200 µs sampling, requested 8 s, stats.window and per-frame stats sampled, rate restored to 1, stats stopped. Raw profile durations include CDP stop latency and are retained per row.

DEFAULT query: `?qa=1&gfx2=core&qaTier=1&qaProfile=T1&v2=1&server=off&timefreeze=1&weather=clear&traffic=off&aq=0`.

DIETS_ON query: `?qa=1&gfx2=core,diet&qaTier=1&qaProfile=T1&v2=1&server=off&timefreeze=1&weather=clear&traffic=off&aq=0&dietOnly=A&hz=lite2`.

Day time=0.55: cam_spawn, cam_street_low, game_1, game_3. Night time=0.88: cam_spawn, game_1. Poses come from viewsFor(root,'std'); only setupView's first placement evaluation was copied. No openBox, setupView, synthetic step, frame suppression or Gate B scene/tool was used. Existing solo/appearance and v2 onboarding controls were clicked. Quality was pinned for measurement.

## Activation proof

| State | Boot | TIER | diet on / QA | Class A meshes in → out | Horizon worker simplify rings |
| --- | --- | --- | --- | --- | --- |
| DEFAULT | 1 | 1 | false / false | off | [] |
| DEFAULT | 2 | 1 | false / false | off | [] |
| DEFAULT | 3 | 1 | false / false | off | [] |
| DIETS_ON | 1 | 1 | true / true | 3 → 1 | [1,2] |
| DIETS_ON | 2 | 1 | true / true | 3 → 1 | [1,2] |
| DIETS_ON | 3 | 1 | true / true | 3 → 1 | [1,2] |

Every measured DIETS_ON boot has diet.on=true, class A present, pending=false, no diet error, dietQA=true and an actual Worker.postMessage with simplify.rings=[1,2]. Build logs and full boot state are in JSON. A small observer records worker options without changing payloads. DEFAULT has diet off and no dietQA.

## Aggregation rules

Self time is the sampled leaf's timeDeltas/1000, merged by url:line:col:name. Only (idle) is removed from the denominator; (program), (garbage collector), native and unattributed samples remain. These are page-main-thread samples, not all browser processes, worker time or GPU execution time. Local-origin/query stripping and zero-to-one-based line conversion supply repo file:line.

A stable hotspot must have share ≥2% in **every** boot for its state/pose. Missing functions are excluded. Min/median/max shares, median self ms, and population CV (SD/mean of shares) are recorded; lists sort by median share. No pooled-profile threshold is used. Per-run metrics retain median and nearest-rank p95, while tables show median [min–max] across the three runs. Missing GPU measurements stay null/UNMEASURED.

For signed timestamp reversals, cumulative timestamps are stable-sorted and differenced. This preserves every sample and total elapsed time; it neither clamps nor adds time. Before-start/after-final inconsistencies still fail. Final capture normalization: 0 profile(s), 0 negative delta(s), total magnitude 0 µs. Details remain in each row and audit.json.

CPU path attribution is exclusive, first-match, over **all** self time, including functions below the stable threshold. Library render functions keep their own ownership; callers do not acquire their inclusive cost. X0b's scene subsystem split is a separate last-frame call/triangle census and provides no subsystem milliseconds. JSON stores median [min–max] of every split field for each state/pose.

| Group | Path rule (regex, first match) |
| --- | --- |
| three/render | `^(lib/&#124;.*(?:^&#124;/)three(?:[./-]&#124;$))` |
| kits | `^js/(?:gfx/(?:kits&#124;materials)/&#124;(?:models_kit&#124;herokit&#124;fabric&#124;buildings&#124;kits)(?:[./_]))` |
| street | `^js/(?:gfx/(?:street&#124;ground)/&#124;(?:street&#124;roads&#124;roadnet&#124;ground&#124;terrain&#124;landuse&#124;surfaces&#124;props)(?:[./_]))` |
| veg | `^js/(?:gfx/veg/&#124;(?:trees&#124;treemap&#124;vegetation&#124;flowerbeds&#124;parks&#124;grass)(?:[./_]))` |
| landmarks | `^js/(?:lm/&#124;gfx/landmarks/&#124;(?:landmarks&#124;bridge)(?:[./_]))` |
| traffic_npc_actors | `^js/(?:gfx/(?:traffic&#124;npc&#124;actors)/&#124;actors/&#124;npc80/&#124;(?:traffic&#124;npc&#124;npcs&#124;npc4&#124;actor&#124;player&#124;character&#124;animation&#124;n1&#124;n2)(?:[./_]))` |
| water_sky_hlod_cityx | `^js/(?:gfx/(?:water&#124;sky&#124;hlod&#124;cityx)/&#124;(?:water&#124;sky&#124;skymodel&#124;daynight&#124;weather&#124;horizon&#124;cityx&#124;hlod)(?:[./_]))` |
| post_ui | `^js/(?:gfx/(?:post&#124;ui)/&#124;ui/&#124;ui3/&#124;phone/&#124;v2/phone/&#124;(?:post&#124;hud&#124;uikit&#124;ui&#124;phone)(?:[./_]))` |
| other | `.*` |

These seven game groups match budget.js SHARES; three/render and other complete the sample denominator. Unmapped orchestration/native/program/GC time stays other.

## Frame and CPU measurements

All cells are milliseconds, median [min–max] across boots; p50 and p95 are computed within each boot first.

stats.window does not expose CPU render p50. The runner reads the complete retained stats.sample sequence to derive consistent medians/p95 for all four duration metrics, and retains the original stats.window snapshot. Derived metrics begin at the first post-throttle sample boundary and include CDP profiling startup/stop overhead; they are not an exact timestamp crop of the CPU profile.

| State | Pose | CPU frame p50 | CPU frame p95 | CPU render p50 | CPU render p95 | Frame p50 | Frame p95 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| DEFAULT | day_cam_spawn | 47.75 [46.85–53.4] | 122.7 [122.3–149] | 21.1 [20.95–24.3] | 100.5 [98.4–108.7] | 50.1 [50.1–58.75] | 130.4 [119.6–159.5] |
| DEFAULT | day_cam_street_low | 43 [43–43.55] | 124.9 [117–126.7] | 17.2 [17.1–17.4] | 93.1 [92.2–97.8] | 49.2 [48.45–49.5] | 121.9 [121.4–131] |
| DEFAULT | day_game_1 | 43.1 [41.4–44.35] | 123.3 [67.1–127.5] | 17.1 [16.7–18.65] | 86.6 [26.3–101.9] | 48.5 [41.5–49.1] | 121.6 [119.9–129.4] |
| DEFAULT | day_game_3 | 43 [42.8–45.5] | 114.1 [66.5–126.5] | 18.2 [18–19.6] | 80.5 [32–100.5] | 49.2 [48.55–49.6] | 128.7 [111.6–128.8] |
| DEFAULT | night_cam_spawn | 48.2 [47.9–50.35] | 123.5 [122.9–139.2] | 22.2 [21.7–23.15] | 100.2 [95.1–110] | 50.6 [50.3–50.9] | 130.2 [130–148.4] |
| DEFAULT | night_game_1 | 41.1 [40.8–44.3] | 121.2 [59–127.7] | 16.3 [16–18.6] | 97.7 [28–100.4] | 41.9 [41.2–49.1] | 119.1 [110–119.9] |
| DIETS_ON | day_cam_spawn | 49.2 [47.9–51.3] | 130.4 [126.5–132] | 21 [20.4–23.85] | 99.8 [92.8–103] | 50.9 [50.3–58.5] | 138.4 [132–138.9] |
| DIETS_ON | day_cam_street_low | 42.1 [42–43.85] | 123.5 [120.3–124.9] | 16.1 [15.8–16.85] | 98 [95–98.9] | 41.8 [41.7–48.5] | 119 [118.5–128.1] |
| DIETS_ON | day_game_1 | 42.05 [41.75–42.2] | 65.8 [63.2–95.8] | 16.8 [16.3–17.1] | 30.6 [27.7–87.3] | 41.8 [41.7–48.2] | 118.2 [100.6–120.1] |
| DIETS_ON | day_game_3 | 42.15 [42–43.1] | 103.9 [64.5–124.9] | 17.45 [16.8–17.6] | 83.8 [30.5–92.2] | 48.7 [45–48.7] | 120.1 [118.1–121.3] |
| DIETS_ON | night_cam_spawn | 48.35 [48.1–53.2] | 133.3 [129.2–133.6] | 22.05 [21.9–24.1] | 102 [99.9–103.6] | 50.3 [50.2–59.15] | 139.8 [129.8–149.6] |
| DIETS_ON | night_game_1 | 41.7 [40.75–44.35] | 111.8 [61.6–122.4] | 16.85 [15.9–17.05] | 85.1 [28.8–99.6] | 48.8 [41.6–49.2] | 120.3 [111.1–120.9] |

## GPU, calls and triangles

GPU columns are milliseconds. Calls and triangles are per-frame p95, then median [min–max] across boots. Raw stats.window, GPU timer mode and sample counts are retained.

| State | Pose | GPU p50 | GPU p95 | Calls total p95 | Calls main p95 | Triangles total p95 |
| --- | --- | --- | --- | --- | --- | --- |
| DEFAULT | day_cam_spawn | 1.16 [1.16–1.163] | 1.201 [1.2–1.381] | 475 [473–476] | 473 [471–474] | 1,229,060 [1,228,242–1,230,909] |
| DEFAULT | day_cam_street_low | 0.998 [0.997–0.999] | 1.085 [1.025–1.1] | 326 [325–326] | 324 [323–324] | 1,169,869 [1,169,589–1,170,009] |
| DEFAULT | day_game_1 | 0.943 [0.938–0.948] | 0.982 [0.974–0.988] | 326 [325–328] | 324 [323–326] | 1,172,093 [1,171,813–1,172,771] |
| DEFAULT | day_game_3 | 0.85 [0.849–0.851] | 0.901 [0.899–0.994] | 363 [363–365] | 361 [361–363] | 1,159,206 [1,158,928–1,159,884] |
| DEFAULT | night_cam_spawn | 1.136 [1.129–1.148] | 1.229 [1.189–1.355] | 479 [478–480] | 477 [476–478] | 1,238,000 [1,237,182–1,239,031] |
| DEFAULT | night_game_1 | 0.92 [0.919–0.921] | 0.96 [0.953–1.101] | 327 [327–329] | 325 [325–327] | 1,176,895 [1,176,895–1,177,713] |
| DIETS_ON | day_cam_spawn | 1.171 [1.163–1.179] | 1.471 [1.206–1.501] | 474 [474–475] | 472 [472–473] | 1,223,957 [1,222,926–1,223,957] |
| DIETS_ON | day_cam_street_low | 0.976 [0.972–0.977] | 1.17 [1.065–1.21] | 327 [326–328] | 325 [324–326] | 1,123,693 [1,123,551–1,124,369] |
| DIETS_ON | day_game_1 | 0.931 [0.93–0.935] | 0.969 [0.964–0.971] | 327 [326–328] | 325 [324–326] | 1,152,169 [1,152,031–1,152,987] |
| DIETS_ON | day_game_3 | 0.846 [0.845–0.848] | 0.891 [0.881–1.152] | 364 [363–364] | 362 [361–362] | 1,147,080 [1,146,800–1,147,080] |
| DIETS_ON | night_cam_spawn | 1.152 [1.146–1.159] | 1.37 [1.313–1.438] | 480 [478–481] | 478 [476–479] | 1,232,759 [1,231,188–1,233,575] |
| DIETS_ON | night_game_1 | 0.912 [0.91–0.916] | 0.947 [0.946–1.191] | 328 [327–329] | 326 [325–327] | 1,157,111 [1,156,833–1,157,789] |

T1 budget reference (informational, p95): CPU frame 12 ms; CPU render 5 ms; GPU 13 ms; calls total 180; calls main 140; triangles total 1,000,000; target 60 fps. The full immutable T1 row and provisional shares are copied from js/gfx/budget.js in JSON. The Mac CPU/throttle result is not a phone measurement or a pass/fail verdict on game performance.

## Subsystem CPU shares

Percent of non-idle sampled main-thread self time, median [min–max] across boots. Rendering-library and unattributed shares are intentionally visible.

| State | Pose | three/render | kits | street | veg | landmarks | traffic_npc_actors | water_sky_hlod_cityx | post_ui | other |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| DEFAULT | day_cam_spawn | 31.071 [30.479–31.579] | 0.003 [0–0.008] | 0.638 [0.615–0.81] | 0.165 [0.149–0.181] | 0.07 [0.062–0.076] | 3.222 [2.823–3.223] | 0.629 [0.502–0.814] | 0.637 [0.54–0.742] | 63.693 [63.258–64.009] |
| DEFAULT | day_cam_street_low | 30.823 [30.162–31.685] | 0.01 [0.002–0.027] | 0.631 [0.502–0.845] | 0.173 [0.139–0.186] | 0.048 [0.018–0.08] | 2.625 [2.217–3.215] | 0.617 [0.602–0.66] | 0.641 [0.583–0.674] | 64.491 [63.727–64.618] |
| DEFAULT | day_game_1 | 30.81 [29.907–31.649] | 0.009 [0.003–0.009] | 0.619 [0.506–0.621] | 0.133 [0.128–0.225] | 0.033 [0.032–0.066] | 2.957 [2.057–3.293] | 0.758 [0.757–0.85] | 0.584 [0.58–0.591] | 64.669 [63.164–64.989] |
| DEFAULT | day_game_3 | 31.89 [30.536–32.679] | 0.02 [0.014–0.028] | 0.616 [0.538–0.647] | 0.18 [0.134–0.183] | 0.025 [0.009–0.032] | 3.035 [2.128–3.225] | 0.858 [0.807–0.862] | 0.567 [0.451–0.587] | 63.036 [62.849–64.063] |
| DEFAULT | night_cam_spawn | 35.151 [34.907–35.852] | 0.018 [0.001–0.019] | 0.782 [0.541–0.802] | 0.143 [0.113–0.29] | 0.043 [0.011–0.093] | 2.67 [2.576–3.666] | 0.657 [0.554–0.674] | 0.465 [0.465–0.488] | 59.451 [59.36–60.208] |
| DEFAULT | night_game_1 | 31.472 [30.485–31.735] | 0.003 [0–0.011] | 0.564 [0.539–0.685] | 0.135 [0.107–0.193] | 0.061 [0.026–0.079] | 3.738 [2.844–3.946] | 0.77 [0.707–0.805] | 0.637 [0.503–0.677] | 63.393 [62.206–63.68] |
| DIETS_ON | day_cam_spawn | 30.678 [30.131–30.73] | 0.011 [0.008–0.016] | 0.681 [0.61–0.7] | 0.15 [0.128–0.171] | 0.033 [0.026–0.096] | 2.826 [2.677–2.856] | 0.61 [0.461–0.737] | 0.539 [0.475–0.756] | 64.647 [64.03–65.217] |
| DIETS_ON | day_cam_street_low | 29.976 [29.837–29.992] | 0.022 [0.012–0.044] | 0.663 [0.647–0.696] | 0.156 [0.146–0.283] | 0.012 [0.003–0.05] | 3.047 [2.242–3.08] | 0.69 [0.605–0.731] | 0.726 [0.613–0.754] | 64.894 [64.655–65.421] |
| DIETS_ON | day_game_1 | 30.385 [29.653–30.46] | 0.014 [0.013–0.018] | 0.653 [0.501–0.739] | 0.143 [0.069–0.148] | 0.036 [0.022–0.054] | 3.234 [3.23–3.373] | 0.891 [0.599–0.951] | 0.492 [0.468–0.626] | 64.222 [64.144–64.861] |
| DIETS_ON | day_game_3 | 30.159 [29.713–31.738] | 0.006 [0.004–0.018] | 0.681 [0.672–0.706] | 0.133 [0.115–0.183] | 0.033 [0.011–0.044] | 2.819 [2.144–3.17] | 0.726 [0.725–0.762] | 0.678 [0.481–0.802] | 64.228 [63.878–65.37] |
| DIETS_ON | night_cam_spawn | 35.239 [34.093–35.36] | 0.008 [0–0.018] | 0.689 [0.578–0.788] | 0.19 [0.17–0.241] | 0.036 [0.021–0.04] | 3.309 [2.633–3.572] | 0.719 [0.633–0.805] | 0.571 [0.487–0.616] | 59.647 [59.44–60.098] |
| DIETS_ON | night_game_1 | 30.52 [29.187–30.959] | 0.011 [0–0.012] | 0.621 [0.596–0.684] | 0.109 [0.096–0.132] | 0.053 [0.009–0.064] | 3.844 [3.205–3.984] | 0.775 [0.581–0.823] | 0.57 [0.556–0.673] | 63.62 [62.932–65.385] |

## DEFAULT versus DIETS_ON

DIETS_ON minus DEFAULT; milliseconds of the per-run p50 metric, followed by paired run delta min–max. JSON also contains every p95/call/triangle delta, both state ranges and the conservative cross-run delta envelope. Run pairing is by boot index; states ran in blocks, so this is descriptive, not a controlled causal estimate. A median delta inside either state's observed min–max width is labelled **within noise**.

| Pose | CPU frame delta | CPU render delta | GPU delta | Frame delta |
| --- | --- | --- | --- | --- |
| day_cam_spawn | 1.45 [paired -5.5–4.45]; within noise | -0.1 [paired -3.9–2.9]; within noise | 0.011 [paired 0.003–0.02]; within noise | 0.8 [paired -8.45–8.4]; within noise |
| day_cam_street_low | -0.9 [paired -1–0.3]; within noise | -1.1 [paired -1.4–-0.55]; outside observed spread | -0.022 [paired -0.026–-0.02]; outside observed spread | -7.4 [paired -7.4–-1]; outside observed spread |
| day_game_1 | -1.05 [paired -2.6–0.65]; within noise | -0.3 [paired -2.35–0.1]; within noise | -0.012 [paired -0.017–-0.008]; outside observed spread | -6.7 [paired -7.3–6.7]; within noise |
| day_game_3 | -0.85 [paired -3.5–0.3]; within noise | -0.75 [paired -2.8–-0.4]; within noise | -0.003 [paired -0.005–-0.001]; outside observed spread | -0.5 [paired -4.6–0.15]; within noise |
| night_cam_spawn | 0.15 [paired -2.25–5.3]; within noise | -0.15 [paired -1.1–1.9]; within noise | 0.016 [paired 0.01–0.023]; within noise | -0.3 [paired -0.7–8.55]; within noise |
| night_game_1 | 0.6 [paired -0.05–0.6]; within noise | 0.55 [paired -1.55–0.85]; within noise | -0.008 [paired -0.012–-0.004]; outside observed spread | 6.9 [paired -0.3–7.6]; within noise |

## Ranked top 20 stable functions

Ranked unique function keys by their largest state/pose median share. Each row names the context supplying its values; all per-context lists remain in JSON. 10 unique stable functions qualified, so this table contains 10 rows (at most 20); no unstable function is added to fill it. Self ms is sampled time across one profile, not milliseconds per frame.

| Rank | State / pose | Function | Repo location | Share min / median / max (%) | Self ms median | CV |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | DIETS_ON / day_cam_spawn | (program) | native / no repo location | 23.461 / 24.062 / 24.606 | 2438.968 | 0.019 |
| 2 | DEFAULT / day_cam_street_low | copy | js/v2/solo/store.js:2 | 8.047 / 13.387 / 14.056 | 1213.605 | 0.227 |
| 3 | DEFAULT / day_cam_street_low | gather | js/gfx/subsys.js:34 | 6.535 / 6.936 / 7.23 | 628.82 | 0.041 |
| 4 | DIETS_ON / day_cam_street_low | projectObject | lib/three.module.js:17897 | 5.132 / 5.622 / 6.093 | 506.848 | 0.07 |
| 5 | DEFAULT / night_cam_spawn | WebGLRenderer.renderBufferDirect | lib/three.module.js:17233 | 3.695 / 4.239 / 4.639 | 386.598 | 0.092 |
| 6 | DIETS_ON / day_game_1 | refresh | js/v2/solo/store.js:36 | 4.021 / 4.214 / 4.342 | 383.258 | 0.032 |
| 7 | DEFAULT / day_cam_spawn | (anonymous) | js/v2/solo/store.js:16 | 3.77 / 4.085 / 4.119 | 406.278 | 0.039 |
| 8 | DEFAULT / night_cam_spawn | bindVertexArray | native / no repo location | 2.013 / 2.568 / 2.728 | 232.345 | 0.126 |
| 9 | DEFAULT / night_game_1 | animate | js/main.js:1158 | 2.189 / 2.348 / 2.527 | 213.022 | 0.059 |
| 10 | DIETS_ON / night_cam_spawn | multiplyMatrices | lib/three.core.js:10570 | 2.144 / 2.284 / 2.513 | 211.003 | 0.066 |

## Contract and Provides recheck

| Required source | Pattern | Result |
| --- | --- | --- |
| js/gfx/stats.js | `const KEYS=\['at','id','frameMs','cpuFrameMs','cpuRenderMs','gpuMs'` | PASS |
| js/gfx/stats.js | `split\(on\)\{splitEnabled=!!on` | PASS |
| js/gfx/subsys.js | `export function beginSplit\(scene,renderer\)` | PASS |
| js/gfx/perf_entry.js | `hp\.gfx\.stats=stats` | PASS |
| js/gfx/budget.js | `\[60,12,5,13,180,140,1e6,` | PASS |
| js/gfx/diet/flag.js | `export function dietOn\b` | PASS |
| js/gfx/diet/classes.js | `dietOnly` | PASS |
| tools/qa/gfx/diet_lib.mjs | `export function viewsFor\b` | PASS |
| tools/qa/gfx/diet_lib.mjs | `export async function setupView\b` | PASS |
| tools/qa/gfx/chrome_cdp.mjs | `export async function startCpuProfile\b` | PASS |
| tools/qa/views_std.json | `"id"\s*:\s*"cam_street_low"` | PASS |
| tools/qa/mac/frame_pacing.mjs | `if \(!launchArgs\.includes\('--use-angle=metal'\)\)` | PASS |
| tools/qa/gpulock.mjs | `export async function acquireGpu\(` | PASS |
| tools/qa/gpulock.mjs | `export function gpuChromeArgs\(` | PASS |
| tools/ci_brand_grep.mjs | `export function scanBrandText\b` | PASS |
| tools/ci_brand_grep.mjs | `export function brandHits\b` | PASS |
| tools/ci_brand_grep.mjs | `export function validateAllowlist\b` | PASS |
| tools/qa/mac/cpu_hotspots.mjs | `REQUIRES_NOT at pinned dispatch base` | PASS |

Dependency merge ancestry is present at the pinned base:

| Dependency | Ancestor merge |
| --- | --- |
| X0b | `4799cf586be7c7782ae3fa7d2f0424d43607a29a merge(X0b): bảng ngân sách đồ hoạ theo hồ sơ máy và bộ đánh giá into noibo` |
| NX174 | `7233e9b9b5bb8c72f06c7a283f2f4ffe73175974 merge(NX174): đơn giản hoá hull đường chân trời (T0 ring 0, T1 lite2) vào noibo` |
| NX178 | `de68bf217dd933462a3db2df69561ccf94d54f34 merge(NX178): diet lớp A gộp Lambert T1 + blockerCensus vào noibo` |
| MACT1 | `463b212f5bc91895c3710e77c5081f0ad416c148 merge(MACT1): báo cáo smoke làn Mac vào noibo` |

The four REQUIRES_LOG admission markers are trusted to depsd, as stated in the job contract. No final_gate.log exists in this worktree, so this job did not re-read the external admission log and did not synthesize markers. contracts.json records that boundary.

Every Provides regex is exercised by the new test: schema constant cpu-hotspots/1; exported selfTimes, repoLocation and stableHotspots; committed JSON schema cpu-hotspots/1. Behavioral checks cover exact 30/28/31%, dropped 3/1.5/4%, kept 2.5/2.2/2.1%, extrema/median/CV, duplicate node keys, idle exclusion, named program/GC, source locations, inert import, malformed input, timestamp reversal, run spread/noise and the complete native result matrix.

## Validation and commands

BASE was recorded as f0f47516e1ff2abe7b1259c07a04af97edda6f7e before edits. The test file was written first; base-red.tap exits 1 with ERR_MODULE_NOT_FOUND for cpu_hotspots.mjs, no skip/TODO/setup failure. The final regression evidence is final.tap. audit.mjs independently reconstructs every hotspot/group share from raw gzip profiles, validates the matrix/activation/metrics/deltas, hashes all raw files, then copies prof/cpu_hotspots_mac.json byte-for-byte into docs/gfx/cpu_hotspots_mac.json.

| Command / evidence | Exit / result |
| --- | --- |
| node "$OUT/dl.mjs" 300 node --test --test-reporter=tap tests/qa/nx221_cpu_hotspots.test.mjs (test first) | 1; base-red.tap: missing module, 0 skip/TODO |
| node "$OUT/dl.mjs" 5400 node tools/qa/gpulock.mjs run --timeout-sec 5400 -- node tools/qa/mac/cpu_hotspots.mjs --out "$OUT/prof" --runs 3 --seconds 8 | 0; profile.log, 36/36 profiles, 6/6 boots, 0 page/console/external-request errors |
| node "$OUT/dl.mjs" 120 node "$OUT/audit.mjs" | 0; audit.json: 36 raw profiles, 78 stable context rows, exact metric/share/delta reconstruction and SHA-256 manifest |
| node "$OUT/dl.mjs" 300 node --test --test-reporter=tap tests/qa/nx221_cpu_hotspots.test.mjs | 0; final.tap: 10 pass / 0 fail / 0 skip / 0 TODO |
| node "$OUT/dl.mjs" 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base f0f47516e1ff2abe7b1259c07a04af97edda6f7e --json --no-cache | 0; selector-plan.json: full=false, selected=45/1460 |
| node "$OUT/dl.mjs" 1900 node tools/qa/gpulock.mjs run --timeout-sec 1850 -- node "$OUT/dl.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base f0f47516e1ff2abe7b1259c07a04af97edda6f7e --run --no-cache | 1; selector-run.log: all failures reproduced as base/env; exact inner A3 command, lock retained for browser steps |
| node "$OUT/dl.mjs" 60 node --test --test-reporter=tap tests/e10_hermetic_census.test.mjs | 1; census-final.tap: 2 pass / 1 inherited failure, same census-base.tap; no NX221 flag |
| Local shared clone, checkout --detach f0f47516e1ff2abe7b1259c07a04af97edda6f7e; bounded exact-test replays with --import ./tests/net/register.mjs and --test-concurrency=1 (Pages without register) | base-env.json; NX86 4 fail, NX07 2 fail, NX75 2 pass/4 fail, Pages 2 fail; I1e named /proc failure retained before 120s process bound |
| node "$OUT/dl.mjs" 60 node "$OUT/brands.mjs" | 1; brands.json: one required OS hardware-model metadata hit; 0 tool/test/report findings, no allowlist edit |
| node "$OUT/dl.mjs" 60 node "$OUT/contracts.mjs" | 0; contracts.json: 17 source REQUIRES + dispatch REQUIRES_NOT, four ancestor merges; admission log trusted to depsd |
| git diff --check f0f47516e1ff2abe7b1259c07a04af97edda6f7e; scope and Provides audit | Final evidence: diff-check.txt, scope.json, diff-stat.txt, final.tap; only four WRITE_SET files |

Literal selector summary:

```text
TEST_SELECT pass=598 fail=14 files=45 ms=1689563 skip=10
```

Selector plan is full=false. The full suite was never run. Any browser-capable selector/base invocation is serialized under the gpulock wrapper. Tests use only preinstalled dependencies.

| Classification | Exact test / evidence |
| --- | --- |
| base/env | E10: Existing tests/npc5/nk1b.test.mjs host-path census entry on both revisions; census-base.tap, census-final.tap |
| base/env | NX86 (four): dlsym(RTLD_DEFAULT, prctl): symbol not found on Darwin; nx86-base.tap, selector-run.log |
| base/env | I1e (one): ENOENT scandir /proc on both revisions; bounded base process exits 124 after recording identical named failure; owned detached fixture was stopped; i1e-base.tap, fixture-cleanup.jsonl, selector-run.log |
| base/env | NX07 (two): NX75 supervisor requires Linux with readable /proc and prctl; unsupported platform darwin; nx07-base.tap, selector-run.log |
| base/env | NX75 (four): Same real migration 220 startup must be held assertion (35s); other three reject unsupported Darwin supervisor; nx75-base.tap, selector-run.log |
| base/env | Pages (two): Same 1,538 existing release source-context diagnostics in planBuild; the mock dry-run stops at that guard with exit 1 instead of the expected stub-login exit 2. No real deployment/auth command is used.; pages-base.tap, pages-diagnostic-comparison.json, selector-run.log |

The census flags no new NX221 file. Its inherited failure, if listed above, is left unchanged under the Mac base/env rule. No census, fixture or allowlist row was edited.

Initial attempts are retained: profile-assets-pipe-failure.log (exit 1 before browser launch; bounded BSD-tar pipeline close), profile-negative-delta-failure.log (exit 1 on the native -1 µs reversal; all affected raw profiles retained), profile-wrapper-timeout.log (exit 124 exactly 300 s after launch, during DIETS_ON; the native adapter's default command deadline). gpulock-cli.txt records the exported adapter code proving its 300-second default and supported --timeout-sec option. The final A2 command adds --timeout-sec 5400 to the wrapper, retaining the outer 5400-second deadline. The final capture restarts the complete matrix; no pose/run was retried or selected for a preferred performance result within that final capture.

## Scope and brands

Only these four WRITE_SET files are changed: tools/qa/mac/cpu_hotspots.mjs, tests/qa/nx221_cpu_hotspots.test.mjs, docs/gfx/cpu_hotspots_mac.json, docs/NX221_REPORT.md. Product code, other Mac tools, gfx QA/golden tools, generated assets and KNOWLEDGE.md are read-only. Raw profiles, caches, diagnostics, base comparisons and self_review.md remain in OUT. No push, deployment, release, server restart, paid API, credential read or child agent was used.

The changed-file brand check calls scanBrandText and brandHits, with the existing allowlist validated by validateAllowlist; Markdown is scanned as a quoted text corpus. No allowlist is changed. Results: brands.json. The scanner returns one hit at docs/gfx/cpu_hotspots_mac.json:10 for the exact OS CPU model, Apple M5 Ultra; tool, test and report return zero hits. This is explicitly required host hardware identification, with the required Apple M5 label and observed renderer also retained. The raw hit and scanner exit 1 are disclosed; no source text or scanner assertion is altered to hide it. No product-facing business brand is introduced. Required checks are recorded in self_review.md.

`git diff --stat "$BASE"` at report generation (the report's own line count changes while it is finalized):

```text
docs/NX221_REPORT.md                 |   268 +
 docs/gfx/cpu_hotspots_mac.json       | 35367 +++++++++++++++++++++++++++++++++
 tests/qa/nx221_cpu_hotspots.test.mjs |   181 +
 tools/qa/mac/cpu_hotspots.mjs        |   523 +
 4 files changed, 36339 insertions(+)
```

Changed/untracked snapshot (final scope.json / diff-stat.txt are authoritative):

```text
A  docs/NX221_REPORT.md
A  docs/gfx/cpu_hotspots_mac.json
A  tests/qa/nx221_cpu_hotspots.test.mjs
A  tools/qa/mac/cpu_hotspots.mjs
```

## Gaps and interpretation

- Inherited Linux/census checks remain red on this Mac and are classified base/env, not deliverable regressions; laptop CI re-runs on Linux.
- The external final_gate.log was checked by trusted admission, not re-read in this worktree.
- One brand-scanner hit is the required CPU hardware model metadata; it is retained and disclosed.

Eight-second windows and three boots describe this host and fixture. Sampling, stats and the one-second split census add observer cost; no subtraction is invented. CPU subsystem shares are path attribution rather than subsystem wall time. The block-ordered state comparison retains run spread and does not establish phone performance, owner approval, or Gate B/golden-scene acceptance.

## NX221 (2026-11-12)

- Native CPU hotspot captures must use the existing GPU-lock CLI wrapper, headed Metal and the actual renderer/TIER, with every Chrome boot closed before the next. A 4× CPU-throttled Mac is not a phone.
- X0b provides frame CPU/render/GPU times and subsystem calls/triangles, not subsystem milliseconds. Attribute sampled CPU self time by an explicit first-match repo path table and retain render-library/native/unmapped shares.
- Require ≥2% in every boot before calling a function stable; retain per-run shares, median self ms and population CV. Report diet deltas with the full run spread and label noise.
- Native CDP can contain signed timestamp reversals (observed -1 µs). Preserve raw profiles and cumulative timestamps, normalize chronological intervals without changing total time, and keep malformed-timeline failures plus a regression.
- On this Mac, a bounded on-disk per-pin Git archive with independently checked git/tar exits avoids the observed BSD-tar pipe-close failure. Do not substitute missing assets or alter the measured product.
- DIETS_ON proof needs the class-A build state/QA handle and actual horizon worker simplify rings [1,2], not query text alone. Keep raw profiles outside the repository.

STATUS: GO
