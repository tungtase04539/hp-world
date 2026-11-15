# GFX2FIXc — bloom composition correction and open visible-defect gates

GFX2FIXc_FIX: FAIL

A proven bloom composition defect is corrected and its five new native GPU tests pass. The complete requested visible-defect gate remains NO-GO: street-wire bands belong to GFX2FIXd; C5 retains a broad glare patch; temporal, full-world context restore and strict OFF resource parity still fail. This report does not provide the required PASS marker or approve Gate B.

## GFX2FIXc (2026-11-14)

- Base: fcef17a81737113837ffee18dbef25f193bde3a8; branch mac/GFX2FIXc. All base/diff references use this pinned commit.
- E: /Users/macstudio/hp-world-work/jobs-out/GFX2FIXc. Implementation commit is recorded after commit in E/part.json; source hashes identify every measured runtime below.
- Runtime delta: js/gfx/index.js only, 16 added lines. New test plus three fixtures; this report. No incidental changes or existing test oracle edits.
- Rollback: revert this job's commit, or remove retainAuthoredBloom and its single install call. The default gfx2 flag remains OFF. No deployment or push occurred.

## Proven cause and correction

XD6 explicitly authored its display recipe for r160 (content/gfx/design_src/XD6/SPEC.md:9,83). Historical vendor source 91367c46e:lib/jsm/postprocessing/UnrealBloomPass.js computes RGB = s × weighted mips and alpha = 3s, then uses SrcAlpha/One additive blending. Its resulting transfer is 3s² × weighted mips. The current read-only r186 vendor boundary at lib/jsm/postprocessing/UnrealBloomPass.js:529 puts 3s in RGB and uses One/One, yielding 3s × weighted mips. The recipe strength therefore loses one factor of s.

Through production initGfx2.install, SceneAOPass and UnrealBloomPass on Metal, BASE adds 6.685671 times the reference energy at strength .15 and 1.667008 at .6. FINAL/reference at .6 is 0.999901; maximum half-float HDR RGB difference is .001953125. The reference uses the very same production blurred mip textures and the historical composition equation, rather than a substituted scene or screenshot.

js/gfx/index.js:33 adapts the existing bloom copy opacity for that missing factor at the composition boundary. A WeakSet prevents double wrapping; finally restores the caller's opacity, including after a rejected draw. The install call reads hp.bloomPass, the object actually supplied by main, with the existing direct option as fallback. No exposure, threshold, strength recipe, blur kernel, emitter, light, material, flag, budget or vendor source is changed.

At C5/main/walk the BASE and FINAL scene-HDR buffers are byte-identical, SHA256 07232a3792ab92e4f874828151366bb6bbbf119dcc940af2f3b2dee89da4adba. Both have scene peak luma .604917871, exposure 4, bloom strength .6 and threshold .2125. The composed HDR peak falls from 1.673736719 to 1.211142676. The left facade remains visibly washed out; this is a correction to a demonstrated transfer error, not a claim that the requested look is accepted. The PNG clipping counter finds no all-RGB >=250 pixels in that crop; perceptual wash and lost contrast are still visible, so the report does not equate this symptom with literal output-channel saturation.

E/root-cause.json maps symptoms to first bad values, source boundaries, witnesses, corrections and native crops, with SHA256 values. E/probe-base.json and E/probe-final.json retain GPU measurements. E/crops/probe-{base,final}-{actual,reference,input}.png and their 2x files are real composed GPU witnesses.

## Outside-scope bands and other first bad states

C1/C2 pale horizontal/diagonal bands remain when bloom is temporarily isolated. The actual gfx_street_wires draw reproduces them by itself; diagnostic-only removal of its colour write removes them. The first source is js/gfx/street/wire_material.js:6,68-79, owned by GFX2FIXd and outside WRITE_SET. T3 uses fringePx 8.5/sigmaPx 4, versus T1 1/.85. C2 wire-only peak linear luma is .030599542. Production wires remain enabled. See E/captures/base-wire-pc/manifest.json, its diagnostic-wire-only.rgba16f buffers, E/captures/base-components2-pc/*diagnostic-no-bloom.png and E/crops/wire_C{1,2}_{final,diagnostic-no-wire}_{1,2}x.png. Those removals are diagnosis only.

C5 source probes preserve separate emitter, specular and diffuse HDR buffers. The bright facade hit is a merged Lambert cellAtlas surface with emissive zero; specular peak is about .067 versus scene/diffuse .605. No second light-source or exposure bug was established within WRITE_SET. No light-grid, spill, fog, sky, authored data or palette tuning was used to hide it.

PC high/night temporal changes are already present in scene HDR before bloom. The BASE C2 stage probe changes mean scene luma from .0220115 to .0183549 while exposure 4, strength .6 and threshold .2125 stay fixed, with GL error 0. E/captures/base-stage-temporal-pc retains three complete per-pass buffer sets. Exact emitting/provider ownership remains unresolved; handoff is to the integrated GFX2FIX scene/provider investigation. js/post.js:450 is the observation boundary, not an established source fault.

Full-world T1 context restore fails identically on BASE and FINAL. BASE's exact page-error stack starts at js/gfx/kits/runtime.js:73:41 (kitsLegacyGeometry reading legacyBuffers.get after the off/fallback session has no map), through js/citygen.js:933 and :2266. The later scene upload sees 357 null geometry attributes and throws at lib/three.module.js:70. The kits/GSAMP and citygen owners must repair that path outside this WRITE_SET. E/lifecycle-summary.json and E/captures/{base-dynres-restore-phone,final-dynres-restore2-phone}/manifest.json preserve the first error, stack, null attribute roster and GL error 0. The new isolated post context-restore regression passes; it does not close this full-world gate. A full-world T3 restore capture was not completed; its passing restore evidence is limited to the isolated composed post path.

## Inputs, source identity and capture protocol

Read CLAUDE.md; KNOWLEDGE X0d/XB4H/GSAMP; docs/gfx/{render_core,XB4H_HOOKS,XB4c_LIGHT,XB10_QA}.md; attached GATEBPREV report, PC overview, C1–C8 contact sheets, warnings, capture inputs and raw manifests through MAC_ATTACH. Preview identity remains 897334416e5a119990a8d365082e4b02f1c7e7d1; it is a symptom reference, not the dispatch base.

E/base is an intact archive of the pinned BASE with only the new regression/fixtures overlaid for red tests, using preinstalled dependencies and the same local pinned assets. E/input-pins.json and E/source-pins.json verify base runtime bytes against Git. Asset SHA 0120be106238e95d8db230ce960061a1defa15ec: 2,798 full/lite files, 1,648,302,708 bytes, all Git blob IDs verified, zero substitutions/downloads (E/assets-verified.json). All 35 capture manifests retaining server ledgers report zero asset fallbacks and zero missing files (E/asset-runtime-audit.log); the two early invalid phone OFF attempts lack those ledgers and are excluded from that claim.

Native arm64 macOS 27.2; Node 24.22.2; Chrome 157.0.8103.51; ANGLE Metal Apple M5 Ultra, 16 fragment texture units. E/environment.json and every manifest record browser/GPU/tier/profile/scale. Phone rows emulate a 390×844 DPR3 viewport on this GPU and do not certify physical phone hardware. PC is 1280×720 DPR1. Servers bind owned loopback ephemeral ports; browsers hold the repository gpulock lease and close in finally. Browser boots are sequential.

All world rows use full gfx2=1, QA profile T3 or T1, seed 314159 and exact golden_scenes.json camera/condition/date pins, including phone camera overrides. C5 main = 20:30/showers/2026-10-04; C5 variant = 10:00/cloudy/wetness .6. C1 main/variant = 17:20/21:00 clear, C2 = 12:00/19:30 clear, C6 high variant = 22:00 clear, all 2026-10-04. Captures preserve applied/readback state and camera. Final matrix: C5 main+variant walk; C1/C2 main+variant walk+high; C6 variant high; both T3 and T1. T1 is the lower-profile negative control with bloom absent by unchanged policy.

Raw unmodified full-colour PNGs and linear RGBA16F buffers are retained for scene/pre-bloom, threshold, horizontal/vertical mip blur, composed HDR, final, plus isolated emitter/specular/diffuse/wire buffers. Manifests record render-target dimensions, viewport, scissor, texture type/format/colour space, inverse sizes, final UV uniforms, sampler uniform types/units, exposure/strength/threshold and pass order. See E/matrix-summary.json. Existing texture-unit warnings and all GL/JS errors are retained; none are silenced. The native bounded-source regression reports zero GL errors at each stage.

Visual Date/game hour and camera/RNG are pinned. requestAnimationFrame is held between temporal captures, with >=120 ms native waits; performance.now, setTimeout and provider deadline clocks stay real. This protocol does not certify complete provider determinism. Golden street readiness remains UNSETTLED/FAILED on affected rows, including known sampler/readiness seams; these rows remain open rather than being reclassified by successful screenshots. Only GFX2FIX's final integrated full-flag matrix can close the visible gate.

## Red/green and focused validation

Commands are bounded by E/dl (seconds then argv; TERM, KILL +5s, exit124, verified descendant/cwd cleanup in finally). Exact command and exit ledgers live in E/test-modes.json, capture manifests and E/self_review.md.

|Command (from appropriate tree)|BASE|FINAL|Evidence|
|---|---|---|---|
|dl 600 node --test --test-concurrency=1 tests/gfx_gfx2fixc_bloom.test.mjs|exit1: 1 pass, 4 semantic assertion failures, 0 skip|exit0: 5 pass, 0 fail/skip|base-semantic-red-plain.log; final-semantic-green-plain.log|
|dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_gfx2fixc_bloom.test.mjs|exit1: same semantic red|exit0: 5 pass, 0 fail/skip|base-semantic-red-preload.log; final-semantic-green-preload.log|
|dl 900 node tools/diag.mjs --port <owned ephemeral> --quality full|not required|exit0|diag-full.log, run-diag.mjs|
|dl 900 node tools/diag.mjs --port <owned ephemeral> --quality lite|not required|exit0|diag-lite.log, run-diag.mjs|
|dl 300 node tools/waterbfs.mjs|not required|exit0, 5 destinations|waterbfs.log|
|dl 300 node tools/ci_brand_grep.mjs|not required|exit0, 0 hits|brand.log|

Tests self-load tests/net/register.mjs as their first statement, then dynamically import repository modules. They exercise bounded .5 RGB sources with known rectangular footprints; 137×83, 83×137 and 202×111 targets; unchanged strengths .15/.35/.6/1; blur radii 0/.5/1; point footprint at target edges; dark and zero-strength frames; finite linear output; exact inverse sizes/viewports; exposure applied once at .5/1/4; production install, reinstall, draw failure state restoration and same-size context restore. Early setup failures (MIME/fixture initialization/context-resize debug attempts) are retained but are not the named BASE-red evidence.

Chronology: the job started at 21:50:49 UTC. Despite its filename, E/red-setup3.log is a valid semantic red at 22:12:10 UTC, with a four-test revision reporting 1 pass, 3 assertion failures and 0 skips; the named composition assertion records the same 6.685671 energy ratio at strength .15. The final runtime edit has mtime 22:18:05 UTC. The completed five-test canonical BASE replays start at 22:34:43 UTC, followed by final green. E/validation-timeline.json retains log hashes and filesystem timestamps, with their limitations; the later completed-test replays are not presented as preceding the correction.

An independent E-only audit of the saved GPU scene readback verifies the 137×83 source exactly: the 42×24 rectangle [47,29,89,53] contains 1,008 pixels of linear RGB (.5,.5,.5), and every other RGB sample is zero on both BASE and FINAL. dl30 node E/verify-source-footprint.mjs exits0 (E/source-footprint.json). This checks the physical input behind the energy comparison.

Full-world dynres requests .5/.75/1: T3 correctly clamps .5 to unchanged floor .75 (960×540 internal, 1280×720 output), then .75/1; T1 supports all three (292×633, 438×949, 585×1266 internal, 585×1266 output). Recorded stages are finite and GL error 0. Non-square resize passes in the isolated composed regression. Earlier labels final-dynres-pc/final-dynres-restore-phone did not run their intended extra handlers and are invalid for those claims; the *2 labels and BASE replay are the actual evidence.

E/captures/final-viewport-transition-{pc,phone}/manifest.json and E/viewport-transition-summary.json record full-world resize and day/night boundary probes. T3 targets resize 1280×720→720×1280→1280×720; T1 CSS viewports resize 390×844→844×390→390×844, with internal/output targets 585×1266→1266×585→585×1266. All recorded HDR stages are finite, inverse texels/UV scale match the new targets, and GL errors are zero. The golden camera retains its original aspect during the changed viewport, so this verifies post sizing while visual resize acceptance remains open.

Both profiles render 45 sequential hour settings: 17.8→18.2 and 5.8→6.2 in .02-hour steps, plus 23.9/0/.1. Each step waits for two actual rendered frames and retains its unmodified native PNG, readback hour, exposure, bloom and GL state. Exposure stays 4; authored T3 bloom strength varies .373892→.57625; T1 retains its unchanged bloom-off policy. Both commands exit0 with no page/GL errors. This sampled boundary sweep does not certify a fully settled continuous world transition; existing street readiness and scene temporal gates remain open.

## Temporal gate

Threshold: mean absolute RGB difference <=0.5 sRGB byte within each fixed sky and bloom region, between each pair of three consecutive full-colour frames >=100 ms apart. E/image-analysis.json records boxes, frame paths, intervals and each pair. There are 44 FINAL region rows and 30 matched BASE region rows, plus 4 BASE stage-probe region rows. FINAL fails 3 region rows: T3 C1/variant/high sky 10.751107 and bloom 22.666495, T3 C2/variant/high bloom 2.225364. BASE C1 high already fails at 13.537279/15.767826; the C2 stage diagnostic also fails. All 22 FINAL T1 region rows pass this numeric threshold, with readiness still open.

E/temporal-gate.mjs makes named assertions against every captured region; dl 30 node E/temporal-gate.mjs base and final both exit1, preserving the BASE-red temporal witness and the unresolved FINAL failure. This E-only evidence gate is deliberately not committed as a passing regression. Three frames for every required C1/C2/C5/C6 T3/T1 row remain in E/captures/*temporal*/. The detailed table follows.

## Strict OFF parity

E/off-parity.json compares BASE A/A and BASE/FINAL for C5/main/walk and C2/variant/walk at T3 and T1, identical browser/assets/scene/RNG/visual pins, no mask/tolerance and no retry-to-green. Every valid comparison has exactly 0 differing RGBA pixels and no new request paths. BASE A/A allocation descriptors match; geometry payload digests differ even A/A and PC shader digests differ even A/A. The recorded shader digest includes program cache keys, and these OFF rows do not retain a separate raw linked-GLSL source digest. Those differences therefore do not establish a GLSL source regression; strict shader identity remains unproven. BASE/FINAL texture allocation digests differ too. Therefore strict OFF parity FAILS; zero pixel deltas do not waive byte-identity requirements. Initial base-off-a-phone/base-off-b-phone runs incorrectly assumed a composer and are invalid; the native-direct labels are the recorded valid phone replays.

## Allocation and timing interpretation

E/budgets-live.json and final-census-live-{T0,T1,T2M,T2,T3}-audit manifests retain an explicit WebGL allocation ledger from boot, unique object identity, all mip/layer/format storage, MSAA renderbuffers, RTs and geometry buffers. The census uses perfstatic=0, golden.dynamicsVisible(true), pause(false), eight actual rendered frames before counting, and native provider clocks. The original standard golden captures hide actors for image determinism; those separate counts/timings remain in E/budgets.json and final-census-{T0,T1,T2M,T2,T3}-audit. Production feature/LOD settings are unchanged. Shared allocations are counted once. Raw GL_R32UI (0x8236) descriptors initially lacked a byte interpreter; the derived ledger explicitly adds width×height×layers×4 for those descriptors, retaining corrections and raw manifests. No unknown allocation remains in the derived rows. Initialized zero memory fields from stats are not used as measurements.

The correction adds 0 draws, 0 shader programs, 0 texture/RT/geometry bytes. BUDGET and SHARES remain byte-identical, including post_ui=.05 where shares exist. Post draws and triangles fit all applicable unchanged shares: 2/2/3/20/20 calls and triangles. Live post CPU p95 is .1/.1/.2/.2/.2 ms for T0/T1/T2M/T2/T3; unchanged T1/T2M/T2/T3 shares are .25/.2/.225/.2 ms. The original static T2/T3 samples are .3 ms, and live T3 is .2000000477 ms before display rounding. Neither series is the paired render-side A/B delta required to certify CPU allocation. These samples are advisory under APPROACH/shared-host conditions. Actual WebGL2 non-disjoint hardware timer samples exist in all census rows; no GPU time is inferred from FPS or replaced with zero. Measured 0 CPU p50 values reflect the browser's roughly .1 ms timer granularity and are not missing hardware samples.

Live whole-profile memory overruns remain OPEN at all five profiles; total calls exceed T0/T1, main calls exceed T1/T2M, and total triangles exceed T0. All internal targets fit unchanged maxRenderMP limits: .329160/.740610/1.316640/.921600/.921600 MP for T0/T1/T2M/T2/T3. The static shadow-refresh samples additionally exceed total calls/triangles at T2/T3. Every shadow draw executed in the audited frame is counted; cached/refresh variation is retained rather than extrapolating one frame to every frame. Both ledgers retain the exact allocation limits and other-owner/readiness gaps. There is no inherited-overage waiver or claim of whole-profile certification. GFX2FIX owns that integrated decision.

## Explicit GPU census

Mode: live dynamics visible, perfstatic=0. Live census restores the standard golden actor visibility and simulation; production feature and LOD settings remain unchanged. All shadow draws are included.

|Profile|tier|GPU|scale / render MP|main/shadow/post calls|main/shadow/post triangles|texture bytes|RT bytes|geometry bytes|total MiB / limit|post calls / allocation|
|---|---:|---|---:|---|---|---:|---:|---:|---:|---|
|T0|1|M5 Ultra / Metal|1 / 0.329|185/0/2|660755/0/2|290415493|15163412|196978215|479.276 / 200|2 / n/a|
|T1|1|M5 Ultra / Metal|1 / 0.741|181/0/2|649218/0/2|261882533|26086788|173757884|440.337 / 300|2 / 9|
|T2M|1|M5 Ultra / Metal|1 / 1.317|184/0/3|683838/0/3|287214409|67507668|181189436|511.085 / 450|3 / 13|
|T2|3|M5 Ultra / Metal|1 / 0.922|291/95/20|2001421/231159/20|910885901|195566292|341047919|1380.444 / 1024|20 / 25|
|T3|3|M5 Ultra / Metal|1 / 0.922|292/93/20|2026265/230979/20|955339741|284517332|393114916|1557.323 / 1536|20 / 32.5|

Static golden shadow-refresh control (actors hidden by standard golden hook; retained separately, not used as live-world counts):

|Profile / tier / GPU / scale / render MP|main/shadow/post calls|main/shadow/post triangles|total MiB|
|---|---|---|---:|
|T0 / 1 / M5 Ultra Metal / 1 / 0.329|176/0/2|627258/0/2|483.513|
|T1 / 1 / M5 Ultra Metal / 1 / 0.741|171/0/2|613381/0/2|444.125|
|T2M / 1 / M5 Ultra Metal / 1 / 1.317|174/0/3|648193/0/3|516.545|
|T2 / 3 / M5 Ultra Metal / 1 / 0.922|253/304/20|1907009/46143851/20|1379.490|
|T3 / 3 / M5 Ultra Metal / 1 / 0.922|256/577/20|1935613/69524665/20|1508.672|

## Native real-clock samples (ms, advisory)

|Profile|tier|GPU|scale|frames|frame p50/p95|CPU frame p50/p95|hardware GPU p50/p95|post CPU p50/p95 / share limit|
|---|---:|---|---:|---:|---|---|---|---|
|T0|1|M5 Ultra / Metal|1|59|49.900/50.100|20.500/23.600|0.727/0.953|0.000/0.100 / n/a|
|T1|1|M5 Ultra / Metal|1|57|50.000/50.100|23.700/25.700|1.146/1.979|0.000/0.100 / 0.25|
|T2M|1|M5 Ultra / Metal|1|55|50.000/50.100|25.200/28.800|1.895/7.061|0.100/0.200 / 0.2|
|T2|3|M5 Ultra / Metal|1|43|66.600/66.700|38.400/42.700|6.904/21.729|0.200/0.200 / 0.225|
|T3|3|M5 Ultra / Metal|1|43|66.600/66.800|38.100/43.000|7.234/37.920|0.200/0.200 / 0.2|

## Temporal samples

Three full-colour frames per row, RGB MAD limit 0.5 byte; reported values are the larger of consecutive-pair MADs. Intervals are native real time. Images remain in each capture directory.

|Profile / GPU / scale|scene / condition / camera|sky MAD|bloom-region MAD|minimum interval ms|street readiness|
|---|---|---:|---:|---:|---|
|BASE T3 / Metal / 1|C5/main/walk|0.000|0.000|199.300|FAILED|
|BASE T3 / Metal / 1|C5/variant/walk|0.000|0.000|197.300|FAILED|
|BASE T3 / Metal / 1|C1/main/walk|0.000|0.000|191.500|FAILED|
|BASE T3 / Metal / 1|C1/main/high|0.038|0.020|203.600|FAILED|
|BASE T3 / Metal / 1|C1/variant/walk|0.000|0.000|198.100|FAILED|
|BASE T3 / Metal / 1|C1/variant/high|13.537|15.768|203.000|FAILED|
|BASE T3 / Metal / 1|C2/main/walk|0.000|0.000|216.000|FAILED|
|BASE T3 / Metal / 1|C2/main/high|0.000|0.000|210.000|FAILED|
|BASE T3 / Metal / 1|C2/variant/walk|0.000|0.000|193.200|FAILED|
|BASE T3 / Metal / 1|C2/variant/high|0.000|0.000|223.800|FAILED|
|BASE T3 / Metal / 1|C6/variant/high|0.000|0.000|193.100|FAILED|
|BASE T1 / Metal / 1|C1/variant/walk|0.000|0.000|171.200|FAILED|
|BASE T1 / Metal / 1|C2/variant/walk|0.000|0.000|176.100|FAILED|
|BASE T1 / Metal / 1|C5/main/walk|0.000|0.000|178.700|FAILED|
|BASE T1 / Metal / 1|C6/variant/high|0.000|0.000|175.900|FAILED|
|FINAL T3 / Metal / 1|C5/main/walk|0.000|0.000|196.900|FAILED|
|FINAL T3 / Metal / 1|C5/variant/walk|0.000|0.000|202.900|FAILED|
|FINAL T3 / Metal / 1|C1/main/walk|0.000|0.000|183.000|FAILED|
|FINAL T3 / Metal / 1|C1/main/high|0.000|0.000|198.600|FAILED|
|FINAL T3 / Metal / 1|C1/variant/walk|0.000|0.000|188.800|FAILED|
|FINAL T3 / Metal / 1|C1/variant/high|10.751|22.666|204.100|FAILED|
|FINAL T3 / Metal / 1|C2/main/walk|0.000|0.000|194.800|FAILED|
|FINAL T3 / Metal / 1|C2/main/high|0.000|0.000|198.800|FAILED|
|FINAL T3 / Metal / 1|C2/variant/walk|0.000|0.000|202.700|FAILED|
|FINAL T3 / Metal / 1|C2/variant/high|0.044|2.225|204.500|FAILED|
|FINAL T3 / Metal / 1|C6/variant/high|0.000|0.000|191.100|FAILED|
|FINAL T1 / Metal / 1|C5/main/walk|0.000|0.000|176.900|FAILED|
|FINAL T1 / Metal / 1|C5/variant/walk|0.000|0.000|177.900|FAILED|
|FINAL T1 / Metal / 1|C1/main/walk|0.000|0.000|173.200|FAILED|
|FINAL T1 / Metal / 1|C1/main/high|0.000|0.000|179.800|FAILED|
|FINAL T1 / Metal / 1|C1/variant/walk|0.000|0.000|171.900|FAILED|
|FINAL T1 / Metal / 1|C1/variant/high|0.000|0.000|179.000|FAILED|
|FINAL T1 / Metal / 1|C2/main/walk|0.000|0.000|179.900|FAILED|
|FINAL T1 / Metal / 1|C2/main/high|0.000|0.000|180.300|FAILED|
|FINAL T1 / Metal / 1|C2/variant/walk|0.000|0.000|177.700|FAILED|
|FINAL T1 / Metal / 1|C2/variant/high|0.000|0.000|178.500|FAILED|
|FINAL T1 / Metal / 1|C6/variant/high|0.000|0.000|175.800|FAILED|

## Regression selector

SELECTOR is the attached primer/test_select.mjs. The original changed-file selection escalates FULL because tests/fixtures/gfx2fixc/native.mjs reaches 65 tests (>40). SELECTOR_FULL_SKIPPED: the task explicitly forbids the full suite. The initial --run was stopped while still queued, before any tests ran; no full suite was executed. E/selector-fallback.json preserves the original 448 impacted tests and rationale, exactly equal to selectedBeforeFull. The selector's supported --files-from E/impacted-tests.txt run conservatively selects 483/1837, full=no, retaining additional transitive tests.

Actual command:

```sh
dl 5400 node /Users/macstudio/hp-world-work/macq/jobs/GFX2FIXc/incoming/inputs/box-attach/primer/test_select.mjs --base fcef17a81737113837ffee18dbef25f193bde3a8 --files-from /Users/macstudio/hp-world-work/jobs-out/GFX2FIXc/impacted-tests.txt --run --no-cache --concurrency 1
```

Literal selector results:

```text
Original (partial server group; exit124):
TEST_SELECT pass=2640 fail=24 files=483 ms=4198540 skip=23

Continuation (exit1):
TEST_SELECT pass=2038 fail=6 files=173 ms=2475730 skip=12
```

The original 5,400-second bound expired while server/test/nx176_jobs_limits.test.js was in progress. Its printed totals cover completed groups and an interrupted server group; they are partial and not a complete 483-file result. The 386-file completed prefix consists of the four earlier groups plus 147 server files through nx172_goals.test.js. The interrupted NX176 file is a deadline interruption, not a semantic BASE comparison.

The supported continuation command is:

```sh
dl 5400 node /Users/macstudio/hp-world-work/macq/jobs/GFX2FIXc/incoming/inputs/box-attach/primer/test_select.mjs --base fcef17a81737113837ffee18dbef25f193bde3a8 --files-from /Users/macstudio/hp-world-work/jobs-out/GFX2FIXc/selector-continuation-tests.txt --run --no-cache --concurrency 1
```

Its input contains the interrupted file and all 96 later server files. The selector conservatively selects 174 files, full=false, all within the original selection. E/selector-coverage.json records union=483, missing=0, extra=0, all 448 original impacted files preserved, and continuationFinished=true. The continuation's existing Darwin quarantine line for fix2fu_watchdog is retained; that overlapping file was already in the completed original prefix. Pass/fail counts are not added across the overlapping runs.

The Mac-wide slot wait reached TEST_SELECT_WAIT_OVERFLOW after 20 minutes and the run proceeded, as specified. Waiting is not a failure. The new native GPU regression runs headless under gpulock. Existing selected NX125/NX142 files contain optional browser-capture CLIs; their selected default Node test entrypoints pass, and the optional capture modes were not invoked. No selected browser-driven path was refused. E/selected-browser-modes.json records that distinction; E/selector-run-manifest.json retains all 483 selected files/rationales with full=false. Selector environment skips are retained verbatim in its log.

HEAD-dependent BASE replays use E-only Git metadata pointing HEAD to the pinned base, with read-only object alternates and no remote; source files remain intact (base-git-control.log). Exact-name BASE replays retain the same failures: NX20 g5b arm64 floating-point difference -0.7253087079993067 versus -0.7253087079993069 (base-replay-nx20.log); four NX86 supervisor assertions lack macOS prctl (base-replay-nx86.log); I1e smoke timeout cleans a real detached grandchild before returning fails ENOENT scandir /proc (base-replay-i1e.log); both NX07 target acceptance assertions refuse the Linux-only NX75 supervisor (base-replay-nx07.log); four NX75 lifecycle assertions reproduce their Linux-host/startup failures (base-replay-nx75.log). These are base/env, not new product regressions. Every exact command/name/exit is in E/self_review.md. I1e left its own fixtures alive after the /proc error; ancestry to this session's dl and cwd were verified before leaf-first cleanup, recorded in selector-owned-fixture-cleanup.json, selector-continuation-fixture-cleanup.json and base-replay-i1e-cleanup.json. The continuation cleanup first aborted before any signal because the existing test had removed child.pid; its subsequent bounded E/continuation-cleanup.py verified the exact recorded PIDs, full parent topology and cwd again. No unrelated process was signalled.

Additional inherited assertions also reproduce by exact name on intact BASE: pages HEAD-plan and GLB-part-plan refusal from the same 29 source-text findings; its stubbed deploy dry-run exits1 before expected2 for that same refusal (base-replay-{build-pages,glb-parts}.log). RGCLEAN3c expects36 findings but sees29; RGCLEAN3d expects already-resolved siblings and a baseline file absent from historical c189e81 (base-replay-{rgclean3c,rgclean3d}.log). NHAKEN2G T3 sees296978 versus298930 triangles and T1 sees128834 versus129970 (base-replay-nhaken2g.log). Both F2 slot fixtures fail under the inherited job label GFX2FIXc instead of job=-, including the resulting null slot parse (base-replay-tsport.log). These source/oracle and host-job failures are recorded separately from Linux-only environment failures. They are not new GFX2FIXc failures and are never the sole NO-GO reason. E/selected-base-parity.json retains every failed name and replay command.

Server exact-name BASE replays also fail identically: I1a durable reopen uses absent /work/i1a-restart-XXXXXX (base-replay-i1a-economy.log); I1e rejected-options cleanup reads Linux /proc/self/task/<pid>/children (base-replay-i1e-internal.log). Both are base/env ENOENT failures. The task does not create Linux root paths or change those existing assertions.

NX140's injected-throw and injected-rejection cases both fail minimizedReplay.verified at assertions18/33 on candidate and BASE; their minimization attempts exceed the host RSS ceiling. The seeded valid-sequence case fails child-rss-ceiling/resource-baseline at assertion44 on both. E/nx140-env-evidence.json retains sanitized resource/fault/cleanup records. The first BASE attempt lacked its server/node_modules link and produced ERR_MODULE_NOT_FOUND; it is preserved in base-replay-nx140-setup-invalid.log and excluded from semantic parity. E/base-dependency-link.json records restoration of the same preinstalled candidate dependencies, with no installation or source edits; the subsequent exact-name replay in base-replay-nx140.log is the valid comparison.

## Contracts and scope review

Required exports parseGfx2, installMaterialPatches and BUDGET are present. GFX2FIXaFU reviewed merge 024d04497 is an ancestor of the pinned base; its material/vegetation correction remains byte-identical. A literal NOIBO_MERGED GFX2FIXa... receipt was not found in authorized inputs, so REQUIRES_LOG is unverified. No PASS receipt is fabricated.

The source change does not touch the other five allowed runtime files, street/sky/fog/daynight/generated look data, vendor bloom, material/assets/palette pins, budgets/flags/profile, main/world/LM/photo/NQ/traffic/release, existing tests/goldens, KNOWLEDGE, queues/dependencies/logs or text-classifier tools. Activities, Board v1 and fishing/kite remain on the existing paths. No new product content/player text sink exists. E-only controls isolate passes solely for diagnosis and preserve raw first-bad states.

Final checks and SHA256 evidence inventory are recorded in E/self_review.md and E/evidence-sha256.json. E/part.json uses hp.gfx2fix-part/1 and records implementationCommit, assets, source hashes, red/green, crops, OFF parity, budgets, timing and unresolved owners. Raw images are never retouched; native crops only extract pixels, and 2x crops use nearest-neighbour.

## Test oracles updated

None. No existing assertion was changed or weakened.

## Incidental

None. All tracked and untracked deliverable paths are in WRITE_SET.

## Remaining owner gates

- GFX2FIXd: source correction for street-wire bands at wire_material.js:6,68-79.
- GFX2FIX integrated scene/light review: residual C5 facade wash and pre-post temporal instability; exact temporal emitter/provider owner still unresolved.
- Kits/GSAMP + citygen: fallback legacyBuffers/context-restore failure outside WRITE_SET.
- GFX2FIX integration/measurement owners: strict OFF shader/geometry/resource identity, unsettled full-flag rows, visual resize and fully settled day/night acceptance, CPU-share evidence and whole-profile allocations.
- Orchestrator: verify the required merge receipt. This job never closes final Gate B.

STATUS: NO-GO: bloom composition fixed; GFX2FIXd wire bands, residual glare, temporal instability, full-world context restore and strict OFF/resource acceptance remain open.
