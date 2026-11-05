# X0b — graphics measurement harness (2026-11-05)

**PARTIAL: the harness is implemented and functionally checked; the strict memory-slice and subsystem coverage gates remain open.**
The box base is the flattened snapshot `b3fc592`; local `noibo` points to it.
The historical `1f397967` object is unavailable. Anchors were located by symbol/name.
No dependencies were installed, no assets or generated data changed, and nothing was pushed.
All raw evidence is under `/work/evidence/x0b/` (below the 60 MiB allowance).

## Reproduce first and checks

The six tests were written before the modules and run against the untouched base.
The required failures were:

```text
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/repo/js/gfx/bench.js' imported from /work/repo/tests/gfx_bench.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/repo/js/gfx/budget.js' imported from /work/repo/tests/gfx_budget.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/repo/js/gfx/budget.js' imported from /work/repo/tests/gfx_budget_eval.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/repo/tools/qa/gfx/perf_gate_lib.mjs' imported from /work/repo/tests/gfx_perf_gate.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/repo/js/gfx/stats.js' imported from /work/repo/tests/gfx_stats.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/repo/js/gfx/subsys.js' imported from /work/repo/tests/gfx_subsys.test.mjs
```

`tests_new_base.txt` retains the complete output. The base full suite was launched
before implementation and is in `tests_base.txt`: **1496 tests, 1466 pass,
18 fail, 12 skip**. The focused final tests pass (34 cases, including teleport-interval exclusion
and missing versus pending GPU timer display). The final full suite reports **1530 tests, 1500 pass, 18 inherited failures,
12 skip**, with zero new failures and zero missing base tests. The earlier
paused run is retained separately; the final run used the frozen code tree. `water_base.txt` and
`water_final.txt` both pass all five destinations.

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 \
  tests/gfx_budget.test.mjs tests/gfx_budget_eval.test.mjs tests/gfx_stats.test.mjs \
  tests/gfx_subsys.test.mjs tests/gfx_bench.test.mjs tests/gfx_perf_gate.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs
node tools/waterbfs.mjs
```

## APIs for later packages

```js
// js/gfx/budget.js — pure, deep-frozen table; no device assignment
PROFILES; BUDGET; SHARES; SUBSYS_GROUP;
budgetFor(profile, { targetFps: 60 /* 120 only T3/T2 */ });
evaluate(profile, { ...stats.window(2000), ...stats.bytes(), programsBase },
         { targetFps: 60, profileSource: 'provisional-tier' });
// -> { pass, profile, targetFps, profileSource?, rows, shares }
provisionalProfileFromTier(2); // T2; T2M requires an explicit profile
```

Every table literal is pinned in the tests. Frame equality passes, an exceeded T1
floor remains FAIL, and `fallback30` is always `battery-only`. The default frame
limit is 1000/60 ms; the PC 120 limit is 1000/120 ms with other rows unchanged.
Missing GPU is skipped as `no-gpu-timer`, missing shader baseline as `missing`;
neither invents a measurement. Shares are provisional and sum to 1 for each
metric on T3/T2/T2M/T1. CPU shares require render-side A/B measurements.

```js
// js/gfx/stats.js
const stats = createStats({ renderer, scene, hooks, now });
stats.start({ capacity: 4096, cap: () => currentCap }); stats.active;
stats.frameBegin(rafTimestamp); stats.sample(); stats.sample(frameId);
stats.window(2000); stats.bytes(); stats.split(true); stats.split(false); stats.stop();
```

`window(ms)` exposes `n`, `frameP50`, `frameP95`, `frameP99`, `frameMin`,
`cpuFrameP50`, `cpuFrameP95`, `cpuRenderP95`, `gpuP50`, `gpuP95`,
`callsP95`/`trisP95` (`main`, `shadow`, `post`, `other`, `total`), `programs`,
`renderScale`, `pixelRatio`, `effectivePixelRatio`, `renderMP`, `droppedFrames`,
`skippedByCap`, `hostStalls`, `longTasks`, `cap`, `refreshHz`, `refreshSource`,
and the latest memory scan. `bytes()` returns `texMiB`, `geoMiB`, `rtMiB`,
`gfx2TexMiB`, `unknownTextures`, `measuredAt`, `pending`; continue calling while
pending. Scans begin at least five seconds apart and use cooperative slices.
A requested window allocates; the normal frame path reuses 24 typed buffers.
Only split frames patch draw callbacks, at most once per second.

The inactive path has no renderer wrapper, hook subscription, observer or DOM.
Stopping restores the exact render/shadow function identities. CPU frame starts
after `frameDue`; CPU render starts at the `frame` hook. rAF intervals use
consecutive **rendered** frames; interiors without `rendered` are dropped.
An opt-in rAF observer counts cap-skipped callbacks and estimates refresh.

Composer counters are accumulated for **every render call**, without changing
`renderer.info.autoReset`. In this r160 source the reset happens **after** the
shadow pass, so the final auto-reset counter already excludes shadow. For
`autoReset=false`, subtract the observed shadow delta from the enclosing delta.
Summing independently computed p95 counters is not a same-frame identity check.
WebGL2 queries use at most four objects, poll later, and reject disjoint results.
Phones lacking the extension have `gpuMs: null`; frame/CPU time never estimates GPU.
The bench distinguishes timer capability from an actual completed measurement.

```js
// js/gfx/subsys.js — roots only; no changes to world-building modules
SUBSYSTEMS; RULES;
tagRoots(scene, hp); subsystemOf(object);
const oneFrame = beginSplit(scene, renderer); oneFrame.finish();
hideSys(scene, 'veg', true); hideSys(scene, 'veg', false);
```

`hideSys` requires QA permission and restores exact previous visibility, including
already hidden roots. Label its results **render-side delta**: simulation keeps running.

```js
// js/gfx/bench.js / bench_route.js / bench_schema.js
parseBench(new URLSearchParams(location.search));
__hp.gfx.bench.run({ scenes: ['C1', 'C5'], dwell: 4 });
__hp.gfx.bench.cancel(); __hp.gfx.bench.result;
resolveRoute(); selectRoute(__hp); // golden registry only when list() is nonempty
BENCH_SCHEMA_VERSION === 1; validateBench(result); // { ok, errors }
```

Runs use the same URL/API collector, start three seconds after world-started for
URL activation, exclude the first second around teleport, and retain actual steady
frames instead of averaging scene percentiles. The exclusion also covers rAF
intervals crossing that boundary and slow submissions completing later. Short
dwells extend up to the 120-second watchdog if no steady frame was rendered;
nominal and actual dwell durations are both recorded. FPS override is an event
only, battery wins, and original settings are restored without storing preferences.
Soak writes a ten-second heartbeat and minute drift counters. Only a completed
run sets `survived`; a stale heartbeat is shown prominently next time.

## Subsystem discovery and rules

Top three scene levels, names/types/child counts/mesh counts are saved in
`scene_tree_t1.json` and `scene_tree_t3.json`. Explicit `userData.gfxSys` wins;
public handles are next, name/parent patterns next, and anonymous unknown roots
remain `other`. Descendants inherit root tags rather than every mesh being stamped.

| Source/rule family | Fine subsystem |
|---|---|
| `world.trees`, flower pickups/beds; tree/hedge/bush/flower names | veg |
| `horizonCity`, world/cityx handles, horizon_city/hcity names | cityx |
| hlod, horizon_bridges_ports | hlod |
| world.lmProc/landmarks; lm_/lmp_/bridge_group/hvt_/binh_/opera/lechan | landmarks |
| traffic handle; traffic/car_batch/bus_batch | traffic |
| npc4 handle; npc/pedestrian/ped_/crowd | npc |
| vehicles/player; humanoid/avatar/boat/vehicle/ride/activity names | actors |
| world.water/tbWater; water/rain/splash/ripple/wake/foam | water |
| dayNight.skyDome; sky/cloud/stars/moon/sun_disc | sky |
| label/nametag/marker/prompt/quest_pin/billboard_ui | ui |
| ground/terrain/landuse/lawn/sand/shore/beach/dirt | ground |
| world.props/cables/lakeFurniture/nightParks; road/street/lamp/fence/sign/curb/pier | street |
| world.fabric.meshes; building/house/facade/kit_/fab_/mrg/block/fabric/shop | buildings |
| No trustworthy handle/name | other |

`ground → street` is provisional. Buildings map to kits; traffic/npc/actors share
one allocation; water/sky/hlod/cityx another; ui maps to post_ui. `other` has no share.

Measured split frames (main/shadow/post/other are pass counts; the percentage is
**subsystem other within main**, a different quantity):

| Tier / view | Calls main / shadow / post / other / total | Tris main + shadow | Other main | Attribution call / tri error |
|---|---:|---:|---:|---:|
| T1 / opera | 331 / 0 / 0 / 23 / 354 | 1200180 | 25.0755% | 0 / 0 |
| T1 / market | 161 / 0 / 0 / 23 / 184 | 910718 | 26.7081% | 0 / 0 |
| T1 / night street | 182 / 0 / 0 / 23 / 205 | 634753 | 8.2418% | 0 / 0 |
| T3 / opera | 267 / 93 / 5 / 25 / 390 | 2725375 | 14.6067% | 0 / 0 |
| T3 / market | 124 / 68 / 5 / 25 / 222 | 1969951 | 3.2258% | 0 / 0 |
| T3 / night street | 167 / 84 / 5 / 25 / 281 | 1942769 | 7.7844% | 0 / 0 |

All six same-frame calls/tris sum identities are exact; attribution error is zero
(inside the ±2% requirement). T3 forced shadow updates produced 93, 68 and 84
shadow calls; the composer contributed five post calls. The target `other ≤5%`
is **not met** on five of six views. Top untagged names are empty strings,
including Box/Cylinder/Plane/Sphere/Circle meshes and anonymous groups; frequent
materials are unnamed, `cellAtlas`, and `cellmat_glass`. Examples and positions
are in `untagged_draws.json` and `inspect.json`. Assigning all anonymous boxes to
buildings would falsify the split, so these remain reported as `other`.

## Read-only smoke and evidence limits

There were two smoke game boots, T1 then T3. Inert checks report inactive stats,
zero X0b hook subscriptions and no HUD/result DOM. Render/shadow functions restore
exactly. Same-state off/off/on captures at 640×360 show:

| Tier | Off/off noise mean / max / changed bytes | Stats-on difference | Function identity |
|---|---:|---:|---|
| T1 | 0 / 0 / 0 | 0 / 0 / 0 | exact |
| T3 | 0 / 0 / 0 | 0 / 0 / 0 | exact |

The comparison used a synchronous fixed `performance.now()` for existing animated
render callbacks, restored in `finally`; it compares identical scene state and
render pipeline. Initial noisy captures remain in the evidence. This proves the
wrapper does not change those pixels; it is not an overhead or performance claim.
No pageerror occurred. T3 used three logged lite substitutions because only lite
assets were supplied; full audio/horizon requests were missing. This is not a
full-quality asset check. The T1 corrected collector and identity check reused
perf_gate's existing A browser; T3 was corrected within its original browser.
No replacement game boot was launched for either correction.

`bench_t1.json` and `bench_t3.json` validate and each contain C1/C5 walk/high with
nonempty samples. These very slow software runs yielded one steady sample per
camera at the original collector checkpoint; no timing or fps conclusions are
valid. Result-panel shots are 390×844, route/HUD shots are small. The final teleport-boundary fix was rechecked in the existing B browser: four
nonempty camera samples, four hitch records, schema valid, survived true. The HUD
slice pump also ran there. Its final pending-timer caption was subsequently
corrected and unit-tested; the saved HUD image predates that caption-only edit.
T3 was not rebooted for these collector/UI refinements. A single frame is
functional evidence, not a representative p95.

Bench excerpt (timing values intentionally omitted here; raw evidence is intact):

```json
{
  "schema": 1,
  "mode": "route",
  "profile": "T1",
  "profileSource": "provisional-tier",
  "routeSource": "bench_route",
  "measurementValid": false,
  "survived": true,
  "previousSoakInterrupted": null,
  "device": {
    "tier": 1,
    "platform": "desktop",
    "gpuTimer": "webgl2"
  },
  "scenes": [
    {
      "id": "C1",
      "camera": "walk",
      "n": 1,
      "hitchRecorded": true
    },
    {
      "id": "C1",
      "camera": "high",
      "n": 1,
      "hitchRecorded": true
    },
    {
      "id": "C5",
      "camera": "walk",
      "n": 1,
      "hitchRecorded": true
    },
    {
      "id": "C5",
      "camera": "high",
      "n": 1,
      "hitchRecorded": true
    }
  ]
}
```

## Final route cameras

Landmark anchors use LM keys; named road anchors use the longest segment midpoint.
This snapshot's STREETS stores `n/x/z/d` labels, so named `ROADS_DT` polylines are
used when STREETS has no `pts`. No generated file was edited. Conditions match
the specified eight scenes. C3 was shifted 5 m west from the initial route point;
C4 shifted 20 m north to the dry bank. No correction exceeds 60 m.
All 16 cameras were checked at both tiers: ground 2 m, footprint top −1 m,
walk eye 3.6 m. `route_check.json` has the complete anchor/condition records.

| Scene / camera | X | Z | Eye Y | Yaw rad | Pitch rad | Ground / footprint top |
|---|---:|---:|---:|---:|---:|---:|
| C1 / walk | 0.000 | 57.000 | 3.6 | 3.141593 | 0.000000 | 2 / -1 |
| C1 / high | 0.000 | 57.000 | 62.0 | 3.141593 | 1.047198 | 2 / -1 |
| C2 / walk | 313.000 | 482.000 | 3.6 | -2.287338 | 0.000000 | 2 / -1 |
| C2 / high | 313.000 | 482.000 | 62.0 | -2.287338 | 1.047198 | 2 / -1 |
| C3 / walk | -1146.000 | 270.000 | 3.6 | 3.141593 | 0.000000 | 2 / -1 |
| C3 / high | -1146.000 | 270.000 | 62.0 | 3.141593 | 1.047198 | 2 / -1 |
| C4 / walk | -974.000 | 284.000 | 3.6 | -1.570796 | 0.000000 | 2 / -1 |
| C4 / high | -974.000 | 284.000 | 62.0 | -1.570796 | 1.047198 | 2 / -1 |
| C5 / walk | 492.250 | -452.400 | 3.6 | -1.585819 | 0.000000 | 2 / -1 |
| C5 / high | 492.250 | -452.400 | 72.0 | -1.585819 | 1.047198 | 2 / -1 |
| C6 / walk | 1123.000 | -1020.000 | 3.6 | 1.570796 | 0.000000 | 2 / -1 |
| C6 / high | 1123.000 | -1020.000 | 72.0 | 1.570796 | 1.047198 | 2 / -1 |
| C7 / walk | -234.000 | 191.000 | 3.6 | 3.141593 | 0.000000 | 2 / -1 |
| C7 / high | -234.000 | 191.000 | 52.0 | 3.141593 | 1.047198 | 2 / -1 |
| C8 / walk | 0.000 | 57.000 | 3.6 | 3.141593 | 0.000000 | 2 / -1 |
| C8 / high | 0.000 | 57.000 | 302.0 | 3.141593 | 1.047198 | 2 / -1 |

C8 high is 300 m above ground (Y=302); the companion walk camera remains 1.6 m
above ground. `route_C1.png` through `route_C8.png` show the eight walk destinations.

## CPU microprobe

`overhead_probe.mjs` runs 5000 frames × 3 repeats, 12 render calls / 650 draws,
with shadows every fourth frame. Chromium was closed and the whole suite still
paused for the final isolated probe. `overhead.json` and `overhead_final.log`
retain the result (exit 1):

| Repeat | Added inactive p95 ms | Added active p95 ms | Ring buffer allocations |
|---|---:|---:|---:|
| 1 | 0.000516 | 0.007848 | 24 |
| 2 | 0.000420 | 0.006605 | 24 |
| 3 | 0.000353 | 0.006044 | 24 |

Both frame-path limits pass (inactive ≤0.002 ms; started ≤0.05 ms). The 3000-texture
scan took 1415 slices: p95 **0.039739 ms**, maximum **6.401209 ms**.
The maximum **fails the 2 ms limit**; thread CPU maximum was 4 ms at the platform's
available resolution. The estimator returned 16000 MiB total textures and
4000 MiB GFX2 for the synthetic 1024² RGBA+mips fixture.

The scanner limits each call to 32 small operations / a 0.1 ms cooperative target,
but GC/JIT/scheduling can interrupt a call. This explains why a small p95 cannot
certify the requested maximum; it does not waive the failure. Prior failures,
including the Chromium-contention maximum 20.301 ms, remain under
`overhead_with_chromium.json`, `overhead_*` and `memory_gc_diagnostic.json`.
These are fake-renderer CPU measurements only, never GPU or in-game overhead.

A final isolated experiment removed temporary scan cursors/value arrays and kept
the same estimator results; its eight stats tests passed. Three cold candidate
maxima were 3.536, 2.496 and 3.010 ms, all still over 2 ms (paired current-code
maxima 4.624, 7.408, 4.573 ms). The candidate was **not applied**; code and measured
inputs/results are in `stats_candidate.mjs`, `candidate_tests.txt`, and
`memory_compare.json` outside the repository. The acceptance result remains FAIL.

## perf_gate software smoke

Command (two sequential A/B boots, no GPU lock under `--software`):

```sh
CHROME_PATH=/usr/bin/chromium node tools/qa/gfx/perf_gate.mjs --software \
  --pairs 1 --views std --a-root /work/repo --b-root /work/repo \
  --viewport 640x360 --tier 1 --limit 2
```

The host path uses actual ABBA with at least five pairs and the existing GPU lock.
The software smoke groups the two A runs then the two B runs to honor the two-boot,
one-Chromium constraint; summary explicitly records this deviation. Logical ABBA
order columns are retained. It cannot establish a timing comparison. Every row
must be schema 5, GPU/TIER must come from the game, and all software rows are
`valid=0`. The run completed with **8 rows, 8 invalid rows, zero page errors**.
Both views have zero A/B deltas for main/total calls and triangles, sign consistency
1. The summary has `timingVerdict: null` and omits timing metrics. This is a schema
and count check only. The long-lived process had loaded an earlier summary helper;
`summary.json` was replayed from the unchanged CSV through the final pure library
(to aggregate overall by pair). Its original process output is retained as
`summary_from_running_process.json`; no browser was reopened.

Exact header and first two **invalid diagnostic** rows (timing columns are raw
software output, not performance evidence):

```csv
schema,phase,run,pair,order,side,GPU,TIER,profile,profileSource,renderScale,viewport,view,targetFps,valid,frame_p50,frame_p95,frame_p99,frame_min,cpu_frame_p50,cpu_frame_p95,cpu_render_p95,gpu_p50,gpu_p95,calls_main,calls_shadow,calls_post,calls_total,tris_main,tris_shadow,tris_post,tris_total,programs,tex_MiB,geo_MiB,rt_MiB,host_stalls,errors
5,abba,0,0,0,A,"ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)",1,T1,provisional-tier,1,640x360,pano_001_h270,60,0,6233.099999999977,13716,17232.600000000035,5066.400000000023,108.10000000149012,5666.60000000149,5605.29999999702,6164.834228,13625.593955,345,0,0,368,1148653,0,0,1154617,85,154.5588264465332,146.18098735809326,0,59,0
5,abba,0,0,0,A,"ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)",1,T1,provisional-tier,1,640x360,pano_001_h090,60,0,5983,6966.29999999993,9816.300000000047,800,90.70000000298023,138.79999999701977,83.70000000298023,5922.775538,6864.352022,445,0,0,468,1266575,0,0,1272539,87,154.5610237121582,130.84147930145264,0,61,0
```

## Full-suite comparison by test name

The base inherited failure names are:

- `first page code transfer delta stays under 10 KiB and art references have provenance`
- `full/N1_Nam: design, bytes, masks, normals, size, deterministic export and 5 animation times`
- `full/N1_Nu: design, bytes, masks, normals, size, deterministic export and 5 animation times`
- `lite/N1_Nam: design, bytes, masks, normals, size, deterministic export and 5 animation times`
- `lite/N1_Nu: design, bytes, masks, normals, size, deterministic export and 5 animation times`
- `rendered guest reminder waits for its trigger and respects snooze`
- `resize uses premultiplied alpha and dilation does not grow cutout coverage`
- `rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice`
- `save reminder waits behind cinematic and dismisses normally after ride without intercept deadlock`
- `tests/a12_n2_split.test.mjs`
- `tests/a13_2d.test.mjs`
- `tests/a16a_facade.test.mjs`
- `tests/a4_cde_art.test.mjs`
- `tests/act1_chess_look.test.mjs`
- `tests/j5_fidelity.test.mjs`
- `tests/ld_queue_frontage.test.mjs`
- `tests/ld_queue_server.test.mjs`
- `tests/ui3_brand.test.mjs`

Comparison by test name (`suite_comparison.json`): **zero new failures, zero
resolved failures, zero missing base tests**. All 18 failures listed above occur
on both base and final. No test-name duplicates or nested reporter entries were
present. The focused suite is 34/34 both with and without the three-line hook
(`tests_new.txt`, `tests_without_main_hook.txt`).

| Suite | Tests | Pass | Fail | Skip |
|---|---:|---:|---:|---:|
| Untouched base | 1496 | 1466 | 18 | 12 |
| Final frozen code | 1530 | 1500 | 18 | 12 |

`tests_final.txt` is the final exact-code run; `tests_final_exact.txt` is its
retained original. `tests_final_before_gpu_caption.txt` is the earlier 1529-test
run that had already loaded the HUD test file before the final caption regression
was added. That run also had no new failures. The packaging-only commits below
restore identical code bytes, so they do not invalidate the exact-code run.

Existing raster test A9 opens Chromium itself (`chromium.launch` in its test).
There were **seven total browser boots: two smoke + two perf_gate + three
suite-owned A9 launches** (base, initial final, frozen-code final). Thus the
literal four-boot acceptance is not met. Even the two required unmodified suite
runs add two browser boots beyond the harness's four. No existing test was
edited or suppressed. No two browsers ran concurrently.

## Owner steps: real phone over the private LAN

1. Use the complete host checkout and assets. On the host run
   `python -m http.server 8177 --bind 0.0.0.0`; permit that port on the private LAN.
2. Put the owner's iPhone 15 Pro Max on the same LAN. Open
   `http://<host-lan-ip>:8177/?qa=1&bench=1&timefreeze=1` in Safari. This is a local
   measurement server, never a public deployment.
3. Select the character and choose solo Start. Keep the page foregrounded; the
   route starts three seconds after world-started. Append `&qaProfile=T2M` to
   label the phone budget. It does not change TIER or product quality.
4. Append `&benchfps=60` when measuring the requested 60 target. It temporarily
   lifts the legacy automatic mobile cap, unless battery mode is enabled. The
   result records original fps/cap/battery; the existing default policy is not
   changed by this package. The budget still fails above its 60 target.
5. At completion use **Chép** (or select the JSON textarea) and retain the JSON.
   It also remains under `__hp.gfx.bench.result` and `hp3d.bench.last` locally.
6. For thermal/tab-survival testing open
   `http://<host-lan-ip>:8177/?qa=1&bench=soak&timefreeze=1&qaProfile=T2M&benchfps=60`.
   Default duration is 15 minutes; `&soakmin=N` changes it for QA. Keep the tab
   visible and the device unlocked. If the tab disappears/reloads, open any bench
   URL again and preserve the prominent previous-interruption record. Only an
   uninterrupted completed run reports `survived: true`.

## Still open / for XH0 on the host

- Reproduce d13's 39 views/after2 baseline on real GPU hardware, then run at least
  five ABBA pairs with requested viewports. Turn OLED Care off with the owner;
  the runner only reminds and records `--oled-care off|unknown`.
- Measure actual HUD-off stats versus absent on real hardware. Box CPU loop
  timings cannot establish game/GPU overhead.
- Calibrate T2M and provisional subsystem shares using the real LAN phone. Phone
  frame times are authoritative when the timer extension is absent; emulated
  profiles are regression signals only. There is no physical Android device.
- Resolve anonymous roots honestly to approach the 5% `other` goal. Do not
  reclassify by geometry shape or hard-coded positions to make the number pass.
- Reduce the measured 6.401 ms memory slice maximum below 2 ms; reachable public
  data estimates omit inaccessible closure-only resources. Unknown source-image
  dimensions are explicitly counted, not guessed.
- Base `pinQuality` is write-only. Tracking begins when QA activates, so a pin
  set before activation cannot be read/restored exactly under the permitted hook.
  The result records `pinStateSource`. URL activation tracks from startup.
- Previous visible time and tracked weather force are restored, but base exposes
  no getter for its private clock/force progression. Exact private-state restore
  needs a later owner/API change. Interior refusal and event-only FPS restore are
  covered by tests.
- The literal four-boot/whole-suite and two-boot/strict-software-ABBA constraints
  conflict as described above. No software timing verdict is produced.

## Commit / scope check

The budget, stats, subsystem, bench, HUD, runner and focused corrections are in
separate Vietnamese commits with the requested co-author. The API entry is committed independently as `59380a0`, so the rest of the
harness and all 34 focused tests work without the main hook. The **last code
commit is `f486a24`, containing only the three additions to main.js**; the report
commit follows it. An earlier combined integration commit was reverted and
split without amending or rewriting history. Final code is byte-identical to
the tree used for the frozen-code whole suite. `git diff noibo -- js/main.js` is exactly three additions and
zero removals. KNOWLEDGE has only one new trailing X0b section. No prohibited
module, dependency, asset, generated data, configuration or existing test changed.

STATUS: PARTIAL: items 1–7 implemented and tests pass without regressions; memory slice limit, other coverage, exact prior-state restore and literal boot/order acceptance remain open
