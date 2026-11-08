# XB2cHFU / XB2cHFUFU — night luminance, clean OFF repeats, cache health

Date: 2026-11-08. XB2cHFUFU continues the supplied one-commit noibo snapshot containing XB2cH and XB2cHFU. Preconditions use file contents, not ancestry: P1=3, P2=2, P3=6, P4=1 `kitsState` export / 2 `prepareKits` lines, all pass. Evidence is `/work/evidence/xb2chfufu/`; commands, raw results and failed attempts are retained there. The old report is archived as `prior-report.md`.

The existing `kitsState()` keys and `prepareKits(ctx)` are preserved; QA diagnostics are additive. Activities, chess Board API v1, `js/mapdata.js`, assets, `ASSETS_SHA`, package files, D3-K gains/radii/budgets and `xb2ch-1` packet ABI are unchanged. No packages were installed and nothing was pushed. `binding-manifest.json` passes 79/79 SHA/byte checks; `d3k-binding.json` proves the slot/plugin JSON is byte-exact. Existing residency pins match. `protected-files-before.json` records the protected source hashes.


Measured off-base-t3-r4: exit 0, 16/16 views, functional pass=True; raw `/work/evidence/xb2chfufu/off-base-t3-r4/result.json`.


Measured off-base-t3-r5: exit 0, 16/16 views, functional pass=True; raw `/work/evidence/xb2chfufu/off-base-t3-r5/result.json`.


Measured off-base-t3-r6: exit 0, 16/16 views, functional pass=True; raw `/work/evidence/xb2chfufu/off-base-t3-r6/result.json`.

Measured `focused-no-browser`: exit 1; command and raw output in `serial-runs.jsonl` / `focused-no-browser.log`.

## Changes and measurements

### Night luminance — final-tree measurements

Protocol: C2_night at 19:30, 384×216 DPR1, fixed rectangles, sRGB decode and arithmetic mean of linear Rec.709 luminance. Every ROI requires ON ≥ 0.8 × OFF; final T1 signsRight also requires ≥ 0.82. There is no ROI adjustment or rounding of a failed threshold.

| Region | `[x,y,w,h]` | Final T1 ON/OFF | Final T3 ON/OFF |
| --- | --- | --- | --- |
| shopsLeft | `[42,102,130,31]` | not measured yet | not measured yet |
| signsLeft | `[43,67,132,42]` | not measured yet | not measured yet |
| shopsRight | `[330,82,54,75]` | not measured yet | not measured yet |
| signsRight | `[330,27,54,55]` | not measured yet | not measured yet |

Historical XB2cHFU attempts remain failures: marker-only 0.799673; softened curtain 0.804274; unity curtain 0.816874. The curtain experiments were discarded. Its accepted T1 atlas-face result was 0.8558308197524334. This continuation must verify the final tree again. The 1.2 gain affects only T1's legacy sign-face night emission, retaining atlas colour/text, alpha/night mask and the live uniform. D3-K sign/front-lit/interior/security gains stay 0.9 / 0.7 / 0.55, 0.8, 1.1 / 0.15; T3 retains its original face shader. The new QA `signFace` snapshot prints its actual material key, gain and compiled `uSignGlow`.

## OFF identity — strictly serial repeats

All matrices use **no `gfx2` parameter**, seed 314159, all 16 T3 views, identical atomic-camera/frozen environment protocol, six stable completed renders and eight recorded frames. `tools/qa/gfx/xb2ch_compare.mjs` remains strict by default; PNGs, calls/triangles, camera, environment and behavior are compared without tolerance.

The old clean r2/r3 raw matrices are absent from these attachments. This continuation therefore produces three new base-only repeats r4–r6 and two branch repeats. No test or second browser runs concurrently with this capture lane. The excluded historical r1 overlapped a test and is not counted.

Base r4/r5/r6 all pass 16/16. Every pair (r4–r5, r4–r6, r5–r6) passes strict: all 16 decoded PNGs and all 128 frame counts exact, camera/environment/behavior/protocol/renderer exact. Evidence: `off-base-r4-r5-strict.json`, `off-base-r4-r6-strict.json`, `off-base-r5-r6-strict.json`. All three C4_night (91,107) pixels are `[231,199,126,255]` (`c4-base-r*-pixel.json`). These clean base repeats do **not** reproduce the historical blue 126→127 change. No renderer-noise tolerance is justified or added. The two final branch matrices are still required; historical XB2cH raw captures are not attached, so the old difference cannot be attributed to a source change from these samples alone.

## Worker/cache and GL/HTTP health

Traced T1 C2 day/night traversal passes (`on-trace-t1/result.json`): 0 cache errors, 0 worker timeouts, 0 GL upload errors, HTTP ≥400 URL list `[]`, non-aborted failures `[]`. Open=49.5 ms; scan=17.4 ms. One get spans 2419.7 ms with a same-window main-thread gap of exactly 2419.7 ms (clock 237590.7→240010.4); its IDB callback won the overdue-timer race. This demonstrates main-thread callback starvation, not a measured 2.4 s storage service time. The historical timeout did not reproduce in this fixed-camera run. Actual T1 shader: key `shop-sign-stream-v2:xb2chfu:t1-sign-face`, gain 1.2, `uSignGlow=0.42`. Native-clock reload health is now running.

Cache/worker deadlines remain **1500 ms / 30000 ms**. Existing warm-up ordering and one-open-per-session are retained. QA cache traces now record `clock()` at open/scan/get/touch/put/remove, end/elapsed time and the longest main-thread gap within that same operation. `kitsTick()` can call `drain()` before rendering in a frame; measurements will distinguish callback starvation from an IDB stall.

The native-clock health probe now enters solo play, moves to the C2 street, waits for a LOD0 cell publication containing buildings absent from the Start snapshot, then reloads the same origin/context. It checks both T1 and T3, second-load hits > 0, zero worker/cache timeouts and zero audited GL upload errors. Its first/second results are saved immediately. The independent real module-worker/IDB test still compares typed-array packet hashes across reloads.

Historical evidence: XB2cHFU found released NPC ImageBitmaps retained by `warmSources`; invalidation was merged. The older baseline produced 6 texStorage2D + 6 texSubImage2D + 6 generateMipmap errors; its final T1 audit had zero. The continuation must confirm zero on T1/T3. Full URL lists for HTTP ≥400 and non-aborted request failures will be printed from the supplied full lite asset lane. The two old GPU-host 404 URLs were never supplied; no claim about their identity or resolution is made.

## Small hardening

T1's shared atlas shader now has idempotent cleanup on the existing session fault/OFF paths: restore the exact `onBeforeCompile` and `customProgramCacheKey` functions, restore the compiled live glow uniforms, remove the gain tag and set `needsUpdate=true`. Restoring the uniform is necessary because Three can reuse a cached original program without calling `onBeforeCompile` again. Tests exercise both exits, the restored 0.35 uniform and a flag-OFF preparation that leaves shader/version untouched.

Health tests check configured/default Chromium and playwright-core availability before launch and call `t.skip('ENV: …')` when unavailable. The standalone tool prints a structured environment skip. Existing browsers that launch but fail the health checks still fail; no runtime error is silently treated as an environment skip.

## Tests

No tests ran concurrently with the OFF matrices. Initial focused run: 46 pass / 2 fail / 0 skip / 0 TODO (`focused-no-browser.log`). One failure was the new cleanup fixture missing atlas LRU metadata; fixed, then the complete FF file passes 16/16 (`ff-after-fixture.log`). The cleanup regression fails against the unmodified base runtime (`gain-regression-base.log`). The other failure is `XB2a static isolation: only admitted kit clients, pure workers, brands and allowlist`, on `js/gfx/street/input.js -> js/gfx/kits/plan.js`; baseline proof is being collected. Final focused and selector results have not run yet. Required commands:

```sh
node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb2c_*.test.mjs tests/gfx_xb2a_provides.test.mjs tests/gfx_xb3_static.test.mjs
```

Every actual failing test will be listed by name with its base comparison. Known groups are E3c1, G3c, X0a static targets, X0aF, E10, D5, G9, G17b and world_v2_http; that list is not a substitute for the observed results. SwiftShader durations are diagnostic evidence only and make no GPU performance claim.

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

STATUS: NO-GO: final T1/T3, clean OFF repeats, streamed reload health and selector not yet completed
