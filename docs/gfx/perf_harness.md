# Graphics measurement harness

Tóm tắt: chỉ bật trên máy cục bộ/LAN có `qa=1`. Điện thoại đo thời gian khung;
không có timer thì GPU là `null`. Mặc định 60 fps, vượt ngân sách vẫn FAIL;
30 fps chỉ dành cho tiết kiệm pin. SwiftShader chỉ kiểm chức năng/schema.

## Local and phone entry

Serve a built or allowlisted root (the `tools/build_pages` output plus the owner's assets), NOT the repo root: the working tree may hold untracked files (archives, keys). Bind to the private LAN address and restrict the firewall to the LAN:

```sh
cd <built-root> && python -m http.server 8177 --bind <host-lan-ip>
```

Keep host and phone on the same private LAN. Open
`http://<host-lan-ip>:8177/?qa=1&bench=1&timefreeze=1` in the owner's phone browser,
choose a character, then press solo Start. The run starts three seconds after the
world-started event. Keep the page foregrounded. Do not publish a public deployment
for this measurement. Allow the local firewall only for the private LAN as needed.

`&benchfps=60` temporarily requests 60 through the existing graphics event; battery
mode wins and no preferences are written. `&qaProfile=T2M` labels the budget to
compare; it does not assign device quality. Without it, use `gfx.profile` when
installed, otherwise the explicit provisional TIER mapping (tier 2 is T2, not T2M).
The existing cap policy is recorded, not changed by this Stage 0 package.

The result panel shows each row and camera, selectable JSON, and **Chép**. Clipboard
permission is requested only on that click; plain HTTP uses textarea selection and
copy fallback. JSON stays in `__hp.gfx.bench.result` and `hp3d.bench.last` locally.
There is no upload. Copy the result to the owner manually.

## HUD, route and soak

- `?qa=1&perf=1`: compact DOM HUD, updated twice per second; collapse with its button.
- `?qa=1&bench=C1,C3&benchdwell=4`: selected route scenes, two cameras each.
- `?qa=1&bench=soak&timefreeze=1`: 15-minute loop, per-minute drift counters.
- `&soakmin=2`: QA duration override. Keep the phone foregrounded and do not lock it.

A soak heartbeat is written every ten seconds. If the browser kills/reloads the tab,
open any `?bench=` again; the previous minute and last heartbeat appear prominently.
Only a completed run says `survived: true`. A short dwell may be extended to obtain
one steady frame on a very slow functional renderer; both durations are recorded.
The first second after teleport is excluded, including intervals crossing its end and
slow submissions that began inside it; the maximum frame is the hitch metric.

The built-in route resolves landmark keys and longest named road segments. This
snapshot stores street labels as `n/x/z/d` and road polylines under `ROADS_DT`.
If X0c's `__hp.golden.list()` is nonempty, the bench uses its walk/high cameras and
main conditions; load that package's JSON via its own QA API first. Runtime never
loads files from the tools directory.

## APIs for later packages

```js
import { BUDGET, SHARES, SUBSYS_GROUP, budgetFor, evaluate } from './budget.js';
const limits = budgetFor('T2M'); // deep-frozen; optional 120 only for T3/T2
const result = evaluate('T2M', { ...stats.window(2000), ...stats.bytes() });
```

The table has no device assignment. `programsOverBase` needs `programsBase` supplied
by the caller. Missing GPU is skipped, not counted as pass/fail. Shares are
provisional advisory allocations; CPU shares require render-side A/B deltas.

```js
const stats = __hp.gfx.stats;
stats.start();                    // no wrappers/listeners until this call
stats.window(2000);               // X0d dynamic resolution input
stats.sample();                   // most recent rendered frame
stats.bytes();                    // cooperative slice; keep calling while pending
stats.split(true);               // at most one instrumented frame/second
stats.split(false);
stats.stop();                    // restores original render/shadow functions
```

`window(ms)` returns `n`, `frameP50/P95/P99/Min`, `cpuFrameP50/P95`, `cpuRenderP95`,
`gpuP50/P95`, `callsP95`/`trisP95` with main/shadow/post/other/total, `programs`,
`renderScale`, `pixelRatio`, `effectivePixelRatio`, `renderMP`, `droppedFrames`,
`skippedByCap`, `hostStalls`, `longTasks`, `cap`, `refreshHz`, `refreshSource`, plus
last completed memory scan. Percentiles of individual counters need not sum;
the underlying *same frame* counters always do. The default ring retains 4096 frames.

CPU frame begins after the game's frameDue gate. CPU render begins at the frame
hook. rAF intervals are between rendered frames. An opt-in rAF observer estimates
refresh and counts skipped callbacks. There is no WebGL1 fallback. A ring of four
WebGL2 elapsed queries is polled later; unavailable/disjoint results stay null.
`gpuTimer` on raw stats is capability, while bench device GPU fields describe an
actual completed measurement and separately record capability. The HUD distinguishes
an absent extension from an available timer still awaiting a sample.

The renderer's `info.autoReset` is never changed. For r160, the reset occurs after
shadow rendering, so the final main counter already excludes shadow; with
`autoReset=false`, subtract the measured shadow delta from the enclosing delta.
Every composer `render()` is accumulated, including fullscreen passes.

`tagRoots(scene,hp)` first honors explicit `userData.gfxSys`, then known public
roots, then the documented name rules. Children inherit. `beginSplit` observes
actual object draw-counter differences for one frame and restores callbacks.
`hideSys(scene,name,true/false)` requires local QA and restores original visibility,
including roots that started hidden. Label that experiment **render-side delta**:
simulation continues. Unnamed objects that cannot be identified remain `other`.

`__hp.gfx.bench.run({scenes:['C1','C5'],dwell:4})` is the URL run path; `cancel()`
requests cancellation. Its pin tracker works from activation onward; the base
write-only setter cannot reveal a pin applied before the harness was activated.
The result records that limitation. Force/time are restored to their recorded
values; the base API does not expose the private clock/force state.

## Host ABBA

Ask the owner to turn OLED Care off before long host runs; the tool only records
`--oled-care off|unknown`. Install dependencies on the host, not inside the box.
Use the existing `PW_PATH` / `CHROME_PATH` environment settings.

```sh
node tools/qa/gfx/perf_gate.mjs --a-root /path/base --b-root /path/change \
  --pairs 5 --views d13 --viewport 1280x720 --viewport 1920x1080 \
  --tier 2 --profile T2 --oled-care off --out /path/results \
  --compare-d13 docs/perf/d13.csv
```

Host order is ABBA for every pair, one GPU lock/browser at a time. Views settle
1.8 seconds and contribute at least 60 rendered frames. `std` is 24 views, `d13`
is 39, `golden` reads the host tools JSON, or provide a JSON view array.
`--hide-sys veg` hides vegetation on B only. `--targetFps 120` changes the evaluation
limit for PC only; it does not add a product 120 fps mode to the existing game.

Phone regressions: `--phone emu-mid-phone` or `emu-budget-android` sets CSS viewport,
DPR, touch and CDP CPU throttling. Results are marked `method=emulation`; these are
regression signals, never physical-phone truth. `iphone15promax-lan` prints the
private LAN URL template for the real owner device.

CSV schema 5 has a fixed header in `perf_gate_lib.mjs`; each row retains actual
`GPU` and `TIER`. Missing fields are blank. Paired summaries use median B minus A
within each ABBA block, then median delta and sign consistency across blocks.
Software strings or `--software` force `valid=0` and suppress all timing verdicts.
The software schema smoke groups AA then BB in two sequential boots; it explicitly
records that execution order and cannot stand in for host ABBA.

## Checks and limits

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_*.test.mjs
node tools/qa/gfx/overhead_probe.mjs
CHROME_PATH=/usr/bin/chromium node tools/qa/gfx/bench_smoke.mjs
CHROME_PATH=/usr/bin/chromium node tools/qa/gfx/perf_gate.mjs --software \
  --pairs 1 --views std --limit 2 --a-root . --b-root . --tier 1 --viewport 640x360
```

Memory is an estimate of unique reachable textures, buffers and render targets,
including mip/block/depth/MSAA storage, not a driver VRAM reading. Detached source
images without public dimensions are counted as unknown. Shader-private or
closure-only allocations cannot be recovered through public renderer APIs.
Run the box microprobe without a competing Chromium process for a meaningful CPU
slice result. The owner must still measure HUD-off vs absent on real GPU hardware,
reproduce the d13 baseline, and calibrate T2M and thermal behavior on the LAN phone.

The box acceptance remains partial: final isolated memory-slice wall maximum was
6.401 ms (2 ms limit), although per-frame microprobe p95 passed. See the report
for the measured anonymous-root share and exact-state restoration limitations.
