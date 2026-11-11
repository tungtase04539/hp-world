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


## GBG3FU — merged-snapshot follow-up (10 November 2026)

This box starts at the one-commit merged snapshot `458d70cb17a3ecfc6ddebbc1d41875df9f4a59e7`. Preconditions were checked by content: calibrated comparison modes, `gbg3_envelope.mjs` and the fixed `audioSeed` shadow are present. The historical results above are retained verbatim. This follow-up has Node 24.21.0, Chromium 156 and CPU/SwiftShader, not the historical RTX4060/D3D11 environment. Evidence is under `/work/evidence/gbg3fu/` and the functional image under `/work/evidence/shots/gbg3fu-native/`.

The box has no `noibo` ref, no ancestors for `433f29fb…`, `dca77711…` or `0ed513bc…`, and no original `jobs-out/GBG3/` artifacts. `snapshot.json` records the failed object lookups. Consequently neither an exact pre-GBG3 unmerge nor a per-field historical bisect can be certified here. No missing baseline is reconstructed as fact.

### Audio private RNG

`js/audio.js` now names each audio draw with `rng()` and leaves the global `Math` object visible. Each ordinary module/session seeds its LCG once using `crypto.getRandomValues`; only `globalThis.__hpDeterministic` or the explicit `?qa=1` query uses `0x41554449`. The same helper reaches procedural noise, horns, FileAudio and its SpeechPolicy. Native audio callbacks still consume zero world draws.

`node --test tests/gfx_gbg3_audio.test.mjs`: **5 PASS / 0 FAIL / 0 skip/TODO**. The new production test observes the first 16 draws passed to FileAudio and checks that independent sessions differ and each samples WebCrypto exactly once; QA sessions replay the fixed sequence without crypto. Copying that exact new test onto unchanged snapshot audio produces **4 PASS / 1 FAIL**, with identical 16-value sequences in the two production sessions (`audio-tests-on-snapshot-final.log`). The existing audio/review/CDP audit focused group passes **15/15**. No sound path or variation was removed.

### Native planning diagnosis

The 70 s host rejections remain failed against **300 ms**. A fresh Chrome page-target CPU profile is collected using `startCpuProfile()` in `tools/qa/gfx/chrome_cdp.mjs` (1,000 µs sampling). Its strongest stack is:

```text
placeStreet → streetPlanSteps → run (kerb pass 4)
  → market → reserveGroup → extentReason → offsets.some callback
```

`stalls.js:99–100` rebuilds/scans the complete pole/lamp/transformer list for every 0.2 m envelope sample, then evaluates the pole offsets with `Math.hypot`; `extentReason` also queries carriageway/obstacles/trees. `nearestBay` repeatedly filters/sorts the full bay list. These loops execute inside a synchronous producer. `placeStreetAsync` times `steps.next()` after awaiting its pause, so the preceding timer/load wait is excluded. Kerb is a whole `run(kerbPass)` before its yield; all five renderer profiles generate the same canonical T3 placement before trimming. This explains why changing the rendered tier does not bound the planner slice. It agrees with the earlier four native CPU profiles recorded in [GBG2_REPORT.md](GBG2_REPORT.md#native-planner-diagnostics--t3-and-t1), which already attributed the busy host kernel to this stack; the original host raw profiles are unavailable in this box.

The fresh profile uses the existing CPU world-source boundary: real ROADS_DT/props/RB/terrain, 2,668 sides, 11,998 bays, 1,062 poles + 465 lamps + 150 transformers and 44,056 RB buildings. It executes all eight unchanged synchronous producers with `stateOnly:true` to observe their stacks; this separate diagnostic oracle is not an accepted asynchronous plan and omits the finalizer and runtime landmark/tree colliders. No production limit or deadline is changed. The 224,646 samples attribute 79.34% of sampled time inclusively to kerb and 58.06% to its market path; the hottest pole-offset callback accounts for 22.67% of sampled time. Inclusive percentages overlap and are not added. These are software CPU attribution results, not hardware timing, FPS or an estimate of the host's 70 s duration. Raw profile: `planner.cpuprofile.json.gz`; invocation/source hashes and facts: `planner-profile.mjs`, `planner-profile-summary.json`; stack analysis: `profile-analysis.json`.

The unchanged asynchronous admission still rejects (`Street planning slice 972.00ms exceeds 300ms`) on that diagnostic input. The native-clock game smoke enters the game with zero page errors, zero failed JS/GLB final loads and a nonblank inspected image. A second game-page CDP capture (`native-boot-page.cpuprofile.json.gz`, 68,757 samples) retains two rejected slices, 735.60 and 966.50 ms. Samples under `placeStreetAsync` identify `createDressingState → canonicalBays` and `facadeSteps → facade.run → signCandidates`; this software boot rejects before reaching kerb. It corroborates the unbounded producer/state setup, but does not reproduce or measure the historical 70 s host slice. Street remains `ready=false`, `needsInitialPlan=true`, `builds=0`, pass 3–8 counts zero; existing pole/wire seed geometry is not completed dressing. `native-boot-compact.json`, `native-async-attribution.json`, `native-boot-slices.jsonl` and `/work/evidence/shots/gbg3fu-profiled/summary.json` retain the state, stacks and functional result. A functional game-shot PASS does not clear street admission.

The first profiling wrapper accidentally overwrote the game profile with its auxiliary screenshot-analysis page; `boot-attempt1-*` is retained but excluded from attribution. Both subsequent captures preserve the intended page target. A missing favicon request in the standalone oracle is retained in its errors; no game JS module is missing. All software profiles are used for function attribution only.

### OFF T3 behavior attribution

The six historical hashes and strict gate above stay unchanged. The only supported historical bracket from the supplied report is pristine BASE `433f29fb31f08504640c06474356f834e1619163` → dispatch candidate `dca77711e1e69b6be718d6d58dff08bdc3a9f11c`, before the GBG3 narrow RNG/audit repair. This is a bracket, **not identification of an introducing commit**. All six exact culprit ranges remain unresolved because both endpoint objects, intervening commits and original paired source exports are missing. `off-behavior-dependencies.json` records current source hashes and mutation/read anchors; it cannot substitute for those historical objects.

| Field | Historical BASE → candidate | Current dependency/mutation path | Introducing commit within the historical bracket |
| --- | --- | --- | --- |
| `data.edge` | `3b087301` → `eec0c51c` | RB decode; `buildRealFabric` calls `refreshPartyEdges` after shared `dead`/claim decisions; demotes PARTY to BACK/SIDE. | 4adb2bc7ca51 (SENS1F); inner 6df16efe5aa8; intended yes |
| `data.edgeCover` | `430e2804` → `c854e667` | Same refresh lowers neighbor cover or zeros a demoted party edge, reading live neighbor floors. | 4adb2bc7ca51 (SENS1F); inner 6df16efe5aa8; intended yes |
| `data.floors` | `e4ccfe11` → `be5c6a20` | RB decode and `buildRealFabric` hero-market/petrol floor clamping on surviving buildings. | 4adb2bc7ca51 (SENS1F); inner 6df16efe5aa8; intended yes |
| `data.dead` | `bd14d865` → `27139099` | Shared RB deaths from world footprint/general-site filtering, cell reconciliation, landmarks/claims, pano/water/radius and fabric rejection. | 4adb2bc7ca51 (SENS1F); inner 6df16efe5aa8; intended yes |
| `samples` | `ec0beb45` → `44b13ddd` | 10,000 ordered `fabric.at/collide`, `world.surfaceY/spawnY` samples; depends on the shared RB/collision/terrain/world decisions. | 4adb2bc7ca51 (SENS1F); inner 6df16efe5aa8; intended yes |
| `frontEdges` | `f1f40664` → `b99d1ac0` | `buildRealFabric` emits surviving front edges with ground/floor/hero attributes; hash serializes the full ordered records. | 4adb2bc7ca51 (SENS1F); inner 6df16efe5aa8; intended yes |

To close this item on the host, use the preserved pristine/candidate exports and actual noibo ancestry to replay each field at commits inside the bracket with the same OFF T3 recipe, bisect the first changed value per field, and retain both endpoint hashes. SENS1 and other later world changes visible in this merged snapshot are not evidence for blaming them for the older GBG3 values. No hash exemption, new baseline or numeric gate allowance is added.

## Pre-existing failures

The literal requested `node /work/attach/primer/test_select.mjs --base noibo --run` was attempted. The missing ref caused a full fallback (**1,268/1,268 files**); the owned full run was stopped, preserving `test-select-noibo.log` and `noibo-fallback-stop.json`. It has no completed TEST_SELECT total and is not a rerun of the old 305-file cohort. The primer's single-snapshot equivalent completed with `--base 458d70cb17a3ecfc6ddebbc1d41875df9f4a59e7 --run`, **226 files, full=false**, exit 1:

```text
TEST_SELECT_INFO base=458d70cb17a3ecfc6ddebbc1d41875df9f4a59e7 changed=3 selected=226/1268 full=no graph_ms=2107 parsed=3948 reparsed=0
TEST_SELECT pass=2050 fail=21 files=226 ms=1897590 skip=29
```

These are the unadjusted totals from `test-select-followup.log`; `test-select-result.json` retains every failed filename and group count. Root/net: 922 PASS / 3 FAIL / 6 skip; v2: 899 / 18 / 1; Pages: 88 / 0 / 6; tools/other: 77 / 0 / 14; server: 64 / 0 / 2. No new/changed audio test skips or TODOs. Existing skip reasons remain in the log, including missing pinned storage objects and platform inputs; skipped cases are not acceptance evidence.

The pre-existing label in this follow-up means reproduced independently of this repair on the **merged snapshot/subtraction**, not automatically proven to predate historical GBG3. A detached snapshot worktree and a separate explicit subtraction diagnostic (GBG3-only modules absent, original audio Math shadow removed) are used where inputs permit. The subtraction manifest states its limits: original versions of GBG3-modified QA tools are absent, so it is not a historical unmerge. Missing original GBG3 test logs prevent enumeration of the earlier ~30 filenames from that log. All **nine** files reported failed by this rerun are listed below: eight reproduced failures plus one run-induced I1e failure resolved by an unchanged-test rerun.

Completed comparisons (candidate / unchanged snapshot / explicit subtraction, as specified per row):

| Failing file | Repeated diagnostic | Classification and evidence |
| --- | --- | --- |
| `tests/e10_hermetic_census.test.mjs` | Uncontracted host input `tests/npc5/nk1b.test.mjs`. | Pre-existing in merged snapshot; same named assertion after subtraction. `base-static.log`, `subtraction-e10-indexed.log`. |
| `tests/gfx_xb2a_provides.test.mjs` | `ao_geometry.js → dialects.js` is absent from the static edge allowlist. | Pre-existing in merged snapshot and subtraction. `base-static.log`, `subtraction-static.log`. |
| `tests/sensitive_sites.test.mjs` | `js/jobs4/port/crane.js` hash `c48dd612…` differs from pinned `1464f6d5…`. | Pre-existing in merged snapshot and subtraction. `base-sensitive.log`, `subtraction-static.log`. |
| `tests/v2/g3a_isolation.test.mjs` | `NX21_CRANE_LAYOUT`: 390×844 predictor rectangles clipped outside stage. | Pre-existing in merged snapshot and subtraction. `base-port-isolation.log`, `subtraction-port-isolation.log`. |
| `tests/v2/g3c_isolation.test.mjs` | Same crane layout assertion. | Pre-existing in merged snapshot and subtraction; same logs. |
| `tests/v2/i1d_online.test.mjs` | Queue card absent: `assert.ok(row)` at line 16. Other four cases pass. | Same candidate/subtraction assertion and 4 PASS / 1 FAIL. `candidate-i1d-online.log`, `subtraction-i1d-online-deps.log`. |
| `tests/v2/i1e_proof.test.mjs` | Only generated `version.json.sha` differs between the two `planBuild({commit:'HEAD'})` calls. | Test-run artifact: this agent committed `a6e8ea3 → 8263c9c` during the long test. Original test rerun with HEAD fixed at `0b83a15`: **3 PASS / 0 FAIL**, no skip/TODO. `candidate-i1e-frozen.log`, `i1e-harness-diagnosis.json`. |
| `tests/v2/nx21_port_isolation.test.mjs` | Crane layout, six positive-control subcases, source-export and matrix follow-ons fail. | Same assertion names after subtraction; combined G3a/G3c/NX21 run has 37 PASS / 14 FAIL. `subtraction-port-isolation.log`, `nx21-name-comparison.json`. |
| `tests/v2/nx34b_vehicle_templates.test.mjs` | Two mandatory parity checks cannot read pinned `60351fe1…` source (`js/v2/vehicle_kit.js`, `js/vehicles.js`). | Pre-existing missing-history input; same two assertions after subtraction, 48 PASS / 2 FAIL. `subtraction-nx34b.log`. |

`subtraction-manifest.json` records the exact removed files and the unchanged supplied server-dependency resolver. Staged removal in the disposable worktree keeps `git ls-files` scanners consistent with its filesystem. The first unstaged E10 attempt fails ENOENT and the first I1d attempt lacks dependencies; both are retained as diagnostics and excluded from equivalence claims. No installed package is copied or changed. `failure-name-comparison.json` retains named comparisons; full diagnostics stay in the logs. I1e's raw failed result is preserved in the 21-failure aggregate, not silently subtracted. No introduced product regression has been established by these comparisons; exact historical GBG3 causality remains limited as stated above.

The specifically cited regressions checked independently are now green: `tests/ai/nx15_retry_deadline.test.mjs`, `tests/v2/contracts.test.mjs`, `tests/v2/g5f_isolation.test.mjs` (**84/84** combined, also 84/84 after subtraction) and `tests/gfx_xb3_static.test.mjs`, `tests/gfx_xb4a_static.test.mjs` (**4/4**). All nine selected Pages files finish with zero failures. An explicit graph selection over the ten known GBG3 audio/QA paths selects 221 files; the follow-up cohort covers 219 of them. The two missing files were run separately: `tests/a21_ambience.test.mjs` **14/14**, `tests/gfx_gbg3_envelope.test.mjs` **11/11**. `selection-coverage.json` records that scope; it does not recreate an unavailable historical changeset. No historical failure is silently converted to PASS.

## GBG3A — host history attribution (2026-11-11)

Both CPU SwiftShader full endpoint pairs pass all 16 views, A/A-identical in the six behavior fields and exactly matching the original GBG3 vectors. Audio repair patch SHA-256: b1e0c209b0ffcbeeaf8d7f2138ef282ef4b699108b4ed1b4862c12a77806fc11. The source bracket has complete history (55 commits, 19 first-parent merges) and a constant asset pin. Reduced C1/day equivalence: base=true, candidate=true. Interior recipe: C1/day. Logged availability waits: 190.09 minutes; no gate, baseline or hash exemption changed. Full evidence and commands: docs/GBG3A_REPORT.md and C:\Users\Admin\hp-world-work\jobs-out\GBG3A/.

| Field | First-parent merge / first inner change | Job | Intended | Before → after | Evidence / limitation |
| --- | --- | --- | --- | --- | --- |
| data.edge | 4adb2bc7ca51 / 6df16efe5aa8 | SENS1F | yes | 3b087301 → eec0c51c | docs/SENS1_REPORT.md:21 ("thay footprint nguồn trước cell sink/kit/fabric"; "collider đóng cả khuôn viên"); docs/SENS1_REPORT.md:25 ("72 footprint giao vùng được loại khi dựng"); docs/SENS1F_REPORT.md:8,10,12 (annex geometry, fountain suppression and preserved removal mask) |
| data.edgeCover | 4adb2bc7ca51 / 6df16efe5aa8 | SENS1F | yes | 430e2804 → c854e667 | docs/SENS1_REPORT.md:21 ("thay footprint nguồn trước cell sink/kit/fabric"; "collider đóng cả khuôn viên"); docs/SENS1_REPORT.md:25 ("72 footprint giao vùng được loại khi dựng"); docs/SENS1F_REPORT.md:8,10,12 (annex geometry, fountain suppression and preserved removal mask) |
| data.floors | 4adb2bc7ca51 / 6df16efe5aa8 | SENS1F | yes | e4ccfe11 → be5c6a20 | docs/SENS1_REPORT.md:21 ("thay footprint nguồn trước cell sink/kit/fabric"; "collider đóng cả khuôn viên"); docs/SENS1_REPORT.md:25 ("72 footprint giao vùng được loại khi dựng"); docs/SENS1F_REPORT.md:8,10,12 (annex geometry, fountain suppression and preserved removal mask) |
| data.dead | 4adb2bc7ca51 / 6df16efe5aa8 | SENS1F | yes | bd14d865 → 27139099 | docs/SENS1_REPORT.md:21 ("thay footprint nguồn trước cell sink/kit/fabric"; "collider đóng cả khuôn viên"); docs/SENS1_REPORT.md:25 ("72 footprint giao vùng được loại khi dựng"); docs/SENS1F_REPORT.md:8,10,12 (annex geometry, fountain suppression and preserved removal mask) |
| samples | 4adb2bc7ca51 / 6df16efe5aa8 | SENS1F | yes | ec0beb45 → 44b13ddd | docs/SENS1_REPORT.md:21 ("thay footprint nguồn trước cell sink/kit/fabric"; "collider đóng cả khuôn viên"); docs/SENS1_REPORT.md:25 ("72 footprint giao vùng được loại khi dựng"); docs/SENS1F_REPORT.md:8,10,12 (annex geometry, fountain suppression and preserved removal mask) |
| frontEdges | 4adb2bc7ca51 / 6df16efe5aa8 | SENS1F | yes | f1f40664 → b99d1ac0 | docs/SENS1_REPORT.md:21 ("thay footprint nguồn trước cell sink/kit/fabric"; "collider đóng cả khuôn viên"); docs/SENS1_REPORT.md:25 ("72 footprint giao vùng được loại khi dựng"); docs/SENS1F_REPORT.md:8,10,12 (annex geometry, fountain suppression and preserved removal mask) |

Recommendation only: a future original-candidate comparison should use a same-world BASE pin such as 4adb2bc7ca51, whose js tree and asset pin match dca77711e1e6. Historical strict OFF/native ON admission remains open.

| Named file | P0 pass/fail/skip (seconds) | P1 | P2 | Classification / owner |
| --- | --- | --- | --- | --- |
| tests/e10_hermetic_census.test.mjs | 2/1/0 (1.791) | 2/1/0 (2.753) | 2/1/0 (3.786) | pre-existing; Same failing assertion names at P0, P1 and P2; completed identical reruns agree.; source owner NK1b, 43d448bda284 / bc3f235a26a6; docs/NK1b_REPORT.md:90, docs/NK1b_REPORT.md:91 |
| tests/gfx_xb2a_provides.test.mjs | 2/0/0 (0.526) | 2/0/0 (1.901) | 2/0/0 (1.217) | PASS at all three points; No failing assertion reproduced with the historical trees and frozen HEAD.; source owner AO1a, 8aa7dc02dca1 / 2add9fa1cef9; docs/AO1a_REPORT.md:30, docs/AO1a_REPORT.md:289 |
| tests/sensitive_sites.test.mjs | 8/1/0 (3.440) | 8/1/0 (5.413) | 9/0/0 (5.465) | fixed; Fails before GBG3; current tree passes.; CIFIX15 0071605a5 / 0aa16f1b9, docs/CIFIX15_REPORT.md:23,27–35 |
| tests/v2/g3a_isolation.test.mjs | 1/1/0 (3.120) | 1/1/0 (5.716) | 1/1/0 (5.867) | pre-existing; Same failing assertion names at P0, P1 and P2; completed identical reruns agree.; source owner NX21, 7318235b5803 / 885480b29136; docs/NX21_REPORT.md:11, docs/NX21_REPORT.md:24 |
| tests/v2/g3c_isolation.test.mjs | 1/1/0 (2.875) | 1/1/0 (4.389) | 1/1/0 (4.488) | pre-existing; Same failing assertion names at P0, P1 and P2; completed identical reruns agree.; source owner NX21, 7318235b5803 / 885480b29136; docs/NX21_REPORT.md:11, docs/NX21_REPORT.md:24 |
| tests/v2/i1d_online.test.mjs | 4/1/0 (10.496) | 4/1/0 (19.943) | 5/0/0 (21.140) | fixed; Fails before GBG3; current tree passes.; NXRc/NX76 2f84726de / b75e3c6c4, docs/NX76_REPORT.md:11,20,23 |
| tests/v2/i1e_proof.test.mjs | 0/1/0 (228.629) | 0/1/0 (126.647) | 0/1/0 (125.594) | pre-existing; Same failing assertion names at P0, P1 and P2; completed identical reruns agree.; source owner CIFIX2, 933466e6ed96 / 6540908d16e0; docs/CIFIX2_REPORT.md:9, docs/CIFIX2_REPORT.md:13 |
| tests/v2/nx21_port_isolation.test.mjs | 17/30/0 (107.558) | 17/30/0 (72.982) | 17/30/0 (74.701) | pre-existing; Same failing assertion names at P0, P1 and P2; completed identical reruns agree.; source owner NX21, 7318235b5803 / 885480b29136; docs/NX21_REPORT.md:11, docs/NX21_REPORT.md:24 |
| tests/v2/nx34b_vehicle_templates.test.mjs | 50/0/0 (4.609) | 50/0/0 (8.032) | 50/0/0 (9.380) | PASS at all three points; No failing assertion reproduced with the historical trees and frozen HEAD.; source owner NX34b, c42dba626191 / 0ed26ea51a57; docs/NX34b_REPORT.md:7, docs/NX34b_REPORT.md:31 |
| tests/ai/nx15_retry_deadline.test.mjs | 69/2/0 (1.304) | 69/2/0 (2.582) | 69/2/0 (2.728) | pre-existing; Same failing assertion names at P0, P1 and P2; completed identical reruns agree.; source owner NX15, 7ee9f1e04ab1 / 6f347ad75bd0; docs/NX15_REPORT.md:5, docs/NX15_REPORT.md:37 |
| tests/v2/contracts.test.mjs | 10/1/0 (0.988) | 10/1/0 (2.382) | 10/1/0 (2.266) | pre-existing; Same failing assertion names at P0, P1 and P2; completed identical reruns agree.; source owner NX12, b9cbc5c8bd9e / ee6234803c8c; docs/NX12_REPORT.md:10, docs/NX12_REPORT.md:13 |
| tests/v2/g5f_isolation.test.mjs | 2/0/0 (0.623) | 2/0/0 (2.618) | 2/0/0 (2.633) | PASS at all three points; No failing assertion reproduced with the historical trees and frozen HEAD.; source owner G5f, 7182c6a40bf9 / d8db86390729; docs/G5f_REPORT.md:19, docs/G5f_REPORT.md:158 |
| tests/gfx_xb3_static.test.mjs | 0/1/0 (0.590) | 0/1/0 (2.494) | 0/1/0 (2.611) | pre-existing; Same failing assertion names at P0, P1 and P2; completed identical reruns agree.; source owner XB3B, 74cbec3090c8 / a1270d537b7e; docs/XB3_REPORT.md:557, docs/XB2cH_REPORT.md:21 |
| tests/gfx_xb4a_static.test.mjs | 2/1/0 (0.790) | 2/1/0 (2.287) | 2/1/0 (2.282) | pre-existing; Same failing assertion names at P0, P1 and P2; completed identical reruns agree.; source owner XB4a, 79227ada8ec7 / 3f062b349696; docs/XB4a_REPORT.md:25, docs/XB4H_REPORT.md:180 |

Selected-test result: `TEST_SELECT pass=330 fail=51 files=40 ms=1073127 skip=13`. See GBG3A report for failures and classification. The final new bisection test is 14/14 PASS and fails on job base because its module is absent. Native ON admission stays owned by XB5b street-planner work.

STATUS: NO-GO: native ON admission remains open and owned by XB5b street-planner work
