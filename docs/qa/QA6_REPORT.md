# QA6 — structural budget profile by TIER

Base: `82bd07f7161bd85eba42edc0821dad51710493b3` (flattened archive root; local `noibo` tag; historical noibo `14c5a5b5` is unavailable). Date: 2026-11-07 UTC. Chromium package: `156.0.8078.73-1~deb12u1` (browser 156.0.8078.73). Seed: **314159**. Launcher: `tools/qa/launch.mjs::openGame`, wrapped by `/work/qa/collect.mjs`; software=true, quality=null, service workers blocked, precise memory enabled, fresh context per boot, one Chromium at a time. Start uses the male appearance and solo/Start control; no account/login.

Calls, triangles, programs, allocation estimates, heap and drawing-buffer size are structural observations; bytes are estimates of reachable allocations, not driver VRAM.
SwiftShader timing is **only a relative rank within the same profile**; no hardware frame target or throughput verdict is inferred. Every completed result retains **measurementValid:false**.

Completed route boots: **7** / 8 attempts; smoke: 1 successful boot. Incomplete attempts (collector did not finalize): T3/2 (4/16 cameras). Session wall time at this final snapshot: **140.7 min**. Raw results, diagnostics, server substitutions and runnable helpers are under `/work/evidence/qa6/` (limit 250 MB).

Final GO/NO-GO reports collection coverage and report completeness; structural overruns remain findings and do not turn a completed run into NO-GO.

Boot order: T0 → T1 → T1-phone → T2 → T2M → T3, then T1 and T3 repeats if time permits. No new boot starts after T+110 (2026-11-07T09:49:00.000Z). Queue state has no endedAt; the T3/2 collector ended without finalizing after 4/16 cameras, and no new boot was started after T+110.  [queue_state.json](/work/evidence/qa6/queue_state.json)

Interrupted repeat: after the model-API restart, no queue/collector/Chromium/static-server process remained. T3/2 last persisted 4/16 cameras at 09:51:53.976 UTC; the native result has no abort reason and no final timestamp. No game failure or cause is inferred. Its exit code and final health/Start diagnostics are unavailable; T3 is reported from the completed first boot, seen-once. [recovery.json](/work/evidence/qa6/recovery.json); [T3_2.log](/work/evidence/qa6/T3_2.log).

## Exact launch URLs and resolved state

| Boot | Exact URL | Viewport / mobile / DPR | Resolved TIER / profile / route | Drawing buffer / renderer DPR | Substitutions / measurementValid |
| --- | --- | --- | --- | --- | --- |
| T0/1 | `http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=0&qaProfile=T0` | 960×540 / false / 1; platform desktop | 0 / T0 (qaProfile) / bench_route | 960×540 / 1 | 0 / false |
| T1/1 | `http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=1&qaProfile=T1` | 960×540 / false / 1; platform desktop | 1 / T1 (qaProfile) / bench_route | 960×540 / 1 | 0 / false |
| T1/2 | `http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=1&qaProfile=T1` | 960×540 / false / 1; platform desktop | 1 / T1 (qaProfile) / bench_route | 960×540 / 1 | 0 / false |
| T1-phone/1 | `http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=1&qaProfile=T1` | 390×844 / true / 1; platform desktop | 1 / T1 (qaProfile) / bench_route | 390×844 / 1 | 0 / false |
| T2/1 | `http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=2&qaProfile=T2` | 960×540 / false / 1; platform desktop | 2 / T2 (qaProfile) / bench_route | 960×540 / 1 | 137 / false |
| T2M/1 | `http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=2&qaProfile=T2M` | 390×844 / true / 1; platform desktop | 2 / T2M (qaProfile) / bench_route | 390×844 / 1 | 146 / false |
| T3/1 | `http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=3&qaProfile=T3` | 960×540 / false / 1; platform desktop | 3 / T3 (qaProfile) / bench_route | 960×540 / 1 | 152 / false |
| T3/2 | `http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=3&qaProfile=T3` | 960×540 / false / 1; platform desktop | 3 / T3 (qaProfile) / bench_route | 960×540 / 1 | 72 / false |


All measured GPUs: `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)`. No `quality` parameter is set. Phone emulation uses touch controls and mobile viewport, DPR 1; the default Chromium UA is retained, so this is not physical Android/iOS evidence. `js/main.js:121` starts renderer DPR at 1 for TIER≤2 and min(device DPR,1.5) for TIER3; the auto-quality ceiling at `js/main.js:991` is min(device DPR,1.5) for TIER≤2 and min(device DPR,2) for TIER3. AQ is pinned; at requested DPR 1 both profiles render at DPR 1.

## Scene budgets

Each cell is value / limit followed by ✓ or ✗. `NA` = skipped: not-applicable. P = programs at that camera, B = programs at the world-started/Start checkpoint, Δ = P−B. The program check uses an additional call to the unmodified `budget.evaluate` with measured B; native bench rows skip `programsOverBase` as `missing` in every camera. Timing columns show ratio to the median of the 16 camera values of that **same boot/profile** and rank (#1 = largest); they are CPU-relative only. A hot spot is any of P50/P95/CPU95 at least 2× its own profile median, one finding per camera. Native timing evaluation flags F/CF/CR/G = frameMs/cpuFrameMs/cpuRenderMs/gpuMs are reproduced as raw machine flags, ignored as performance verdicts; their limits are intentionally not compared here. All native structural evaluation.rows are represented by the structural cells; exact rows, including skipped reasons and timing values, remain in each raw JSON.

### T0

1 completed boot(s), 16/16 cameras, measurementValid:false, [bench_T0_1.json](/work/evidence/qa6/bench_T0_1.json). All values are from boot 1; observations are seen-once unless explicitly reproduced.

Start-baseline supplemental evaluation: [supplement_T0_1.json](/work/evidence/qa6/supplement_T0_1.json). Native bench JSON is preserved unchanged.

| Scene/camera | measurementValid | n (per boot) | Calls total | Calls main | Triangles total | P / B / Δ/limit | Tex+geo+RT = total/limit MiB | MP | gfx2 MiB | P50 rel | P95 rel | CPU95 rel | Native F/CF/CR/G; ΔP |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| C1/walk | false | 6 | 420 / 120 ✗ | 397 / NA skip(NA) | 1,207,397 / 400,000 ✗ | 88 / 81 / 7 / 4 ✗ | 159.44+149.79+0 = 309.23 / 200 ✗ | 0.5184 / 0.5 ✗ | 0 / 16 ✓ | 1.3× #5 | 1× #8 | 25.03× #2 | skip(NA)/skip(NA)/skip(NA)/skip(NA); ΔP skip(missing) |
| C1/high | false | 11 | 158 / 120 ✗ | 135 / NA skip(NA) | 871,846 / 400,000 ✗ | 88 / 81 / 7 / 4 ✗ | 165.45+150.33+0 = 315.78 / 200 ✗ | 0.5184 / 0.5 ✗ | 0 / 16 ✓ | 0.91× #11 | 1× #8 | 15.51× #5 | skip(NA)/skip(NA)/skip(NA)/skip(NA); ΔP skip(missing) |
| C2/walk | false | 4 | 594 / 120 ✗ | 571 / NA skip(NA) | 1,401,662 / 400,000 ✗ | 89 / 81 / 8 / 4 ✗ | 167.45+137.5+0 = 304.95 / 200 ✗ | 0.5184 / 0.5 ✗ | 0 / 16 ✓ | 2.32× #1 | 2.14× #3 | 1.07× #8 | skip(NA)/skip(NA)/skip(NA)/skip(NA); ΔP skip(missing) |
| C2/high | false | 10 | 121 / 120 ✗ | 98 / NA skip(NA) | 869,589 / 400,000 ✗ | 89 / 81 / 8 / 4 ✗ | 167.45+135.6+0 = 303.05 / 200 ✗ | 0.5184 / 0.5 ✗ | 0 / 16 ✓ | 0.93× #10 | 1.43× #5 | 0.73× #12 | skip(NA)/skip(NA)/skip(NA)/skip(NA); ΔP skip(missing) |
| C3/walk | false | 10 | 242 / 120 ✗ | 219 / NA skip(NA) | 978,782 / 400,000 ✗ | 93 / 81 / 12 / 4 ✗ | 157.44+133.63+0 = 291.07 / 200 ✗ | 0.5184 / 0.5 ✗ | 0 / 16 ✓ | 1.01× #8 | 1.02× #7 | 17.97× #3 | skip(NA)/skip(NA)/skip(NA)/skip(NA); ΔP skip(missing) |
| C3/high | false | 13 | 112 / 120 ✓ | 89 / NA skip(NA) | 773,176 / 400,000 ✗ | 93 / 81 / 12 / 4 ✗ | 157.44+133.63+0 = 291.07 / 200 ✗ | 0.5184 / 0.5 ✗ | 0 / 16 ✓ | 0.82× #13 | 0.7× #14 | 0.58× #16 | skip(NA)/skip(NA)/skip(NA)/skip(NA); ΔP skip(missing) |
| C4/walk | false | 8 | 162 / 120 ✗ | 139 / NA skip(NA) | 780,008 / 400,000 ✗ | 93 / 81 / 12 / 4 ✗ | 153.44+132.96+0 = 286.4 / 200 ✗ | 0.5184 / 0.5 ✗ | 0 / 16 ✓ | 1.09× #7 | 0.99× #10 | 0.79× #11 | skip(NA)/skip(NA)/skip(NA)/skip(NA); ΔP skip(missing) |
| C4/high | false | 12 | 132 / 120 ✗ | 110 / NA skip(NA) | 875,158 / 400,000 ✗ | 93 / 81 / 12 / 4 ✗ | 153.44+132.96+0 = 286.4 / 200 ✗ | 0.5184 / 0.5 ✗ | 0 / 16 ✓ | 0.84× #12 | 0.72× #13 | 0.59× #14 | skip(NA)/skip(NA)/skip(NA)/skip(NA); ΔP skip(missing) |
| C5/walk | false | 5 | 560 / 120 ✗ | 537 / NA skip(NA) | 1,401,830 / 400,000 ✗ | 94 / 81 / 13 / 4 ✗ | 165.45+133.91+0 = 299.36 / 200 ✗ | 0.5184 / 0.5 ✗ | 0 / 16 ✓ | 2.03× #2 | 2.35× #2 | 0.93× #9 | skip(NA)/skip(NA)/skip(NA)/skip(NA); ΔP skip(missing) |
| C5/high | false | 9 | 151 / 120 ✗ | 128 / NA skip(NA) | 770,911 / 400,000 ✗ | 94 / 81 / 13 / 4 ✗ | 165.45+132.73+0 = 298.18 / 200 ✗ | 0.5184 / 0.5 ✗ | 0 / 16 ✓ | 0.99× #9 | 1.27× #6 | 0.71× #13 | skip(NA)/skip(NA)/skip(NA)/skip(NA); ΔP skip(missing) |
| C6/walk | false | 16 | 108 / 120 ✓ | 85 / NA skip(NA) | 348,981 / 400,000 ✓ | 94 / 81 / 13 / 4 ✗ | 159.45+133.84+0 = 293.28 / 200 ✗ | 0.5184 / 0.5 ✗ | 0 / 16 ✓ | 0.61× #15 | 0.89× #12 | 0.83× #10 | skip(NA)/skip(NA)/skip(NA)/skip(NA); ΔP skip(missing) |
| C6/high | false | 18 | 87 / 120 ✓ | 64 / NA skip(NA) | 384,953 / 400,000 ✓ | 95 / 81 / 14 / 4 ✗ | 163.45+134.28+0 = 297.73 / 200 ✗ | 0.5184 / 0.5 ✗ | 0 / 16 ✓ | 0.53× #16 | 0.5× #16 | 0.58× #15 | skip(NA)/skip(NA)/skip(NA)/skip(NA); ΔP skip(missing) |
| C7/walk | false | 6 | 427 / 120 ✗ | 404 / NA skip(NA) | 1,162,970 / 400,000 ✗ | 94 / 81 / 13 / 4 ✗ | 167.45+134.34+0 = 301.78 / 200 ✗ | 0.5184 / 0.5 ✗ | 0 / 16 ✓ | 1.34× #4 | 3.29× #1 | 75.93× #1 | skip(NA)/skip(NA)/skip(NA)/skip(NA); ΔP skip(missing) |
| C7/high | false | 11 | 161 / 120 ✗ | 138 / NA skip(NA) | 907,043 / 400,000 ✗ | 94 / 81 / 13 / 4 ✗ | 167.45+132.54+0 = 299.99 / 200 ✗ | 0.5184 / 0.5 ✗ | 0 / 16 ✓ | 0.8× #14 | 0.66× #15 | 1.18× #7 | skip(NA)/skip(NA)/skip(NA)/skip(NA); ΔP skip(missing) |
| C8/walk | false | 7 | 417 / 120 ✗ | 394 / NA skip(NA) | 1,206,689 / 400,000 ✗ | 94 / 81 / 13 / 4 ✗ | 159.45+132.04+0 = 291.48 / 200 ✗ | 0.5184 / 0.5 ✗ | 0 / 16 ✓ | 1.42× #3 | 1.7× #4 | 2.66× #6 | skip(NA)/skip(NA)/skip(NA)/skip(NA); ΔP skip(missing) |
| C8/high | false | 8 | 290 / 120 ✗ | 267 / NA skip(NA) | 1,115,237 / 400,000 ✗ | 95 / 81 / 14 / 4 ✗ | 163.45+132.3+0 = 295.75 / 200 ✗ | 0.5184 / 0.5 ✗ | 0 / 16 ✓ | 1.14× #6 | 0.91× #11 | 17.85× #4 | skip(NA)/skip(NA)/skip(NA)/skip(NA); ΔP skip(missing) |

Worst structural ratio: **4.95×**, dataset boot 1, Calls total **594 / 120**, C2/walk.

### T1

2 completed boot(s), 16/16 cameras, measurementValid:false, [bench_T1_1.json](/work/evidence/qa6/bench_T1_1.json); 16/16 cameras, measurementValid:false, [bench_T1_2.json](/work/evidence/qa6/bench_T1_2.json). Structural cells are medians of the two boots; the repeat/spread table below preserves ranges. Timing ranks and native timing flags use boot 1 only; both boots remain in the raw JSON and relative spread table.

Start-baseline supplemental evaluation: [supplement_T1_1.json](/work/evidence/qa6/supplement_T1_1.json), [supplement_T1_2.json](/work/evidence/qa6/supplement_T1_2.json). Native bench JSON is preserved unchanged.

| Scene/camera | measurementValid | n (per boot) | Calls total | Calls main | Triangles total | P / B / Δ/limit | Tex+geo+RT = total/limit MiB | MP | gfx2 MiB | P50 rel | P95 rel | CPU95 rel | Native F/CF/CR/G; ΔP |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| C1/walk | false | 5/6 | 439.5 / 180 ✗ | 416.5 / 140 ✗ | 1,227,201 / 1,000,000 ✗ | 88 / 81 / 7 / 6 ✗ | 171.45+157.74+0 = 329.19 / 300 ✗ | 0.5184 / 0.9 ✓ | 0 / 48 ✓ | 1.26× #3 | 2.27× #2 | 21.9× #2 | over/over/over/over; ΔP skip(missing) |
| C1/high | false | 9/12 | 176 / 180 ✓ | 153 / 140 ✗ | 892,294 / 1,000,000 ✓ | 88 / 81 / 7 / 6 ✗ | 175.47+165.64+0 = 341.11 / 300 ✗ | 0.5184 / 0.9 ✓ | 0 / 48 ✓ | 0.86× #11 | 0.94× #11 | 1.22× #6 | over/over/over/over; ΔP skip(missing) |
| C2/walk | false | 4/4 | 715 / 180 ✗ | 693 / 140 ✗ | 1,591,880 / 1,000,000 ✗ | 90 / 81 / 9 / 6 ✗ | 167.45+157.08+0 = 324.54 / 300 ✗ | 0.5184 / 0.9 ✓ | 0 / 48 ✓ | 1.05× #8 | 3.06× #1 | 28.89× #1 | over/over/over/over; ΔP skip(missing) |
| C2/high | false | 8/10 | 125.5 / 180 ✓ | 102.5 / 140 ✓ | 892,309.5 / 1,000,000 ✓ | 90 / 81 / 9 / 6 ✗ | 168.45+155.1+0 = 323.55 / 300 ✗ | 0.5184 / 0.9 ✓ | 0 / 48 ✓ | 0.95× #9 | 1.65× #4 | 1.49× #5 | over/over/over/over; ΔP skip(missing) |
| C3/walk | false | 8/10 | 294.5 / 180 ✗ | 271.5 / 140 ✗ | 1,136,151 / 1,000,000 ✗ | 92 / 81 / 11 / 6 ✗ | 171.44+153.43+0 = 324.87 / 300 ✗ | 0.5184 / 0.9 ✓ | 0 / 48 ✓ | 1.1× #6 | 0.97× #10 | 0.99× #10 | over/over/over/over; ΔP skip(missing) |
| C3/high | false | 13/17 | 117 / 180 ✓ | 94 / 140 ✓ | 805,373 / 1,000,000 ✓ | 93 / 81 / 12 / 6 ✗ | 171.45+153.64+0 = 325.08 / 300 ✗ | 0.5184 / 0.9 ✓ | 0 / 48 ✓ | 0.66× #15 | 0.52× #15 | 0.99× #9 | over/over/over/over; ΔP skip(missing) |
| C4/walk | false | 6/9 | 206 / 180 ✗ | 183 / 140 ✗ | 931,206 / 1,000,000 ✓ | 94 / 81 / 13 / 6 ✗ | 162.45+150.5+0 = 312.95 / 300 ✗ | 0.5184 / 0.9 ✓ | 0 / 48 ✓ | 1.25× #4 | 1× #8 | 0.73× #15 | over/over/over/over; ΔP skip(missing) |
| C4/high | false | 11/11 | 138.5 / 180 ✓ | 115.5 / 140 ✓ | 956,609 / 1,000,000 ✓ | 94 / 81 / 13 / 6 ✗ | 162.45+150.5+0 = 312.95 / 300 ✗ | 0.5184 / 0.9 ✓ | 0 / 48 ✓ | 0.78× #12 | 1× #9 | 0.97× #11 | over/over/over/over; ΔP skip(missing) |
| C5/walk | false | 4/4 | 659.5 / 180 ✗ | 636.5 / 140 ✗ | 1,715,514 / 1,000,000 ✗ | 93.5 / 81 / 12.5 / 6 ✗ | 174.45+145.59+0 = 320.04 / 300 ✗ | 0.5184 / 0.9 ✓ | 0 / 48 ✓ | 1.91× #1 | 1.37× #5 | 0.86× #12 | over/over/over/over; ΔP skip(missing) |
| C5/high | false | 7/8 | 157.5 / 180 ✓ | 134.5 / 140 ✓ | 822,254 / 1,000,000 ✓ | 94 / 81 / 13 / 6 ✗ | 174.46+145.83+0 = 320.29 / 300 ✗ | 0.5184 / 0.9 ✓ | 0 / 48 ✓ | 0.91× #10 | 1.71× #3 | 1.01× #8 | over/over/over/over; ΔP skip(missing) |
| C6/walk | false | 12/13 | 115 / 180 ✓ | 92.5 / 140 ✓ | 440,160.5 / 1,000,000 ✓ | 93.5 / 81 / 12.5 / 6 ✗ | 176.45+138.81+0 = 315.25 / 300 ✗ | 0.5184 / 0.9 ✓ | 0 / 48 ✓ | 0.69× #14 | 0.88× #12 | 8.52× #3 | over/over/over/over; ΔP skip(missing) |
| C6/high | false | 16/17 | 92.5 / 180 ✓ | 69.5 / 140 ✓ | 451,864 / 1,000,000 ✓ | 94 / 81 / 13 / 6 ✗ | 176.45+139.01+0 = 315.47 / 300 ✗ | 0.5184 / 0.9 ✓ | 0 / 48 ✓ | 0.55× #16 | 0.51× #16 | 1.21× #7 | over/over/over/over; ΔP skip(missing) |
| C7/walk | false | 5/7 | 462.5 / 180 ✗ | 441.5 / 140 ✗ | 1,227,310.5 / 1,000,000 ✗ | 93 / 81 / 12 / 6 ✗ | 173.45+142.99+0 = 316.44 / 300 ✗ | 0.5184 / 0.9 ✓ | 0 / 48 ✓ | 1.59× #2 | 1.29× #6 | 0.69× #16 | over/over/over/over; ΔP skip(missing) |
| C7/high | false | 9/12 | 167.5 / 180 ✓ | 144.5 / 140 ✗ | 916,539.5 / 1,000,000 ✓ | 94.5 / 81 / 13.5 / 6 ✗ | 177.46+147.63+0 = 325.09 / 300 ✗ | 0.5184 / 0.9 ✓ | 0 / 48 ✓ | 0.78× #13 | 0.85× #14 | 7.13× #4 | over/over/over/over; ΔP skip(missing) |
| C8/walk | false | 7/8 | 440.5 / 180 ✗ | 417.5 / 140 ✗ | 1,240,158.5 / 1,000,000 ✗ | 93.5 / 81 / 12.5 / 6 ✗ | 166.45+142.07+0 = 308.53 / 300 ✗ | 0.5184 / 0.9 ✓ | 0 / 48 ✓ | 1.22× #5 | 1.24× #7 | 0.85× #13 | over/over/over/over; ΔP skip(missing) |
| C8/high | false | 8/7 | 308.5 / 180 ✗ | 285.5 / 140 ✗ | 1,145,309.5 / 1,000,000 ✗ | 95 / 81 / 14 / 6 ✗ | 175.47+143.43+0 = 318.9 / 300 ✗ | 0.5184 / 0.9 ✓ | 0 / 48 ✓ | 1.09× #7 | 0.87× #13 | 0.75× #14 | over/over/over/over; ΔP skip(missing) |

Worst structural ratio: **4.95×**, dataset camera median, Calls main **693 / 140**, C2/walk.

### T1-phone

1 completed boot(s), 16/16 cameras, measurementValid:false, [bench_T1-phone_1.json](/work/evidence/qa6/bench_T1-phone_1.json). All values are from boot 1; observations are seen-once unless explicitly reproduced.

Start-baseline supplemental evaluation: [supplement_T1-phone_1.json](/work/evidence/qa6/supplement_T1-phone_1.json). Native bench JSON is preserved unchanged.

| Scene/camera | measurementValid | n (per boot) | Calls total | Calls main | Triangles total | P / B / Δ/limit | Tex+geo+RT = total/limit MiB | MP | gfx2 MiB | P50 rel | P95 rel | CPU95 rel | Native F/CF/CR/G; ΔP |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| C1/walk | false | 16 | 264 / 180 ✗ | 241 / 140 ✗ | 946,669 / 1,000,000 ✓ | 85 / 82 / 3 / 6 ✓ | 167.44+171.27+0 = 338.71 / 300 ✗ | 0.3292 / 0.9 ✓ | 0 / 48 ✓ | 1.57× #2 | 1.02× #8 | 2.67× #2 | over/over/over/over; ΔP skip(missing) |
| C1/high | false | 25 | 131 / 180 ✓ | 108 / 140 ✓ | 846,028 / 1,000,000 ✓ | 87 / 82 / 5 / 6 ✓ | 173.45+171.81+0 = 345.25 / 300 ✗ | 0.3292 / 0.9 ✓ | 0 / 48 ✓ | 1.04× #8 | 0.48× #15 | 1.01× #8 | over/over/over/over; ΔP skip(missing) |
| C2/walk | false | 9 | 340 / 180 ✗ | 318 / 140 ✗ | 1,100,130 / 1,000,000 ✗ | 90 / 82 / 8 / 6 ✗ | 165.45+169.13+0 = 334.58 / 300 ✗ | 0.3292 / 0.9 ✓ | 0 / 48 ✓ | 0.49× #14 | 3.21× #1 | 0.95× #10 | over/over/over/over; ΔP skip(missing) |
| C2/high | false | 16 | 104 / 180 ✓ | 81 / 140 ✓ | 749,343 / 1,000,000 ✓ | 90 / 82 / 8 / 6 ✗ | 165.45+169.39+0 = 334.84 / 300 ✗ | 0.3292 / 0.9 ✓ | 0 / 48 ✓ | 0.73× #11 | 1.36× #4 | 1.26× #4 | over/over/over/over; ΔP skip(missing) |
| C3/walk | false | 21 | 137 / 180 ✓ | 115 / 140 ✓ | 711,361 / 1,000,000 ✓ | 92 / 82 / 10 / 6 ✗ | 167.44+166.9+0 = 334.34 / 300 ✗ | 0.3292 / 0.9 ✓ | 0 / 48 ✓ | 1.2× #5 | 0.54× #13 | 0.7× #13 | over/over/over/over; ΔP skip(missing) |
| C3/high | false | 26 | 98 / 180 ✓ | 75 / 140 ✓ | 701,902 / 1,000,000 ✓ | 92 / 82 / 10 / 6 ✗ | 171.44+167.16+0 = 338.61 / 300 ✗ | 0.3292 / 0.9 ✓ | 0 / 48 ✓ | 0.96× #9 | 0.51× #14 | 0.99× #9 | over/over/over/over; ΔP skip(missing) |
| C4/walk | false | 18 | 130 / 180 ✓ | 107 / 140 ✓ | 723,665 / 1,000,000 ✓ | 93 / 82 / 11 / 6 ✗ | 171.45+163.61+0 = 335.05 / 300 ✗ | 0.3292 / 0.9 ✓ | 0 / 48 ✓ | 0.35× #15 | 0.98× #9 | 0.62× #15 | over/over/over/over; ΔP skip(missing) |
| C4/high | false | 19 | 112 / 180 ✓ | 89 / 140 ✓ | 806,328 / 1,000,000 ✓ | 94 / 82 / 12 / 6 ✗ | 169.45+163.35+0 = 332.8 / 300 ✗ | 0.3292 / 0.9 ✓ | 0 / 48 ✓ | 0.7× #12 | 0.96× #10 | 1.25× #5 | over/over/over/over; ΔP skip(missing) |
| C5/walk | false | 7 | 316 / 180 ✗ | 293 / 140 ✗ | 1,124,875 / 1,000,000 ✗ | 95 / 82 / 13 / 6 ✗ | 171.45+159.66+0 = 331.11 / 300 ✗ | 0.3292 / 0.9 ✓ | 0 / 48 ✓ | 2.82× #1 | 1.24× #5 | 0.83× #11 | over/over/over/over; ΔP skip(missing) |
| C5/high | false | 17 | 146 / 180 ✓ | 123 / 140 ✓ | 802,035 / 1,000,000 ✓ | 94 / 82 / 12 / 6 ✗ | 177.45+160.36+0 = 337.81 / 300 ✗ | 0.3292 / 0.9 ✓ | 0 / 48 ✓ | 1.06× #7 | 0.93× #11 | 8.48× #1 | over/over/over/over; ΔP skip(missing) |
| C6/walk | false | 23 | 83 / 180 ✓ | 60 / 140 ✓ | 352,731 / 1,000,000 ✓ | 92 / 82 / 10 / 6 ✗ | 173.44+153.16+0 = 326.6 / 300 ✗ | 0.3292 / 0.9 ✓ | 0 / 48 ✓ | 1.2× #4 | 0.69× #12 | 0.59× #16 | over/over/over/over; ΔP skip(missing) |
| C6/high | false | 24 | 88 / 180 ✓ | 65 / 140 ✓ | 426,520 / 1,000,000 ✓ | 94 / 82 / 12 / 6 ✗ | 177.45+151.61+0 = 329.06 / 300 ✗ | 0.3292 / 0.9 ✓ | 0 / 48 ✓ | 1.08× #6 | 0.47× #16 | 1.25× #6 | over/over/over/over; ΔP skip(missing) |
| C7/walk | false | 12 | 261 / 180 ✗ | 238 / 140 ✗ | 1,044,437 / 1,000,000 ✗ | 93 / 82 / 11 / 6 ✗ | 177.44+160.19+0 = 337.63 / 300 ✗ | 0.3292 / 0.9 ✓ | 0 / 48 ✓ | 0.59× #13 | 1.39× #3 | 0.81× #12 | over/over/over/over; ΔP skip(missing) |
| C7/high | false | 17 | 113 / 180 ✓ | 90 / 140 ✓ | 760,331 / 1,000,000 ✓ | 93 / 82 / 11 / 6 ✗ | 177.44+160.19+0 = 337.63 / 300 ✗ | 0.3292 / 0.9 ✓ | 0 / 48 ✓ | 0.26× #16 | 1.94× #2 | 0.65× #14 | over/over/over/over; ΔP skip(missing) |
| C8/walk | false | 14 | 260 / 180 ✗ | 237 / 140 ✗ | 942,931 / 1,000,000 ✓ | 92 / 82 / 10 / 6 ✗ | 171.44+155.26+0 = 326.71 / 300 ✗ | 0.3292 / 0.9 ✓ | 0 / 48 ✓ | 1.46× #3 | 1.2× #6 | 1.33× #3 | over/over/over/over; ΔP skip(missing) |
| C8/high | false | 16 | 202 / 180 ✗ | 179 / 140 ✗ | 972,541 / 1,000,000 ✓ | 95 / 82 / 13 / 6 ✗ | 177.46+156.28+0 = 333.74 / 300 ✗ | 0.3292 / 0.9 ✓ | 0 / 48 ✓ | 0.92× #10 | 1.07× #7 | 1.02× #7 | over/over/over/over; ΔP skip(missing) |

Worst structural ratio: **2.27×**, dataset boot 1, Calls main **318 / 140**, C2/walk.

### T2

**geometry/texture content = lite twins; triangles and texture bytes understate full assets; calls/programs/render size are the TIER pipeline's**.

1 completed boot(s), 16/16 cameras, measurementValid:false, [bench_T2_1.json](/work/evidence/qa6/bench_T2_1.json). All values are from boot 1; observations are seen-once unless explicitly reproduced.

Start-baseline supplemental evaluation: [supplement_T2_1.json](/work/evidence/qa6/supplement_T2_1.json). Native bench JSON is preserved unchanged.

| Scene/camera | measurementValid | n (per boot) | Calls total | Calls main | Triangles total | P / B / Δ/limit | Tex+geo+RT = total/limit MiB | MP | gfx2 MiB | P50 rel | P95 rel | CPU95 rel | Native F/CF/CR/G; ΔP |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| C1/walk | false | 1 | 592 / 500 ✗ | 460 / 320 ✗ | 3,956,440 / 4,000,000 ✓ | 184 / 170 / 14 / 12 ✗ | 440.53+223.88+51.51 = 715.91 / 1,024 ✓ | 0.5184 / 2.1 ✓ | 0 / 256 ✓ | — (missing) | — (missing) | 112.85× #2 | skip(missing)/over/over/over; ΔP skip(missing) |
| C1/high | false | 2 | 385 / 500 ✓ | 277 / 320 ✓ | 4,042,833 / 4,000,000 ✗ | 178 / 170 / 8 / 12 ✓ | 450.56+228.21+51.51 = 730.28 / 1,024 ✓ | 0.5184 / 2.1 ✓ | 0 / 256 ✓ | 0.48× #15 | 0.89× #11 | 1.9× #7 | over/over/over/over; ΔP skip(missing) |
| C2/walk | false | 1 | 586 / 500 ✗ | 556 / 320 ✗ | 2,629,216 / 4,000,000 ✓ | 183 / 170 / 13 / 12 ✗ | 442.53+272.35+51.51 = 766.39 / 1,024 ✓ | 0.5184 / 2.1 ✓ | 0 / 256 ✓ | 4.48× #1 | 3.09× #1 | 7.46× #5 | over/over/over/over; ΔP skip(missing) |
| C2/high | false | 1 | 160 / 500 ✓ | 130 / 320 ✓ | 2,008,203 / 4,000,000 ✓ | 183 / 170 / 13 / 12 ✗ | 446.54+272.89+51.51 = 770.93 / 1,024 ✓ | 0.5184 / 2.1 ✓ | 0 / 256 ✓ | 2.79× #2 | 1.92× #2 | 0.49× #16 | over/over/over/over; ΔP skip(missing) |
| C3/walk | false | 2 | 360 / 500 ✓ | 293 / 320 ✓ | 3,472,563 / 4,000,000 ✓ | 190 / 170 / 20 / 12 ✗ | 446.52+268.3+51.51 = 766.33 / 1,024 ✓ | 0.5184 / 2.1 ✓ | 0 / 256 ✓ | 1.45× #5 | 1× #8 | 0.69× #14 | over/over/over/over; ΔP skip(missing) |
| C3/high | false | 5 | 138 / 500 ✓ | 108 / 320 ✓ | 1,874,204 / 4,000,000 ✓ | 191 / 170 / 21 / 12 ✗ | 446.52+265.99+51.51 = 764.02 / 1,024 ✓ | 0.5184 / 2.1 ✓ | 0 / 256 ✓ | 0.66× #12 | 0.98× #9 | 0.96× #9 | over/over/over/over; ΔP skip(missing) |
| C4/walk | false | 3 | 215 / 500 ✓ | 172 / 320 ✓ | 1,907,305 / 4,000,000 ✓ | 202 / 170 / 32 / 12 ✗ | 452.53+265.34+51.51 = 769.37 / 1,024 ✓ | 0.5184 / 2.1 ✓ | 0 / 256 ✓ | 1.3× #6 | 0.94× #10 | 0.71× #13 | over/over/over/over; ΔP skip(missing) |
| C4/high | false | 3 | 176 / 500 ✓ | 133 / 320 ✓ | 2,169,602 / 4,000,000 ✓ | 203 / 170 / 33 / 12 ✗ | 460.54+267.16+51.51 = 779.2 / 1,024 ✓ | 0.5184 / 2.1 ✓ | 0 / 256 ✓ | 1.07× #7 | 0.87× #12 | 0.86× #10 | over/over/over/over; ΔP skip(missing) |
| C5/walk | false | 1 | 575 / 500 ✗ | 532 / 320 ✗ | 3,215,508 / 4,000,000 ✓ | 206 / 170 / 36 / 12 ✗ | 450.53+262.11+51.51 = 764.14 / 1,024 ✓ | 0.5184 / 2.1 ✓ | 0 / 256 ✓ | 1× #8 | 0.69× #13 | 106.56× #3 | over/over/over/over; ΔP skip(missing) |
| C5/high | false | 1 | 202 / 500 ✓ | 159 / 320 ✓ | 2,248,232 / 4,000,000 ✓ | 206 / 170 / 36 / 12 ✗ | 450.54+262.6+51.51 = 764.65 / 1,024 ✓ | 0.5184 / 2.1 ✓ | 0 / 256 ✓ | 2.65× #3 | 1.83× #3 | 0.61× #15 | over/over/over/over; ΔP skip(missing) |
| C6/walk | false | 4 | 140 / 500 ✓ | 98 / 320 ✓ | 1,032,911 / 4,000,000 ✓ | 206 / 170 / 36 / 12 ✗ | 450.53+252.67+51.51 = 754.7 / 1,024 ✓ | 0.5184 / 2.1 ✓ | 0 / 256 ✓ | 0.59× #13 | 1.09× #6 | 0.78× #11 | over/over/over/over; ΔP skip(missing) |
| C6/high | false | 5 | 198 / 500 ✓ | 119 / 320 ✓ | 1,637,266 / 4,000,000 ✓ | 206 / 170 / 36 / 12 ✗ | 450.53+252.73+51.51 = 754.77 / 1,024 ✓ | 0.5184 / 2.1 ✓ | 0 / 256 ✓ | 0.75× #11 | 0.58× #14 | 0.72× #12 | over/over/over/over; ΔP skip(missing) |
| C7/walk | false | 1 | 407 / 500 ✓ | 377 / 320 ✗ | 2,685,865 / 4,000,000 ✓ | 206 / 170 / 36 / 12 ✗ | 450.53+252.94+51.51 = 754.97 / 1,024 ✓ | 0.5184 / 2.1 ✓ | 0 / 256 ✓ | 0.59× #14 | 0.41× #15 | 178.47× #1 | over/over/over/over; ΔP skip(missing) |
| C7/high | false | 3 | 203 / 500 ✓ | 173 / 320 ✓ | 2,393,808 / 4,000,000 ✓ | 207 / 170 / 37 / 12 ✗ | 454.54+262.16+51.51 = 768.21 / 1,024 ✓ | 0.5184 / 2.1 ✓ | 0 / 256 ✓ | 1× #10 | 1.28× #5 | 39.48× #4 | over/over/over/over; ΔP skip(missing) |
| C8/walk | false | 2 | 401 / 500 ✓ | 371 / 320 ✗ | 2,446,652 / 4,000,000 ✓ | 207 / 170 / 37 / 12 ✗ | 442.52+260.58+51.51 = 754.61 / 1,024 ✓ | 0.5184 / 2.1 ✓ | 0 / 256 ✓ | 1× #8 | 1.47× #4 | 1.04× #8 | over/over/over/over; ΔP skip(missing) |
| C8/high | false | 2 | 325 / 500 ✓ | 295 / 320 ✓ | 2,702,279 / 4,000,000 ✓ | 208 / 170 / 38 / 12 ✗ | 448.56+263.55+51.51 = 763.61 / 1,024 ✓ | 0.5184 / 2.1 ✓ | 0 / 256 ✓ | 1.51× #4 | 1.09× #7 | 2.2× #6 | over/over/over/over; ΔP skip(missing) |

Worst structural ratio: **3.17×**, dataset boot 1, Programs over Start **38 / 12**, C8/high.

### T2M

**geometry/texture content = lite twins; triangles and texture bytes understate full assets; calls/programs/render size are the TIER pipeline's**.

1 completed boot(s), 16/16 cameras, measurementValid:false, [bench_T2M_1.json](/work/evidence/qa6/bench_T2M_1.json). All values are from boot 1; observations are seen-once unless explicitly reproduced.

Start-baseline supplemental evaluation: [supplement_T2M_1.json](/work/evidence/qa6/supplement_T2M_1.json). Native bench JSON is preserved unchanged.

| Scene/camera | measurementValid | n (per boot) | Calls total | Calls main | Triangles total | P / B / Δ/limit | Tex+geo+RT = total/limit MiB | MP | gfx2 MiB | P50 rel | P95 rel | CPU95 rel | Native F/CF/CR/G; ΔP |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| C1/walk | false | 3 | 249 / 260 ✓ | 219 / 180 ✗ | 1,965,240 / 1,800,000 ✗ | 173 / 163 / 10 / 8 ✗ | 438.52+232.82+35.62 = 706.96 / 450 ✗ | 0.3292 / 1.6 ✓ | 0 / 96 ✓ | 2.86× #3 | 1.26× #6 | 20.82× #3 | over/over/over/over; ΔP skip(missing) |
| C1/high | false | 8 | 161 / 260 ✓ | 131 / 180 ✓ | 2,275,875 / 1,800,000 ✗ | 175 / 163 / 12 / 8 ✗ | 446.53+304.66+35.62 = 786.81 / 450 ✗ | 0.3292 / 1.6 ✓ | 0 / 96 ✓ | 1.84× #6 | 0.91× #9 | 13.46× #5 | over/over/over/over; ΔP skip(missing) |
| C2/walk | false | 1 | 316 / 260 ✗ | 286 / 180 ✗ | 2,100,999 / 1,800,000 ✗ | 182 / 163 / 19 / 8 ✗ | 442.53+287.74+35.62 = 765.89 / 450 ✗ | 0.3292 / 1.6 ✓ | 0 / 96 ✓ | 21.99× #1 | 5.14× #1 | 1× #9 | over/over/over/over; ΔP skip(missing) |
| C2/high | false | 5 | 136 / 260 ✓ | 106 / 180 ✓ | 1,837,844 / 1,800,000 ✗ | 182 / 163 / 19 / 8 ✗ | 448.53+285.62+35.62 = 769.78 / 450 ✗ | 0.3292 / 1.6 ✓ | 0 / 96 ✓ | 1.17× #7 | 1.97× #3 | 0.84× #11 | over/over/over/over; ΔP skip(missing) |
| C3/walk | false | 2 | 143 / 260 ✓ | 113 / 180 ✓ | 1,581,259 / 1,800,000 ✓ | 189 / 163 / 26 / 8 ✗ | 446.52+278.37+35.62 = 760.51 / 450 ✗ | 0.3292 / 1.6 ✓ | 0 / 96 ✓ | 3.04× #2 | 2.28× #2 | 0.4× #15 | over/over/over/over; ΔP skip(missing) |
| C3/high | false | 7 | 212 / 260 ✓ | 145 / 180 ✓ | 2,958,826 / 1,800,000 ✗ | 189 / 163 / 26 / 8 ✗ | 446.52+276.06+35.62 = 758.2 / 450 ✗ | 0.3292 / 1.6 ✓ | 0 / 96 ✓ | 0.66× #11 | 1.09× #8 | 0.68× #12 | over/over/over/over; ΔP skip(missing) |
| C4/walk | false | 6 | 153 / 260 ✓ | 110 / 180 ✓ | 1,697,768 / 1,800,000 ✓ | 200 / 163 / 37 / 8 ✗ | 446.52+276.33+35.62 = 758.47 / 450 ✗ | 0.3292 / 1.6 ✓ | 0 / 96 ✓ | 0.36× #14 | 0.72× #11 | 11.35× #6 | over/over/over/over; ΔP skip(missing) |
| C4/high | false | 6 | 141 / 260 ✓ | 98 / 180 ✓ | 1,935,030 / 1,800,000 ✗ | 203 / 163 / 40 / 8 ✗ | 450.53+276.85+35.62 = 763 / 450 ✗ | 0.3292 / 1.6 ✓ | 0 / 96 ✓ | 1.16× #8 | 1.24× #7 | 0.4× #14 | over/over/over/over; ΔP skip(missing) |
| C5/walk | false | 1 | 293 / 260 ✗ | 275 / 180 ✗ | 2,457,099 / 1,800,000 ✗ | 205 / 163 / 42 / 8 ✗ | 444.53+273.02+35.62 = 753.17 / 450 ✗ | 0.3292 / 1.6 ✓ | 0 / 96 ✓ | 0.36× #15 | 0.08× #16 | 96.72× #2 | over/over/over/over; ΔP skip(missing) |
| C5/high | false | 14 | 186 / 260 ✓ | 143 / 180 ✓ | 2,041,055 / 1,800,000 ✗ | 205 / 163 / 42 / 8 ✗ | 448.53+275.37+35.62 = 759.52 / 450 ✗ | 0.3292 / 1.6 ✓ | 0 / 96 ✓ | 0.41× #13 | 0.72× #12 | 1.34× #7 | over/over/over/over; ΔP skip(missing) |
| C6/walk | false | 1 | 110 / 260 ✓ | 67 / 180 ✓ | 853,816 / 1,800,000 ✓ | 205 / 163 / 42 / 8 ✗ | 444.52+263.6+35.62 = 743.74 / 450 ✗ | 0.3292 / 1.6 ✓ | 0 / 96 ✓ | 1.89× #5 | 0.44× #13 | 147.77× #1 | over/over/over/skip(no-gpu-timer); ΔP skip(missing) |
| C6/high | false | 13 | 163 / 260 ✓ | 109 / 180 ✓ | 1,452,665 / 1,800,000 ✓ | 205 / 163 / 42 / 8 ✗ | 444.53+263.6+35.62 = 743.75 / 450 ✗ | 0.3292 / 1.6 ✓ | 0 / 96 ✓ | 0.84× #9 | 0.79× #10 | 0.62× #13 | over/over/over/over; ΔP skip(missing) |
| C7/walk | false | 3 | 261 / 260 ✗ | 231 / 180 ✗ | 2,356,993 / 1,800,000 ✗ | 204 / 163 / 41 / 8 ✗ | 454.52+272.85+35.62 = 763 / 450 ✗ | 0.3292 / 1.6 ✓ | 0 / 96 ✓ | 0.31× #16 | 1.94× #4 | 1× #8 | over/over/over/over; ΔP skip(missing) |
| C7/high | false | 2 | 148 / 260 ✓ | 118 / 180 ✓ | 2,007,753 / 1,800,000 ✗ | 204 / 163 / 41 / 8 ✗ | 454.52+272.85+35.62 = 763 / 450 ✗ | 0.3292 / 1.6 ✓ | 0 / 96 ✓ | 0.58× #12 | 0.42× #14 | 0.34× #16 | over/over/over/over; ΔP skip(missing) |
| C8/walk | false | 4 | 260 / 260 ✓ | 230 / 180 ✗ | 2,159,210 / 1,800,000 ✗ | 203 / 163 / 40 / 8 ✗ | 442.52+273.59+35.62 = 751.73 / 450 ✗ | 0.3292 / 1.6 ✓ | 0 / 96 ✓ | 1.98× #4 | 1.36× #5 | 14.6× #4 | over/over/over/over; ΔP skip(missing) |
| C8/high | false | 1 | 218 / 260 ✓ | 213 / 180 ✗ | 2,504,303 / 1,800,000 ✗ | 206 / 163 / 43 / 8 ✗ | 452.55+276.81+35.62 = 764.98 / 450 ✗ | 0.3292 / 1.6 ✓ | 0 / 96 ✓ | 0.83× #10 | 0.19× #15 | 0.93× #10 | over/over/over/skip(no-gpu-timer); ΔP skip(missing) |

Worst structural ratio: **5.38×**, dataset boot 1, Programs over Start **43 / 8**, C8/high.

### T3

**geometry/texture content = lite twins; triangles and texture bytes understate full assets; calls/programs/render size are the TIER pipeline's**.

1 completed boot(s), 16/16 cameras, measurementValid:false, [bench_T3_1.json](/work/evidence/qa6/bench_T3_1.json). All values are from boot 1; observations are seen-once unless explicitly reproduced.
Incomplete attempt(s): T3/2 — 4/16 cameras; collector did not finalize; [T3_2_meta.json](/work/evidence/qa6/T3_2_meta.json), [bench_T3_2.json](/work/evidence/qa6/bench_T3_2.json). Partial attempt values are excluded from medians, worst-value tables, finding confirmation and T3 program comparisons.

Start-baseline supplemental evaluation: [supplement_T3_1.json](/work/evidence/qa6/supplement_T3_1.json). Native bench JSON is preserved unchanged.

| Scene/camera | measurementValid | n (per boot) | Calls total | Calls main | Triangles total | P / B / Δ/limit | Tex+geo+RT = total/limit MiB | MP | gfx2 MiB | P50 rel | P95 rel | CPU95 rel | Native F/CF/CR/G; ΔP |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| C1/walk | false | 1 | 394 / 650 ✓ | 364 / 380 ✓ | 2,299,570 / 6,000,000 ✓ | 177 / 173 / 4 / 12 ✓ | 436.53+223.53+75.51 = 735.56 / 1,536 ✓ | 0.5184 / 3.7 ✓ | 0 / 384 ✓ | — (missing) | — (missing) | 1.09× #7 | skip(missing)/over/over/over; ΔP skip(missing) |
| C1/high | false | 2 | 212 / 650 ✓ | 182 / 380 ✓ | 2,159,781 / 6,000,000 ✓ | 178 / 173 / 5 / 12 ✓ | 448.56+227.77+75.51 = 751.84 / 1,536 ✓ | 0.5184 / 3.7 ✓ | 0 / 384 ✓ | 0.98× #9 | 0.93× #9 | 1.02× #8 | over/over/over/over; ΔP skip(missing) |
| C2/walk | false | 1 | 701 / 650 ✗ | 609 / 380 ✗ | 3,485,567 / 6,000,000 ✓ | 182 / 173 / 9 / 12 ✓ | 448.53+273.97+75.51 = 798 / 1,536 ✓ | 0.5184 / 3.7 ✓ | 0 / 384 ✓ | 1× #8 | 0.62× #14 | 59.85× #1 | over/over/over/over; ΔP skip(missing) |
| C2/high | false | 1 | 163 / 650 ✓ | 133 / 380 ✓ | 2,014,598 / 6,000,000 ✓ | 183 / 173 / 10 / 12 ✓ | 456.54+276.2+75.51 = 808.25 / 1,536 ✓ | 0.5184 / 3.7 ✓ | 0 / 384 ✓ | 2.32× #2 | 1.45× #3 | 1.13× #6 | over/over/over/over; ΔP skip(missing) |
| C3/walk | false | 2 | 408 / 650 ✓ | 304 / 380 ✓ | 3,514,126 / 6,000,000 ✓ | 190 / 173 / 17 / 12 ✗ | 450.52+268.08+75.51 = 794.11 / 1,536 ✓ | 0.5184 / 3.7 ✓ | 0 / 384 ✓ | 0.78× #11 | 0.8× #11 | 1.41× #4 | over/over/over/over; ΔP skip(missing) |
| C3/high | false | 4 | 289 / 650 ✓ | 185 / 380 ✓ | 3,191,732 / 6,000,000 ✓ | 191 / 173 / 18 / 12 ✗ | 450.53+268.08+75.51 = 794.12 / 1,536 ✓ | 0.5184 / 3.7 ✓ | 0 / 384 ✓ | 0.68× #13 | 0.7× #12 | 0.95× #10 | over/over/over/over; ΔP skip(missing) |
| C4/walk | false | 2 | 220 / 650 ✓ | 177 / 380 ✓ | 1,932,989 / 6,000,000 ✓ | 201 / 173 / 28 / 12 ✗ | 460.54+268.52+75.51 = 804.57 / 1,536 ✓ | 0.5184 / 3.7 ✓ | 0 / 384 ✓ | 1.25× #7 | 0.89× #10 | 0.73× #13 | over/over/over/over; ΔP skip(missing) |
| C4/high | false | 2 | 177 / 650 ✓ | 134 / 380 ✓ | 2,185,567 / 6,000,000 ✓ | 202 / 173 / 29 / 12 ✗ | 468.55+270.34+75.51 = 814.39 / 1,536 ✓ | 0.5184 / 3.7 ✓ | 0 / 384 ✓ | 0.94× #10 | 0.63× #13 | 0.98× #9 | over/over/over/over; ΔP skip(missing) |
| C5/walk | false | 1 | 590 / 650 ✓ | 547 / 380 ✗ | 3,244,840 / 6,000,000 ✓ | 204 / 173 / 31 / 12 ✗ | 452.55+264+75.51 = 792.05 / 1,536 ✓ | 0.5184 / 3.7 ✓ | 0 / 384 ✓ | 4.77× #1 | 2.97× #1 | 0.33× #16 | over/over/over/over; ΔP skip(missing) |
| C5/high | false | 1 | 217 / 650 ✓ | 174 / 380 ✓ | 2,271,065 / 6,000,000 ✓ | 204 / 173 / 31 / 12 ✗ | 452.55+264.5+75.51 = 792.56 / 1,536 ✓ | 0.5184 / 3.7 ✓ | 0 / 384 ✓ | 2.16× #3 | 1.34× #4 | 0.67× #14 | over/over/over/over; ΔP skip(missing) |
| C6/walk | false | 3 | 143 / 650 ✓ | 100 / 380 ✓ | 1,038,960 / 6,000,000 ✓ | 204 / 173 / 31 / 12 ✗ | 456.53+256.44+75.51 = 788.48 / 1,536 ✓ | 0.5184 / 3.7 ✓ | 0 / 384 ✓ | 0.77× #12 | 1.01× #7 | 0.55× #15 | over/over/over/over; ΔP skip(missing) |
| C6/high | false | 5 | 200 / 650 ✓ | 120 / 380 ✓ | 1,649,424 / 6,000,000 ✓ | 204 / 173 / 31 / 12 ✗ | 456.53+256.91+75.51 = 788.95 / 1,536 ✓ | 0.5184 / 3.7 ✓ | 0 / 384 ✓ | 0.65× #15 | 0.49× #15 | 0.94× #11 | over/over/over/over; ΔP skip(missing) |
| C7/walk | false | 2 | 413 / 650 ✓ | 383 / 380 ✗ | 2,697,127 / 6,000,000 ✓ | 204 / 173 / 31 / 12 ✗ | 456.53+254.55+75.51 = 786.58 / 1,536 ✓ | 0.5184 / 3.7 ✓ | 0 / 384 ✓ | 0.66× #14 | 1.5× #2 | 30.38× #2 | over/over/over/over; ΔP skip(missing) |
| C7/high | false | 1 | 433 / 650 ✓ | 292 / 380 ✓ | 4,523,108 / 6,000,000 ✓ | 205 / 173 / 32 / 12 ✗ | 460.54+254.82+75.51 = 790.87 / 1,536 ✓ | 0.5184 / 3.7 ✓ | 0 / 384 ✓ | 1.92× #5 | 1.2× #6 | 13.45× #3 | over/over/over/over; ΔP skip(missing) |
| C8/walk | false | 1 | 402 / 650 ✓ | 372 / 380 ✓ | 2,496,454 / 6,000,000 ✓ | 205 / 173 / 32 / 12 ✗ | 460.53+264.82+75.51 = 800.86 / 1,536 ✓ | 0.5184 / 3.7 ✓ | 0 / 384 ✓ | 2.06× #4 | 1.28× #5 | 0.92× #12 | over/over/over/over; ΔP skip(missing) |
| C8/high | false | 2 | 571 / 650 ✓ | 419 / 380 ✗ | 4,860,767 / 6,000,000 ✓ | 206 / 173 / 33 / 12 ✗ | 464.56+267.79+75.51 = 807.85 / 1,536 ✓ | 0.5184 / 3.7 ✓ | 0 / 384 ✓ | 1.4× #6 | 1× #8 | 1.29× #5 | over/over/over/over; ΔP skip(missing) |

Worst structural ratio: **2.75×**, dataset boot 1, Programs over Start **33 / 12**, C8/high.

## Cross-profile worst structural values

This table uses the worst observed value across available boots. Per-profile scene tables use camera medians when two boots exist; repeat spreads and findings preserve individual observations.

| Metric | T0 | T1 | T1-phone | T2 | T2M | T3 |
| --- | --- | --- | --- | --- | --- | --- |
| Calls total | 594 / 120 ✗ (C2/walk) | 717 / 180 ✗ (C2/walk boot2) | 340 / 180 ✗ (C2/walk) | 592 / 500 ✗ (C1/walk) | 316 / 260 ✗ (C2/walk) | 701 / 650 ✗ (C2/walk) |
| Calls main | 571 / NA skip(NA) (C2/walk) | 694 / 140 ✗ (C2/walk boot2) | 318 / 140 ✗ (C2/walk) | 556 / 320 ✗ (C2/walk) | 286 / 180 ✗ (C2/walk) | 609 / 380 ✗ (C2/walk) |
| Triangles total | 1,401,830 / 400,000 ✗ (C5/walk) | 1,785,135 / 1,000,000 ✗ (C5/walk boot1) | 1,124,875 / 1,000,000 ✗ (C5/walk) | 4,042,833 / 4,000,000 ✗ (C1/high) | 2,958,826 / 1,800,000 ✗ (C3/high) | 4,860,767 / 6,000,000 ✓ (C8/high) |
| Tex+geo+RT MiB | 315.78 / 200 ✗ (C1/high) | 341.11 / 300 ✗ (C1/high boot1) | 345.25 / 300 ✗ (C1/high) | 779.2 / 1,024 ✓ (C4/high) | 786.81 / 450 ✗ (C1/high) | 814.39 / 1,536 ✓ (C4/high) |
| Render MP | 0.5184 / 0.5 ✗ (C1/walk) | 0.5184 / 0.9 ✓ (C1/walk boot1) | 0.3292 / 0.9 ✓ (C1/walk) | 0.5184 / 2.1 ✓ (C1/walk) | 0.3292 / 1.6 ✓ (C1/walk) | 0.5184 / 3.7 ✓ (C1/walk) |
| gfx2 tex MiB | 0 / 16 ✓ (C1/walk) | 0 / 48 ✓ (C1/walk boot1) | 0 / 48 ✓ (C1/walk) | 0 / 256 ✓ (C1/walk) | 0 / 96 ✓ (C1/walk) | 0 / 384 ✓ (C1/walk) |
| Programs over Start | 14 / 4 ✗ (C6/high) | 15 / 6 ✗ (C8/high boot2) | 13 / 6 ✗ (C5/walk) | 38 / 12 ✗ (C8/high) | 43 / 8 ✗ (C8/high) | 33 / 12 ✗ (C8/high) |

The following component/program maxima have no separate budget; heap is the largest named Start/after-route/cycle/final checkpoint, not a process peak. The combined allocation and program-delta budgets are above.

| Observed quantity (no separate budget) | T0 | T1 | T1-phone | T2 | T2M | T3 |
| --- | --- | --- | --- | --- | --- | --- |
| programs | 95 | 95 | 95 | 208 | 206 | 206 |
| texMiB | 167.45 | 177.46 | 177.46 | 460.54 | 454.52 | 468.55 |
| geoMiB | 150.33 | 165.64 | 171.81 | 272.89 | 304.66 | 276.2 |
| rtMiB | 0 | 0 | 0 | 51.51 | 35.62 | 75.51 |
| heapMiB | 460.37 | 496.92 | 600.48 | 662.1 | 646.82 | 695.62 |

## Boot and resources

Readiness and step durations are wall/CPU observations of this container, with no pass/fail latency target. hpReadyMs = launcher observed __hp; startReadyMs = Start leaves loading; enteredMs = title hidden. Resource bytes are same-origin Resource Timing totals (transfer / encoded / decoded), not GPU allocations. Full per-type counts at Start and final are in diagnostics/meta.

| Boot | hpReadyMs / startReadyMs / enteredMs | Wall s | Boot steps, ms (CPU-relative) | Resources at Start: count / encoded MiB | Final resources: count / encoded MiB | Lite substitutions |
| --- | --- | --- | --- | --- | --- | --- |
| T0/1 | 77999 / 83621 / 100754 | 716 | code:248; ground:4,410; street:767; cells:3,507; fabric:7,794; landmarks:3,723; nature:3,232; furniture:193; final:19,519; freeze:1,347; actors:7,982; shaders:2,393 | 580 / 20.35 | 617 / 33.24 | 0 |
| T1/1 | 105558 / 106801 / 131175 | 960.7 | code:411; ground:6,966; street:1,663; cells:5,552; fabric:9,871; landmarks:7,483; nature:6,505; furniture:309; final:29,822; freeze:1,158; actors:7,434; shaders:2,891 | 581 / 20.89 | 632 / 43.86 | 0 |
| T1/2 | 76285 / 86275 / 102496 | 742.9 | code:578; ground:5,130; street:967; cells:4,398; fabric:9,125; landmarks:5,422; nature:3,908; furniture:209; final:18,242; freeze:1,559; actors:5,526; shaders:1,965 | 578 / 20.8 | 622 / 39.58 | 0 |
| T1-phone/1 | 64144 / 68809 / 77099 | 735.6 | code:304; ground:3,888; street:797; cells:3,201; fabric:7,307; landmarks:3,072; nature:3,554; furniture:196; final:17,929; freeze:1,039; actors:5,109; shaders:2,011 | 582 / 20.89 | 621 / 38.08 | 0 |
| T2/1 | 111681 / 128608 / 178488 | 873.4 | code:280; ground:5,226; street:1,123; cells:3,760; fabric:10,971; landmarks:3,730; nature:5,449; furniture:300; final:21,352; freeze:1,164; actors:7,336; shaders:4,003 | 579 / 21.57 | 615 / 33.45 | 137 |
| T2M/1 | 127334 / 146151 / 181659 | 857.7 | code:401; ground:6,574; street:1,207; cells:5,452; fabric:12,193; landmarks:4,450; nature:7,205; furniture:215; final:24,008; freeze:1,668; actors:11,168; shaders:4,440 | 582 / 21.24 | 611 / 30.81 | 146 |
| T3/1 | 109126 / 133038 / 183548 | 1,179.8 | code:357; ground:5,506; street:1,069; cells:3,963; fabric:12,765; landmarks:2,493; nature:4,865; furniture:268; final:21,783; freeze:1,185; actors:7,822; shaders:2,779 | 580 / 21.93 | 620 / 33.86 | 152 |

| Boot | Type | Start count / transfer / encoded / decoded MiB | Final count / transfer / encoded / decoded MiB |
| --- | --- | --- | --- |
| T0/1 | css | 6 / 0.03 / 0.03 / 0.03 | 6 / 0.03 / 0.03 / 0.03 |
| T0/1 | glb | 2 / 2.28 / 2.27 / 2.27 | 16 / 14.05 / 14.04 / 14.04 |
| T0/1 | jpg | 1 / 0.07 / 0.07 / 0.07 | 1 / 0.07 / 0.07 / 0.07 |
| T0/1 | json | 16 / 0.69 / 0.69 / 0.69 | 16 / 0.69 / 0.69 / 0.69 |
| T0/1 | link | 40 / 0.44 / 0.43 / 0.43 | 40 / 0.44 / 0.43 / 0.43 |
| T0/1 | ogg | 1 / 0.2 / 0.2 / 0.2 | 10 / 0.86 / 0.85 / 0.85 |
| T0/1 | other | 5 / 0.05 / 0.05 / 0.05 | 5 / 0.05 / 0.05 / 0.05 |
| T0/1 | png | 2 / 2.12 / 2.11 / 2.11 | 2 / 2.12 / 2.11 / 2.11 |
| T0/1 | script | 470 / 13.56 / 13.43 / 13.43 | 474 / 13.6 / 13.46 / 13.46 |
| T0/1 | svg | 13 / 0.42 / 0.42 / 0.42 | 22 / 0.85 / 0.84 / 0.84 |
| T0/1 | webp | 3 / 0.36 / 0.36 / 0.36 | 3 / 0.36 / 0.36 / 0.36 |
| T0/1 | woff2 | 21 / 0.29 / 0.29 / 0.29 | 22 / 0.31 / 0.3 / 0.3 |
| T1/1 | css | 46 / 0.47 / 0.46 / 0.46 | 46 / 0.47 / 0.46 / 0.46 |
| T1/1 | glb | 3 / 2.81 / 2.81 / 2.81 | 28 / 24.38 / 24.37 / 24.37 |
| T1/1 | jpg | 1 / 0.07 / 0.07 / 0.07 | 1 / 0.07 / 0.07 / 0.07 |
| T1/1 | js | 474 / 13.6 / 13.47 / 13.47 | 478 / 13.64 / 13.5 / 13.5 |
| T1/1 | json | 16 / 0.69 / 0.69 / 0.69 | 16 / 0.69 / 0.69 / 0.69 |
| T1/1 | ogg | 1 / 0.21 / 0.2 / 0.2 | 11 / 1.06 / 1.05 / 1.05 |
| T1/1 | other | 1 / 0.01 / 0.01 / 0.01 | 1 / 0.01 / 0.01 / 0.01 |
| T1/1 | png | 2 / 2.12 / 2.11 / 2.11 | 2 / 2.12 / 2.11 / 2.11 |
| T1/1 | svg | 13 / 0.42 / 0.42 / 0.42 | 24 / 0.94 / 0.93 / 0.93 |
| T1/1 | webp | 3 / 0.36 / 0.36 / 0.36 | 3 / 0.36 / 0.36 / 0.36 |
| T1/1 | woff2 | 21 / 0.29 / 0.29 / 0.29 | 22 / 0.31 / 0.3 / 0.3 |
| T1/2 | css | 46 / 0.47 / 0.46 / 0.46 | 46 / 0.47 / 0.46 / 0.46 |
| T1/2 | glb | 3 / 2.81 / 2.81 / 2.81 | 24 / 20.47 / 20.46 / 20.46 |
| T1/2 | jpg | 1 / 0.07 / 0.07 / 0.07 | 1 / 0.07 / 0.07 / 0.07 |
| T1/2 | js | 474 / 13.6 / 13.47 / 13.47 | 478 / 13.64 / 13.5 / 13.5 |
| T1/2 | json | 16 / 0.69 / 0.69 / 0.69 | 16 / 0.69 / 0.69 / 0.69 |
| T1/2 | ogg | 1 / 0.2 / 0.2 / 0.2 | 10 / 0.86 / 0.85 / 0.85 |
| T1/2 | other | 1 / 0.01 / 0.01 / 0.01 | 1 / 0.01 / 0.01 / 0.01 |
| T1/2 | png | 2 / 2.12 / 2.11 / 2.11 | 2 / 2.12 / 2.11 / 2.11 |
| T1/2 | svg | 12 / 0.38 / 0.37 / 0.37 | 21 / 0.8 / 0.79 / 0.79 |
| T1/2 | webp | 2 / 0.34 / 0.34 / 0.34 | 2 / 0.34 / 0.34 / 0.34 |
| T1/2 | woff2 | 20 / 0.28 / 0.27 / 0.27 | 21 / 0.29 / 0.29 / 0.29 |
| T1-phone/1 | css | 46 / 0.47 / 0.46 / 0.46 | 46 / 0.47 / 0.46 / 0.46 |
| T1-phone/1 | glb | 3 / 2.81 / 2.81 / 2.81 | 21 / 18.97 / 18.96 / 18.96 |
| T1-phone/1 | jpg | 1 / 0.07 / 0.07 / 0.07 | 1 / 0.07 / 0.07 / 0.07 |
| T1-phone/1 | js | 474 / 13.6 / 13.47 / 13.47 | 478 / 13.64 / 13.5 / 13.5 |
| T1-phone/1 | json | 16 / 0.69 / 0.69 / 0.69 | 16 / 0.69 / 0.69 / 0.69 |
| T1-phone/1 | ogg | 1 / 0.2 / 0.2 / 0.2 | 10 / 0.86 / 0.85 / 0.85 |
| T1-phone/1 | other | 1 / 0.01 / 0.01 / 0.01 | 1 / 0.01 / 0.01 / 0.01 |
| T1-phone/1 | png | 2 / 2.12 / 2.11 / 2.11 | 2 / 2.12 / 2.11 / 2.11 |
| T1-phone/1 | svg | 13 / 0.42 / 0.42 / 0.42 | 20 / 0.75 / 0.75 / 0.75 |
| T1-phone/1 | webp | 3 / 0.36 / 0.36 / 0.36 | 3 / 0.36 / 0.36 / 0.36 |
| T1-phone/1 | woff2 | 22 / 0.3 / 0.29 / 0.29 | 23 / 0.32 / 0.31 / 0.31 |
| T2/1 | css | 46 / 0.47 / 0.46 / 0.46 | 46 / 0.47 / 0.46 / 0.46 |
| T2/1 | glb | 3 / 3.57 / 3.56 / 3.56 | 17 / 14.36 / 14.36 / 14.36 |
| T2/1 | jpg | 1 / 0.07 / 0.07 / 0.07 | 1 / 0.07 / 0.07 / 0.07 |
| T2/1 | js | 474 / 13.6 / 13.47 / 13.47 | 478 / 13.64 / 13.5 / 13.5 |
| T2/1 | json | 16 / 0.69 / 0.69 / 0.69 | 16 / 0.69 / 0.69 / 0.69 |
| T2/1 | ogg | 1 / 0.2 / 0.2 / 0.2 | 10 / 0.86 / 0.86 / 0.86 |
| T2/1 | other | 1 / 0.01 / 0.01 / 0.01 | 1 / 0.01 / 0.01 / 0.01 |
| T2/1 | png | 2 / 2.12 / 2.11 / 2.11 | 2 / 2.12 / 2.11 / 2.11 |
| T2/1 | svg | 12 / 0.38 / 0.37 / 0.37 | 20 / 0.75 / 0.75 / 0.75 |
| T2/1 | webp | 2 / 0.34 / 0.34 / 0.34 | 2 / 0.34 / 0.34 / 0.34 |
| T2/1 | woff2 | 21 / 0.29 / 0.29 / 0.29 | 22 / 0.31 / 0.3 / 0.3 |
| T2M/1 | css | 46 / 0.47 / 0.46 / 0.46 | 46 / 0.47 / 0.46 / 0.46 |
| T2M/1 | glb | 3 / 2.81 / 2.81 / 2.81 | 13 / 11.41 / 11.41 / 11.41 |
| T2M/1 | jpg | 1 / 0.07 / 0.07 / 0.07 | 1 / 0.07 / 0.07 / 0.07 |
| T2M/1 | js | 474 / 13.6 / 13.47 / 13.47 | 478 / 13.64 / 13.5 / 13.5 |
| T2M/1 | json | 16 / 0.69 / 0.69 / 0.69 | 16 / 0.69 / 0.69 / 0.69 |
| T2M/1 | ogg | 1 / 0.2 / 0.2 / 0.2 | 9 / 0.85 / 0.84 / 0.84 |
| T2M/1 | other | 1 / 0.01 / 0.01 / 0.01 | 1 / 0.01 / 0.01 / 0.01 |
| T2M/1 | png | 2 / 2.12 / 2.11 / 2.11 | 2 / 2.12 / 2.11 / 2.11 |
| T2M/1 | svg | 14 / 0.47 / 0.47 / 0.47 | 20 / 0.75 / 0.75 / 0.75 |
| T2M/1 | webp | 4 / 0.69 / 0.68 / 0.68 | 4 / 0.69 / 0.68 / 0.68 |
| T2M/1 | woff2 | 20 / 0.28 / 0.27 / 0.27 | 21 / 0.29 / 0.29 / 0.29 |
| T3/1 | css | 46 / 0.47 / 0.46 / 0.46 | 46 / 0.47 / 0.46 / 0.46 |
| T3/1 | glb | 3 / 3.57 / 3.56 / 3.56 | 16 / 13.71 / 13.7 / 13.7 |
| T3/1 | jpg | 1 / 0.07 / 0.07 / 0.07 | 1 / 0.07 / 0.07 / 0.07 |
| T3/1 | js | 474 / 13.6 / 13.47 / 13.47 | 478 / 13.64 / 13.5 / 13.5 |
| T3/1 | json | 16 / 0.69 / 0.69 / 0.69 | 16 / 0.69 / 0.69 / 0.69 |
| T3/1 | ogg | 1 / 0.2 / 0.2 / 0.2 | 13 / 1.48 / 1.47 / 1.47 |
| T3/1 | other | 1 / 0.01 / 0.01 / 0.01 | 1 / 0.01 / 0.01 / 0.01 |
| T3/1 | png | 2 / 2.12 / 2.11 / 2.11 | 2 / 2.12 / 2.11 / 2.11 |
| T3/1 | svg | 13 / 0.42 / 0.42 / 0.42 | 23 / 0.89 / 0.89 / 0.89 |
| T3/1 | webp | 3 / 0.67 / 0.66 / 0.66 | 3 / 0.67 / 0.66 / 0.66 |
| T3/1 | woff2 | 20 / 0.28 / 0.27 / 0.27 | 21 / 0.29 / 0.29 / 0.29 |

### Browser and request health

| Boot | Page errors | Console errors | HTTP >=400 | Failed requests | Server missing paths | Bench survived / abort |
| --- | --- | --- | --- | --- | --- | --- |
| T0/1 | 0 | 0 | 0 | 1 | 0 | true / none |
| T1/1 | 0 | 0 | 0 | 1 | 0 | true / none |
| T1/2 | 0 | 0 | 0 | 0 | 0 | true / none |
| T1-phone/1 | 0 | 0 | 0 | 1 | 0 | true / none |
| T2/1 | 0 | 0 | 1 | 0 | 1 | true / none |
| T2M/1 | 0 | 0 | 1 | 0 | 1 | true / none |
| T3/1 | 0 | 0 | 1 | 0 | 1 | true / none |

## Content residency at checkpoints

Atlas counts are pending / required / resident. A pending atlas is the known X0d limitation; no idle gate is added and no fix is attempted. The first five collectors kept Start atlas by reference; that diagnostic field reflects later updates and is excluded here. After-route/final and host-copied route checkpoints are serialized immediately and remain usable. Later collectors clone Start atlas. Route completion proves the bench ran, while incomplete residency limits claims about a fully settled scene.

| Boot | Start atlas | After route atlas | Final atlas | lmProc pending at Start / final |
| --- | --- | --- | --- | --- |
| T0/1 | not retained (live reference) | 0 / 80 / 80 | 0 / 80 / 80 | — / — |
| T1/1 | not retained (live reference) | 0 / 80 / 80 | 0 / 81 / 81 | 3 / 0 |
| T1/2 | 0 / 88 / 88 | 0 / 80 / 80 | 0 / 80 / 80 | 8 / 0 |
| T1-phone/1 | not retained (live reference) | 0 / 80 / 80 | 0 / 80 / 80 | 9 / 0 |
| T2/1 | not retained (live reference) | 0 / 80 / 80 | 0 / 80 / 80 | 7 / 0 |
| T2M/1 | not retained (live reference) | 0 / 80 / 80 | 0 / 80 / 80 | 8 / 0 |
| T3/1 | 0 / 88 / 88 | 0 / 80 / 80 | 0 / 81 / 81 | 3 / 0 |

## Programs compiled after Start

| Boot | Programs Start / after C1 / after route | Unique new keys after Start (route / later) | Evidence |
| --- | --- | --- | --- |
| T0/1 | 81 / 88 / 95 | 22 / 0 | [T0_1_diagnostics.json](/work/evidence/qa6/T0_1_diagnostics.json) |
| T1/1 | 82 / 88 / 94 | 13 / 0 | [T1_1_diagnostics.json](/work/evidence/qa6/T1_1_diagnostics.json) |
| T1/2 | 80 / 88 / 95 | 22 / 0 | [T1_2_diagnostics.json](/work/evidence/qa6/T1_2_diagnostics.json) |
| T1-phone/1 | 82 / 87 / 95 | 20 / 0 | [T1-phone_1_diagnostics.json](/work/evidence/qa6/T1-phone_1_diagnostics.json) |
| T2/1 | 170 / 178 / 207 | 45 / 0 | [T2_1_diagnostics.json](/work/evidence/qa6/T2_1_diagnostics.json) |
| T2M/1 | 163 / 175 / 205 | 48 / 0 | [T2M_1_diagnostics.json](/work/evidence/qa6/T2M_1_diagnostics.json) |
| T3/1 | 173 / 178 / 205 | 33 / 1 | [T3_1_diagnostics.json](/work/evidence/qa6/T3_1_diagnostics.json) |

The Start checkpoint is synchronous with hp3d:world-started; after C1 is taken at the next bench teleport, after both C1 cameras finish; after route is before leak teleports. Late keys first seen before the bench’s 3s delayed run still count as after Start. Native program evaluation lacks programsBase; the Start-based supplemental result is explicitly separated above. Unique new cache keys can exceed the net program-count delta when programs are released. The route stage ends when the host first observes completion (10s polling plus event-loop delay), so its key list can include the restored bench time/weather before that poll. Late keys are observed at rendered hooks; transient programs created and deleted entirely between observations would be outside this list. The following lists preserve each program name plus a unique SHA-256 key prefix; the complete, untruncated cacheKey, stage and first observed poseIndex are in diagnostics.latePrograms (0=C1/walk, 1=C1/high, …, 15=C8/high; −1=before the first teleport).

- **T0/1**: `landuse_ground#4513fa8103c5` (route), `lambert#ebad7838c69d` (route), `lm_slate#0ebfc6a13e26` (route), `lm_glass#d5ced98d936e` (route), `lm_flat#6fd1b968128b` (route), `lm_cutout#ce794168ad70` (route), `lm_cutout#c2a56b6b4e45` (route), `lm_museum_zinc#fbd0880365ed` (route), `lm_sign#f107f4eee48e` (route), `lm_museum_zinc#b2673ff7d04d` (route), `lm_sign#d6b7aa9cee2c` (route), `BakedMaterial.003#40daba152920` (route), `BakedMaterial.003#eef5642cbd81` (route), `lambert#710e3dc0f686` (route), `lm_bronze#305c34e2af73` (route), `basic#993e0cc7501e` (route), `basic#e5c2a2c6cd92` (route), `physical#75971227b791` (route), `sprite#646e0680c0dc` (route), `basic#de8a5f7bb905` (route), `physical#56e3ea355de5` (route), `lambert#5161f6a7da02` (route).
- **T1/1**: `lm_museum_zinc#29f2c647980b` (route), `lm_sign#61b98d6c06a4` (route), `Material_0.003#c6f5765bb1b6` (route), `lambert#2ce408820b1c` (route), `BakedMaterial.003#1e5405eced10` (route), `lambert#af7698641c96` (route), `lm_bronze#7cc5399312c3` (route), `basic#84192723fcb4` (route), `basic#e17bec7f3bf7` (route), `physical#5ad602341adb` (route), `sprite#9c81ce0729db` (route), `basic#c009a3b0392c` (route), `physical#c938cd57573b` (route).
- **T1/2**: `landuse_ground#b5b1de9e42e0` (route), `lambert#e4e3a8f989aa` (route), `Material_0.003#c6f5765bb1b6` (route), `lambert#2ce408820b1c` (route), `lm_slate#cedcb685839d` (route), `lm_glass#3845cadc350c` (route), `lm_flat#2896d37c418c` (route), `lm_nn_detail#85c80fba8460` (route), `lm_nn_detail#ebcd5ccba215` (route), `lm_museum_zinc#b966a6120520` (route), `lm_sign#a37d71b2748a` (route), `lm_museum_zinc#29f2c647980b` (route), `lm_sign#61b98d6c06a4` (route), `BakedMaterial.003#1e5405eced10` (route), `lambert#af7698641c96` (route), `lm_bronze#7cc5399312c3` (route), `basic#84192723fcb4` (route), `basic#e17bec7f3bf7` (route), `physical#5ad602341adb` (route), `sprite#9c81ce0729db` (route), `basic#c009a3b0392c` (route), `physical#c938cd57573b` (route).
- **T1-phone/1**: `Material_0.003#c6f5765bb1b6` (route), `lambert#2ce408820b1c` (route), `lm_slate#cedcb685839d` (route), `lm_glass#3845cadc350c` (route), `lm_flat#2896d37c418c` (route), `lm_cutout#85c80fba8460` (route), `lm_cutout#ebcd5ccba215` (route), `lm_museum_zinc#b966a6120520` (route), `lm_sign#a37d71b2748a` (route), `lambert#af7698641c96` (route), `lm_museum_zinc#29f2c647980b` (route), `lm_sign#61b98d6c06a4` (route), `lm_bronze#7cc5399312c3` (route), `basic#84192723fcb4` (route), `basic#e17bec7f3bf7` (route), `BakedMaterial.003#1e5405eced10` (route), `physical#5ad602341adb` (route), `sprite#9c81ce0729db` (route), `basic#c009a3b0392c` (route), `physical#c938cd57573b` (route).
- **T2/1**: `landuse_ground#82281eba1829` (route), `lambert#761ce0f137e3` (route), `physical#183977676212` (route), `depth#3aa071580668` (route), `depth#92f7ddc3a5e8` (route), `depth#f578a11ef2d4` (route), `lm_stucco#f89acebab457` (route), `lm_flat#5e478f9d0505` (route), `lm_glass#1925f2f98dab` (route), `lm_sign#ae7ab1887767` (route), `lm_nn_detail#8789b069f0b1` (route), `lm_nn_detail#4fb41e9fc9ea` (route), `lm_museum_zinc#52bab83aefc7` (route), `lm_sign#fe2f276deb70` (route), `lm_museum_zinc#93f2960bd36d` (route), `lm_sign#75304f779564` (route), `qh_wood#a2227bb838fc` (route), `lm_bronze#746f555f7e2e` (route), `basic#df7a437e83ea` (route), `basic#e4f86cd6de09` (route), `lambert#248bc4f23819` (route), `physical#272d9592e3af` (route), `sprite#205ab01ba596` (route), `basic#5b38690a9454` (route), `physical#873839a29ca8` (route), `physical#4a1a8eab3b38` (route), `sprite#1f13ac57da4e` (route), `basic#8caf6765adae` (route), `physical#5bc4bae9d401` (route), `basic#3ad43d5fa634` (route), `basic#db383da9f69c` (route), `basic#2f11a9ab71a7` (route), `11#c45d796be731` (route), `13#dc6a526c48fa` (route), `13#84e279a24182` (route), `13#30dad04e1f66` (route), `13#659a18d4709f` (route), `13#438a485d1ffd` (route), `13#16808ce99dc8` (route), `16#7cc19b3b2cac` (route), `lambert#494bba86b7cd` (route), `basic#5003e29ea727` (route), `basic#d234a1d4b927` (route), `7#0aa8360e6f4b` (route), `basic#50c99004aa6a` (route).
- **T2M/1**: `Material_0.003#9e35faaa7c16` (route), `lambert#abd06ed074d8` (route), `landuse_ground#82281eba1829` (route), `lambert#761ce0f137e3` (route), `lm_slate#f89acebab457` (route), `lm_glass#1925f2f98dab` (route), `lm_flat#5e478f9d0505` (route), `depth#f578a11ef2d4` (route), `physical#183977676212` (route), `lm_museum_zinc#52bab83aefc7` (route), `lm_sign#fe2f276deb70` (route), `lm_museum_zinc#93f2960bd36d` (route), `lm_sign#75304f779564` (route), `lm_sign#ae7ab1887767` (route), `depth#3aa071580668` (route), `depth#92f7ddc3a5e8` (route), `BakedMaterial.003#d72928a1b5a9` (route), `lambert#248bc4f23819` (route), `lambert#b48559892243` (route), `cellAtlas#6145a31645f5` (route), `qh_wood#a2227bb838fc` (route), `lambert#8f6de4a300ef` (route), `lambert#842a6568acbb` (route), `lm_bronze#746f555f7e2e` (route), `basic#df7a437e83ea` (route), `basic#e4f86cd6de09` (route), `physical#272d9592e3af` (route), `sprite#205ab01ba596` (route), `basic#5b38690a9454` (route), `physical#873839a29ca8` (route), `physical#4a1a8eab3b38` (route), `sprite#1f13ac57da4e` (route), `basic#8caf6765adae` (route), `physical#5bc4bae9d401` (route), `basic#3ad43d5fa634` (route), `basic#db383da9f69c` (route), `basic#2f11a9ab71a7` (route), `11#c45d796be731` (route), `13#dc6a526c48fa` (route), `13#84e279a24182` (route), `13#30dad04e1f66` (route), `13#659a18d4709f` (route), `13#438a485d1ffd` (route), `13#16808ce99dc8` (route), `16#7cc19b3b2cac` (route), `lambert#494bba86b7cd` (route), `basic#5003e29ea727` (route), `7#0aa8360e6f4b` (route).
- **T3/1**: `depth#f578a11ef2d4` (route), `landuse_ground#82281eba1829` (route), `lambert#761ce0f137e3` (route), `physical#183977676212` (route), `depth#3aa071580668` (route), `qh_wood#a2227bb838fc` (route), `lm_bronze#746f555f7e2e` (route), `lambert#ae7ab1887767` (route), `basic#df7a437e83ea` (route), `basic#e4f86cd6de09` (route), `lambert#248bc4f23819` (route), `physical#272d9592e3af` (route), `sprite#205ab01ba596` (route), `basic#5b38690a9454` (route), `physical#873839a29ca8` (route), `physical#4a1a8eab3b38` (route), `sprite#1f13ac57da4e` (route), `basic#8caf6765adae` (route), `physical#5bc4bae9d401` (route), `basic#3ad43d5fa634` (route), `basic#db383da9f69c` (route), `11#c45d796be731` (route), `13#dc6a526c48fa` (route), `13#84e279a24182` (route), `13#30dad04e1f66` (route), `13#659a18d4709f` (route), `13#438a485d1ffd` (route), `13#16808ce99dc8` (route), `16#7cc19b3b2cac` (route), `lambert#494bba86b7cd` (route), `basic#5003e29ea727` (route), `7#0aa8360e6f4b` (route), `basic#50c99004aa6a` (route), `physical#019f20490074` (leak).

Known reference: **X0dFUFU** T1 flag-off 12 late keys versus core 18; this run is flag-off. Its T3 atlas pending=1/required=110 prevented a valid settled measurement; it is not a zero-late reference. XB3BFUFU per-pool mip skip and XB7FUFU N1 shadows with gfx2=actors are known, not new QA6 findings; default flag-off runs do not exercise those paths.

T1 versus T3 (median of available boots): Start programs **81 versus 173**, after-route **94.5 versus 205**, unique new keys after Start **17.5 versus 33**. This compares pipeline structure; no compile-time or GPU-speed verdict is drawn. T3's known prior X0dFU off drive had 36 late keys (KNOWLEDGE.md:11619); later X0dFUFU's T3 attempt was blocked by atlas, so neither is a matched-route reference.

## Memory and repeat-route retention

Heap is performance.memory.usedJSHeapSize with precise-memory-info; no forced GC. Counts are renderer.info.memory and a full scene traversal. Cycles are C1→C6→C1, three times, 20 s per teleport, sampled back at C1 on the first T1/T3 boot; repeats retain Start/after-route checkpoints. A leak finding requires >5% growth in both cycle1→2 and cycle2→3 for the same metric; a single increase or bounded retained cache is not labelled a leak. Heap includes bench and QA observation objects.

| Boot / checkpoint | Heap MiB | Geometries | Textures | Scene objects | Programs |
| --- | --- | --- | --- | --- | --- |
| T1/1 Start | 380.16 | 566 | 100 | 2347 | 82 |
| T1/1 afterRoute | 496.92 | 1005 | 171 | 2575 | 94 |
| T1/1 cycle1-C1 | 428.02 | 1124 | 181 | 2605 | 94 |
| T1/1 cycle2-C1 | 448.23 | 1129 | 185 | 2659 | 94 |
| T1/1 cycle3-C1 | 423.25 | 1130 | 183 | 2665 | 94 |
| T1/2 Start | 411.06 | 561 | 99 | 2317 | 80 |
| T1/2 afterRoute | 446.58 | 1015 | 182 | 2755 | 95 |
| T3/1 Start | 524.02 | 528 | 133 | 2375 | 173 |
| T3/1 afterRoute | 607.41 | 863 | 219 | 2701 | 205 |
| T3/1 cycle1-C1 | 695.62 | 949 | 237 | 2793 | 207 |
| T3/1 cycle2-C1 | 605.34 | 957 | 239 | 2847 | 207 |
| T3/1 cycle3-C1 | 621.5 | 953 | 235 | 2621 | 207 |

| Boot | Metric | Cycle1→2 growth | Cycle2→3 growth | Leak criterion |
| --- | --- | --- | --- | --- |
| T1/1 | heap | 4.72% | -5.57% | not exceeded |
| T1/1 | geometries | 0.44% | 0.09% | not exceeded |
| T1/1 | textures | 2.21% | -1.08% | not exceeded |
| T1/1 | scene objects | 2.07% | 0.23% | not exceeded |
| T3/1 | heap | -12.98% | 2.67% | not exceeded |
| T3/1 | geometries | 0.84% | -0.42% | not exceeded |
| T3/1 | textures | 0.84% | -1.67% | not exceeded |
| T3/1 | scene objects | 1.93% | -7.94% | not exceeded |

## Subsystem allocation (information only)

T1 and T3 split(true) uses the game's same-frame draw attribution. Values below are from the latest captured split for each C1/C5 camera, compared with the provisional SHARES allocation of that profile's full budget. Over-share groups are information only. CPU shares need a render-side A/B and remain skipped:missing. Unattributed other is not assigned a share. Full splits and submitted mesh/material paths are in each boot's diagnostics.splits and diagnostics.drawGraphs.

| Boot | Scene | Group | Provisional share | Calls / share limit (info) | Triangles / share limit (info) |
| --- | --- | --- | --- | --- | --- |
| T1/1 | C1/walk | kits | 35% | 188 / 63 (2.98×, over share) | 520,352 / 350,000 (1.49×, over share) |
| T1/1 | C1/walk | street | 15% | 63 / 27 (2.33×, over share) | 433,094 / 150,000 (2.89×, over share) |
| T1/1 | C1/walk | veg | 10% | 22 / 18 (1.22×, over share) | 106,260 / 100,000 (1.06×, over share) |
| T1/1 | C1/walk | landmarks | 10% | 42 / 18 (2.33×, over share) | 50,436 / 100,000 (0.5×) |
| T1/1 | C1/walk | traffic_npc_actors | 15% | 48 / 27 (1.78×, over share) | 84,996 / 150,000 (0.57×) |
| T1/1 | C1/walk | water_sky_hlod_cityx | 10% | 8 / 18 (0.44×) | 41,802 / 100,000 (0.42×) |
| T1/1 | C1/walk | post_ui | 5% | 0 / 9 (0×) | 0 / 50,000 (0×) |
| T1/1 | C1/high | kits | 35% | 23 / 63 (0.37×) | 129,634 / 350,000 (0.37×) |
| T1/1 | C1/high | street | 15% | 39 / 27 (1.44×, over share) | 510,455 / 150,000 (3.4×, over share) |
| T1/1 | C1/high | veg | 10% | 16 / 18 (0.89×) | 109,330 / 100,000 (1.09×, over share) |
| T1/1 | C1/high | landmarks | 10% | 11 / 18 (0.61×) | 6,400 / 100,000 (0.06×) |
| T1/1 | C1/high | traffic_npc_actors | 15% | 45 / 27 (1.67×, over share) | 94,394 / 150,000 (0.63×) |
| T1/1 | C1/high | water_sky_hlod_cityx | 10% | 6 / 18 (0.33×) | 31,406 / 100,000 (0.31×) |
| T1/1 | C1/high | post_ui | 5% | 0 / 9 (0×) | 0 / 50,000 (0×) |
| T1/1 | C5/walk | kits | 35% | 290 / 63 (4.6×, over share) | 830,099 / 350,000 (2.37×, over share) |
| T1/1 | C5/walk | street | 15% | 96 / 27 (3.56×, over share) | 469,514 / 150,000 (3.13×, over share) |
| T1/1 | C5/walk | veg | 10% | 25 / 18 (1.39×, over share) | 61,146 / 100,000 (0.61×) |
| T1/1 | C5/walk | landmarks | 10% | 76 / 18 (4.22×, over share) | 77,892 / 100,000 (0.78×) |
| T1/1 | C5/walk | traffic_npc_actors | 15% | 51 / 27 (1.89×, over share) | 82,374 / 150,000 (0.55×) |
| T1/1 | C5/walk | water_sky_hlod_cityx | 10% | 10 / 18 (0.56×) | 82,801 / 100,000 (0.83×) |
| T1/1 | C5/walk | post_ui | 5% | 0 / 9 (0×) | 0 / 50,000 (0×) |
| T1/1 | C5/high | kits | 35% | 38 / 63 (0.6×) | 152,254 / 350,000 (0.44×) |
| T1/1 | C5/high | street | 15% | 47 / 27 (1.74×, over share) | 446,680 / 150,000 (2.98×, over share) |
| T1/1 | C5/high | veg | 10% | 16 / 18 (0.89×) | 65,140 / 100,000 (0.65×) |
| T1/1 | C5/high | landmarks | 10% | 0 / 18 (0×) | 0 / 100,000 (0×) |
| T1/1 | C5/high | traffic_npc_actors | 15% | 20 / 27 (0.74×) | 80,793 / 150,000 (0.54×) |
| T1/1 | C5/high | water_sky_hlod_cityx | 10% | 9 / 18 (0.5×) | 72,393 / 100,000 (0.72×) |
| T1/1 | C5/high | post_ui | 5% | 0 / 9 (0×) | 0 / 50,000 (0×) |
| T1/2 | C1/walk | kits | 35% | 188 / 63 (2.98×, over share) | 520,352 / 350,000 (1.49×, over share) |
| T1/2 | C1/walk | street | 15% | 63 / 27 (2.33×, over share) | 433,092 / 150,000 (2.89×, over share) |
| T1/2 | C1/walk | veg | 10% | 22 / 18 (1.22×, over share) | 106,260 / 100,000 (1.06×, over share) |
| T1/2 | C1/walk | landmarks | 10% | 42 / 18 (2.33×, over share) | 50,436 / 100,000 (0.5×) |
| T1/2 | C1/walk | traffic_npc_actors | 15% | 46 / 27 (1.7×, over share) | 83,030 / 150,000 (0.55×) |
| T1/2 | C1/walk | water_sky_hlod_cityx | 10% | 5 / 18 (0.28×) | 28,590 / 100,000 (0.29×) |
| T1/2 | C1/walk | post_ui | 5% | 0 / 9 (0×) | 0 / 50,000 (0×) |
| T1/2 | C1/high | kits | 35% | 23 / 63 (0.37×) | 129,634 / 350,000 (0.37×) |
| T1/2 | C1/high | street | 15% | 39 / 27 (1.44×, over share) | 510,455 / 150,000 (3.4×, over share) |
| T1/2 | C1/high | veg | 10% | 16 / 18 (0.89×) | 109,330 / 100,000 (1.09×, over share) |
| T1/2 | C1/high | landmarks | 10% | 11 / 18 (0.61×) | 6,400 / 100,000 (0.06×) |
| T1/2 | C1/high | traffic_npc_actors | 15% | 45 / 27 (1.67×, over share) | 94,394 / 150,000 (0.63×) |
| T1/2 | C1/high | water_sky_hlod_cityx | 10% | 6 / 18 (0.33×) | 31,406 / 100,000 (0.31×) |
| T1/2 | C1/high | post_ui | 5% | 0 / 9 (0×) | 0 / 50,000 (0×) |
| T1/2 | C5/walk | kits | 35% | 290 / 63 (4.6×, over share) | 830,099 / 350,000 (2.37×, over share) |
| T1/2 | C5/walk | street | 15% | 96 / 27 (3.56×, over share) | 469,528 / 150,000 (3.13×, over share) |
| T1/2 | C5/walk | veg | 10% | 25 / 18 (1.39×, over share) | 61,146 / 100,000 (0.61×) |
| T1/2 | C5/walk | landmarks | 10% | 76 / 18 (4.22×, over share) | 77,892 / 100,000 (0.78×) |
| T1/2 | C5/walk | traffic_npc_actors | 15% | 47 / 27 (1.74×, over share) | 77,007 / 150,000 (0.51×) |
| T1/2 | C5/walk | water_sky_hlod_cityx | 10% | 10 / 18 (0.56×) | 82,801 / 100,000 (0.83×) |
| T1/2 | C5/walk | post_ui | 5% | 0 / 9 (0×) | 0 / 50,000 (0×) |
| T1/2 | C5/high | kits | 35% | 38 / 63 (0.6×) | 152,254 / 350,000 (0.44×) |
| T1/2 | C5/high | street | 15% | 47 / 27 (1.74×, over share) | 446,702 / 150,000 (2.98×, over share) |
| T1/2 | C5/high | veg | 10% | 16 / 18 (0.89×) | 65,140 / 100,000 (0.65×) |
| T1/2 | C5/high | landmarks | 10% | 0 / 18 (0×) | 0 / 100,000 (0×) |
| T1/2 | C5/high | traffic_npc_actors | 15% | 18 / 27 (0.67×) | 77,991 / 150,000 (0.52×) |
| T1/2 | C5/high | water_sky_hlod_cityx | 10% | 9 / 18 (0.5×) | 72,393 / 100,000 (0.72×) |
| T1/2 | C5/high | post_ui | 5% | 0 / 9 (0×) | 0 / 50,000 (0×) |
| T3/1 | C1/walk | kits | 35% | 131 / 227.5 (0.58×) | 640,347 / 2,100,000 (0.3×) |
| T3/1 | C1/walk | street | 15% | 68 / 97.5 (0.7×) | 1,013,000 / 900,000 (1.13×, over share) |
| T3/1 | C1/walk | veg | 10% | 24 / 65 (0.37×) | 400,032 / 600,000 (0.67×) |
| T3/1 | C1/walk | landmarks | 10% | 41 / 65 (0.63×) | 110,432 / 600,000 (0.18×) |
| T3/1 | C1/walk | traffic_npc_actors | 15% | 48 / 97.5 (0.49×) | 97,778 / 900,000 (0.11×) |
| T3/1 | C1/walk | water_sky_hlod_cityx | 10% | 5 / 65 (0.08×) | 28,590 / 600,000 (0.05×) |
| T3/1 | C1/walk | post_ui | 5% | 0 / 32.5 (0×) | 0 / 300,000 (0×) |
| T3/1 | C1/high | kits | 35% | 84 / 227.5 (0.37×) | 527,164 / 2,100,000 (0.25×) |
| T3/1 | C1/high | street | 15% | 68 / 97.5 (0.7×) | 1,630,093 / 900,000 (1.81×, over share) |
| T3/1 | C1/high | veg | 10% | 33 / 65 (0.51×) | 789,990 / 600,000 (1.32×, over share) |
| T3/1 | C1/high | landmarks | 10% | 31 / 65 (0.48×) | 47,882 / 600,000 (0.08×) |
| T3/1 | C1/high | traffic_npc_actors | 15% | 65 / 97.5 (0.67×) | 149,578 / 900,000 (0.17×) |
| T3/1 | C1/high | water_sky_hlod_cityx | 10% | 5 / 65 (0.08×) | 28,590 / 600,000 (0.05×) |
| T3/1 | C1/high | post_ui | 5% | 0 / 32.5 (0×) | 0 / 300,000 (0×) |
| T3/1 | C5/walk | kits | 35% | 177 / 227.5 (0.78×) | 900,967 / 2,100,000 (0.43×) |
| T3/1 | C5/walk | street | 15% | 100 / 97.5 (1.03×, over share) | 1,085,662 / 900,000 (1.21×, over share) |
| T3/1 | C5/walk | veg | 10% | 27 / 65 (0.42×) | 348,719 / 600,000 (0.58×) |
| T3/1 | C5/walk | landmarks | 10% | 74 / 65 (1.14×, over share) | 180,272 / 600,000 (0.3×) |
| T3/1 | C5/walk | traffic_npc_actors | 15% | 70 / 97.5 (0.72×) | 110,936 / 900,000 (0.12×) |
| T3/1 | C5/walk | water_sky_hlod_cityx | 10% | 19 / 65 (0.29×) | 567,030 / 600,000 (0.95×) |
| T3/1 | C5/walk | post_ui | 5% | 0 / 32.5 (0×) | 0 / 300,000 (0×) |
| T3/1 | C5/high | kits | 35% | 47 / 227.5 (0.21×) | 360,284 / 2,100,000 (0.17×) |
| T3/1 | C5/high | street | 15% | 53 / 97.5 (0.54×) | 1,163,154 / 900,000 (1.29×, over share) |
| T3/1 | C5/high | veg | 10% | 18 / 65 (0.28×) | 357,537 / 600,000 (0.6×) |
| T3/1 | C5/high | landmarks | 10% | 0 / 65 (0×) | 0 / 600,000 (0×) |
| T3/1 | C5/high | traffic_npc_actors | 15% | 40 / 97.5 (0.41×) | 110,072 / 900,000 (0.12×) |
| T3/1 | C5/high | water_sky_hlod_cityx | 10% | 11 / 65 (0.17×) | 270,464 / 600,000 (0.45×) |
| T3/1 | C5/high | post_ui | 5% | 0 / 32.5 (0×) | 0 / 300,000 (0×) |

### Submitted mesh/material samples

Read-only renderBufferDirect observation captures one frame after about 5 s at a pose. These are attribution samples, not per-scene p95 values; identical unnamed paths/material types are aggregated and their example position does not identify every mesh. T0 captured C1/C5 only; later boots capture every pose. No unnamed object is assigned to a building group by shape.

| Boot / pose | Largest call contributors (path; material; observed calls) | Largest triangle contributors (path; observed tris) |
| --- | --- | --- |
| T0/1 C1/walk | Mesh; MeshLambertMaterial; 46 · Group/Mesh; MeshLambertMaterial; 13 · Group/Mesh; MeshBasicMaterial; 6 | ground_local; 80,000 · horizon_ground; 63,560 · ground_lake; 61,226 |
| T0/1 C5/walk | Mesh; MeshLambertMaterial; 56 · Group/Mesh; MeshLambertMaterial; 34 · Group/Mesh; MeshBasicMaterial; 12 | ground_local; 80,000 · horizon_ground; 63,560 · ground_lake; 61,226 |
| T1/1 C1/walk | Mesh; MeshLambertMaterial; 41 · Group/Mesh; MeshLambertMaterial; 13 · Mesh; cellAtlas; 5 | ground_local; 80,000 · horizon_ground; 63,560 · ground_lake; 61,226 |
| T1/1 C2/walk | Mesh; MeshLambertMaterial; 47 · Group/Mesh; MeshLambertMaterial; 27 · Group/Mesh; MeshLambertMaterial; 18 | ground_local; 80,000 · horizon_ground; 63,560 · ground_lake; 61,226 |
| T1/1 C5/walk | Mesh; MeshLambertMaterial; 49 · Group/Mesh; MeshLambertMaterial; 18 · Group/Mesh; MeshLambertMaterial; 16 | ground_local; 80,000 · horizon_ground; 63,560 · ground_lake; 61,226 |
| T1/2 C1/walk | Mesh; MeshLambertMaterial; 41 · Group/Mesh; MeshLambertMaterial; 13 · Mesh; cellAtlas; 5 | ground_local; 80,000 · horizon_ground; 63,560 · ground_lake; 61,226 |
| T1/2 C2/walk | Mesh; MeshLambertMaterial; 48 · Group/Mesh; MeshLambertMaterial; 27 · Group/Mesh; MeshLambertMaterial; 18 | ground_local; 80,000 · horizon_ground; 63,560 · ground_lake; 61,226 |
| T1/2 C5/walk | Mesh; MeshLambertMaterial; 49 · Group/Mesh; MeshLambertMaterial; 18 · Group/Mesh; MeshLambertMaterial; 16 | ground_local; 80,000 · horizon_ground; 63,560 · ground_lake; 61,226 |
| T1-phone/1 C1/walk | Mesh; MeshLambertMaterial; 20 · Group/Mesh; MeshLambertMaterial; 9 · Mesh; MeshLambertMaterial; 5 | ground_local; 80,000 · horizon_ground; 63,560 · props_bikes_far; 43,172 |
| T1-phone/1 C2/walk | Group/Mesh; MeshLambertMaterial; 10 · Group/Group/Mesh; MeshLambertMaterial; 8 · Group/Mesh; MeshBasicMaterial; 7 | ground_local; 80,000 · horizon_ground; 63,560 · ground_lake; 61,226 |
| T1-phone/1 C5/walk | Mesh; MeshLambertMaterial; 14 · mrgm1_2,-3; MeshLambertMaterial; 3 · Mesh; cellAtlas; 3 | ground_local; 80,000 · horizon_ground; 63,560 · ground_lake; 61,226 |
| T2/1 C1/walk | Mesh; MeshLambertMaterial; 43 · Group/Mesh; MeshLambertMaterial; 13 · Mesh; MeshDepthMaterial; 8 | horizon_ground; 250,408 · ground_local; 180,000 · props_bikes_far; 107,242 |
| T2/1 C2/walk | Mesh; MeshLambertMaterial; 51 · Group/Mesh; MeshLambertMaterial; 45 · Group/Mesh; MeshBasicMaterial; 21 | horizon_ground; 250,408 · ground_local; 180,000 · props_furniture_far; 90,504 |
| T2/1 C5/walk | Mesh; MeshLambertMaterial; 53 · Group/Mesh; MeshLambertMaterial; 34 · Mesh; ShaderMaterial; 18 | horizon_ground; 250,408 · ground_local; 180,000 · horizon_hlod/horizon_r3s6; 98,091 |
| T2M/1 C1/walk | Mesh; MeshLambertMaterial; 23 · Group/Mesh; MeshLambertMaterial; 9 · mrgm1_0,-1; cellAtlas; 6 | horizon_ground; 250,408 · ground_local; 180,000 · props_bikes_far; 107,242 |
| T2M/1 C2/walk | Group/Mesh; MeshLambertMaterial; 10 · Group/Mesh; MeshBasicMaterial; 10 · Group/Group/Mesh; MeshLambertMaterial; 8 | horizon_ground; 250,408 · ground_local; 180,000 · horizon_hlod/horizon_r3s6; 112,579 |
| T2M/1 C5/walk | Mesh; ShaderMaterial; 17 · Mesh; MeshLambertMaterial; 16 · mrgm1_0,-1; cellAtlas; 6 | horizon_ground; 250,408 · ground_local; 180,000 · horizon_hlod/horizon_r3s6; 98,091 |
| T3/1 C1/walk | Mesh; MeshLambertMaterial; 38 · Group/Mesh; MeshLambertMaterial; 13 · mrgm1_1,-2; MeshLambertMaterial; 7 | horizon_ground; 250,408 · ground_local; 180,000 · props_bikes_far; 107,242 |
| T3/1 C2/walk | Mesh; MeshLambertMaterial; 43 · Group/Mesh; MeshLambertMaterial; 27 · Group/Mesh; MeshLambertMaterial; 18 | horizon_ground; 250,408 · ground_local; 180,000 · props_furniture_far; 90,504 |
| T3/1 C5/walk | Mesh; MeshLambertMaterial; 46 · Group/Mesh; MeshLambertMaterial; 18 · Mesh; ShaderMaterial; 18 | horizon_ground; 250,408 · ground_local; 180,000 · horizon_hlod/horizon_r3s6; 98,091 |

## Repeats: medians and spread

| Profile | Metric | Boot1 worst / boot2 worst | Median of boot worst values | Spread min…max |
| --- | --- | --- | --- | --- |
| T1 | Calls total | 713 / 717 | 715 | 713…717 |
| T1 | Calls main | 692 / 694 | 693 | 692…694 |
| T1 | Triangles total | 1,785,135 / 1,645,893 | 1,715,514 | 1,645,893…1,785,135 |
| T1 | Tex+geo+RT MiB | 341.11 / 341.11 | 341.11 | 341.11…341.11 |
| T1 | Render MP | 0.5184 / 0.5184 | 0.5184 | 0.5184…0.5184 |
| T1 | gfx2 tex MiB | 0 / 0 | 0 | 0…0 |
| T1 | Programs over Start | 13 / 15 | 14 | 13…15 |

Per-camera repeat spread: each structural entry is median [min…max] in the same units as the scene tables. Timing spread is normalized separately to each boot’s profile median, preserving the CPU-relative-only rule.

| Profile / camera | Calls total | Calls main | Triangles | Mem MiB | MP | Programs | Δ programs | P50 relative | P95 relative | CPU95 relative |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T1 C1/walk | 439.5 [437…442] | 416.5 [414…419] | 1,227,201 [1,225,230…1,229,172] | 329.19 [322.92…335.47] | 0.5184 [0.5184…0.5184] | 88 [87…89] | 7 [5…9] | 1.37 [1.26…1.48]× | 2.1 [1.94…2.27]× | 19.08 [16.26…21.9]× |
| T1 C1/high | 176 [176…176] | 153 [153…153] | 892,294 [892,293…892,295] | 341.11 [341.11…341.11] | 0.5184 [0.5184…0.5184] | 88 [88…88] | 7 [6…8] | 0.81 [0.76…0.86]× | 0.8 [0.65…0.94]× | 1.09 [0.96…1.22]× |
| T1 C2/walk | 715 [713…717] | 693 [692…694] | 1,591,880 [1,589,174…1,594,586] | 324.54 [322.51…326.57] | 0.5184 [0.5184…0.5184] | 90 [90…90] | 9 [8…10] | 1.59 [1.05…2.14]× | 2.39 [1.72…3.06]× | 14.96 [1.04…28.89]× |
| T1 C2/high | 125.5 [125…126] | 102.5 [102…103] | 892,309.5 [891,473…893,146] | 323.55 [320.42…326.68] | 0.5184 [0.5184…0.5184] | 90 [90…90] | 9 [8…10] | 0.91 [0.87…0.95]× | 1.5 [1.34…1.65]× | 1.3 [1.11…1.49]× |
| T1 C3/walk | 294.5 [294…295] | 271.5 [271…272] | 1,136,151 [1,135,028…1,137,274] | 324.87 [322.82…326.93] | 0.5184 [0.5184…0.5184] | 92 [92…92] | 11 [10…12] | 1.03 [0.95…1.1]× | 0.94 [0.9…0.97]× | 1.03 [0.99…1.06]× |
| T1 C3/high | 117 [116…118] | 94 [93…95] | 805,373 [803,683…807,063] | 325.08 [323.03…327.14] | 0.5184 [0.5184…0.5184] | 93 [93…93] | 12 [11…13] | 0.58 [0.5…0.66]× | 0.49 [0.46…0.52]× | 0.94 [0.88…0.99]× |
| T1 C4/walk | 206 [204…208] | 183 [181…185] | 931,206 [928,388…934,024] | 312.95 [309.7…316.19] | 0.5184 [0.5184…0.5184] | 94 [94…94] | 13 [12…14] | 1.16 [1.07…1.25]× | 0.88 [0.75…1]× | 0.76 [0.73…0.79]× |
| T1 C4/high | 138.5 [136…141] | 115.5 [113…118] | 956,609 [952,066…961,152] | 312.95 [309.7…316.19] | 0.5184 [0.5184…0.5184] | 94 [94…94] | 13 [12…14] | 0.83 [0.78…0.89]× | 0.92 [0.84…1]× | 1.19 [0.97…1.4]× |
| T1 C5/walk | 659.5 [656…663] | 636.5 [633…640] | 1,715,514 [1,645,893…1,785,135] | 320.04 [318.98…321.1] | 0.5184 [0.5184…0.5184] | 93.5 [93…94] | 12.5 [12…13] | 1.96 [1.91…2.01]× | 1.38 [1.37…1.4]× | 0.86 [0.86…0.87]× |
| T1 C5/high | 157.5 [156…159] | 134.5 [133…136] | 822,254 [820,508…824,000] | 320.29 [319.23…321.35] | 0.5184 [0.5184…0.5184] | 94 [94…94] | 13 [12…14] | 0.98 [0.91…1.05]× | 1.5 [1.29…1.71]× | 0.83 [0.65…1.01]× |
| T1 C6/walk | 115 [113…117] | 92.5 [91…94] | 440,160.5 [437,545…442,776] | 315.25 [314.18…316.32] | 0.5184 [0.5184…0.5184] | 93.5 [93…94] | 12.5 [12…13] | 0.7 [0.69…0.72]× | 0.93 [0.88…0.97]× | 7 [5.47…8.52]× |
| T1 C6/high | 92.5 [92…93] | 69.5 [69…70] | 451,864 [450,960…452,768] | 315.47 [314.39…316.54] | 0.5184 [0.5184…0.5184] | 94 [94…94] | 13 [12…14] | 0.6 [0.55…0.64]× | 0.5 [0.49…0.51]× | 2.62 [1.21…4.03]× |
| T1 C7/walk | 462.5 [458…467] | 441.5 [435…448] | 1,227,310.5 [1,202,688…1,251,933] | 316.44 [312.26…320.62] | 0.5184 [0.5184…0.5184] | 93 [93…93] | 12 [11…13] | 1.53 [1.46…1.59]× | 1.33 [1.29…1.37]× | 0.75 [0.69…0.81]× |
| T1 C7/high | 167.5 [166…169] | 144.5 [143…146] | 916,539.5 [915,099…917,980] | 325.09 [324.9…325.28] | 0.5184 [0.5184…0.5184] | 94.5 [94…95] | 13.5 [13…14] | 0.77 [0.77…0.78]× | 0.77 [0.68…0.85]× | 4.04 [0.95…7.13]× |
| T1 C8/walk | 440.5 [439…442] | 417.5 [416…419] | 1,240,158.5 [1,237,766…1,242,551] | 308.53 [307.41…309.65] | 0.5184 [0.5184…0.5184] | 93.5 [93…94] | 12.5 [11…14] | 1.2 [1.18…1.22]× | 1.31 [1.24…1.37]× | 4.22 [0.85…7.6]× |
| T1 C8/high | 308.5 [307…310] | 285.5 [284…287] | 1,145,309.5 [1,143,655…1,146,964] | 318.9 [318.78…319.01] | 0.5184 [0.5184…0.5184] | 95 [95…95] | 14 [13…15] | 1.22 [1.09…1.36]× | 0.95 [0.87…1.03]× | 0.78 [0.75…0.81]× |

## Findings

Findings aggregate each structural metric/profile at its worst observed camera, while scene tables retain all affected cameras. Only threshold violations, persistent leak growth, excess late keys, relative CPU hot spots and bench/JS errors count below. Known entries are labelled known and excluded from new counts. No fixes were made. Status CONFIRMED requires the same violation in a second boot; all single-boot observations remain seen-once. XS/S/M/L estimate one local change / one module / several subsystems / architectural work; they are not authorizations.

| ID | Sev | Status | Title | Repro (URL + seed + viewport + scene) | Evidence | file:line hypothesis | Fix size | Owner | Known? |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| QA6-01 | S2 | CONFIRMED | T1 Calls main observed 694/140 (4.96×); median 693 [692…694] | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=1&qaProfile=T1; seed 314159; 960×540@1; C2/walk | [bench_T1_1.json](/work/evidence/qa6/bench_T1_1.json), [bench_T1_2.json](/work/evidence/qa6/bench_T1_2.json) | js/world.js:22730 — The mrgm material buckets and remaining separate Lambert meshes in the draw graph each submit main-pass draws. | M | free | new |
| QA6-02 | S2 | CONFIRMED | T1 Calls total observed 717/180 (3.98×); median 715 [713…717] | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=1&qaProfile=T1; seed 314159; 960×540@1; C2/walk | [bench_T1_1.json](/work/evidence/qa6/bench_T1_1.json), [bench_T1_2.json](/work/evidence/qa6/bench_T1_2.json) | js/world.js:22684 — The static merge filters and material UUID buckets preserve separate draws for transparent/unsupported meshes and distinct mapped materials, matching the recorded Lambert and mrgm submissions. | M | free | new |
| QA6-03 | S2 | CONFIRMED | T1 Programs over Start observed 15/6 (2.5×); median 14 [13…15] | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=1&qaProfile=T1; seed 314159; 960×540@1; C8/high | [supplement_T1_1.json](/work/evidence/qa6/supplement_T1_1.json), [supplement_T1_2.json](/work/evidence/qa6/supplement_T1_2.json) | js/warmup.js:71 — The default warm-up has a 1500ms deadline; later draws compile the lm_*/landuse/asset variants listed in the key evidence. | M | XB4HFUFU | new |
| QA6-04 | S2 | CONFIRMED | T1 Triangles total observed 1,785,135/1,000,000 (1.79×); median 1,715,514 [1,645,893…1,785,135] | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=1&qaProfile=T1; seed 314159; 960×540@1; C5/walk | [bench_T1_1.json](/work/evidence/qa6/bench_T1_1.json), [bench_T1_2.json](/work/evidence/qa6/bench_T1_2.json) | js/world.js:929 — Ground_local (world.js:929), ground_lake and horizon ground each submit large fixed grids; mrg/fab buckets and props instance batches add to the recorded total. | M | free | new |
| QA6-05 | S2 | seen-once | T1-phone Calls main observed 318/140 (2.27×) | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=1&qaProfile=T1; seed 314159; 390×844@1; C2/walk | [bench_T1-phone_1.json](/work/evidence/qa6/bench_T1-phone_1.json) | js/world.js:22730 — The mrgm material buckets and remaining separate Lambert meshes in the draw graph each submit main-pass draws. | M | free | new |
| QA6-06 | S2 | seen-once | T1-phone Calls total observed 340/180 (1.89×) | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=1&qaProfile=T1; seed 314159; 390×844@1; C2/walk | [bench_T1-phone_1.json](/work/evidence/qa6/bench_T1-phone_1.json) | js/world.js:22684 — The static merge filters and material UUID buckets preserve separate draws for transparent/unsupported meshes and distinct mapped materials, matching the recorded Lambert and mrgm submissions. | M | free | new |
| QA6-07 | S2 | seen-once | T1-phone Programs over Start observed 13/6 (2.17×) | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=1&qaProfile=T1; seed 314159; 390×844@1; C5/walk | [supplement_T1-phone_1.json](/work/evidence/qa6/supplement_T1-phone_1.json) | js/warmup.js:71 — The default warm-up has a 1500ms deadline; later draws compile the lm_*/landuse/asset variants listed in the key evidence. | M | XB4HFUFU | new |
| QA6-08 | S2 | seen-once | T2M Calls main observed 286/180 (1.59×) | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=2&qaProfile=T2M; seed 314159; 390×844@1; C2/walk | [bench_T2M_1.json](/work/evidence/qa6/bench_T2M_1.json) | js/world.js:22730 — The mrgm material buckets and remaining separate Lambert meshes in the draw graph each submit main-pass draws. | M | free | new |
| QA6-09 | S2 | seen-once | T2M Programs over Start observed 43/8 (5.38×) | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=2&qaProfile=T2M; seed 314159; 390×844@1; C8/high | [supplement_T2M_1.json](/work/evidence/qa6/supplement_T2M_1.json) | js/warmup.js:71 — The default warm-up has a 1500ms deadline; later draws compile the lm_*/landuse/asset variants listed in the key evidence. | M | XB4HFUFU | new |
| QA6-10 | S2 | seen-once | T2M Tex+geo+RT MiB observed 786.81/450 (1.75×) | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=2&qaProfile=T2M; seed 314159; 390×844@1; C1/high | [bench_T2M_1.json](/work/evidence/qa6/bench_T2M_1.json) | js/world.js:274 — World procedural texture resolution and retained static geometry contribute both large components of the byte scan; this is an allocation hypothesis, not driver-memory attribution. | M | free | new |
| QA6-11 | S2 | seen-once | T2M Triangles total observed 2,958,826/1,800,000 (1.64×) | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=2&qaProfile=T2M; seed 314159; 390×844@1; C3/high | [bench_T2M_1.json](/work/evidence/qa6/bench_T2M_1.json) | js/world.js:929 — Ground_local (world.js:929), ground_lake and horizon ground each submit large fixed grids; mrg/fab buckets and props instance batches add to the recorded total. | M | free | new |
| QA6-12 | S2 | seen-once | T3 Calls main observed 609/380 (1.6×) | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=3&qaProfile=T3; seed 314159; 960×540@1; C2/walk | [bench_T3_1.json](/work/evidence/qa6/bench_T3_1.json) | js/world.js:22730 — The mrgm material buckets and remaining separate Lambert meshes in the draw graph each submit main-pass draws. | M | free | new |
| QA6-13 | S2 | seen-once | T3 Programs over Start observed 33/12 (2.75×) | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=3&qaProfile=T3; seed 314159; 960×540@1; C8/high | [supplement_T3_1.json](/work/evidence/qa6/supplement_T3_1.json) | js/warmup.js:71 — The default warm-up has a 1500ms deadline; later draws compile the lm_*/landuse/asset variants listed in the key evidence. | M | XB4HFUFU | new |
| QA6-14 | S3 | seen-once | T0 Calls total observed 594/120 (4.95×) | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=0&qaProfile=T0; seed 314159; 960×540@1; C2/walk | [bench_T0_1.json](/work/evidence/qa6/bench_T0_1.json) | js/world.js:22684 — The static merge filters and material UUID buckets preserve separate draws for transparent/unsupported meshes and distinct mapped materials, matching the recorded Lambert and mrgm submissions. | M | free | new |
| QA6-15 | S3 | seen-once | T0 Programs over Start observed 14/4 (3.5×) | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=0&qaProfile=T0; seed 314159; 960×540@1; C6/high | [supplement_T0_1.json](/work/evidence/qa6/supplement_T0_1.json) | js/warmup.js:71 — The default warm-up has a 1500ms deadline; later draws compile the lm_*/landuse/asset variants listed in the key evidence. | M | XB4HFUFU | new |
| QA6-16 | S3 | seen-once | T0 Render MP observed 0.5184/0.5 (1.04×) | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=0&qaProfile=T0; seed 314159; 960×540@1; C1/walk | [bench_T0_1.json](/work/evidence/qa6/bench_T0_1.json) | js/main.js:121 — The drawing buffer is viewport times renderer DPR; T0 starts at DPR 1. | XS | free | new |
| QA6-17 | S3 | seen-once | T0 Tex+geo+RT MiB observed 315.78/200 (1.58×) | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=0&qaProfile=T0; seed 314159; 960×540@1; C1/high | [bench_T0_1.json](/work/evidence/qa6/bench_T0_1.json) | js/world.js:274 — World procedural texture resolution and retained static geometry contribute both large components of the byte scan; this is an allocation hypothesis, not driver-memory attribution. | M | free | new |
| QA6-18 | S3 | seen-once | T0 Triangles total observed 1,401,830/400,000 (3.5×) | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=0&qaProfile=T0; seed 314159; 960×540@1; C5/walk | [bench_T0_1.json](/work/evidence/qa6/bench_T0_1.json) | js/world.js:929 — Ground_local (world.js:929), ground_lake and horizon ground each submit large fixed grids; mrg/fab buckets and props instance batches add to the recorded total. | M | free | new |
| QA6-19 | S3 | CONFIRMED | T1 22 unique late keys after Start vs known flag-off 12 (13/22 across boots) | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=1&qaProfile=T1; seed 314159; 960×540@1; C1–C8 walk/high | [T1_1_diagnostics.json](/work/evidence/qa6/T1_1_diagnostics.json), [T1_2_diagnostics.json](/work/evidence/qa6/T1_2_diagnostics.json) | js/warmup.js:71 — deadline-limited warm-up leaves the listed lm/landuse/asset variants first compiled after Start; the route/viewport differs from X0d; T1 uses the known 12 off keys, T3 the earlier X0dFU 36 off keys, so this is a count comparison. | M | XB4HFUFU | new |
| QA6-20 | S3 | CONFIRMED | T1 Tex+geo+RT MiB observed 341.11/300 (1.14×); median 341.11 [341.11…341.11] | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=1&qaProfile=T1; seed 314159; 960×540@1; C1/high | [bench_T1_1.json](/work/evidence/qa6/bench_T1_1.json), [bench_T1_2.json](/work/evidence/qa6/bench_T1_2.json) | js/world.js:274 — World procedural texture resolution and retained static geometry contribute both large components of the byte scan; this is an allocation hypothesis, not driver-memory attribution. | M | free | new |
| QA6-21 | S3 | seen-once | T1-phone 20 unique late keys after Start vs known flag-off 12 (20 across boots) | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=1&qaProfile=T1; seed 314159; 390×844@1; C1–C8 walk/high | [T1-phone_1_diagnostics.json](/work/evidence/qa6/T1-phone_1_diagnostics.json) | js/warmup.js:71 — deadline-limited warm-up leaves the listed lm/landuse/asset variants first compiled after Start; the route/viewport differs from X0d; T1 uses the known 12 off keys, T3 the earlier X0dFU 36 off keys, so this is a count comparison. | M | XB4HFUFU | new |
| QA6-22 | S3 | seen-once | T1-phone Tex+geo+RT MiB observed 345.25/300 (1.15×) | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=1&qaProfile=T1; seed 314159; 390×844@1; C1/high | [bench_T1-phone_1.json](/work/evidence/qa6/bench_T1-phone_1.json) | js/world.js:274 — World procedural texture resolution and retained static geometry contribute both large components of the byte scan; this is an allocation hypothesis, not driver-memory attribution. | M | free | new |
| QA6-23 | S3 | seen-once | T1-phone Triangles total observed 1,124,875/1,000,000 (1.12×) | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=1&qaProfile=T1; seed 314159; 390×844@1; C5/walk | [bench_T1-phone_1.json](/work/evidence/qa6/bench_T1-phone_1.json) | js/world.js:929 — Ground_local (world.js:929), ground_lake and horizon ground each submit large fixed grids; mrg/fab buckets and props instance batches add to the recorded total. | M | free | new |
| QA6-24 | S3 | seen-once | T2 Calls main observed 556/320 (1.74×) | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=2&qaProfile=T2; seed 314159; 960×540@1; C2/walk | [bench_T2_1.json](/work/evidence/qa6/bench_T2_1.json) | js/world.js:22730 — The mrgm material buckets and remaining separate Lambert meshes in the draw graph each submit main-pass draws. | M | free | new |
| QA6-25 | S3 | seen-once | T2 Calls total observed 592/500 (1.18×) | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=2&qaProfile=T2; seed 314159; 960×540@1; C1/walk | [bench_T2_1.json](/work/evidence/qa6/bench_T2_1.json) | js/world.js:22684 — The static merge filters and material UUID buckets preserve separate draws for transparent/unsupported meshes and distinct mapped materials, matching the recorded Lambert and mrgm submissions. | M | free | new |
| QA6-26 | S3 | seen-once | T2 Programs over Start observed 38/12 (3.17×) | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=2&qaProfile=T2; seed 314159; 960×540@1; C8/high | [supplement_T2_1.json](/work/evidence/qa6/supplement_T2_1.json) | js/warmup.js:71 — The default warm-up has a 1500ms deadline; later draws compile the lm_*/landuse/asset variants listed in the key evidence. | M | XB4HFUFU | new |
| QA6-27 | S3 | seen-once | T2 Triangles total observed 4,042,833/4,000,000 (1.01×) | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=2&qaProfile=T2; seed 314159; 960×540@1; C1/high | [bench_T2_1.json](/work/evidence/qa6/bench_T2_1.json) | js/world.js:929 — Ground_local (world.js:929), ground_lake and horizon ground each submit large fixed grids; mrg/fab buckets and props instance batches add to the recorded total. | M | free | new |
| QA6-28 | S3 | seen-once | T2M Calls total observed 316/260 (1.22×) | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=2&qaProfile=T2M; seed 314159; 390×844@1; C2/walk | [bench_T2M_1.json](/work/evidence/qa6/bench_T2M_1.json) | js/world.js:22684 — The static merge filters and material UUID buckets preserve separate draws for transparent/unsupported meshes and distinct mapped materials, matching the recorded Lambert and mrgm submissions. | M | free | new |
| QA6-29 | S3 | seen-once | T3 Calls total observed 701/650 (1.08×) | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=3&qaProfile=T3; seed 314159; 960×540@1; C2/walk | [bench_T3_1.json](/work/evidence/qa6/bench_T3_1.json) | js/world.js:22684 — The static merge filters and material UUID buckets preserve separate draws for transparent/unsupported meshes and distinct mapped materials, matching the recorded Lambert and mrgm submissions. | M | free | new |
| QA6-30 | S4 | seen-once | T0 C1/high CPU-relative CPU95 15.51× median; needs real-GPU confirmation | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=0&qaProfile=T0; seed 314159; 960×540@1; C1/high | [bench_T0_1.json](/work/evidence/qa6/bench_T0_1.json) | js/world.js:22684 — the recorded separate Lambert/material-bucket submissions and streamed variants are plausible CPU work for this pose; attribution needs real-GPU confirmation. | M | free | new |
| QA6-31 | S4 | seen-once | T0 C1/walk CPU-relative CPU95 25.03× median; needs real-GPU confirmation | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=0&qaProfile=T0; seed 314159; 960×540@1; C1/walk | [bench_T0_1.json](/work/evidence/qa6/bench_T0_1.json) | js/world.js:22684 — the recorded separate Lambert/material-bucket submissions and streamed variants are plausible CPU work for this pose; attribution needs real-GPU confirmation. | M | free | new |
| QA6-32 | S4 | seen-once | T0 C2/walk CPU-relative P50 2.32×, P95 2.14× median; needs real-GPU confirmation | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=0&qaProfile=T0; seed 314159; 960×540@1; C2/walk | [bench_T0_1.json](/work/evidence/qa6/bench_T0_1.json) | js/world.js:22684 — the recorded separate Lambert/material-bucket submissions and streamed variants are plausible CPU work for this pose; attribution needs real-GPU confirmation. | M | free | new |
| QA6-33 | S4 | seen-once | T0 C3/walk CPU-relative CPU95 17.97× median; needs real-GPU confirmation | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=0&qaProfile=T0; seed 314159; 960×540@1; C3/walk | [bench_T0_1.json](/work/evidence/qa6/bench_T0_1.json) | js/world.js:22684 — the recorded separate Lambert/material-bucket submissions and streamed variants are plausible CPU work for this pose; attribution needs real-GPU confirmation. | M | free | new |
| QA6-34 | S4 | seen-once | T0 C5/walk CPU-relative P50 2.03×, P95 2.35× median; needs real-GPU confirmation | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=0&qaProfile=T0; seed 314159; 960×540@1; C5/walk | [bench_T0_1.json](/work/evidence/qa6/bench_T0_1.json) | js/world.js:22684 — the recorded separate Lambert/material-bucket submissions and streamed variants are plausible CPU work for this pose; attribution needs real-GPU confirmation. | M | free | new |
| QA6-35 | S4 | seen-once | T0 C7/walk CPU-relative P95 3.29×, CPU95 75.93× median; needs real-GPU confirmation | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=0&qaProfile=T0; seed 314159; 960×540@1; C7/walk | [bench_T0_1.json](/work/evidence/qa6/bench_T0_1.json) | js/world.js:22684 — the recorded separate Lambert/material-bucket submissions and streamed variants are plausible CPU work for this pose; attribution needs real-GPU confirmation. | M | free | new |
| QA6-36 | S4 | seen-once | T0 C8/high CPU-relative CPU95 17.85× median; needs real-GPU confirmation | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=0&qaProfile=T0; seed 314159; 960×540@1; C8/high | [bench_T0_1.json](/work/evidence/qa6/bench_T0_1.json) | js/world.js:22684 — the recorded separate Lambert/material-bucket submissions and streamed variants are plausible CPU work for this pose; attribution needs real-GPU confirmation. | M | free | new |
| QA6-37 | S4 | seen-once | T0 C8/walk CPU-relative CPU95 2.66× median; needs real-GPU confirmation | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=0&qaProfile=T0; seed 314159; 960×540@1; C8/walk | [bench_T0_1.json](/work/evidence/qa6/bench_T0_1.json) | js/world.js:22684 — the recorded separate Lambert/material-bucket submissions and streamed variants are plausible CPU work for this pose; attribution needs real-GPU confirmation. | M | free | new |
| QA6-38 | S4 | CONFIRMED | T1 C1/walk CPU-relative P95 2.27×/1.94×, CPU95 21.9×/16.26× median; needs real-GPU confirmation | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=1&qaProfile=T1; seed 314159; 960×540@1; C1/walk | [bench_T1_1.json](/work/evidence/qa6/bench_T1_1.json), [bench_T1_2.json](/work/evidence/qa6/bench_T1_2.json) | js/world.js:22684 — the recorded separate Lambert/material-bucket submissions and streamed variants are plausible CPU work for this pose; attribution needs real-GPU confirmation. | M | free | new |
| QA6-39 | S4 | seen-once | T1 C2/walk CPU-relative P50 1.05×/2.14×, P95 3.06×/1.72×, CPU95 28.89×/1.04× median; needs real-GPU confirmation | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=1&qaProfile=T1; seed 314159; 960×540@1; C2/walk | [bench_T1_1.json](/work/evidence/qa6/bench_T1_1.json), [bench_T1_2.json](/work/evidence/qa6/bench_T1_2.json) | js/world.js:22684 — the recorded separate Lambert/material-bucket submissions and streamed variants are plausible CPU work for this pose; attribution needs real-GPU confirmation. | M | free | new |
| QA6-40 | S4 | seen-once | T1 C5/walk CPU-relative P50 1.91×/2.01× median; needs real-GPU confirmation | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=1&qaProfile=T1; seed 314159; 960×540@1; C5/walk | [bench_T1_1.json](/work/evidence/qa6/bench_T1_1.json), [bench_T1_2.json](/work/evidence/qa6/bench_T1_2.json) | js/world.js:22684 — the recorded separate Lambert/material-bucket submissions and streamed variants are plausible CPU work for this pose; attribution needs real-GPU confirmation. | M | free | new |
| QA6-41 | S4 | seen-once | T1 C6/high CPU-relative CPU95 1.21×/4.03× median; needs real-GPU confirmation | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=1&qaProfile=T1; seed 314159; 960×540@1; C6/high | [bench_T1_1.json](/work/evidence/qa6/bench_T1_1.json), [bench_T1_2.json](/work/evidence/qa6/bench_T1_2.json) | js/world.js:22684 — the recorded separate Lambert/material-bucket submissions and streamed variants are plausible CPU work for this pose; attribution needs real-GPU confirmation. | M | free | new |
| QA6-42 | S4 | CONFIRMED | T1 C6/walk CPU-relative CPU95 8.52×/5.47× median; needs real-GPU confirmation | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=1&qaProfile=T1; seed 314159; 960×540@1; C6/walk | [bench_T1_1.json](/work/evidence/qa6/bench_T1_1.json), [bench_T1_2.json](/work/evidence/qa6/bench_T1_2.json) | js/world.js:22684 — the recorded separate Lambert/material-bucket submissions and streamed variants are plausible CPU work for this pose; attribution needs real-GPU confirmation. | M | free | new |
| QA6-43 | S4 | seen-once | T1 C7/high CPU-relative CPU95 7.13×/0.95× median; needs real-GPU confirmation | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=1&qaProfile=T1; seed 314159; 960×540@1; C7/high | [bench_T1_1.json](/work/evidence/qa6/bench_T1_1.json), [bench_T1_2.json](/work/evidence/qa6/bench_T1_2.json) | js/world.js:22684 — the recorded separate Lambert/material-bucket submissions and streamed variants are plausible CPU work for this pose; attribution needs real-GPU confirmation. | M | free | new |
| QA6-44 | S4 | seen-once | T1 C8/walk CPU-relative CPU95 0.85×/7.6× median; needs real-GPU confirmation | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=1&qaProfile=T1; seed 314159; 960×540@1; C8/walk | [bench_T1_1.json](/work/evidence/qa6/bench_T1_1.json), [bench_T1_2.json](/work/evidence/qa6/bench_T1_2.json) | js/world.js:22684 — the recorded separate Lambert/material-bucket submissions and streamed variants are plausible CPU work for this pose; attribution needs real-GPU confirmation. | M | free | new |
| QA6-45 | S4 | seen-once | T1-phone C1/walk CPU-relative CPU95 2.67× median; needs real-GPU confirmation | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=1&qaProfile=T1; seed 314159; 390×844@1; C1/walk | [bench_T1-phone_1.json](/work/evidence/qa6/bench_T1-phone_1.json) | js/world.js:22684 — the recorded separate Lambert/material-bucket submissions and streamed variants are plausible CPU work for this pose; attribution needs real-GPU confirmation. | M | free | new |
| QA6-46 | S4 | seen-once | T1-phone C2/walk CPU-relative P95 3.21× median; needs real-GPU confirmation | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=1&qaProfile=T1; seed 314159; 390×844@1; C2/walk | [bench_T1-phone_1.json](/work/evidence/qa6/bench_T1-phone_1.json) | js/world.js:22684 — the recorded separate Lambert/material-bucket submissions and streamed variants are plausible CPU work for this pose; attribution needs real-GPU confirmation. | M | free | new |
| QA6-47 | S4 | seen-once | T1-phone C5/high CPU-relative CPU95 8.48× median; needs real-GPU confirmation | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=1&qaProfile=T1; seed 314159; 390×844@1; C5/high | [bench_T1-phone_1.json](/work/evidence/qa6/bench_T1-phone_1.json) | js/world.js:22684 — the recorded separate Lambert/material-bucket submissions and streamed variants are plausible CPU work for this pose; attribution needs real-GPU confirmation. | M | free | new |
| QA6-48 | S4 | seen-once | T1-phone C5/walk CPU-relative P50 2.82× median; needs real-GPU confirmation | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=1&qaProfile=T1; seed 314159; 390×844@1; C5/walk | [bench_T1-phone_1.json](/work/evidence/qa6/bench_T1-phone_1.json) | js/world.js:22684 — the recorded separate Lambert/material-bucket submissions and streamed variants are plausible CPU work for this pose; attribution needs real-GPU confirmation. | M | free | new |
| QA6-49 | S4 | seen-once | T2 C1/walk CPU-relative CPU95 112.85× median; needs real-GPU confirmation | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=2&qaProfile=T2; seed 314159; 960×540@1; C1/walk | [bench_T2_1.json](/work/evidence/qa6/bench_T2_1.json) | js/world.js:22684 — the recorded separate Lambert/material-bucket submissions and streamed variants are plausible CPU work for this pose; attribution needs real-GPU confirmation. | M | free | new |
| QA6-50 | S4 | seen-once | T2 C2/high CPU-relative P50 2.79× median; needs real-GPU confirmation | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=2&qaProfile=T2; seed 314159; 960×540@1; C2/high | [bench_T2_1.json](/work/evidence/qa6/bench_T2_1.json) | js/world.js:22684 — the recorded separate Lambert/material-bucket submissions and streamed variants are plausible CPU work for this pose; attribution needs real-GPU confirmation. | M | free | new |
| QA6-51 | S4 | seen-once | T2 C2/walk CPU-relative P50 4.48×, P95 3.09×, CPU95 7.46× median; needs real-GPU confirmation | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=2&qaProfile=T2; seed 314159; 960×540@1; C2/walk | [bench_T2_1.json](/work/evidence/qa6/bench_T2_1.json) | js/world.js:22684 — the recorded separate Lambert/material-bucket submissions and streamed variants are plausible CPU work for this pose; attribution needs real-GPU confirmation. | M | free | new |
| QA6-52 | S4 | seen-once | T2 C5/high CPU-relative P50 2.65× median; needs real-GPU confirmation | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=2&qaProfile=T2; seed 314159; 960×540@1; C5/high | [bench_T2_1.json](/work/evidence/qa6/bench_T2_1.json) | js/world.js:22684 — the recorded separate Lambert/material-bucket submissions and streamed variants are plausible CPU work for this pose; attribution needs real-GPU confirmation. | M | free | new |
| QA6-53 | S4 | seen-once | T2 C5/walk CPU-relative CPU95 106.56× median; needs real-GPU confirmation | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=2&qaProfile=T2; seed 314159; 960×540@1; C5/walk | [bench_T2_1.json](/work/evidence/qa6/bench_T2_1.json) | js/world.js:22684 — the recorded separate Lambert/material-bucket submissions and streamed variants are plausible CPU work for this pose; attribution needs real-GPU confirmation. | M | free | new |
| QA6-54 | S4 | seen-once | T2 C7/high CPU-relative CPU95 39.48× median; needs real-GPU confirmation | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=2&qaProfile=T2; seed 314159; 960×540@1; C7/high | [bench_T2_1.json](/work/evidence/qa6/bench_T2_1.json) | js/world.js:22684 — the recorded separate Lambert/material-bucket submissions and streamed variants are plausible CPU work for this pose; attribution needs real-GPU confirmation. | M | free | new |
| QA6-55 | S4 | seen-once | T2 C7/walk CPU-relative CPU95 178.47× median; needs real-GPU confirmation | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=2&qaProfile=T2; seed 314159; 960×540@1; C7/walk | [bench_T2_1.json](/work/evidence/qa6/bench_T2_1.json) | js/world.js:22684 — the recorded separate Lambert/material-bucket submissions and streamed variants are plausible CPU work for this pose; attribution needs real-GPU confirmation. | M | free | new |
| QA6-56 | S4 | seen-once | T2 C8/high CPU-relative CPU95 2.2× median; needs real-GPU confirmation | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=2&qaProfile=T2; seed 314159; 960×540@1; C8/high | [bench_T2_1.json](/work/evidence/qa6/bench_T2_1.json) | js/world.js:22684 — the recorded separate Lambert/material-bucket submissions and streamed variants are plausible CPU work for this pose; attribution needs real-GPU confirmation. | M | free | new |
| QA6-57 | S4 | seen-once | T2M C1/high CPU-relative CPU95 13.46× median; needs real-GPU confirmation | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=2&qaProfile=T2M; seed 314159; 390×844@1; C1/high | [bench_T2M_1.json](/work/evidence/qa6/bench_T2M_1.json) | js/world.js:22684 — the recorded separate Lambert/material-bucket submissions and streamed variants are plausible CPU work for this pose; attribution needs real-GPU confirmation. | M | free | new |
| QA6-58 | S4 | seen-once | T2M C1/walk CPU-relative P50 2.86×, CPU95 20.82× median; needs real-GPU confirmation | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=2&qaProfile=T2M; seed 314159; 390×844@1; C1/walk | [bench_T2M_1.json](/work/evidence/qa6/bench_T2M_1.json) | js/world.js:22684 — the recorded separate Lambert/material-bucket submissions and streamed variants are plausible CPU work for this pose; attribution needs real-GPU confirmation. | M | free | new |
| QA6-59 | S4 | seen-once | T2M C2/walk CPU-relative P50 21.99×, P95 5.14× median; needs real-GPU confirmation | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=2&qaProfile=T2M; seed 314159; 390×844@1; C2/walk | [bench_T2M_1.json](/work/evidence/qa6/bench_T2M_1.json) | js/world.js:22684 — the recorded separate Lambert/material-bucket submissions and streamed variants are plausible CPU work for this pose; attribution needs real-GPU confirmation. | M | free | new |
| QA6-60 | S4 | seen-once | T2M C3/walk CPU-relative P50 3.04×, P95 2.28× median; needs real-GPU confirmation | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=2&qaProfile=T2M; seed 314159; 390×844@1; C3/walk | [bench_T2M_1.json](/work/evidence/qa6/bench_T2M_1.json) | js/world.js:22684 — the recorded separate Lambert/material-bucket submissions and streamed variants are plausible CPU work for this pose; attribution needs real-GPU confirmation. | M | free | new |
| QA6-61 | S4 | seen-once | T2M C4/walk CPU-relative CPU95 11.35× median; needs real-GPU confirmation | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=2&qaProfile=T2M; seed 314159; 390×844@1; C4/walk | [bench_T2M_1.json](/work/evidence/qa6/bench_T2M_1.json) | js/world.js:22684 — the recorded separate Lambert/material-bucket submissions and streamed variants are plausible CPU work for this pose; attribution needs real-GPU confirmation. | M | free | new |
| QA6-62 | S4 | seen-once | T2M C5/walk CPU-relative CPU95 96.72× median; needs real-GPU confirmation | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=2&qaProfile=T2M; seed 314159; 390×844@1; C5/walk | [bench_T2M_1.json](/work/evidence/qa6/bench_T2M_1.json) | js/world.js:22684 — the recorded separate Lambert/material-bucket submissions and streamed variants are plausible CPU work for this pose; attribution needs real-GPU confirmation. | M | free | new |
| QA6-63 | S4 | seen-once | T2M C6/walk CPU-relative CPU95 147.77× median; needs real-GPU confirmation | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=2&qaProfile=T2M; seed 314159; 390×844@1; C6/walk | [bench_T2M_1.json](/work/evidence/qa6/bench_T2M_1.json) | js/world.js:22684 — the recorded separate Lambert/material-bucket submissions and streamed variants are plausible CPU work for this pose; attribution needs real-GPU confirmation. | M | free | new |
| QA6-64 | S4 | seen-once | T2M C8/walk CPU-relative CPU95 14.6× median; needs real-GPU confirmation | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=2&qaProfile=T2M; seed 314159; 390×844@1; C8/walk | [bench_T2M_1.json](/work/evidence/qa6/bench_T2M_1.json) | js/world.js:22684 — the recorded separate Lambert/material-bucket submissions and streamed variants are plausible CPU work for this pose; attribution needs real-GPU confirmation. | M | free | new |
| QA6-65 | S4 | seen-once | T3 C2/high CPU-relative P50 2.32× median; needs real-GPU confirmation | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=3&qaProfile=T3; seed 314159; 960×540@1; C2/high | [bench_T3_1.json](/work/evidence/qa6/bench_T3_1.json) | js/world.js:22684 — the recorded separate Lambert/material-bucket submissions and streamed variants are plausible CPU work for this pose; attribution needs real-GPU confirmation. | M | free | new |
| QA6-66 | S4 | seen-once | T3 C2/walk CPU-relative CPU95 59.85× median; needs real-GPU confirmation | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=3&qaProfile=T3; seed 314159; 960×540@1; C2/walk | [bench_T3_1.json](/work/evidence/qa6/bench_T3_1.json) | js/world.js:22684 — the recorded separate Lambert/material-bucket submissions and streamed variants are plausible CPU work for this pose; attribution needs real-GPU confirmation. | M | free | new |
| QA6-67 | S4 | seen-once | T3 C5/high CPU-relative P50 2.16× median; needs real-GPU confirmation | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=3&qaProfile=T3; seed 314159; 960×540@1; C5/high | [bench_T3_1.json](/work/evidence/qa6/bench_T3_1.json) | js/world.js:22684 — the recorded separate Lambert/material-bucket submissions and streamed variants are plausible CPU work for this pose; attribution needs real-GPU confirmation. | M | free | new |
| QA6-68 | S4 | seen-once | T3 C5/walk CPU-relative P50 4.77×, P95 2.97× median; needs real-GPU confirmation | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=3&qaProfile=T3; seed 314159; 960×540@1; C5/walk | [bench_T3_1.json](/work/evidence/qa6/bench_T3_1.json) | js/world.js:22684 — the recorded separate Lambert/material-bucket submissions and streamed variants are plausible CPU work for this pose; attribution needs real-GPU confirmation. | M | free | new |
| QA6-69 | S4 | seen-once | T3 C7/high CPU-relative CPU95 13.45× median; needs real-GPU confirmation | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=3&qaProfile=T3; seed 314159; 960×540@1; C7/high | [bench_T3_1.json](/work/evidence/qa6/bench_T3_1.json) | js/world.js:22684 — the recorded separate Lambert/material-bucket submissions and streamed variants are plausible CPU work for this pose; attribution needs real-GPU confirmation. | M | free | new |
| QA6-70 | S4 | seen-once | T3 C7/walk CPU-relative CPU95 30.38× median; needs real-GPU confirmation | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=3&qaProfile=T3; seed 314159; 960×540@1; C7/walk | [bench_T3_1.json](/work/evidence/qa6/bench_T3_1.json) | js/world.js:22684 — the recorded separate Lambert/material-bucket submissions and streamed variants are plausible CPU work for this pose; attribution needs real-GPU confirmation. | M | free | new |
| QA6-71 | S4 | seen-once | T3 C8/walk CPU-relative P50 2.06× median; needs real-GPU confirmation | http://127.0.0.1:8177/index.html?&qa=1&aq=0&timefreeze=1&benchfps=60&bench=C1,C2,C3,C4,C5,C6,C7,C8&benchdwell=30&qaTier=3&qaProfile=T3; seed 314159; 960×540@1; C8/walk | [bench_T3_1.json](/work/evidence/qa6/bench_T3_1.json) | js/world.js:22684 — the recorded separate Lambert/material-bucket submissions and streamed variants are plausible CPU work for this pose; attribution needs real-GPU confirmation. | M | free | new |

New findings in this snapshot: 71. Late-program and leak tables above retain the underlying observations.

## Limits, commands and scope

- SwiftShader CPU and emulated phone, not a physical GPU or phone; every result measurementValid:false. No absolute frame-time/throughput conclusion. Native GPU timer output, if present, is software, not hardware evidence.
- T2/T2M/T3 geometry/texture content = lite twins under full URLs; triangles and texture bytes understate full assets. Calls/programs/render size belong to the selected TIER pipeline; full-material differences still require full-asset validation.
- Low per-camera sample counts are shown as n. Quantiles of very few steady frames are observations, not a representative distribution. Byte scans are reachable allocation estimates; driver overhead and private closure-only resources are outside their accounting.
- T0 groups script/style ResourceTiming by initiator; later boots use file extensions, with initiator fallback. The component byte totals remain comparable.
- Fresh local contexts, seeded Math.random, fixed bench time/weather/pose, AQ pinned, no service-worker RAM cache. Asynchronous streaming/scheduling remains variable. No dependency installation, code/budget/asset changes, push, release, real-GPU shots or owner frames.
- The missing /assets/n2s/N1_body_male.glb has no supplied lite twin (known input absence, KNOWLEDGE.md:11619 / X0dFU); the loader fallback permits completed benches. HTTP health lists it instead of claiming zero failed requests.
- Known X0d atlas pending is recorded if encountered and is not investigated/fixed. Optional gfx2 A/B is omitted to prioritize the required profiles and repeats. Only docs/qa/QA6_REPORT.md is created/changed in the repository.

Commands with exit codes (including failed helper checks) are preserved in [commands.log](/work/evidence/qa6/commands.log). Source inspections used cat/sed/rg/git grep (read-only, exit 0 for the command groups; some early rg inspections named absent historical/guessed paths and exited 2 with ENOENT, the actual paths were then found with rg --files and the primer/code imports). The local tag command was `git tag noibo "$(git rev-list --max-parents=0 HEAD)"`, exit 0. Helper syntax checks and report/JSON validation are recorded in the command ledger.

| Command | Exit |
| --- | --- |
| node /opt/box/game-shot.mjs --name smoke --path "/index.html?quality=lite&timefreeze=1&time=10&weather=clear" --shots 1 | 0 |
| node /work/qa/serve.mjs | unknown (server absent after restart; no exit status retained) |
| node /work/qa/required.mjs | 0 (6 required anchors found) |
| PW_PATH=/usr/local/lib/node_modules/playwright-core/index.mjs CHROME_PATH=/usr/bin/chromium NODE_PATH=/usr/local/lib/node_modules node /work/qa/collect.mjs T0 1 | 0 |
| PW_PATH=/usr/local/lib/node_modules/playwright-core/index.mjs CHROME_PATH=/usr/bin/chromium NODE_PATH=/usr/local/lib/node_modules node /work/qa/collect.mjs T1 1 | 0 |
| PW_PATH=/usr/local/lib/node_modules/playwright-core/index.mjs CHROME_PATH=/usr/bin/chromium NODE_PATH=/usr/local/lib/node_modules node /work/qa/collect.mjs T1 2 | 0 |
| PW_PATH=/usr/local/lib/node_modules/playwright-core/index.mjs CHROME_PATH=/usr/bin/chromium NODE_PATH=/usr/local/lib/node_modules node /work/qa/collect.mjs T1-phone 1 | 0 |
| PW_PATH=/usr/local/lib/node_modules/playwright-core/index.mjs CHROME_PATH=/usr/bin/chromium NODE_PATH=/usr/local/lib/node_modules node /work/qa/collect.mjs T2 1 | 0 |
| PW_PATH=/usr/local/lib/node_modules/playwright-core/index.mjs CHROME_PATH=/usr/bin/chromium NODE_PATH=/usr/local/lib/node_modules node /work/qa/collect.mjs T2M 1 | 0 |
| PW_PATH=/usr/local/lib/node_modules/playwright-core/index.mjs CHROME_PATH=/usr/bin/chromium NODE_PATH=/usr/local/lib/node_modules node /work/qa/collect.mjs T3 1 | 0 |
| PW_PATH=/usr/local/lib/node_modules/playwright-core/index.mjs CHROME_PATH=/usr/bin/chromium NODE_PATH=/usr/local/lib/node_modules node /work/qa/collect.mjs T3 2 | unknown (collector did not finalize) |
| node /work/qa/report.mjs --final | 0 |

The report-helper cross-profile formatting check initially exited 1 (one extra parenthesis); the automatic report refresh after T1 also exited 1. The helper was corrected and rerun successfully. The complete T0/T1 partial report was committed as `f42db65` at 08:42:20 UTC, T+43.3, before T+60; the earlier `6486b43` snapshot was superseded. These are report-tool failures, not game findings.

Measurement/verification command ledger, trailing whitespace removed (each exit line names its invocation; the server and T3/2 lost their exit status across the session restart; the recovery note records the observed absence):

```text
[2026-11-07T07:59:58Z] node /opt/box/game-shot.mjs --name smoke --path /index.html\?quality=lite\&timefreeze=1\&time=10\&weather=clear --shots 1
[2026-11-07T08:02:40Z] exit=0 (smoke)
[2026-11-07T08:05:02Z] env PW_PATH=/usr/local/lib/node_modules/playwright-core/index.mjs CHROME_PATH=/usr/bin/chromium NODE_PATH=/usr/local/lib/node_modules node /work/qa/collect.mjs T0 1
[2026-11-07T08:05:36Z] node /work/qa/required.mjs
[2026-11-07T08:05:36Z] exit=0 (requirements)
[2026-11-07T08:10:27Z] node --check /work/qa/report.mjs
[2026-11-07T08:10:27Z] exit=0 (report-syntax)
[2026-11-07T08:11:01Z] node /work/qa/report.mjs
[2026-11-07T08:11:01Z] exit=0 (partial-report)
[2026-11-07T08:11:35Z] node --check /work/qa/queue.mjs
[2026-11-07T08:11:35Z] exit=0 (queue-syntax)
[2026-11-07T08:12:32Z] node --check /work/qa/collect.mjs
[2026-11-07T08:12:32Z] exit=0 (collector-syntax)
[2026-11-07T08:13:03Z] node /work/qa/report.mjs
[2026-11-07T08:13:03Z] exit=0 (report-pending)
[2026-11-07T08:14:07Z] node --check /work/qa/validate.mjs
[2026-11-07T08:14:07Z] exit=0 (validation-syntax)
[2026-11-07T08:14:50Z] node /work/qa/validate.mjs
[2026-11-07T08:14:51Z] exit=0 (json-check)
[2026-11-07T08:15:41Z] node --check /work/qa/collect.mjs
[2026-11-07T08:15:41Z] exit=0 (collector-syntax-final)
[2026-11-07T08:16:58Z] exit=0 (T0_1)
[2026-11-07T08:17:01Z] node /work/qa/collect.mjs T1 1
[2026-11-07T08:17:19Z] node /work/qa/validate.mjs
[2026-11-07T08:17:19Z] exit=0 (json-check-after-t0)
[2026-11-07T08:17:39Z] node /work/qa/report.mjs
[2026-11-07T08:17:39Z] exit=0 (report-t0)
[2026-11-07T08:18:30Z] node --check /work/qa/report.mjs
[2026-11-07T08:18:30Z] exit=0 (report-syntax-update)
[2026-11-07T08:19:19Z] node --check /work/qa/report.mjs
[2026-11-07T08:19:19Z] exit=0 (report-syntax-residency)
[2026-11-07T08:21:18Z] node --check /work/qa/report.mjs
[2026-11-07T08:21:19Z] exit=0 (report-syntax-hypotheses)
[2026-11-07T08:22:13Z] node --check /work/qa/report.mjs
[2026-11-07T08:22:14Z] exit=0 (report-syntax-findings)
[2026-11-07T08:22:14Z] node /work/qa/report.mjs
[2026-11-07T08:22:14Z] exit=0 (report-t0-findings)
[2026-11-07T08:23:02Z] node --check /work/qa/report.mjs
[2026-11-07T08:23:02Z] exit=0 (report-syntax-spread)
[2026-11-07T08:24:27Z] node --check /work/qa/report.mjs
[2026-11-07T08:24:27Z] exit=0 (report-syntax-cpu)
[2026-11-07T08:25:17Z] node --check /work/qa/report.mjs
[2026-11-07T08:25:17Z] exit=0 (report-syntax-graph)
[2026-11-07T08:26:35Z] node --check /work/qa/report.mjs
[2026-11-07T08:26:35Z] exit=0 (report-syntax-ready)
[2026-11-07T08:27:01Z] node --check /work/qa/report.mjs
[2026-11-07T08:27:01Z] exit=1 (report-syntax-cross)
[2026-11-07T08:33:02Z] exit=0 (T1_1)
[2026-11-07T08:33:02Z] node /work/qa/report.mjs
[2026-11-07T08:33:02Z] exit=1 (report_after_T1_1)
[2026-11-07T08:33:02Z] python3 -c import\ subprocess\;\ s=subprocess.check_output\(\[\'git\'\,\'status\'\,\'--porcelain=v1\'\]\,text=True\)\;\ print\(s\,end=\'\'\)\;\ assert\ \[l\[3:\]\ for\ l\ in\ s.splitlines\(\)\]==\[\'docs/qa/QA6_REPORT.md\'\]
[2026-11-07T08:33:02Z] exit=0 (partial_scope)
[2026-11-07T08:33:02Z] git add -- docs/qa/QA6_REPORT.md
[2026-11-07T08:33:02Z] exit=0 (partial_add)
[2026-11-07T08:33:02Z] git commit -m docs\(qa\):\ QA6\ partial\ T0/T1\ structural\ profile
[2026-11-07T08:33:02Z] exit=0 (partial_commit)
[2026-11-07T08:33:02Z] node /work/qa/collect.mjs T1-phone 1
[2026-11-07T08:41:53Z] node --check /work/qa/report.mjs
[2026-11-07T08:41:53Z] exit=0 (report-syntax-cross-corrected)
[2026-11-07T08:41:54Z] node /work/qa/report.mjs
[2026-11-07T08:41:55Z] exit=0 (report-cross-corrected)
[2026-11-07T08:42:19Z] node /work/qa/validate.mjs
[2026-11-07T08:42:19Z] exit=0 (validate-partial)
[2026-11-07T08:42:19Z] python3 -c import\ subprocess\;\ s=subprocess.check_output\(\[\'git\'\,\'status\'\,\'--porcelain=v1\'\]\,text=True\)\;\ print\(s\,end=\'\'\)\;\ assert\ \[l\[3:\]\ for\ l\ in\ s.splitlines\(\)\]==\[\'docs/qa/QA6_REPORT.md\'\]
[2026-11-07T08:42:20Z] exit=0 (partial-scope-corrected)
[2026-11-07T08:43:16Z] node --check /work/qa/report.mjs
[2026-11-07T08:43:17Z] exit=0 (report-syntax-health)
[2026-11-07T08:44:37Z] node --check /work/qa/report.mjs
[2026-11-07T08:44:37Z] exit=0 (report-syntax-repeat-finding)
[2026-11-07T08:44:37Z] node /work/qa/report.mjs
[2026-11-07T08:44:38Z] exit=0 (report-repeat-finding)
[2026-11-07T08:42:20Z] git add -- docs/qa/QA6_REPORT.md ; exit=0
[2026-11-07T08:42:20Z] git commit -m 'docs(qa): QA6 completed T0 and T1 tables before T+60' ; exit=0 ; commit=f42db65
[2026-11-07T08:45:18Z] exit=0 (T1-phone_1)
[2026-11-07T08:45:18Z] node /work/qa/report.mjs
[2026-11-07T08:45:18Z] exit=0 (report_after_T1-phone_1)
[2026-11-07T08:45:18Z] node /work/qa/collect.mjs T2 1
[2026-11-07T08:45:40Z] node /work/qa/validate.mjs
[2026-11-07T08:45:40Z] exit=0 (validate-phone)
[2026-11-07T08:46:25Z] node --check /work/qa/report.mjs
[2026-11-07T08:46:25Z] exit=0 (report-syntax-ground)
[2026-11-07T08:49:03Z] node --check /work/qa/report.mjs
[2026-11-07T08:49:03Z] exit=0 (report-syntax-clarity)
[2026-11-07T08:52:02Z] node --check /work/qa/report.mjs
[2026-11-07T08:52:02Z] exit=0 (report-syntax-ledger)
[2026-11-07T08:54:00Z] node /work/qa/validate.mjs
[2026-11-07T08:54:01Z] exit=0 (source-data-validation)
[2026-11-07T08:55:02Z] node --check /work/qa/report.mjs
[2026-11-07T08:55:02Z] exit=0 (report-syntax-coverage)
[2026-11-07T08:56:30Z] node /work/qa/report.mjs
[2026-11-07T08:56:31Z] exit=0 (report-progress-three)
[2026-11-07T08:58:17Z] node --check /work/qa/report.mjs
[2026-11-07T08:58:17Z] exit=0 (report-syntax-whitespace)
[2026-11-07T08:58:17Z] node /work/qa/report.mjs
[2026-11-07T08:58:18Z] exit=0 (report-whitespace)
[2026-11-07T08:58:18Z] git diff --check
[2026-11-07T08:58:18Z] exit=0 (report-diff-check)
[2026-11-07T08:59:38Z] node --check /work/qa/report.mjs
[2026-11-07T08:59:38Z] exit=0 (report-syntax-missing)
[2026-11-07T08:59:52Z] exit=0 (T2_1)
[2026-11-07T08:59:52Z] node /work/qa/report.mjs
[2026-11-07T08:59:52Z] exit=0 (report_after_T2_1)
[2026-11-07T08:59:52Z] node /work/qa/collect.mjs T2M 1
[2026-11-07T09:00:08Z] node /work/qa/validate.mjs
[2026-11-07T09:00:09Z] exit=0 (validate-t2)
[2026-11-07T09:01:33Z] node --check /work/qa/report.mjs
[2026-11-07T09:01:34Z] exit=0 (report-syntax-input-limits)
[2026-11-07T09:02:04Z] node --check /work/qa/collect.mjs
[2026-11-07T09:02:04Z] exit=0 (collector-syntax-atlas)
[2026-11-07T09:02:04Z] node --check /work/qa/report.mjs
[2026-11-07T09:02:04Z] exit=0 (report-syntax-atlas)
[2026-11-07T09:03:39Z] node --check /work/qa/validate.mjs
[2026-11-07T09:03:39Z] exit=0 (validation-syntax-final-profile)
[2026-11-07T09:06:07Z] node --check /work/qa/report.mjs
[2026-11-07T09:06:07Z] exit=0 (report-syntax-span)
[2026-11-07T09:07:10Z] node --check /work/qa/report.mjs
[2026-11-07T09:07:10Z] exit=0 (report-syntax-supplement)
[2026-11-07T09:07:43Z] node --check /work/qa/report.mjs
[2026-11-07T09:07:43Z] exit=0 (report-syntax-late-stages)
[2026-11-07T09:08:56Z] node /work/qa/report.mjs
[2026-11-07T09:08:57Z] exit=0 (report-progress-four)
[2026-11-07T09:08:57Z] git diff --check
[2026-11-07T09:08:57Z] exit=0 (report-format-check)
[2026-11-07T09:10:33Z] node --check /work/qa/report.mjs
[2026-11-07T09:10:33Z] exit=0 (report-syntax-program-comparison)
[2026-11-07T09:11:58Z] node /work/qa/validate.mjs
[2026-11-07T09:11:59Z] exit=0 (validate-four-profiles)
[2026-11-07T09:14:07Z] node /work/qa/validate.mjs
[2026-11-07T09:14:08Z] exit=0 (validate-t2m)
[2026-11-07T09:14:10Z] exit=0 (T2M_1)
[2026-11-07T09:14:10Z] node /work/qa/report.mjs
[2026-11-07T09:14:11Z] exit=0 (report_after_T2M_1)
[2026-11-07T09:14:11Z] node /work/qa/collect.mjs T3 1
[2026-11-07T09:14:33Z] node /work/qa/validate.mjs
[2026-11-07T09:14:34Z] exit=0 (validate-after-t2m)
[2026-11-07T09:16:28Z] node --check /work/qa/report.mjs
[2026-11-07T09:16:28Z] exit=0 (report-syntax-shutdown)
[2026-11-07T09:18:52Z] node /work/qa/validate.mjs
[2026-11-07T09:18:52Z] exit=0 (pre-t3-data-check)
[2026-11-07T09:19:48Z] node --check /work/qa/report.mjs
[2026-11-07T09:19:48Z] exit=0 (report-syntax-worst-observed)
[2026-11-07T09:21:25Z] node /work/qa/report.mjs
[2026-11-07T09:21:26Z] exit=0 (report-ready-before-t3)
[2026-11-07T09:21:57Z] node --check /work/qa/report.mjs
[2026-11-07T09:21:57Z] exit=0 (report-syntax-valid-column)
[2026-11-07T09:23:41Z] node /work/qa/report.mjs
[2026-11-07T09:23:43Z] exit=0 (report-valid-column)
[2026-11-07T09:23:43Z] git diff --check
[2026-11-07T09:23:43Z] exit=0 (report-valid-diff)
[2026-11-07T09:25:26Z] node --check /work/qa/audit_report.mjs
[2026-11-07T09:25:26Z] exit=0 (audit-report-syntax)
[2026-11-07T09:25:26Z] node /work/qa/audit_report.mjs
[2026-11-07T09:25:26Z] exit=0 (audit-five-profile-report)
[2026-11-07T09:26:30Z] node --check /work/qa/report.mjs
[2026-11-07T09:26:31Z] exit=0 (report-syntax-go-policy)
[2026-11-07T09:26:31Z] node --check /work/qa/audit_report.mjs
[2026-11-07T09:26:31Z] exit=0 (audit-syntax-camera)
[2026-11-07T09:27:01Z] node /work/qa/audit_report.mjs
[2026-11-07T09:27:02Z] exit=0 (audit-camera-five)
[2026-11-07T09:33:51Z] exit=0 (T3_1)
[2026-11-07T09:33:51Z] node /work/qa/report.mjs
[2026-11-07T09:33:52Z] exit=0 (report_after_T3_1)
[2026-11-07T09:33:52Z] node /work/qa/collect.mjs T1 2
[2026-11-07T09:34:18Z] node /work/qa/validate.mjs --final
[2026-11-07T09:34:19Z] exit=0 (validate-six)
[2026-11-07T09:34:19Z] node /work/qa/report.mjs
[2026-11-07T09:34:21Z] exit=0 (report-six)
[2026-11-07T09:34:21Z] node /work/qa/audit_report.mjs
[2026-11-07T09:34:22Z] exit=0 (audit-six)
[2026-11-07T09:34:22Z] git diff --check
[2026-11-07T09:34:22Z] exit=0 (diff-six)
[2026-11-07T09:34:40Z] git add -- docs/qa/QA6_REPORT.md
[2026-11-07T09:34:40Z] exit=0 (milestone-add)
[2026-11-07T09:34:41Z] git commit -m docs\(qa\):\ QA6\ six-profile\ structural\ measurements
[2026-11-07T09:34:41Z] exit=0 (milestone-commit)
[2026-11-07T09:36:44Z] node --check /work/qa/report.mjs
[2026-11-07T09:36:44Z] exit=1 (report-precision-queue-syntax)
[2026-11-07T09:37:02Z] node --check /work/qa/report.mjs
[2026-11-07T09:37:02Z] exit=0 (report-precision-queue-syntax-corrected)
[2026-11-07T09:38:08Z] node --check /work/qa/report.mjs
[2026-11-07T09:38:08Z] exit=0 (report-shares-complete-syntax)
[2026-11-07T09:39:12Z] node /work/qa/report.mjs
[2026-11-07T09:39:14Z] exit=0 (report-six-shares)
[2026-11-07T09:39:14Z] node /work/qa/audit_report.mjs
[2026-11-07T09:39:15Z] exit=0 (audit-six-shares)
[2026-11-07T09:40:37Z] node --check /work/qa/report.mjs
[2026-11-07T09:40:37Z] exit=0 (report-evidence-summary-syntax)
[2026-11-07T09:42:01Z] node --check /work/qa/validate.mjs
[2026-11-07T09:42:01Z] exit=0 (validator-repeat-controls-syntax)
[2026-11-07T09:41Z] manual node --input-type=module stdin repeat-pose inspection: exit=1 (extra closing parenthesis; no data used; validate.mjs now checks repeat controls)
[2026-11-07T09:41Z] manual rg -n Fix-size docs/QA* docs/*REPORT*.md: exit=2 (absent docs/QA* glob; no data used)
[2026-11-07T09:42Z] manual python3 stdin command-ledger append: exit=1 (literal newline escape; no output written; corrected with a quoted heredoc)
[2026-11-07T09:42:58Z] node --check /work/qa/report.mjs
[2026-11-07T09:42:58Z] exit=0 (report-findings-precision-syntax)
[2026-11-07T09:44:56Z] node --check /work/qa/report.mjs
[2026-11-07T09:44:56Z] exit=0 (report-flag-definitions-syntax)
[2026-11-07T09:46:15Z] exit=0 (T1_2)
[2026-11-07T09:46:15Z] node /work/qa/report.mjs
[2026-11-07T09:46:16Z] exit=0 (report_after_T1_2)
[2026-11-07T09:46:16Z] node /work/qa/collect.mjs T3 2
[2026-11-07T09:46:52Z] node /work/qa/validate.mjs --final
[2026-11-07T09:46:52Z] exit=0 (validate-t1-repeat)
[2026-11-07T09:46:52Z] node /work/qa/report.mjs
[2026-11-07T09:46:54Z] exit=0 (report-t1-repeat)
[2026-11-07T09:46:54Z] node /work/qa/audit_report.mjs
[2026-11-07T09:46:55Z] exit=0 (audit-t1-repeat)
[2026-11-07T09:46:55Z] git diff --check
[2026-11-07T09:46:55Z] exit=0 (diff-t1-repeat)
[2026-11-07T09:47:32Z] node /work/qa/report.mjs
[2026-11-07T09:47:33Z] exit=0 (report-repeat-flag-precision)
[2026-11-07T09:47:33Z] node /work/qa/audit_report.mjs
[2026-11-07T09:47:33Z] exit=0 (audit-repeat-flag-precision)
[2026-11-07T09:47:34Z] git add -- docs/qa/QA6_REPORT.md
[2026-11-07T09:47:34Z] exit=0 (repeat-milestone-add)
[2026-11-07T09:47:34Z] git commit -m docs\(qa\):\ QA6\ T1\ repeat\ medians\ and\ confirmation
[2026-11-07T09:47:34Z] exit=0 (repeat-milestone-commit)
[2026-11-07T10:01:39Z] node /work/qa/recovery.mjs
[2026-11-07T10:01:39Z] exit=0 (recovery-final)
[2026-11-07T10:03:05Z] node /work/qa/validate.mjs --final
[2026-11-07T10:03:06Z] exit=0 (validate-recovery-final)
[2026-11-07T10:03:06Z] node /work/qa/report.mjs --final
[2026-11-07T10:03:06Z] exit=0 (report-recovery-final)
[2026-11-07T10:03:06Z] node /work/qa/audit_report.mjs
[2026-11-07T10:03:07Z] exit=0 (audit-recovery-final)
[2026-11-07T10:03:07Z] git diff --check
[2026-11-07T10:03:07Z] exit=0 (diff-recovery-final)
[2026-11-07T10:19:39Z] node /work/qa/validate.mjs --final
[2026-11-07T10:19:40Z] exit=0 (validate-final-2)
[2026-11-07T10:19:40Z] node /work/qa/report.mjs --final
```

Data validation: 7 ended boots, 91 checks, 0 errors; repeat-control checks T1:6/6; native schema/evaluation, profile/URL, camera order, nonempty samples and unchanged required source hashes. [validation.json](/work/evidence/qa6/validation.json); [report_audit.json](/work/evidence/qa6/report_audit.json); [requirements.json](/work/evidence/qa6/requirements.json); collector revision limits: [method_notes.md](/work/evidence/qa6/method_notes.md).

Preserved helper sources: [scripts/serve.mjs](/work/evidence/qa6/scripts/serve.mjs), [scripts/collect.mjs](/work/evidence/qa6/scripts/collect.mjs), [scripts/run.sh](/work/evidence/qa6/scripts/run.sh), [scripts/report.mjs](/work/evidence/qa6/scripts/report.mjs), [scripts/validate.mjs](/work/evidence/qa6/scripts/validate.mjs), [scripts/audit_report.mjs](/work/evidence/qa6/scripts/audit_report.mjs), [scripts/queue.mjs](/work/evidence/qa6/scripts/queue.mjs). Smoke evidence: [smoke/summary.json](/work/evidence/qa6/smoke/summary.json) (zero pageerrors, zero console errors, zero same-origin JS/GLB failures; image visually inspected).

STATUS: GO
