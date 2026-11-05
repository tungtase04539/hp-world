# X0d — render core v2 (2026-11-05)

Tóm tắt: Đã dựng render core, GFX2 mặc định tắt; 31 kiểm thử mới đạt.
Nghiệm thu còn PARTIAL: đồng nhất cờ tắt, số program trễ và giới hạn lát LUT
chưa đạt; mô phỏng điện thoại chọn T0 theo luật software ưu tiên.

## Environment and preflight

- Flattened base/root: `fb94130`, tagged locally as `noibo`. `/work/base` is the
  base worktree. The tag is local and is not part of the patch; no push occurred.
- Primer read before exploration; followed CLAUDE.md and the relevant
  KNOWLEDGE.md/X0b contracts. Worked alone, offline, without installing packages.
- Three revision **186**; `main.js` probes WebGL2 only. `device.js` still contains
  its pre-existing detection fallback; it is outside this package's edit scope.
- X0b exports `BUDGET`, `budgetFor`, statistics and performance entry points.
  `bench.js:resolveProfile` accepts a string or `.id`/`.profile`; X0d publishes a
  stable `{id, source, reason, ...}` object. `stats.js` reads
  `hp()?.gfx?.dynres?.scale ?? 1`; X0d provides a numeric getter.
- Both hashes in `/work/attach/X0d-in/MANIFEST.sha256` validated. Only the XD6
  recipe/key/weather data was used; no images supplied colours.
- Evidence: `/work/evidence/x0d/`, including `preflight.json`, raw lossless
  `.rgba.gz` captures, shader sources, comparison tables and test logs.
- Chromium 156/SwiftShader, one process/session at a time. These runs establish
  logic, structure, resource counts and images, **not** FPS or GPU performance.
  The shooter explicitly disables actual MSAA in the box; profile descriptions
  retain the configured sample count. Only lite GLBs were supplied, so both
  roots use the same recorded lite fallback for missing full-model URLs.

## Implementation/API for later packages

The public grammar is absent/`gfx2=0` → off; `gfx2=1` → all; otherwise an exact,
case-sensitive comma list of `core,grade,kits,materials,light,sky,weather,street,veg,water,surfaces,actors,lod,diet`.
Each recognised name implies `core`. Unknown names cause one warning per parse;
an entirely unknown list stays off. `DIET` and `all` are unknown.

```js
parseGfx2(search, { qa }) // {on, all, set, source, qa, has(name)}
initGfx2({ params, device, graphics, bootLite })
frameCap(graphics, {isMobile, profile, refreshHz}) // named pure export
// initGfx2 returns {core, grade, flags, profile, rendererOpts, canvasPixelRatio, sceneOpts,
//  createFinalPass, frameCap, install, resize, frameBegin, frameEnd, look, warm}
```

The off entry does not access storage or instantiate rendering resources;
its hooks are inert and optional base arguments are returned unchanged.
`install` extends `hp.gfx` in place with only `flags`, `profile`, `dynres`,
`pipeline`, `warmup`, `lut`, `governor`; X0b's object/keys are preserved.

```js
pickProfile({tier, isMobile, isIOS, software, quality, qaProfile, bootLite,
             bench, cached, iosT2MAllowed}) // {id, source, reason, blockedBy?}
renderProfile(id, {targetFps}) // owner budget plus render-core settings
```

| Ordered rule | Result/source |
|---|---|
| Permitted QA profile | Requested profile / `qaProfile` |
| Software renderer | T0 / `software` |
| Previous-boot lite recovery | T1 / `boot-lite`, no bench |
| Desktop tier 3/2/1/0 | T3/T2/T1/T0 / `desktop-tier` |
| Phone explicit medium/high | T2M / `user-quality` |
| Phone explicit low | T1 / `user-quality` |
| Cached phone demotion | T1 / `phone-demoted` |
| Phone bench/cached score ≥ provisional threshold | T2M / `phone-bench` or `phone-cached` |
| iOS automatic promotion while switch is false | T1, `blockedBy:'ios-soak'` |
| Remaining phone | T1 / `phone-default` or aborted/low `phone-bench` |

`IOS_T2M_ALLOWED=false` ships unchanged; explicit user quality and QA are the
specified exceptions. T2M never comes from tier alone. The score minimum is
provisional and marked for XH0 calibration. Profiles never alter TIER/geometry.

| Profile | AA / samples | DPR cap | LUT taps | Sharpen | Dynres |
|---|---|---|---|---|---|
| T3 | MSAA / 4 | 2 | 3 | below .9 | budget range |
| T2 | MSAA / 4 | 1.5 | 3 | below .9 | budget range |
| T2M | FXAA / 0 | 2 | 1 | off | budget range |
| T1 | FXAA / 0 | 1.5 | 1 | off | budget range |
| T0 | none / 0 | 1 | 1 | off | fixed 1 |

All overlapping values come from `budgetFor`, including pixel/memory caps and
dynres ranges. T3/T2 retain the base GFX AO/bloom policy; lower profiles have
neither. Optional T2 MSAA 4→2 below .8 was omitted.

The loading phone bench submits an ALU fill and 1,536 lit instanced boxes into
a 512² RT, synchronises with one-pixel readbacks, and disposes all owned
resources. Cache key `hp3d.gfx.mbench.v1` validates version/GPU and guards all
storage operations. Software aborts before submission. The 400 ms deadline is
checked at every boundary; an already stalled synchronous driver call cannot
be preempted by JavaScript, so elapsed time and abort status remain visible.

```js
createDynres({range, step:.05, holdMs:1000, now, fixed, pinned})
  .push({frameMs, cpuMs, gpuMs:null, targetMs, cpuBudgetMs, gpuBudgetMs})
// numeric scale; pin(s|null), history(n), floor/range/pinned/cpuBound/overBudget
createRTPool({maxRenderMP, onMaterials})
// attach, resize, setScale, setCap, apply, describe, targets
```

Each one-second window uses p90 frame/CPU values. Resolution drops only above
105% of target with GPU pressure or, without a GPU sample, CPU within budget.
CPU-bound windows never lower pixels. Three stable seconds allow a one-step
probe; failed probes revert and back off 10/20/40/60 seconds. Moves respect the
floor/ceiling and one-second hold. Automation, `aq=0`, QA pins or `dynres=off`
fix the scale. Scene/AO/blur targets retain maximum allocation; scale changes
edit viewport/scissor and UV/half-texel uniforms only. Composition covers the
full output buffer. Real resizing/profile demotion may reallocate.

X0d issues **no TIME_ELAPSED queries**. It consumes X0b's
`stats.window(1000).gpuP95` only while `stats.active`; otherwise GPU is null.
This preserves WebGL2's single active query rule. Targets use the active cap;
120 gives 8.333 ms and the T3/T2 120 budget. The owner table accepts only 60/120,
so explicit battery/30 uses the 60 row's CPU/GPU allowances with a 33.333 ms
frame target.

The governor can only demote T2M→T1 after ten uninterrupted GPU-bound seconds
at the dynres floor. It lowers pixel/DPR limits without changing the FXAA
shader and caches the demotion in `hp3d.gfx.profile.v1`. It never promotes or
changes the frame cap. T1 exhaustion sets only `overBudgetAtFloor`, including CPU-bound exhaustion;
CPU pressure still cannot demote T2M.

```js
createLutDriver({data, taps, identity, now})
  .update({hours, sunEl, weather, weatherIntensity, gameDtHours})
// slice(), flush(), textures, mix, weatherWeight, describe(), dispose()
bakeLut(grade, size=32) // RGBA Uint8Array
identityGrade(); blendGrades(a,b,t); applyWeatherGrade(grade, delta)
createFinalPass2({profile, lut, fxaa, sharpen}) // Pass
// warmMaterials(), setFxaa(), setSharpen(), setLut(), render(), dispose()
```

The final pass reads scaled source UVs, filters edges using tone-mapped luma
while blending linear samples, uses the renderer's existing CustomToneMapping
chunk/exposure, encodes sRGB, samples the 32³ LUT, applies uniform sharpen and
the base dither. No curve was forked. One/three-tap and FXAA variants are
registered before Start; sharpen has no define variants. Grade disabled or
QA `lut=identity` uses a one-tap identity LUT.

LUT order follows XD6: linear white balance, exposure, lift, log2 contrast
around .18, Rec.709 saturation, smoothstep split tone, sRGB/clamp. Weather
multiplies contrast/saturation and adds temperature/tint/lift/exposure.
One-tap rebakes no more often than two seconds of game time, in ≤4-layer slices
targeting 1 ms, and swaps completed back textures. Weather transitions last
two real seconds, including wet-to-wet changes. Three-tap retains the time
LUTs while interpolating old/new weather LUT bytes during that transition.
`tools/gfx/build_luts.mjs` regenerates the committed data subset byte-for-byte.

```js
registerWarm({id, material /* or factory */, targets:['scene'], profiles})
listWarm()
warmAll(renderer, camera, {sceneRT, postRT, profile, lightingScene})
// Promise; restores previous RT; disposes temporary quad geometries
hp.gfx.warmup.snapshot(); hp.gfx.warmup.since(snapshot)
```

Scene entries use the real scene's lights/fog; post/screen entries use the
empty fullscreen scene. Supplied materials remain caller-owned; factory
materials live until unregister. Keeping material owners prevents immediate
eviction of compiled programs. LUT textures are uploaded before Start. Bench
materials are disposed before the snapshot, as checked by resource counts.

Phones on auto target 60; only battery saver or explicit 30 selects 30.
Desktop T3/T2 may request 120, default 60. The runtime adds its option only on
eligible desktop profiles. The single settings-line edit preserves saved 120;
with GFX2 off the unchanged base expression treats it as 60.

QA-only overrides use `qaAllowed()`: `qaProfile`, `dynres=off|auto|.5..1`,
`lut=identity`, `fxaa=0|1`. Localhost `qa=1&qaTier=0..3` also selects the matching
diagnostic profile, allowing requested tier tests on a software adapter while
retaining the real GPU string.

## main.js hooks and protected-file audit

Final diff: **+18/−8 lines**, committed alone in `163135f` as the last code
commit. The final report is a documentation-only commit.
Every diff hunk, in source order, anchored by name:

1. Device import: add `IS_IOS` to the existing import.
2. `params`: import `initGfx2`, initialise after `params`, pass the existing
   boot-session recovery getter and base GFX data.
3. `usePost`: core or the exact base GFX.post value.
4. Initial `renderer.setPixelRatio`: core policy or the exact base expression.
5. Composer/`resizePost`: core scene options, profile-eligible bloom, final pass
   and resize delegation; all base alternatives retained.
6. `setPR`: core resize delegation before the unchanged base body.
7. `updateFrameCap`: core policy or the unchanged base expression.
8. `animate`/`frameDue`: frameBegin after the due check.
9. `dayNight.update`: look immediately after it.
10. `autoQuality`: skip while core is active.
11. Render call: frameEnd immediately afterward.
12. `horizonCity`/X0b install: install core diagnostics afterward.
13. `_warmup.then`: extend the existing promise under core before `_warm` is true.

`post.js` adds explicit scaled shader constants and opt-in constructor/resize/
render branches. Its base shaders/uniform sets/calls remain unchanged. The
settings diff is one line. No other existing test or protected runtime module
was modified. `sw.js` has no explicit JS precache list to update.

## Tests written first and baseline gate

The nine new test files were run against the base before implementation:
**9 failed / 0 passed**, with `ERR_MODULE_NOT_FOUND`, e.g.:

```text
Cannot find module '/work/base/js/gfx/dynres.js'
✖ tests/gfx_dynres.test.mjs
✖ tests/gfx_finalpass.test.mjs
✖ tests/gfx_flags.test.mjs
✖ tests/gfx_framecap.test.mjs
✖ tests/gfx_governor.test.mjs
✖ tests/gfx_lut.test.mjs
✖ tests/gfx_post_identity.test.mjs
✖ tests/gfx_profile.test.mjs
✖ tests/gfx_warmup.test.mjs
```

Evidence: `tests_new_base.txt`; the final nine-file run passes **31/31**.
Coverage includes policy order, iOS gate, storage denial, bench disposal,
governor 9.9/10 second boundary, simulated dynres/backoff/pins/120, zero scale
reallocations, every identity voxel, hand-calculated recipe steps, key indexing,
time slicing, continuous weather transitions, deterministic data regeneration,
final-pass variants/curve reuse, CIEDE2000 reference pairs, warm target ownership,
base shader/uniform SHA pins, and install preserving X0b's object/keys.
The fill-bound simulation now confirms 20 × .9² = 16.2 ms in the third
window, rather than merely checking that a controller reached its floor.

Pinned base fragment SHA-256:

| Shader | SHA-256 |
|---|---|
| AO | `573724fe7d7b7b7fdf4fcbb38dfb6f193eda2ef8a52965c47be035f1b407686c` |
| Blur | `fe711673d7e257799f8d6c4b3cba1deeea4265c2ba64dfa02d5a4b685f0389e9` |
| Composite | `7134129271cd18ca7b8f35a9b076998075d12417b6d485661d5e08565359ff12` |
| Copy | `1a9c10b06edf975f2cb7f51803509e7af50b644c7ec9127bbba27dcf7984bac0` |

All four base vertex sources:
`75a5deb697457360e43d67d799aa99ce348725f6fa65c7bddb8137094b32142c`.

Whole-suite command on both trees:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs
```

The final suite ran with Chromium closed, against committed code `163135f`.
Individual test names, including nested cases, were compared with the
correct dependency-linked base:

| Run | Tests | Pass | Fail | Skip | TODO |
|---|---:|---:|---:|---:|---:|
| Base | 1929 | 1825 | 1 | 102 | 1 |
| Final | 1960 | 1859 | 1 | 99 | 1 |

**Zero new failures; zero missing base tests.** The sole inherited failure is
`E15 allowed shader statements are pinned; interfaces and texture reads equal base`.
Three asset-dependent baseline skips now pass: `N1 lite male/female hold and
release after clip update`, and the male/female `H7/H6: ... launch and all holds
reach within 5 cm, then fishing resumes without stuck overlay` cases.
No assertion in an existing test was changed.

Evidence: `tests_base.txt`, `tests_final.txt`, `suite_comparison.json`.
The first unlinked baseline and first candidate logs remain available.
Earlier E10/X0a contract failures were fixed; the two chess CPU timing
failures observed during Chromium contention do not recur in the final idle
suite. The final nine-file command passes **31/31**, without skips.

`node tools/waterbfs.mjs`: base/final **5/5**, same result. `diag.mjs` uses the
real-GPU browser launcher, so it is skipped under this box's explicit rule.

## Browser identity and smoke results

Exactly **seven Chromium game boots**, sequentially, produced **180 lossless
RGBA captures and 16 small PNGs**. All four off sessions captured 24 daytime
views, six night views and the A/A repeat. Both desktop core sessions captured
24 identity-LUT daytime views; T1 added pin/FXAA shots, T3 added XD6 noon/night
shots. No extra diagnostic browser was launched. Session summaries retain URL,
GPU, tier, errors, overrides, captures and program snapshots.

| Session | Profile | Captures | Unique source SHA at +3 s | Drive | Other late / X0d late |
|---|---|---:|---:|---|---:|
| base-t1 | base T1 | 31 | 84 | completed | 10 / 0 |
| base-t3 | base T3 | 31 | 177 | watchdog | unavailable |
| final-off-t1 | base T1 | 31 | 90 | completed, 8 views | 10 / 0 |
| final-off-t3 | base T3 | 31 | 180 | completed, 8 views | 36 / 0 |
| final-on-t1 | T1 / qaProfile | 28 | 156 | completed, 8 views | 20 / 0 |
| final-on-t3 | T3 / qaProfile | 27 | 186 | completed, 8 views | 26 / 0 |
| final-phone | T0 / software | 1 | 141 | completed, 8 views | 20 / 0 |

Every session had zero page errors and zero console errors. T3 sessions all
recorded the absent supplied asset `assets/n2s/N1_body_male.glb`; this prevents
a full asset-smoke pass. Base T3 obtained all image/source snapshots before
its 35-minute watchdog stopped a rendered-event wait during the drive. Its
late-program gate is **missing**, not zero. Later sessions bounded that wait
and recorded each drive step. Drives visited eight standard views while
changing 10 → 21 → 6 and clear → showers → fog; completed drives lasted at
least 60 seconds. These durations describe test coverage only, not performance.

**Flag-off identity remains failed.**

| Tier | Pixel-identical | Within measured A/A floor | Base / final / common source SHA | SHA set equal |
|---|---:|---:|---:|---|
| T1 | 23/30 | 27/30 | 84 / 90 / 84 | no |
| T3 | 16/30 | 16/30 | 177 / 180 / 173 | no |

Base A/A is zero on both tiers; candidate T3 A/A is also zero. Candidate T1
A/A differs at six pixels: maximum channel delta 25, mean absolute RGB delta
0.000218460648, ΔE mean 0.000096085948, p95 zero. The comparator uses the
componentwise maximum of the two **measured** A/A floors. The earlier base-only
floor comparison is retained as `compare-off-t1-basefloor.json`.

Worst three T1 off comparisons:

| View | Set | Different pixels | ΔE mean | ΔE p95 |
|---|---|---:|---:|---:|
| cam_high_lake | day | 189881 | 4.172676 | 24.652042 |
| pano_457_h270 | day | 384 | .054152 | 0 |
| pano_007_h090 | night | 31 | .004111 | 0 |

Worst three T3 off comparisons:

| View | Set | Different pixels | ΔE mean | ΔE p95 |
|---|---|---:|---:|---:|
| pano_007_h090 | night | 196 | .007734 | 0 |
| pano_150_h090 | day | 1262 | .005241 | 0 |
| pano_089_h270 | day | 126 | .002214 | 0 |

All 84 base T1 +3 s shader-source hashes occur byte-identically in the candidate;
its six additional landmark variants are `lm_sign`, `lm_tileFR`, two
`lm_cutout`, `lm_glass`, `lm_museum_zinc`. T1's **at-Start** sets are identical,
but the required +3 s sets differ. T3 has four base-only and seven
candidate-only hashes. Full names/cache keys are in `off-t1-program-diff.json`,
`off-t3-program-diff.json` and `programs-canonical.json.gz`.

Removing only the explicit opt-in additions makes `post.js` byte-identical to
base (SHA-256 `2cfaa9af595f007af3ce6212d219eabb8fba7b209ed93ab7693184b7f86379f5`).
The four base shader/uniform pins pass. These structural checks do not replace
the failed browser gate. The early off sessions did not record camera/player
poses; later sessions do. The cause of their image differences remains
unresolved. `identity-lake-pair.png` preserves the largest mismatch without
attributing it to GFX2.

**Core structure and frame-cap policy:**

| Boot | AA / samples | LUT taps | Internal / output | Composer | Auto / 120 request / battery / explicit 30 | 120 option |
|---|---|---:|---|---|---|---|
| T1 | FXAA / 0 | 1 | 640×360 / 640×360 | yes | 60 / 60 / 30 / 30 | absent |
| T3 | MSAA / 4 configured | 3 | 640×360 / 640×360 | yes | 60 / 120 / 30 / 30 | present |
| phone emulation | none / 0 | 1 | 390×844 / 390×844 | yes | 60 / 60 / 30 / 30 | absent |

All cap changes used `hp-graphics-change` events and restored the original
settings; the smoke did not store FPS/battery preferences. Actual MSAA was
explicitly zero in this CPU-only box, as recorded in `boxOverrides`.
`pipeline.describe()` retains the configured profile value, so this proves
policy/structure, not hardware MSAA execution or achieved FPS.

T1's `.6` pin produced a **384×216** scene viewport and retained the full
640×360 output. Spies recorded **zero setSize calls and zero dispose calls**;
there were **zero black border rows**. The synchronous pin API call took
**0.30 ms on the box CPU**. The real-GPU hitch remains an XH0 check.
`final-on-t1/fxaa-crop.png` shows blended edges (left on, right off);
FXAA on/off changed 87,738 pixels in the full image. The pin/full edge captures
are also retained. The authored one-tap driver completed its bakes, but its
longest recorded slice was **22.1 ms**, exceeding the required 2 ms bound.
The cooperative 1 ms target is therefore not a proved hard wall-time cap.
This CPU observation is not a GPU performance measurement.

**Identity-LUT colour:** T1 uses FXAA off; both profiles use scale one and
sharpen zero. The primary comparisons use the candidate's corresponding
off captures. Every T3 view meets mean ≤0.5 / p95 ≤1.5. T1 meets mean ≤1 /
p95 ≤3 on **23/24** views; `cam_high_lake` exceeds those per-view limits.

| Pooled set (all pixels) | ΔE mean | ΔE p95 | Per-view passes |
|---|---:|---:|---:|
| T1, final off → core | .593572 | 1.064183 | 23/24 |
| T3, final off → core | .308157 | .997651 | 24/24 |
| T1, base off → core (supplemental) | .449496 | .960420 | 23/24 |

Both primary pooled results are within the numerical colour limits. The
comparator additionally gates each view, so it rejects the T1 outlier.
`pooled_colour.json` records both measures; the outlier is not hidden by the
pooled average or by choosing a different reference tree.

| View | T1 mean | T1 p95 | T3 mean | T3 p95 |
|---|---:|---:|---:|---:|
| pano_001_h270 | 0.385295 | 0.905577 | 0.326792 | 1.055739 |
| pano_001_h090 | 0.406663 | 0.912682 | 0.310844 | 1.047828 |
| pano_007_h090 | 0.460113 | 1.056666 | 0.309207 | 0.965515 |
| pano_014_h180 | 0.412051 | 0.907264 | 0.294415 | 0.969311 |
| pano_021_h270 | 0.389959 | 0.889976 | 0.276762 | 0.900793 |
| pano_055_h000 | 0.399671 | 0.902062 | 0.299296 | 0.946473 |
| pano_062_h090 | 0.418398 | 0.983975 | 0.341959 | 1.077693 |
| pano_085_h180 | 0.394613 | 0.942708 | 0.316157 | 1.057049 |
| pano_089_h270 | 0.421665 | 0.903022 | 0.297315 | 0.982805 |
| pano_092_h000 | 0.398946 | 0.916898 | 0.302589 | 0.949572 |
| pano_102_h090 | 0.404643 | 1.008673 | 0.342587 | 1.073619 |
| pano_141_h000 | 0.344069 | 0.869750 | 0.290400 | 0.912546 |
| pano_150_h090 | 0.410341 | 0.995158 | 0.449411 | 1.069017 |
| pano_190_h180 | 0.419266 | 0.975605 | 0.336139 | 1.053051 |
| pano_457_h270 | 0.460514 | 0.953284 | 0.340369 | 0.944768 |
| pano_071_h180 | 0.407519 | 0.930700 | 0.323256 | 1.052639 |
| cam_spawn | 0.413539 | 0.904293 | 0.273898 | 0.906873 |
| cam_high_center | 0.616372 | 1.631247 | 0.265599 | 0.888830 |
| cam_high_lake | 4.557297 | 24.454149 | 0.251949 | 0.876848 |
| cam_street_low | 0.457605 | 0.910724 | 0.282862 | 0.943930 |
| game_1 | 0.432152 | 0.946063 | 0.298804 | 0.950587 |
| game_3 | 0.422967 | 0.947705 | 0.284640 | 0.950088 |
| game_6 | 0.415039 | 0.945143 | 0.287896 | 0.954850 |
| game_8 | 0.397030 | 0.915854 | 0.292627 | 0.925439 |

Worst T1 views by mean: `cam_high_lake` 4.557297 / 24.454149,
`cam_high_center` .616372 / 1.631247, `pano_457_h270` .460514 / .953284
(mean / p95). Worst T3: `pano_150_h090` .449411 / 1.069017,
`pano_102_h090` .342587 / 1.073619, `pano_062_h090` .341959 / 1.077693.
Full per-view tables are `compare-on-t1.json` and `compare-on-t3.json`.

XD6 grade shots, for Gate B review without a colour threshold:
[12:00](/work/evidence/x0d/final-on-t3/grade-12.png) and
[21:00](/work/evidence/x0d/final-on-t3/grade-21.png). No image supplied LUT colours.

**Phone emulation:** the binding ordered rules place software → T0 before
phone defaults. Thus this unoverridden SwiftShader phone correctly reports
**T0/software**, and the smoke's requested T1/phone-default-or-bench check
fails. No GPU identity was spoofed to bypass that conflict. The software bench
aborted before any GPU submission in **0.10 ms**, cached `{v:1, score:0,
aborted:'time', gpu, screen:'390x844@3', at}`, and kept resources unchanged:
**77 programs / 6 textures / 10 geometries before and after**. `clean:true`
and the stored cache are in the summary. Normal fill/city creation/disposal is
exercised by the synthetic renderer test; real-phone calibration is not proved.
Phone auto gives 60, battery/explicit 30 gives 30, and the selector has no 120.

**Warm-up:** every core boot had zero X0d-owned programs compiled after Start.
The T1 total-late requirement fails: 20 versus base 10. T3 has 26 versus the
candidate off run's 36, but comparison to the **base** remains unproved because
that drive timed out. The software phone has no equivalent off-phone baseline.

| Session | Complete | Other late | X0d late | Named entries (others unnamed) |
|---|---|---:|---:|---|
| base-t1 | yes | 10 | 0 | lm_ga_sign, lm_bronze, lm_museum_zinc; unnamed ×7 |
| base-t3 | no | unavailable | unavailable | base drive watchdog |
| final-off-t1 | yes | 10 | 0 | lm_sign, lm_bronze, lm_museum_zinc; unnamed ×7 |
| final-off-t3 | yes | 36 | 0 | lm_sign, qh_wood, lm_bronze, lm_museum_zinc; unnamed ×32 |
| final-on-t1 | yes | 20 | 0 | green, qh_wood, lm_ga_sign, lm_bronze, lm_museum_zinc; unnamed ×15 |
| final-on-t3 | yes | 26 | 0 | lm_ga_sign, lm_bronze, lm_museum_zinc; unnamed ×23 |
| final-phone | yes | 20 | 0 | cellAtlas, green, qh_wood, lm_ga_sign, lm_bronze, lm_museum_zinc; unnamed ×14 |

`late_programs.json` lists **every** late program with its name, full cache key,
ID and a SHA-256 of that key, grouped by boot. It includes unnamed entries;
none was discarded or assigned to X0d without evidence. The original per-boot
program snapshots remain available. `browser_results.json` contains each
`describe()`, cap result, LUT state, bench counts and driver errors.

Shader evidence retains the original attached sources in the lossless
Brotli-compressed `program-sources.json.br`. `source_compression.json` proves
its decompressed JSON is byte-identical to the original gzip dictionary.
Node's built-in `brotliDecompressSync` reads it; no dependency is needed.
Early dumps hashed fragment before vertex. Their original digests are retained;
`program-sha-canonical.json` maps them to **SHA-256(vertex + newline + fragment)**,
and `programs-canonical.json.gz` gives the correctly ordered per-program hashes
alongside full cache keys. Canonical off SHA-set equality still fails on both
tiers; correcting hash order does not change the finding.
`evidence_integrity.json` verifies every stored RGBA capture against its
original SHA-256 and validates all attached shader hashes and source links.

## Provisional LUT gaps for XB4a

- Live seasonal maximum sun elevation is absent from the current driver input;
  the default Oct date pin supplies eMax until XB4a passes a live value.
- The exact K10 −8.6° crossing clock is absent; that bridge uses XD6's reference
  clock anchor and marks the driver provisional.
- XD6 does not specify a blackbody colour-matching observer/table. The original
  implementation integrates Planck radiance over three explicit RGB bands;
  design review must confirm that interpretation.
- Three-tap weather LUTs hold their base time grade between key-pair/weather
  changes. This avoids continuously rebaking time keys; XB4a must review the
  approximation during long, changing daytime weather.

`gfx.lut.describe().gaps` exposes these limits. They are not hidden look claims.
The unmodified X0b statistics currently report canvas drawing-buffer MP and
their legacy cap callback; internal viewport MP/core caps are available in
`pipeline.describe()` and need X0b's later metadata integration on large screens.

## Final provenance, scope and acceptance gate

The code is frozen at `163135f`; its main hooks are the last code commit.
`tested_source_snapshot.json` and `final_source_snapshot.json` pin source
hashes, including main SHA-256
`14fcd007499c3607ccb25436ae2b3ee6a0224b719309a14d42d5fb642ed45301`.
The browser sessions used that exact main blob before its separate commit.
The only later runtime-module change was the pure T1 HUD exhaustion flag;
its focused tests pass, and fixed browser controllers do not sample the governor.
All shader-bearing files match the browser source snapshot.

`file_audit.json` records 29 changed, allowed paths, the +18/−8 main diff,
the one-line settings edit and the unchanged original KNOWLEDGE.md prefix.
Exactly one `## X0d (2026-11-05)` section was appended. No protected X0a/X0b/X0c
file, existing test, geometry/data generator, asset, UI HTML or dependency file
was edited. All task commits have the required co-author trailer. No push or
deploy occurred. Evidence occupies approximately **73 MB**, with 16 PNGs,
inside the 80 MB / 40 PNG limits; `evidence_counts.json` and the final audit
record the exact inventory.

| Acceptance | Result |
|---|---|
| 1: off identity | fail: both required +3 s shader sets and image sets differ |
| 2: whole suite versus base | pass: zero new failures and zero missing names |
| 3: new tests fail base / pass final | pass: 9 missing-module failures first; 31 final cases pass |
| 4: core smoke | partial: all structures/caps work; T3 colour 24/24, T1 23/24; zero owned late programs, but total-late and slice bounds fail; software phone chooses T0; base T3 late proof missing |
| 5: water/diag | water 5/5 on both; GPU-only diag skipped as allowed |
| 6: scope/diffs/commit isolation | pass: allowed files only, main +18/−8, settings one line, base post branch retained |

Remaining implementation/verification work: enforce the one-tap LUT slice
bound, resolve the additional non-X0d late programs, and repeat strict off
identity with recorded/frozen camera/player state and a complete base T3 drive.
The unresolved image differences must be diagnosed before claiming identity.
Resolve the phone smoke's T1 expectation against the higher-priority software
rule using an appropriate host/device fixture. The seven-boot allowance for
this run is exhausted; no missing result was replaced by an extra boot.

## For XH0 on the host/iPhone

Calibrate `T2M_SCORE_MIN` on the owner's phone; validate dynres and the pin hitch
on real GPUs; run the memory/thermal soak before changing
`IOS_T2M_ALLOWED=false`; validate optional desktop 120 on actual displays.
No Android device or true phone/GPU timing evidence exists in this box.

STATUS: PARTIAL: Items 1–9 implemented, 31 new tests pass and no new whole-suite failures; strict off identity, late-program/slice bounds, base T3 drive and phone T1 proof remain open.
