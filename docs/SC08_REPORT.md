# SC08 — schools2011 QA

Pinned BASE: `b3742d12b7037feb8ec3239f7bb3fd344fed8c4d`. Branch: `mac/SC08`. Native macOS arm64 / Node v24.22.2. Evidence E: `/Users/macstudio/hp-world-work/jobs-out/SC08`. Run began 2026-11-13 07:08 UTC; feature code froze at 2026-11-13T07:41:37.319Z, before T+40. Native camera/sampling functions stayed fixed during GPU runs; the final pre-deadline QA change redacts admission paths and labels unavailable admission UNMEASURED.

The five owned files add a pure deterministic tour, three saved golden perf views, a self-registering hermetic policy test, rerun instructions and this report. Product source, content, CSS, other school/NQ tests and policy baselines retain pinned-base bytes. Nothing new is added to the Pages payload.

## Gate results

GPU identities are recorded verbatim beside every native sample and in E/gpu-identities.json; this report uses GPU_NATIVE_1 so renderer strings remain in evidence. All completed native samples use the same hardware identity, with no software-renderer rows. A reservation marker alone is never counted as a GPU measurement.

| Gate | Result | Tier | GPU / method | Evidence summary |
|---|---|---|---|---|
| G1 | PASS | 0/1/2/3 | Node | SC03 all tiers: city/detail/atlas/call ledgers, finite buffers and campus bounds |
| G2 | PASS | 0/1/2/3 | Node | SC03 tier ledgers and SC06 eight dense T3 campuses remain within their Node budgets |
| G3 | PASS | Node/shared clock | Node | SC05 2000 seeded instants and midnight/year edges; NQ06 shared clock and game-time independence |
| G4 | PASS | 3/1 | GPU_NATIVE_1 | School source/content scans have zero findings; loaded Be Vietnam Pro faces cover U+1EA0-1EF9 in both native tiers |
| G5 | UNMEASURED | 3/1 | SC07 cited native | SC07 native corridor fixes and water are evidenced; its complete clean lite diagnostic was not obtained. Historical OFF exceptions remain documented. |
| G6 | FAIL | 3/1 | GPU_NATIVE_1 | Frustum/luma/tier/decor/font checks recorded separately from console and manual occlusion findings |
| G7 | FAIL | 3/1/2 | GPU_NATIVE_1 | Five ABBA pairs per view, paired medians B-A; hardware validity and landmarks share rows are retained |
| G8 | PASS | 3 | GPU_NATIVE_1 | Paired renderer.info.memory deltas and every stop stats/debug, with 20s/10s settle and 6s stops |

Commands and detailed evidence are in E/gates.json, E/native-run.json, E/native-retries.json and [QA.md](schools/QA.md). G5 cites the SC07 native addendum: the two fixed corridors were verified, while its complete clean lite diagnostic remains a gap. Water connectivity reran successfully.

## CPU and failing-first proof

- Pinned-base source admission: 25/25 checks pass (E/requires.json). Mac admission uses git-show source and merged SC07 history; no final_gate.log is read.
- A1 pre-edit census is classified in E/census-classified.md; no outside count/fixture edit was needed.
- Test first, before the tool existed: 3 pass / 5 fail / 0 skip. First failure: `SC08 tour stops miss levels: mn,th,thcs,thpt,voc`; the saved-views equality also fails. E/base-red.tap and the final test copied onto a detached pinned base (E/base-final-test-red.tap) preserve assertion failures, without a SyntaxError, timeout or skip red.
- Final policy: 8/0/0 pass/fail/skip, twice with register preload and once plain. The first statement self-loads ../net/register.mjs, and only the tour module's own ERR_MODULE_NOT_FOUND maps to the stub. Global import keys stay unchanged.
- Mandatory CPU regression: 254/0/0, repeated on the final test shape. This includes all school tests, NQ06, hermetic e10/nx225 census, script hygiene and nx131 JS scanning. E/regress.tap, E/regress-final.tap; final hygiene also passes.
- JS/content/brand CLI scans exit 0. School JS/content findings are zero. The repository JS inventory's 9,071 existing strict findings remain under its unchanged baseline; brand scan has 0 hits, 77 allowed and 0 stale. E/i18n-js.log, E/i18n-content.log, E/brand.log.
- The supplied and common primer selectors have identical SHA-256 (E/selector-provenance.json). Final selection is unchanged: 54/1,673 files, full=false. No full suite runs.

```text
TEST_SELECT pass=794 fail=16 files=54 ms=774433 skip=10
```

All 16 selected failures reproduce in six pinned-base files. FIX2FU (3), NX86 (4), I1e (1), NX07 (2) and NX75 (4) are base/env: missing Linux /proc/prctl supervisor contracts on Darwin. The two Pages failures are unchanged source-context publication/deploy-stub assertions, reproduced on base. E/failure-classification.json and base-*.tap retain the comparisons. The base watchdog's outer timeout adds a file-level interrupted result; that is distinguished from the three selected named assertions.

Ten inherited skips concern two ring input opt-ins and eight Python/Pillow image-tool cases. No SC08 test skips. Selected NXJc/NXJcc browser tests ran in their shipped headless native mode and both passed; browser consumers were not excluded. The broken watchdog/I1e fixtures needed owned-process cleanup: exact live ancestry/cwd checks and the recorded original ancestry plus birth-time check for the one orphan are in E/owned-cleanup.jsonl and E/deadline-signals.jsonl. No foreign PID, process name, port or lease is targeted. The detached base is removed after comparisons.

## G4/G6 native tour

The tour covers five eligible core levels, a four-gate cluster and thcsnq: seven stops. Cameras use 18/80 m road-side offsets, height 1.6 m and a gate-facing yaw; all satisfy the 1,588 m play radius. Day is 10:00, night is setTime(21/24), and both NQ06 decoration dates are recorded by the CLI.

| Tier | Decor | Images | Minimum luma stddev | Vietnamese face | Raw result | Contact sheet in E |
|---|---|---|---|---|---|---|
| T3 | on | 28/28 | 10.222 >=4 | loaded, range covered | FAIL | shots_t3/index.html |
| T3 | off | 7/7 | 50.149 >=4 | loaded, range covered | FAIL | shots_t3_off/index.html |
| T1 | on | 28/28 | 10.678 >=4 | loaded, range covered | FAIL | shots_t1/index.html |
| T1 | off | 7/7 | 46.363 >=4 | loaded, range covered | FAIL | shots_t1_off_retry/index.html |

Completed numeric tour checks have nonblank images, matching tiers, expected on/off decoration instances and a loaded Be Vietnam Pro face whose unicodeRange covers U+1EA0–1EF9. Every result retains actual frustum counts and font faces. Raw FAIL results retain console resource errors; E/asset404-parity.json verifies the missing paths on both trees. Those environment failures are not hidden or repaired.

Manual review is separate (E/visual-review.json): canonical far MN/THCS/THPT captures are occluded by opposite street geometry or an alley. The THPT near view at w241574815 cannot certify the entrance/name/banner behind its front obstruction; SC07 records this as a historical OFF-world corridor exception. Data and planned gates differ by only rounding millimetres (E/gate-pose-diagnosis.json), so a planner relocation is not inferred. Frustum membership alone does not establish a clear exterior. Tutorial coach overlays remain visible.

## G7 paired performance and landmarks shares

A is this unchanged default-off checkout. B is an evidence-local symlink mirror; its only copied/changed source is SCHOOLS_DEFAULT=true. E/rootB_flag.diff records the sole flag-line difference, with identical asset availability. Runs are T3, T1/T2M, T2; each complete tier has 20 ABBA boots and three views, 60 rows and zero invalid GPU rows. Root B is removed after the runs.

Paired medians B−A, with the allowed upper bound after each slash:

| Tier / profile | View | Pairs | frame_p95 ms | calls_total | tris_total | tex+geo+rt MiB |
|---|---|---|---|---|---|---|
| T3 | sc_cluster | 5 | -0.150 / +0.3 | +15 / +10 | -11836 / +69040 | -20.144 / +8 |
| T3 | sc_thpt | 5 | +0.100 / +0.3 | +20 / +10 | -37844 / +69040 | -19.942 / +8 |
| T3 | sc_voc | 5 | -0.700 / +0.3 | +11 / +10 | -16916 / +69040 | -13.595 / +8 |
| T1 / T2M | sc_cluster | 5 | 0 / +0.6 | +7 / +8 | -98 / +20760 | +2.614 / +2 |
| T1 / T2M | sc_thpt | 5 | +0.100 / +0.6 | +6 / +8 | -10690 / +20760 | +2.614 / +2 |
| T1 / T2M | sc_voc | 5 | +0.250 / +0.6 | +3 / +8 | -7911 / +20760 | +2.614 / +2 |
| T2 | sc_cluster | 5 | -0.050 / +0.3 | +4 / +10 | -4079 / +44400 | -9.133 / +8 |
| T2 | sc_thpt | 5 | +0.050 / +0.3 | +6 / +10 | -16554 / +44400 | -8.931 / +8 |
| T2 | sc_voc | 5 | 0 / +0.3 | +3 / +10 | -8550 / +44400 | -5.727 / +8 |

T3 call growth decomposes into main/shadow/post +10/+5/0 at cluster, +13/+7/0 at THPT and +7/+4/0 at vocational. T1 memory growth is +2.53125 MiB textures, +0.082612991 MiB geometry, zero RT: +2.613862991 MiB total, above +2. The raw CSVs, all pair deltas and every view's threshold checks remain in E/native-analysis.json. These measure the pinned checkout with its recorded missing assets, rather than certifying a fully populated asset shipment. All complete ABBA sets are retained; retries cover missing datasets only.

Landmarks share probes tag roots, enable split statistics and retain an actual rendered sample with subsystems before evaluate(profile,sample).shares:

| Tier / profile | Share key | OFF | ON | Limit | Result |
|---|---|---|---|---|---|
| T3 | callsTotal | 0 | 4 | 65 | PASS |
| T3 | trisTotal | 0 | 1567 | 600000 | PASS |
| T1 / T2M | callsTotal | 0 | 7 | 26 | PASS |
| T1 / T2M | trisTotal | 0 | 1691 | 180000 | PASS |
| T2 | callsTotal | 0 | 8 | 50 | PASS |
| T2 | trisTotal | 0 | 3134 | 400000 | PASS |

Both false would be recorded INHERITED under A6; unavailable samples stay UNMEASURED. Raw CLI status also retains unrelated resource-console failures even when these specific share rows pass.

## G8 paired soak

Paired residual (delta ON minus delta OFF): textures 0 <=+1; geometries 0 <=+2. OFF delta {"textures":12,"geometries":67}, ON delta {"textures":12,"geometries":67}. Maximum resident=4 <=8, sign slots=8 <=8, school texMiB=10.0625 <=12, context losses=0. Each arm visits all ten gates and returns to the start. Evidence: soak_off_retry.json, soak_on_retry.json. Raw CLI cleanup/console status is retained separately; G8's memory oracle uses the A5 memory/residency/context criteria.

## Repair boxes and gaps

SC08 measures these findings and makes no product fix. The boxes name the starting file owner and a one-line follow-up scope.

| Box | Gate | Owner file | One-line scope | Evidence in E |
|---|---|---|---|---|
| SC08R | G6 | tools/qa/schools_tour.mjs | Retain canonical cameras and add an occlusion-aware auxiliary far capture for MN/THCS/THPT; current 80m poses do not show an accepted exterior. | visual-review.json; tour contact sheets |
| SC07R | G6 | js/world.js | Identify and clear the retained OFF-world front obstruction at w241574815; the near tour cannot certify its entrance/sign/banner. | thpt_near images; docs/SC07_REPORT.md historical 60 centre hits; gate-pose-diagnosis.json |
| SC06R | G7 | js/schools/index.js | Reconcile batch/shadow accounting and reduce full-scene schools-enabled draw submissions to the tier call caps; T3 includes +10/+5 main/shadow at cluster. | native-analysis.json; draw-call-diagnosis-t3.json |
| SC03R | G7 | js/schools/tex.js | Reduce T1 procedural texture residency so total B-A GPU bytes stay <=2 MiB; measured textures alone add 2.53125 MiB. | native-analysis.json; memory-call-diagnosis-t1.json |

Remaining gaps: clean complete G5 full/lite evidence, console-clean tour captures with available assets, accepted far exterior framing, and the measured G7 budget failures above. Any additional native admission gaps are explicit in gates.json/native retries. A missing or invalid native measurement never becomes PASS.

## Scope and verification

Changed plus untracked files are restricted to tools/qa/schools_tour.mjs, tools/qa/schools_views.json, tests/schools/sc08_policy.test.mjs, docs/schools/QA.md and docs/SC08_REPORT.md. E/scope.json, E/diff-stat.txt and E/provides.json record the final checks; E/self_review.md audits TASK/A0–A7. Incidental: none. The final water rerun uses HPW_DEBUG_DIR=E and writes its debug image directly into E. No dependency install, push, deployment, release or default-flag change is part of this job. The report copy in E is byte-identical to this file; commit metadata is recorded separately in E/commit.json.

## SC08 (2026-11-15)

A school mesh inside a frustum can still be hidden by street geometry; retain both scalar image checks and a manual contact-sheet verdict. Node call ledgers do not establish main-plus-shadow cost after world integration. Use a detached identical base for Mac-only regressions, self-register non-root tests before dynamic repo imports, and keep GPU admission failures UNMEASURED with portable error text. KNOWLEDGE.md remains read-only; this is the requested lesson entry.

STATUS: NO-GO: G5 UNMEASURED, G6 FAIL, G7 FAIL
