# X0d — render core v2, attempt B (2026-11-05)

Items 1–9 are implemented and tested, but mandatory visual/deadline gates fail.
This attempt is **PARTIAL and not ready to merge**. The final code commit is
`db587ee`; its source files match the exact-code test run. Software rendering
proves structure and images only. No FPS, frame-time
or GPU-time conclusion is made from SwiftShader.

## Preflight and baseline

The local `noibo` tag points at the flattened root `a52407f`. The project primer
was read before repository exploration. Three revision is **186** in
`lib/three.core.js`; `main.js` probes only `getContext('webgl2')`. X0b's budget,
stats, perf entry and report are present. Both XD6 attachment hashes pass the
manifest. `/work/evidence/x0d/preflight.json` records the checks.

X0b `bench.resolveProfile()` accepts a string or `.id`/`.profile`; this package
installs the decision object with `.id` and `.source`. X0b stats reads
`hp()?.gfx?.dynres?.scale` directly; ours is a numeric getter. Installation keeps
the existing object and its stats/budget/bench/HUD keys.

The base suite was started immediately in the base worktree, before new tests.
The supplied dependencies exist under `server/node_modules`; the base worktree
uses the same dependency directory through an ignored link. No dependency was
installed, copied, changed or committed. Only lite game assets were supplied.

## Implementation and APIs

Items 1–8 have separate commits, plus focused fixes, and no hooks were committed
before the modules and tests. The `main.js` hooks are the last code commit,
`db587ee`. No X0a/X0b/X0c or later package file is edited.

```js
// index.js
initGfx2({params, device, graphics, bootLite}); // bootLite may be a getter
// -> core, grade, flags, profile, rendererOpts(base), canvasPixelRatio(base),
//    sceneOpts(base), createFinalPass(), frameCap(graphics, refreshHz),
//    install({renderer,scene,camera,composer,scenePass,finalPass,hp}), resize(ctx),
//    frameBegin(ts), frameEnd(), look(sky,weatherState), warm(renderer,camera,rt)
frameCap(graphics, {isMobile, profile, refreshHz});

// profile.js
pickProfile({tier,isMobile,isIOS,software,quality,qaProfile,bootLite,
             bench,cached,iosT2MAllowed}); // -> {id,source,reason,blockedBy?}
profileConfig(id, options); // merges budgetFor; no duplicate budget constants
IOS_T2M_ALLOWED; // false
T2M_SCORE_MIN; // provisional 1, normalized to 100 repetitions/sec

// dynres.js
createDynres({range,step:0.05,holdMs:1000,now,fixed,pinned});
// -> push({frameMs,cpuMs,gpuMs,targetMs,cpuBudgetMs,gpuBudgetMs}),
//    scale,floor,range,pinned,cpuBound,cpuBoundNow,overBudget,history(n),pin(s|null)

// warmup.js
registerWarm({id,material /* or factory */,targets,profiles}); // -> unregister
listWarm(); warmAll(renderer,camera,{sceneRT,postRT,profile});
createWarmupDiagnostics(renderer); // snapshot(), since(snapshot)

// lut.js
identityGrade(); blendGrades(a,b,t); weatherGrade(grade,delta);
gradeLinear(rgb,grade); bakeLut(grade,size=32); createLutBake(grade,size,clock);
selectKeys(data,{hours,sunEl,eMax});
createLutDriver({data,taps,identity,now,schedule});
// -> update({hours,sunEl,weather,weatherIntensity,gameDtHours}), textures,
//    selection, stats, provisional, gaps, slice(), upload(renderer), dispose()

// finalpass.js
createFinalPass2({profile,lut,fxaa,sharpen}); // THREE Pass
// -> materials, aa, lutTaps, setFxaa(), setIdentity(), setSharpen(), dispose()
finalVariants(profile);
```

| Precedence | Condition | Profile/source |
|---:|---|---|
| 1 | Allowed QA override | requested / qaProfile |
| 2 | Software renderer | T0 / software |
| 3 | Boot-lite recovery | T1 / boot-lite; no benchmark |
| 4 | Desktop TIER 3/2/1/0 | T3/T2/T1/T0 / desktop-tier |
| 5a | Phone explicit high or medium | T2M / user-quality |
| 5b | Phone explicit low | T1 / user-quality |
| 5c | Cached demotion | T1 / phone-demoted |
| 5d | Eligible cached/loading score | T2M / phone-cached or phone-bench |
| 5e | Other phone | T1 / phone-default or measured source |

Automatic iOS promotion is blocked with `blockedBy:'ios-soak'` while the shipped
switch is false. Explicit quality and QA precede this restriction. T2M is never
inferred from TIER. Profiles never change TIER or world geometry.

Budget values come from X0b. Its implementation has no distinct CPU/GPU ceilings
for 120 beyond the target frame time, and rejects targetFps 30. The core uses
`budgetFor(id,{targetFps:120})` at 120; battery/30 uses the 60 row's CPU/GPU ceilings
and a 33.333 ms frame target. This discrepancy is explicit, not a new budget row.
The optional T2 MSAA downgrade stretch is not implemented.

## Tests first

All nine test files were written before their implementations and temporarily
run on the base worktree, then removed from that worktree. The expected failures
are retained in `tests_new_base.txt`, including:

```text
ERR_MODULE_NOT_FOUND: /work/base/js/gfx/flags.js
ERR_MODULE_NOT_FOUND: /work/base/js/gfx/profile.js
ERR_MODULE_NOT_FOUND: /work/base/js/gfx/governor.js
ERR_MODULE_NOT_FOUND: /work/base/js/gfx/dynres.js
ERR_MODULE_NOT_FOUND: /work/base/js/gfx/lut.js
ERR_MODULE_NOT_FOUND: /work/base/js/gfx/finalpass.js
ERR_MODULE_NOT_FOUND: /work/base/js/gfx/warmup.js
ERR_MODULE_NOT_FOUND: /work/base/js/gfx/index.js
ERR_MODULE_NOT_FOUND: /work/base/js/gfx/rtpool.js
```

The expanded focused suite passes **37/37**. It covers exact flags and
QA refusal; profile precedence/iOS/demotion/cache exceptions; 10-second governor;
CPU/GPU resolution decisions (including no probe rollback for CPU-only pressure),
probe backoff, 120 target and no-realloc spies;
identity/recipe/weather/key indexing/slicing/regeneration; shared tone chunk and
uniform sharpening; warm ownership/targets/error cleanup; caps and preservation
of X0b keys; and pinned base post shader hashes.

The compare utility reproduces the standard CIEDE2000 numerical pair
`[50,2.6772,-79.7751]` → `[50,0,-82.7485]` as **2.0424596801565764**.
Raster archives use byte-exact horizontal residuals plus gzip, with decoded SHA
verified after packing. PNG and raw RGBA comparisons share the same implementation.

## Main hooks

The final diff is **18 additions / 7 removals**, below 30/8. Hunks, by anchor:

1. Imports `IS_IOS` and `initGfx2`.
2. Early init after `params`, with lazy `bootSession().recover().lite`.
3. `usePost` includes core.
4. Initial pixel ratio chooses the profile only under core.
5. Scene options opt into the pool; bloom construction only for eligible profiles;
   final pass chooses the core implementation.
6. `resizePost` delegates only under core.
7. `updateFrameCap` chooses the new policy only under core; base expression intact.
8. `frameBegin` immediately after `frameDue`.
9. `look` immediately after `dayNight.update`.
10. Legacy auto quality skipped only under core.
11. `frameEnd` immediately after rendering, before `rendered`.
12. Install after X0b's install at the horizon handle.
13. Existing `warmupScene` completion awaits the registry only under core.

Base already uses `warmupScene`, not the older direct compile snippet in the
spec. The hook preserves its promise and retained material owners. No renderer
option needs changing: base already sets canvas MSAA off.

`post.js` only adds scaled constants and constructor/setSize opt-in branches.
Without a pool its four vertex+fragment SHA pins and uniform keys are unchanged:

| Material | SHA-256 |
|---|---|
| AO | 71984c4d2d08812fb3d7132d62bfc36ca685dae707cd49e7dc6ac53f7158443a |
| Blur | d6ebdb45a9a0d6a6991ba98191688a54b596234f85c886209ba0fc525119fd3b |
| Composite | 2a49d236138685dbe01ad3241b68ada0cd9e5c0b82ed763f445fea4b908679cc |
| Copy | 14a065532244b59ce34da795e5d1cadc4d7154091666f807641394ec6f60c6ad |

`graphics_settings.js` changes one line to accept saved `120`. Its flag-off
expression maps that value to 60 on both desktop and phone, as tested.
`index.html` is untouched. `sw.js` caches heavy assets only, so no JS precache gap.

## Flag-off browser evidence

Four sequential flag-off game boots were scheduled, then three flag-on boots.
Each uses one Chromium and one world boot, blocks service workers, seeds RNG,
pins clock/quality and runs the standard views. Desktop on boots also specify
`qaProfile=T1/T3`, because the mandated software-renderer rule otherwise selects
T0 despite `qaTier`. Phone emulation replaces the reported GL renderer string
with `Phone test adapter` to exercise the phone branch on SwiftShader. This is
policy emulation, not device or hardware evidence. The requested `gfx2=1` also
activates the already-present street/diet packages; street dressing changes
geometry and therefore confounds a render-only identity-LUT comparison. The
runner records the exact URL and supports `--isolate-core` for a future host
capture; these seven game boots retain the requested all-on flag. Full assets unavailable at T3
are served from corresponding supplied lite files where possible; every alias
and remaining 404 is retained. No images were read as colour sources.

Base T1 completed 24 day views, six night views, A/A and the drive without JS
errors. Its Start+3s snapshot has 87 programs; final flag-off T1 matches all 87
cache keys and source hashes. The flag-off T1 image gate **fails**: 15 of 30 views are within the measured
A/A criterion. First-view A/A ΔE2000 is mean **1.33931**, p95 **6.19935** on base,
and mean **1.44070**, p95 **6.84651** on final. Worst three base/final views:

| View | ΔE mean | ΔE p95 |
|---|---:|---:|
| day-pano_021_h270 | 1.96788 | 7.22309 |
| day-cam_street_low | 1.76046 | 4.83898 |
| day-pano_001_h270 | 1.48581 | 6.89770 |

`identity-t1.json` retains every row and the RGB A/A criterion (changed pixels,
mean channel difference and maximum channel difference). Tree wind reads wall
time in `js/trees.js` independently of `perfstatic`; the paired PNGs visibly
show moving foliage. That explains a source of noise, but does not establish
pixel identity. No threshold was widened to turn this into a pass. Base and
final T1 each have seven late programs, with identical cache keys.

T3's Start+3s program-set gate also **fails**: base has 172 programs and final
170. The 167 shared cache keys have identical shader-source hashes; five keys
are present only on base and three only on final. The exact lists are in
`program_identity_t3_detail.json`, and full source dumps are gzip JSON. These are
existing landmark/character/basic variants, not X0d shaders. The existing
`warmupScene` has a 1500 ms wall deadline, so which representative variants finish
is sensitive to scheduling on this box. That is a plausible explanation, not a
replacement for the failed set-identity gate.

The final T3 boot's detached GL probe compiled four final-pass AA/LUT variants
and the scaled AO/blur/composite sources: GL error 0, no shader console errors.
It ran after the source snapshot and disposed its temporary resources before
capturing the standard views. The comparator explicitly rejects missing views;
its required matrix is 30 views for off/off and 24 day views for identity LUT.

Base T3 reached the 40-minute watchdog after all 24 day views, A/A and three
night views. The remaining three night views and drive are missing. This is a
failed/incomplete acceptance boot; it was not silently retried. Final flag-off
T3 completed all 31 captures and its drive with zero page errors and **35 late
programs**. A base T3 late-count comparison is unavailable. Subsequent
runners use a 60-minute watchdog, still below the box's overall deadline.

The mandatory existing whole-suite includes the A9 raster test, which opens its
own Chromium. Thus seven *game* boots plus the required suite launches cannot
meet a literal seven-total-Chromium limit. The initial final suite's A9 overlapped
the first game boot; this violation is recorded, not hidden. The exact-code final suite
ran with no game browser active.

Program-set aggregate SHA256s (sorted cache-key SHA/source SHA pairs):

| Tier | Base set | Final set |
|---|---|---|
| T1 | `e664ba1a4c4deeed40f5301632270e659d363e61791d8d9bee0efa4fa076a522` | `e664ba1a4c4deeed40f5301632270e659d363e61791d8d9bee0efa4fa076a522` |
| T3 | `246708d3ba1f027137c2a95887334a587f057a5e9136edd375875c05626a1f1b` | `ecb577e533025de84b503c16521834de66873ce4e2396aea85320e4d692e1aaa` |

## Flag-on T1 measured smoke

`on-t1.json`: T1 / qaProfile, composer present, FXAA, 0 MSAA samples, 1 LUT tap,
640×360 internal/output at scale 1, frame cap 60. There is no 120 option; a 120
request remains 60. Battery selects 30 and auto restores 60.

With `dynres.pin(.6)`, the viewport becomes **384×216**, output stays **640×360**,
and spies observe **0 setSize/dispose calls**. No complete border row/column is
black. The call measured **2.9 ms**, exceeding the 2 ms acceptance ceiling: this
is a failed check, not a real-GPU timing conclusion. The FXAA on/off crops show
edge blending; retained PNGs are `on-t1/fxaa-{off,on}-crop.png` and
`on-t1/pin-06.png`. There are zero JS page errors and **zero X0d late programs**
after the scripted drive. There are **20 other late programs**, exceeding base
T1's seven, so the non-X0d late-count gate fails too. The runner's local checks
fail only the pin CPU assertion; the full acceptance also includes this late
count and the separately evaluated image ΔE gate. LUT baking recorded a maximum
**3.0 ms** slice (at most two z-layers), above the requested 2 ms ceiling.

### Flag-off T3 image comparison

10/27 compared views pass; image gate **FAIL**. Full rows: `identity-t3.json`.
Three base night views are missing. A/A mean/p95: base 1.15447/5.89971,
final 0.89029/4.61383. Completeness is false.

Worst three by mean:

| View | ΔE mean | ΔE p95 |
|---|---:|---:|
| day-cam_high_lake | 2.52064 | 11.72630 |
| day-cam_street_low | 2.37170 | 13.03560 |
| day-pano_014_h180 | 2.26749 | 11.96707 |

### T1 identity-LUT ΔE2000

9/24 compared views pass; image gate **FAIL**. Full rows: `delta-t1.json`.
All 24 day views are present. Limits: mean <=1.0 and p95 <=3.0 per view.
On T1 has 148 program entries at Start+3s (off T1 has 87); these include
existing world variants for the new linear scene path and all-on packages.

Worst three by mean:

| View | ΔE mean | ΔE p95 |
|---|---:|---:|
| day-cam_street_low | 2.31092 | 6.30447 |
| day-pano_055_h000 | 1.80532 | 5.51387 |
| day-pano_089_h270 | 1.79591 | 4.04755 |

## Flag-on T3 measured smoke

T3 / qaProfile, composer present, MSAA 4, three LUT taps, scale 1, 640×360
internal/output. The 120 option is present; event-selected 120 is reported as
120, battery as 30, and auto as 60. Start+3s has 177 program entries.

Identity-LUT ΔE2000 passes **3/24** views at mean<=0.5 / p95<=1.5: gate **FAIL**.
The worst three and full per-view data are retained in `delta-t3.json`.

| View | ΔE mean | ΔE p95 |
|---|---:|---:|
| day-cam_high_lake | 2.65959 | 12.24598 |
| day-pano_089_h270 | 2.57031 | 12.94591 |
| day-pano_055_h000 | 2.46932 | 12.77732 |

T3 completed both XD6 grade shots (`on-t3/grade-12.png`, `grade-21.png`) and
its drive with zero page errors. All local structure/cap assertions pass. There
are **0 X0d late programs** and **34 other late programs** (final flag-off T3:
35; original base T3: unavailable). This does not satisfy the missing base-drive
comparison. LUT interpolation telemetry records max **30.4 ms**, at most four
z-layers; it is retained as a cooperative scheduling overrun, not GPU timing.

## Identity-LUT per-view table

Each cell is mean / p95 ΔE2000. T1 limits are 1.0/3.0; T3 limits are 0.5/1.5.
This compares `gfx2=1` with QA identity LUT/FXAA0 against flag-off in the same
final tree. Existing all-on street/diet geometry and wall-clock foliage remain
confounding inputs; no row is excluded.

| View | T1 mean / p95 | T3 mean / p95 |
|---|---:|---:|
| pano_001_h270 | 1.006 / 2.678 | 1.307 / 5.509 |
| pano_001_h090 | 1.550 / 5.327 | 1.814 / 9.066 |
| pano_007_h090 | 1.281 / 3.292 | 1.980 / 9.620 |
| pano_014_h180 | 1.210 / 3.243 | 2.078 / 9.262 |
| pano_021_h270 | 1.583 / 4.911 | 1.726 / 8.053 |
| pano_055_h000 | 1.805 / 5.514 | 2.469 / 12.777 |
| pano_062_h090 | 1.006 / 2.820 | 1.560 / 6.476 |
| pano_085_h180 | 0.623 / 1.108 | 0.557 / 1.206 |
| pano_089_h270 | 1.796 / 4.048 | 2.570 / 12.946 |
| pano_092_h000 | 0.526 / 0.980 | 0.633 / 1.346 |
| pano_102_h090 | 0.923 / 1.130 | 1.586 / 10.825 |
| pano_141_h000 | 0.344 / 0.870 | 0.290 / 0.913 |
| pano_150_h090 | 0.467 / 1.002 | 0.461 / 1.080 |
| pano_190_h180 | 1.396 / 3.415 | 1.677 / 7.642 |
| pano_457_h270 | 1.389 / 1.173 | 1.282 / 3.935 |
| pano_071_h180 | 1.528 / 5.326 | 1.518 / 6.462 |
| cam_spawn | 0.974 / 1.766 | 1.154 / 5.182 |
| cam_high_center | 0.904 / 2.354 | 1.129 / 5.958 |
| cam_high_lake | 1.368 / 5.697 | 2.660 / 12.246 |
| cam_street_low | 2.311 / 6.304 | 1.890 / 9.729 |
| game_1 | 1.055 / 1.010 | 0.775 / 1.323 |
| game_3 | 1.099 / 1.068 | 0.785 / 1.428 |
| game_6 | 0.968 / 1.008 | 0.769 / 1.326 |
| game_8 | 0.576 / 0.924 | 0.461 / 0.952 |

## Phone emulation measured smoke

390×844 CSS viewport, DPR3, mobile UA/touch, no qaTier. The explicit test-adapter
GL-string override is recorded in the run JSON. The selected profile is
**T1 / phone-bench**, composer/FXAA/one tap, output/internal **585×1266**, scale 1.
Auto is 60, battery is 30, and 120 is neither offered nor selected (request stays60).

The benchmark executes one repetition, reports `aborted:'time'`, score0, and
**3204.6 ms wall elapsed**: the required 400 ms cap **FAILS**. The
synchronous GL submit/readback cannot be interrupted by the JS deadline check.
It never qualifies the phone for promotion. Resource disposal **passes**:
programs **100→100**, textures **132→132**, geometries **10→10**. The result is
written under `hp3d.gfx.mbench.v1` as `{v:1,gpu:"Phone test adapter",
screen:"390x844@3",score:0,at:1793872800000}` (the shooter pins Date.now).
The phone drive completes with **0 page errors, 0 X0d late programs, 19 other
late programs**. Start+3s has 157 program entries. All local checks except the
benchmark deadline pass. One-tap LUT max slice is **61.4 ms**, at most two
z-layers, so the 2 ms slice deadline gate also fails.
This is loading/deadline and cleanup evidence on software, not phone performance.

## Browser and warm-up inventory

| Run | Captures | Start+3s programs | Late programs | X0d late |
|---|---:|---:|---:|---:|
| base-t1 | 31 | 87 | 7 | n/a |
| base-t3 | 28 | 172 | missing | n/a |
| off-t1 | 31 | 87 | 7 | n/a |
| off-t3 | 31 | 170 | 35 | n/a |
| on-t1 | 28 | 148 | 20 | 0 |
| on-t3 | 27 | 177 | 34 | 0 |
| on-phone | 1 | 157 | 19 | 0 |

Full names and **full cacheKey strings for every late program**, including
unnamed Three materials, are in `/work/evidence/x0d/late_programs.json`. Each
run JSON retains its own identical list plus SHA256 source/key references.
`smoke_summary.json` includes describes, caps, checks, cache and unique404s.
Base T1 and final off T1 have identical seven late keys; on T1 has 20, so the
required <=base late-count gate fails. Base T3 never completed the drive; its
comparison is missing. Phone has no corresponding baseline boot in the spec.

Seven game-world Chromium launches were made exactly once per scheduled run.
The required initial base, initial final, and exact-code final root suites each
also launch Chromium in the existing `tests/a9_trees.test.mjs` raster test
(line 216). Therefore there are **10 Chromium lifetimes in total**, exceeding
the literal 7 limit. The initial final suite overlapped the first game boot;
the exact-code final suite ran only after every game browser closed.

All seven boots have 0 JS page errors. Remaining asset404s are supplied-input
limitations: N2 full body at T3, horizon land image, ambience/voice files.
Matching full GLB URLs use the supplied lite bytes; alias lists are retained.

Evidence uses lossless RGBA residual+gzip for the complete view matrix and
18 small PNGs for visual review. No images were used as LUT colour sources.
Program-source dumps are compressed JSON.

## LUT handoff and limits

The generated module ships only XD6 recipe/version, indexing/date pins, selected
time-key fields and weather grades. No fetch or image source is involved.
RGBA8 32³ is **128 KiB**, correcting the 32 KiB estimate in XD6 prose. Identity
error is <=1/255. Weather contrast/saturation multiply, other specified deltas
add; three-tap weather cubes interpolate through a two-second transition without
rebaking keys for each blend weight. One-tap work uses a back texture, <=4 layers
per slice and a 0.5 ms cooperative deadline.

Provisional gaps for XB4a:

- Runtime sky input lacks a live date/eMax and the clock when elevation reaches
  K10. Default Oct eMax 64.6425 and authored K10 clock are used for those rules.
- XD6 does not define blackbody observer/normalisation. The implementation uses
  Planck radiance at representative RGB wavelengths, normalised by Rec.709 luma.
  XB4a must approve/replace that convention against its reference implementation.
- JavaScript cooperative deadlines cannot prevent GC/OS pauses; observed maximum
  slice times are retained. A synchronous `readPixels` likewise cannot be
  pre-empted at exactly 400 ms. An overrun aborts the benchmark and never promotes.

## Whole-suite and auxiliary checks

Initial base: 1825 tests, 1788 pass, 8 fail, 29 skip. Initial final: 1982 tests,
1877 pass, 5 fail, 99 skip. These are initial runs, not the final-code verdict.
Five dependency-sensitive base files were replayed after attaching supplied
server dependencies: 145 tests, 66 pass, 0 fail, 78 skip, 1 TODO.

Initial new failures were X0a's shader-target inventory (fixed by wrapping our
own shader sampling boundary rather than pretending it is a Three patch), and
a timing-sensitive chess search test under concurrent Chromium. The X0a focused
suite passes after the fix. Isolated base/final chess replay, with Chromium closed, passes **11/11 on both
trees** (`tests_chess_base.txt`, `tests_chess_final.txt`). The initial inherited failures are:

- `E10 every pinned Git, host or box input declares its environment contract`
- `E15 allowed shader statements are pinned; interfaces and texture reads equal base`
- `only the pinned GS-guarded hook changes legacy props`

Exact-code final run: **1990 tests, 1887 pass, 3 fail, 99 skip, 1 TODO**, with
zero cancelled tests. The three failures are exactly the inherited names above:
**0 new failures by test name**, as recorded in `suite_comparison_final.json`.
All **37/37 new tests pass** in the separate focused invocation. The exact-code
root run also passes the earlier X0a and chess cases. File SHA256s were saved at
suite start and rechecked after completion: no JS/MJS source changed. Initial
outputs remain in `tests_final_initial.txt`, alongside the original base output
and the dependency/chess replay logs. Skips/TODOs are not counted as passes.

Water BFS passes all five destinations on both roots with identical output.
`diag.mjs` imports the host browser/GPU launcher and opens a separate browser;
it is skipped under the allowed browser-dependent exception. No host GPU tool
was run in the box.

## Acceptance verdict

| Gate | Result / next evidence needed |
|---|---|
| Flag-off T1 programs | PASS: 87/87 cache/source entries identical |
| Flag-off T3 programs | FAIL: 172 vs 170; 167 shared sources identical |
| Flag-off images | FAIL: T1 15/30 within measured A/A; T3 10/27 and 3 missing |
| Identity LUT images | FAIL: T1 9/24; T3 3/24 at the specified ΔE limits |
| Dynres allocation / full canvas | PASS: 0 reallocations, 384×216 active viewport at 0.6, 0 black borders |
| Dynres pin call | FAIL: 2.9 ms versus 2 ms ceiling |
| Microbench cleanup/cache | PASS: program/texture/geometry counts restored; aborted score cached |
| Microbench hard deadline | FAIL: 3204.6 ms versus 400 ms ceiling |
| One-tap LUT slices | FAIL: T1 max 3.0 ms; phone max 61.4 ms versus 2 ms ceiling |
| X0d shader warm-up | PASS: 0 late X0d programs in each of 3 on boots |
| Other late programs | FAIL: on T1 20 versus base 7; original base T3 drive missing |
| Frame-cap policy | PASS: phone auto 60, explicit battery 30, PC T3 optional 120 |
| Boot protocol | FAIL: 7 game boots plus 3 mandatory suite raster browsers; initial overlap recorded |

The implementation remains default-off and needs these acceptance gates closed
before merge. No phone/GPU performance or iOS memory-soak claim is made. Visual
noise and the existing warm-up wall deadline explain plausible nondeterminism,
but they do not convert a failed identity gate into a pass. No threshold was
relaxed, no existing test was changed, and no failed evidence was discarded.

## Final scope and evidence audit

`git diff noibo --stat` lists only authorized files. Existing tests, device policy,
X0a/X0b/X0c files, geometry, assets, runtime QA infrastructure and `index.html`
are untouched. `post.js` changes are new scaled constants plus opt-in constructor
and setSize branches; pinned base shaders/uniform keys pass. Graphics settings
is exactly one changed line. Main is +18/-7 in its own last code commit.
`KNOWLEDGE.md` retains its complete original prefix and appends exactly one
`## X0d (2026-11-05)` section. All commits carry the requested co-author trailer.
The 150-minute checkpoint draft was committed as `0db83af`; no history was
rewritten and nothing was pushed or deployed.

Evidence is under `/work/evidence/x0d/`: **79.78 MB (76.08 MiB)**, **18 PNGs**, full
lossless raster archives, shader-source dumps, test logs, comparison tables and
full late-program cache keys. `scope_check.json`, `verified_sources.json`,
`smoke_summary.json`, `suite_comparison_final.json` and `implementation_notes.json`
provide the compact handoff. No game or test process remains after verification.

## For XH0 on the host/iPhone

Calibrate `T2M_SCORE_MIN`; measure dynres with actual rendered frame/CPU/GPU
inputs on real hardware; check the viewport change hitch and memory estimates;
soak T2M on the owner's iPhone; then decide whether `IOS_T2M_ALLOWED` may become
true. It remains false here. Run controlled visual-clock captures to close
flag-off pixel identity and the identity-LUT ΔE gates. Keep the phone at 60 unless
the player explicitly selects battery saver or 30. Desktop 120 is optional.

STATUS: PARTIAL: Items 1–9 implemented; 37 new tests pass and no new whole-suite failures; flag-off identity, LUT image/deadline, benchmark/pin deadline, late-program and boot-protocol gates remain unmet
