# GBG1 — Gate B real GPU on noibo

Pinned noibo and pre-change HEAD: `433f29fb31f08504640c06474356f834e1619163`; branch `fix/GBG1`. Assets pin `0120be106238e95d8db230ce960061a1defa15ec`, exported from the local Git object database. No runtime, asset, threshold or parity-pin edits. No push/deploy. Evidence root: `jobs-out/GBG1/`.

All configured browser launches are serialized under `node tools/qa/gpulock.mjs run --gpu dgpu -- …`, with `HPW_GPU_SLOTS=1`. Hardware: NVIDIA GeForce RTX 4060 Laptop, ANGLE Direct3D11; Chrome 157. The host's background Edge was left alone. The XB5b matrix browser audit is `PASS`. The final audit records maxConcurrent=1, observedBrowserProcesses=1, one launch and all browsers closed. Full PID/parent/creation/type evidence is in street/chrome-processes.jsonl. The earlier audit FAIL is retained in street-audit-attempt: CIM loses renderer command lines at exit, which the old reader counted as browsers. The corrected reader reuses only previously observed types for the same PID, parent and creation time; a new unclassified PID still counts as a possible browser. A regression test covers exiting children, PID reuse and two real browsers. Each final XB2c probe also stores browserAudit and chrome-processes.jsonl; 8/9 final probes have PASS audits. These are the original XB5b lite assets/viewports (PC 640×360, phone 195×422, DPR1), not a full-art or phone-device certificate. MSAA stays native for the hardware matrix; XB2c strict pairs retain the identical documented MSAA0 protocol.

GPU command: `node tools/qa/gpulock.mjs run --gpu dgpu -- node jobs-out/GBG1/final-gpu.mjs`, executed with a bounded outer timeout. Exact phase arguments, times and exits: `final-gpu-phases.json`, `night-commands.json`, `identity-commands.json`; outer log: `final-gpu-run.log`.

## XB5b ON street

The native-clock hardware lane reuses XB5b acceptancePlan, boot, onPose, costVerdict, pin checks and evaluateWindow. Each OFF program baseline and each ON cell observes 60 completed rendered frames. Dynamics remain active. Hardware launch uses the same --disable-gpu-vsync/--disable-frame-rate-limit flags as perf_gate. Timing is sampled before memory auditing. Hardware auditing uses scheduler.yield at the same traversal boundaries, with a timer fallback; all texture checks, counters and budget thresholds are unchanged. Every budget row remains PASS/FAIL/UNMEASURED explicitly.

| Profile | Rows / 48 | Measured calls/tris/frame | Active street | PASS | FAIL | Max calls | Max tris | Max frame p95 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| T3 | 48 | 48 | 0 | 0 | 48 | 900 | 5,015,493 | 34.5 |
| T2 | 48 | 48 | 0 | 0 | 48 | 729 | 3,209,318 | 35 |
| T2M | 48 | 48 | 0 | 0 | 48 | 557 | 1,244,417 | 32.1 |
| T1 | 48 | 48 | 0 | 0 | 48 | 555 | 1,230,951 | 32.3 |
| T0 | 48 | 48 | 0 | 0 | 48 | 400 | 981,422 | 32.2 |

| Profile | Activation evidence |
| --- | --- |
| T3 | page.evaluate: Error: Street planning slice 67207.20ms exceeds 300ms |
| T2 | page.evaluate: Error: Street planning slice 66108.40ms exceeds 300ms |
| T2M | page.evaluate: Error: Street planning slice 67292.20ms exceeds 300ms |
| T1 | page.evaluate: Error: Street planning slice 65912.70ms exceeds 300ms |
| T0 | page.evaluate: Error: Street planning slice 65142.20ms exceeds 300ms |

Per-cell calls, triangles, frame time, GPU time, street readiness, costs and budget verdicts: [street-cells.csv](../jobs-out/GBG1/street-cells.csv). Numeric value/limit/status for every cell and budget key: [street-budgets.csv](../jobs-out/GBG1/street-budgets.csv). Complete literal budget rows: [matrix.json](../jobs-out/GBG1/street/matrix.json); frame, pin, pass and allocation evidence: `street/boots/on_{T3,T2,T2M,T1,T0}.json.gz`; images: `street/on-pixels/`.

The ON flag is present in every ON boot URL. A booted game is not proof of activated street dressing. The measured planning rejection is preserved verbatim in each boot and the summary. The final five profiles reject planning slices of 65,142.20–67,292.20ms against the unchanged 300ms limit; the per-profile activation table records each rejection. Failed activation leaves the existing pole/wire and legacy renderer. Counts captured in that state are labelled fallback and cannot certify the missing street passes. The unresolved allocation is hp-tree-leaves (no source image dimensions); no allocation catalog was invented. Additional world-count, timing and unknown-allocation failures are retained in the cell budget rows. This is a broad activation/budget failure, not a narrow boundary miss; no unproven ≤40-line runtime rewrite was attempted.

Earlier captures are retained under `street-attempt1/`, `street-attempt2/`, `street-attempt3/`, `street-attempt4/`: they were stopped while correcting host orchestration (unnecessary shader export on count baselines; recording rejected readiness instead of skipping cells; cooperative post-window audit scheduling; adding the standard uncapped GPU launch flags). They are not acceptance evidence. The earlier complete but misclassified audit run is retained separately in street-audit-attempt; the interrupted original OFF captures are in identity-attempt. The raw identity-browser-observations.jsonl proves that the same PID/parent was first renderer and later UNKNOWN at exit; its conservative monitor stopped that pilot, so none of its interrupted observations is substituted into the final repeats. The final complete invocation is `street-final-gpu.log`, including its timeout/exit record.

## XB2c strict OFF and night T1

A new unclassified Chrome PID is still conservatively counted by the corrected audit. 4 initial probe(s) failed that audit; their complete original results, process observations and initial strict comparisons remain in probe-audit-attempts/. One additional complete capture per failed audit was scheduled under the same lock, without changing the classifier, protocol or source hashes. Base recaptures serve the existing pinned Git archive from disk to remove synchronous git-show subprocesses from the HTTP event loop. Its 1977 served runtime files are verified against their exact Git blobs; only the three identical QA protocol files are mirrored into that ignored archive. The attempt list, original/final audits, arguments, working directories and exits are in audit-recaptures.json. No failed observation was reclassified as PASS.

Default-OFF URLs have no gfx2 parameter. Three independent base/candidate T3 boots each capture all 16 C1–C8 day/night views with atomic camera, seed314159, viewport384×216 DPR1, clear weather/date and exact decoded RGBA comparison. No SwiftShader noise option, tolerance, pixel omission or re-baseline is used. The same comparator checks frame calls/triangles, behavior, camera, environment and protocol. Base-only and candidate-only repeated matrices are compared independently; T1 has its own complete base/candidate comparison.

| Capture | Views | Launches | Observed/possible browser PIDs | All closed | Audit |
| --- | ---: | ---: | ---: | --- | --- |
| off-final-t1 | 16 | 1 | 1 | YES | PASS |
| on-final-t1 | 1 | 1 | 1 | YES | PASS |
| off-base-t1 | 16 | 1 | 1 | YES | PASS |
| off-base-t3-r1 | 16 | 1 | 2 | YES | FAIL |
| off-final-t3-r1 | 16 | 1 | 1 | YES | PASS |
| off-base-t3-r2 | 16 | 1 | 1 | YES | PASS |
| off-final-t3-r2 | 16 | 1 | 1 | YES | PASS |
| off-base-t3-r3 | 16 | 1 | 1 | YES | PASS |
| off-final-t3-r3 | 16 | 1 | 1 | YES | PASS |

Counts include every new unclassified PID; no unobserved process type is assumed. Failed probe audits remain open gates.

| Evidence | Tier | Exact views | Diff pixels | Strict verdict |
| --- | ---: | ---: | ---: | --- |
| `identity-t3-r1.json` | 3 | 11/16 | 240 | FAIL |
| `identity-t3-r2.json` | 3 | 13/16 | 262 | FAIL |
| `identity-t3-r3.json` | 3 | 15/16 | 54 | FAIL |
| `base-repeat-t3-r2.json` | 3 | 11/16 | 240 | FAIL |
| `base-repeat-t3-r3.json` | 3 | 11/16 | 240 | FAIL |
| `identity-t1.json` | 1 | 16/16 | 0 | PASS |
| `final-repeat-t3-r2.json` | 3 | 13/16 | 262 | FAIL |
| `final-repeat-t3-r3.json` | 3 | 15/16 | 54 | FAIL |

Strict FAIL also includes failed input-capture audits: 16/16 equal images do not override an audit failure. `summary.json` retains beforePass/afterPass, protocol, renderer and behavior alongside pixel differences.

The historic one-pixel SwiftShader C4 result and these D3D11 results use different rasterizers. Nonzero hardware differences retain strict FAIL; candidate-only repeats with PASS input audits also show same-source variability. These data do not establish a GPU-only root cause. The historical box capture remains FAIL. The original C4_night pixel (91,107) has these three RGBA captures: base [36,35,31,255], [36,35,31,255], [36,35,31,255]; candidate [36,35,31,255], [36,35,31,255], [36,35,31,255]. The runtime/camera/flag/budget source diff against noibo is empty (`capture-sources.json`).

Every differing pixel with before/after RGBA and the decoded-image hashes for all six T3 captures is in `strict-pixels.json`. This is an evidence expansion of the unchanged strict comparator, not a separate acceptance rule.

Night T1 uses the unchanged C2 19:30 camera and fixed original four ROI rectangles, sRGB decoding and arithmetic linear Rec.709 means. Camera/environment comparison: PASS.

| ROI | ON / OFF, linear Rec.709 | Gate ≥ 0.8 |
| --- | ---: | --- |
| shopsLeft | 1.245061150420 | PASS |
| signsLeft | 1.061084868457 | PASS |
| shopsRight | 0.924463885721 | PASS |
| signsRight | 0.875442285410 | PASS |

Raw evidence: `night-t1.json`, `off-final-t1/`, `on-final-t1/`; strict evidence: `off-{base,final}-t3-r{1,2,3}/`, `identity-t3-r{1,2,3}.json`, `base-repeat-t3-r{2,3}.json`, `final-repeat-t3-r{2,3}.json`, `off-base-t1/`, `identity-t1.json`. Existing XB2cHFU sign treatment is measured as shipped; no new brightness/gain change was needed.

## Historical selector failures and validation

The historical 17 errors were recorded on an older box snapshot. This host checks their corresponding D5, E10, E3b, E3c1, X0a/shader, G3c, G9, G15b and G17b files on a detached pristine worktree at the exact noibo SHA and on the candidate, with the same dependencies and browser. Missing sharp0.35.5 and web-push3.6.7 were installed only into ignored job-local dependency directories; shared versions and paths are recorded in dependencies.json. No tracked dependency/package file changed. Some old failures have already been fixed upstream; current failures are listed by name and diagnostic in `summary.json`, with raw TAP and comparisons in `inherited-{static,browser,server}*`. No assertion, threshold or upstream test was edited.

| Group | Base | Candidate | Same failure names | Same diagnostics |
| --- | --- | --- | --- | --- |
| static | # tests 114; # pass 108; # fail 6; # skipped 0; # todo 0 | # tests 114; # pass 108; # fail 6; # skipped 0; # todo 0 | YES | YES |
| browser | # tests 100; # pass 100; # fail 0; # skipped 0; # todo 0 | # tests 100; # pass 100; # fail 0; # skipped 0; # todo 0 | YES | YES |
| server | # tests 2; # pass 2; # fail 0; # skipped 0; # todo 0 | # tests 2; # pass 2; # fail 0; # skipped 0; # todo 0 | YES | YES |

| Historical error group | Current paired check on pinned base and candidate |
| --- | --- |
| D5 Fleet VI/EN | Catalogue completeness passes in both; the current release/legal guard fails identically in both (`d5_brand.test.mjs`). |
| E10 undeclared inputs | Current environment-contract assertion fails identically in both (`e10_hermetic_census.test.mjs`). |
| E3b missing herokit; E3c1 `/work/base-ro` | Current polish and all five E3c1 contract/pin/owner/strip/look files pass in both; these old errors are absent upstream. |
| X0a old capture fixture / shader targets | Current capture fixtures pass in both; three static shader/manifest assertions fail identically (`gfx_patch_audit.test.mjs`). |
| G3c dormant hashes | Current integration-boundary assertion fails identically in both (`g3c_isolation.test.mjs`). |
| G9 Fleet / browser timeout; G17b controls / rewards | 100/100 current browser subtests pass in both; the old failures are absent upstream. Full TAP: `inherited-browser-{base,final}.tap`. |
| G15b duplicate worldV2 provider | 2/2 current HTTP tests pass in both with identical dependencies; the old error is absent upstream. Full TAP: `inherited-server-{base,final}.tap`. |

New hardware regression test: 3/3 fail on the exact base (missing hardware API and Windows classifier), 3/3 PASS on candidate; logs `new-test-on-base-final.log` and `new-test-green-final.log`. The first selected-test attempt stopped at the Linux-only /proc watchdog on Windows; its raw output and the owned-process intervention are preserved in test-select-attempt1.log and selector-intervention.json. The watchdog now reads PID/parent/creation via CIM on Windows while retaining ownership checks, deadlines and assertions. Its existing three behavioral tests pass; the normal-completion case fails on the exact base with ENOENT C:\proc (watchdog-on-base.log), and watchdog-green.log records 3/3 PASS. This QA-only portability fix was made after the captures and is outside their code path. The final selected run also sets a 120000ms Node test timeout. Required selected tests (serial browser execution, full=false):

```text
TEST_SELECT pass=329 fail=60 files=45 ms=1041457 skip=3
```

Command: `node C:/Users/Admin/hp-world-work/box-attach/primer/test_select.mjs --base noibo --run --concurrency 1 --test-timeout 120000`, wrapped by the GPU lock and a bounded command. Raw log: `test-select.log`; its exit is retained even for inherited failures. No whole suite was run. I1e retained open handles after case failures and build-pages did not return; the owned modules were stopped after exceeding the host deadline. Their failures remain in the selector result, with process ancestry and timestamps in selector-i1e-timeout.json and selector-pages-timeout.json. No result is all-green.

Additional selected failures: 12 failed files were rerun on the exact base and candidate with the same dependencies. The initial pair placed TEMP inside the candidate repository, causing four I1e evidence-directory cases to take different paths; those raw results remain in selected-baseline.json and selected-{base,final}.tap (base 78 PASS / 59 FAIL; candidate 75 PASS / 62 FAIL, 137 tests each). The four affected cases were repeated with one shared TEMP directory outside both repositories: 3 PASS / 1 FAIL on each side. Their test, build and smoke sources are byte-identical. Combining those corrected cases with the remaining original cases gives matching failure names: YES; normalized diagnostic equality: YES. Only repository paths, known random temporary-directory suffixes, Node PIDs and nested TAP durations are normalized; assertion values and error codes remain. Full corrected TAP, arguments and comparison: selected-i1e-{base,final}.tap, selected-corrected-run.log and selected-comparison.json. This establishes inherited failures for these 12 files; it does not make the required selector green. The build-pages module timeout is not counted as a proven identical assertion failure; its test source is byte-identical to base and its raw timeout evidence remains open. `manifest.json` hashes the compact evidence and the locally retained PNGs. Git contains metrics, raw boot gzip, probe JSON, comparisons and test logs; PNGs, asset caches and the temporary base trees stay local. The overall status retains all failed/unmeasured rows; no GPU timing/VRAM, full-art, street acceptance or broader XB2c coverage/cache/context-restore gate is inferred from symbol checks.

## GBG1FU — offline follow-up (10 November 2026)

Content preconditions passed. This box starts from the single snapshot `e1b266c52924395c409fff2ff01b05784b49f6e6`; no Git ancestry or unavailable host base was reconstructed. All 11 LF-normalized source hashes in `jobs-out/GBG1/capture-sources.json` match the files inspected here, including both planner files and both capture protocols. Evidence/scripts/logs for this follow-up are in `/work/evidence/gbg1fu/`. No new real-GPU measurements, runtime/protocol/comparator changes, threshold changes, asset changes, push or deployment.

## Planning slice root cause

**The recorded value is an uninterrupted synchronous planner-step duration, not an awaited readiness/load/yield duration.** Starting with the clock boundary rather than triangle counts:

- `js/gfx/street/place.js:46` awaits `pause()` **before** sampling `start`, calls the synchronous generator's `steps.next()`, and samples the end immediately on return. The 300 ms check is at `:48`; neither `onSlice` nor the outer Playwright wait is inside those samples. The production pause is a timer followed by a stale-token check (`js/gfx/street/index.js:339`). Its waiting time is excluded. The first generator step can itself normalize input/build all canonical decisions before reaching a yield (`place.js:51`, `:57`, `:61`; `context.js:61`, `:113`).
- ON has `parity=false`: `tools/qa/gfx/xb5b_accept.mjs:335` installs only the seeded RNG, retaining native `performance.now()` and rAF. `tools/qa/gfx/xb10_perf_golden.mjs:57` explicitly rejects image clocks/hooks and perfstatic. `timefreeze=1` freezes game time, not the native budget clock. `page.evaluate(... await street.ready)` at `xb5b_accept.mjs:637` observes an existing planner rejection; it does not supply its elapsed value.
- The uncapped Chrome flags are at `xb5b_accept.mjs:627`. Unthrottled rAF/timer starvation can delay admission **before** a step and increase total readiness latency; a native clock continues advancing, and rAF cannot execute during this synchronous JavaScript step. The `scheduler.yield()` memory audit is a separate, later `collectWindow` operation (`xb10_perf_golden.mjs:123`, `xb5b_accept.mjs:484`), reached after readiness has already been awaited/rejected. It is not the street planner's scheduler.
- Tier independence is expected from the planner's canonical full-T3 work: `context.js:119` sets `fullProfile:'T3'`; `place.js:78` preserves the legacy stream, `:83` supplies canonical input to new producers, and `:141` finally trims/serializes for a profile. The rendered fallback's 0.98–5.02M triangles measure different tier renderers, not different canonical planning workloads. The 65,142.20–67,292.20 ms spread is only 3.30% of its minimum.
- Facades yield every 16 visited bays, but their first call still builds all sign candidates (`place.js:28`, `facade.js:35`). Kerb/seating and subsequent passes are entire synchronous `run()` calls (`place.js:136`, `:138`, `:139`); the finalizer is also unsliced (`:141`). Kerb walks every side and bay (`kerb.js:72`, `:81`), repeatedly finds nearest bays (`stalls.js:13`) and samples envelopes against all poles/trees (`stalls.js:83`, `:98`, `:103`). Adding a yield outside those functions cannot preempt their loops.

Offline checks, with no GPU renderer:

| Diagnostic | Result |
| --- | --- |
| New injected-clock regression in `tests/gfx_gbg1_gpu.test.mjs:75` | A simulated 65,000 ms asynchronous pause before **every** slice contributes zero to the measured work; async/sync plans remain equal. A simulated 301 ms synchronous step still rejects against 300 ms. |
| Production default gate, real props/RB/terrain input, legacy seed, hour 17:20 | First cold canonical-state slice rejects at 519.44 ms; preceding timer wait 1.45 ms. `planner-repro.mjs`, `.json`, `.log` retain the command/input and result. This does not identify the host's failing step. |
| Unmodified `tools/gfx/street_timing.mjs`, full-world T3, hour 12 | 760 slices, all 8 passes completed; kerb pass 4 = 232,229.81 ms, longest slice = 232,230.18 ms, total = 307,086.59 ms; **exit 1** on the unchanged 300 ms assertion. `planner-full.json` / `.log`. |

The existing timing tool observes all passes with its diagnostic collector before enforcing the same final 300 ms assertion (`tools/gfx/street_timing.mjs:12`, `:17`); this is not production admission or a passing budget result. Its input has 2,668 sides / 11,998 bays, actual props callbacks and RB/terrain, but lacks runtime landmark/tree colliders (`tools/gfx/street_budget.mjs:145`, `:168`). These are offline CPU diagnostics, not box FPS/frame-time or real-GPU performance evidence.

Together the clock boundary, matching capture sources and offline synchronous overruns support a real blocked planner step (including GC/OS scheduling during that step), not a harness wait counted as planner work. **The exact host step is not recorded**: the boots contain the rejection but no `onSlice`/`onPass` trace, so the 65 s value cannot honestly be assigned specifically to pass 4. Cold canonical setup, sign preparation, whole producers and finalization all need bounded scheduling. No demonstrated semantics-preserving fix fits the requested ≤40-line boundary; runtime code stays unchanged. Moving/resetting the clock or only yielding between whole passes would conceal or preserve the defect.

Exact next-host reproduction, using the existing pristine GBG1 base tree and locally available pinned assets (set `GBG1_BASE_TREE` and `GBG1_ASSET_TREE` to those absolute paths first):

```sh
node tools/qa/gpulock.mjs run --gpu dgpu -- node --input-type=module -e 'const {runStreetGpuMatrix}=await import("./tools/qa/gfx/xb5b_accept.mjs"); const r=await runStreetGpuMatrix({base:process.env.GBG1_BASE_TREE,assets:process.env.GBG1_ASSET_TREE,out:"jobs-out/GBG1FU/street"}); process.exitCode=r.status==="GO"?0:1;'
node tools/gfx/street_timing.mjs jobs-out/GBG1FU/planner-timing.json
```

Preserve the original launch flags/native clock, all five profiles and 300 ms gate. Record a DevTools CPU trace across deferred planning, plus per-step start/end, preceding pause duration, `onPass` IDs and GC events in a separately labelled diagnostic capture; compare with a default-vsync diagnostic to test starvation without treating it as replacement acceptance evidence. The unchanged first command reproduces the gate; the second separates producer costs offline. Preserve every failed attempt. Do not substitute a successful boot or fallback counts for street activation.

## Strict OFF repeat analysis

`strict-pixels.json` gives exact decoded pixels even though the PNGs are not present in this box. Both BASE r1→r2 and r1→r3 have the **same 240 changed pixels** in the same five views; BASE r2 and r3 hashes match in all 16 views. Camera/environment/behavior and calls/triangles match throughout. At 384×216, the comparison totals are 0.01808% of the 16-image matrix, not a 1–5% pixel-area change. Every changed RGB component has absolute delta ≤1; alpha never changes.

| BASE repeat view | Changed pixels | Bounding box x,y,w,h | Distribution |
| --- | ---: | --- | --- |
| C2_night | 55 | 4,9,369,198 | 35 upper-right, 15 upper-left; 5 lower-half |
| C4_night | 52 | 11,4,369,134 | 32 upper-right, 10 upper-left; 10 lower-half |
| C7_night | 75 | 1,10,383,205 | All four quadrants, mostly upper-half |
| C8_day | 31 | 23,3,313,203 | All four quadrants |
| C8_night | 27 | 64,7,273,140 | All four quadrants |

Candidate/base r1 has that same pattern; r2 instead differs at C1_night (82), C7_day (153), C8_night (27); r3 differs only at C3_night (54, bbox 4,68,380,137). The largest individual view fraction is 153/82,944 = 0.18446%. The wide bounding boxes enclose sparse differences, not solid changed regions. Object/particle ownership cannot be inferred from coordinates alone without the images/draw attribution. The repeated, one-level scattered changes do not establish a moving-particle defect or a candidate regression. T1 exact equality and the T3-only composer/AO/bloom path are useful leads, not proof of a rasterizer cause; final dithering is a deterministic function of fragment coordinates (`js/post.js:125`), with no time/seed uniform.

The protocol fixes boot seed, simulation dt, clear weather, date, camera and visual phase (`xb2ch_probe.mjs:64`, `:81`, `:97`, `:132`). `golden_hook.js:57` / `:77` fix weather and scene visual time and `:67` hides dynamic actors/sprites. However streaming/settling can consume different numbers of frames/random draws: `xb2ch_probe.mjs:135`, `:148`, `:157` stop on readiness or counts, and the RNG is seeded only at boot. For C2_night, all six captures have visualPhase=75,200, but scheduling ms ranges 88,100–89,033.33 and RNG state differs in every capture (`capture-state-summary.json`). BASE r2/r3 still have equal pixels despite different clocks/RNG: neither is by itself a demonstrated pixel cause. Counts can stabilize while shader inputs/history still differ; day/night environment baking also uses scheduling time (`js/daynight.js:373`, `:656`). No deterministic visual cause is proven by these records.

**Protocol-only proposal for the next A/A experiment:** retain streaming/readiness on its advancing clock, then hold rAF, reset the shot RNG to a scene/condition-derived seed, pin visual time, explicitly rebake the current environment once, and drive an identical fixed number of final completed renders before taking the held-frame screenshot. Log the before/after clock/RNG, render count, exposure and render-target/pass settings. Apply the identical protocol to pristine BASE and candidate, first require three BASE repeats to match, then repeat all strict pairs. This tests the visible scheduling/random-history gap; it is not a claimed fix and may leave prior resource-order differences. Keep every pixel, all views and the comparator unchanged; do not add a noise tolerance, disable effects or choose a favorable repeat. The shipped protocol remains unchanged pending that host experiment.

## Capture PID finding

The second possible browser is **PID 57552**, parent 45308, created `05:22:31.9311720Z`. It appears only at `05:22:32.085Z` in `jobs-out/GBG1/off-base-t3-r1/chrome-processes.jsonl:13`, with `type=UNKNOWN`, `commandAvailable=false`, `cached=false`. Neither an earlier nor later observation proves its type. The next sample at `:14` has lost it, while the browser remains until `05:23:22`; this is not a proven GPU/utility child losing its command line at browser exit. The known GPU PID 38184 and utility PIDs 31140/24712/49280 have separate, consistently typed identities. A short-lived utility child is plausible, but parentage alone is insufficient evidence.

`classifyWindowsChrome` (`xb5b_accept.mjs:37`) already caches only a type proven by a nonempty command for the exact PID/parent/creation key and counts every new UNKNOWN. No classifier change is justified. New tests at `tests/gfx_gbg1_gpu.test.mjs:37` cover GPU and utility command-line loss, PID reuse and parent changes, and the actual unobserved 57552 identity. The audit lifecycle test at `:59` confirms that disappearance/closure never erases the second PID or changes FAIL to PASS. Host follow-up should record process-start/stop command lines, not infer a missing type or clear the original failed audit.

## Pages timeout and open handles

`selector-pages-timeout.json` records only a candidate process, created `05:49:06.5346370Z` and stopped `05:54:25.1050570Z`: **318.57 s**, despite the stated 120 s module deadline. `test-select.log:2300` records 319,311.51 ms and no completed Pages subtest list or active-handle dump. It cannot distinguish an active synchronous operation from a teardown/open-handle wait. `selected-comparison.json:22` explicitly retains the timeout outside its paired assertion comparison; byte-identical test source alone does not prove that BASE also hangs.

The test and builder use synchronous Git subprocesses (`tests/pages/build_pages.test.mjs:173`, `tools/build_pages.mjs:641`), synchronous esbuild (`build_pages.mjs:384`) and a complete sign-baseline scan. They do not install an application server/interval, and the CDN case injects its fetch implementation (`build_pages.test.mjs:706`); the deploy cases use the stub and require storage inputs. Native synchronous subprocess work can outlast a JavaScript deadline. The immediately following REL2 module also reports missing esbuild on the host (`test-select.log:2336`); this documents a host dependency difference, not proof of this timeout's cause.

Offline `node --test --test-timeout=120000 tests/pages/build_pages.test.mjs` completed naturally: **28 PASS / 0 FAIL / 4 input skips**, 19.95 s, exit 0. A second run with an external `node:test.after` observation preload also completed naturally; `pages-handles.json` shows only two stdio PipeWrap/Socket handles and zero active requests, with no timer, worker, child-process or server handle. No forced exit or teardown workaround was used. Logs/preload are in `pages-baseline.tap`, `pages-handles.tap`, `pages-handles.mjs`. Both runs use unchanged snapshot Pages sources; four cases cannot run without the pinned game/audio storage commits. This rules out an unconditional open-handle hang in the exercised Linux cases, not a host-only or input-dependent leak. The host BASE tree/Windows environment is unavailable here; **baseline timeout equivalence remains unproven**.

Next host check: run that same module on pristine BASE and candidate with the same external TEMP, dependencies and pinned storage objects, without `--test-force-exit`; use the external `pages-handles.mjs` preload with distinct evidence filenames. Keep subtest TAP, process/child stacks and active handles before an owned outer deadline. A deadline alone or identical source is not a BASE failure certificate.

## GBG1FU validation

`node --test tests/gfx_gbg1_gpu.test.mjs`: **6 PASS / 0 FAIL / 0 skips**, including the three new offline tests. `node --test tests/gfx_xb5b_accept.test.mjs`: **11 PASS / 0 FAIL / 0 skips**. Full-pass timing is an intentional failed budget assertion, not a unit-test pass. No GPU gate has changed.

The scoped selector was run against the explicit snapshot SHA, without ancestry lookup or the full suite:

```text
node /work/attach/primer/test_select.mjs --base e1b266c52924395c409fff2ff01b05784b49f6e6 --run --concurrency 1 --test-timeout 120000
TEST_SELECT pass=193 fail=1 files=19 ms=349512 skip=14
```

The final docs/knowledge edits select three additional files (`test-selection-final.json`): `tests/e9_xq_labels.test.mjs`, `tests/solo_public.test.mjs`, `tests/v2/i1e_activation.test.mjs`. Running those with `node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=120000` gives **34 PASS / 0 FAIL / 0 skips** (`selected-supplement.tap`). Thus all **22 finally selected files** ran: **227 PASS / 1 FAIL / 14 skips**; no selected file was omitted. Pages and REL2 both returned naturally in the selector too.

The sole failure is E10's `tests/npc5/nk1b.test.mjs: host path`. A read-only preload supplies the exact snapshot bytes of the sole changed file under `tests/` to the census; its assertions, inventory and other inputs are unchanged. Snapshot replay and candidate both give **2 PASS / 1 FAIL** with that same name/diagnostic (`e10-snapshot.tap`, `e10-current.tap`, `e10-baseline-comparison.json`). This establishes the failure in this box's snapshot; it makes no new claim about the unavailable original Windows base. The historical GBG1 selector above remains a failed host run. No inherited test or environment gate was edited, and no dependency was installed.

STATUS: NO-GO: street 0/240 PASS; synchronous planner/activation and measured budget gates remain open; strict OFF pixel equality fails; unclassified capture PID remains FAIL; historical selected tests remain red; host build-pages timeout not baseline-proven
