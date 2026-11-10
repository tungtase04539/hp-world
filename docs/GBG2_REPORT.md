# GBG2 — GBG1FUFU real-GPU measurement

Candidate/noibo at dispatch: `0767bce8ddc3a4c9b29dbfdef19743477135d559`. Pristine GBG1 BASE: `433f29fb31f08504640c06474356f834e1619163`. Pinned lite assets: `0120be106238e95d8db230ce960061a1defa15ec`. Node v24.15.0; Chrome 157; NVIDIA GeForce RTX 4060 Laptop, ANGLE D3D11. All browser commands use gpulock with HPW_GPU_SLOTS=1, bounded outer commands and sequential launches. No push/deploy.

## Plan and reproducibility

The requested standalone GBG1FU/FUFU report paths do not exist at noibo 0767bce8. Their reviewed sections, including the complete 32-line producer/finalizer proposal and A/A recipe, are appended to docs/GBG1_REPORT.md. XB10b Gate B still requires combined graphics, count/drive, full-art/device coverage and other outstanding owner gates.

The A/A preload was extracted verbatim from that section (SHA-256 `d13b93f000d41b626c186ff5632aa0949ac3aeff28e08ecc9697ef3b2ad21a20`). The first invocation failed before any browser launch because Node on Windows requires a file: URL for an absolute --import path. Its logs remain in aa-t{3,1}/. The executed native wrapper changes only that path representation; T1 applies the identical recipe with --tier 1. No runtime, original QA module, comparator, pixel, threshold, effect or parity-pin change. Base serving uses the existing absolute archive, verified against 1977 Git blobs. The old asset cache lacked 122 files; a separate complete export verifies 2477 pinned blobs.

Commands/scripts and every exit are under [jobs-out/GBG2](../jobs-out/GBG2/): aa-run.mjs, fixed-final.mjs, aa-native-t{3,1}/recipe-run.mjs, planner-run.mjs, planner-preload.mjs, planner-gpu.mjs and night-run.mjs. The pristine base archive is unchanged. Raw PNGs, pinned asset export and large DevTools traces remain local; manifest.json records their hashes.

## Fixed-final A/A — default OFF

Exactly three independent BASE boots per tier, all C1–C8 day/night views, 384×216 DPR1, lite/MSAA0, seed314159, fixed epoch/date/weather and walk cameras. Each held shot resets ms and timestamp to 10,000,000+1,000,000×(2×sceneIndex+night), RNG to 314159+2×sceneIndex+night and visual phase to 60200+10000×sceneIndex+5000×night. The environment is rebaked once, then exactly eight completed renders at step(1/30), simulation dt=0. Every existing effect and decoded RGBA pixel remains in the strict comparison.

| Tier / BASE pair | Exact views / 16 | Different pixels | Camera / environment / counts | Strict verdict |
| --- | ---: | ---: | --- | --- |
| T3 base-r1/base-r2 | 13 | 134 | PASS | FAIL |
| T3 base-r1/base-r3 | 13 | 89 | PASS | FAIL |
| T3 base-r2/base-r3 | 14 | 195 | PASS | FAIL |
| T1 base-r1/base-r2 | 16 | 0 | PASS | FAIL |
| T1 base-r1/base-r3 | 16 | 0 | PASS | FAIL |
| T1 base-r2/base-r3 | 16 | 0 | PASS | FAIL |

| Blocked stage | T3 | T1 |
| --- | --- | --- |
| Candidate captures | 0/48 views, UNMEASURED | 0/48 views, UNMEASURED |
| BASE/candidate comparisons | 0/48 view pairs, UNMEASURED | 0/48 view pairs, UNMEASURED |

| Tier / repeat | Views | Page / console / HTTP / resource errors | Launches | Possible browser PIDs | Audit | Closed |
| --- | ---: | --- | ---: | ---: | --- | --- |
| T3 r1 | 16 | 0 / 0 / 0 / 0 | 1 | 1 | PASS | YES |
| T3 r2 | 16 | 0 / 0 / 0 / 0 | 1 | 1 | PASS | YES |
| T3 r3 | 16 | 0 / 0 / 0 / 0 | 1 | 2 | FAIL | YES |
| T1 r1 | 16 | 0 / 0 / 0 / 0 | 1 | 2 | FAIL | YES |
| T1 r2 | 16 | 0 / 0 / 0 / 0 | 1 | 2 | FAIL | YES |
| T1 r3 | 16 | 0 / 0 / 0 / 0 | 1 | 2 | FAIL | YES |

PASS capture audits and zero-pixel equality are both mandatory. UNKNOWN child PIDs remain possible browsers under the unchanged conservative classifier; parentage or later disappearance does not reclassify them. capture-audits.json and each chrome-processes.jsonl preserve PID/parent/creation/type evidence. No repeat was retried or selected to obtain a favorable result.

Both BASE stages fail, so the recipe blocks every candidate boot and all BASE/candidate pairs. Those rows are UNMEASURED. Same-source variability is established; these measurements cannot assign its cause solely to the GPU or prove a candidate regression. Reset/final state and render/pass/target data are in aa-clocks.json; per-view comparisons in aa-views.csv; every differing decoded pixel and RGBA pair in aa-pixels.json.gz. The added evaluateAA helper independently enforces the recipe state/progression rules and never changes the existing comparator.

| Tier | Reset drift vs r1 | Final state drift vs r1 | Settings drift vs r1 | Eight renders per shot |
| --- | ---: | ---: | ---: | --- |
| T3 | 0 | 4 | 0 | 48/48 |
| T1 | 0 | 4 | 0 | 48/48 |

## Native planner diagnostics — T3 and T1

The 32-line proposal is a multi-producer iterator/finalizer rewrite, not 32 changed runtime lines. It is still unimplemented. No broad rewrite fits this task’s ≤40-line gfx repair allowance, and no narrow cause has been demonstrated. The specified prerequisite (all eight producers/finalizer within 300 ms, exact synchronous oracle bytes) therefore cannot pass. The five-profile/240-cell acceptance matrix is not rerun or relabelled; GBG1 remains 0/240 PASS.

Separate diagnostic captures reuse the existing XB5b native boot and exact ON URL at the original T3 PC/T1 phone viewports with hardware MSAA. Only an in-memory observed planner source records preceding pause, synchronous start/end and pass completion; the original two samples around steps.next() and rejection remain. DevTools CPU profiling/tracing is active, so these are diagnostic CPU timings on a real-GPU session, not replacement acceptance/FPS evidence. Uncapped launch flags match GBG1; default-vsync captures test starvation independently. Whole producer callbacks still run synchronously.

| Profile / launch | Slices observed | Longest slice ms / 300 | Pass completed in rejected slice | Legacy seed plan exists | Dressing ready | Audit |
| --- | ---: | ---: | --- | --- | --- | --- |
| T3 uncapped | 723 | 95172.00 | 4 | YES | NO | PASS |
| T1 uncapped | 681 | 90246.00 | 4 | YES | NO | FAIL |
| T3 vsync | 674 | 91107.80 | 4 | YES | NO | PASS |
| T1 vsync | 736 | 89904.50 | 4 | YES | NO | FAIL |

Raw hasPlan=true records the pre-existing legacy pole/wire seed created by street/index.js before deferred planning. Every diagnostic has ready=false, needsInitialPlan=true, builds=0 and a planning failure; only pass1/2 counts are nonzero, with pass3–8 all zero. The rejected generation leaves that seed intact. Plan presence therefore supplies no street-activation PASS.

| Profile / launch | Pause before rejected slice ms | Rejected slice ms |
| --- | ---: | ---: |
| T3 uncapped | 11.90 | 95172.00 |
| T1 uncapped | 11.00 | 90246.00 |
| T3 vsync | 10.50 | 91107.80 |
| T1 vsync | 9.60 | 89904.50 |

Raw boot records, rejection messages, renderer/tier, every slice/pass event, CPU profiles and GC/timeline traces are in planner-{t3,t1}-{uncapped,vsync}/. Their values remain FAIL or UNMEASURED explicitly. planner-summary.json and planner-slices.csv contain the numeric summary.

All four CPU profiles attribute the long synchronous work to kerb.run → market/reserveGroup → stalls.extentReason. The hottest sampled locations include stalls.js:100 (pole-offset distance checks inside every envelope sample) and stalls.js:73. For T3 uncapped, kerb.run has 90,385.720 ms inclusive sampled attribution over the whole boot/profile; this is not an isolated-pass GPU timing. Per-stack CPU samples and GC event counts are in profile-analysis.json; nested GC trace durations are not summed as exclusive GC time. The default-vsync failures exclude uncapped scheduling as a sufficient explanation.

## Offline prerequisite and T1 night

The unchanged full-world street_timing command completed=true, all 8 passes; longest slice 82542.08 ms against 300 ms; total 112296.80 ms. Its original final assertion determines the nonzero exit. Full facts, every slice and pass are in planner-timing.json and planner-timing.log.

| Offline rejected slice | Work | Uninterrupted ms / 300 |
| --- | --- | ---: |
| 754 | kerb pass4 | 82542.0830 |
| 755 | seating pass5 | 4233.1480 |
| 756 | parked pass6 | 368.8061 |
| 757 | clutter pass7 | 4670.6777 |
| 758 | decals pass8 | 2988.5344 |
| 759 | finalizer | 4135.7637 |

This is the original worldSource() CPU input (actual props/RB/terrain, no runtime landmark/tree colliders). Its six over-budget slices include producers and the finalizer; fixing one pole scan alone cannot establish bounded scheduling or canonical byte equivalence for all of them.

The exact 256-bay/cafe/hour10 injected callback reproduction rejects at 320 ms against 300 ms (planner-injected.json); this is a deterministic CPU fixture, not GPU performance.

T1 night uses the original unmodified functional probe/comparator at C2 19:30 and the original four ROI rectangles, sRGB decoding and arithmetic linear Rec.709 means. No gain/ROI change.

| ROI | ON/OFF | Gate ≥0.8 |
| --- | ---: | --- |
| shopsLeft | 1.245061150420 | PASS |
| signsLeft | 1.061084868457 | PASS |
| shopsRight | 0.924463885721 | PASS |
| signsRight | 0.875442285410 | PASS |

Overall night gate: PASS. See night-t1.json, night-t1-{off,on}/result.json and their process logs.

## Validation, scope and remaining gates

New regression: tests/gfx_gbg2_aa.test.mjs checks complete fixed repeats, zero-pixel/audit/software failures, the reset formula, exactly eight renders and final-state/settings drift. Candidate 3/3 PASS; the copied new test fails because its QA helper is absent on both pristine 0767bce8 and the selector's exact noibo SHA below. Evidence: new-test-on-base.log, new-test-on-selector-base.log, new-test-green.log and test-base-worktree.log. The existing GBG1 GPU/clock regressions also pass 6/6 (gbg1-clock-tests.log). No existing assertion is edited.

Required selected tests (no full suite):

```text
TEST_SELECT pass=218 fail=38 files=28 ms=1209084 skip=3
```

Command: node C:/Users/Admin/hp-world-work/box-attach/primer/test_select.mjs --base noibo --run --concurrency 1 --test-timeout 120000, through gpulock with a bounded outer command. Raw TAP and command/deadline records are retained. A nonzero selector is not relabelled green or automatically described as inherited.

The moving noibo ref resolved to `091dcf0e96b57e0aee208b6c12a6894f185745b6` for selection (28 files; full=false). It advanced after the captures; the captured candidate remains pinned to 0767bce8. The intervening commits change documentation/OPS3 artifacts, with no runtime, shipped capture protocol, comparator or threshold difference. Dependencies are reused through ignored local junctions (dependencies.json), with no installation or package/lock change. TEMP is shared outside both worktrees.

| Failed selected file | BASE exit | Identical test source | Same named failures on both | Limit |
| --- | ---: | --- | --- | --- |
| tests/e10_hermetic_census.test.mjs | 1 | YES | 1 name | Named assertions reproduced; no full-module equivalence claim |
| tests/gfx_ktx2.test.mjs | 1 | YES | 1 name | Named assertions reproduced; no full-module equivalence claim |
| tests/v2/g3a_isolation.test.mjs | 1 | YES | 1 name | Named assertions reproduced; no full-module equivalence claim |
| tests/v2/g3c_isolation.test.mjs | 1 | YES | 1 name | Named assertions reproduced; no full-module equivalence claim |
| tests/v2/i1e_activation.test.mjs | 124 (timeout) | YES | 1 name | single failing cleanup case only; outer timeout is not a complete module equivalence certificate |
| tests/v2/nx21_port_isolation.test.mjs | 1 | YES | 30 names | Named assertions reproduced; no full-module equivalence claim |
| tests/pages/build_pages.test.mjs | 124 (timeout) | YES | UNPROVEN | a deadline is not a completed assertion/timeout-cause equivalence certificate |
| tests/voice_qa/contracts.test.mjs | 1 | YES | 2 names | Named assertions reproduced; no full-module equivalence claim |

Every failed selected file has a targeted run on the exact selector BASE. baseline-comparison.json checks names against actual candidate FAIL entries, not mere test-name presence. This supports the listed repeated assertion failures only. I1e reruns just its failing cleanup case and then reaches its 30 s outer deadline; full-module equivalence is unproven. Pages also reaches its 360 s outer deadline without completed assertions; matching timeout root cause and full-module equivalence remain unproven. NX21 nested failure names are not a leaf-test count. Logs and commands: baseline-failures.json and base-*.tap.raw{,.command.json}.

| Candidate selector deadline action | UTC | Owned worker PID | taskkill status |
| --- | --- | ---: | ---: |
| I1e cleanup worker | 2026-11-10T10:46:24.019Z | 43872 | 0 |
| Pages worker | 2026-11-10T10:53:43.652Z | 42836 | 255 |

The monitor intervened only after an owned worker exceeded 360 s and TAP stayed silent for 180 s; its creation identity and ancestry are recorded in test-select-command.json. The nominal Node test timeout was 120 s, but these workers exceeded it. I1e taskkill returned 0. Pages taskkill returned 255; the selector subsequently recorded a failed file after 371581.051 ms. Neither action nor the eventual selector completion is a PASS or proof of cleanup success. Read-only baseline-processes.jsonl preserves the owned Pages activity and an empty post-run snapshot.

The final read-only closure check finds no surviving process with any of the 11 recorded PID/creation identities and no task-specific I1e root or descendant (final-process-check.json). This establishes that final snapshot only; timeout cause and module equivalence remain unresolved.

Runtime changes: 0 lines in js/gfx/**. Budget/threshold/flag/golden source pins and ASSETS_SHA remain unchanged. Both current owner STATUS lines remain NO-GO with this evidence. Full street activation/budget/visibility, strict OFF certification, combined gfx2=1, full-art/VRAM, other hardware/phone coverage, residency/cache/context restore and owner review remain open. A passing T1 image comparison alone cannot clear Gate B.

STATUS: NO-GO: BASE A/A fails strict pixel/audit/final-state gates; candidate pairs are blocked; planner admission and outstanding Gate B rows remain uncleared
