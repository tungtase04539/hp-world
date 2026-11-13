# SC08R — clear-view school QA

NO-GO. The QA changes and additive regression are committed for review; the measured exteriors do not meet the all-school requirement. No product files were changed. T3 has 0/44 passing rows when the mandatory overview is included (11 near checklists pass); T1 has 15/44 recorded passing checklists, which remain uncertified because the final audit found an unresolved overhead-probe defect. Every school was reviewed, including the three explicitly unattempted outside-radius schools. G4 identity visibility and G6 remain failed. G7 is FAIL.

## Provenance and scope

BASE: `2d17603bd4b81b83f7f41777b71cb845db30990b`. Branch: `mac/SC08R`. SC07R merge: `bf2da305631605b4e6e8d0a0a6f0f0b15cde3e99`; SC06R merge: `c637b7f4574db10208f2876c59d5219daab78cab`. Contract admission and first-parent dependency logs passed before edits (requires.json, dependency.txt). All diffs use this pinned base. Read CLAUDE.md, relevant KNOWLEDGE.md and docs/schools/KNOWLEDGE_SCHOOLS.md, both dependency reports, the supplied SC08 spec/report and old owner evidence. No owner approval is claimed.

Evidence root E: `/Users/macstudio/hp-world-work/jobs-out/SC08R`. Committed report and E/SC08R_REPORT.md are byte-identical. All evidence references below are relative to E unless they name a repository file. Raw captures and automatic checklists remain preserved; reviewed reports add manual judgments without replacing failed numeric facts. Incidental edits: none. `tourStops`, `viewsFor` and `schools_views.json` are unchanged. All original policy cases are unchanged; 13 cases were appended. Top-level tool imports remain node built-ins and schools/data.js.

Added deterministic bounded pose candidates, first-clear selection retaining every attempted result, native visible Mesh/InstancedMesh rays, collision/interior rejection, strict shot verdicts, coach disabling, alternate static roots and the complete 44-stop sweep. Capture-only `fabfree=0` retains CPU triangle arrays; actual Three prototype raycasts bypass citygen's picking-only no-ops. Missing geometry fails closed. Soak/performance retain normal memory behavior. The CPU fixtures exercise real Three with no browser.

## Assets and native renderer

ASSETS_SHA `0120be106238e95d8db230ce960061a1defa15ec` exists locally. Before extraction, 868.8 GiB was free (>10 GiB). A local Git archive supplied 2,798 files into a readonly task-owned mirror; checkout paths take precedence. At this pinned base the tracked checkout's 616 asset paths have zero intersection with that archive's paths, correcting the older spec's overlap assumption. All 616 checkout targets were also checked to resolve to their original checkout files in both mirrors; all 2,798 extracted files and 33 directories have no write bits (checkout-precedence-full.json). All 27 old 404 paths were filled and returned HTTP 200 (overlay.json, overlay-precedence.json). ROOT_B differs only by `SCHOOLS_DEFAULT = true` (rootB_flag.diff). No downloads or checkout asset edits occurred. Cleanup is recorded in cleanup.json.

Every browser metric below records runtime tier and GPU. GPU_NATIVE_1 is `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`; raw identities are in gpu-identities.json and each native JSON/CSV. GPU work used gpulock and its public lease propagation. No software GPU result is accepted.

## Failing-first and CPU evidence

The first new case is exactly “SC08R a blocked view never passes”. Pinned BASE fails with `SC08R blocked view passed: no shotVerdict`; 8 old cases pass, 6 first-batch new cases fail, zero skip/syntax/timeout (policy-base-red.tap). The final 21-case file also fails on BASE: 8 pass / 13 fail (base-final-policy-red.tap). The exact fractional-corridor endpoint witness failed on the pre-correction implementation, then passed (corridor-endpoint-before.tap).

Final policy: **21 pass / 0 fail / 0 skip**, plain Node and twice with `--import ./tests/net/register.mjs` (policy-plain.tap, policy-final1.tap, policy-final2.tap). The register is the test file's first statement and repo modules load dynamically afterward. Mandatory regression: **293 tests, 288 pass / 5 fail / 0 skip** (regress-final.tap). All five named assertion failures reproduce identically on pinned BASE: E10's ungated pinned fixture, NX225's E10/NX20 wrappers, SC07's pinned flag-off hash and SC07R's pinned world hash (base-regression-failures.tap, regression-classification.json). They are base/env, not new failures. JS i18n, content i18n and brand scans each exit 0.

After GPU measurements ended, the existing SC06/SC06R tests exported their numeric fixtures with `SC06_BUDGET_OUT=E/cpu-walk-budget.json SC06R_BUDGET_OUT=E/cpu-runtime-budget.json dl 300 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/schools/sc06_runtime.test.mjs tests/schools/sc06r_perf.test.mjs`: **35 pass / 0 fail / 0 skip** (cpu-numeric.tap). No test or product file changed for this export. A separate bounded CPU call to the existing build/plan APIs measured all 40 actual core schools (cpu-geometry.mjs). These are CPU observations, with no GPU claim.

| Tier | Actual-data massing tris / cap | Max detail tris / per-school cap | Massing calls |
|---|---|---|---|
| 0 | 713 / 8000 | 102 / 400 | 1 |
| 1 | 1275 / 15000 | 307 / 1000 | 2 |
| 2 | 1119 / 24000 | 2834 / 3000 | 2 |
| 3 | 1119 / 30000 | 4138 / 4500 | 2 |

| Tier | Injected runtime calls / cap | Runtime tris / full-budget cap | Texture MiB / cap | Resident / cap |
|---|---|---|---|---|
| 0 | 6 / 6 | 402 / 10640 | 1.8438 / 2 | 3 / 3 |
| 1 | 8 / 8 | 1532 / 20760 | 1.6979 / 3 | 4 / 4 |
| 2 | 10 / 10 | 9698 / 44400 | 10.0625 / 12 | 6 / 6 |
| 3 | 10 / 10 | 36616 / 69040 | 10.0625 / 12 | 8 / 8 |

The dense T3 CPU cluster reaches eight residents, 10 calls, 36,936 triangles, 10.0625 MiB and eight sign slots, within 8/10/69,040/12 MiB/8 respectively. Walk maxima and exact texture/main/shadow object ledgers are retained separately; original assertions are unchanged.

Final selector command: `dl 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 2d17603bd4b81b83f7f41777b71cb845db30990b --run --no-cache --test-timeout 240000`. Common and supplied primer copies have identical SHA-256. Selection is full=false; no full suite ran. Evidence: selector-release.log, selector-release-classification.json. Literal result:

```text
TEST_SELECT pass=776 fail=55 files=56 ms=1041651 skip=10
```

The 54 detailed assertion failures and one NX21 parent aggregate in the completed control run match pinned BASE after only root/temp-PID/timing/blank-line normalization; assertion hashes and values are retained. Mac /proc and lifecycle incompatibilities, stale isolation baselines, asset-bake metadata and publication-guard tests are listed per case in the classification JSON. The existing NXJc/NXJcc rendered controls ran headless as selected. Darwin skips and the selector's existing optional skips remain base/env; new policy tests have none. The selector's initial interrupted attempt and queued superseded attempt are retained separately, never substituted for the final line. Waiting for a test slot was not treated as a failure. The dedicated I1e worker required owned subtree cleanup after the same /proc failure reproduced on BASE; every signal rechecked live ancestry and cwd (selector-release-signals.jsonl/base-control-signals.jsonl). Pages workers were explicitly exempted from a total-file supervisor budget because Node's test timeout applies to individual cases; their complete results, including two BASE-identical failures, are retained. This budget exemption is recorded, not a passing assertion.

## G1–G8

| Gate | Result | Tier / GPU | Measurement and threshold | Evidence |
|---|---|---|---|---|
| G1 | PASS, base/env listed | 0–3 CPU | 293 tests: 288 pass, 5 identical inherited failures; policy 21/21 | regress-final.tap; regression-classification.json |
| G2 | PASS | 0–3 CPU | SC03/SC06 geometry/calls/atlas/residency assertions pass | regress-final.tap |
| G3 | PASS | 0–3 CPU | SC05/NQ06 clock and ceremony assertions pass | regress-final.tap |
| G4 | FAIL | T3/T1, GPU_NATIVE_1 | All scans 0; every tour shot has loaded Vietnamese U+1EA0–1EF9 face; 27 tier-school identity areas unverifiable | shots-analysis.json; reviewed sweeps |
| G5 | PASS | lite=T1/full=T3, GPU_NATIVE_1 | Complete assets; ON lite=0/full=0; waterbfs=0 | diag-final-run.json; diag_final_on_*.log; waterbfs.log |
| G6 | FAIL | T3/T1, GPU_NATIVE_1 | 44 rows each; T3 0 full rows / T1 15; blocked shots fail despite high luma | sweep-analysis.json; shots-analysis.json |
| G7 | FAIL | T3/T1-T2M/T2, GPU_NATIVE_1 | Five-pair medians/caps and shares below; no citation | perf-analysis.json; late-gates.json |
| G8 | PASS | T3, GPU_NATIVE_1 | ΔON−ΔOFF textures -4 ≤1, geometries -6 ≤2; resident 4 ≤8; tex 10.0625 ≤12 MiB; slots 8 ≤8; context 0 | soak-final-analysis.json |

G5's final ON runs both exit 0, so final OFF comparison is unnecessary. Earlier ON-lite admission failure and OFF 0/0 are retained in native-run.json but superseded by the successful bounded ON pair. Water BFS exits zero. G7 citation is forbidden: source/content/gfx changes after SC06R's first-parent merge include traffic.json.gz, foot_surface.js, lm/quanhoa.js, world.js and xb10_watchdog.mjs (g7-citation.json). SC06R's prior numeric PASS is not reused.

| Tour | Tier | Decor | Passing / attempted | Blocked | Coach / console / HTTP | Luma min | Font / decor |
|---|---|---|---|---|---|---|---|
| shots_t3 | 3 | on | 18/28 | 10 | 0/0/0 | 12.3274 ≥4 | true/true |
| shots_t3_off | 3 | off | 5/7 | 2 | 0/0/0 | 49.2114 ≥4 | true/true |
| shots_t1 | 1 | on | 18/28 | 10 | 0/0/0 | 13.2197 ≥4 | true/true |
| shots_t1_off | 1 | off | 5/7 | 2 | 0/0/0 | 43.6855 ≥4 | true/true |

Every tour row retains pose delta, hitOwner/class/distance, selection attempts and live re-probe. No blocked image passes. On sweeps, both tiers have 31/41 clear near cameras, 0 residency timeouts, 0 console errors, 0 failed HTTP responses and 0 coach-visible frames. T3 has 80 images (41 near +39 overview); T1 has 41 near images. Only four T3 overviews pass; 35 are blocked and two in-radius overviews are absent (w240967595, w242000287). Three radius exclusions have no images. All 16 review pages, their near/over tiles and available 2× crops were viewed, plus eight manual anchor crops (anchor-crops.json). Each page contains at most six schools.

Core corridors have zero sampled landmark/circle hits across all 37 resident-ready in-radius schools at both tiers. The final exact terminal supplement adds all three d=-4 m positions per school (111/tier), also zero hits (corridor_endpoints_t3.json, corridor_endpoints_t1.json). Raw captures predate the endpoint-only correction; camera/candidate/ray selection source is unchanged. The reviewed sweep cites both the original lattice and supplement rather than relabeling an old capture as a rerun. Numeric collision clearance does not prove a visible entrance: w240463782 still shows parcel_rails.

## G7 paired medians

Numbers are median B−A, not percent. Every accepted tier needs 60 valid CSV rows, three views and five pairs per metric; actual tier must match and renderer must be native. Caps T3/T2/T1: frame p95 +0.3/+0.3/+0.6 ms, calls +10/+10/+8, triangles +69040/+44400/+20760, texture+geometry+RT +8/+8/+2 MiB.

| Tier | View | Metric | Median B−A | Cap | Pairs | Result |
|---|---|---|---|---|---|---|
| 3 | 1280x720/sc_cluster | frame_p95 | 0.15 | 0.3 | 5 | PASS |
| 3 | 1280x720/sc_cluster | calls_total | 9 | 10 | 5 | PASS |
| 3 | 1280x720/sc_cluster | tris_total | -16340 | 69040 | 5 | PASS |
| 3 | 1280x720/sc_cluster | gpuMemMiB | 5.0768 | 8 | 5 | PASS |
| 3 | 1280x720/sc_thpt | frame_p95 | 0.95 | 0.3 | 5 | FAIL |
| 3 | 1280x720/sc_thpt | calls_total | 9 | 10 | 5 | PASS |
| 3 | 1280x720/sc_thpt | tris_total | -45464 | 69040 | 5 | PASS |
| 3 | 1280x720/sc_thpt | gpuMemMiB | 5.0768 | 8 | 5 | PASS |
| 3 | 1280x720/sc_voc | frame_p95 | 0.1 | 0.3 | 5 | PASS |
| 3 | 1280x720/sc_voc | calls_total | 9 | 10 | 5 | PASS |
| 3 | 1280x720/sc_voc | tris_total | -30895 | 69040 | 5 | PASS |
| 3 | 1280x720/sc_voc | gpuMemMiB | 4.639 | 8 | 5 | PASS |
| 1 / T2M | 1280x720/sc_cluster | frame_p95 | 0.25 | 0.6 | 5 | PASS |
| 1 / T2M | 1280x720/sc_cluster | calls_total | 5 | 8 | 5 | PASS |
| 1 / T2M | 1280x720/sc_cluster | tris_total | -1921 | 20760 | 5 | PASS |
| 1 / T2M | 1280x720/sc_cluster | gpuMemMiB | 1.6792 | 2 | 5 | PASS |
| 1 / T2M | 1280x720/sc_thpt | frame_p95 | 0.5 | 0.6 | 5 | PASS |
| 1 / T2M | 1280x720/sc_thpt | calls_total | 4 | 8 | 5 | PASS |
| 1 / T2M | 1280x720/sc_thpt | tris_total | -11324 | 20760 | 5 | PASS |
| 1 / T2M | 1280x720/sc_thpt | gpuMemMiB | 1.6728 | 2 | 5 | PASS |
| 1 / T2M | 1280x720/sc_voc | frame_p95 | 0.2 | 0.6 | 5 | PASS |
| 1 / T2M | 1280x720/sc_voc | calls_total | 6 | 8 | 5 | PASS |
| 1 / T2M | 1280x720/sc_voc | tris_total | -12896 | 20760 | 5 | PASS |
| 1 / T2M | 1280x720/sc_voc | gpuMemMiB | 1.6586 | 2 | 5 | PASS |
| 2 | 1280x720/sc_cluster | frame_p95 | 0.45 | 0.3 | 5 | FAIL |
| 2 | 1280x720/sc_cluster | calls_total | 9 | 10 | 5 | PASS |
| 2 | 1280x720/sc_cluster | tris_total | -2538 | 44400 | 5 | PASS |
| 2 | 1280x720/sc_cluster | gpuMemMiB | 4.7621 | 8 | 5 | PASS |
| 2 | 1280x720/sc_thpt | frame_p95 | -0.45 | 0.3 | 5 | PASS |
| 2 | 1280x720/sc_thpt | calls_total | 9 | 10 | 5 | PASS |
| 2 | 1280x720/sc_thpt | tris_total | -16096 | 44400 | 5 | PASS |
| 2 | 1280x720/sc_thpt | gpuMemMiB | 4.7621 | 8 | 5 | PASS |
| 2 | 1280x720/sc_voc | frame_p95 | -0.3 | 0.3 | 5 | PASS |
| 2 | 1280x720/sc_voc | calls_total | 9 | 10 | 5 | PASS |
| 2 | 1280x720/sc_voc | tris_total | -10987 | 44400 | 5 | PASS |
| 2 | 1280x720/sc_voc | gpuMemMiB | 4.7863 | 8 | 5 | PASS |

| Tier | ON landmark shares | OFF landmark shares | Decision |
|---|---|---|---|
| 3 | callsTotal=true (10/65); trisTotal=true (9297/600000) | callsTotal=true; trisTotal=true | PASS (false OFF recorded as inherited where applicable) |
| 1 | callsTotal=true (8/26); trisTotal=true (2201/180000) | callsTotal=true; trisTotal=true | PASS (false OFF recorded as inherited where applicable) |
| 2 | callsTotal=true (10/50); trisTotal=true (5837/400000) | callsTotal=true; trisTotal=true | PASS (false OFF recorded as inherited where applicable) |

G8's final fresh OFF memory delta is 34 textures / 76 geometries, ON is 30/70. It uses the normal renderer path without capture-only geometry retention. No context loss or console/HTTP failure was recorded.

## 44-school checklist

Each cell is T3/T1: P=recorded PASS, F=FAIL, N=NA; R002 prevents certification of recorded passing probes. NA reasons are retained in sweep.json: gate-only synth 2 has no fence/OSM block/yard, permitted synth 1 has no OSM part where absent, and legacy anchors have no new planner OSM block. A failed name/logo-absent cell means its complete identity area could not be verified; it is not evidence that a logo exists. Anchor non-gate judgments are manual, including visible passage, and never inherit an automatic planner PASS. T3 full result additionally requires the overview. Evidence paths reference E; HTML indexes and JSON retain individual images/crops and full reasons.

| School | Gate | Sign | Name | Logo absent | Fence | OSM | Yard | Pole | No duplicate | Corridor | T3 over | Result T3/T1 | R | Evidence |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| n2481335127 | P/P | P/P | P/P | P/P | N/N | N/N | N/N | P/P | P/P | P/P | F | F/P | R001 | sweep_t3/review_01.png; sweep_t1 equivalent |
| n2481335128 | F/F | F/F | F/F | F/F | N/N | N/N | N/N | F/F | P/P | P/P | F | F/F | R001, R006, R007 | sweep_t3/review_01.png; sweep_t1 equivalent |
| n2481335129 | P/P | F/P | F/P | F/P | N/N | N/N | N/N | P/P | P/P | P/P | P | F/P | R008 | sweep_t3/review_01.png; sweep_t1 equivalent |
| n2481335132 | F/F | F/F | P/P | P/P | N/N | N/N | N/N | F/F | P/P | P/P | F | F/F | R001, R009, R010 | sweep_t3/review_01.png; sweep_t1 equivalent |
| n2495921972 | F/F | F/F | F/F | F/F | F/F | F/F | F/F | F/F | F/F | F/F | F | F/F | R003 | sweep_t3/review_01.png; sweep_t1 equivalent |
| n2495948281 | F/F | F/F | P/P | P/P | N/N | N/N | N/N | P/P | P/P | P/P | F | F/F | R001, R011 | sweep_t3/review_01.png; sweep_t1 equivalent |
| n2496861311 | P/P | P/P | P/P | P/P | P/P | N/N | P/P | P/P | P/P | P/P | F | F/P | R001 | sweep_t3/review_02.png; sweep_t1 equivalent |
| n2496861315 | P/P | F/P | F/P | F/P | P/P | N/N | P/P | F/F | P/P | P/P | F | F/F | R001, R012, R013 | sweep_t3/review_02.png; sweep_t1 equivalent |
| n2496907434 | P/P | P/P | P/P | P/P | N/N | N/N | N/N | F/F | P/P | P/P | F | F/F | R001, R014 | sweep_t3/review_02.png; sweep_t1 equivalent |
| n2497005986 | P/P | P/P | P/P | P/P | P/P | N/N | P/P | F/F | F/F | P/P | F | F/F | R001, R015, R016 | sweep_t3/review_02.png; sweep_t1 equivalent |
| n2497017032 | P/P | P/P | P/P | P/P | P/P | N/N | P/P | P/P | P/P | P/P | F | F/P | R001 | sweep_t3/review_02.png; sweep_t1 equivalent |
| n4635088993 | P/P | P/P | P/P | P/P | P/P | N/N | P/P | P/P | P/P | P/P | F | F/P | R001 | sweep_t3/review_02.png; sweep_t1 equivalent |
| n6362887562 | P/F | P/F | P/P | P/P | P/P | N/N | P/P | F/P | F/F | P/P | F | F/F | R001, R017, R018, R019 | sweep_t3/review_03.png; sweep_t1 equivalent |
| n6950433560 | P/P | P/P | P/P | P/P | P/P | N/N | P/P | P/P | F/F | P/P | F | F/F | R001, R020 | sweep_t3/review_03.png; sweep_t1 equivalent |
| n6953632305 | P/P | P/P | P/P | P/P | P/P | N/N | P/P | F/F | F/F | P/P | F | F/F | R001, R021, R022 | sweep_t3/review_03.png; sweep_t1 equivalent |
| n6959335300 | P/P | P/P | P/P | P/P | P/P | N/N | P/P | P/P | F/F | P/P | F | F/F | R001, R023 | sweep_t3/review_03.png; sweep_t1 equivalent |
| n9685819524 | P/P | F/F | F/F | F/F | P/P | N/N | P/P | P/P | F/F | P/P | P | F/F | R024, R025 | sweep_t3/review_03.png; sweep_t1 equivalent |
| nvt (anchor) | P/P | F/F | F/F | F/F | P/P | N/N | F/F | F/F | F/F | F/F | F | F/F | R001, R026, R027, R028, R029, R030 | sweep_t3/review_03.png; sweep_t1 equivalent |
| r14484151 | P/P | F/F | F/F | F/F | P/P | P/F | P/P | P/P | P/P | P/P | F | F/F | R001, R031, R032 | sweep_t3/review_04.png; sweep_t1 equivalent |
| saomai (anchor) | P/P | F/F | F/F | F/F | P/P | N/N | F/F | P/P | P/P | F/F | F | F/F | R001, R033, R034, R035 | sweep_t3/review_04.png; sweep_t1 equivalent |
| thcsnq (anchor) | F/F | P/P | P/P | P/P | P/P | N/N | P/P | P/P | P/P | P/P | F | F/F | R001, R036, R063, R064 | sweep_t3/review_04.png; sweep_t1 equivalent |
| thcstp (anchor) | F/F | F/F | F/F | F/F | F/F | N/N | F/F | F/F | F/F | F/F | F | F/F | R001, R037, R038, R039, R040, R041 | sweep_t3/review_04.png; sweep_t1 equivalent |
| w1120513526 | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | F | F/P | R001 | sweep_t3/review_04.png; sweep_t1 equivalent |
| w1124706317 | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | F/F | P/P | P | F/F | R042 | sweep_t3/review_04.png; sweep_t1 equivalent |
| w240409589 | F/F | F/F | F/F | F/F | P/P | P/P | P/P | F/F | P/P | P/P | F | F/F | R001, R043, R044 | sweep_t3/review_05.png; sweep_t1 equivalent |
| w240457742 | P/P | P/P | P/P | P/P | P/P | F/F | F/F | P/P | P/P | P/P | F | F/F | R001, R045, R046 | sweep_t3/review_05.png; sweep_t1 equivalent |
| w240463782 | F/F | F/F | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P | F/F | R047, R060, R061 | sweep_t3/review_05.png; sweep_t1 equivalent |
| w240524814 | F/F | F/F | F/F | F/F | F/F | F/F | P/P | F/F | P/P | P/P | F | F/F | R001, R048, R049, R050 | sweep_t3/review_05.png; sweep_t1 equivalent |
| w240654959 | F/F | F/F | F/F | F/F | F/F | F/F | F/F | F/F | F/F | F/F | F | F/F | R004 | sweep_t3/review_05.png; sweep_t1 equivalent |
| w240674455 | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | F/F | P/P | F | F/F | R001, R051, R062 | sweep_t3/review_05.png; sweep_t1 equivalent |
| w240967595 | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | F | F/P | R001 | sweep_t3/review_06.png; sweep_t1 equivalent |
| w241073073 | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | F | F/P | R001 | sweep_t3/review_06.png; sweep_t1 equivalent |
| w241211253 | F/F | F/F | F/F | F/F | F/F | F/F | F/F | F/F | F/F | F/F | F | F/F | R005 | sweep_t3/review_06.png; sweep_t1 equivalent |
| w241457661 | P/P | F/P | F/P | F/P | P/P | P/P | P/P | P/P | P/P | P/P | F | F/P | R001, R052 | sweep_t3/review_06.png; sweep_t1 equivalent |
| w241457662 | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | F | F/P | R001 | sweep_t3/review_06.png; sweep_t1 equivalent |
| w241574815 | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | F | F/P | R001 | sweep_t3/review_06.png; sweep_t1 equivalent |
| w241574834 | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | F/F | P/P | F | F/F | R001, R053 | sweep_t3/review_07.png; sweep_t1 equivalent |
| w241574835 | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | F | F/P | R001 | sweep_t3/review_07.png; sweep_t1 equivalent |
| w242000287 | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | F | F/P | R001 | sweep_t3/review_07.png; sweep_t1 equivalent |
| w242019416 | P/P | P/P | P/P | P/P | P/P | P/F | P/P | P/P | P/P | P/P | F | F/F | R001, R054 | sweep_t3/review_07.png; sweep_t1 equivalent |
| w242055607 | P/P | P/P | P/P | P/P | P/P | F/F | P/P | P/P | P/P | P/P | F | F/F | R001, R055 | sweep_t3/review_07.png; sweep_t1 equivalent |
| w242183726 | F/P | F/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | F | F/P | R001, R056 | sweep_t3/review_07.png; sweep_t1 equivalent |
| w242192608 | F/F | F/F | F/F | F/F | P/P | F/F | P/P | F/F | P/P | P/P | F | F/F | R001, R057, R058, R059 | sweep_t3/review_08.png; sweep_t1 equivalent |
| w680305271 | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | P/P | F | F/P | R001 | sweep_t3/review_08.png; sweep_t1 equivalent |

The three excluded gates are n2495921972, w240654959 and w241211253. All their items fail outside PLAY_RADIUS; none is marked NA. Legacy THCS Ngô Quyền's name plate is readable with an approximately 48 px native plate and a 2× crop, but its camera/interior check fails. NVT/Sao Mai/THCS Trần Phú identity areas remain unverified. Lê Hồng Phong w241574815's old facade obstruction is absent on this base and its near checklists pass; its required T3 overview still fails.

## R rows

Owner files below are triage starting points inferred from measured scene owners unless the generator/planner is explicit. They are not product edits or approval claims. Strict duplicate-audit candidates include shop signs and traffic_signal names matched by the task's expression; they are listed conservatively and are not all confirmed duplicate schools. Resolve each against SC07R's KEEP audit. A manual identity FAIL caused by hidden pixels requests inspectable evidence, not a claim of a forbidden logo.

| R | Gate | School | Item | Owner file | One-line scope | Evidence |
|---|---|---|---|---|---|---|
| R001 | G6 | n2481335127, n2481335128, n2481335132, n2495948281, n2496861311, n2496861315, n2496907434, n2497005986, n2497017032, n4635088993, n6362887562, n6950433560, n6953632305, n6959335300, nvt, r14484151, saomai, thcsnq, thcstp, w1120513526, w240409589, w240457742, w240524814, w240674455, w240967595, w241073073, w241457661, w241457662, w241574815, w241574834, w241574835, w242000287, w242019416, w242055607, w242183726, w242192608, w680305271 | T3 overview coverage | tools/qa/schools_tour.mjs | Resolve the required 30 m / height 12 m overview within radius: 35 captured views are blocked and 2 are absent; record kind=over instead of near. | sweep_t3/sweep.json; sweep_t3/visual-review.json |
| R002 | G6 | all camera probes | overhead non-foliage completeness | tools/qa/schools_tour.mjs | Remove the broad terrain-class exception from overhead rejection: a front-sided road roof at y=8 m incorrectly leaves the camera clear/valid in the real-Three CPU witness; the contract exempts foliage only. | overhead-road-fixture.json; overhead-road-fixture.mjs |
| R003 | G6 | n2495921972 | outside PLAY_RADIUS | js/schools/data.js (generator tools/gen_schools.mjs) | Resolve core gate at 1652.750 m; threshold 1584 m forbids a GPU attempt. | sweep_t3/sweep.json#n2495921972; sweep_t1/sweep.json#n2495921972 |
| R004 | G6 | w240654959 | outside PLAY_RADIUS | js/schools/data.js (generator tools/gen_schools.mjs) | Resolve core gate at 1660.293 m; threshold 1584 m forbids a GPU attempt. | sweep_t3/sweep.json#w240654959; sweep_t1/sweep.json#w240654959 |
| R005 | G6 | w241211253 | outside PLAY_RADIUS | js/schools/data.js (generator tools/gen_schools.mjs) | Resolve core gate at 1647.987 m; threshold 1584 m forbids a GPU attempt. | sweep_t3/sweep.json#w241211253; sweep_t1/sweep.json#w241211253 |
| R006 | G4/G6 | n2481335128 | gate, sign, realName, noLogo | js/world.js | Expose the entrance and complete identity plate at T3/T1 for verification; observed scene owners fab_main_0,2. | sweep_t3/sweep.json#n2481335128; sweep_t1/sweep.json#n2481335128 |
| R007 | G6 | n2481335128 | flagpole | js/world.js | Expose at least one required flagpole target; ray blocked by fab_main_0,2. | sweep_t3/sweep.json#n2481335128; sweep_t1/sweep.json#n2481335128 |
| R008 | G4/G6 | n2481335129 | sign, realName, noLogo | js/world.js | Expose the entrance and complete identity plate at T3 for verification; observed scene owners fab_main_0,2. | sweep_t3/sweep.json#n2481335129 |
| R009 | G6 | n2481335132 | gate, sign | js/world.js | Expose the entrance and complete identity plate at T3/T1 for verification; observed scene owners trees_bang3. | sweep_t3/sweep.json#n2481335132; sweep_t1/sweep.json#n2481335132 |
| R010 | G6 | n2481335132 | flagpole | js/world.js | Expose at least one required flagpole target; ray blocked by trees_phuong4. | sweep_t3/sweep.json#n2481335132; sweep_t1/sweep.json#n2481335132 |
| R011 | G6 | n2495948281 | gate, sign | js/world.js | Expose the entrance and complete identity plate at T3/T1 for verification; observed scene owners fab_main_-3,-1. | sweep_t3/sweep.json#n2495948281; sweep_t1/sweep.json#n2495948281 |
| R012 | G4/G6 | n2496861315 | sign, realName, noLogo | js/world.js | Expose the entrance and complete identity plate at T3 for verification; observed scene owners fab_main_1,-1. | sweep_t3/sweep.json#n2496861315 |
| R013 | G6 | n2496861315 | flagpole | js/world.js | Expose at least one required flagpole target; ray blocked by fab_det_1_-1, fab_main_1,-1. | sweep_t3/sweep.json#n2496861315; sweep_t1/sweep.json#n2496861315 |
| R014 | G6 | n2496907434 | flagpole | js/world.js | Expose at least one required flagpole target; ray blocked by trees_banglang7. | sweep_t3/sweep.json#n2496907434; sweep_t1/sweep.json#n2496907434 |
| R015 | G6 | n2497005986 | flagpole | js/world.js | Expose at least one required flagpole target; ray blocked by trees_catcut19. | sweep_t3/sweep.json#n2497005986; sweep_t1/sweep.json#n2497005986 |
| R016 | G6 | n2497005986 | noLegacyDuplicate | js/world.js | Resolve the strict within-15 m audit candidates real_shop_signs_streamed against the SC07R KEEP list; these are not confirmed duplicate schools. | sweep_t3/sweep.json#n2497005986; sweep_t1/sweep.json#n2497005986 |
| R017 | G6 | n6362887562 | gate, sign | js/world.js | Expose the entrance and complete identity plate at T1 for verification; observed scene owners trees_bang2. | sweep_t1/sweep.json#n6362887562 |
| R018 | G6 | n6362887562 | flagpole | js/world.js | Expose at least one required flagpole target; ray blocked by trees_catcut19, lmp_school_flag_pole. | sweep_t3/sweep.json#n6362887562 |
| R019 | G6 | n6362887562 | noLegacyDuplicate | js/world.js | Resolve the strict within-15 m audit candidates real_shop_signs_streamed against the SC07R KEEP list; these are not confirmed duplicate schools. | sweep_t3/sweep.json#n6362887562; sweep_t1/sweep.json#n6362887562 |
| R020 | G6 | n6950433560 | noLegacyDuplicate | js/world.js | Resolve the strict within-15 m audit candidates real_shop_signs_streamed against the SC07R KEEP list; these are not confirmed duplicate schools. | sweep_t3/sweep.json#n6950433560; sweep_t1/sweep.json#n6950433560 |
| R021 | G6 | n6953632305 | flagpole | js/world.js | Expose at least one required flagpole target; ray blocked by trees_bang2. | sweep_t3/sweep.json#n6953632305; sweep_t1/sweep.json#n6953632305 |
| R022 | G6 | n6953632305 | noLegacyDuplicate | js/world.js | Resolve the strict within-15 m audit candidates traffic_signal_poles against the SC07R KEEP list; these are not confirmed duplicate schools. | sweep_t3/sweep.json#n6953632305; sweep_t1/sweep.json#n6953632305 |
| R023 | G6 | n6959335300 | noLegacyDuplicate | js/world.js | Resolve the strict within-15 m audit candidates real_shop_signs_streamed against the SC07R KEEP list; these are not confirmed duplicate schools. | sweep_t3/sweep.json#n6959335300; sweep_t1/sweep.json#n6959335300 |
| R024 | G4/G6 | n9685819524 | sign, realName, noLogo | js/world.js | Expose the entrance and complete identity plate at T3/T1 for verification; centre rays pass but the manual image/crop does not expose the complete plate. | sweep_t3/sweep.json#n9685819524; sweep_t1/sweep.json#n9685819524 |
| R025 | G6 | n9685819524 | noLegacyDuplicate | js/world.js | Resolve the strict within-15 m audit candidates real_shop_signs_streamed against the SC07R KEEP list; these are not confirmed duplicate schools. | sweep_t3/sweep.json#n9685819524; sweep_t1/sweep.json#n9685819524 |
| R026 | G4/G6 | nvt | sign, realName, noLogo | js/world.js | Expose the entrance and complete identity plate at T3/T1 for verification; centre rays pass but the manual image/crop does not expose the complete plate. | sweep_t3/sweep.json#nvt; sweep_t1/sweep.json#nvt |
| R027 | G6 | nvt | yard | js/world.js | Provide the required yard for this school type; current plan/image does not meet the requirement. | sweep_t3/sweep.json#nvt; sweep_t1/sweep.json#nvt |
| R028 | G6 | nvt | flagpole | js/world.js | Expose at least one required flagpole target; ray blocked by see recorded facts. | sweep_t3/sweep.json#nvt; sweep_t1/sweep.json#nvt |
| R029 | G6 | nvt | noLegacyDuplicate | js/world.js | Provide a complete manual view establishing one legacy assembly without duplicates; the current image is occluded. | sweep_t3/sweep.json#nvt; sweep_t1/sweep.json#nvt |
| R030 | G6 | nvt | corridor | js/world.js | Provide visible manual anchor passage evidence; the core numeric corridor result does not establish this anchor. | sweep_t3/sweep.json#nvt; sweep_t1/sweep.json#nvt |
| R031 | G4/G6 | r14484151 | sign, realName, noLogo | js/world.js | Expose the entrance and complete identity plate at T3/T1 for verification; centre rays pass but the manual image/crop does not expose the complete plate. | sweep_t3/sweep.json#r14484151; sweep_t1/sweep.json#r14484151 |
| R032 | G6 | r14484151 | osmBlocks | js/world.js | Expose at least one required osmBlocks target; ray blocked by fab_main_-1,0. | sweep_t1/sweep.json#r14484151 |
| R033 | G4/G6 | saomai | sign, realName, noLogo | js/world.js | Expose the entrance and complete identity plate at T3/T1 for verification; observed scene owners mrg10_-2,1, mrg10_-3,2. | sweep_t3/sweep.json#saomai; sweep_t1/sweep.json#saomai |
| R034 | G6 | saomai | yard | js/world.js | Provide the required yard for this school type; current plan/image does not meet the requirement. | sweep_t3/sweep.json#saomai; sweep_t1/sweep.json#saomai |
| R035 | G6 | saomai | corridor | js/world.js | Provide visible manual anchor passage evidence; the core numeric corridor result does not establish this anchor. | sweep_t3/sweep.json#saomai; sweep_t1/sweep.json#saomai |
| R036 | G6 | thcsnq | gate | js/world.js | Expose the entrance and complete identity plate at T3/T1 for verification; observed scene owners fab_main_-1,0. | sweep_t3/sweep.json#thcsnq; sweep_t1/sweep.json#thcsnq |
| R037 | G4/G6 | thcstp | gate, sign, realName, noLogo, fence | js/world.js | Expose the entrance and complete identity plate at T3/T1 for verification; observed scene owners fab_main_-2,0. | sweep_t3/sweep.json#thcstp; sweep_t1/sweep.json#thcstp |
| R038 | G6 | thcstp | yard | js/world.js | Provide the required yard for this school type; current plan/image does not meet the requirement. | sweep_t3/sweep.json#thcstp; sweep_t1/sweep.json#thcstp |
| R039 | G6 | thcstp | flagpole | js/world.js | Expose at least one required flagpole target; ray blocked by see recorded facts. | sweep_t3/sweep.json#thcstp; sweep_t1/sweep.json#thcstp |
| R040 | G6 | thcstp | noLegacyDuplicate | js/world.js | Provide a complete manual view establishing one legacy assembly without duplicates; the current image is occluded. | sweep_t3/sweep.json#thcstp; sweep_t1/sweep.json#thcstp |
| R041 | G6 | thcstp | corridor | js/world.js | Provide visible manual anchor passage evidence; the core numeric corridor result does not establish this anchor. | sweep_t3/sweep.json#thcstp; sweep_t1/sweep.json#thcstp |
| R042 | G6 | w1124706317 | noLegacyDuplicate | js/world.js | Resolve the strict within-15 m audit candidates traffic_signal_poles, traffic_signal_lamps against the SC07R KEEP list; these are not confirmed duplicate schools. | sweep_t3/sweep.json#w1124706317; sweep_t1/sweep.json#w1124706317 |
| R043 | G4/G6 | w240409589 | gate, sign, realName, noLogo | js/world.js | Expose the entrance and complete identity plate at T3/T1 for verification; observed scene owners fab_main_1,1. | sweep_t3/sweep.json#w240409589; sweep_t1/sweep.json#w240409589 |
| R044 | G6 | w240409589 | flagpole | js/world.js | Expose at least one required flagpole target; ray blocked by trees_bang2. | sweep_t3/sweep.json#w240409589; sweep_t1/sweep.json#w240409589 |
| R045 | G6 | w240457742 | osmBlocks | js/schools/plan.js | Provide the required osmBlocks for this school type; current plan/image does not meet the requirement. | sweep_t3/sweep.json#w240457742; sweep_t1/sweep.json#w240457742 |
| R046 | G6 | w240457742 | yard | js/schools/plan.js | Provide the required yard for this school type; current plan/image does not meet the requirement. | sweep_t3/sweep.json#w240457742; sweep_t1/sweep.json#w240457742 |
| R047 | G6 | w240463782 | gate, sign | js/world.js | Expose the entrance and complete identity plate at T3/T1 for verification; observed scene owners parcel_rails. | sweep_t3/sweep.json#w240463782; sweep_t1/sweep.json#w240463782 |
| R048 | G4/G6 | w240524814 | gate, sign, realName, noLogo, fence | js/world.js | Expose the entrance and complete identity plate at T3/T1 for verification; observed scene owners fab_main_3,0. | sweep_t3/sweep.json#w240524814; sweep_t1/sweep.json#w240524814 |
| R049 | G6 | w240524814 | osmBlocks | js/world.js | Expose at least one required osmBlocks target; ray blocked by fab_main_3,0. | sweep_t3/sweep.json#w240524814; sweep_t1/sweep.json#w240524814 |
| R050 | G6 | w240524814 | flagpole | js/world.js | Expose at least one required flagpole target; ray blocked by fab_main_3,0. | sweep_t3/sweep.json#w240524814; sweep_t1/sweep.json#w240524814 |
| R051 | G6 | w240674455 | noLegacyDuplicate | js/world.js | Resolve the strict within-15 m audit candidates real_shop_signs_streamed against the SC07R KEEP list; these are not confirmed duplicate schools. | sweep_t3/sweep.json#w240674455; sweep_t1/sweep.json#w240674455 |
| R052 | G4/G6 | w241457661 | sign, realName, noLogo | js/world.js | Expose the entrance and complete identity plate at T3 for verification; centre rays pass but the manual image/crop does not expose the complete plate. | sweep_t3/sweep.json#w241457661 |
| R053 | G6 | w241574834 | noLegacyDuplicate | js/world.js | Resolve the strict within-15 m audit candidates real_shop_signs_streamed against the SC07R KEEP list; these are not confirmed duplicate schools. | sweep_t3/sweep.json#w241574834; sweep_t1/sweep.json#w241574834 |
| R054 | G6 | w242019416 | osmBlocks | js/world.js | Expose at least one required osmBlocks target; ray blocked by fab_main_-3,2, fab_det_-4_4, trees_phuong5, horizon_r0s7. | sweep_t1/sweep.json#w242019416 |
| R055 | G6 | w242055607 | osmBlocks | js/world.js | Expose at least one required osmBlocks target; ray blocked by trees_bang3, trees_bang2, mrgm1_-1,-2. | sweep_t3/sweep.json#w242055607; sweep_t1/sweep.json#w242055607 |
| R056 | G6 | w242183726 | gate, sign | js/world.js | Expose the entrance and complete identity plate at T3 for verification; observed scene owners fab_det_-1_0. | sweep_t3/sweep.json#w242183726 |
| R057 | G4/G6 | w242192608 | gate, sign, realName, noLogo | js/world.js | Expose the entrance and complete identity plate at T3/T1 for verification; observed scene owners mrg10_-1,-2, mrg10_-3,-4. | sweep_t3/sweep.json#w242192608; sweep_t1/sweep.json#w242192608 |
| R058 | G6 | w242192608 | osmBlocks | js/world.js | Expose at least one required osmBlocks target; ray blocked by mrg10_-1,-2, trees_catcut10. | sweep_t3/sweep.json#w242192608; sweep_t1/sweep.json#w242192608 |
| R059 | G6 | w242192608 | flagpole | js/world.js | Expose at least one required flagpole target; ray blocked by trees_catcut10. | sweep_t3/sweep.json#w242192608; sweep_t1/sweep.json#w242192608 |
| R060 | G6 | w240463782 | resolved tour shots | js/world.js | Clear the measured tour sightline/camera envelope at parcel_rails; mn/near/10/on: blocked:parcel_rails; mn/near/21/on: blocked:parcel_rails; mn/near/10/off: blocked:parcel_rails | shots_t3/mn_near_10.png; shots_t3/mn_near_21.png; shots_t3_off/mn_near_10.png; shots_t1/mn_near_10.png; shots_t1/mn_near_21.png; shots_t1_off/mn_near_10.png |
| R061 | G6 | w240463782 | resolved tour shots | js/world.js | Clear the measured tour sightline/camera envelope at fab_main_0,2; mn/far/10/on: blocked:fab_main_0,2; mn/far/21/on: blocked:fab_main_0,2 | shots_t3/mn_far_10.png; shots_t3/mn_far_21.png; shots_t1/mn_far_10.png; shots_t1/mn_far_21.png |
| R062 | G6 | w240674455 | resolved tour shots | js/world.js | Clear the measured tour sightline/camera envelope at trees_xacu0; voc/far/10/on: blocked:trees_xacu0; voc/far/21/on: blocked:trees_xacu0 | shots_t3/voc_far_10.png; shots_t3/voc_far_21.png; shots_t1/voc_far_10.png; shots_t1/voc_far_21.png |
| R063 | G6 | thcsnq | resolved tour shots | js/world.js | Clear the measured tour sightline/camera envelope at fab_main_-1,0; thcsnq/near/10/on: blocked:fab_main_-1,0; thcsnq/near/21/on: blocked:fab_main_-1,0; thcsnq/near/10/off: blocked:fab_main_-1,0 | shots_t3/thcsnq_near_10.png; shots_t3/thcsnq_near_21.png; shots_t3_off/thcsnq_near_10.png; shots_t1/thcsnq_near_10.png; shots_t1/thcsnq_near_21.png; shots_t1_off/thcsnq_near_10.png |
| R064 | G6 | thcsnq | resolved tour shots | js/world.js | Clear the measured tour sightline/camera envelope at trees_bang3; thcsnq/far/10/on: blocked:trees_bang3; thcsnq/far/21/on: blocked:trees_bang3 | shots_t3/thcsnq_far_10.png; shots_t3/thcsnq_far_21.png; shots_t1/thcsnq_far_10.png; shots_t1/thcsnq_far_21.png |
| R065 | G7 | performance views | T3 ABBA / shares | js/schools/build.js | Reduce the recorded ON−OFF performance delta or resolve failing landmark shares; 1280x720/sc_thpt/frame_p95 0.95 > 0.3 | perf_final_t3/perf.csv; perf-analysis.json |
| R066 | G7 | performance views | T2 ABBA / shares | js/schools/build.js | Reduce the recorded ON−OFF performance delta or resolve failing landmark shares; 1280x720/sc_cluster/frame_p95 0.45 > 0.3 | perf_final_t2/perf.csv; perf-analysis.json |

## Gaps, timing and operations

Feature implementation froze at 2026-11-13 18:07:45 UTC (inside T+45). A real-Three witness later exposed a skipped exact -4 m corridor endpoint for fractional road lengths. A correctness-only source/test correction was made at 18:56:05 UTC, after the feature stop. This is an explicit process deviation: feature-freeze.json records both hashes/times; the new witness failed before the correction, the 21-case policy and required CPU regression were rerun, the final selector reran, and the native endpoint supplement covered both tiers. No pose/ray-selection behavior was changed after the visual freeze. The report does not claim full feature-stop compliance.

The first batch lease propagation was incomplete; its waiting child batch was stopped using verified own ancestry/cwd and archived as lease-abort evidence, then rerun with the public leaseEnv helper. Initial pre-fab/free-geometry captures were also superseded because they could not establish accurate rays. The initial selector cleanup interrupted additional own worker files; that attempt was superseded by complete bounded runs. These raw logs remain, not discarded. No foreign process was signaled, no port was freed, and no other job's files were removed. Every long command had a bounded deadline; selector deadlines were at least 90 minutes. Existing selector tests ran their local publication-refusal fixtures; no push, deployment or server restart was invoked by this job.

Required overview resolution remains incomplete in the tool (R001), and the all-item school criterion fails. Source review also found that the overhead test exempts the broad terrain class as well as vegetation (R002), whereas the contract exempts foliage only. An evidence-only real-Three CPU fixture confirms the defect: a front-sided road roof at y=8 m incorrectly returns clear=true/cameraValid=true for a camera at y=1.6 m (overhead-road-fixture.json). This failing audit witness is separate from the 21 passing policy cases and forbids certification of passing native checklists. No further feature change was made after this finding. No time spent on retries converts a missing or failed gate to PASS. See gates.json for all raw commands/statuses and self_review.md for the final TASK/A0–A9 audit. The detached base worktree and task-owned mirrors are removed after all consumers end; cleanup.json records actual removal. KNOWLEDGE.md and all product/other test files remain untouched.

## SC08R (2026-11-15)

A visible frustum object and high image variance do not establish an exterior view. Ray probes must retain CPU triangles, bypass picking-only raycast suppression, respect instance matrices and reject front-sided roof interiors, including road meshes classified as terrain. A clear centre ray still cannot certify a complete name plate; view every image and crop. Sample the exact corridor endpoint as well as its 0.1 m lattice. Preserve failed measurements and distinguish strict audit candidates, unverified pixels and confirmed obstructions. A readable near shot does not waive a required overview.

STATUS: NO-GO: G4, G6, G7 FAIL; R001–R066; feature-freeze deviation
