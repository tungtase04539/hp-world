# GBG3 — A/A-calibrated real-GPU Gate B evidence

Candidate at dispatch: `dca77711e1e69b6be718d6d58dff08bdc3a9f11c` plus the documented repair. Historical pristine BASE: `433f29fb31f08504640c06474356f834e1619163`. Lite asset pin: `0120be106238e95d8db230ce960061a1defa15ec`. The checked exports contain 1,977 pristine source blobs and 2,477 asset blobs; [pinned-inputs.json](../jobs-out/GBG3/pinned-inputs.json) records verification. No rebase, owner threshold, budget, coverage, asset/parity pin, push or deployment change.

Node v24.15.0, Chrome 157, NVIDIA GeForce RTX 4060 Laptop / ANGLE D3D11. Every real-GPU command goes through `node tools/qa/gpulock.mjs run --gpu dgpu -- ...`, with one GPU slot, serial browsers and bounded child/outer commands. Native matrix measurements retain the original native clock, MSAA and profile viewports; fixed-final OFF uses the reviewed eight-render recipe at 384×216, MSAA 0, seed 314159, simulation dt 0 and native frame-duration observation. The standalone GBG1FUFU file is absent; its full plan is appended to [GBG1_REPORT.md](GBG1_REPORT.md).

## Comparison method

The existing [xb2ch_compare.mjs](../tools/qa/gfx/xb2ch_compare.mjs) now has explicit `calibrated-identity` and `calibrated-street` modes. At least three independent BASE boots are required. Every unordered BASE pair contributes to each pose/profile/metric maximum. Every candidate/BASE delta must be at most that same BASE-only maximum, with no rounding, extra tolerance or pooling between poses or tiers. The numeric metrics are changed RGBA pixels, maximum channel delta, full-image CIEDE2000 mean/p95/max, full-pipeline draw calls, triangles and native frame milliseconds. OFF uses the largest corresponding eight-sample delta; the native ON matrix uses its original 60-frame p95 totals.

Complete captures, real renderer, independent browser identity, exact source/recipe/renderer/static pins and deterministic final state are mandatory. Missing rows, PNG hashes, frame metrics, viewports, invalid numbers, duplicate or reused audits, or contradictory owner failures cannot become PASS. BASE source must equal its pinned original origin and actual tiers must match profile names. The original CPU/SwiftShader default identity comparison stays byte-identical; no software noise allowance is used. Night rectangles and the `ON >= 0.8 * OFF` owner gate are unchanged.

The A/A envelope is only a relative measurement gate. It cannot clear a failed planner, readiness, budget, visibility, count, coverage, structural behavior or night owner requirement. Candidate deterministic differences may retain explicitly labelled numeric diagnostics, but the overall row remains FAIL. A complete, measured owner-failed fallback ON row may supply numeric observations; it cannot certify street activation.

## Diagnosed nondeterminism and audit race

The strict GBG2 final RNG drift was real: native AudioContext callbacks consumed the shared world `Math.random` stream despite simulation dt0. The production audio modules now use a private stream, passed through FileAudio and SpeechPolicy. No sound path, noise/pitch variation, callback or rendering effect is removed. Tests execute the actual production modules with controlled native callbacks: unchanged dispatch BASE consumes 399 and 323 global draws in the two scenarios; repaired code consumes zero. The identical repair is applied to pristine BASE serving, and served BASE before/after hashes plus frozen candidate file hashes are retained. The pristine export stays unchanged.

The conservative Windows audit also lacked evidence for short-lived Chrome service processes whose CIM command line was null. A separate bounded Chrome CDP observer now records process type plus exact OS creation time while the main thread is blocked in CIM. A child is proven only by matching birth identity and a post-birth observation. Parentage, disappearance, PID alone and a future process that reused the same PID never prove child status. Real browser command lines always take precedence; UNKNOWN processes still count as possible browsers. Raw CIM/CDP evidence is retained.

One diagnostic cohort exposed Windows `EPERM` during atomic proof-file replacement after successful telemetry collection. Only transient `EPERM/EACCES/EBUSY` rename errors receive at most twenty 25ms waits; persistent or other errors still fail the audit. No unlink, partial overwrite, timeout widening or retry-until-green capture policy is used. The fresh scored cohort was collected after this fix. Earlier attempts, failures and source layouts remain diagnostic evidence rather than calibration inputs. [review-triage.md](../jobs-out/GBG3/review-triage.md) records both review layers and fixes; [repair-accounting.json](../jobs-out/GBG3/repair-accounting.json) records the narrow repair count separately from comparison/measurement implementation.

The first native BASE T3/C7_main_high street-cost query hit the unchanged 60-second acquisition deadline. A surrounding CDP window, including neighboring poses, shows 70.84 renderer CPU seconds over 65.21 wall seconds while telemetry continues; adjacent owner records retain roughly 69–71-second planning rejections against 300 ms. This supports a real renderer/owner stall; the exact busy function remains unproven. GPU-process CPU activity is not hardware GPU timing. The incomplete row stays FAIL/unmeasured and cannot supply an envelope. No deadline increase, stitched repeat or numeric zero replaces it. [Timestamped diagnostic and limits](../jobs-out/GBG3/native-timeout-diagnostic.md).

The native evidence issue count includes comparisons against absent fields in that first BASE record. A separate [validation-only BASE state check](../jobs-out/GBG3/native-base-state-check.json), using complete BASE 2 as its static-pin reference, finds differences only at the missing first-BASE observation. The other 239 cells agree across all three BASE runs; the two complete runs also agree at T3/C7_main_high. All three original BASE runs remain inputs to acceptance, and no native envelope is accepted from this diagnostic.

Candidate native plan hashes differ from BASE in all 240 cells, across all five profiles. The exact structural-plan check therefore fails independently of the incomplete BASE acquisition and owner readiness/budget failures. [Per-profile BASE/candidate plan hashes](../jobs-out/GBG3/native-plan-hashes.json) record these source-dependent differences; BASE repeats remain consistent wherever recorded.

## Scored OFF T3

Inputs are `off-final40-base-t3-r{1,2,3}` and `off-final40-candidate-t3-r1`; all four captures have 16 views, PASS audits, one launch/observed browser, closed browsers and no capture errors. BASE reset/final state, source, settings, renderer and recipe agree exactly. Every final RNG equals its reset seed.

| BASE pair | Pixel-identical views /16 | Different pixels (sum) |
| --- | --- | --- |
| 1/2 | 14 | 58 |
| 1/3 | 11 | 359 |
| 2/3 | 13 | 301 |

The following ranges summarize distinct per-pose bounds; no range is used as a pooled allowance.

| Metric | Smallest pose bound | Largest pose bound | Candidate failed views /16 |
| --- | --- | --- | --- |
| diffPixels | 0 | 191 | 9 |
| deltaEMean | 0 | 0.0012077397921594708 | 9 |
| deltaEP95 | 0 | 0 | 0 |
| deltaEMax | 0 | 1.1496813829273274 | 6 |
| maxDelta | 0 | 1 | 6 |
| calls | 0 | 0 | 14 |
| triangles | 0 | 0 | 16 |
| frameMs | 2.3000000715255737 | 32.10000002384186 | 7 |

Candidate numeric PASS: **0/16**. Deterministic PASS: **false**. Overall PASS: **false**. Exact issues: `candidate: behavior differs`. Numeric results are diagnostic whenever the deterministic gate fails. [All per-metric values](../jobs-out/GBG3/off-final40-views.csv), [calibration and comparison](../jobs-out/GBG3/off-final40-candidate-r1-aa.json).

| Behavior field | BASE | Candidate |
| --- | --- | --- |
| data.edge | 3b087301 | eec0c51c |
| data.edgeCover | 430e2804 | c854e667 |
| data.floors | e4ccfe11 | be5c6a20 |
| data.dead | bd14d865 | 27139099 |
| samples | ec0beb45 | 44b13ddd |
| frontEdges | f1f40664 | b99d1ac0 |

These are BASE/candidate source differences, not same-source nondeterminism and not an envelope allowance. They predate this narrow repair. No structural identity PASS is claimed.

## Native ON matrix

Three BASE matrix invocations and one candidate invocation target the original five profiles, 48 poses per profile, 60-frame native observations and exact per-profile viewports. Incomplete operations remain unmeasured and prevent numeric calibration. T2M uses renderer tier 1 as specified by the original native QA recipe; T2 uses tier 2. Each run also retains its original native program controls.

| Run | Reported rows /240 | Complete 60-frame observations | Owner PASS | Audit / closed |
| --- | --- | --- | --- | --- |
| BASE 1 | 240 | 239 | 0 | PASS / true |
| BASE 2 | 240 | 240 | 0 | PASS / true |
| BASE 3 | 240 | 240 | 0 | PASS / true |
| Candidate | 240 | 240 | 0 | PASS / true |

| Profile | Numeric envelope PASS /48 | Owner PASS /48 | Candidate ready /48 | Candidate world-budget PASS /48 | Candidate frame-p95 range (ms) |
| --- | --- | --- | --- | --- | --- |
| T3 | UNMEASURED | 0 | 0 | 0 | 19.89999999999418–46.20000000001164 |
| T2 | UNMEASURED | 0 | 0 | 0 | 26.89999999999418–37.5 |
| T2M | UNMEASURED | 0 | 0 | 0 | 25.40000000000873–33.5 |
| T1 | UNMEASURED | 0 | 0 | 0 | 23.60000000000582–31.80000000000291 |
| T0 | UNMEASURED | 0 | 0 | 0 | 26–31.79999999998836 |

| Profile | Candidate native readiness error (first line) |
| --- | --- |
| T3 | page.evaluate: Error: Street planning slice 70261.50ms exceeds 300ms |
| T2 | page.evaluate: Error: Street planning slice 70558.10ms exceeds 300ms |
| T2M | page.evaluate: Error: Street planning slice 71601.30ms exceeds 300ms |
| T1 | page.evaluate: Error: Street planning slice 72009.80ms exceeds 300ms |
| T0 | page.evaluate: Error: Street planning slice 72431.30ms exceeds 300ms |

| Run | Profile / pose | Recorded frames / numeric eligibility | Capture error (first line) |
| --- | --- | --- | --- |
| BASE 1 | T3 / C7_main_high | 0 recorded; UNMEASURED | Error: street costs deadline 60000ms |

Calibration: `null`. Overall matrix PASS: **false**. Evidence validation reports **305** issues; full details remain in [street-aa.json](../jobs-out/GBG3/street-aa.json). The literal owner verdict, readiness errors, world budgets and every failed/unmeasured field remain in [street-summary.json](../jobs-out/GBG3/street-summary.json) and the native matrix/boot artifacts. No numeric envelope was accepted; street-views.csv contains only its header. Numeric fallback observations do not certify activation, coverage or owner budgets.

## Night T1

The original C2-night OFF/ON protocol and four rectangles were rerun. Camera/environment checks and both capture audits remain mandatory.

| ROI | ON/OFF linear Rec.709 mean | Gate >=0.8 |
| --- | --- | --- |
| shopsLeft | 1.2450611504199185 | PASS |
| signsLeft | 1.0610848684572922 | PASS |
| shopsRight | 0.9244638857212989 | PASS |
| signsRight | 0.8754422854097954 | PASS |

Night overall: **PASS**; signsRight **0.8754422854097954**. [Original comparator output](../jobs-out/GBG3/night-t1.json). No rectangle, coverage rule, luminance formula or owner threshold changed.

## Verification and remaining gates

The 39 new focused tests pass; exact final regression files fail on unchanged dispatch BASE, including three actual audio-module failures. The final overlay/import smoke and audio rerun pass. Two independent review layers are triaged and repaired. Required selected tests ran after the GPU captures and comparison, with concurrency 1 and bounded execution; no full suite was run.

```text
TEST_SELECT_INFO base=0ed513bc29fc3bdec6c5f07badfd125d2079e228 changed=2414 selected=305/1256 full=no graph_ms=716 parsed=3843 reparsed=0
TEST_SELECT pass=2645 fail=90 files=305 ms=2411143 skip=40
```

Selector exit: 1. Watchdog attempts: 2; taskkill exit codes: 0, 255. Failed and timed-out cases remain failed. Full raw log and command/base are [test-select.log](../jobs-out/GBG3/test-select.log) and [test-select-command.json](../jobs-out/GBG3/test-select-command.json).

The narrow repair totals **40 added/deleted lines**, including all loader/BASE adapter changes: audio 5 + audit 21 + telemetry worker 7 + BASE adapter 7. Only six native-frame/protocol measurement changes and four matrix source-metadata changes are counted separately; comparison implementation and tests are the requested tool work. No owner-budget, scene, sign, coverage or asset pin changed. Reproduction starts with `prepare.mjs`, then bounded `gpulock` execution of `gateb-final40.mjs` and `after-off-final40.mjs`; every executed argument/exit is retained. Raw PNGs, gzip boots, process telemetry and earlier diagnostic attempts stay local with manifest hashes.

This closes the invalid byte-identity measurement rule and the diagnosed RNG/audit races. It does not close failed functional/owner rows or broader Gate B full-art/device, full identity, drive, residency, cache/restore and other unmeasured requirements.

STATUS: NO-GO: OFF T3 fails behavior and numeric gates; native ON plan/owner gates fail and incomplete BASE evidence blocks calibration; night T1 signsRight passes
