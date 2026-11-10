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

STATUS: NO-GO: street 0/240 PASS; activation/planning and measured budget gates remain open; strict OFF pixel equality fails; capture browser audit fails; selected tests remain red; build-pages timeout not baseline-proven
