# Render core v2

Tóm tắt: `gfx2` mặc định tắt. Profile chỉ điều khiển render, không đổi TIER/hình học.
Điện thoại mặc định T1/60 FPS; iOS chưa tự lên T2M trước khi thử bộ nhớ trên máy thật.
Đổi scale dùng viewport RT, không cấp phát lại. Các gói sau đăng ký material làm ấm
và đọc `__hp.gfx.profile.id`, `__hp.gfx.dynres.scale`.

`initGfx2({params, device, graphics, bootLite})` runs before renderer creation.
`bootLite` may be a getter. An absent flag returns an inert facade; it creates no
Three objects, touches no storage or renderer, and installs no diagnostic keys.

The exact case-sensitive grammar is `?gfx2=1` for all names, `?gfx2=0` or no
parameter for off, and `?gfx2=core,grade,...` for a list. Names are `core`, `grade`,
`kits`, `materials`, `light`, `sky`, `weather`, `street`, `veg`, `water`, `surfaces`,
`actors`, `lod`, `diet`. Every recognised name implies `core`. Unknown names are
ignored with one warning. A list with no recognised name is off. `all` and `DIET`
are not aliases. The look flag works on public hosts too.

Only `qaAllowed()` permits `qaProfile=T3|T2|T2M|T1|T0`, `dynres=off|auto|0.5..1`,
`lut=identity`, and `fxaa=0|1`. Profile floors still constrain pins. Automation,
`aq=0`, and `dynres=off` disable automatic resolution changes. A QA pin can still
select a deterministic scale. QA is never granted merely by webdriver.

| Profile | AA | Scene samples | Canvas DPR cap | Grade LUT taps | Sharpen |
|---|---|---:|---:|---:|---|
| T3 | MSAA | 4 | 2 | 3 | scale < .9 |
| T2 | MSAA | 4 | 1.5 | 3 | scale < .9 |
| T2M | FXAA | 0 | 2 | 1 | off |
| T1 | FXAA | 0 | 1.5 | 1 | off |
| T0 | none | 0 | 1 | 1 | off |

Read pixel caps, resolution ranges and performance budgets from `budgetFor()`;
this package does not define a second budget table. T0 has fixed scale 1. AO and
bloom retain the geometry tier's existing settings on T3/T2; other profiles have
neither. The optional T2 2x MSAA stretch is not implemented.

Profile precedence is QA override, software renderer (T0), boot recovery (T1),
then desktop TIER mapping or phone policy. Phones start T1. Explicit high/medium
select T2M and low selects T1. Otherwise a cached demotion wins, then a qualifying
cached/loading score can select T2M. `IOS_T2M_ALLOWED=false` blocks automatic iOS
promotion and records `blockedBy:'ios-soak'`; explicit quality and QA still work.
No profile rewrites `device.TIER` or builds a different world.

The loading phone benchmark owns a 512-square target, an ALU quad and 1600 lit
instanced boxes. It synchronises repetitions with one-pixel readback, never a GPU
query, and releases its materials, geometries, instance buffers and target.
`hp3d.gfx.mbench.v1` stores `{v,gpu,screen,score,at}`. GPU/version changes invalidate
it; orientation changes do not. The score threshold is provisional for XH0.
The deadline check cannot pre-empt a browser stall inside synchronous readback;
an overrun is reported as an aborted run, never as a qualifying score.

`createDynres({range,step,holdMs,now})` consumes
`push({frameMs,cpuMs,gpuMs,targetMs,cpuBudgetMs,gpuBudgetMs})`. A one-second p90
window lowers one .05 step only for GPU pressure (or low CPU time without a GPU
timer). CPU-bound windows count but do not lower resolution. Three stable
seconds permit one upward probe. A failing probe reverts and backs off for
10, 20, 40, then at most 60 seconds. Moves are separated by one second.

`createRTPool({maxRenderMP})` manages the pass's scene/AO/blur attachments. Resize
allocates their maximum internal sizes with aspect preserved. Scale changes only
write viewport, scissor and sampling uniforms. Scaled shaders clamp sampling to
the last half texel of the active subrect. Composer output remains full size.
The pass without a pool retains the base shaders and uniform keys byte for byte.

`createGovernor({now})` only demotes T2M to T1, after ten continuous GPU-bound
seconds over budget at the floor. The demotion reduces canvas/pixel caps and
persists `hp3d.gfx.profile.v1`; it never changes the frame cap or promotes in a
session. An overloaded T1 only records `overBudgetAtFloor`.

`frameBegin(ts)`/`frameEnd()` use rendered rAF gaps and elapsed CPU submission
wall time. The only GPU input is X0b's active `stats.window(1000).gpuP95`; this
package creates **no TIME_ELAPSED query**, so it cannot overlap X0b's query.
For X0b measurements, supply the actual cap explicitly:
`stats.start({cap:()=>__hp.gfx.pipeline.describe().frameCap})`.
The owner table has 60/120 rows; battery 30 uses the 60 row's CPU/GPU ceilings
with a 33.333 ms frame target. There is no automatic switch to 30 FPS.

Every profile uses `createFinalPass2({profile,lut,fxaa,sharpen})`. Its order is:
source sampling, optional FXAA using tone-mapped edge luma and linear blending,
the renderer's shared `CustomToneMapping`, sRGB encoding, 32-cube LUT sampling,
optional uniform-controlled contrast-limited sharpening, and the base dither.
Identity/disabled grading still takes one LUT tap. Sharpen creates no variants.
FXAA/LUT variants remain owned by the pass so QA switching needs no new program.

`bakeLut`, `identityGrade`, `blendGrades`, `weatherGrade`, `gradeLinear`,
`selectKeys`, and `createLutDriver({data,taps})` are exported by `lut.js`.
The driver accepts `update({hours,sunEl,weather,weatherIntensity,gameDtHours})`.
XD6 grades use linear white balance, exposure, lift, log2 contrast about .18,
Rec.709 saturation, smoothstep split tone, and sRGB encode/clamp. Weather contrast
and saturation multiply; temperature, tint, lift and exposure add. A 32-cube
RGBA8 is 128 KiB, not the 32 KiB estimate in XD6's prose. No images are used.

The one-tap path bakes into a back texture no more often than every two seconds
of game time, at most four z-layers and a cooperative 0.5 ms budget per slice.
The three-tap path bakes time/weather key cubes on pair/state changes and slices
interpolation of the weather cubes, so two-second transitions and time blending
reuse those cubes. A scheduler/GC pause can exceed a cooperative slice deadline;
`lut.stats.maxSliceMs` records the actual maximum.

Day keys use elevation on the AM/PM branch; night keys use clock time. K03/K04
clamp to eMax-12/eMax-6. Default Oct eMax is 64.6425 degrees. The runtime lacks a
live date/eMax and K10 crossing timestamp, so those rules use the XD6 default
and authored clock, with `provisional=true`. XD6 also leaves the blackbody
observer unspecified; the implementation documents its discrete Planck primary
sampling and Rec.709 normalisation. XB4a must settle that reference convention.
Regenerate data only with
`node tools/gfx/build_luts.mjs --in <xd6_look.json> --out js/gfx/lut_data.js`.

Later packages register before loading finishes:

```js
import {registerWarm} from './warmup.js';
const unregister = registerWarm({
  id: 'package:material', material,
  targets: ['scene'], profiles: ['T3', 'T2']
});
// targets may also include 'post' and 'screen'.
// A factory is lazy and registry-owned until unregister().
```

`warmAll(renderer,camera,{sceneRT,postRT,profile})` binds the appropriate target
while compiling each temporary quad, restores the target immediately, awaits
completion and disposes temporary geometry. Registered materials stay alive.
The core also uploads LUT textures before Start. Diagnostics:
`warmup.snapshot()` gives program count/cacheKeys; `warmup.since(snapshot)`
returns newly compiled cacheKeys. `listWarm()` lists registrations.

Installation extends the existing `hp.gfx` with exactly `flags`, `profile`,
`dynres`, `pipeline`, `warmup`, `lut`, `governor`. X0b keys remain intact.
`pipeline.describe()` reports profile/source, AA/samples/LUT taps/sharpen,
internal/output dimensions, scale and the active frame cap. `dynres` exposes
numeric `scale`, `floor`, `range`, `pinned`, `cpuBound`, `overBudget`, `history(n)`
and QA `pin(s|null)`. Pool targets are available at `pipeline.pool.targets` for
allocation checks. The benchmark result is `governor.bench`.

Under core, battery or explicit 30 means 30 FPS; PC T3/T2 may choose 120; all
other cases, including phone auto, mean 60. The 120 option is added using DOM
text only on eligible PCs. With core off, the old main expression is unchanged
and a saved `120` behaves like `60`. `sw.js` does not cache JS and needs no change.
