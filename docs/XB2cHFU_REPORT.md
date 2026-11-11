# XB2cHFU — final host measurements (XB2cHFU3, 2026-11-11)

Follow-up XB2cHFU3cFU at EOF corrects the OFF-null profile validator error only. Historical host measurements below are preserved; current policy, evidence limits and remaining gates are stated in that follow-up.

Gate B remains NO-GO: phone renderer DPR3 is capped to 1 OFF / 1.5 ON, coverage is below ten resident LOD0 cells, and T3 21:00 appearance remains PENDING-OWNER. The follow-up accepts legitimate OFF null profiles in items 1/6 and adds an explicit renderer-DPR policy plus a near-right luminance ceiling. Fresh isolated health: untouched noibo FAIL, branch PASS; classify the observed failure as base-owned/intermittent, with no runtime repair claimed. The historical 19:30 lower-bound luminance and shader-link passes below do not approve the 21:00 facade.

Evidence root `C:/Users/Admin/hp-world-work/jobs-out/XB2cHFU3/`. Job-start noibo `86e74a258e4a892d9d9659740310d4393d950f3c`; isolated branch `fix/XB2cHFU3`. Start 09:29:16 UTC. Original report retained as `report-start.md`; every completed phase was recorded and committed. The measurements below supersede the interrupted box runs.

## A1–A5

| Acceptance | Result | Evidence |
| --- | --- | --- |
| A1 | PASS | 28 final unit tests; exact test fails on base because module is absent; gateb-final-test.log, gateb-fails-on-base.{json,log} |
| A2 | PASS | a2-summary.json; final-night-t{1,3}.json; separate T3 material proof |
| A3 | PASS | five OFF matrices; process audits and strict / separately labelled comparisons below |
| A4 | FAIL | health-test.log, health/health.json, gateb/checklist.json; Gate B failures named below |
| A5 | FAIL | test-results.json, failure-classification.json; exact TEST_SELECT line and named failures below |
| Gate B appearance | PENDING-OWNER | gateb/contact.html; paired native images and observations, no owner approval inferred |

## Setup and provenance

Node `v24.15.0`, Chrome stable `157.0.8103.39` at `C:/Program Files/Google/Chrome/Application/chrome.exe`. Disk before exports: 154349240320 bytes free (>15 GB); setup telemetry `156797575168` bytes. Pinned assets `0120be106238e95d8db230ce960061a1defa15ec`, exported from local Git objects with no download. FULL and LITE exports/logs are under `assets-full/` and `assets/`. Native checkout files supply fonts/UI; FULL model paths retain their exact names. No FULL-to-lite substitution is permitted; every final `assetFallbacks` array is empty.

Playwright dependency recovery was offline: the initially discovered local package lacked a bundled implementation, so the exact cached playwright-core 1.48.2 tarball was extracted under `qa-deps/`. Both failed attempts stopped before any browser launch. `setup.json`, `npm-logs/` and `environment-attempt-1-*` retain the details. PW_PATH is `file:///C:/Users/Admin/hp-world-work/jobs-out/XB2cHFU3/qa-deps/node_modules/playwright-core/index.mjs`.

The probe file is unchanged. External `preload.mjs` asserts exactly one occurrence of each of the three authorized Windows/tree-read replacements; no other replacement is applied. Probe SHA256 `20ce2c5912c8db992fbdfb950be6cb71c863ad07878d60143a218ce150ff70f1`; transformed SHA256 `541224eed22a2f59c255ffcfebd60e9a8ddbeb3abdf1a0be4bb1356d266cb83c`; count 3. Evidence `qa-hashes.json`. Production runtime/cache, gains, ROIs, radii, budgets, deadlines, assets and generated files were not edited.

GPU captures ran serially under HPW_GPU_SLOTS=1 and one parent dgpu lock, re-entered by children. The corrected cohort held QUIET throughout; the lock was released before SwiftShader. Each browser audit reports maximum concurrency 1 and all browsers closed. Before software work, QUIET waited 322469 ms for external Chrome to leave, then remained held through health. CIM logs retain PID, start time and full command line before/during/after each matrix. `quiet.jsonl`, `gpu-phase-released.json` and command logs retain the windows.

## Item 1 / A2 — night luminance

Protocol: C2_night 19:30, 384×216 DPR1, LITE assets, sRGB decode, arithmetic mean of linear Rec.709. Every ROI requires ON/OFF ≥0.8; T1 signsRight additionally ≥0.82. No ratio below is rounded.

| ROI [x,y,w,h] | T3 OFF mean | T3 ON mean | T3 ON/OFF | T1 ON/OFF | Result |
| --- | --- | --- | --- | --- | --- |
| shopsLeft [42,102,130,31] | 0.07453718313808845 | 0.07456169321897799 | 1.000328830254346 | 1.2450611504199185 | PASS |
| signsLeft [43,67,132,42] | 0.08266446552023111 | 0.08270208382379186 | 1.0004550722408232 | 1.0610848684572922 | PASS |
| shopsRight [330,82,54,75] | 0.15189760304182776 | 0.15169442209241404 | 0.9986623821222659 | 1.033627858889164 | PASS |
| signsRight [330,27,54,55] | 0.204993525400278 | 0.20507175633362182 | 1.0003816263620575 | 1.083640193054659 | PASS |

T3 and T1 both pass 4/4, with camera/environment exact. T1 signsRight=1.083640193054659. `final-night-t3.json`, `final-night-t1.json` and the corresponding OFF/ON native PNG/result directories are authoritative. Commands:

```sh
HPW_GPU_SLOTS=1 timeout 7200s node tools/qa/gpulock.mjs run --gpu dgpu -- node "$E/final-gpu-phase.mjs"
node tools/qa/gfx/xb2ch_probe.mjs --gpu --tier 3 --scenes C2 --conditions night --asset-root "$E/assets" --out "$E/final-night-t3-off"
node tools/qa/gfx/xb2ch_probe.mjs --gpu --tier 3 --scenes C2 --conditions night --asset-root "$E/assets" --kits --out "$E/final-night-t3-on"
node tools/qa/gfx/xb2ch_compare.mjs night "$E/final-night-t3-off" "$E/final-night-t3-on" "$E/final-night-t3.json"
```

T1 repeats use the same arguments with tier 1 and final-night-t1 paths. Child commands have their own logged timeouts inside the parent.

Separate unmodified T3 ON page evaluation: `gateb-final/t3-on/t3-sign-face-night.json`. Material key `shop-sign-stream-v2`, `hasKitSignFaceGain=false`, uSignGlow=0.35; linked GL uniform 0.3499999940395355. The T1-only gain suffix/marker is absent at T3. T1 ON separately observes gain 1.2 and uSignGlow 0.42. No T3 runtime fix was necessary.

## Item 2 / A3 — clean SwiftShader OFF identity

BASE is git archive cb226077; BRANCH is that BASE plus the two authorized first-parent JS package diffs. Both patches applied cleanly; the b8973a22 fallback was unnecessary. `tree-patches.json` records SHA256:

| Patch | SHA256 | Apply exit |
| --- | --- | --- |
| xb2chfu.patch | 29a63ed25288e9c1f588db16d3a78abdeda767873aa014b473c755f805a1e31b | 0 |
| xb2chfufu.patch | 44bbfa6e831557845b63e6a28bd68eef2e878bc423b7c5fd5714f36a3ce2fb2c | 0 |

```sh
timeout 10800s node "$E/software-phase.mjs"
node --import "$E/preload.mjs" tools/qa/gfx/xb2ch_probe.mjs --base <tree> --asset-root "$E/assets" --tier 3 --atomic-camera --settled --stable-frames 6 --frames 8 --draw-samples --out <dir>
```

The external phase runner enforces a per-matrix timeout, one browser, order base r1/r2/r3 then branch r1/r2, no gfx2 URL parameter and no GPU lock. Renderer is SwiftShader. Exact arguments/times and before/during/after CIM observations are in each `<name>-command.json` and `<name>-chrome-{before,after}.json` / `<name>-chrome-during.jsonl`.

| Actual order / matrix | Views | Capture | Clean acceptance isolation | Exit | Evidence |
| --- | --- | --- | --- | --- | --- |
| 1 / off-base-r1 | 16/16 | PASS | FAIL | 0 | off-base-r1/result.json; off-base-r1-command.json |
| 2 / off-base-r2 | 16/16 | PASS | PASS | 0 | off-base-r2/result.json; off-base-r2-command.json |
| 3 / off-base-r3 | 16/16 | PASS | PASS | 0 | off-base-r3/result.json; off-base-r3-command.json |
| 4 / off-branch-r1 | 16/16 | PASS | PASS | 0 | off-branch-r1/result.json; off-branch-r1-command.json |
| 5 / off-branch-r2 | 16/16 | PASS | PASS | 0 | off-branch-r2/result.json; off-branch-r2-command.json |
| 6 / off-base-r1-overlap-repeat | 16/16 | PASS | PASS | 0 | off-base-r1-overlap-repeat/result.json; off-base-r1-overlap-repeat-command.json |

Isolation correction: original base-r1 has empty external-Chrome lists, but the module-only fails-on-base test completed at 10:36:31.705 UTC during that matrix. The stricter binding follow-up excludes concurrent tests, so the original is diagnostic. Its single permitted serial repeat was captured after the initial scheduled software/health sequence, with no test or browser overlap. The required candidate health test and independent CLI results are retained; the subsequent untouched-base run verifies the named health failure. Production runtime/cache did not change, so another candidate health repeat was unnecessary. This late correction and actual order are explicit; accepted comparisons use corrected r1, while original comparator files/index remain in original-off-comparisons.json. Correction evidence: matrix-retest-required.json and off-base-r1-overlap-repeat-command.json.

| Pair | Mode | Exact PNGs | Counts / behavior / camera / environment | Result | Evidence |
| --- | --- | --- | --- | --- | --- |
| off-base-r1 vs off-base-r2 | strict | 16/16 | true / true / true / true | PASS | off-base-r1-vs-off-base-r2-strict.json |
| off-base-r1 vs off-base-r3 | strict | 16/16 | true / true / true / true | PASS | off-base-r1-vs-off-base-r3-strict.json |
| off-base-r2 vs off-base-r3 | strict | 16/16 | true / true / true / true | PASS | off-base-r2-vs-off-base-r3-strict.json |
| off-base-r1 vs off-branch-r1 | strict | 16/16 | true / true / true / true | PASS | off-base-r1-vs-off-branch-r1-strict.json |
| off-base-r2 vs off-branch-r2 | strict | 16/16 | true / true / true / true | PASS | off-base-r2-vs-off-branch-r2-strict.json |

No labelled noise allowance was run. The existing --allow-swiftshader-c4-noise mode remains opt-in; strict comparison is the result above.

Exact per-view calls/triangles and behavior are printed in each comparator JSON; image equivalence never substitutes for exact counts.

| View | Calls (every measured frame) | Triangles (every measured frame) | Frame samples |
| --- | --- | --- | --- |
| C1_day | 354 | 2468779 | 8 |
| C1_night | 363 | 2511031 | 8 |
| C2_day | 242 | 2483768 | 8 |
| C2_night | 251 | 2525902 | 8 |
| C3_day | 518 | 2463224 | 8 |
| C3_night | 524 | 2476570 | 8 |
| C4_day | 610 | 3066358 | 8 |
| C4_night | 616 | 3079704 | 8 |
| C5_day | 220 | 1985349 | 8 |
| C5_night | 226 | 2015067 | 8 |
| C6_day | 115 | 1264637 | 8 |
| C6_night | 121 | 1294257 | 8 |
| C7_day | 275 | 2489554 | 8 |
| C7_night | 285 | 2531784 | 8 |
| C8_day | 248 | 2498891 | 8 |
| C8_night | 257 | 2541019 | 8 |

## Item 3 — worker/cache health and clocks

```sh
CHROME_PATH="<Chrome stable>" PW_PATH="<file URL above>" timeout 1800s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb2c_health.test.mjs
node tools/qa/gfx/xb2chfu_health.mjs --world --out "$E/health"
```

Configured health test exit=1, world CLI exit=1. Isolated protocol pass=true, test world pass=false, independent world pass=false. `health-test.log` contains the assertions; `health-tests/{,world/}health.json` and `health/health.json` retain the raw observations. The deliberate missing-environment contract test is distinct from actual browser tests; an actual ENV skip is not accepted.

| Failed lane | Exact error | Kit/cache trace observed | Failure-window longest page gap ms |
| --- | --- | --- | --- |
| configured world test | `page.waitForFunction: Timeout 900000ms exceeded.     at snapshot (C:\Users\Admin\hp-world-work\phaseD\jobs\wt\XB2cHFU3\tools\qa\gfx\xb2chfu_health.mjs:132:15)     at browserKitHealth (C:\Users\Admin\hp-world-work\phaseD\jobs\wt\XB2cHFU3\tools\qa\gfx\xb2chfu_health.mjs:186:94)     at async TestContext.<anonymous> (C:\Users\Admin\hp-world-work\phaseD\jobs\wt\XB2cHFU3\tests\gfx_xb2c_health.test.mjs:45:15)` | false / false | 307.59999999962747 |
| independent world CLI | `page.waitForFunction: Timeout 900000ms exceeded.     at snapshot (C:\Users\Admin\hp-world-work\phaseD\jobs\wt\XB2cHFU3\tools\qa\gfx\xb2chfu_health.mjs:132:15)     at browserKitHealth (C:\Users\Admin\hp-world-work\phaseD\jobs\wt\XB2cHFU3\tools\qa\gfx\xb2chfu_health.mjs:186:94)     at C:\Users\Admin\hp-world-work\phaseD\jobs\wt\XB2cHFU3\async file:\C:\Users\Admin\hp-world-work\phaseD\jobs\wt\XB2cHFU3\tools\qa\gfx\xb2chfu_health.mjs:215:15` | false / false | 135.30000000074506 |

The T3 reload readiness failure is kept as FAIL. A timeout at helper line 132 is the unchanged 900000 ms wait for an observable __hp.renderer; no second-load kit/cache result exists for that lane. That failure snapshot supplies no cache operation trace to attribute a 1500 ms IDB deadline failure. Completed first-load clocks remain valid and separate; no runtime/cache repair was inferred from absent observations.

| Lane | Profile | Load | LOD0 | Streamed target | Cache hits | Misses | Cache errors | Worker timeouts | GL upload errors | Result |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| isolated | T1 | first | isolated | four fixed buildings | 0 | 3 | 0 | 0 | no world | PASS |
| isolated | T1 | second | isolated | four fixed buildings | 3 | 0 | 0 | 0 | no world | PASS |
| isolated | T3 | first | isolated | four fixed buildings | 0 | 3 | 0 | 0 | no world | PASS |
| isolated | T3 | second | isolated | four fixed buildings | 3 | 0 | 0 | 0 | no world | PASS |
| test world | T1 | first | 2 | 1,-6 | 0 | 8 | 0 | 0 | 0 | PASS |
| test world | T1 | second | 3 | 1,-6 | 7 | 3 | 0 | 0 | 0 | PASS |
| test world | T3 | first | 2 | 0,-6 | 0 | 13 | 0 | 0 | 0 | PASS |
| test world | T3 | second | not observed | not observed | not observed | not observed | not observed | not observed | not observed | FAIL |
| world CLI | T1 | first | 3 | 1,-6 | 0 | 9 | 0 | 0 | 0 | PASS |
| world CLI | T1 | second | 2 | 1,-6 | 6 | 1 | 0 | 0 | 0 | PASS |
| world CLI | T3 | first | 2 | 0,-6 | 0 | 13 | 0 | 0 | 0 | PASS |
| world CLI | T3 | second | not observed | not observed | not observed | not observed | not observed | not observed | not observed | FAIL |

World health enters solo, streams a new LOD0 cell outside the Start cell, resumes six actual renders, then reloads the same profile/origin/context. Its CPU-only harness holds rAF during streaming and disables software MSAA; native clocks, workers, cache deadlines and production streaming remain active. It is functional persistence evidence, not GPU timing or visual evidence.

Observed world-health renderer strings: `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)`. Test process isolation=true; CLI isolation=true.

Printed clock() evidence below selects the slowest completed/error open/get/put per profile/load. Times are worker events normalized with timeOrigin onto the page clock; the paired main-thread gap is from the same operation window. Complete start/end/miss/store events and gaps are in `health-clock-summary.json` and the raw health files. An unobserved operation is explicitly marked, never converted to zero.

| Source | Profile | Load | Op | Thread | clock start ms | clock end ms | Elapsed ms | Longest same-window gap ms | Phase |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| test world | T1 | first | open | worker | 44016.50004882831 | 44018.900048828684 | 2.400000000372529 | 8126 | end |
| test world | T1 | first | get | worker | 45530.900048828684 | 45531.800048828125 | 0.8999999994412065 | 1552.3999999994412 | end |
| test world | T1 | first | put | worker | 44173.800048828125 | 44178.400048828684 | 4.6000000005587935 | 1415.4000000003725 | end |
| test world | T1 | second | open | worker | 43078.39990234375 | 43079.39990234375 | 1 | 8677.799999999814 | end |
| test world | T1 | second | get | worker | 43092.099902343936 | 43095.099902343936 | 3 | 35.5 | end |
| test world | T1 | second | put | worker | 52343.39990234375 | 52346.39990234375 | 3 | 285.70000000018626 | end |
| test world | T3 | first | open | worker | 51271.999853516 | 51272.999853516 | 1 | 14272.5 | end |
| test world | T3 | first | get | worker | 52056.599853515625 | 52057.599853515625 | 1 | 3441.0999999996275 | end |
| test world | T3 | first | put | worker | 61564.69985351525 | 61819.79985351581 | 255.1000000005588 | 984.0999999996275 | end |
| world CLI | T1 | first | open | worker | 42783.99995117169 | 42786.2999511715 | 2.2999999998137355 | 7480.799999999814 | end |
| world CLI | T1 | first | get | worker | 43018.39995117206 | 43019.2999511715 | 0.8999999994412065 | 1384.9000000003725 | end |
| world CLI | T1 | first | put | worker | 42955.699951171875 | 42959.39995117206 | 3.7000000001862645 | 1384.9000000003725 | end |
| world CLI | T1 | second | open | worker | 40286.10014648363 | 40287.000146484 | 0.900000000372529 | 7663.700000000186 | end |
| world CLI | T1 | second | get | worker | 40314.70014648419 | 40318.10014648363 | 3.3999999994412065 | 2575.2000000001863 | end |
| world CLI | T1 | second | put | not observed | not observed | not observed | not observed | not observed | not observed |
| world CLI | T3 | first | open | worker | 58178.800048828125 | 58180.10004882794 | 1.2999999998137355 | 17413.599999999627 | end |
| world CLI | T3 | first | get | worker | 59055.300048828125 | 59056.400048828684 | 1.1000000005587935 | 3228.5 | end |
| world CLI | T3 | first | put | worker | 68477.60004882794 | 68689.50004882831 | 211.90000000037253 | 865.7000000001863 | end |

| Source | Profile | Load | Longest page gap ms | Cache deadline errors |
| --- | --- | --- | --- | --- |
| test world | T1 | first | 10848.5 | 0 |
| test world | T1 | second | 10549.200000000186 | 0 |
| test world | T3 | first | 14272.5 | 0 |
| world CLI | T1 | first | 11225.599999999627 | 0 |
| world CLI | T1 | second | 9452.399999999441 | 0 |
| world CLI | T3 | first | 17413.599999999627 | 0 |

The historical box report attributed callback starvation to 18.783 s T1 / 31.489 s T3 main-thread gaps and retained a later 1500 ms traversal cache timeout. That old trace is not relabelled as a current host timeout. The job-start tree already contains the CIFIX7 root fix: IDB requests and the unchanged 1500 ms deadline run on the geometry worker, while cache RPC retains 30000 ms. The configured isolated regression deliberately blocks the main thread for 1750 ms and still requires byte-exact packets, reload hits and zero timeouts. Current exact clocks/results are printed above. The real-GPU reload table below independently records zero cache errors and zero worker timeouts. No deadline was widened and this job made no runtime/cache edit.

## Gate B — exact reviewer checklist on a real GPU

The six original reviewer requirements are retained below. They were executed on this host; the result table is authoritative. Appearance decisions remain with the owner.
1. Use a host checkout with the pinned FULL and LITE assets and the normal hardware Chrome. Run every browser through `gpulock`; keep one browser active for each paired lane. Record Chrome version, actual `__hp.gpu`, `__hp.tier`, `__hp.gfx.profile`, viewport, context DPR, renderer DPR and drawing-buffer size. Require hardware ANGLE/D3D11; reject SwiftShader, llvmpipe, WARP and other software adapters. Do not use box MSAA/lite substitutions.
2. Capture **1280×720 DPR1** (T3) and **390×844 DPR3** (touch, T1). On each device capture the same camera on a busy core shopping street at **10:00** and **21:00**, clear weather/date pinned, both URL-without-`gfx2` OFF and `?gfx2=kits` ON. Keep quality/profile, camera, exposure and all lighting budgets identical within each pair. Save actual URLs and native PNGs. The measured C2 box eye is `[0,3.6,202]`, yaw `0.9`, pitch `0`, FOV `62`; the reviewer may choose another street but must save and reuse its exact pose across the pair.
3. Let normal streaming finish while traversing that street, then require **at least ten resident LOD0 cells** on the ON run (`__hp.gfx.kits.cells.lod0 >= 10`). Save the full `kitsState()` snapshot and resident cell/building list at each capture. If the lane cannot reach ten under unchanged budgets, record the coverage gate as failed; a spawn-only capture does not satisfy it.
4. Before world/kit shader creation, instrument `WebGL2RenderingContext.linkProgram` on the QA page. After each real link read `getProgramParameter(program, LINK_STATUS)`, `getProgramInfoLog`, active attributes and their actual locations. Count matrix columns and attribute-array elements: `mat4 instanceMatrix` consumes four locations, `mat3` three; include instancing, skinning and any Three defaults. Require all links true, no Shader Error, and **every occupied location < 16 / at most 16 locations**, even on hardware advertising more. An attribute-name count or SwiftShader link is insufficient. Save the raw program/attribute rows and kit `programDiagnostics`; require zero program/legacy fallbacks.
5. At night inspect readable sign faces, the four shop/sign bands, shop interiors, closing/security-light states, front-lit/backlit/LED balance, and sign-to-facade alignment. Check both sidewalk directions and LOD0→LOD1 transitions for flashes, holes, double signs and abrupt brightness changes. In daylight inspect facade colour/material response, silhouettes, depth/shadows, text/awning placement and phone readability. Record a separate reviewer decision for every device/time/ON–OFF pair; luminance/count gates alone do not approve the look.
6. Capture `requestfailed` and every `response.status >= 400` with full URL/status/resource type, plus page/console/GL errors. Specifically audit the two earlier host-only console 404s: identify their URLs and whether they are optional; do not silently ignore an unspecified 404. Reload the same profile/origin twice, save cache hits/errors and worker timeout diagnostics, and require second-load hits > 0 and zero worker timeouts. This is not a claim that the older browser-cache ≥90% or context-restore gates have been met.


| Item | Result | Measured reason / evidence |
| --- | --- | --- |
| 1 | FAIL | tier/profile mismatch; context/renderer DPR mismatch; drawing-buffer size mismatch; gateb/checklist.json and gateb-final/{t3,t1}-{off,on}/result.json |
| 2 | FAIL | actual capture environment/renderer settings missing or mismatched; OFF/ON actual camera/settings mismatch; actual capture viewport/DPR/drawing-buffer mismatch; gateb/checklist.json and gateb-final/{t3,t1}-{off,on}/result.json |
| 3 | FAIL | resident LOD0 cells below ten; gateb/checklist.json and gateb-final/{t3,t1}-{off,on}/result.json |
| 4 | PASS | ; gateb/checklist.json and gateb-final/{t3,t1}-{off,on}/result.json |
| 5 | PENDING-OWNER | gateb/contact.html; lookDecision=PENDING-OWNER |
| 6 | FAIL | reload profile does not match lane; gateb/checklist.json and gateb-final/{t3,t1}-{off,on}/result.json |

All four final lanes use Chrome 157.0.8103.39 and actual renderer `ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11)`. No software adapter is accepted. Viewport and context DPR were requested correctly; actual renderer DPR/buffer and OFF profile remain explicit failures:

| Lane | Viewport | Context DPR | Actual profile | Renderer DPR | Drawing buffer | Day/night LOD0 | Max traversal LOD0 | Links / highest / occupied count |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| pc-off | 1280×720 | 1 | null (FAIL) | 1 | 1280×720 | 0/0 | 0 | 1736 / 14 / 15 |
| pc-on | 1280×720 | 1 | T3 | 1 | 1280×720 | 2/2 | 1 | 1977 / 14 / 15 |
| phone-off | 390×844 | 3 | null (FAIL) | 1 | 390×844 | 0/0 | 0 | 909 / 14 / 15 |
| phone-on | 390×844 | 3 | T1 | 1.5 | 585×1266 | 3/3 | 3 | 1524 / 14 / 15 |

Phone DPR3 requires a 1170×2532 drawing buffer. The browser-native PNGs are 1170×2532 because capture uses context DPR3; that PNG size does not establish the renderer buffer or supersede its measured 390×844 / 585×1266 sizes. Camera pose is [0,3.6,202], yaw 0.9, pitch 0, FOV 62, day fraction 0.4166666666666667 / night 0.875, clear, 4 October. Saved actual camera matrices, exposure/tone mapping/date/weather/quality and full URLs are in every capture row. OFF/ON settings differ, including absent OFF graphics profile, so item 2 fails even though paired views are saved.

Traversal used 13 successive street stops from -600 through +600 and back to the saved pose, followed by an additional 45-second wait when coverage was insufficient. Resident cell/building lists and unchanged source/budget/radius snapshots are retained for every capture and traversal. Ten resident LOD0 cells were not reached; neither the threshold nor budgets were changed.

Before world shader creation, the QA init script instruments actual linkProgram calls, captures LINK_STATUS / logs / active type,size,location, and drains GL at observation boundaries. All final links true, all shader/GL error arrays empty, highest generic location 14 and maximum occupied count 15; program/legacy fallbacks 0. Matrix arrays enumerate location + element*columns + column; the fixture with 16 names and location 16 fails.

Chrome also exposes ES `gl_VertexID` as INT/size1/location-1. It is a built-in shader identifier, not a generic vertex input ([OpenGL ES 3.0, section 2.12.9.5](https://registry.khronos.org/OpenGL/specs/es/3.0/es_spec_3.0.pdf)). The pure analyzer recognizes only exact metadata for gl_VertexID/gl_InstanceID and assigns zero generic slots. This corrected 81 raw observations; malformed built-ins still fail. `builtin-analysis-only-proof.json` proves capture/init functions unchanged; `capture-tool-hashes.json` pins capture code and `final-analysis-tool-hashes.json` pins final analysis. The earlier incorrect verdict remains in `gateb/checklist-before-builtin.json`. No raw capture was replaced.

### Native pairs and owner observations

Contact sheet: `C:/Users/Admin/hp-world-work/jobs-out/XB2cHFU3/gateb/contact.html`. Main OFF/ON native pairs, opposite-direction frames, traversal still sequences, actual URLs, residency and shader/reload reports are linked there. Still pairs, reverse views and traversal still sequences cannot establish absence of flashes or correct LOD0-to-LOD1 temporal transitions. Owner review remains separate from technical gates.

| Device/time | Observed differences | Decision |
| --- | --- | --- |
| T3 day | ON changes the near-right frontage to light vertical panels and replaces several left-side sign faces. The street camera and foreground parked vehicle composition match. A minimap canvas remains visible in the upper-right of both screenshots. | PENDING-OWNER |
| T3 night | At 21:00 the near-right ON facade has a bright white emissive area and broad bloom; OFF retains coloured frontage panels. Several left sign faces differ. The 19:30 lite ROI pass does not approve this FULL 21:00 appearance. | PENDING-OWNER |
| T1 day | The portrait view crops much of both near facades. OFF sign/text and wire edges are visibly coarser than ON, but renderer DPR differs (1 versus 1.5), so this pair cannot establish a kit-only readability change. The foreground parked vehicle and street composition match; minimap canvas remains visible. | PENDING-OWNER |
| T1 night | ON has different left storefront faces and a stronger visible light pool near the left curb; OFF/ON renderer DPR remains mismatched. The near-right bright PC facade is outside this portrait framing. These stills cannot establish temporal stability or owner approval. | PENDING-OWNER |

### Reload/cache and request audit

| Lane | Origin | First cache hits/misses/errors | Second cache hits/misses/errors | Worker timeouts first/second | Profile evidence |
| --- | --- | --- | --- | --- | --- |
| pc-off | http://127.0.0.1:62550 | not applicable (kits OFF) | not applicable (kits OFF) | 0/0 | null (FAIL)/null (FAIL) |
| pc-on | http://127.0.0.1:55337 | 0/2/0 | 2/0/0 | 0/0 | T3/T3 |
| phone-off | http://127.0.0.1:56431 | not applicable (kits OFF) | not applicable (kits OFF) | 0/0 | null (FAIL)/null (FAIL) |
| phone-on | http://127.0.0.1:51616 | 0/2/0 | 1/1/0 | 0/0 | T1/T1 |

PC ON second-load cache hits=2; phone ON hits=1. Both ON first/second cache errors=0 and worker timeouts=0; each reload streams ≥1 LOD0 cell. OFF has no kit cache, and both OFF reloads expose null profile; the validator records FAIL rather than inventing a profile. Across all four final GPU lanes: requestfailed 0, HTTP status≥400 0, page errors 0, console errors 0, GL errors 0, FULL assetFallbacks 0. Final GPU 404 URLs: none observed.

## Failed attempts and every observed HTTP 404 URL

The initial T3 ON ROI capture overlapped an external Chrome (PID 44596, parent 19624, started 09:38:39 UTC); it is diagnostic, not clean evidence. The complete final GPU cohort supersedes it. The first Gate B OFF server incorrectly preferred only exported model assets and omitted checkout UI/font paths: 155 HTTP responses, 35 unique 404 URLs. Exact-path checkout-first resolution was fixed in the new QA tool only, then all four lanes were recaptured with zero errors. The original diagnostic result and URLs remain under `gateb/t3-off/` and `gateb-initial-404-urls.json`.

| Observation | Status | Resource type | Full URL |
| --- | --- | --- | --- |
| initial Gate B OFF | 404 | image | `http://127.0.0.1:58367/assets/brand/mark-128.webp` |
| initial Gate B OFF | 404 | font | `http://127.0.0.1:58367/assets/fonts/be-vietnam-pro-latin-400-normal.woff2?v=2` |
| initial Gate B OFF | 404 | font | `http://127.0.0.1:58367/assets/fonts/be-vietnam-pro-vietnamese-400-normal.woff2?v=2` |
| initial Gate B OFF | 404 | image | `http://127.0.0.1:58367/assets/brand/ui3-out/hero-day.webp` |
| initial Gate B OFF | 404 | other | `http://127.0.0.1:58367/assets/ui3/icons.svg` |
| initial Gate B OFF | 404 | font | `http://127.0.0.1:58367/assets/fonts/baloo-2-latin-800-normal.woff2?v=2` |
| initial Gate B OFF | 404 | font | `http://127.0.0.1:58367/assets/fonts/be-vietnam-pro-latin-600-normal.woff2?v=2` |
| initial Gate B OFF | 404 | font | `http://127.0.0.1:58367/assets/fonts/be-vietnam-pro-latin-700-normal.woff2?v=2` |
| initial Gate B OFF | 404 | font | `http://127.0.0.1:58367/assets/fonts/baloo-2-vietnamese-800-normal.woff2?v=2` |
| initial Gate B OFF | 404 | font | `http://127.0.0.1:58367/assets/fonts/be-vietnam-pro-vietnamese-600-normal.woff2?v=2` |
| initial Gate B OFF | 404 | font | `http://127.0.0.1:58367/assets/fonts/be-vietnam-pro-latin-ext-600-normal.woff2?v=2` |
| initial Gate B OFF | 404 | font | `http://127.0.0.1:58367/assets/fonts/be-vietnam-pro-vietnamese-700-normal.woff2?v=2` |
| initial Gate B OFF | 404 | font | `http://127.0.0.1:58367/assets/fonts/baloo-2-latin-ext-700-normal.woff2?v=2` |
| initial Gate B OFF | 404 | font | `http://127.0.0.1:58367/assets/fonts/saira-condensed-latin-700-normal.woff2?v=2` |
| initial Gate B OFF | 404 | font | `http://127.0.0.1:58367/assets/fonts/baloo-2-latin-700-normal.woff2?v=2` |
| initial Gate B OFF | 404 | font | `http://127.0.0.1:58367/assets/fonts/be-vietnam-pro-latin-ext-400-normal.woff2?v=2` |
| initial Gate B OFF | 404 | font | `http://127.0.0.1:58367/assets/fonts/baloo-2-vietnamese-700-normal.woff2?v=2` |
| initial Gate B OFF | 404 | font | `http://127.0.0.1:58367/assets/fonts/be-vietnam-pro-latin-ext-700-normal.woff2?v=2` |
| initial Gate B OFF | 404 | font | `http://127.0.0.1:58367/assets/fonts/baloo-2-latin-ext-800-normal.woff2?v=2` |
| initial Gate B OFF | 404 | font | `http://127.0.0.1:58367/assets/fonts/be-vietnam-pro-latin-500-normal.woff2?v=2` |
| initial Gate B OFF | 404 | font | `http://127.0.0.1:58367/assets/fonts/be-vietnam-pro-vietnamese-500-normal.woff2?v=2` |
| initial Gate B OFF | 404 | other | `http://127.0.0.1:58367/assets/brand/favicon-32.png` |
| initial Gate B OFF | 404 | other | `http://127.0.0.1:58367/assets/brand/favicon-16.png` |
| initial Gate B OFF | 404 | other | `http://127.0.0.1:58367/assets/brand/favicon-48.png` |
| initial Gate B OFF | 404 | fetch | `http://127.0.0.1:58367/assets/facades/manifest.json` |
| initial Gate B OFF | 404 | image | `http://127.0.0.1:58367/assets/nhahat_portrait.jpg` |
| initial Gate B OFF | 404 | font | `http://127.0.0.1:58367/assets/fonts/noto-serif-tc-chess-900.woff2` |
| initial Gate B OFF | 404 | image | `http://127.0.0.1:58367/assets/uikit/activities/pins/pin-cau-ca-day-24.svg` |
| initial Gate B OFF | 404 | image | `http://127.0.0.1:58367/assets/uikit/activities/pins/pin-cau-ca-day-48.svg` |
| initial Gate B OFF | 404 | image | `http://127.0.0.1:58367/assets/uikit/activities/pins/pin-cau-ca-night-24.svg` |
| initial Gate B OFF | 404 | image | `http://127.0.0.1:58367/assets/uikit/activities/pins/pin-cau-ca-night-48.svg` |
| initial Gate B OFF | 404 | font | `http://127.0.0.1:58367/assets/fonts/saira-condensed-latin-600-normal.woff2?v=2` |
| initial Gate B OFF | 404 | font | `http://127.0.0.1:58367/assets/fonts/saira-condensed-vietnamese-600-normal.woff2?v=2` |
| initial Gate B OFF | 404 | other | `http://127.0.0.1:58367/assets/brand/apple-touch.png` |
| initial Gate B OFF | 404 | font | `http://127.0.0.1:58367/assets/fonts/saira-condensed-latin-ext-600-normal.woff2?v=2` |
| health-tests world | 404 | fetch | `http://127.0.0.1:61908/assets_lite/lechan.glb` |
| health-tests world | 404 | fetch | `http://127.0.0.1:61908/assets_lite/N1_Nam.glb` |
| health-tests world | 404 | image | `http://127.0.0.1:61908/assets_lite/horizon/land.png?v=0120be106238e95d8db230ce960061a1defa15ec` |
| health-tests world | 404 | fetch | `http://127.0.0.1:61908/assets_lite/npc4_P1_l0_f0.glb` |
| health-tests world | 404 | fetch | `http://127.0.0.1:61908/assets_lite/npc4_P2_l0_f0.glb` |
| health-tests world | 404 | fetch | `http://127.0.0.1:61908/assets/lechan.glb` |
| health-tests world | 404 | fetch | `http://127.0.0.1:61908/assets_lite/npc4_P2_l0_f1.glb` |
| health-tests world | 404 | fetch | `http://127.0.0.1:61908/assets_lite/audio/ambience/ambience-street.ogg?v=c6b2fab16e144d6d47e8a347e7cb1878009e20db5cdf8d166e566d443315a8e2` |
| health-tests world | 404 | fetch | `http://127.0.0.1:61908/assets/n2s/N1_body_male.glb` |
| health-tests world | 404 | fetch | `http://127.0.0.1:61908/assets/N1_Nam.glb` |
| health-tests world | 404 | image | `http://127.0.0.1:61908/assets/horizon/land.png?v=0120be106238e95d8db230ce960061a1defa15ec` |
| health-tests world | 404 | fetch | `http://127.0.0.1:61908/assets/npc4_P2_l0_f1.glb` |
| health-tests world | 404 | fetch | `http://127.0.0.1:61908/assets/audio/ambience/ambience-street.ogg?v=f78212f8559d9b55bfd0d82a58e35f64c10a12fdbe09a3b4992fe47186d208df` |
| health CLI | 404 | fetch | `http://127.0.0.1:59816/assets_lite/lechan.glb` |
| health CLI | 404 | fetch | `http://127.0.0.1:59816/assets_lite/N1_Nam.glb` |
| health CLI | 404 | image | `http://127.0.0.1:59816/assets_lite/horizon/land.png?v=0120be106238e95d8db230ce960061a1defa15ec` |
| health CLI | 404 | fetch | `http://127.0.0.1:59816/assets_lite/npc4_P1_l0_f0.glb` |
| health CLI | 404 | fetch | `http://127.0.0.1:59816/assets_lite/npc4_P2_l0_f0.glb` |
| health CLI | 404 | fetch | `http://127.0.0.1:59816/assets/lechan.glb` |
| health CLI | 404 | fetch | `http://127.0.0.1:59816/assets_lite/npc4_P2_l0_f1.glb` |
| health CLI | 404 | fetch | `http://127.0.0.1:59816/assets_lite/audio/ambience/ambience-street.ogg?v=c6b2fab16e144d6d47e8a347e7cb1878009e20db5cdf8d166e566d443315a8e2` |
| health CLI | 404 | fetch | `http://127.0.0.1:59816/assets/n2s/N1_body_male.glb` |
| health CLI | 404 | fetch | `http://127.0.0.1:59816/assets/N1_Nam.glb` |
| health CLI | 404 | image | `http://127.0.0.1:59816/assets/horizon/land.png?v=0120be106238e95d8db230ce960061a1defa15ec` |
| health CLI | 404 | fetch | `http://127.0.0.1:59816/assets/npc4_P2_l0_f1.glb` |
| health CLI | 404 | fetch | `http://127.0.0.1:59816/assets/audio/ambience/ambience-street.ogg?v=f78212f8559d9b55bfd0d82a58e35f64c10a12fdbe09a3b4992fe47186d208df` |
| focused-final world | 404 | fetch | `http://127.0.0.1:49241/assets_lite/lechan.glb` |
| focused-final world | 404 | fetch | `http://127.0.0.1:49241/assets_lite/N1_Nam.glb` |
| focused-final world | 404 | image | `http://127.0.0.1:49241/assets_lite/horizon/land.png?v=0120be106238e95d8db230ce960061a1defa15ec` |
| focused-final world | 404 | fetch | `http://127.0.0.1:49241/assets_lite/npc4_P1_l0_f0.glb` |
| focused-final world | 404 | fetch | `http://127.0.0.1:49241/assets_lite/npc4_P2_l0_f0.glb` |
| focused-final world | 404 | fetch | `http://127.0.0.1:49241/assets/lechan.glb` |
| focused-final world | 404 | fetch | `http://127.0.0.1:49241/assets_lite/npc4_P2_l0_f1.glb` |
| focused-final world | 404 | fetch | `http://127.0.0.1:49241/assets_lite/audio/ambience/ambience-street.ogg?v=c6b2fab16e144d6d47e8a347e7cb1878009e20db5cdf8d166e566d443315a8e2` |
| focused-final world | 404 | fetch | `http://127.0.0.1:49241/assets/n2s/N1_body_male.glb` |
| focused-final world | 404 | fetch | `http://127.0.0.1:49241/assets/N1_Nam.glb` |
| focused-final world | 404 | image | `http://127.0.0.1:49241/assets/horizon/land.png?v=0120be106238e95d8db230ce960061a1defa15ec` |
| focused-final world | 404 | fetch | `http://127.0.0.1:49241/assets/npc4_P2_l0_f1.glb` |
| focused-final world | 404 | fetch | `http://127.0.0.1:49241/assets/audio/ambience/ambience-street.ogg?v=f78212f8559d9b55bfd0d82a58e35f64c10a12fdbe09a3b4992fe47186d208df` |
| focused overlap diagnostic | 404 | fetch | `http://127.0.0.1:54986/assets_lite/lechan.glb` |
| focused overlap diagnostic | 404 | fetch | `http://127.0.0.1:54986/assets_lite/N1_Nam.glb` |
| focused overlap diagnostic | 404 | image | `http://127.0.0.1:54986/assets_lite/horizon/land.png?v=0120be106238e95d8db230ce960061a1defa15ec` |
| focused overlap diagnostic | 404 | fetch | `http://127.0.0.1:54986/assets_lite/npc4_P1_l0_f0.glb` |
| focused overlap diagnostic | 404 | fetch | `http://127.0.0.1:54986/assets_lite/npc4_P2_l0_f0.glb` |
| focused overlap diagnostic | 404 | fetch | `http://127.0.0.1:54986/assets/lechan.glb` |
| focused overlap diagnostic | 404 | fetch | `http://127.0.0.1:54986/assets_lite/npc4_P2_l0_f1.glb` |
| focused overlap diagnostic | 404 | fetch | `http://127.0.0.1:54986/assets_lite/audio/ambience/ambience-street.ogg?v=c6b2fab16e144d6d47e8a347e7cb1878009e20db5cdf8d166e566d443315a8e2` |
| focused overlap diagnostic | 404 | fetch | `http://127.0.0.1:54986/assets/n2s/N1_body_male.glb` |
| focused overlap diagnostic | 404 | fetch | `http://127.0.0.1:54986/assets/N1_Nam.glb` |
| focused overlap diagnostic | 404 | image | `http://127.0.0.1:54986/assets/horizon/land.png?v=0120be106238e95d8db230ce960061a1defa15ec` |
| focused overlap diagnostic | 404 | fetch | `http://127.0.0.1:54986/assets/npc4_P2_l0_f1.glb` |
| focused overlap diagnostic | 404 | fetch | `http://127.0.0.1:54986/assets/audio/ambience/ambience-street.ogg?v=f78212f8559d9b55bfd0d82a58e35f64c10a12fdbe09a3b4992fe47186d208df` |
| untouched baseline world | 404 | fetch | `http://127.0.0.1:60977/assets_lite/lechan.glb` |
| untouched baseline world | 404 | fetch | `http://127.0.0.1:60977/assets_lite/N1_Nam.glb` |
| untouched baseline world | 404 | image | `http://127.0.0.1:60977/assets_lite/horizon/land.png?v=0120be106238e95d8db230ce960061a1defa15ec` |
| untouched baseline world | 404 | fetch | `http://127.0.0.1:60977/assets_lite/npc4_P1_l0_f0.glb` |
| untouched baseline world | 404 | fetch | `http://127.0.0.1:60977/assets_lite/npc4_P2_l0_f0.glb` |
| untouched baseline world | 404 | fetch | `http://127.0.0.1:60977/assets/lechan.glb` |
| untouched baseline world | 404 | fetch | `http://127.0.0.1:60977/assets_lite/npc4_P2_l0_f1.glb` |
| untouched baseline world | 404 | fetch | `http://127.0.0.1:60977/assets_lite/audio/ambience/ambience-street.ogg?v=c6b2fab16e144d6d47e8a347e7cb1878009e20db5cdf8d166e566d443315a8e2` |
| untouched baseline world | 404 | fetch | `http://127.0.0.1:60977/assets/n2s/N1_body_male.glb` |
| untouched baseline world | 404 | fetch | `http://127.0.0.1:60977/assets/N1_Nam.glb` |
| untouched baseline world | 404 | image | `http://127.0.0.1:60977/assets/horizon/land.png?v=0120be106238e95d8db230ce960061a1defa15ec` |
| untouched baseline world | 404 | fetch | `http://127.0.0.1:60977/assets/npc4_P2_l0_f1.glb` |
| untouched baseline world | 404 | fetch | `http://127.0.0.1:60977/assets/audio/ambience/ambience-street.ogg?v=f78212f8559d9b55bfd0d82a58e35f64c10a12fdbe09a3b4992fe47186d208df` |

Health missing external model/audio inputs may be explicitly optional under the existing health harness; raw completed statuses and console locations remain visible. This exception is not used by the FULL GPU lane. The two older host-only 404s from before this job have no retained URL list, remain unattributed, and are not claimed explained by these new measurements.

## Item 4 / A5 — selected tests and baseline classification

Untouched job-start focused run preceded every repository edit: 63 tests, 59 pass, 2 fail, 2 actual browser ENV skips. `focused-base.log` proves the two named Windows baseline failures; its ENV skips were not used as health acceptance evidence. Later configured browser tests ran with the Chrome/PW paths above.

```sh
timeout 1800s node C:/Users/Admin/hp-world-work/box-attach/primer/test_select.mjs --base noibo --merge-base --concurrency 1 --run
timeout 1200s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb2c_*.test.mjs tests/gfx_xb2a_provides.test.mjs tests/gfx_xb3_static.test.mjs
timeout 180s node --test --test-concurrency=1 tests/gfx_xb2chfu_gateb.test.mjs
```

noibo advanced during measurement. `--merge-base` pins the selector to exact job-start `86e74a258e4a892d9d9659740310d4393d950f3c` rather than importing unrelated new changes. `test-select-final-plan.json` asserts full=false and selects 40/1307 files. The full suite was never run. The literal selector result is:

```text
TEST_SELECT pass=326 fail=85 files=40 ms=908517 skip=19
```

| Run | Exit | Evidence |
| --- | --- | --- |
| test-select | 1 | test-select.log / test-select-command.json |
| gateb-final-test | 0 | gateb-final-test.log / gateb-final-test-command.json |
| focused-final | 1 | focused-final.log / focused-final-command.json |

Clean focused repeat: FAIL / not measured. The focused attempts were interrupted by external Chrome overlap; neither is accepted as clean evidence.

| Diagnostic attempt | Disposition | Evidence |
| --- | --- | --- |
| focused-overlap-diagnostic | UNCLEAN-ENV: external Chrome overlap; own browser stopped; excluded from accepted focused evidence | C:\Users\Admin\hp-world-work\jobs-out\XB2cHFU3\focused-overlap-diagnostic |

Selector completion required cleanup of its already-failed I1e interval fixture: the test left its owned child tree alive and held the test file open. Only that ancestry- and start-time-verified fixture tree was terminated after the failure was recorded; assertions and deadlines were unchanged and the test remains FAIL. test-fixture-cleanup.jsonl retains identities/actions. The same cleanup is recorded if the untouched-baseline rerun leaks its fixture.

At selector completion, the global Chrome check observed PID49496 / parent47336, started 12:05:56.957352 UTC (iGPU command line). Its ownership was not established after it exited, and it is not claimed as this job’s dGPU measurement. The next browser was blocked; focused/new tests resumed under a fresh QUIET check after it closed. test-select-command.json retains the full process list/command line; remaining-tests.log and focused-final-command.json retain the resumed command. The completed selector was not rerun.

Host isolation outcomes: the first focused attempt reached two simultaneous browser parents after a separate host iGPU capture began; this job stopped only its verified browser PID47948. A 30-minute retry window could not hold a 60-second empty interval and launched no browser. The later actual focused repeat started at 13:29:07.724 UTC after a stable interval, then another external launch caused the overlap guard to stop this job’s browser. The untouched-baseline health attempt was likewise interrupted at 13:20:45.329 UTC when an external iGPU Chrome started. Native-clock cache/worker data from these interrupted attempts is diagnostic. focused-overlap-stop.json, focused-final-overlap-stop.json, base-failure-tests_gfx_xb2c_health.test.mjs-overlap-stop.json, focused-retry-quiet.jsonl, final-test-opportunity.json and baseline-after-focus.json retain the complete sequence. Capture work ended after these isolation failures; no further browser capture was started.

Every distinct failing test name from selector, focused-final, the configured health test and final new-unit run is classified below. Baseline reruns use a clean detached worktree of exact job-start noibo at `trees/job-base-git`; this preserves Git-dependent test behavior. The separate archive used for the negative control was restored after removing only the temporary new-test fixture, preserving its hash/proof in gateb-fails-on-base.json and baseline-negative-fixture-cleanup.json. Only failing files were rerun, with serial Node test concurrency and per-file timeouts. `failure-classification.json` stores commands, exact names and matching baseline evidence; the health failure additionally requires identical error/site/profile fingerprints.

| Distinct failing test name | Test file | Classification | Baseline evidence |
| --- | --- | --- | --- |
| `build plan checks manifest-injected banned files and intentionally omitted LM literals` | tests/a1_release_guard.test.mjs | BASE-OWNED | base-failure-tests_a1_release_guard.test.mjs.log |
| `E10 every pinned Git, host or box input declares its environment contract` | tests/e10_hermetic_census.test.mjs | BASE-OWNED | base-failure-tests_e10_hermetic_census.test.mjs.log |
| `vendor integrity, inert runtime imports, game isolation and WebGL2-only new code` | tests/gfx_ktx2.test.mjs | BASE-OWNED | base-failure-tests_gfx_ktx2.test.mjs.log |
| `tests/gfx_x0es2_publication.test.mjs` | tests/gfx_x0es2_publication.test.mjs | BASE-OWNED | base-failure-tests_gfx_x0es2_publication.test.mjs.log |
| `tests/gfx_x0es3_repairs.test.mjs` | tests/gfx_x0es3_repairs.test.mjs | BASE-OWNED | base-failure-tests_gfx_x0es3_repairs.test.mjs.log |
| `NX79 lifetime: the existing capture consumer settles success and cancellation without owned leftovers` | tests/net/nx79_road_scope_lifetime.test.mjs | BASE-OWNED | base-failure-tests_net_nx79_road_scope_lifetime.test.mjs.log |
| `complete original consumer with absent host archives and unrelated cwd` | tests/nx87_overlap_fixture_contract.test.mjs | BASE-OWNED | base-failure-tests_nx87_overlap_fixture_contract.test.mjs.log |
| `complete original consumer with misleading host archives and unrelated cwd` | tests/nx87_overlap_fixture_contract.test.mjs | BASE-OWNED | base-failure-tests_nx87_overlap_fixture_contract.test.mjs.log |
| `all 32 actual spec mutations fail their relevant original assertion and restore cleanly` | tests/nx87_overlap_fixture_contract.test.mjs | BASE-OWNED | base-failure-tests_nx87_overlap_fixture_contract.test.mjs.log |
| `missing and inherited-missing inputs fail explicitly in the complete original consumer` | tests/nx87_overlap_fixture_contract.test.mjs | BASE-OWNED | base-failure-tests_nx87_overlap_fixture_contract.test.mjs.log |
| `deadline and abort reap owned descendants and close supervisor handles` | tests/nx87_overlap_fixture_contract.test.mjs | BASE-OWNED | base-failure-tests_nx87_overlap_fixture_contract.test.mjs.log |
| `G3a current port integration boundary: default graph, flag, inert imports and contracts` | tests/v2/g3a_isolation.test.mjs | BASE-OWNED | base-failure-tests_v2_g3a_isolation.test.mjs.log |
| `G3c current port integration boundary: default graph, flag, inert imports and contracts` | tests/v2/g3c_isolation.test.mjs | BASE-OWNED | base-failure-tests_v2_g3c_isolation.test.mjs.log |
| `G7 schema: public migrations keep all seven homes in game; game mode installs server_only` | tests/v2/g7_schema.test.mjs | BASE-OWNED | base-failure-tests_v2_g7_schema.test.mjs.log |
| `G7 schema: game migrations keep all seven homes in game; game mode installs server_only` | tests/v2/g7_schema.test.mjs | BASE-OWNED | base-failure-tests_v2_g7_schema.test.mjs.log |
| `I1e overlay adds real content, kit and wasm without changing public plan or its policy` | tests/v2/i1e_activation.test.mjs | BASE-OWNED | base-failure-tests_v2_i1e_activation.test.mjs.log |
| `I1e refuses missing resources, forbidden payload and provenance violations` | tests/v2/i1e_activation.test.mjs | BASE-OWNED | base-failure-tests_v2_i1e_activation.test.mjs.log |
| `I1e exact pinned public refusals pass; a new refusal, duplicate or required gap still aborts` | tests/v2/i1e_activation.test.mjs | BASE-OWNED | base-failure-tests_v2_i1e_activation.test.mjs.log |
| `I1e attached GLBs require an externally pinned manifest and exact bytes` | tests/v2/i1e_activation.test.mjs | BASE-OWNED | base-failure-tests_v2_i1e_activation.test.mjs.log |
| `I1e only writes a fresh explicit evidence directory, preserving existing paths` | tests/v2/i1e_activation.test.mjs | BASE-OWNED | base-failure-tests_v2_i1e_activation.test.mjs.log |
| `I1e smoke timeout cleans a real detached grandchild before returning` | tests/v2/i1e_activation.test.mjs | BASE-OWNED | base-failure-tests_v2_i1e_activation.test.mjs.log |
| `NX07 migration scope: migration 220 target accepts current catch-up` | tests/v2/nx07_migration_scope.test.mjs | BASE-OWNED | base-failure-tests_v2_nx07_migration_scope.test.mjs.log |
| `NX07 migration scope: G9r migration 240 target accepts current catch-up` | tests/v2/nx07_migration_scope.test.mjs | BASE-OWNED | base-failure-tests_v2_nx07_migration_scope.test.mjs.log |
| `NX07 migration scope: unrelated forward DDL and fresh-history negative mutations` | tests/v2/nx07_migration_scope.test.mjs | BASE-OWNED | base-failure-tests_v2_nx07_migration_scope.test.mjs.log |
| `NX21 ordinary G3a/G3c consumers need no historical revision` | tests/v2/nx21_port_isolation.test.mjs | BASE-OWNED | base-failure-tests_v2_nx21_port_isolation.test.mjs.log |
| `registry-flag-defeated / G3a` | tests/v2/nx21_port_isolation.test.mjs | BASE-OWNED | base-failure-tests_v2_nx21_port_isolation.test.mjs.log |
| `registry-flag-defeated / G3c` | tests/v2/nx21_port_isolation.test.mjs | BASE-OWNED | base-failure-tests_v2_nx21_port_isolation.test.mjs.log |
| `eager-registration / G3a` | tests/v2/nx21_port_isolation.test.mjs | BASE-OWNED | base-failure-tests_v2_nx21_port_isolation.test.mjs.log |
| `eager-registration / G3c` | tests/v2/nx21_port_isolation.test.mjs | BASE-OWNED | base-failure-tests_v2_nx21_port_isolation.test.mjs.log |
| `eager-mount / G3a` | tests/v2/nx21_port_isolation.test.mjs | BASE-OWNED | base-failure-tests_v2_nx21_port_isolation.test.mjs.log |
| `eager-mount / G3c` | tests/v2/nx21_port_isolation.test.mjs | BASE-OWNED | base-failure-tests_v2_nx21_port_isolation.test.mjs.log |
| `frame-slot / G3a` | tests/v2/nx21_port_isolation.test.mjs | BASE-OWNED | base-failure-tests_v2_nx21_port_isolation.test.mjs.log |
| `frame-slot / G3c` | tests/v2/nx21_port_isolation.test.mjs | BASE-OWNED | base-failure-tests_v2_nx21_port_isolation.test.mjs.log |
| `frame-api-removal / G3a` | tests/v2/nx21_port_isolation.test.mjs | BASE-OWNED | base-failure-tests_v2_nx21_port_isolation.test.mjs.log |
| `frame-api-removal / G3c` | tests/v2/nx21_port_isolation.test.mjs | BASE-OWNED | base-failure-tests_v2_nx21_port_isolation.test.mjs.log |
| `frame-layout / G3a` | tests/v2/nx21_port_isolation.test.mjs | BASE-OWNED | base-failure-tests_v2_nx21_port_isolation.test.mjs.log |
| `frame-layout / G3c` | tests/v2/nx21_port_isolation.test.mjs | BASE-OWNED | base-failure-tests_v2_nx21_port_isolation.test.mjs.log |
| `design-cap / G3a` | tests/v2/nx21_port_isolation.test.mjs | BASE-OWNED | base-failure-tests_v2_nx21_port_isolation.test.mjs.log |
| `design-cap / G3c` | tests/v2/nx21_port_isolation.test.mjs | BASE-OWNED | base-failure-tests_v2_nx21_port_isolation.test.mjs.log |
| `producer-cap-breach / G3a` | tests/v2/nx21_port_isolation.test.mjs | BASE-OWNED | base-failure-tests_v2_nx21_port_isolation.test.mjs.log |
| `producer-cap-breach / G3c` | tests/v2/nx21_port_isolation.test.mjs | BASE-OWNED | base-failure-tests_v2_nx21_port_isolation.test.mjs.log |
| `guarded-enabled-only-import / G3a` | tests/v2/nx21_port_isolation.test.mjs | BASE-OWNED | base-failure-tests_v2_nx21_port_isolation.test.mjs.log |
| `guarded-enabled-only-import / G3c` | tests/v2/nx21_port_isolation.test.mjs | BASE-OWNED | base-failure-tests_v2_nx21_port_isolation.test.mjs.log |
| `innocuous-props-implementation / G3a` | tests/v2/nx21_port_isolation.test.mjs | BASE-OWNED | base-failure-tests_v2_nx21_port_isolation.test.mjs.log |
| `innocuous-props-implementation / G3c` | tests/v2/nx21_port_isolation.test.mjs | BASE-OWNED | base-failure-tests_v2_nx21_port_isolation.test.mjs.log |
| `crane-layout-bounds / G3a` | tests/v2/nx21_port_isolation.test.mjs | BASE-OWNED | base-failure-tests_v2_nx21_port_isolation.test.mjs.log |
| `crane-layout-bounds / G3c` | tests/v2/nx21_port_isolation.test.mjs | BASE-OWNED | base-failure-tests_v2_nx21_port_isolation.test.mjs.log |
| `CRLF-text / G3a` | tests/v2/nx21_port_isolation.test.mjs | BASE-OWNED | base-failure-tests_v2_nx21_port_isolation.test.mjs.log |
| `CRLF-text / G3c` | tests/v2/nx21_port_isolation.test.mjs | BASE-OWNED | base-failure-tests_v2_nx21_port_isolation.test.mjs.log |
| `NX21 mutations and positive controls execute through BOTH old consumers` | tests/v2/nx21_port_isolation.test.mjs | BASE-OWNED | base-failure-tests_v2_nx21_port_isolation.test.mjs.log |
| `NX21 source export has no Git, tags, ancestors or git executable` | tests/v2/nx21_port_isolation.test.mjs | BASE-OWNED | base-failure-tests_v2_nx21_port_isolation.test.mjs.log |
| `NX21 writes its complete executable proof matrix` | tests/v2/nx21_port_isolation.test.mjs | BASE-OWNED | base-failure-tests_v2_nx21_port_isolation.test.mjs.log |
| `NX47 shipped port/service outputs have no missing runtime asset references` | tests/v2/nx47_layout_provenance.test.mjs | BASE-OWNED | base-failure-tests_v2_nx47_layout_provenance.test.mjs.log |
| `NX47 runtime leaf removal still fails the unchanged release checker` | tests/v2/nx47_layout_provenance.test.mjs | BASE-OWNED | base-failure-tests_v2_nx47_layout_provenance.test.mjs.log |
| `NX48 complete producer pair roundtrips through the unchanged attached-hashes fallback` | tests/v2/nx48_asset_manifest.test.mjs | BASE-OWNED | base-failure-tests_v2_nx48_asset_manifest.test.mjs.log |
| `NX48 fallback still rejects raw-byte tamper, wrong/missing digest, missing and duplicate rows` | tests/v2/nx48_asset_manifest.test.mjs | BASE-OWNED | base-failure-tests_v2_nx48_asset_manifest.test.mjs.log |
| `NX48 producer has no implicit effect on normal planning, building or refusal partition` | tests/v2/nx48_asset_manifest.test.mjs | BASE-OWNED | base-failure-tests_v2_nx48_asset_manifest.test.mjs.log |
| `NX75 lifetime: actual NX07 target cancellation drains startup before the next target` | tests/v2/nx75_migration_fixture_lifetime.test.mjs | BASE-OWNED | base-failure-tests_v2_nx75_migration_fixture_lifetime.test.mjs.log |
| `NX75 lifetime: actual G7 startup cancellation closes the acquired DB before game mode starts` | tests/v2/nx75_migration_fixture_lifetime.test.mjs | BASE-OWNED | base-failure-tests_v2_nx75_migration_fixture_lifetime.test.mjs.log |
| `NX75 lifetime: acquisition, assertion and cleanup faults retain ownership and rejection` | tests/v2/nx75_migration_fixture_lifetime.test.mjs | BASE-OWNED | base-failure-tests_v2_nx75_migration_fixture_lifetime.test.mjs.log |
| `NX75 lifetime: unsupported supervisor hosts fail explicitly before starting a target` | tests/v2/nx75_migration_fixture_lifetime.test.mjs | BASE-OWNED | base-failure-tests_v2_nx75_migration_fixture_lifetime.test.mjs.log |
| `NX75 lifetime: parent exit and deadline both reap detached owners before scratch removal` | tests/v2/nx75_migration_fixture_lifetime.test.mjs | BASE-OWNED | base-failure-tests_v2_nx75_migration_fixture_lifetime.test.mjs.log |
| `quest release compression preserves the public ESM API and practice observations` | tests/pages/build_pages.test.mjs | BASE-OWNED | base-failure-tests_pages_build_pages.test.mjs.log |
| `đồ thị tham chiếu: import thiếu → báo; importmap; chú thích không tính` | tests/pages/build_pages.test.mjs | BASE-OWNED | base-failure-tests_pages_build_pages.test.mjs.log |
| `kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD` | tests/pages/build_pages.test.mjs | BASE-OWNED | base-failure-tests_pages_build_pages.test.mjs.log |
| `kế hoạch dựng từ HEAD: phông woff2 + biểu tượng PNG là kind 'bin' (chép nguyên byte, không qua chuỗi UTF-8)` | tests/pages/build_pages.test.mjs | BASE-OWNED | base-failure-tests_pages_build_pages.test.mjs.log |
| `buildPages (repo git tạm): tệp nhị phân trong dist TRÙNG TỪNG BYTE blob git; tệp không UTF-8 với đuôi lạ → TỪ CHỐI` | tests/pages/build_pages.test.mjs | BASE-OWNED | base-failure-tests_pages_build_pages.test.mjs.log |
| `kế hoạch dựng với manifest cho phép audit/** → có lỗi, buildPages sẽ không ghi` | tests/pages/build_pages.test.mjs | BASE-OWNED | base-failure-tests_pages_build_pages.test.mjs.log |
| `deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản` | tests/pages/build_pages.test.mjs | BASE-OWNED | base-failure-tests_pages_build_pages.test.mjs.log |
| `gỡ chú thích bằng esbuild: js gỡ hết (giữ chuỗi giống chú thích), lib/ giữ giấy phép, HTML gỡ <!-- --> + chú thích script/style nội tuyến` | tests/pages/build_pages.test.mjs | BASE-OWNED | base-failure-tests_pages_build_pages.test.mjs.log |
| `SDK Node instruction strings are not imports; real ws imports are blocked` | tests/pages/build_pages.test.mjs | BASE-OWNED | base-failure-tests_pages_build_pages.test.mjs.log |
| `REL1 new URL directory bases are not file edges; file URLs and HTML directory links still are` | tests/pages/build_pages.test.mjs | BASE-OWNED | base-failure-tests_pages_build_pages.test.mjs.log |
| `REL2 R2: only exact non-sign literals in js/act3d/chess-set-data.js are allowed` | tests/pages/rel2_release_blockers.test.mjs | BASE-OWNED | base-failure-tests_pages_rel2_release_blockers.test.mjs.log |
| `REL2 R3: only exact non-sign literals in js/act3d/textures.js are allowed` | tests/pages/rel2_release_blockers.test.mjs | BASE-OWNED | base-failure-tests_pages_rel2_release_blockers.test.mjs.log |
| `REL2 R4: only exact non-sign literals in js/guide.js are allowed` | tests/pages/rel2_release_blockers.test.mjs | BASE-OWNED | base-failure-tests_pages_rel2_release_blockers.test.mjs.log |
| `REL2 OTHER ACT1F: only exact non-sign literals in js/act3d/chess-pieces.js are allowed` | tests/pages/rel2_release_blockers.test.mjs | BASE-OWNED | base-failure-tests_pages_rel2_release_blockers.test.mjs.log |
| `REL2 scoped sign exceptions never allow the same literal in another file` | tests/pages/rel2_release_blockers.test.mjs | BASE-OWNED | base-failure-tests_pages_rel2_release_blockers.test.mjs.log |
| `REL2 fishing source has no missing module or static asset reference` | tests/pages/rel2_release_blockers.test.mjs | BASE-OWNED | base-failure-tests_pages_rel2_release_blockers.test.mjs.log |
| `REL2 R7: the real planBuild text path strips fixture references from the release` | tests/pages/rel2_release_blockers.test.mjs | BASE-OWNED | base-failure-tests_pages_rel2_release_blockers.test.mjs.log |
| `REL2 R7 guard: all shipped references resolving into tests/ are refused, even unreferenced modules` | tests/pages/rel2_release_blockers.test.mjs | BASE-OWNED | base-failure-tests_pages_rel2_release_blockers.test.mjs.log |
| `REL2 R7 guard: an exact include cannot ship a file under tests/` | tests/pages/rel2_release_blockers.test.mjs | BASE-OWNED | base-failure-tests_pages_rel2_release_blockers.test.mjs.log |
| `safe IDs Unicode round-trip collision detection, no truncation and unsafe paths` | tests/voice_qa/contracts.test.mjs | BASE-OWNED | base-failure-tests_voice_qa_contracts.test.mjs.log |
| `containment rejects a generation root reached through a symlink ancestor` | tests/voice_qa/contracts.test.mjs | BASE-OWNED | base-failure-tests_voice_qa_contracts.test.mjs.log |
| `citygen data is identical with geometry skipping on/off on 128 seeded real RB records` | tests/gfx_xb2c_citygen.test.mjs | BASE-OWNED | focused-base.log |
| `browser world cache: reload after streamed LOD0 has hits and no worker/cache/GL timeouts` | tests/gfx_xb2c_health.test.mjs | UNCLASSIFIED | base-failure-tests_gfx_xb2c_health.test.mjs.log |
| `XB3 is isolated, worker-safe helpers and checked r186 shader targets` | tests/gfx_xb3_static.test.mjs | BASE-OWNED | focused-base.log |

Failure audit: 85 distinct names are BASE-OWNED; 1 remain UNCLASSIFIED. 82 static failure records match declaration, error class/code and assertion site. The two module-level imports have the same MODULE_NOT_FOUND head and producer site; the nested NX21 parent has the same 24 failing child assertions. special-failure-proof.json pass=true; failure-detail-comparison.json contains the individual fingerprints. Health ownership requires a clean baseline plus the same error/site/profile, which the interrupted baseline does not supply. The original clean candidate health failure remains UNCLASSIFIED; it is never labelled base-owned by name alone.

New Gate B unit result: 28/28 pass, zero skip. The exact final test on the untouched archive fails with ERR_MODULE_NOT_FOUND because `tools/qa/gfx/xb2chfu_gateb.mjs` is absent at the job base; `gateb-fails-on-base.json/log` records that negative control. Independent blind/edge reviews were read-only and used no browser; retained fixes and disposition are in `review-triage.md`.

## Scope and final self-review

Repository changes are limited to the new Gate B tool/test, this report, the single STATUS line of `docs/XB2cH_REPORT.md` and one EOF section in `KNOWLEDGE.md`. Runtime/cache were unchanged, so the conditional GPU diag is not required. No generated data, production asset/package, probe/comparator, deadline or threshold edit; no push or deployment. `self_review.md` is the mandatory final audit with exact commands and evidence for A1–A5, the write set, brand scan, contract precheck, Provides expressions, process cleanup and released lock.

Commit subjects damaged by an early shell encoding conversion were corrected only within this job’s unpublished linear commits; tree hashes were preserved. `commit-message-repair.json` records the mapping. Every phase commit retains the required coauthor trailer.

Final self-review at 2026-11-11T13:56Z: all 13 audit checks PASS. Brand scan has zero hits and zero stale entries; contract precheck and both Provides expressions pass. The five-file write set, KNOWLEDGE EOF-only change, parent STATUS-only change, identical report copies and zero lowercase unfinished markers pass. CIM observed zero Chrome processes; both dGPU slots were free and QUIET was removed. These checks preserve the measured A4/A5 failures and the NO-GO verdict. Evidence: `self_review.md`, `self-review.json`, `final-*.json` and `final-*.log` under the evidence root.

## Continuation handoff — XB2cHFU3c (2026-11-11)

Resumed `fix/XB2cHFU3c` from committed head `88c85ce649d5687d207aa786fc5216c653785627`. The earlier measurements, strict comparisons, selected-test run and named failure classification above are retained as measured evidence. This continuation completes report delivery; A1–A5 results and the measured NO-GO reasons are unchanged.

At continuation validation, `noibo` resolved to `13742471394ffe6f8130098fed66e3e2156ffd38`. `git merge-base --is-ancestor noibo HEAD` exits 1 because noibo advanced independently; the original job-start noibo `86e74a258e4a892d9d9659740310d4393d950f3c` is an ancestor (exit 0) and remains the merge base. `continuation/provenance.json`, `continuation/diff-stat-noibo.log` and `continuation/diff-stat-original-noibo.log` preserve both the requested current-ref comparison and the five-file job delta. The unrelated noibo changes are not introduced into these pinned captures.

Fresh final Gate B unit validation passes 28/28, zero skip. The identical test fails with ERR_MODULE_NOT_FOUND on a fresh archive of the current `noibo` above because the new Gate B module is absent; the temporary test fixture is removed afterward. Commands are bounded to 180 seconds: `node --test --test-concurrency=1 tests/gfx_xb2chfu_gateb.test.mjs` in this worktree and the archived noibo tree. Evidence: `continuation/gateb-final.log`, `continuation/gateb-fails-on-noibo.log`, their command JSON files and `continuation/test-proof.json`. The first extraction command used an absolute Windows archive path that GNU tar interpreted as remote; the successful relative-path retry and original failure are both retained.

The completed selector result remains `TEST_SELECT pass=326 fail=85 files=40 ms=908517 skip=19`, from the recorded `--base noibo --merge-base --concurrency 1 --run` command. The original selected run and captures were already committed and are reused as requested. No browser is launched by this continuation. Owner appearance stays PENDING-OWNER.

Queue delivery paths are `C:/Users/Admin/hp-world-work/jobs-out/XB2cHFU3/XB2cHFU3_REPORT.md` and `C:/Users/Admin/hp-world-work/jobs-out/XB2cHFU3c/XB2cHFU3c_REPORT.md`; both contain the complete report and final STATUS. The original `XB2cHFU_REPORT.md` evidence copy is also refreshed.

Continuation final self-review: 14 closure checks PASS. Brand scan has zero hits/stale entries; precheck and both Provides expressions pass. The inherited five-file scope, report-only continuation, KNOWLEDGE EOF-only change and parent STATUS-only change pass. No job browser remains, dGPU locks are released and QUIET is absent. The current global observation contains nine external Chrome processes and is recorded in `continuation/audit-chrome.log`; this continuation launched zero browsers. Evidence: `continuation/self-review.json` and the refreshed `self_review.md`. These closure checks preserve A4/A5 FAIL and the measured NO-GO.

## Review follow-up — XB2cHFU3cFU (2026-11-11)

This section supersedes the OFF-null validator diagnosis above; previous host observations and failures remain historical evidence. Scope is measurement/tool/docs only. Preconditions were checked from file contents before all edits: both exported functions exist and the report ended `STATUS: NO-GO`. The supplied clean noibo snapshot is `985d926872fbcf9d43141ac6929772414650ef66`; no Windows worktree, remote, or earlier host evidence bundle is available in this offline box. Evidence for this follow-up is `/work/evidence/xb2chfu3cfu/`.

### Validator and renderer DPR decision

Item 1 now accepts an explicitly observed null graphics profile only with `kits === false`; tier, requested device, hardware renderer, dimensions and all error rules remain binding. Item 6 accepts OFF null reload profiles without inventing a runtime profile, and still requires both lanes, matching tier/origin, two same-profile loads, one-browser audit and empty error observations. ON null/missing profiles still fail. Item 2's environment/settings and pair-equality rules are retained, so fixing item 1/6 alone does not establish overall Gate B PASS.

The measured product cap remains phone context DPR3 → renderer DPR1 OFF / DPR1.5 ON, drawing buffers 390×844 / 585×1266. A 1170×2532 browser screenshot proves context DPR3 only. PC remains renderer DPR1 at 1280×720. No renderer or runtime source is changed.

| Decision for owner | Choices | Present policy |
| --- | --- | --- |
| Gate B renderer DPR requirement | Accept the product pixel-ratio cap (phone OFF 1 / ON 1.5), or require uncapped renderer DPR3 (1170×2532) in a separate renderer-owned job. | PENDING-OWNER; default remains requested DPR with no override. |

`checklistVerdict(rows, {expectedRendererDpr: {'pc-off':1, 'pc-on':1, 'phone-off':1, 'phone-on':1.5}})` explicitly selects the cap policy for items 1/2. A positive finite number may set one value for all lanes; omitted mapping entries keep their requested DPR. Context DPR still must equal the request, and drawing-buffer dimensions must equal `floor(viewport × expectedRendererDpr)`. Null, nonnumeric and nonpositive values fail. This parameter records a decision; its existence does not imply owner approval or waive other gates.

### LOD0 coverage: retained lists, radius and a proposed route

The host report records 2 PC / 3 phone LOD0 cells in the final day/night frames. Its traversal summary actually says PC max 1 / phone max 3; these are different observation times, not a new PC max of 2. Exact list sources remain `C:/Users/Admin/hp-world-work/jobs-out/XB2cHFU3/gateb-final/{t3,t1}-on/result.json`, `captures[].snapshot.residentCells` and `inspectionCaptures[].snapshot.residentCells`, with `residentBuildings`, `kitsState.cells`, `budget`, `budgetMatchesInitial` and `budgetSourceHashes`. Those JSON files were not supplied here (`host-evidence-availability.json`), so this job cannot quote their IDs or assert which queued cell was missing. The previous sentence claiming lists were saved for **every traversal stop** was too broad: the old `traverseStreet` persisted counts/budget/queue but dropped its snapshot's resident lists. The tool now saves `residentCells` and `residentBuildings` at each future traversal stop; no prior measurement is reconstructed.

Unchanged source contracts: cells are 300 m; T3 radii are [90,450] m and T1 [25,250] m; LOD hysteresis is 8%; the Start packet is four buildings. LOD0 is enqueued for a cell when a selected building centroid is within r0+300 (390 m PC / 325 m phone), while interest retention is based on cell bounds within r1+300 (750 / 550 m). Detail outside interest can fade to LOD2 and be evicted, so a -600→+600 linear out-and-back traversal is not a cumulative count of every cell visited. LOD1/shell work also precedes non-viewer LOD0 jobs; each stop only allowed 1.8 s plus three renders and the final wait was 45 s. Cache LRU caps (96 MiB T3 / 16 MiB T1) concern persistence and are not a hard resident-cell-count limit.

The radii alone do **not** prove a hard 2/3-cell maximum. Static full-plan analysis at [0,202] finds 11 PC / 8 phone cells with centroids in the prefetch radius. Runtime selection, completed uploads, queue and evictions must be correlated with the saved lists to determine the exact shortfall; that attribution remains unverified without the host raw data. `lod0-static.mjs`, `lod0-static-plan.json` and `lod0-static.log` preserve this independent calculation and its limits; it uses all nondead kit-plan records, not the live selected set.

Proposed only: use eye [0.9,3.6,287.3], yaw 1.687151492, pitch 0, FOV62 on Phố Lê Chân. Full-plan centroid distances admit the same 12 potential LOD0 packets for both profiles, all ≤319.3 m: `-1,-1; 0,-1; -2,0; -1,0; 0,0; 1,0; -2,1; -1,1; 0,1; 1,1; -1,2; 0,2` (prefix `lod0:`). A street-stop circuit can target Nguyễn Đức Cảnh (-143.3,190.7), Mê Linh (-170.7,427.6), Hai Bà Trưng (-411,531.3), Hồ Sen (-115.9,732.3), Chợ Con (128.4,829.2), Hai Bà Trưng (125,424), Trần Phú (114,126), Phan Chu Trinh (153.9,-113.4), Kỳ Đồng (-160.8,-102.9), Trạng Trình (-471.5,143.5), Lương Khánh Thiện (471.7,164), Lê Lợi (512.6,504.6), then return to the proposed pose. Follow connected road segments rather than straight lines between stops; physical walkability and live selection are unverified. Wait for viewer-cell publication at each stop and, on return, for the queue/uploads to settle, then count ten **simultaneous** resident LOD0 packets with full lists. Keep radii, streaming/cache budgets and deadlines unchanged. Ten packets is a coverage proposal; it is not a claim of ten simultaneously visible LOD0 facades within the 25/90 m near radii. No pose, route or budget change is applied.

### Quiet-window health comparison

The requested named world-health test has a **BASE-OWNED / INTERMITTENT** observed failure on the supplied noibo snapshot; the branch re-run is PASS. This is not a candidate regression or proof that this tool-only change repairs the runtime. Both runs use identical health/runtime bytes (`runtime-health-unchanged.json`), native clocks and unchanged 1500/30000 ms deadlines. The older Windows renderer-readiness-timeout fingerprint was not reproduced; its original raw trace is not available here, so it is not relabelled as this worker timeout.

| Quiet run | UTC window | Exit | T1 first/reload | T3 first/reload | Second-load cache hits T1/T3 | Cache errors T1/T3 | Worker timeouts T1/T3 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| untouched supplied noibo | 14:25:33–14:48:52 | 1 | PASS/PASS | PASS/FAIL | 5/0 | 0/2 | 0/1 |
| branch | 14:51:02–15:06:34 | 0 | PASS/PASS | PASS/PASS | 9/10 | 0/0 | 0/0 |

Base T3 reload fails at `tests/gfx_xb2c_health.test.mjs:46` (`result.pass` false): worker request `lod0`, boot cell `0,0`, 451 buildings, one timeout, fallback “kit worker timeout”, second cache hits 0 / misses 7 / errors 2 (“worker unavailable”). All eight observed loads entered solo and streamed the non-boot target, with empty page/console/HTTP/requestfailed/GL-upload error arrays. Neither test was skipped. `baseline/test.log`, `candidate/test.log`, each `world/health.json`, `command.json` and `chrome-processes.jsonl`, plus `health-comparison.json`, preserve the full outcome and process ancestry. Both windows had at most one browser root, zero foreign Chrome and zero active Chrome afterward; the baseline Git status was clean after measurement. The selector started only after the candidate browser closed.

Commands (identical test-name pattern on both trees):

```sh
CHROME_PATH=/usr/bin/chromium PW_PATH=/usr/local/lib/node_modules/playwright-core/index.mjs NODE_PATH=/usr/local/lib/node_modules XB2CHF_HEALTH_OUT=/work/evidence/xb2chfu3cfu/baseline node --test --test-concurrency=1 --test-name-pattern '^browser world cache: reload after streamed LOD0' tests/gfx_xb2c_health.test.mjs
# Same command, XB2CHF_HEALTH_OUT=/work/evidence/xb2chfu3cfu/candidate, after tool/test changes.
```

New health resident lists are saved independently of the unavailable original street lists: branch T1 first/reload `lod0:0,0`, `lod0:1,-6`, `lod0:0,-6` (3); branch T3 first/reload `lod0:0,0`, `lod0:0,-6` (2). This sparse persistence route is **not** the original [0,3.6,202] art/coverage pose. Count differences reflect observed resident packets, not a raised radius/budget. The harness holds rAF while streaming and disables software MSAA, then resumes six real renders. These are SwiftShader functionality results, not performance or visual-color measurements. The name pattern deselects the other two declarations; it does not convert an ENV skip to evidence.

### T3 21:00 near-right facade — PENDING-OWNER

The owner finding is retained: `C:/Users/Admin/hp-world-work/jobs-out/XB2cHFU3c/owner/t3-on-night.png` versus `t3-off-night.png` shows a near-right shopfront clipping to a white emissive slab with broad bloom, while the “CÀ PHÊ” sign and lit upper windows go dark. These PNGs were not attached, so the finding is owner-supplied and its clipped-pixel fraction is UNMEASURED here. The earlier 19:30 ROI lower-bound pass does not approve this 21:00 appearance.

The Gate B tool adds `luminanceCeiling(decodedRgba, {x,y,width,height})`. It decodes sRGB bytes to linear RGB, computes Rec.709 luminance, and reports `aboveCeiling / pixels` for luminance strictly >0.98. The conservative interpretation of ~0 is exactly zero clipped pixels. `--near-right-roi x,y,width,height` supplies native-PNG pixel coordinates; freeze the same near-right shopfront rectangle on the paired pose before examining ON, excluding sky/minimap and covering the broad facade rather than one sign pixel. There is no guessed rectangle or silent whole-frame fallback. Missing/invalid/transparent ROI fails. Capture saves ROI, dimensions, count/fraction, PNG path and SHA256; item 2 requires a valid T3 ON night result, and the contact sheet shows it. Existing saved rows lack the new observation and therefore cannot be promoted to PASS. Item 5 remains PENDING-OWNER even when the ceiling passes; dark signs/windows need a separate appearance judgment.

Proposed, **unapplied**, separate owner-gated patch for `js/gfx/kits/runtime.js`: trace the actual near-right sign/face material and additive emission into the T3 night program, then clamp the sign/face emissive gain to approximately 1.0 in linear space before bloom. Preserve the sign atlas mask/colour and limit gain to emissive sign/light surfaces so an entire facade plane cannot become a bloom source. Inspect the current pre-bloom input and threshold; do not lower the bloom threshold or globally raise exposure to recover dark signs. Keep dark facade diffuse planes below the bloom threshold and preserve the correct sign/upper-window light schedules. T3 currently has no T1-only `kitSignFaceGain` marker, so changing that T1 multiplier alone would not diagnose this T3 fault. If the responsible shader/bloom code lies outside runtime.js, route that additional edit to its owner rather than assume a runtime clamp fixes it. Verify paired T3 21:00 FULL frames at the original pose/ROI, readable “CÀ PHÊ” and lit upper windows, zero white slab fraction, day/phone/OFF identity and unchanged budgets. No `js/**`, bloom threshold, exposure or gain was edited in this job.

### Follow-up validation and remaining gates

`node --test tests/gfx_xb2chfu_gateb.test.mjs` passes 38/38, zero skips/TODO (`gateb-final.tap`). The original suite passed 28/28 before edits (`baseline-gateb.tap`); the new 38-case suite against the original validator has 30 pass / 8 fail (`new-tests-on-base.tap`), including OFF-null acceptance, renderer policy and white-slab detection. The negative control imports the unchanged original module; it does not substitute a module-missing error.

The required selector ran only 43/1360 affected files, not the full suite:

```sh
node /work/attach/primer/test_select.mjs --base 985d926872fbcf9d43141ac6929772414650ef66 --concurrency 1 --run
```

```text
TEST_SELECT pass=473 fail=3 files=43 ms=1540105 skip=20
```

| Failing assertion | Classification and identical baseline evidence |
| --- | --- |
| E10 every pinned Git, host or box input declares its environment contract | BASE-OWNED; same `ERR_ASSERTION` at line 83, missing declarations for `tests/npc5/nk1b.test.mjs` and `tests/v2/nx117_talk_lifecycle.test.mjs`; `base-e10.tap`. |
| NXJc native origin Start remains reachable with the production stylesheet cascade | BASE-OWNED; same `Timeout 300000ms` at `tools/qa/nxj_origin_viewports.mjs:101:14`, same required Start readiness; `base-ui.tap` and both `selector-ui-{candidate,base}/summary.json`. |
| NXJcc native saving focus stays in the active dialog after disabling, resizing and both Tab directions | BASE-OWNED; same saved failed `runProbe` result also leaves the required saving-focus row absent on both trees; `base-ui.tap`, same producer timeout as above. |

`test-select.log`, `test-select-command.json` and `selector-failures.json` retain all counts and fingerprints. UI classification uses an untouched base worktree with all 1,399 ignored lite files matching byte-for-byte (`ui-base-assets-proof.json`). The first base UI attempt lacked those ignored inputs and is excluded; the matched repeat supplies the final attribution. Pages tests finish identically on base and candidate (48 pass, zero fail, four skips); absent pinned Git-object messages are retained, not treated as a successful asset audit. Other ENV skips remain skips. No candidate-introduced failure is established by this run.

Only the four declared paths are changed; `KNOWLEDGE.md` is append-only relative to the dispatch snapshot. Runtime, assets, existing thresholds, probe/comparator/PNG decoder and all denylisted gameplay surfaces remain byte-identical. No new hardware frames or original host-list reanalysis are claimed. Gate B retains default DPR failures, item 2 settings/pair failures, coverage below ten, an unmeasured ceiling on unavailable owner PNGs, and PENDING-OWNER night appearance. The separate runtime emission proposal and street route remain unapplied.


STATUS: NO-GO: default phone renderer DPR requirement still fails pending owner cap decision; item 2 settings/pair failures; resident LOD0 below ten (original host lists unavailable); T3 21:00 slab/dark sign/windows PENDING-OWNER and owner-PNG ceiling unmeasured; health base-owned/intermittent (noibo FAIL, branch PASS); selector 473 pass/3 base-owned fail/20 skip
