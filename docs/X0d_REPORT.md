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
The T1 total-late requirement fails: 20 versus base 10 (earlier-round run; the current deterministic follow-up figures are core 18 versus off 12, see the follow-up section below). T3 has 26 versus the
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


## X0dFU follow-up (2026-11-06) — item 6

- Supplied base: `0097e72` (flattened noibo after X0d). Original X0d refs
  `fb94130` and `163135f` and the previous raw browser evidence are absent.
  This follow-up preserves all historical findings above.
- The supplied comparator already deferred the `sharp` require. Moved its
  resolver itself into the asynchronous PNG helpers, retaining server fallback;
  pure shader, CIEDE2000 and raw-RGBA imports need no native package.
- New regression imports an isolated comparator copy outside either dependency
  tree, checks pure comparisons, and proves PNG decoding alone reports missing
  sharp. Existing `gfx_finalpass` assertions are unchanged.
- `node --import ./tests/net/register.mjs --test tests/gfx_finalpass.test.mjs
  tests/gfx_x0dfu_compare.test.mjs`: **5/5**, no skips.
  Evidence: `/work/evidence/x0dfu/item6-tests.txt`.


### X0dFU item 2 — one-tap LUT slice bound

- The supplied baker already had an absolute `firstZ + 4` stop. The historical
  smoke failure was **22.1 ms CPU elapsed**, not evidence of >4 written layers.
  These are different bounds; JavaScript cannot cap a synchronous operation's
  wall time under OS/driver scheduling.
- Kept the absolute layer boundary and corrected `layers` to count **touched**
  layers, including a partially written first/last layer. Previously a partial
  slice falsely reported zero. No slice can touch a fifth layer on resumption.
- New test fails before the change (`0 !== 1`), forces an 8-voxel deadline yield,
  resumes at most four layers per slice, accounts for all 32³ voxels exactly
  once, and compares the completed bytes to `bakeLut` with the authored grade.
  Exported `createLutDriver` signature, `bakeLut`/evBias and existing tests are
  unchanged; no XB4a/default key-selection changes.
- `node --import ./tests/net/register.mjs --test tests/gfx_lut.test.mjs
  tests/gfx_x0dfu_lut.test.mjs`: **7/7**, no skips. Evidence:
  `/work/evidence/x0dfu/item2-before.txt`, `item2-tests.txt`.


### X0dFU item 4 — hardware-phone policy fixture

- New integrated `initGfx2` fixture uses Android mobile UA, 390×844 DPR 3,
  fake device `SOFTWARE_GL:false`, no QA profile, and exercises the real
  microbench/warm/cache policy with a resource-accounting renderer double.
- Initial profile **T1/phone-default**, warmed profile **T1/phone-bench**.
  Low-score run: 8 fill/city repetitions, **208 ms** on the injected clock.
  A separate deadline case aborts instead of promoting. The cached second
  boot submits zero additional renders and reports elapsed 0.
- All benchmark-owned RTs, geometries and materials are disposed; before/after
  counts match, previous RT is restored. Cached results now expose the same
  `before/after/clean` evidence (new regression failed before this fix).
- Auto **60**, battery **30**, explicit 30 **30**, request 120 **60**;
  install appends no 120 option. Separate software case remains **T0/software**
  and aborts before submission. No device detection or real GPU name is spoofed.
- `node --import ./tests/net/register.mjs --test tests/gfx_profile.test.mjs
  tests/gfx_framecap.test.mjs tests/gfx_x0dfu_phone.test.mjs`: **9/9**, no skips.
  Evidence: `/work/evidence/x0dfu/item4-before.txt`, `item4-tests.txt`.
  This fixture proves policy/lifetime logic, not real-phone GPU calibration.


### X0dFU item 1 — deterministic measurement and off-path audit

- Added `--deterministic` to `x0d_check.mjs`. It uses `gfx2=core` for core
  measurements and **omits gfx2 entirely** for off measurements. It records the
  shared absolute asset root. Both receive the same frozen clock/random seed.
- Readiness now requires warm-up, `assetsBusy() === false`, zero procedural
  landmark pending/fades, zero sign-atlas/horizon jobs, and three stable samples
  of provider/program/resource state. Every pose freezes camera quaternion and
  position plus player position through the frame hook; waits have deadlines.
  Legacy Start/+3 s snapshots remain, with a separate asset-idle snapshot.
- `--paired-ref <ref>` adds a matched-state **post-branch** probe after the drive:
  supplied Git post.js vs current pipeline, raw lossless RGBA, A/A, poses, and
  canonical SHA-256(vertex + newline + fragment) of actually bound programs.
  It explicitly does not substitute for a separate historical world/main boot.
- `main.js`, `post.js`, `graphics_settings.js` are byte-identical to supplied
  `0097e72`; SHA-256 values are in `/work/evidence/x0dfu/off-source-audit.json`.
  All 12 distinct `_gfx.*` hook names are covered by the audit test; absent/zero
  flags access no storage/device/recovery and leave every base argument intact.
  The HTML FPS selector remains auto/30/60; runtime PC120 remains core-only.
  Saved120 parsing and legacy off frame-cap behaviour are unchanged.
- Existing base shader/uniform pins plus new absent-flag/inventory/idle/freeze
  tests: **7/7**, no skips (`item1-tests.txt`).
- Boot 1 T1/core entered with 0 page/console errors, then the QA probe failed
  because `shopSignAtlas.stats` is an object, not a function. This is retained
  as `on-t1/summary.json`; the corrected API-shape regression passes. The boot
  counts against the limit of three. No pixel/late-program pass is claimed
  for that incomplete run. Later results are appended below.
- Original 23/30, 16/30, six landmark variants and the 189,881-pixel lake
  mismatch cannot be individually classified from the supplied inputs: their
  raw captures/program dictionaries and original pre-X0d Git ancestor are
  absent. Pending landmark publication/fades and unrecorded poses are plausible
  timing causes, not a proved per-difference diagnosis. Historical identity
  acceptance therefore remains open even if the supplied-snapshot probe passes.


### X0dFU item 5 — hardware lane / XH0 handoff

- This lane has no `/dev/dri` or NVIDIA device; only CPU SwiftShader is
  supplied. **Real-GPU pin CPU time and the T3 24-view colour comparison remain
  XH0 work.** No software result is labelled hardware or used as FPS/GPU time.
- Added explicit `--gpu` support to the same driver: it acquires/releases
  `gpulock`, uses its adapter selection, rejects software/unknown GPU strings,
  retains real MSAA, and records `hardwareRequested`/`hardwareProof`.
  The T3 smoke records the synchronous `dynres.pin(.6)` API CPU duration and
  allocation/disposal counts, then restores scale; this is not GPU duration.
- Hardware guard and pin spy/restore tests: **2/2**, no skips
  (`/work/evidence/x0dfu/item5-tests.txt`). No extra Chromium probe was used.
- Host, with real assets and CHROME_PATH/PW_PATH configured, run sequentially:

```sh
node tools/qa/gfx/x0d_check.mjs --gpu --deterministic --mode off --tier 3 --name xh0-off-t3 --out <off-output>
node tools/qa/gfx/x0d_check.mjs --gpu --deterministic --mode on --tier 3 --name xh0-on-t3 --out <on-output>
node tools/qa/gfx/x0d_compare.mjs --a <off-output> --b <on-output> --kind t3 --out <colour-output.json>
```

- Require actual hardwareProof, zero shader/asset errors, complete bounded
  drives, 24 daytime comparisons with mean≤0.5/p95≤1.5 per view, pin `.6`
  CPU duration and zero reallocations. Preserve raw RGBA, source sets, tier,
  GPU, asset root/pin and all limits. Original pre-X0d off identity additionally
  needs the missing historical checkout/evidence; the matched post probe is
  a separate control.


### X0dFU item 3 — core-owned night programs

- Registered bloom high-pass, all five `KERNEL_PAIRS`=3/5/7/9/11 blur variants,
  composite and blend in `js/gfx/warmup.js`. Core registers its actual caller-
  owned materials during warm-up, restricted to T3/T2 and the real post target.
  This covers night-only work independently of the 1.5 s world warm-up deadline.
  No landmark/asset/gameplay code or flag-off warm-up was changed.
- Test fails before the implementation (missing registration export), then
  verifies all eight actual materials, every blur define, T1 exclusion, target
  binding, previous-target restoration and idempotent unregister. Existing
  warm/final/frame-cap tests stay unchanged: **11/11**, no skips
  (`/work/evidence/x0dfu/item3-before.txt`, `item3-tests.txt`).
- Browser late-program results and full cache-key naming are appended after
  the bounded T3 runs. The aborted T1 boot has no completed drive; it is not
  counted as a late-program pass.
- The first two follow-up boots selected `core` alone, hence the active
  identity LUT has one tap by design. The old smoke's hardcoded T3 `lut3`
  predicate is inappropriate for that flag set. The future deterministic
  driver selects `core,grade` to exercise the authored profile's three taps
  while keeping XB packages off. Original captures/summary are preserved;
  they are not retroactively relabelled as grade-enabled boots.


### X0dFU comparison completeness guard

The comparator now rejects missing/duplicate identity views and missing idle
program snapshots. Deterministic runs compare `programsAtIdle` on both sides;
legacy fixtures keep `programsAfterStart`. A new negative-control test proves
that differing early sets can converge at idle, and that missing views or
missing idle evidence cannot silently produce PASS. Existing four final-pass
assertions remain unchanged; comparator/final-pass **6/6**, no skips
(`/work/evidence/x0dfu/comparator-final-tests.txt`). This guard adds no runtime
rendering behaviour.


### X0dFU QA clock correction and preserved T3 attempt

- Boot 2 T3/core reached the recorded all-provider idle state: 14/14 landmarks,
  no asset/fade/atlas/horizon jobs, 196 programs. Start→idle added precisely
  `lm_sign` (`75304f779564`), `lm_museum_zinc` (`93f2960bd36d`) and
  `Material_0.003` (`9e35faaa7c16`), where suffixes are cache-key SHA-256 prefixes.
  Full keys are in `on-t3-idle-additions.json.gz`. This proves asynchronous
  delivery in this follow-up; it does not classify the missing historical sets.
- It captured 11 daytime views plus one A/A repeat; A/A was exactly zero.
  At the next pose, readiness hit its bounded 180 s deadline with
  `atlasPending:3`; all other providers were idle. Zero page/console errors.
  The drive and late-program acceptance were **not measured**. Its T3/core
  one-tap identity configuration also does not satisfy the old `lut3` smoke
  predicate; the run is kept failed, not relabelled PASS.
- Reviewing the QA source found an old wrapper that ran provider callbacks
  under a fixed performance clock and then pumped the atlas a second time under
  the native clock. Removed both behaviours. Game/wall time remain frozen;
  `performance.now` remains monotonic and the scene's original callback runs
  normally. A new VM clock regression verifies this boundary. Matched post
  pairs also use the native provider clock and are captured without RAF between
  their A/B/A renders. This removes an invalid QA condition; it is not a claim
  that the precise old atlas timeout/deltas have been reproduced in isolation.
- Clock/state/off/base shader tests: **8/8**, no skips (`item1-clock-tests.txt`).
  Boot 3 is reserved for the complete off T3 drive and matched post pairs.
  That run uses a bounded 360 s idle wait and a one-hour total watchdog for
  the extra paired captures. There will be no fourth Chromium boot.
- The paired driver records served-source hashes and rejects incomplete pairs,
  nonzero A/A or unequal pixels/program sets. Baseline roots can reuse the
  current QA modules without adding rendering code to the old checkout.


### X0dFU moving-foliage negative control

With the provider clock corrected, the first off T3 A/A pair still differs at
**71,135 pixels** (mean ΔE .908884), despite exactly equal recorded camera,
quaternion, player and exposure. The inspected side-by-side image is
`preview/off-t3-aa.png`; leaves/shadows move. `trees.js:2811` reads native
performance time unless reduced motion is enabled. This is measurement
nondeterminism in the new run, not evidence of a core-off shader change.

The deterministic driver now requests reduced motion from context creation,
keeping the provider clock monotonic. For the already running third/final
browser, reduced motion was applied through its owning Node process's local
inspector; this is a runtime QA control, not a fourth browser/game boot.
`motion-control.json` records success/failure and time; the initial A/A/raw
captures are preserved. Matched post pairs record actual reduced-motion state
and require exact pixels/program sets and exact A/A; the large moving A/A floor
is **not** used to approve those pairs. No `js/trees.js`/world/XB code changed.


The driver now makes a bounded (10 s) attempt to retain full program/source
snapshots when a run fails, including cache-key differences from Start. Earlier
failed attempts remain unchanged and have no such post-failure dictionary;
program counts alone are not presented as lists/counts of unique late keys.


Matched framebuffer readbacks also reject blank images before any equality
check; each stored pair records its sampled image range. Raw A/B/A equality
therefore cannot pass merely by reading three empty buffers.


### X0dFU atlas residency readiness correction

A read-only diagnostic of boot 3 found `pending:0` but only **4/10 required
boards resident** (`atlas-diag.json`). A batch may finish before the next batch
starts, so pending alone is not a completeness signal. The deterministic
sampler now requires `resident >= required`; prefetch beyond the 250m shader
fade radius may continue. Matched post capture independently rechecks visible
residency, waits three stable samples and 400ms for the 350ms sign fade, then
runs A/B/A without RAF. Each pair records required/resident/pending.

The running driver had loaded the earlier readiness function, so its ordinary
shot set retains this limitation; the pair module loads the corrected residency
helper before its first use. New negative-control tests cover pending-zero /
resident-incomplete and complete-visible / pending-prefetch cases: **5/5**
state tests, no skips (`residency-tests.txt`). No atlas/product source changed.


### X0dFU final verification (2026-11-06)

Implementation is committed through `5472698`; the supplied flattened base is
`0097e72`. The original pre-X0d ancestors `fb94130` / `163135f` and the original
raw comparison evidence are unavailable in this lane. This follow-up preserves
all earlier results above; the following is its final disposition.

Focused render suite: **46/46 pass, 0 failures, 0 skips**, including all
**31 original X0d tests unchanged**. Log: `focused-final.txt` under
`/work/evidence/x0dfu/`. Commands:

```sh
node --import ./tests/net/register.mjs --test tests/gfx_flags.test.mjs tests/gfx_profile.test.mjs tests/gfx_framecap.test.mjs tests/gfx_governor.test.mjs tests/gfx_dynres.test.mjs tests/gfx_finalpass.test.mjs tests/gfx_lut.test.mjs tests/gfx_warmup.test.mjs tests/gfx_post_identity.test.mjs tests/gfx_x0dfu_*.test.mjs
node tools/waterbfs.mjs
```

Water reachability: **5/5 pass**, log `waterbfs.txt` and retained debug image.
Unrelated full client/server suites were not run. Exactly **three** SwiftShader
game/Chromium boots were used, sequentially; all are closed. No hardware
performance conclusion is drawn from them. The captures used the same recorded
asset root/pin and lite fallback.

| Boot | Captures / drive | Result and limit |
|---|---|---|
| 1: core, requested T1 | 0 captures; no drive | Entered game, 0 page/console errors; QA called atlas `stats` as a function. Fixed and regression-tested. Full tier/GPU metadata and late keys were not collected. |
| 2: core, T3 | 11 daytime + 1 A/A; no drive | A/A zero; reached 14/14 landmarks and 196 programs at initial idle, then hit a bounded 180 s per-pose deadline with atlas pending=3. 0 page/console errors. |
| 3: gfx2 absent, T3 | 24 daytime + 6 nighttime + 1 A/A; **8/8 drive in 262.319 s** | 0 page/console errors; **36 late cacheKeys from Start** (35 from idle). Post-pair setup failed before the first paired capture. |

Both T3 runs record SwiftShader explicitly. Their asset logs also contain the
missing `assets/n2s/N1_body_male.glb`; asset smoke is therefore not PASS.
The first off A/A has 71,135 changed pixels from moving foliage, as documented
above. Reduced motion was enabled within boot 3 without another launch. The
ordinary shot sampler had already loaded the earlier residency logic, so
these captures are retained as diagnostics and do not establish strict off
identity. **Zero matched post pairs were captured.**

The boot-3 pair failure was an API mistake in the QA helper: the actual post
export is `AO`, not `AO_CFG`. Commit `5472698` corrects it. A regression imports
the real post/composer modules with a fake renderer and proves construction,
disposal and the flag-off guard; it fails before the fix and passes after it
(`pair-api-before.txt`, `pair-api-tests.txt`). This tests API compatibility,
not GL framebuffer readback. No fourth browser retest was performed.

### X0dFU complete off-T3 late-program inventory

Start held **174** programs, asset-idle **177**, and the completed drive **210**.
The following **36 distinct keys** are the end-of-drive cache-set difference
against Start, following the original report's method. They are not a count of
all compile events: programs can also leave the cache. Against the idle set the
difference is **35**, rather than the net count increase of 33.

Each row names a key by shader/material family and its SHA-256 prefix. Exact
unabridged `cacheKey` strings, full key/source hashes and the source dictionaries
are retained in `late-program-labels.json.gz`, `late_programs.json.gz` and
`off-t3/programs-drive.json.gz` under `/work/evidence/x0dfu/`.

| Family / variant | cacheKey SHA-256 prefix | Exact key in core before Start |
|---|---|---|
| `bloom.highpass` | `c45d796be731` | yes |
| `bloom.blur.KERNEL_PAIRS=11` | `438a485d1ffd` | yes |
| `bloom.blur.KERNEL_PAIRS=3` | `dc6a526c48fa` | yes |
| `bloom.blur.KERNEL_PAIRS=5` | `84e279a24182` | yes |
| `bloom.blur.KERNEL_PAIRS=7` | `30dad04e1f66` | yes |
| `bloom.blur.KERNEL_PAIRS=9` | `659a18d4709f` | yes |
| `bloom.composite` | `16808ce99dc8` | yes |
| `bloom.blend` | `7cc19b3b2cac` | yes |
| `rain (raw shader 7)` | `0aa8360e6f4b` | no |
| `basic` | `8caf6765adae` | no |
| `basic` | `3ad43d5fa634` | no |
| `basic` | `5003e29ea727` | no |
| `basic` | `50c99004aa6a` | no |
| `basic` | `2f11a9ab71a7` | no |
| `basic` | `d234a1d4b927` | no |
| `basic` | `e4f86cd6de09` | no |
| `basic` | `db383da9f69c` | no |
| `basic` | `df7a437e83ea` | no |
| `basic` | `5b38690a9454` | no |
| `depth` | `356bbb1e45c6` | no |
| `depth` | `b102f94f81d3` | no |
| `depth` | `cec276cb6c41` | no |
| `depth` | `3aa071580668` | no |
| `lambert` | `ae7ab1887767` | no |
| `lambert` | `85a757b78cea` | no |
| `lambert` | `494bba86b7cd` | no |
| `lambert` | `248bc4f23819` | no |
| `qh_wood` | `a2227bb838fc` | no |
| `lm_bronze` | `746f555f7e2e` | no |
| `physical` | `4a1a8eab3b38` | no |
| `physical` | `5bc4bae9d401` | no |
| `physical` | `183977676212` | no |
| `physical` | `272d9592e3af` | no |
| `physical` | `873839a29ca8` | no |
| `sprite` | `1f13ac57da4e` | no |
| `sprite` | `205ab01ba596` | no |

The raw shader `7` is identified by its retained rain source
(`vRainLight`, `uRoof`, `vSplash`). The eight bloom rows are owned by the core
post path and now have registrations in `js/gfx/warmup.js`. All eight exact
late-off keys already occur before Start in the core-T3 source snapshot;
`bloom-before-start.json` records eight families / 16 warmed keys and
`off-late-already-core-warm.json` records those eight exact matches. Other
rows belong to scene, landmark, horizon or activity materials; no changes
were made to those packages.

This establishes early compilation of the registered core bloom variants.
The total core late count is **unknown at both T1 and T3** because neither core
drive completed. Counts from failed runs are stored as null, never zero.
The requested total flag-on <= flag-off proof remains open at both tiers.

### X0dFU acceptance disposition and host handoff

| Item | Disposition |
|---|---|
| 1: flag-off identity | **Open.** All `_gfx.*` hooks, post opt-in and FPS options were audited; `js/main.js`, `js/post.js` and `js/graphics_settings.js` are byte-identical to supplied `0097e72`. Readiness/pose/clock/motion/residency controls and failure guards have tests. Historical per-difference classification and deterministic base-vs-final T1/T3 pixel/program equality remain unproved. |
| 2: one-tap slice bound | **Fixed and tested.** The existing absolute four-Z-layer boundary is retained; the reported layer count now includes a partially touched layer. A regression fails before the fix, checks resumed slices <=4, and compares final bytes with `bakeLut`. Exported driver signature, evBias, default key selection and existing tests are unchanged. A 1 ms target cannot preempt a stalled synchronous call. |
| 3: late programs | **Partial.** All 36 measured off-T3 late keys are named; eight core-owned bloom variants are registered and present before Start. The off-T3 drive is complete with a bounded wait. Both total core-vs-off tier comparisons remain unproved. |
| 4: phone T1 policy | **Fixture passed.** SOFTWARE_GL=false, mobile UA, 390x844 DPR3 proves phone-default / phone-bench T1, a <=400 ms or aborted bench, cache reuse, restored counts, cap60/battery30 and no120. Actual software GL keeps T0. This is policy evidence, not real-phone GPU calibration. |
| 5: real GPU | **XH0 work.** No GPU device is available here. Host must record hardware proof under gpulock, the CPU time of `dynres.pin(.6)` plus allocation counts, and the T3 24-view dE comparison using the sequential commands above. |
| 6: optional sharp | **Fixed and tested.** Sharp is resolved lazily inside PNG comparator functions; pure shader/variant/RGBA assertions run without it. |

The original T1 23/30 and T3 16/30 identity results, the named landmark shader
set differences, and the 189,881-pixel lake delta cannot be individually
classified without their missing raw evidence and historical baseline. This
follow-up directly observes asynchronous landmark publication and motion/atlas
measurement hazards; it does not infer that every historical delta was noise.
The host needs the historical checkout, complete matched T1/T3 drives and
strict A/A-controlled captures to close items 1 and 3. The fixed paired-post
probe is an additional control and cannot replace those whole-game runs.

`scope-audit.json` verifies that the original report is an unchanged prefix,
original X0d tests remain unchanged, and no prohibited gameplay/world/lm/XB or
configuration paths were edited. `off-source-audit.json` pins the protected
runtime bytes. `qa-sources/manifest.json` preserves sources actually used by
boot 3 separately from the later fixed helper, which has no browser validation.
`browser-results.json`, `verification.json`, raw captures, failures and complete
late-key/source dictionaries are retained in `/work/evidence/x0dfu/`.

STATUS: PARTIAL

## X0dFUFU — QA bổ sung (2026-11-06)

Snapshot được cấp cho lượt này là `0d75492bc9e2cc4dd12962e18e5ab65e62159a0b`.
Tiền điều kiện được kiểm theo nội dung file trước khi làm: `--deterministic`,
`--paired-ref`, `registerBloomWarm` và export `createLutDriver` đều có.
Không sửa runtime; chữ ký `registerWarm` / `createLutDriver` giữ nguyên.
`js/main.js`, `js/post.js`, `js/graphics_settings.js`, toàn bộ Activities và
Board host API v1 nằm ngoài patch. Test framecap giữ nguyên byte, gồm stub
`window` riêng đã có trong snapshot gộp.

### Probe và giới hạn đo

- Lỗi `shopSignAtlas.stats()` đã được sửa trong snapshot được cấp: cả idle
  sampler, residency helper và probe legacy đều đọc `.stats` dạng object;
  `horizonCity.stats()` vẫn là hàm. Test API-shape hiện có đạt, không sửa
  sản phẩm hay dựng một bản sửa runtime mới.
- Thêm các tuỳ chọn QA `--boot-timeout-ms`, `--render-timeout-ms`,
  `--wall-timeout-ms`; giữ `--idle-timeout-ms`. Giới hạn phải là số dương hữu
  hạn và được ghi vào `summary.json`. Ngân sách lượt này: boot **1800 s**,
  idle mỗi pose **600 s**, rendered-event **180 s**, wall tối đa **7200 s**.
- Sửa lỗi QA của `--drive-only`: trước đó core bỏ qua `smoke()` nhưng vẫn
  đọc `S.caps.auto` khi tổng hợp, khiến một drive hoàn tất có thể chết vì
  thiếu dữ liệu smoke. Chế độ này chỉ kiểm drive/late; không nhận vơ kết quả
  FXAA, LUT colour hay dynres pin. Các bước đó được giao XH0 trên máy thật.
- Chromium 156 / SwiftShader, viewport 640×360, DPR1, service worker bị chặn,
  chỉ một browser mỗi lúc. Ghi cả tier thực và GPU. Không suy hiệu năng từ
  thời gian trong hộp. Hai chế độ dùng cùng asset root `/work/repo`, quality
  lite, seed, Date pin, reduced motion, URL timefreeze/perfstatic, khoá pose,
  provider clock đơn điệu và readiness theo residency thực.
- Off bỏ hẳn `gfx2`; core dùng `gfx2=core,grade` theo driver deterministic
  hiện có, không kéo các gói XB. Late là hiệu tập `cacheKey` sau drive so
  với Start, cùng định nghĩa của báo cáo gốc; không phải mọi compile event
  hay hiệu của hai số lượng cache. Snapshot idle được giữ riêng.

### Lệnh tái lập

Chạy tuần tự; giữ toàn bộ summary và dictionary nguồn, kể cả phiên trượt:

```sh
node --import ./tests/net/register.mjs --test tests/gfx_x0dfu_*.test.mjs tests/gfx_framecap.test.mjs tests/gfx_finalpass.test.mjs
node tools/qa/gfx/x0d_check.mjs --deterministic --drive-only --mode off --tier 1 --paired-ref 0d75492bc9e2cc4dd12962e18e5ab65e62159a0b --boot-timeout-ms 1800000 --idle-timeout-ms 600000 --render-timeout-ms 180000 --wall-timeout-ms 7200000 --name x0dfufu-off-t1 --out /work/evidence/x0dfufu/off-t1
node tools/qa/gfx/x0d_check.mjs --deterministic --drive-only --mode on --tier 1 --boot-timeout-ms 1800000 --idle-timeout-ms 600000 --render-timeout-ms 180000 --wall-timeout-ms 7200000 --name x0dfufu-core-t1 --out /work/evidence/x0dfufu/core-t1
node tools/qa/gfx/x0d_check.mjs --deterministic --drive-only --mode on --tier 3 --boot-timeout-ms 1800000 --idle-timeout-ms 600000 --render-timeout-ms 180000 --wall-timeout-ms 7200000 --name x0dfufu-core-t3 --out /work/evidence/x0dfufu/core-t3
node tools/qa/gfx/x0d_check.mjs --deterministic --drive-only --mode off --tier 3 --paired-ref 0d75492bc9e2cc4dd12962e18e5ab65e62159a0b --paired-first cam_high_lake --paired-limit 1 --boot-timeout-ms 1800000 --idle-timeout-ms 600000 --render-timeout-ms 180000 --wall-timeout-ms 7200000 --name x0dfufu-off-t3 --out /work/evidence/x0dfufu/off-t3
node tools/qa/gfx/x0d_check.mjs --deterministic --drive-only --mode on --tier 3 --idle-timeout-ms 1200000 --boot-timeout-ms 1800000 --render-timeout-ms 180000 --wall-timeout-ms 4800000 --name x0dfufu-core-t3-retry --out /work/evidence/x0dfufu/core-t3-retry
```

### Kết quả QA cuối lượt và gate

Bộ test yêu cầu sau các thay đổi: **22/22 pass, 0 fail, 0 skip**,
`tests-final.tap` dưới `/work/evidence/x0dfufu/`. `tests/gfx_framecap.test.mjs`
giữ nguyên byte và vẫn chạy với `--import ./tests/net/register.mjs`.

| Session | Tier/GPU | Drive | Start → idle → drive programs | Late từ Start | Late từ idle | Kết quả |
|---|---|---:|---:|---:|---:|---|
| off T1 | T1 / SwiftShader | 8/8 | 80 → 88 → 92 | **12** | 7 | drive hoàn tất |
| core T1 | T1 / SwiftShader | 8/8 | 143 → 148 → 161 | **18** | 15 | drive hoàn tất |
| core T3 | T3 / SwiftShader | 2/8 | 197 → 197 → 209 (partial) | — | — | idle timeout tại view 3 |
| off T3 | T3 / SwiftShader | 2/8 | 174 → 178 → 191 (partial) | — | — | idle timeout tại view 3 |
| core T3 retry | T3 / SwiftShader | 4/8 | partial | — | — | dừng sau partial view 5 |

T1 là cặp duy nhất có hai drive đầy đủ: core có **18 late** so với off
**12**, vì vậy điều kiện `late(core) <= late(off)` **không đạt ở T1**. Các
key partial của T3 không được dùng để tạo số late hợp lệ. Exact cacheKey và
source SHA của đủ 30 key T1 nằm trong `complete-late.json.gz` và
`complete-late-table.md` dưới `/work/evidence/x0dfufu/`; các file
`programs-start.json.gz`, `programs-idle.json.gz`, `programs-drive.json.gz`
giữ source dictionary theo từng session.

Tên family và cacheKey SHA-256 prefix của từng key T1:

```text
off-t1: basic c009a3b0392c, basic e17bec7f3bf7, basic 84192723fcb4,
lambert.horizon-terrain-v1 e4e3a8f989aa, lm_sign 61b98d6c06a4,
lambert.horizon-buildings-v1 af7698641c96,
landuse_ground b5b1de9e42e0, lm_bronze 7cc5399312c3,
lm_museum_zinc 29f2c647980b, physical.fish-fx-v1 5ad602341adb,
physical c938cd57573b, sprite 9c81ce0729db.
core-t1: 7 ce5b15c8f4ef, basic 98b13233f718, basic 8151edf45461,
basic e0c3226214fd, basic bf9d0f83a60a, basic b63945f55a5e,
basic c009a3b0392c, lambert 434f30b2c1e8,
lambert.hp_props_aframe_v1 1dbaf2e4bc11, lm_sign 3fe52bbf8f8b,
lambert.horizon-buildings-v1 9aac01280cb0, qh_wood 1fe046d84773,
green.hp_green_v2128 ea1a38560bbd, lm_bronze 4080839d6b67,
lm_museum_zinc 26a9c0abcea1, physical.fish-fx-v1 5ad602341adb,
physical c938cd57573b, sprite 9c81ce0729db.
```

The count comparison is a measured failure, not a timing-based pass. It also
shows that the registered X0d bloom materials were not among the named late
programs in the completed core T1 run; the `lateOwned` array in its summary is empty
(the `warmNoOwnedLate` key exists only in summaries produced by the final script). The incomplete T3 sessions consistently reached a state where
`shopSignAtlas.stats` had `pending:1`, `required:110`, and resident values
below 110. The 600 s pose deadline was therefore reached without a stable
provider boundary. The core T3 retry used 1,200 s and advanced to 4/8 before
it was stopped; it still had an incomplete view boundary. These are retained
as bounded failures, never as zero late counts.

The off T1 post lane recorded **17/30** matched pairs before its owned browser
was stopped to prioritize all four tier/mode drives. Every recorded pair had
zero A/B pixel differences, zero A/A differences, and identical used shader
sets. Off T3 recorded one `cam_high_lake` pair before its incomplete drive was
stopped; it also had zero A/B pixels, zero A/A pixels, and identical programs.
Neither partial lane is presented as a complete 30-pair post gate.

The supplied post snapshot is the checked-out base at
`0d75492bc9e2cc4dd12962e18e5ab65e62159a0b`; `js/post.js` is byte-identical
and has SHA-256 `8a5b32df6f5591422acbf864696bd7ec33027c89bb3156696d497a7362d19484`
on both sides. The protected `main.js`, `graphics_settings.js`, `warmup.js`,
`lut.js` and framecap test are also byte-identical; see
`base-source-audit.json`.

### Baseline và phân loại sai khác lịch sử

`base-source-audit.json` xác nhận `main.js`, `post.js`, `graphics_settings.js`,
`warmup.js`, `lut.js` và test framecap giống hệt snapshot được cấp. So post
cùng trạng thái qua `--paired-ref` là kiểm tra đường post hiện tại với snapshot
này; không phục dựng checkout trước X0d. Các ref lịch sử `0097e72`, `fb94130`,
`163135f` không tồn tại (`git cat-file -e`), và attachment chỉ có primer,
XD6 spec/look/manifest; không có ảnh/source dictionaries cũ.

| Sai khác cũ | Phân loại có thể chứng minh trong lượt này |
|---|---|
| T1 23/30, T3 16/30 view giống | Chưa phân loại được từng view: thiếu RGBA/pose/clock gốc và baseline lịch sử. Không được chuyển thành PASS hay gán tất cả cho bất định. |
| Sáu variant `lm_sign`, `lm_tileFR`, hai `lm_cutout`, `lm_glass`, `lm_museum_zinc` | Có cơ chế bất đồng bộ đo trực tiếp: off T1 Start→idle lần này thêm `lm_sign`, `lm_museum_zinc` cùng các key khác sau đủ 14 landmark. Thiếu source/key gốc nên chưa ánh xạ cả sáu hay loại trừ lỗi thật cho từng variant. |
| `cam_high_lake` 189.881 px | Chưa tái hiện/phân loại được delta lịch sử. Post-pair cùng pose là control riêng; ngay cả khi bằng nhau cũng không chứng minh camera/time/streaming của hai boot cũ giống nhau. |

Các rủi ro clock, gió và atlas đã quan sát ở X0dFU được giữ nguyên ở phần lịch
sử phía trên. Chúng là nguyên nhân đã chứng minh cho các negative-control cụ
thể, không phải lời giải suy đoán cho mọi sai khác cũ.

### Bàn giao XH0

Không chạy ảnh GPU thật, so màu 24 view T3 hay đo dynres pin trong hộp.
Lệnh host giữ lane GPU thật, đầy đủ asset và gpulock:

```sh
node tools/qa/gfx/x0d_check.mjs --gpu --deterministic --mode off --tier 3 --name xh0-off-t3 --out <off-output>
node tools/qa/gfx/x0d_check.mjs --gpu --deterministic --mode on --tier 3 --name xh0-on-t3 --out <on-output>
node tools/qa/gfx/x0d_compare.mjs --a <off-output> --b <on-output> --kind t3 --out <colour-output.json>
```

Đòi `hardwareProof=true`, 24/24 view daytime mean ΔE≤0,5 / p95≤1,5,
raw RGBA và A/A, chương trình nguồn, asset pin, pin `.6` CPU API duration và
số realloc/dispose. Identity lịch sử vẫn cần checkout/evidence gốc bị thiếu.

STATUS: PARTIAL
