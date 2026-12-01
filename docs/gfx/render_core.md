Tóm tắt: GFX2 mặc định tắt; mọi gói đồ hoạ dùng chung `core`. Hồ sơ máy không thay TIER/hình học. Điện thoại mặc định 60 FPS, iOS chỉ tự lên T2M sau khi mở công tắc soak. Dynres đổi viewport, không cấp phát lại RT khi đổi scale.

# Render core v2

`initGfx2({params, device, graphics, bootLite})` runs before the renderer.
`bootLite` may be a getter for the existing boot recovery signal. An off entry
returns inert hooks and preserves optional base arguments by identity. No
renderer, texture, storage access or material is created on that path.

The public look grammar is absent/`gfx2=0` (off), `gfx2=1` (all), or an exact,
case-sensitive comma list: `core,grade,kits,materials,light,sky,weather,street,veg,water,surfaces,actors,lod,diet`.
Each recognised name implies `core`. Unknown names produce one warning per
parse; an entirely unknown list stays off. `grade` is independent of later
lighting/weather packages. With grade disabled the LUT is identity, one tap.

QA overrides are accepted only through `qaAllowed()`: `qaProfile=T3|T2|T2M|T1|T0`,
`dynres=off|auto|0.5..1`, `lut=identity`, `fxaa=0|1`. Existing localhost
`qa=1&qaTier=0..3` also selects the matching diagnostic profile, so a software
adapter can exercise a requested tier without concealing its real GPU string.
Without a QA override software always selects T0, including mobile emulation.

## Profiles

| Profile | AA | MSAA | DPR cap | LUT taps | Sharpen | Dynamic scale |
|---|---|---|---|---|---|---|
| T3 | MSAA | 4 | 2 | 3 | below .9 | budget range |
| T2 | MSAA | 4 | 1.5 | 3 | below .9 | budget range |
| T2M | FXAA | 0 | 2 | 1 | off | budget range |
| T1 | FXAA | 0 | 1.5 | 1 | off | budget range |
| T0 | none | 0 | 1 | 1 | off | fixed 1 |

All overlapping limits, including `maxRenderMP` and the scale range, come from
`budgetFor`, not a second budget table. T3/T2 keep base AO/bloom; lower profiles
have neither effect. Profiles never rebuild the world's existing TIER geometry.

`pickProfile` is pure, in this order: QA; software; boot recovery; desktop tier;
then phone quality, cached demotion, measured/cached bench score, phone default.
Phones start T1; explicit medium/high chooses T2M and low chooses T1. A phone
never automatically gets T2/T3. `IOS_T2M_ALLOWED=false` blocks automatic iOS
promotion and marks `blockedBy:'ios-soak'`; explicit quality and QA still win.
The provisional score threshold needs XH0 calibration. Storage keys are
`hp3d.gfx.mbench.v1` and `hp3d.gfx.profile.v1`, both guarded against denial.

The loading microbench submits a 512-square ALU fill and 1,536 lit instanced
boxes, synchronising with a one-pixel readback. It runs at most once per matching
cached device/version, skips boot recovery, and disposes its resources before
the warm-up snapshot. Software aborts before submission. The deadline is checked
at every boundary; JavaScript cannot preempt an already stalled synchronous
driver call, so elapsed time/abort status must remain visible in device QA.

## Integrating later packages

`window.__hp.gfx` is extended in place. X0d adds only `flags`, `profile`, `dynres`,
`pipeline`, `warmup`, `lut`, `governor`; X0b retains all its own keys.
Use `gfx.profile.id` and numeric `gfx.dynres.scale`; X0b accepts that exact shape.
`pipeline.describe()` returns configured profile/source, AA, MSAA, LUT taps,
sharpen, internal/output dimensions, scale and the active frame cap.

```js
import { registerWarm } from './warmup.js';
const remove = registerWarm({
  id: 'package.material.variant', material,
  targets: ['scene'], profiles: ['T3', 'T2'],
});
// Or factory: () => material; evaluated once and retained until remove().
// Do not dispose a supplied material until its package releases it.
```

Targets are `scene`, `post`, `screen`; `warmAll(renderer,camera,{sceneRT,postRT,
profile,lightingScene})` compiles with the right target. Scene entries use the
real scene lights/fog; post/screen entries use the empty fullscreen scene, as
at render time. The previous target is restored. Temporary quad geometries are disposed;
material owners remain alive so warm programs are not evicted immediately.
`gfx.warmup.snapshot()` returns count/cacheKeys/programs; `since(snapshot)`
lists cache keys introduced afterward. New packages must register every define
variant before Start. Uniform changes such as sharpen introduce no variants.
The AO/blur/composite registrations are restricted to T3/T2; lower profiles
warm their copy path and final variants, keeping unused AO programs out of T0.

## Resolution and frame policy

`createDynres({range,step:.05,holdMs:1000,now})` consumes rendered-rAF deltas,
CPU submission duration and optional X0b GPU samples. Each second it checks p90:
lower for >105% of the target only with GPU pressure or, without a timer,
CPU within budget. CPU-bound windows never lower resolution. After three good
seconds a one-step probe may raise; a failed probe reverts and backs off
10/20/40/60 seconds. Moves stay at least one second apart and respect the floor.
Automation, `aq=0`, `dynres=off` and QA pins fix the controller. QA
`gfx.dynres.pin(.6)` applies immediately; `pin(null)` restores its normal mode.

The RT pool allocates the scene and half-size AO/blur targets at the maximum
internal size, capped by megapixels and aspect. Scale changes edit only
viewport/scissor plus UV/texel uniforms. Composition expands the occupied
rectangle to the full output buffer; bloom/final remain at output resolution.
Only real resizing/profile changes reallocate. The optional T2 MSAA reduction
below .8 is not implemented.

There is one WebGL2 TIME_ELAPSED query owner. X0d starts no queries and uses
`gfx.stats.window(1000).gpuP95` only while X0b statistics are active; otherwise
GPU is null. Call X0b statistics with an explicit cap callback if collecting
core frame-cap metadata, as its unmodified default callback uses legacy policy.

Phones on auto target 60. Battery saver or explicit 30 is the only 30 policy.
Only desktop T3/T2 can request 120; default is 60. Resolution exhaustion can
demote T2M to T1 after ten continuous GPU-bound seconds at the floor; it never
changes the cap or promotes within a session. T1 exhaustion is diagnostic only.

## Final colour and LUT data

The single final pass reads source UVs, filters edges in linear colour using
tone-mapped luma, applies the renderer's existing CustomToneMapping chunk and
exposure, encodes sRGB, samples the 32-cubed 3D LUT, optionally sharpens and
uses the base dither. Three-tap profiles mix two time keys then the weather LUT;
one-tap profiles bake combined grade parameters into a back texture in slices
of at most four z-layers and swap only after completion. The slice target is
1 ms, leaving margin for the 2 ms acceptance bound. RGBA8 32-cubed is 128 KiB.
Weather transitions last two real seconds: one-tap interpolates the weather
parameters before baking; three-tap interpolates the old/new weather LUT bytes
while retaining the two time LUTs. A wet-to-wet change starts at the prior look.

The generator ships only the approved XD6 recipe/key/grade/index/date-pin subset.
No images or runtime data requests are involved. Recipe order: linear white
balance, exposure, lift, log contrast around .18, Rec.709 saturation, smoothstep
split tone, sRGB/clamp. Weather multiplies contrast/saturation and adds
temperature/tint/lift/exposure. Day keys follow supplied sun elevation on the
am/pm branch; night keys use wrapped clocks; pre-dawn spans -12 to -2 degrees.

Provisional XB4a inputs are explicit in `gfx.lut.describe().gaps`: seasonal eMax
and the exact K10 crossing clock; the colour-matching observer for normalised
blackbody white balance; and the held base grade of the three-tap weather LUT
between key-pair/weather changes. The current white-balance calculation uses
an original Planck integration over three RGB bands. Gate B must review it.
