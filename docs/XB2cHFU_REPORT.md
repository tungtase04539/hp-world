# XB2cHFU — sign luminance, worker/cache health, OFF identity noise

Date: 2026-11-08. Baseline is the supplied one-commit noibo snapshot containing XB2cH. Preconditions are file contents: P1=2 matching lines, P2=1, P3=2 / exactly one `kitsState` export; all pass. No ancestry gate was used. Raw captures, failed attempts, commands and summaries are under `/work/evidence/xb2chfu/`.

This follow-up keeps `prepareKits(ctx)`, the existing `kitsState()` keys, Activities and chess Board API v1. Worker diagnostics are additive. `js/mapdata.js`, assets, `ASSETS_SHA`, package files, D3-K gains/radii/budgets and the packet ABI `xb2ch-1` are unchanged. `protected-files.json` records the content checks. No packages were installed and nothing was pushed.

## XB2cHFUFU execution (2026-11-08)

P1–P4 pass by file contents (`preconditions.json`). This box has lite assets, Chromium and playwright-core; server dependencies are supplied, root node_modules is absent. Prior evidence directories and the r2/r3 captures are absent from this container, so three complete base-only matrices r4/r5/r6 and two branch matrices will be captured serially. New raw evidence is written incrementally to `/work/evidence/xb2chfufu/`. No browser/test overlaps will be counted as clean repeats.

Small hardening is implemented: the T1 sign hook saves/restores the original shader hooks and invalidates the material on fault/OFF, with an isolated glow uniform. T3 and OFF do not install the gain. Cache diagnostics record runtime-clock open/index/get/touch/put/remove events. The health lane now selects a character, enters solo, streams an initially unloaded LOD0 cell different from the Start cell plus six real world renders, and reloads at the same origin/context. Missing Chromium/playwright produces an explicit ENV skip. These changes are awaiting their serial verification slot. Selector planning (no tests launched) selects 165/1194 files, with no full-suite fallback. All OFF matrices retain the same probe/inspector/golden source hashes; the additional ON/cache diagnostics will be applied only after identity capture.

The following historical results remain labelled until remeasurement; this follow-up will replace each unfinished result and the final status.

## Changes and measurements

T1's streamed legacy sign atlas now applies a **1.2 face-emission multiplier** only while the kit runtime is active. It preserves the atlas text, board colour, alpha/night mask and the live night uniform; daylight remains unaffected because that uniform is zero. D3-K gains stay 0.9 sign / 0.7 front-lit / 0.55, 0.8, 1.1 interior / 0.15 security; the global lighting and all other profiles retain their gains. The material hook stays in `runtime.js`; no packet/geometry ABI change is needed. A regression test fails on the baseline (.35 rather than .42) and passes on the candidate, including unchanged T3/mask/texture checks.

Failed/insufficient attempts are retained: sign-marker-only backing stayed 0.799673×OFF (`night-attempt-t1.json`); a softened T1 curtain reached 0.804274 (`night-curtain-t1.json`); unity curtain reached 0.816874 (`night-curtain-full-t1.json`). Those curtain/material changes were discarded. Read-only ray inspection (`pixel-inspection.json`) identifies the near French-shop card/shell and the legacy atlas face in the right-hand band. The final atlas-face measurement passes all four regions; signsRight reaches **0.8558308197524334**, above the 0.82 target (`night-final-t1.json`, `on-sign-face-t1/`). Measurement uses the original 384×216 C2 night pose at **19:30**, with sRGB decoding and the arithmetic mean of linear Rec.709 luminance. The fixed rectangles are:

| Region | `[x,y,w,h]` | Final T1 ON/OFF | Final T3 ON/OFF |
| --- | --- | --- | --- |
| shopsLeft | `[42,102,130,31]` | 1.2450611504199185 | 1.000328830254346 |
| signsLeft | `[43,67,132,42]` | 1.0610848684572922 | 1.0004550722408232 |
| shopsRight | `[330,82,54,75]` | 1.033627858889164 | 0.9986623821222659 |
| signsRight | `[330,27,54,55]` | 1.083640193054659 | 1.0003816263620575 |

The original 0.799673 result remains a failure; no rounding or ROI changes are used. `xb2ch_compare.mjs` remains strict.

Timed cache/build work now starts after renderer warm-up. Previously activation opened IndexedDB and submitted a speculative worker build while synchronous renderer warm-up could block their completion callbacks beyond their deadlines. Cache and worker deadlines remain **1500 ms / 30000 ms**. The baseline T1 capture reproduces a disabled cache (`kit cache timeout`, 0 hits / 22 misses). Runtime diagnostics now print worker request size, native round-trip/build times, timeout counts and fallback reason instead of leaving the fallback observable only through state.

The old standalone capture creates a new origin and browser context on each invocation, so those runs also cannot demonstrate persistent cache reuse. The new browser health test uses one origin/context and a real page reload, real module workers and IndexedDB, four nearest core buildings and all three LODs. It hashes the returned typed arrays. `worker-cache/health.json` and `worker-cache-summary.json` record:

| Profile | First load hits/misses | Second load hits/misses | Worker timeouts | Cached geometry |
| --- | --- | --- | --- | --- |
| T1 | 0 / 3 | 3 / 0 | 0 / 0 | byte exact |
| T3 | 0 / 3 | 3 / 0 | 0 / 0 | byte exact |

Both loads have zero cache errors and no page/console/HTTP/request errors. This isolated test is separate from full-world rendering. The native-clock full-game reload also passes at the title/Start readiness barrier in both profiles (`world-cache/health.json`): first load 0 hits / 2 misses, second load 1 hit / 1 miss, zero cache errors, worker timeouts or fallbacks. This is a readiness snapshot, not a completed street traversal. Native event-loop gap diagnostics reach 18.783 s at T1 and 31.489 s at T3 on the software renderer; these explain why timed callbacks can lose their budget during rendering and are not GPU performance measurements. A later fixed-camera T1 traversal still records a 1500 ms cache timeout; that limitation is retained explicitly.

The source-level cause of the three GL upload warning types is NPC warm-source ownership: a cancelled/failed core warm-up calls `disposeTemplate`, which closes its ImageBitmaps, but the resolved `warmSources` promise kept those released sources. The later kit warm-up called `warmupVariants` again. Closed images have zero dimensions and detached data, producing `texStorage2D` 1281, `texSubImage2D` 1281 and `generateMipmap` 1282. The cache is now invalidated when its sources are released, so the next owner decodes live sources. Both lifetime regression tests fail against the unchanged baseline source and pass on the candidate. The baseline T3 audit records exactly 18 upload errors: six per API, with zero-dimension texture storage and closed ImageBitmap inputs (`baseline-gl-audit.json`, `on-base-t3-audit/result.json`). The final candidate T1 audit records zero GL errors (`on-sign-face-t1/result.json`); its worker has 18 requests, zero timeouts, no fallback, last worker build 2987.2 ms and last round trip 8110.4 ms. These durations describe the box only. The probe now logs every failed request and response >=400 with full URL/status/resource type. Baseline T1/T3 and candidate T1 record zero HTTP >=400 responses and zero non-aborted resource failures; the raw `requestfailed` rows retain their full URLs for aborted NPC/landmark/audio fetches (`http-capture-initial.json`). Both native-clock reload profiles have empty HTTP-error and request-failure lists. The two earlier GPU-host 404 URLs were not supplied and do not reproduce here; their exact identity remains unverified, so no host-404 fix is claimed.

The first two new base captures agree at C4_night pixel(91,107): `[232,200,128,255]`, with the entire C4 PNG exact (`base-r4-r5-c4-early.json`). The third clean base capture r6 now reproduces a difference at the identical pixel: `[230,198,124,255]`, against r4/r5 `[232,200,128,255]`. Its entire image differs by exactly one pixel, RGB deltas `[2,2,4]`, alpha exact (`base-c4-three-repeats.json`). This supersedes the earlier two-run diagnostic: the current renderer variance is wider than the historical one blue LSB, and strict failure will be retained. An explicit, default-OFF named CLI renderer-noise rule will be calibrated only to these baseline observations; all counts and other pixels remain exact.

Full r4–r5 strict comparison passes: **16/16 PNG exact, all 128 frame draw/triangle counts exact, behavior/camera/environment/protocol/renderer exact** (`base-r4-r5-strict.json`).

Full r4–r6 comparison retains the strict failure: 15/16 PNG exact, only C4_night differs as above; all 128 draw/triangle samples, behavior, camera, environment and protocol are exact. The explicit `--allow-swiftshader-c4-noise` run passes, prints its rule and channel envelope, and keeps `identical:false` for the affected PNG (`base-r4-r6-{strict,noise-rule}.json`). No image is edited.

Full base r6–branch r1 comparison: **15/16 strict PNG exact**, sole C4_night difference at(91,107), branch RGBA `[231,198,126,255]`; all 128 counts, behavior/camera/environment/protocol/renderer exact. The independently calibrated named noise rule passes without widening its envelope (`base-r6-branch-r1-{strict,noise-rule}.json`).

## XB2cHFUFU clean serial matrices

Every row below is a new full capture in this box. They run serially with no other browser/test active; HTTP errors refer to response status >=400.

| Capture | Views | Functional pass | HTTP error URLs | Evidence |
| --- | ---: | --- | ---: | --- |
| off-base-t3-r4 | 16 | true | 0 | `off-base-t3-r4/result.json` |
| off-base-t3-r5 | 16 | true | 0 | `off-base-t3-r5/result.json` |
| off-base-t3-r6 | 16 | true | 0 | `off-base-t3-r6/result.json` |
| off-branch-t3-r1 | 16 | true | 0 | `off-branch-t3-r1/result.json` |

## T3 OFF repeat policy

The required full 16-view matrices use no `gfx2` parameter, seed 314159, the same atomic-camera protocol, frozen day/night/environment, six stable completed renders and eight recorded real frames per view. Draw calls/triangles, camera, environment and behavior remain exact requirements. No tolerance was added to `xb2ch_compare.mjs`.

Two clean baseline matrices (`off-base-t3-r2`, `off-base-t3-r3`) are complete and functional pass. Their strict comparison is 16/16 PNG exact with all count/camera/environment/behavior gates exact (`off-base-r2-r3-strict.json`). The third baseline matrix and two candidate matrices are pending. `off-base-t3-r1` is retained as an excluded diagnostic: a misplaced Node test option accidentally launched the small browser health test concurrently for about ten seconds near C7/C8. That run is not counted toward the three clean baseline repeats; it is replaced in full. The affected test passed, but this execution error is not hidden.

A renderer-noise rule will be justified here only if the clean baseline-only repeats reproduce the one-LSB variation. Until then the strict PNG gate remains open.

## Tests

The initial focused kit/cache/worker tests pass 21/21; hook/import guard tests pass 29/29. The additional non-browser selection passes 96 with 5 explicit environment/asset skips and zero failures. New warm-source tests pass 2/2 and fail 2/2 on baseline. The cache-order assertion also fails on baseline. A later material/card/runtime/lifetime selection passes 50 with one existing explicit street-browser skip and zero failures (`curtain-focused.log`). The final runtime/lifetime selection passes 16/16 with zero skips/TODO (`final-runtime-lifetime.log`). Final focused/selector results are pending.

Required selector command:

```sh
node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb2c_*.test.mjs tests/gfx_xb2a_provides.test.mjs tests/gfx_xb3_static.test.mjs
```

Baseline-owned groups permitted by the task are E3c1, G3c, X0a static targets, X0aF, E10, D5, G9, G17b and `world_v2_http`. Actual selected failures and their unchanged-source/baseline evidence will be listed after the final selector run. `waterbfs.log` passes 5/5. No GPU timing conclusions are drawn from any box duration.

## Gate B — exact reviewer checklist on a real GPU

**All box images are SwiftShader with lite assets. They are functional/measurement evidence and are not visual sign-off. The following checklist is unrun and makes no hardware code claim.**

1. Use a host checkout with the pinned FULL and LITE assets and the normal hardware Chrome. Run every browser through `gpulock`; keep one browser active for each paired lane. Record Chrome version, actual `__hp.gpu`, `__hp.tier`, `__hp.gfx.profile`, viewport, context DPR, renderer DPR and drawing-buffer size. Require hardware ANGLE/D3D11; reject SwiftShader, llvmpipe, WARP and other software adapters. Do not use box MSAA/lite substitutions.
2. Capture **1280×720 DPR1** (T3) and **390×844 DPR3** (touch, T1). On each device capture the same camera on a busy core shopping street at **10:00** and **21:00**, clear weather/date pinned, both URL-without-`gfx2` OFF and `?gfx2=kits` ON. Keep quality/profile, camera, exposure and all lighting budgets identical within each pair. Save actual URLs and native PNGs. The measured C2 box eye is `[0,3.6,202]`, yaw `0.9`, pitch `0`, FOV `62`; the reviewer may choose another street but must save and reuse its exact pose across the pair.
3. Let normal streaming finish while traversing that street, then require **at least ten resident LOD0 cells** on the ON run (`__hp.gfx.kits.cells.lod0 >= 10`). Save the full `kitsState()` snapshot and resident cell/building list at each capture. If the lane cannot reach ten under unchanged budgets, record the coverage gate as failed; a spawn-only capture does not satisfy it.
4. Before world/kit shader creation, instrument `WebGL2RenderingContext.linkProgram` on the QA page. After each real link read `getProgramParameter(program, LINK_STATUS)`, `getProgramInfoLog`, active attributes and their actual locations. Count matrix columns and attribute-array elements: `mat4 instanceMatrix` consumes four locations, `mat3` three; include instancing, skinning and any Three defaults. Require all links true, no Shader Error, and **every occupied location < 16 / at most 16 locations**, even on hardware advertising more. An attribute-name count or SwiftShader link is insufficient. Save the raw program/attribute rows and kit `programDiagnostics`; require zero program/legacy fallbacks.
5. At night inspect readable sign faces, the four shop/sign bands, shop interiors, closing/security-light states, front-lit/backlit/LED balance, and sign-to-facade alignment. Check both sidewalk directions and LOD0→LOD1 transitions for flashes, holes, double signs and abrupt brightness changes. In daylight inspect facade colour/material response, silhouettes, depth/shadows, text/awning placement and phone readability. Record a separate reviewer decision for every device/time/ON–OFF pair; luminance/count gates alone do not approve the look.
6. Capture `requestfailed` and every `response.status >= 400` with full URL/status/resource type, plus page/console/GL errors. Specifically audit the two earlier host-only console 404s: identify their URLs and whether they are optional; do not silently ignore an unspecified 404. Reload the same profile/origin twice, save cache hits/errors and worker timeout diagnostics, and require second-load hits > 0 and zero worker timeouts. This is not a claim that the older browser-cache ≥90% or context-restore gates have been met.

For the link audit, report both the number of occupied locations and their highest index. At each successful link, use `getActiveAttrib`, `getAttribLocation`, the attribute's array `size`, and matrix column count; collect `location + element * columns + column` for every element/column. A successful link whose names fit in sixteen entries can still violate the location rule. Keep the hardware link log and the exact renderer string alongside the visual decisions.

The existing hardware capture entry point can acquire the lock and requested sizes (create an external views JSON with the saved street pose and the two numeric time fractions `0.4166666666666667` and `0.875`):

```sh
node tools/qa/gpulock.mjs run -- node tools/qa/gfx/xb9_boot.mjs --gpu --root . --tier 3 --flag gfx2=kits --width 1280 --height 720 --dpr 1 --views ../xb2chfu-gpu/views.json --limit 2 --out ../xb2chfu-gpu/pc-on
node tools/qa/gpulock.mjs run -- node tools/qa/gfx/xb9_boot.mjs --gpu --phone --root . --tier 1 --flag gfx2=kits --width 390 --height 844 --dpr 3 --views ../xb2chfu-gpu/views.json --limit 2 --out ../xb2chfu-gpu/phone-on
```

Repeat each with `--flag ""` and distinct `pc-off` / `phone-off` output directories. The existing capture entry point alone does not assert ten-cell residency, install the link audit, record every full failed URL, or perform a persistent-context reload; the reviewer must supply those observations before approving Gate B. Reject any nonempty `assetFallbacks` list on the hardware lane that is meant to use full assets. Require the reported renderer DPR to equal the requested 1/3 and save the actual buffer size; a requested mobile context DPR3 by itself is insufficient if renderer policy caps it.


## XB2cHFU3 host measurement (2026-11-11)

Job base: `86e74a258e4a892d9d9659740310d4393d950f3c`; own worktree `fix/XB2cHFU3`. Started 09:29:16 UTC. Evidence root: `C:/Users/Admin/hp-world-work/jobs-out/XB2cHFU3/`. Disk before exports: 154349240320 bytes free (>15 GB). Node v24.15.0; Chrome stable 157.0.8103.39; pinned assets SHA `0120be106238e95d8db230ce960061a1defa15ec`. Both lite and FULL trees exported locally with git archive, zero download. Playwright found locally under `perf-reld-out/deps/node_modules/playwright-core`; its file URL is supplied through PW_PATH and tools/qa/pw.mjs. See `setup.json` and `assets{,-full}-export.log`.

The untouched-tree focused command completed with failures; raw names and native Windows diagnostics are retained in `focused-base.log` (exit 1), including pre-existing URL-path handling producing C:\C:\ paths. Browser health ENV skips in this initial reference are not accepted as item-3 evidence; its configured run follows in phase 3.


Host night-t3-off: command exit nonzero; phase boot; capture pass=false; renderer=not yet reported; HTTP >=400 URLs=[]; evidence `night-t3-off/result.json`, `night-t3-off.log`.


Host night-t3-on: command exit nonzero; phase boot; capture pass=false; renderer=not yet reported; HTTP >=400 URLs=[]; evidence `night-t3-on/result.json`, `night-t3-on.log`.


Environment attempt 1 stopped before browser launch: the borrowed Playwright installation lacked lib/utilsBundleImpl/index.js (both T3 probe results retain the error). Comparator had no C2_night input and did not produce a ratio. Preserved as `environment-attempt-1-*`. Recovered Playwright 1.48.2 by packing its exact tarball URL from the existing npm cache with `--offline --ignore-scripts` into the evidence root, then extracting locally; chromium import passed (`playwright-offline-tar.log`, `playwright-import-check.log`). No dependency source or probe was edited and no download occurred.


Host night-t3-off: command exit 0; phase complete; capture pass=true; renderer=ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11); HTTP >=400 URLs=[]; evidence `night-t3-off/result.json`, `night-t3-off.log`.


Host night-t3-on: command exit nonzero; phase complete; capture pass=false; renderer=ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11); HTTP >=400 URLs=[]; evidence `night-t3-on/result.json`, `night-t3-on.log`.


Host T3 night comparator: pass=false; camera=true; environment=true; unrounded ON/OFF shopsLeft=1.000328830254346 (PASS), signsLeft=1.0004550722408232 (PASS), shopsRight=0.9986623821222659 (PASS), signsRight=1.0003816263620575 (PASS). Evidence `night-t3.json`.


Host night-t1-off: command exit 0; phase complete; capture pass=true; renderer=ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11); HTTP >=400 URLs=[]; evidence `night-t1-off/result.json`, `night-t1-off.log`.


Host night-t1-on: command exit 0; phase complete; capture pass=true; renderer=ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11); HTTP >=400 URLs=[]; evidence `night-t1-on/result.json`, `night-t1-on.log`.


Host T1 night comparator: pass=true; camera=true; environment=true; unrounded ON/OFF shopsLeft=1.2450611504199185 (PASS), signsLeft=1.0610848684572922 (PASS), shopsRight=1.033627858889164 (PASS), signsRight=1.083640193054659 (PASS). Evidence `night-t1.json`.


Gate B T3 OFF: command exit nonzero; complete; evidence `gateb/t3-off/`, `gateb/t3-off.log`.


Gate B initial T3 OFF capture completed on real RTX 4060/D3D11, with context/renderer DPR1 and 1280x720 buffer; one-browser audit PASS, 13 street stills and two reloads recorded. It is FAIL: the first QA-server implementation selected exported model assets before checkout-owned UI assets, producing 35 distinct full 404 URLs (155 responses across navigation). Every URL is preserved in `gateb-initial-404-urls.json` and `gateb/t3-off/result.json`. The server now resolves each exact checkout path first, then the same exact exported path when absent; no assets/full-to-lite substitution. This diagnostic stays failed and will be replaced by a complete final-tool GPU cohort.

Independent reviews found missing-fact/lane-coverage gaps in the new pure checklist validator. Corrections and adversarial fixtures are being completed before final-tool evidence is admitted. Existing capture-completion booleans are not Gate B approval; the final aggregate checklist verdict controls technical acceptance, and appearance remains PENDING-OWNER.


Gate B T3 ON: command exit 0; complete; evidence `gateb/t3-on/`, `gateb/t3-on.log`.


Gate B T1 OFF: command exit 0; complete; evidence `gateb/t1-off/`, `gateb/t1-off.log`.


New Gate B unit tests now pass 26/26 with zero skips (`gateb-unit.log`). The exact job-start noibo archive `86e74a258e4a892d9d9659740310d4393d950f3c` plus only the new test fails with ERR_MODULE_NOT_FOUND, and git confirms the module was absent at that base (`gateb-fails-on-base.json/log`). Final tool and runtime/probe source hashes are frozen in `final-tool-hashes.json`.

Initial FULL phone measurements expose the requested-DPR gate: both contexts report DPR3, but OFF renderer DPR1 gives buffer 390x844 and ON renderer DPR1.5 gives buffer 585x1266. The requested native renderer buffer is 1170x2532. These measurements are FAIL; no production renderer/DPR policy was changed. Initial T3 ON street captures contain only 2 resident LOD0 cells, below ten; real-GPU reloads report first 0 hits / 2 misses, second 1 hit / 1 miss, cache errors 0 and worker timeouts 0/0. Evidence: `gateb/t3-on/result.json`, `gateb/t1-{off,on}/result.json`.


Gate B T1 ON: command exit 0; complete; evidence `gateb/t1-on/`, `gateb/t1-on.log`.


Host final-night-t3-off: command exit 0; phase complete; capture pass=true; renderer=ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11); HTTP >=400 URLs=[]; evidence `final-night-t3-off/result.json`, `final-night-t3-off.log`.


Host final-night-t3-on: command exit 0; phase complete; capture pass=true; renderer=ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11); HTTP >=400 URLs=[]; evidence `final-night-t3-on/result.json`, `final-night-t3-on.log`.


Host T3 night comparator: pass=true; camera=true; environment=true; unrounded ON/OFF shopsLeft=1.000328830254346 (PASS), signsLeft=1.0004550722408232 (PASS), shopsRight=0.9986623821222659 (PASS), signsRight=1.0003816263620575 (PASS). Evidence `final-night-t3.json`.


Host final-night-t1-off: command exit 0; phase complete; capture pass=true; renderer=ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11); HTTP >=400 URLs=[]; evidence `final-night-t1-off/result.json`, `final-night-t1-off.log`.


Host final-night-t1-on: command exit 0; phase complete; capture pass=true; renderer=ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11); HTTP >=400 URLs=[]; evidence `final-night-t1-on/result.json`, `final-night-t1-on.log`.


Host T1 night comparator: pass=true; camera=true; environment=true; unrounded ON/OFF shopsLeft=1.2450611504199185 (PASS), signsLeft=1.0610848684572922 (PASS), shopsRight=1.033627858889164 (PASS), signsRight=1.083640193054659 (PASS). Evidence `final-night-t1.json`.


Gate B T3 OFF: command exit 0; complete; evidence `gateb-final/t3-off/`, `gateb-final/t3-off.log`.


Gate B T3 ON: command exit 0; complete; evidence `gateb-final/t3-on/`, `gateb-final/t3-on.log`.


A2 final real-GPU ROI/gain verification: PASS. Both night comparators and one-browser audits pass; all eight ROI cells are filled without rounding. Separate T3 ON page proof: customProgramCacheKey=shop-sign-stream-v2, uSignGlow=0.35, hasKitSignFaceGain=false; real compiled uniform values [0,0.3499999940395355]. Evidence 2-summary.json, gateb-final/t3-on/t3-sign-face-night.json.


Gate B T1 OFF: command exit 0; complete; evidence `gateb-final/t1-off/`, `gateb-final/t1-off.log`.


Gate B T1 ON: command exit 0; complete; evidence `gateb-final/t1-on/`, `gateb-final/t1-on.log`.


### Final Gate B attribute accounting (2026-11-11)

The native dGPU audit contains 81 observations of the ES built-in `gl_VertexID` (`INT`, size 1, location -1). ES built-in vertex/instance identifiers consume no generic vertex attribute slot ([OpenGL ES 3.0 specification, section 2.12.9.5](https://registry.khronos.org/OpenGL/specs/es/3.0/es_spec_3.0.pdf)). The pure analyzer now recognizes only exact `gl_VertexID`/`gl_InstanceID` metadata; malformed built-ins and user attributes at negative locations still fail. Generic matrix arrays retain `location + element*columns + column`; occupied index 16 still fails. All final links succeed, zero Shader Error/GL errors, highest occupied index 14, maximum occupied count 15: checklist item 4 PASS.

The 28-test regression set passes; its exact final test file fails on untouched job base because the module is absent. Raw captures are unchanged. `builtin-analysis-only-proof.json` proves identical capture and pre-world audit function hashes; `capture-tool-hashes.json` pins the capture version and `final-analysis-tool-hashes.json` pins the corrected analyzer. The pre-correction verdict is retained in `gateb/checklist-before-builtin.json`; corrected evidence is `gateb/checklist.json`. Gate B items 1, 2, 3 and 6 remain FAIL; item 5 remains PENDING-OWNER.


SwiftShader off-base-r1: 16/16 views, capture pass=true, clean process audit=true, exit=0; HTTP errors [], evidence `off-base-r1/result.json`, `off-base-r1-chrome-{before,after}.json`, `off-base-r1-chrome-during.jsonl`.


### OFF r1 isolation correction

The first matrix passed Chrome isolation, but the module-only fails-on-base negative regression completed at 10:36:31.705 UTC during its 10:34:54.143–10:40:18.221 UTC window. The binding follow-up also forbids a concurrent test, so this matrix is diagnostic and is not sufficient as a clean base repeat. No extra browser was launched. One strictly serial base-r1 repeat is required; all original evidence remains. See `matrix-retest-required.json`.


SwiftShader off-base-r2: 16/16 views, capture pass=true, clean process audit=true, exit=0; HTTP errors [], evidence `off-base-r2/result.json`, `off-base-r2-chrome-{before,after}.json`, `off-base-r2-chrome-during.jsonl`.


SwiftShader off-base-r3: 16/16 views, capture pass=true, clean process audit=true, exit=0; HTTP errors [], evidence `off-base-r3/result.json`, `off-base-r3-chrome-{before,after}.json`, `off-base-r3-chrome-during.jsonl`.


SwiftShader off-branch-r1: 16/16 views, capture pass=true, clean process audit=true, exit=0; HTTP errors [], evidence `off-branch-r1/result.json`, `off-branch-r1-chrome-{before,after}.json`, `off-branch-r1-chrome-during.jsonl`.


SwiftShader off-branch-r2: 16/16 views, capture pass=true, clean process audit=true, exit=0; HTTP errors [], evidence `off-branch-r2/result.json`, `off-branch-r2-chrome-{before,after}.json`, `off-branch-r2-chrome-during.jsonl`.


Strict OFF comparison off-base-r1 vs off-base-r2: pass=true; exact PNGs 16/16; counts exact=true; evidence `off-base-r1-vs-off-base-r2-strict.json`.


Strict OFF comparison off-base-r1 vs off-base-r3: pass=true; exact PNGs 16/16; counts exact=true; evidence `off-base-r1-vs-off-base-r3-strict.json`.


Strict OFF comparison off-base-r2 vs off-base-r3: pass=true; exact PNGs 16/16; counts exact=true; evidence `off-base-r2-vs-off-base-r3-strict.json`.


Strict OFF comparison off-base-r1 vs off-branch-r1: pass=true; exact PNGs 16/16; counts exact=true; evidence `off-base-r1-vs-off-branch-r1-strict.json`.


Strict OFF comparison off-base-r2 vs off-branch-r2: pass=true; exact PNGs 16/16; counts exact=true; evidence `off-base-r2-vs-off-branch-r2-strict.json`.


Configured health tests: exit=1; evidence `health-test.log`, `health-tests/health.json`, `health-tests/world/health.json`. ENV skips are failures for this gate.


### Health test failure — exact host evidence

Configured browser tests: 2 PASS, world reload test FAIL. T1 world second load has 7 hits / 3 misses / 0 cache errors / 0 worker timeouts and 3 LOD0 cells. T3 first load has 0 hits / 13 misses / 0 errors/timeouts and 2 LOD0 cells. Its second load never exposes `__hp.renderer`: the unchanged helper wait at line 132 reaches 900000 ms. Failure snapshot has no kits/cache event trace, no GL upload errors and longest page gap 307.59999999962747 ms. The completed first-load T3 trace has max gap 14272.5 ms and slowest cache op 255.1000000005588 ms. This does not reproduce a 1500 ms cache timeout; T3 post-reload health is FAIL / unmeasured. Browser/CIM cleanup is clean. Raw error, HTTP URLs and native clocks remain in `health-tests/world/health.json`; independent CLI is separate. No runtime/cache change or widened deadline.


SwiftShader full-world health: pass=false, exit=1; T1 first={"cells":{"lod0":3,"lod1":1,"lod2":4},"cache":{"hits":0,"misses":9,"bytes":856036,"errors":0},"workerTimeouts":0} second={"cells":{"lod0":2,"lod1":0,"lod2":3},"cache":{"hits":6,"misses":1,"bytes":856036,"errors":0},"workerTimeouts":0}; T3 first={"cells":{"lod0":2,"lod1":0,"lod2":9},"cache":{"hits":0,"misses":13,"bytes":42632582,"errors":0},"workerTimeouts":0} second={}. Evidence `health/health.json`.


Serial base-r1 correction after health: 16/16 views, pass=true, process audit clean=true, exit=0. The original Chrome-clean matrix is excluded because the module-only negative test overlapped it; no other matrix had a concurrent test. One permitted repeat only. Actual capture order is retained, including this late correction.


Strict OFF comparison off-base-r1 vs off-base-r2: pass=true; exact PNGs 16/16; counts exact=true; evidence `off-base-r1-vs-off-base-r2-strict.json`.


Strict OFF comparison off-base-r1 vs off-base-r3: pass=true; exact PNGs 16/16; counts exact=true; evidence `off-base-r1-vs-off-base-r3-strict.json`.


Strict OFF comparison off-base-r2 vs off-base-r3: pass=true; exact PNGs 16/16; counts exact=true; evidence `off-base-r2-vs-off-base-r3-strict.json`.


Strict OFF comparison off-base-r1 vs off-branch-r1: pass=true; exact PNGs 16/16; counts exact=true; evidence `off-base-r1-vs-off-branch-r1-strict.json`.


Strict OFF comparison off-base-r2 vs off-branch-r2: pass=true; exact PNGs 16/16; counts exact=true; evidence `off-base-r2-vs-off-branch-r2-strict.json`.


### Step 4 selector — measured result

Command: `timeout 1800s node C:/Users/Admin/hp-world-work/box-attach/primer/test_select.mjs --base noibo --merge-base --concurrency 1 --run`. Merge-base is exact job-start 86e74a258e4a892d9d9659740310d4393d950f3c; 40/1307 files, full=false. Literal result:

```text
TEST_SELECT pass=326 fail=85 files=40 ms=908517 skip=19
```

Failing file list (named failures are classified after the focused run):

```text
TEST_SELECT_FAILED tests/a1_release_guard.test.mjs
TEST_SELECT_FAILED tests/e10_hermetic_census.test.mjs
TEST_SELECT_FAILED tests/gfx_ktx2.test.mjs
TEST_SELECT_FAILED tests/gfx_x0es2_publication.test.mjs
TEST_SELECT_FAILED tests/gfx_x0es3_repairs.test.mjs
TEST_SELECT_FAILED tests/net/nx79_road_scope_lifetime.test.mjs
TEST_SELECT_FAILED tests/nx87_overlap_fixture_contract.test.mjs
TEST_SELECT_FAILED tests/pages/build_pages.test.mjs
TEST_SELECT_FAILED tests/pages/rel2_release_blockers.test.mjs
TEST_SELECT_FAILED tests/v2/g3a_isolation.test.mjs
TEST_SELECT_FAILED tests/v2/g3c_isolation.test.mjs
TEST_SELECT_FAILED tests/v2/g7_schema.test.mjs
TEST_SELECT_FAILED tests/v2/i1e_activation.test.mjs
TEST_SELECT_FAILED tests/v2/nx07_migration_scope.test.mjs
TEST_SELECT_FAILED tests/v2/nx21_port_isolation.test.mjs
TEST_SELECT_FAILED tests/v2/nx47_layout_provenance.test.mjs
TEST_SELECT_FAILED tests/v2/nx48_asset_manifest.test.mjs
TEST_SELECT_FAILED tests/v2/nx75_migration_fixture_lifetime.test.mjs
TEST_SELECT_FAILED tests/voice_qa/contracts.test.mjs
```


### Step 4 focused isolation and final pure unit result

Final browser-free Gate B unit run passes 28/28, zero skip (`gateb-final-test.log`). The first focused run encountered an external host Chrome after its initial QUIET check; telemetry records maximum 2 browser parents. Only this job’s verified browser PID47948 was stopped, preserving the resulting unclean run under `focused-overlap-diagnostic/`; it is not accepted as clean evidence. `focused-overlap-stop.json` records exact identity and tree cleanup. Later CIM identifies a separate `rev-NXJccF-art/shot.mjs` iGPU capture (`outside-chrome-owner.json`). A single focused repeat waits under QUIET for a 60-second empty interval within the unchanged 30-minute cap, and aborts its own browser if overlap recurs. No production source, assertion or deadline change.

STATUS: NO-GO: Gate B phone DPR, resident LOD0<10 and OFF profile; T3 health reload; focused/baseline verification unfinished
