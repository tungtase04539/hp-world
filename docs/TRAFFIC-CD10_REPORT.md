# TRAFFIC-CD11 — polish round after CD10b

Generated 2026-11-04T07:40:38.248090+00:00 by `python3 tools/qa/cd11/report.py candidate-final`.

STATUS: NO-GO: atLeastTwoP0

This updates the requested `docs/TRAFFIC-CD10_REPORT.md`. The inherited CD10 report is preserved as `evidence/progress/inherited-CD10-report.md.gz`. Every table below is generated from retained raw outputs; partial probes do not constitute the full acceptance gate.

## Baseline and provenance

The supplied checkout contains only flattened root b7c731d (advertised host noibo211a4018). Host commits32ce237c and the former CD10 commits are unavailable. The complete local input was copied before edits and its whole suite run serially with the CD9 runner and512MiB heap. Attached CD9 raw results remain the flow floor after exact merged-input replay. Historical CD9 source was reconstructed from attached CD8 source plus the CD9 patch, with matching source files restored by hash; every remaining mismatch is listed in analysis/cd9-source-check.json. Its15mT1seed1 replay has zero changed observations.

| Gate | Pass |
| --- | --- |
| coverage | True |
| headline | True |
| harness | True |
| cd8Floor | True |
| frameCost | True |
| wholeTests | True |
| strictTests | True |
| safety | True |
| atLeastTwoP0 | False |
| runtimeMatchesMeasurement | True |
| frozenObserver | True |
| frozenPlan | True |
| motion | True |
| focusedRegressions | True |
| sealedSource | True |
| performanceSource | True |
| performanceStateHashes | True |
| declaredPerformancePairs | True |
| quietPerformance | True |
| motionSource | True |
| motionCounterfactual | True |
| bootSource | True |
| bootEquivalence | True |
| protectedFiles | True |

Fixed Priority 0 defects supported by kept pieces: P0-5.

| Merged-input replay | All deterministic fields equal |
| --- | --- |
| matrix-15/t1-s1.json.gz | True |
| matrix-15/t1-s1.diag.json.gz | True |
| harness/t1-b13.json.gz | True |
| harness/t3-b25.json.gz | True |

Historical source limitation: the CPU comparator is the explicitly reconstructed CD9 runtime, not a byte-identical historical checkout. Exact observed flow and sampled state hashes do not prove whole-repository identity. The retained historical and rebuilt manifests identify the following remaining differences.

| Historical expected files | Rebuilt files | Different files | Absent files |
| --- | --- | --- | --- |
| 404 | 401 | 14 | 3 |

| File | Reconstruction status |
| --- | --- |
| js/brand.js | different |
| js/character.js | different |
| js/coach/index.js | different |
| js/horizon_city.js | different |
| js/landmarks.js | different |
| js/life.js | different |
| js/life2.js | different |
| js/map2/index.js | different |
| js/n1_character.js | different |
| js/net/net.js | different |
| js/npc4.js | different |
| js/phone/settings4.js | different |
| js/roadnet.js | different |
| js/world.js | different |
| js/cityx_handoff.js | absent |
| js/cityx_loader.js | absent |
| js/cityx_policy.js | absent |

## Piece ledger

| Piece | Commit | State | Revert | Raw label / proof | Notes |
| --- | --- | --- | --- | --- | --- |
| P0-5 inherited drawn-pose filter | b7c731d (input; historical host objects absent) | kept |  | analysis/cd11-motion.json.gz | The final selected-source display counterfactual preserves sampled physical state and has no drawn or consecutive-frame bike backwards step. The final CPU cohorts pass. |
| QA actual baseline failure comparison | e651095 | kept |  | qa-gate-base.tap.gz / qa-gate-final.tap.gz | Regression fails on input and passes after repair; both CD9 legacy and CD10 successor use the same comparison. |
| P0-1 bounded crossing pace | 2920e34 | reverted | 73bad0df4154f645a899f990e2450aa81b974c6e | p01-pace | Focused behaviour proof retained; rejected by hard CD9 stationary/episode floor. Raw probe and all deltas are in the report. |
| P0-2 exact rim continuation release | b7e92b4 | reverted | c9b15ef856e7dc72edf33591224bd7b24c4d3e09 | p02-continuation | Focused behaviour proof retained; rejected by hard CD9 stationary/episode floor. Raw probe and all deltas are in the report. |
| QA raw-derived report and Centre profile | 6373ef4 | kept |  | tools/qa/cd11/report.py / profile.mjs | Only measurement/reporting; no observer or gate changes. |
| P0-3 physical arm origin and complete route | ab1c533 | reverted | 73971f46c69915a1dfac7b7c021c7ab4e3218532 | p03-chain | Focused behaviour proof retained; rejected by hard CD9 stationary/episode floor. Raw probe and all deltas are in the report. |
| P0-4 pavement-only replans and crossing commitment | 5618854 | reverted | 3004ff298ec0cb46cd6b2f5c3050a0508316d132 | p04-replan | Focused behaviour proof retained; rejected by hard CD9 stationary/episode floor. Raw probe and all deltas are in the report. |
| P0-5 CPU: predeclare hot agent fields | b0aba4e; test 75a35a0 | kept |  | p05-shape | The corrected hidden-layout regression is red on input and green on the isolated repair. The final composition retains all flow, safety, drawn-motion and sampled CPU state checks, and introduces no whole-suite failure. |
| P0-1 simple-T bounded crossing pace | d5edebf | reverted | 1156e4a9320a6eb93630af9ee55fdd3950e640e9 | p01-simple-t | Initial probes passed but the complete matrix failed. Commit-isolated replay reproduces the regression; field-only replay retains CD9. |
| P0-4 committed mouth route only | 73058f5 | reverted | 6b2e5be6dc2fee1ba17cd31df2aaa42b08ba2421 | p04-reserved | Focused route-commitment regression is red/green; isolated headline floor still fails. No waiver. |
| Priority0 combined full A/B (rejected composition) | 6b2e5be (measured runtime selection) | rejected composition |  | p0-candidate-a | Complete rejected composition. Only field predeclarations survive; crossing policy is reverted. Full changes and three-seed failures appear below. |
| M4 raised bridge pavement support | 154bc09 | reverted | 8728070 | m04-bridge | Emitted support passes but all moving-body seeds intersect the first proposed pole. Reverted; retain geometry and every body observation. |
| M1 local unmarked one-way T stop | b60d517 | reverted | 748cb5b | m01-local-t | The local-distance assertion passes but headline retention fails. The broader focused run also retains a stale-coordinate stopbar fixture failure. No acceptance claimed. |
| M2 twenty-second court wait | f80859d | reverted | 0455e24 | m02-court-20 | Focused boundary assertions pass, but the PhốGa harness probe regresses. All raw probes retained. |
| P0-2 overshot admission route | 4ceabdc; test 0b6a232 | reverted | cb0dae9 | p02-admission | Corrected red-green assertions and initial probes pass, but the complete composition fails long headline retention. Independent long-probe bisection is retained; the missed-exit trigger also remains open. |
| P0-4 actual walker progress clock | beaf5eb | reverted | f0d82ac09aad34839222011df0240be1c555fd80 | p04-progress | Moving/stopped assertions pass; cycle samples and maximum stationary violate the headline floor. All completed raw probes retained. |
| M4 outer pavement bike clearance | 8ecbb79 | reverted | 2cc9565 | m04-bridge-outer | Straight-lane and support assertions pass; one moving-body seed still intersects this position. Reverted; no unsafe pole kept. |
| Combined candidate-b (rejected admission) | 9bf33d4 | rejected composition |  | candidate-b | Complete rejected composition is retained and compared below. The admission branch is reverted after long-duration headline failures. |
| Candidate-c outer pole with rejected admission | 8ecbb79 | cancelled composition |  | candidate-c | Cancelled before simulations after candidate-b exposed the same admission failure. All bridge placement proposals were ultimately reverted. Cancellation metadata is retained; no acceptance claim. |
| M4 bridge support outside adjacent road faces | ddd4818 | reverted | 91c5d97 | m04-road-clear | Road-face exclusion alone can select an inner pavement point. It fails the existing straight-lane regression and every moving-body seed; fully reverted. |
| Candidate-d with rejected outer pole | cb0dae9 | rejected composition |  | candidate-d | Full flow matrix and suites are retained; moving-body observations reject the outer pole before any final CPU pair starts. |
| Admission long-probe bisection | 4ceabdc (isolated runtime) | rejected isolated replay |  | p02-admission-long | Same rejected admission piece alone, with all geometry/field changes absent. This verifies the cause of the long-duration composition regression. |
| M4 outer-strip and road-face support | c3cf4f2 | reverted | 0102765a86353c685ef7fc9e052665a52c56a1a5 | m04-outer-strip | No nearby point satisfies both outer-strip and road-face support. The executable placement/support assertions fail and production keeps its old fallback; fully reverted. |
| M3 inherited startup graph reuse | b7c731d (inherited input) | kept |  | analysis/boot.json.gz | No new runtime change. Final cold-process counterfactual pairs verify the inherited reuse with identical geometry/control hashes. |
| M5 inherited white one-way dividers | b7c731d (inherited input) | kept |  | tests/candidate-final-strict.json | Road marking source bytes remain identical to the input. Existing one-way and stop-width regressions are included in the final strict suite. |
| M2 inherited per-edge court clock reset | b7c731d (inherited input) | kept |  | tests/candidate-final-strict.json | Clock reset is preserved and tested. The attempted shorter timeout is a separate reverted piece. |
| QA portable source exports | baf7be7 | kept |  | analysis/source-patch-verification.json | Apply-and-hash regression fails on the input exporter and passes after repair. Source exports use explicit baselines, preserve previous patches and reconstruct every sealed manifest. |
| QA boot CPU and source provenance reporting | d8e479c | kept |  | analysis/boot.json.gz; analysis/source-reconstruction-provenance.json | Tables derive CPU/wall/heap from raw runs, expose the effective boot profile and distinguish reconstructed source from historical identity. |
| QA CD11 finalizer module dispatch | 50fd148 | kept |  | focused/finalizer-before.json; focused/finalizer-after.json | Entrypoint regression fails before the fix and passes with both source-binding assertions afterward. Resolve the CD11 reporter before adding the older helper path. |

## Focused regression record

Assertions on rejected pieces are retained as evidence of the attempted fix; they never waive a failed flow or safety probe. Earlier missing-library runs, the disproved dictionary-storage assertion, and the incorrect directed-reference fixture remain in raw logs and are excluded from these corrected pairs.

| Piece | Disposition | Base tests | Base failures | Candidate tests | Candidate failures | Same failed names pass | Base failing assertions |
| --- | --- | --- | --- | --- | --- | --- | --- |
| QA actual baseline failure comparison | kept | 1 | 1 | 1 | 0 | True | whole-suite gate rejects a newly failing historical exception and requires complete base coverage |
| P0-1 bounded crossing pace | reverted | 4 | 2 | 7 | 0 | True | a slow walker clears the real single-phase zebra before vehicle green, the real straight mouth crossing retains its reservation until the far pavement and restores walking pace |
| P0-2 exact rim continuation release | reverted | 2 | 2 | 11 | 0 | True | ownership releases after the exact committed rim exit and its continuation clear the body, continuing a rim exit does not release a body still inside a compound member |
| P0-3 physical arm origin and complete route | reverted | 3 | 3 | 12 | 0 | True | parallel compound exits match the physical origin, independently of arm order, a committed compound route excludes pedestrians at both its intermediate and final crossing, owner crossing exclusion follows committed route progress across intermediate edges |
| P0-4 pavement-only replans and crossing commitment | reverted | 2 | 1 | 5 | 0 | True | a pavement replan never asks vehicle storage permission or releases a vehicle reservation |
| P0-5 CPU: predeclare hot agent fields | kept | 1 | 1 | 7 | 0 | True | traffic vehicles share one V8 property layout before and after junction admission |
| P0-1 simple-T bounded crossing pace | reverted | 5 | 2 | 8 | 0 | True | a slow walker clears the real single-phase zebra before vehicle green, the real straight mouth crossing retains its reservation until the far pavement and restores walking pace |
| P0-4 committed mouth route only | reverted | 1 | 1 | 4 | 0 | True | a walker waiting over90s keeps the route it just reserved across a mouth |
| M4 raised bridge pavement support | reverted | 4 | 2 | 4 | 0 | True | Lạc Long ref 98 signal stands beside its stripe on the raised bridge sidewalk, the ref 98 pole footing fits entirely inside emitted bridge pavement |
| M1 local unmarked one-way T stop | reverted | 4 | 1 | 4 | 1 | True | ref 42 stops two metres beyond its own unmarked T mouth trim |
| M2 twenty-second court wait | reverted | 3 | 2 | 3 | 0 | True | a waiting walker in a short turning court turns on the same pavement after twenty seconds, a court zebra timeout skips the optional crossing without entering it |
| P0-2 overshot admission route | reverted | 2 | 2 | 2 | 0 | True | between prepare ticks an overshot approach selects its exit before acquiring ownership, an overshot compound approach commits every link of its recorded route |
| P0-4 actual walker progress clock | reverted | 2 | 1 | 2 | 0 | True | a walker that has advanced a metre is not replanned merely for being older than ninety seconds |
| M4 outer pavement bike clearance | reverted | 4 | 1 | 4 | 0 | True | the bridge pole leaves the actual incoming bike lane clear |
| M4 bridge support outside adjacent road faces | reverted | 4 | 2 | 4 | 1 | True | Lạc Long ref 98 signal stands beside its stripe on the raised bridge sidewalk, the ref 98 pole footing fits entirely inside emitted bridge pavement |
| M4 outer-strip and road-face support | reverted | 4 | 2 | 4 | 2 | False | Lạc Long ref 98 signal stands beside its stripe on the raised bridge sidewalk, the ref 98 pole footing fits entirely inside emitted bridge pavement |
| QA portable source exports | kept | 1 | 1 | 1 | 0 | True | __main__.ExportSourceTests.test_portable_patch_and_counterfactual_basis |
| QA CD11 finalizer module dispatch | kept | 3 | 1 | 3 | 0 | True | __main__.BindingsTest.test_finalizer_help_uses_cd11_entrypoint |

### P0-1 bounded crossing pace

| Headline cells | Harness cells | Hard worsening metrics | Failed 3-seed D means |
| --- | --- | --- | --- |
| 6 | 2 | 3 | 0 |

| Kind | Cell | Metric | CD9 | Probe | Worse |
| --- | --- | --- | --- | --- | --- |
| harness | (1, 25) | max | 1209.10 | 1691.95 | True |
| harness | (1, 25) | episodes | 29 | 35 | True |
| harness | (3, 25) | episodes | 185 | 189 | True |
| headline | (15, 3, 3, 0) | lock.max | 45.80 | 45.20 | False |

Single-seed D probes are informational; the gate uses the three-seed means.

| Cell | D metric | CD9 | Probe | Worse |
| --- | --- | --- | --- | --- |
| (15, 3, 3, 0) | D.D3s | 3.40 | 0.20 | False |
| (15, 3, 3, 0) | D.D4 | 9.73 | 10.12 | True |
| (15, 3, 3, 0) | D.D5mean | 17 | 17.50 | True |
| (15, 3, 3, 0) | D.D5p90 | 31 | 32.40 | True |
| (15, 3, 3, 0) | D.D5max | 60.30 | 61.40 | True |
| (15, 3, 3, 0) | D.D6 | 1128 | 1163 | False |

### P0-2 exact rim continuation release

| Headline cells | Harness cells | Hard worsening metrics | Failed 3-seed D means |
| --- | --- | --- | --- |
| 6 | 3 | 4 | 0 |

| Kind | Cell | Metric | CD9 | Probe | Worse |
| --- | --- | --- | --- | --- | --- |
| harness | (1, 25) | max | 1209.10 | 1627 | True |
| harness | (1, 25) | episodes | 29 | 40 | True |
| harness | (3, 25) | max | 1705.95 | 1729.25 | True |
| harness | (3, 25) | episodes | 185 | 205 | True |
| headline | (15, 3, 3, 1) | lock.max | 148.70 | 62.55 | False |
| headline | (15, 3, 3, 1) | lock.episodes | 16 | 0 | False |
| headline | (15, 3, 3, 1) | lock.cycleSamples | 3053 | 0 | False |

Single-seed D probes are informational; the gate uses the three-seed means.

| Cell | D metric | CD9 | Probe | Worse |
| --- | --- | --- | --- | --- |
| (15, 3, 3, 1) | D.D2 | 36 | 1 | False |
| (15, 3, 3, 1) | D.D3 | 59 | 0 | False |
| (15, 3, 3, 1) | D.D3s | 2009.90 | 34.70 | False |
| (15, 3, 3, 1) | D.D4 | 12.11 | 7.87 | False |
| (15, 3, 3, 1) | D.D5mean | 25.40 | 23.20 | False |
| (15, 3, 3, 1) | D.D5p90 | 46.50 | 42 | False |
| (15, 3, 3, 1) | D.D5max | 163.20 | 82.20 | False |
| (15, 3, 3, 1) | D.D6 | 1807 | 1902 | False |
| (15, 3, 3, 1) | D.D8 | 2 | 0 | False |

### P0-3 physical arm origin and complete route

| Headline cells | Harness cells | Hard worsening metrics | Failed 3-seed D means |
| --- | --- | --- | --- |
| 6 | 0 | 2 | 0 |

| Kind | Cell | Metric | CD9 | Probe | Worse |
| --- | --- | --- | --- | --- | --- |
| headline | (15, 1, 1, 0) | lock.max | 40.10 | 39.25 | False |
| headline | (15, 1, 1, 1) | lock.max | 64.95 | 51.10 | False |
| headline | (15, 3, 3, 0) | lock.max | 45.80 | 55.35 | True |
| headline | (15, 3, 3, 2) | lock.max | 74.50 | 77.85 | True |

Single-seed D probes are informational; the gate uses the three-seed means.

| Cell | D metric | CD9 | Probe | Worse |
| --- | --- | --- | --- | --- |
| (15, 1, 1, 0) | D.D4 | 9.06 | 9.48 | True |
| (15, 1, 1, 0) | D.D5mean | 22.40 | 15.60 | False |
| (15, 1, 1, 0) | D.D5p90 | 50.20 | 30.90 | False |
| (15, 1, 1, 0) | D.D5max | 95.10 | 56.50 | False |
| (15, 1, 1, 0) | D.D6 | 670 | 714 | False |
| (15, 1, 1, 1) | D.D2 | 3 | 0 | False |
| (15, 1, 1, 1) | D.D3s | 8.90 | 6.20 | False |
| (15, 1, 1, 1) | D.D4 | 7.76 | 7.18 | False |
| (15, 1, 1, 1) | D.D5mean | 21.20 | 22.10 | True |
| (15, 1, 1, 1) | D.D5p90 | 39.60 | 40.20 | True |
| (15, 1, 1, 1) | D.D5max | 64 | 50.80 | False |
| (15, 1, 1, 1) | D.D6 | 921 | 899 | True |
| (15, 3, 3, 0) | D.D3s | 3.40 | 5.80 | True |
| (15, 3, 3, 0) | D.D4 | 9.73 | 11.44 | True |
| (15, 3, 3, 0) | D.D5p90 | 31 | 31.30 | True |
| (15, 3, 3, 0) | D.D5max | 60.30 | 60 | False |
| (15, 3, 3, 0) | D.D6 | 1128 | 1201 | False |
| (15, 3, 3, 2) | D.D2 | 4 | 3 | False |
| (15, 3, 3, 2) | D.D3 | 6 | 11 | True |
| (15, 3, 3, 2) | D.D3s | 126.10 | 93.20 | False |
| (15, 3, 3, 2) | D.D4 | 16.12 | 18.40 | True |
| (15, 3, 3, 2) | D.D5mean | 27.20 | 28 | True |
| (15, 3, 3, 2) | D.D5p90 | 52.30 | 62.60 | True |
| (15, 3, 3, 2) | D.D5max | 151.80 | 149.60 | False |
| (15, 3, 3, 2) | D.D6 | 1074 | 1044 | True |

### P0-4 pavement-only replans and crossing commitment

| Headline cells | Harness cells | Hard worsening metrics | Failed 3-seed D means |
| --- | --- | --- | --- |
| 6 | 0 | 3 | 0 |

| Kind | Cell | Metric | CD9 | Probe | Worse |
| --- | --- | --- | --- | --- | --- |
| headline | (15, 1, 1, 0) | lock.max | 40.10 | 41.35 | True |
| headline | (15, 1, 1, 1) | lock.max | 64.95 | 66.55 | True |
| headline | (15, 1, 1, 2) | lock.max | 71.20 | 63.85 | False |
| headline | (15, 3, 3, 0) | lock.max | 45.80 | 54.80 | True |
| headline | (15, 3, 3, 1) | lock.max | 148.70 | 57.55 | False |
| headline | (15, 3, 3, 1) | lock.episodes | 16 | 0 | False |
| headline | (15, 3, 3, 1) | lock.cycleSamples | 3053 | 0 | False |
| headline | (15, 3, 3, 2) | lock.max | 74.50 | 52.45 | False |

Single-seed D probes are informational; the gate uses the three-seed means.

| Cell | D metric | CD9 | Probe | Worse |
| --- | --- | --- | --- | --- |
| (15, 1, 1, 0) | D.D3s | 0.30 | 0.40 | True |
| (15, 1, 1, 0) | D.D4 | 9.06 | 9.65 | True |
| (15, 1, 1, 0) | D.D5mean | 22.40 | 16.10 | False |
| (15, 1, 1, 0) | D.D5p90 | 50.20 | 31.50 | False |
| (15, 1, 1, 0) | D.D5max | 95.10 | 63.40 | False |
| (15, 1, 1, 0) | D.D6 | 670 | 727 | False |
| (15, 1, 1, 1) | D.D2 | 3 | 2 | False |
| (15, 1, 1, 1) | D.D3s | 8.90 | 4 | False |
| (15, 1, 1, 1) | D.D4 | 7.76 | 7.27 | False |
| (15, 1, 1, 1) | D.D5mean | 21.20 | 22.30 | True |
| (15, 1, 1, 1) | D.D5p90 | 39.60 | 41.40 | True |
| (15, 1, 1, 1) | D.D5max | 64 | 113.10 | True |
| (15, 1, 1, 1) | D.D6 | 921 | 901 | True |
| (15, 1, 1, 2) | D.D3s | 75.50 | 79.50 | True |
| (15, 1, 1, 2) | D.D4 | 14.22 | 15.77 | True |
| (15, 1, 1, 2) | D.D5mean | 24.90 | 22.50 | False |
| (15, 1, 1, 2) | D.D5p90 | 49.60 | 43.40 | False |
| (15, 1, 1, 2) | D.D5max | 135.50 | 86.40 | False |
| (15, 1, 1, 2) | D.D6 | 706 | 737 | False |
| (15, 3, 3, 0) | D.D3s | 3.40 | 10.50 | True |
| (15, 3, 3, 0) | D.D4 | 9.73 | 8.98 | False |
| (15, 3, 3, 0) | D.D5mean | 17 | 16.90 | False |
| (15, 3, 3, 0) | D.D5p90 | 31 | 31.60 | True |
| (15, 3, 3, 0) | D.D5max | 60.30 | 61.20 | True |
| (15, 3, 3, 0) | D.D6 | 1128 | 1166 | False |
| (15, 3, 3, 1) | D.D2 | 36 | 0 | False |
| (15, 3, 3, 1) | D.D3 | 59 | 0 | False |
| (15, 3, 3, 1) | D.D3s | 2009.90 | 27.20 | False |
| (15, 3, 3, 1) | D.D4 | 12.11 | 10.56 | False |
| (15, 3, 3, 1) | D.D5mean | 25.40 | 24.30 | False |
| (15, 3, 3, 1) | D.D5p90 | 46.50 | 45.80 | False |
| (15, 3, 3, 1) | D.D5max | 163.20 | 84 | False |
| (15, 3, 3, 1) | D.D6 | 1807 | 1882 | False |
| (15, 3, 3, 1) | D.D8 | 2 | 0 | False |
| (15, 3, 3, 2) | D.D2 | 4 | 0 | False |
| (15, 3, 3, 2) | D.D3 | 6 | 7 | True |
| (15, 3, 3, 2) | D.D3s | 126.10 | 80.40 | False |
| (15, 3, 3, 2) | D.D4 | 16.12 | 18.81 | True |
| (15, 3, 3, 2) | D.D5mean | 27.20 | 25 | False |
| (15, 3, 3, 2) | D.D5p90 | 52.30 | 48.40 | False |
| (15, 3, 3, 2) | D.D5max | 151.80 | 95.50 | False |
| (15, 3, 3, 2) | D.D6 | 1074 | 1096 | False |

### P0-5 CPU: predeclare hot agent fields

| Headline cells | Harness cells | Hard worsening metrics | Failed 3-seed D means |
| --- | --- | --- | --- |
| 3 | 0 | 0 | 0 |

No changed stationary/episode/cycle metric in the completed cells.

### P0-1 simple-T bounded crossing pace

| Headline cells | Harness cells | Hard worsening metrics | Failed 3-seed D means |
| --- | --- | --- | --- |
| 9 | 2 | 1 | 0 |

| Kind | Cell | Metric | CD9 | Probe | Worse |
| --- | --- | --- | --- | --- | --- |
| headline | (15, 3, 1, 0) | lock.max | 46.80 | 51.80 | True |
| headline | (15, 3, 3, 0) | lock.max | 45.80 | 45.20 | False |

Single-seed D probes are informational; the gate uses the three-seed means.

| Cell | D metric | CD9 | Probe | Worse |
| --- | --- | --- | --- | --- |
| (15, 3, 1, 0) | D.D3s | 2.60 | 3.60 | True |
| (15, 3, 1, 0) | D.D4 | 12.95 | 9.91 | False |
| (15, 3, 1, 0) | D.D5mean | 18.30 | 16 | False |
| (15, 3, 1, 0) | D.D5p90 | 34.80 | 31.50 | False |
| (15, 3, 1, 0) | D.D5max | 71.70 | 58.20 | False |
| (15, 3, 1, 0) | D.D6 | 1177 | 1194 | False |
| (15, 3, 3, 0) | D.D3s | 3.40 | 0.20 | False |
| (15, 3, 3, 0) | D.D4 | 9.73 | 10.12 | True |
| (15, 3, 3, 0) | D.D5mean | 17 | 17.50 | True |
| (15, 3, 3, 0) | D.D5p90 | 31 | 32.40 | True |
| (15, 3, 3, 0) | D.D5max | 60.30 | 61.40 | True |
| (15, 3, 3, 0) | D.D6 | 1128 | 1163 | False |

### P0-4 committed mouth route only

| Headline cells | Harness cells | Hard worsening metrics | Failed 3-seed D means |
| --- | --- | --- | --- |
| 6 | 0 | 2 | 0 |

| Kind | Cell | Metric | CD9 | Probe | Worse |
| --- | --- | --- | --- | --- | --- |
| headline | (15, 1, 1, 0) | lock.max | 40.10 | 41.35 | True |
| headline | (15, 1, 1, 1) | lock.max | 64.95 | 64.05 | False |
| headline | (15, 1, 1, 2) | lock.max | 71.20 | 63.85 | False |
| headline | (15, 3, 3, 0) | lock.max | 45.80 | 47 | True |
| headline | (15, 3, 3, 1) | lock.max | 148.70 | 66.85 | False |
| headline | (15, 3, 3, 1) | lock.episodes | 16 | 0 | False |
| headline | (15, 3, 3, 1) | lock.cycleSamples | 3053 | 0 | False |
| headline | (15, 3, 3, 2) | lock.max | 74.50 | 71.35 | False |

Single-seed D probes are informational; the gate uses the three-seed means.

| Cell | D metric | CD9 | Probe | Worse |
| --- | --- | --- | --- | --- |
| (15, 1, 1, 0) | D.D4 | 9.06 | 9.02 | False |
| (15, 1, 1, 0) | D.D5mean | 22.40 | 15.60 | False |
| (15, 1, 1, 0) | D.D5p90 | 50.20 | 31.60 | False |
| (15, 1, 1, 0) | D.D5max | 95.10 | 69.10 | False |
| (15, 1, 1, 0) | D.D6 | 670 | 740 | False |
| (15, 1, 1, 1) | D.D2 | 3 | 1 | False |
| (15, 1, 1, 1) | D.D3s | 8.90 | 1.20 | False |
| (15, 1, 1, 1) | D.D4 | 7.76 | 8.04 | True |
| (15, 1, 1, 1) | D.D5mean | 21.20 | 20.30 | False |
| (15, 1, 1, 1) | D.D5p90 | 39.60 | 40.40 | True |
| (15, 1, 1, 1) | D.D5max | 64 | 63.10 | False |
| (15, 1, 1, 2) | D.D3s | 75.50 | 79.50 | True |
| (15, 1, 1, 2) | D.D4 | 14.22 | 15.77 | True |
| (15, 1, 1, 2) | D.D5mean | 24.90 | 22.50 | False |
| (15, 1, 1, 2) | D.D5p90 | 49.60 | 43.40 | False |
| (15, 1, 1, 2) | D.D5max | 135.50 | 86.40 | False |
| (15, 1, 1, 2) | D.D6 | 706 | 737 | False |
| (15, 3, 3, 0) | D.D3s | 3.40 | 4.50 | True |
| (15, 3, 3, 0) | D.D4 | 9.73 | 10.37 | True |
| (15, 3, 3, 0) | D.D5mean | 17 | 17.20 | True |
| (15, 3, 3, 0) | D.D5p90 | 31 | 31.70 | True |
| (15, 3, 3, 0) | D.D5max | 60.30 | 59.90 | False |
| (15, 3, 3, 0) | D.D6 | 1128 | 1164 | False |
| (15, 3, 3, 1) | D.D2 | 36 | 2 | False |
| (15, 3, 3, 1) | D.D3 | 59 | 0 | False |
| (15, 3, 3, 1) | D.D3s | 2009.90 | 67.50 | False |
| (15, 3, 3, 1) | D.D4 | 12.11 | 7.86 | False |
| (15, 3, 3, 1) | D.D5mean | 25.40 | 22.60 | False |
| (15, 3, 3, 1) | D.D5p90 | 46.50 | 41.20 | False |
| (15, 3, 3, 1) | D.D5max | 163.20 | 82.40 | False |
| (15, 3, 3, 1) | D.D6 | 1807 | 1942 | False |
| (15, 3, 3, 1) | D.D8 | 2 | 0 | False |
| (15, 3, 3, 2) | D.D2 | 4 | 1 | False |
| (15, 3, 3, 2) | D.D3 | 6 | 7 | True |
| (15, 3, 3, 2) | D.D3s | 126.10 | 79.30 | False |
| (15, 3, 3, 2) | D.D4 | 16.12 | 13.98 | False |
| (15, 3, 3, 2) | D.D5mean | 27.20 | 23.80 | False |
| (15, 3, 3, 2) | D.D5p90 | 52.30 | 41.80 | False |
| (15, 3, 3, 2) | D.D5max | 151.80 | 100.60 | False |
| (15, 3, 3, 2) | D.D6 | 1074 | 1107 | False |

### Priority0 combined full A/B (rejected composition)

| Headline cells | Harness cells | Hard worsening metrics | Failed 3-seed D means |
| --- | --- | --- | --- |
| 36 | 54 | 5 | 1 |

| Kind | Cell | Metric | CD9 | Probe | Worse |
| --- | --- | --- | --- | --- | --- |
| harness | (1, 8) | max | 50.45 | 50.85 | True |
| harness | (3, 8) | max | 52.75 | 1629 | True |
| harness | (3, 8) | episodes | 0 | 216 | True |
| headline | (15, 3, 1, 0) | lock.max | 46.80 | 51.80 | True |
| headline | (15, 3, 2, 0) | lock.max | 53.60 | 47.60 | False |
| headline | (15, 3, 3, 0) | lock.max | 45.80 | 45.20 | False |
| headline | (30, 3, 1, 0) | lock.max | 47 | 51.80 | True |
| headline | (30, 3, 2, 0) | lock.max | 53.60 | 47.60 | False |
| headline | (30, 3, 3, 0) | lock.max | 48.80 | 48.40 | False |

| Minutes | Tier | Area | D mean | CD9 | Probe | Gate |
| --- | --- | --- | --- | --- | --- | --- |
| 15 | 3 | Centre | D3s | 2.30 | 3.90 | False |

Single-seed D probes are informational; the gate uses the three-seed means.

| Cell | D metric | CD9 | Probe | Worse |
| --- | --- | --- | --- | --- |
| (15, 3, 1, 0) | D.D3s | 2.60 | 3.60 | True |
| (15, 3, 1, 0) | D.D4 | 12.95 | 9.91 | False |
| (15, 3, 1, 0) | D.D5mean | 18.30 | 16 | False |
| (15, 3, 1, 0) | D.D5p90 | 34.80 | 31.50 | False |
| (15, 3, 1, 0) | D.D5max | 71.70 | 58.20 | False |
| (15, 3, 1, 0) | D.D6 | 1177 | 1194 | False |
| (15, 3, 2, 0) | D.D3s | 0.90 | 7.90 | True |
| (15, 3, 2, 0) | D.D4 | 9.97 | 10.78 | True |
| (15, 3, 2, 0) | D.D5mean | 17.80 | 18.60 | True |
| (15, 3, 2, 0) | D.D5p90 | 32.50 | 35.90 | True |
| (15, 3, 2, 0) | D.D5max | 60.40 | 71.10 | True |
| (15, 3, 3, 0) | D.D3s | 3.40 | 0.20 | False |
| (15, 3, 3, 0) | D.D4 | 9.73 | 10.12 | True |
| (15, 3, 3, 0) | D.D5mean | 17 | 17.50 | True |
| (15, 3, 3, 0) | D.D5p90 | 31 | 32.40 | True |
| (15, 3, 3, 0) | D.D5max | 60.30 | 61.40 | True |
| (15, 3, 3, 0) | D.D6 | 1128 | 1163 | False |
| (30, 3, 1, 0) | D.D3s | 8.90 | 12.30 | True |
| (30, 3, 1, 0) | D.D4 | 11.33 | 10.33 | False |
| (30, 3, 1, 0) | D.D5mean | 17.30 | 16.60 | False |
| (30, 3, 1, 0) | D.D5p90 | 32.60 | 31.80 | False |
| (30, 3, 1, 0) | D.D5max | 71.70 | 77.80 | True |
| (30, 3, 1, 0) | D.D6 | 2404 | 2321 | True |
| (30, 3, 1, 0) | D.D7late | 85.17 | 78.67 | True |
| (30, 3, 2, 0) | D.D3s | 5.10 | 12.40 | True |
| (30, 3, 2, 0) | D.D4 | 10.95 | 10.33 | False |
| (30, 3, 2, 0) | D.D5mean | 17.50 | 17.90 | True |
| (30, 3, 2, 0) | D.D5p90 | 32 | 33.80 | True |
| (30, 3, 2, 0) | D.D5max | 60.60 | 71.10 | True |
| (30, 3, 2, 0) | D.D6 | 2409 | 2358 | True |
| (30, 3, 2, 0) | D.D7late | 82.33 | 80.33 | True |
| (30, 3, 3, 0) | D.D3s | 10.20 | 1.90 | False |
| (30, 3, 3, 0) | D.D4 | 10.19 | 10.02 | False |
| (30, 3, 3, 0) | D.D5mean | 17.30 | 17.70 | True |
| (30, 3, 3, 0) | D.D5p90 | 31.60 | 32.80 | True |
| (30, 3, 3, 0) | D.D5max | 64.20 | 61.40 | False |
| (30, 3, 3, 0) | D.D6 | 2285 | 2321 | False |
| (30, 3, 3, 0) | D.D7late | 78.83 | 79.67 | False |

### M1 local unmarked one-way T stop

| Headline cells | Harness cells | Hard worsening metrics | Failed 3-seed D means |
| --- | --- | --- | --- |
| 6 | 0 | 3 | 0 |

| Kind | Cell | Metric | CD9 | Probe | Worse |
| --- | --- | --- | --- | --- | --- |
| headline | (15, 1, 1, 0) | lock.max | 40.10 | 43.15 | True |
| headline | (15, 1, 1, 1) | lock.max | 64.95 | 64.55 | False |
| headline | (15, 1, 1, 2) | lock.max | 71.20 | 57.25 | False |
| headline | (15, 3, 3, 0) | lock.max | 45.80 | 50.80 | True |
| headline | (15, 3, 3, 0) | lock.cycleSamples | 0 | 3 | True |
| headline | (15, 3, 3, 1) | lock.max | 148.70 | 63.55 | False |
| headline | (15, 3, 3, 1) | lock.episodes | 16 | 0 | False |
| headline | (15, 3, 3, 1) | lock.cycleSamples | 3053 | 0 | False |
| headline | (15, 3, 3, 2) | lock.max | 74.50 | 71.75 | False |

Single-seed D probes are informational; the gate uses the three-seed means.

| Cell | D metric | CD9 | Probe | Worse |
| --- | --- | --- | --- | --- |
| (15, 1, 1, 0) | D.D4 | 9.06 | 10.57 | True |
| (15, 1, 1, 0) | D.D5mean | 22.40 | 16.90 | False |
| (15, 1, 1, 0) | D.D5p90 | 50.20 | 32.20 | False |
| (15, 1, 1, 0) | D.D5max | 95.10 | 60.10 | False |
| (15, 1, 1, 0) | D.D6 | 670 | 748 | False |
| (15, 1, 1, 1) | D.D2 | 3 | 1 | False |
| (15, 1, 1, 1) | D.D3s | 8.90 | 0 | False |
| (15, 1, 1, 1) | D.D4 | 7.76 | 5.21 | False |
| (15, 1, 1, 1) | D.D5mean | 21.20 | 21.10 | False |
| (15, 1, 1, 1) | D.D5p90 | 39.60 | 38 | False |
| (15, 1, 1, 1) | D.D5max | 64 | 63.60 | False |
| (15, 1, 1, 1) | D.D6 | 921 | 858 | True |
| (15, 1, 1, 2) | D.D2 | 1 | 0 | False |
| (15, 1, 1, 2) | D.D3s | 75.50 | 124.40 | True |
| (15, 1, 1, 2) | D.D4 | 14.22 | 13.76 | False |
| (15, 1, 1, 2) | D.D5mean | 24.90 | 22.10 | False |
| (15, 1, 1, 2) | D.D5p90 | 49.60 | 39.90 | False |
| (15, 1, 1, 2) | D.D5max | 135.50 | 97.50 | False |
| (15, 1, 1, 2) | D.D6 | 706 | 746 | False |
| (15, 3, 3, 0) | D.D3s | 3.40 | 4.10 | True |
| (15, 3, 3, 0) | D.D4 | 9.73 | 10.10 | True |
| (15, 3, 3, 0) | D.D5mean | 17 | 17.90 | True |
| (15, 3, 3, 0) | D.D5p90 | 31 | 34 | True |
| (15, 3, 3, 0) | D.D5max | 60.30 | 84.60 | True |
| (15, 3, 3, 0) | D.D6 | 1128 | 1113 | True |
| (15, 3, 3, 1) | D.D2 | 36 | 2 | False |
| (15, 3, 3, 1) | D.D3 | 59 | 0 | False |
| (15, 3, 3, 1) | D.D3s | 2009.90 | 70.40 | False |
| (15, 3, 3, 1) | D.D4 | 12.11 | 10.49 | False |
| (15, 3, 3, 1) | D.D5mean | 25.40 | 24 | False |
| (15, 3, 3, 1) | D.D5p90 | 46.50 | 45.10 | False |
| (15, 3, 3, 1) | D.D5max | 163.20 | 97.50 | False |
| (15, 3, 3, 1) | D.D6 | 1807 | 1923 | False |
| (15, 3, 3, 1) | D.D8 | 2 | 0 | False |
| (15, 3, 3, 2) | D.D3 | 6 | 4 | False |
| (15, 3, 3, 2) | D.D3s | 126.10 | 83.10 | False |
| (15, 3, 3, 2) | D.D4 | 16.12 | 20.90 | True |
| (15, 3, 3, 2) | D.D5mean | 27.20 | 25.60 | False |
| (15, 3, 3, 2) | D.D5p90 | 52.30 | 50.20 | False |
| (15, 3, 3, 2) | D.D5max | 151.80 | 109.20 | False |
| (15, 3, 3, 2) | D.D6 | 1074 | 1076 | False |

### M2 twenty-second court wait

| Headline cells | Harness cells | Hard worsening metrics | Failed 3-seed D means |
| --- | --- | --- | --- |
| 6 | 2 | 1 | 0 |

| Kind | Cell | Metric | CD9 | Probe | Worse |
| --- | --- | --- | --- | --- | --- |
| harness | (1, 13) | max | 49.35 | 47.75 | False |
| harness | (3, 13) | max | 69.15 | 111.15 | True |

### P0-2 overshot admission route

| Headline cells | Harness cells | Hard worsening metrics | Failed 3-seed D means |
| --- | --- | --- | --- |
| 6 | 3 | 0 | 0 |

No changed stationary/episode/cycle metric in the completed cells.

### P0-4 actual walker progress clock

| Headline cells | Harness cells | Hard worsening metrics | Failed 3-seed D means |
| --- | --- | --- | --- |
| 6 | 0 | 2 | 0 |

| Kind | Cell | Metric | CD9 | Probe | Worse |
| --- | --- | --- | --- | --- | --- |
| headline | (15, 1, 1, 0) | lock.max | 40.10 | 40.05 | False |
| headline | (15, 1, 1, 0) | lock.cycleSamples | 0 | 6 | True |
| headline | (15, 1, 1, 1) | lock.max | 64.95 | 62.95 | False |
| headline | (15, 1, 1, 2) | lock.max | 71.20 | 61.65 | False |
| headline | (15, 3, 3, 0) | lock.max | 45.80 | 46.20 | True |
| headline | (15, 3, 3, 1) | lock.max | 148.70 | 63.05 | False |
| headline | (15, 3, 3, 1) | lock.episodes | 16 | 0 | False |
| headline | (15, 3, 3, 1) | lock.cycleSamples | 3053 | 0 | False |
| headline | (15, 3, 3, 2) | lock.max | 74.50 | 64.80 | False |

Single-seed D probes are informational; the gate uses the three-seed means.

| Cell | D metric | CD9 | Probe | Worse |
| --- | --- | --- | --- | --- |
| (15, 1, 1, 0) | D.D4 | 9.06 | 9.21 | True |
| (15, 1, 1, 0) | D.D5mean | 22.40 | 16.60 | False |
| (15, 1, 1, 0) | D.D5p90 | 50.20 | 31.80 | False |
| (15, 1, 1, 0) | D.D5max | 95.10 | 73.90 | False |
| (15, 1, 1, 0) | D.D6 | 670 | 739 | False |
| (15, 1, 1, 1) | D.D2 | 3 | 2 | False |
| (15, 1, 1, 1) | D.D3s | 8.90 | 1.70 | False |
| (15, 1, 1, 1) | D.D4 | 7.76 | 8.26 | True |
| (15, 1, 1, 1) | D.D5mean | 21.20 | 22.20 | True |
| (15, 1, 1, 1) | D.D5p90 | 39.60 | 40 | True |
| (15, 1, 1, 1) | D.D5max | 64 | 97 | True |
| (15, 1, 1, 1) | D.D6 | 921 | 897 | True |
| (15, 1, 1, 2) | D.D3 | 0 | 1 | True |
| (15, 1, 1, 2) | D.D3s | 75.50 | 102.50 | True |
| (15, 1, 1, 2) | D.D4 | 14.22 | 15.96 | True |
| (15, 1, 1, 2) | D.D5mean | 24.90 | 22.80 | False |
| (15, 1, 1, 2) | D.D5p90 | 49.60 | 42.90 | False |
| (15, 1, 1, 2) | D.D5max | 135.50 | 96.70 | False |
| (15, 1, 1, 2) | D.D6 | 706 | 739 | False |
| (15, 3, 3, 0) | D.D3s | 3.40 | 3.60 | True |
| (15, 3, 3, 0) | D.D4 | 9.73 | 9.19 | False |
| (15, 3, 3, 0) | D.D5mean | 17 | 17.10 | True |
| (15, 3, 3, 0) | D.D5max | 60.30 | 59.90 | False |
| (15, 3, 3, 0) | D.D6 | 1128 | 1170 | False |
| (15, 3, 3, 1) | D.D2 | 36 | 1 | False |
| (15, 3, 3, 1) | D.D3 | 59 | 0 | False |
| (15, 3, 3, 1) | D.D3s | 2009.90 | 62.80 | False |
| (15, 3, 3, 1) | D.D4 | 12.11 | 11.31 | False |
| (15, 3, 3, 1) | D.D5mean | 25.40 | 25.70 | True |
| (15, 3, 3, 1) | D.D5p90 | 46.50 | 46.90 | True |
| (15, 3, 3, 1) | D.D5max | 163.20 | 107.60 | False |
| (15, 3, 3, 1) | D.D6 | 1807 | 1894 | False |
| (15, 3, 3, 1) | D.D8 | 2 | 0 | False |
| (15, 3, 3, 2) | D.D2 | 4 | 1 | False |
| (15, 3, 3, 2) | D.D3 | 6 | 5 | False |
| (15, 3, 3, 2) | D.D3s | 126.10 | 137.70 | True |
| (15, 3, 3, 2) | D.D4 | 16.12 | 20.54 | True |
| (15, 3, 3, 2) | D.D5mean | 27.20 | 22.70 | False |
| (15, 3, 3, 2) | D.D5p90 | 52.30 | 41.90 | False |
| (15, 3, 3, 2) | D.D5max | 151.80 | 80.90 | False |
| (15, 3, 3, 2) | D.D6 | 1074 | 1086 | False |

### Combined candidate-b (rejected admission)

| Headline cells | Harness cells | Hard worsening metrics | Failed 3-seed D means |
| --- | --- | --- | --- |
| 36 | 54 | 2 | 0 |

| Kind | Cell | Metric | CD9 | Probe | Worse |
| --- | --- | --- | --- | --- | --- |
| harness | (3, 17) | max | 451.95 | 210.75 | False |
| harness | (3, 17) | episodes | 92 | 23 | False |
| headline | (15, 3, 1, 1) | lock.max | 65.60 | 62.25 | False |
| headline | (30, 3, 1, 1) | lock.max | 68.50 | 70.85 | True |
| headline | (30, 3, 2, 1) | lock.max | 64.95 | 77 | True |

All completed three-seed D means pass.

Single-seed D probes are informational; the gate uses the three-seed means.

| Cell | D metric | CD9 | Probe | Worse |
| --- | --- | --- | --- | --- |
| (15, 3, 1, 1) | D.D3s | 69.90 | 82.30 | True |
| (15, 3, 1, 1) | D.D4 | 9.49 | 10.58 | True |
| (15, 3, 1, 1) | D.D5mean | 24.90 | 24.40 | False |
| (15, 3, 1, 1) | D.D5p90 | 44.80 | 45.30 | True |
| (15, 3, 1, 1) | D.D5max | 104.50 | 113.10 | True |
| (15, 3, 1, 1) | D.D6 | 1950 | 1904 | True |
| (15, 3, 2, 1) | D.D2 | 3 | 4 | True |
| (15, 3, 2, 1) | D.D3s | 67.60 | 60.50 | False |
| (15, 3, 2, 1) | D.D4 | 10.83 | 10.13 | False |
| (15, 3, 2, 1) | D.D5mean | 25.60 | 26.50 | True |
| (15, 3, 2, 1) | D.D5p90 | 47.60 | 51 | True |
| (15, 3, 2, 1) | D.D5max | 103 | 107.70 | True |
| (15, 3, 2, 1) | D.D6 | 1876 | 1886 | False |
| (30, 3, 1, 1) | D.D2 | 2 | 3 | True |
| (30, 3, 1, 1) | D.D3s | 133.30 | 154 | True |
| (30, 3, 1, 1) | D.D4 | 9.52 | 9.67 | True |
| (30, 3, 1, 1) | D.D5mean | 24.60 | 25.60 | True |
| (30, 3, 1, 1) | D.D5p90 | 44.80 | 49.80 | True |
| (30, 3, 1, 1) | D.D5max | 104.50 | 113.10 | True |
| (30, 3, 1, 1) | D.D6 | 3892 | 3780 | True |
| (30, 3, 1, 1) | D.D7late | 131 | 127.50 | True |
| (30, 3, 2, 1) | D.D2 | 3 | 5 | True |
| (30, 3, 2, 1) | D.D3s | 111.50 | 124.40 | True |
| (30, 3, 2, 1) | D.D4 | 11.07 | 10.18 | False |
| (30, 3, 2, 1) | D.D5mean | 25.90 | 26.70 | True |
| (30, 3, 2, 1) | D.D5p90 | 49.10 | 52.10 | True |
| (30, 3, 2, 1) | D.D5max | 103 | 118.50 | True |
| (30, 3, 2, 1) | D.D6 | 3743 | 3756 | False |
| (30, 3, 2, 1) | D.D7late | 123.67 | 128.17 | False |

### Candidate-d with rejected outer pole

| Headline cells | Harness cells | Hard worsening metrics | Failed 3-seed D means |
| --- | --- | --- | --- |
| 36 | 54 | 0 | 0 |

No changed stationary/episode/cycle metric in the completed cells.

All completed three-seed D means pass.

### Admission long-probe bisection

| Headline cells | Harness cells | Hard worsening metrics | Failed 3-seed D means |
| --- | --- | --- | --- |
| 3 | 0 | 1 | 0 |

| Kind | Cell | Metric | CD9 | Probe | Worse |
| --- | --- | --- | --- | --- | --- |
| headline | (30, 3, 2, 1) | lock.max | 64.95 | 77 | True |

Single-seed D probes are informational; the gate uses the three-seed means.

| Cell | D metric | CD9 | Probe | Worse |
| --- | --- | --- | --- | --- |
| (30, 3, 2, 1) | D.D2 | 3 | 5 | True |
| (30, 3, 2, 1) | D.D3s | 111.50 | 124.40 | True |
| (30, 3, 2, 1) | D.D4 | 11.07 | 10.18 | False |
| (30, 3, 2, 1) | D.D5mean | 25.90 | 26.70 | True |
| (30, 3, 2, 1) | D.D5p90 | 49.10 | 52.10 | True |
| (30, 3, 2, 1) | D.D5max | 103 | 118.50 | True |
| (30, 3, 2, 1) | D.D6 | 3743 | 3756 | False |
| (30, 3, 2, 1) | D.D7late | 123.67 | 128.17 | False |

## 54-cell harness: live / CD8 / CD9 / CD11

Each entry is maximum stationary seconds / episodes longer than120s. No regression is waived as noise.

| Tier | Bubble | Live | CD8 | CD9 | CD11 |
| --- | --- | --- | --- | --- | --- |
| 1 | 0 | 1730.55 / 106 | 145.45 / 265 | 145.45 / 265 | 145.45 / 265 |
| 1 | 1 | 1799.20 / 485 | 1772.75 / 508 | 1772.75 / 508 | 1772.75 / 508 |
| 1 | 2 | 1267.50 / 33 | 19.45 / 0 | 19.45 / 0 | 19.45 / 0 |
| 1 | 3 | 1758.20 / 60 | 10.55 / 0 | 10.55 / 0 | 10.55 / 0 |
| 1 | 4 | 1710.95 / 47 | 64.85 / 0 | 64.85 / 0 | 64.85 / 0 |
| 1 | 5 | 1792.30 / 5 | 29.20 / 0 | 9.15 / 0 | 9.15 / 0 |
| 1 | 6 | 1681.90 / 136 | 63.60 / 0 | 63.60 / 0 | 63.60 / 0 |
| 1 | 7 | 1373.65 / 27 | 46.75 / 0 | 46.75 / 0 | 46.75 / 0 |
| 1 | 8 | 145.15 / 13 | 50.45 / 0 | 50.45 / 0 | 50.45 / 0 |
| 1 | 9 | 145.15 / 5 | 21.15 / 0 | 21.15 / 0 | 21.15 / 0 |
| 1 | 10 | 147.15 / 41 | 1332.25 / 123 | 1332.25 / 123 | 1332.25 / 123 |
| 1 | 11 | 1799.95 / 21 | 8.45 / 0 | 8.45 / 0 | 8.45 / 0 |
| 1 | 12 | 1752.35 / 33 | 14.15 / 0 | 14.15 / 0 | 14.15 / 0 |
| 1 | 13 | 398.80 / 99 | 1489.20 / 48 | 49.35 / 0 | 49.35 / 0 |
| 1 | 14 | 1798.10 / 97 | 1797.15 / 78 | 1797.15 / 78 | 1797.15 / 78 |
| 1 | 15 | 147.45 / 219 | 15.25 / 0 | 15.25 / 0 | 15.25 / 0 |
| 1 | 16 | 4.85 / 0 | 8.10 / 0 | 8.10 / 0 | 8.10 / 0 |
| 1 | 17 | 1788.15 / 48 | 581.55 / 48 | 581.55 / 48 | 581.55 / 48 |
| 1 | 18 | 145.25 / 2 | 6.90 / 0 | 6.90 / 0 | 6.90 / 0 |
| 1 | 19 | 461.90 / 33 | 12.85 / 0 | 12.85 / 0 | 12.85 / 0 |
| 1 | 20 | 1434.45 / 56 | 39.25 / 0 | 39.25 / 0 | 39.25 / 0 |
| 1 | 21 | 1799.60 / 184 | 90.85 / 0 | 90.80 / 0 | 90.80 / 0 |
| 1 | 22 | 933.05 / 29 | 1763.75 / 28 | 1763.75 / 28 | 1763.75 / 28 |
| 1 | 23 | 1400.80 / 160 | 75.05 / 0 | 75.05 / 0 | 75.05 / 0 |
| 1 | 24 | 1327.90 / 108 | 56.15 / 0 | 56.15 / 0 | 56.15 / 0 |
| 1 | 25 | 1770.40 / 49 | 1209.10 / 29 | 1209.10 / 29 | 1209.10 / 29 |
| 1 | 26 | 1797.05 / 219 | 50.35 / 0 | 50.35 / 0 | 50.35 / 0 |
| 3 | 0 | 1798.90 / 201 | 155.15 / 564 | 155.15 / 564 | 155.15 / 564 |
| 3 | 1 | 1740.85 / 932 | 1758.75 / 1107 | 1758.75 / 1107 | 1758.75 / 1107 |
| 3 | 2 | 1764.70 / 91 | 48.35 / 0 | 48.35 / 0 | 48.35 / 0 |
| 3 | 3 | 1262.25 / 69 | 21.65 / 0 | 21.65 / 0 | 21.65 / 0 |
| 3 | 4 | 1773.45 / 197 | 145.55 / 481 | 145.55 / 481 | 145.55 / 481 |
| 3 | 5 | 1798.25 / 10 | 145.40 / 88 | 5.60 / 0 | 5.60 / 0 |
| 3 | 6 | 1767.55 / 298 | 898.50 / 105 | 898.50 / 105 | 898.50 / 105 |
| 3 | 7 | 305.95 / 293 | 581.95 / 93 | 581.95 / 93 | 581.95 / 93 |
| 3 | 8 | 837.25 / 376 | 52.75 / 0 | 52.75 / 0 | 52.75 / 0 |
| 3 | 9 | 171.75 / 236 | 1782.65 / 300 | 1782.65 / 300 | 1782.65 / 300 |
| 3 | 10 | 255.45 / 303 | 165.15 / 29 | 165.15 / 29 | 165.15 / 29 |
| 3 | 11 | 1799.95 / 35 | 1077.30 / 35 | 1077.30 / 35 | 1077.30 / 35 |
| 3 | 12 | 1778.65 / 235 | 69.00 / 0 | 69.00 / 0 | 69.00 / 0 |
| 3 | 13 | 217.35 / 404 | 1249.85 / 50 | 69.15 / 0 | 69.15 / 0 |
| 3 | 14 | 1799.95 / 346 | 1799.95 / 304 | 1799.95 / 304 | 1799.95 / 304 |
| 3 | 15 | 1551.45 / 71 | 27.95 / 0 | 27.95 / 0 | 27.95 / 0 |
| 3 | 16 | 24.35 / 0 | 4.55 / 0 | 4.55 / 0 | 4.55 / 0 |
| 3 | 17 | 1799.55 / 91 | 451.95 / 92 | 451.95 / 92 | 451.95 / 92 |
| 3 | 18 | 145.35 / 131 | 145.25 / 62 | 8.55 / 0 | 8.55 / 0 |
| 3 | 19 | 439.75 / 731 | 422.75 / 660 | 422.75 / 660 | 422.75 / 660 |
| 3 | 20 | 272.55 / 332 | 47.75 / 0 | 47.75 / 0 | 47.75 / 0 |
| 3 | 21 | 1642.35 / 307 | 1426.45 / 34 | 90.75 / 0 | 90.75 / 0 |
| 3 | 22 | 1769.85 / 47 | 1707.60 / 45 | 1707.60 / 45 | 1707.60 / 45 |
| 3 | 23 | 1706.80 / 347 | 131.25 / 8 | 131.25 / 8 | 131.25 / 8 |
| 3 | 24 | 1674.10 / 169 | 145.15 / 44 | 145.15 / 44 | 145.15 / 44 |
| 3 | 25 | 1799.55 / 194 | 1705.95 / 185 | 1705.95 / 185 | 1705.95 / 185 |
| 3 | 26 | 1598.75 / 780 | 1148.05 / 388 | 1148.05 / 388 | 1148.05 / 388 |

## 36-cell headline: CD9 / CD11

Each entry is maximum stationary seconds / episodes longer than120s / cycle samples.

| Minutes | Tier | Seed | Area | CD9 | CD11 |
| --- | --- | --- | --- | --- | --- |
| 15 | 1 | 1 | Centre | 40.10 / 0 / 0 | 40.10 / 0 / 0 |
| 15 | 1 | 1 | ĐBP | 64.95 / 0 / 0 | 64.95 / 0 / 0 |
| 15 | 1 | 1 | Cầu Đất | 71.20 / 0 / 0 | 71.20 / 0 / 0 |
| 15 | 1 | 2 | Centre | 38.95 / 0 / 0 | 38.95 / 0 / 0 |
| 15 | 1 | 2 | ĐBP | 52.80 / 0 / 0 | 52.80 / 0 / 0 |
| 15 | 1 | 2 | Cầu Đất | 60.55 / 0 / 0 | 60.55 / 0 / 0 |
| 15 | 1 | 3 | Centre | 41.20 / 0 / 0 | 41.20 / 0 / 0 |
| 15 | 1 | 3 | ĐBP | 66.60 / 0 / 0 | 66.60 / 0 / 0 |
| 15 | 1 | 3 | Cầu Đất | 58.55 / 0 / 0 | 58.55 / 0 / 0 |
| 15 | 3 | 1 | Centre | 46.80 / 0 / 0 | 46.80 / 0 / 0 |
| 15 | 3 | 1 | ĐBP | 65.60 / 0 / 0 | 65.60 / 0 / 0 |
| 15 | 3 | 1 | Cầu Đất | 55.00 / 0 / 0 | 55.00 / 0 / 0 |
| 15 | 3 | 2 | Centre | 53.60 / 0 / 0 | 53.60 / 0 / 0 |
| 15 | 3 | 2 | ĐBP | 64.95 / 0 / 0 | 64.95 / 0 / 0 |
| 15 | 3 | 2 | Cầu Đất | 52.10 / 0 / 0 | 52.10 / 0 / 0 |
| 15 | 3 | 3 | Centre | 45.80 / 0 / 0 | 45.80 / 0 / 0 |
| 15 | 3 | 3 | ĐBP | 148.70 / 16 / 3053 | 148.70 / 16 / 3053 |
| 15 | 3 | 3 | Cầu Đất | 74.50 / 0 / 0 | 74.50 / 0 / 0 |
| 30 | 1 | 1 | Centre | 42.50 / 0 / 0 | 42.50 / 0 / 0 |
| 30 | 1 | 1 | ĐBP | 64.95 / 0 / 1 | 64.95 / 0 / 1 |
| 30 | 1 | 1 | Cầu Đất | 71.20 / 0 / 0 | 71.20 / 0 / 0 |
| 30 | 1 | 2 | Centre | 38.95 / 0 / 0 | 38.95 / 0 / 0 |
| 30 | 1 | 2 | ĐBP | 52.80 / 0 / 0 | 52.80 / 0 / 0 |
| 30 | 1 | 2 | Cầu Đất | 62.90 / 0 / 0 | 62.90 / 0 / 0 |
| 30 | 1 | 3 | Centre | 41.20 / 0 / 0 | 41.20 / 0 / 0 |
| 30 | 1 | 3 | ĐBP | 66.60 / 0 / 0 | 66.60 / 0 / 0 |
| 30 | 1 | 3 | Cầu Đất | 58.55 / 0 / 0 | 58.55 / 0 / 0 |
| 30 | 3 | 1 | Centre | 47.00 / 0 / 0 | 47.00 / 0 / 0 |
| 30 | 3 | 1 | ĐBP | 68.50 / 0 / 0 | 68.50 / 0 / 0 |
| 30 | 3 | 1 | Cầu Đất | 55.00 / 0 / 0 | 55.00 / 0 / 0 |
| 30 | 3 | 2 | Centre | 53.60 / 0 / 0 | 53.60 / 0 / 0 |
| 30 | 3 | 2 | ĐBP | 64.95 / 0 / 0 | 64.95 / 0 / 0 |
| 30 | 3 | 2 | Cầu Đất | 68.85 / 0 / 0 | 68.85 / 0 / 0 |
| 30 | 3 | 3 | Centre | 48.80 / 0 / 0 | 48.80 / 0 / 0 |
| 30 | 3 | 3 | ĐBP | 148.70 / 16 / 3053 | 148.70 / 16 / 3053 |
| 30 | 3 | 3 | Cầu Đất | 80.30 / 0 / 0 | 80.30 / 0 / 0 |

## Three-seed D means

| Minutes | Tier | Area | Metric | CD9 | CD11 | Pass |
| --- | --- | --- | --- | --- | --- | --- |
| 15 | 1 | Centre | D1 | 32 | 32 | True |
| 15 | 1 | Centre | D2 | 0 | 0 | True |
| 15 | 1 | Centre | D3 | 0 | 0 | True |
| 15 | 1 | Centre | D3s | 1.20 | 1.20 | True |
| 15 | 1 | Centre | D4 | 11.04 | 11.04 | True |
| 15 | 1 | Centre | D5mean | 20.20 | 20.20 | True |
| 15 | 1 | Centre | D5p90 | 41.47 | 41.47 | True |
| 15 | 1 | Centre | D5max | 98.03 | 98.03 | True |
| 15 | 1 | Centre | D6 | 720.67 | 720.67 | True |
| 15 | 1 | Centre | D8 | 0 | 0 | True |
| 15 | 1 | ĐBP | D1 | 48 | 48 | True |
| 15 | 1 | ĐBP | D2 | 1.33 | 1.33 | True |
| 15 | 1 | ĐBP | D3 | 0 | 0 | True |
| 15 | 1 | ĐBP | D3s | 5.27 | 5.27 | True |
| 15 | 1 | ĐBP | D4 | 7.57 | 7.57 | True |
| 15 | 1 | ĐBP | D5mean | 21.33 | 21.33 | True |
| 15 | 1 | ĐBP | D5p90 | 38.90 | 38.90 | True |
| 15 | 1 | ĐBP | D5max | 61.77 | 61.77 | True |
| 15 | 1 | ĐBP | D6 | 922 | 922 | True |
| 15 | 1 | ĐBP | D8 | 0 | 0 | True |
| 15 | 1 | Cầu Đất | D1 | 48 | 48 | True |
| 15 | 1 | Cầu Đất | D2 | 0.33 | 0.33 | True |
| 15 | 1 | Cầu Đất | D3 | 0 | 0 | True |
| 15 | 1 | Cầu Đất | D3s | 79.60 | 79.60 | True |
| 15 | 1 | Cầu Đất | D4 | 15.73 | 15.73 | True |
| 15 | 1 | Cầu Đất | D5mean | 24.27 | 24.27 | True |
| 15 | 1 | Cầu Đất | D5p90 | 50.23 | 50.23 | True |
| 15 | 1 | Cầu Đất | D5max | 117.17 | 117.17 | True |
| 15 | 1 | Cầu Đất | D6 | 724 | 724 | True |
| 15 | 1 | Cầu Đất | D8 | 0 | 0 | True |
| 15 | 3 | Centre | D1 | 32 | 32 | True |
| 15 | 3 | Centre | D2 | 0 | 0 | True |
| 15 | 3 | Centre | D3 | 0 | 0 | True |
| 15 | 3 | Centre | D3s | 2.30 | 2.30 | True |
| 15 | 3 | Centre | D4 | 10.89 | 10.89 | True |
| 15 | 3 | Centre | D5mean | 17.70 | 17.70 | True |
| 15 | 3 | Centre | D5p90 | 32.77 | 32.77 | True |
| 15 | 3 | Centre | D5max | 64.13 | 64.13 | True |
| 15 | 3 | Centre | D6 | 1170.33 | 1170.33 | True |
| 15 | 3 | Centre | D8 | 0 | 0 | True |
| 15 | 3 | ĐBP | D1 | 48 | 48 | True |
| 15 | 3 | ĐBP | D2 | 13.33 | 13.33 | True |
| 15 | 3 | ĐBP | D3 | 19.67 | 19.67 | True |
| 15 | 3 | ĐBP | D3s | 715.80 | 715.80 | True |
| 15 | 3 | ĐBP | D4 | 10.81 | 10.81 | True |
| 15 | 3 | ĐBP | D5mean | 25.30 | 25.30 | True |
| 15 | 3 | ĐBP | D5p90 | 46.30 | 46.30 | True |
| 15 | 3 | ĐBP | D5max | 123.57 | 123.57 | True |
| 15 | 3 | ĐBP | D6 | 1877.67 | 1877.67 | True |
| 15 | 3 | ĐBP | D8 | 0.67 | 0.67 | True |
| 15 | 3 | Cầu Đất | D1 | 48 | 48 | True |
| 15 | 3 | Cầu Đất | D2 | 1.33 | 1.33 | True |
| 15 | 3 | Cầu Đất | D3 | 6.33 | 6.33 | True |
| 15 | 3 | Cầu Đất | D3s | 104.07 | 104.07 | True |
| 15 | 3 | Cầu Đất | D4 | 17.18 | 17.18 | True |
| 15 | 3 | Cầu Đất | D5mean | 24.77 | 24.77 | True |
| 15 | 3 | Cầu Đất | D5p90 | 46.53 | 46.53 | True |
| 15 | 3 | Cầu Đất | D5max | 114.37 | 114.37 | True |
| 15 | 3 | Cầu Đất | D6 | 1076.67 | 1076.67 | True |
| 15 | 3 | Cầu Đất | D8 | 0 | 0 | True |
| 30 | 1 | Centre | D1 | 32 | 32 | True |
| 30 | 1 | Centre | D2 | 0 | 0 | True |
| 30 | 1 | Centre | D3 | 0 | 0 | True |
| 30 | 1 | Centre | D3s | 1.27 | 1.27 | True |
| 30 | 1 | Centre | D4 | 10.56 | 10.56 | True |
| 30 | 1 | Centre | D5mean | 18.27 | 18.27 | True |
| 30 | 1 | Centre | D5p90 | 35.67 | 35.67 | True |
| 30 | 1 | Centre | D5max | 98.03 | 98.03 | True |
| 30 | 1 | Centre | D6 | 1468.33 | 1468.33 | True |
| 30 | 1 | Centre | D8 | 0 | 0 | True |
| 30 | 1 | Centre | D7late | 49.56 | 49.56 | True |
| 30 | 1 | Centre | D7stopped29 | 0 | 0 | True |
| 30 | 1 | ĐBP | D1 | 48 | 48 | True |
| 30 | 1 | ĐBP | D2 | 2 | 2 | True |
| 30 | 1 | ĐBP | D3 | 0 | 0 | True |
| 30 | 1 | ĐBP | D3s | 8.07 | 8.07 | True |
| 30 | 1 | ĐBP | D4 | 7.08 | 7.08 | True |
| 30 | 1 | ĐBP | D5mean | 21.40 | 21.40 | True |
| 30 | 1 | ĐBP | D5p90 | 39.07 | 39.07 | True |
| 30 | 1 | ĐBP | D5max | 62.23 | 62.23 | True |
| 30 | 1 | ĐBP | D6 | 1814.67 | 1814.67 | True |
| 30 | 1 | ĐBP | D8 | 0 | 0 | True |
| 30 | 1 | ĐBP | D7late | 59.61 | 59.61 | True |
| 30 | 1 | ĐBP | D7stopped29 | 0 | 0 | True |
| 30 | 1 | Cầu Đất | D1 | 48 | 48 | True |
| 30 | 1 | Cầu Đất | D2 | 1.67 | 1.67 | True |
| 30 | 1 | Cầu Đất | D3 | 1.33 | 1.33 | True |
| 30 | 1 | Cầu Đất | D3s | 177.80 | 177.80 | True |
| 30 | 1 | Cầu Đất | D4 | 16.19 | 16.19 | True |
| 30 | 1 | Cầu Đất | D5mean | 24.87 | 24.87 | True |
| 30 | 1 | Cầu Đất | D5p90 | 49.80 | 49.80 | True |
| 30 | 1 | Cầu Đất | D5max | 129.63 | 129.63 | True |
| 30 | 1 | Cầu Đất | D6 | 1453.33 | 1453.33 | True |
| 30 | 1 | Cầu Đất | D8 | 0 | 0 | True |
| 30 | 1 | Cầu Đất | D7late | 49.50 | 49.50 | True |
| 30 | 1 | Cầu Đất | D7stopped29 | 0 | 0 | True |
| 30 | 3 | Centre | D1 | 32 | 32 | True |
| 30 | 3 | Centre | D2 | 0 | 0 | True |
| 30 | 3 | Centre | D3 | 0 | 0 | True |
| 30 | 3 | Centre | D3s | 8.07 | 8.07 | True |
| 30 | 3 | Centre | D4 | 10.82 | 10.82 | True |
| 30 | 3 | Centre | D5mean | 17.37 | 17.37 | True |
| 30 | 3 | Centre | D5p90 | 32.07 | 32.07 | True |
| 30 | 3 | Centre | D5max | 65.50 | 65.50 | True |
| 30 | 3 | Centre | D6 | 2366 | 2366 | True |
| 30 | 3 | Centre | D8 | 0 | 0 | True |
| 30 | 3 | Centre | D7late | 82.11 | 82.11 | True |
| 30 | 3 | Centre | D7stopped29 | 0 | 0 | True |
| 30 | 3 | ĐBP | D1 | 48 | 48 | True |
| 30 | 3 | ĐBP | D2 | 13.67 | 13.67 | True |
| 30 | 3 | ĐBP | D3 | 19.67 | 19.67 | True |
| 30 | 3 | ĐBP | D3s | 775.07 | 775.07 | True |
| 30 | 3 | ĐBP | D4 | 10.41 | 10.41 | True |
| 30 | 3 | ĐBP | D5mean | 25.00 | 25.00 | True |
| 30 | 3 | ĐBP | D5p90 | 45.83 | 45.83 | True |
| 30 | 3 | ĐBP | D5max | 123.57 | 123.57 | True |
| 30 | 3 | ĐBP | D6 | 3810.33 | 3810.33 | True |
| 30 | 3 | ĐBP | D8 | 0.67 | 0.67 | True |
| 30 | 3 | ĐBP | D7late | 129.72 | 129.72 | True |
| 30 | 3 | ĐBP | D7stopped29 | 0 | 0 | True |
| 30 | 3 | Cầu Đất | D1 | 48 | 48 | True |
| 30 | 3 | Cầu Đất | D2 | 2.33 | 2.33 | True |
| 30 | 3 | Cầu Đất | D3 | 11.67 | 11.67 | True |
| 30 | 3 | Cầu Đất | D3s | 185.43 | 185.43 | True |
| 30 | 3 | Cầu Đất | D4 | 16.78 | 16.78 | True |
| 30 | 3 | Cầu Đất | D5mean | 25.70 | 25.70 | True |
| 30 | 3 | Cầu Đất | D5p90 | 48.17 | 48.17 | True |
| 30 | 3 | Cầu Đất | D5max | 124.07 | 124.07 | True |
| 30 | 3 | Cầu Đất | D6 | 2152.67 | 2152.67 | True |
| 30 | 3 | Cầu Đất | D8 | 0 | 0 | True |
| 30 | 3 | Cầu Đất | D7late | 73.72 | 73.72 | True |
| 30 | 3 | Cầu Đất | D7stopped29 | 0 | 0 | True |

## Player-visible better / equal / worse counts

| Reference | Set | Metric | Better | Equal | Worse | Missing |
| --- | --- | --- | --- | --- | --- | --- |
| live | harness | max | 47 | 1 | 6 | 0 |
| live | harness | episodes | 42 | 4 | 8 | 0 |
| live | harness | joint | 43 | 0 | 11 | 0 |
| live | headline | max | 36 | 0 | 0 | 0 |
| live | headline | episodes | 36 | 0 | 0 | 0 |
| live | headline | joint | 36 | 0 | 0 | 0 |
| cd8 | harness | max | 7 | 47 | 0 | 0 |
| cd8 | harness | episodes | 5 | 49 | 0 | 0 |
| cd8 | harness | joint | 7 | 47 | 0 | 0 |
| cd8 | headline | max | 0 | 36 | 0 | 0 |
| cd8 | headline | episodes | 0 | 36 | 0 | 0 |
| cd8 | headline | joint | 0 | 36 | 0 | 0 |
| cd9 | harness | max | 0 | 54 | 0 | 0 |
| cd9 | harness | episodes | 0 | 54 | 0 | 0 |
| cd9 | harness | joint | 0 | 54 | 0 | 0 |
| cd9 | headline | max | 0 | 36 | 0 | 0 |
| cd9 | headline | episodes | 0 | 36 | 0 | 0 |
| cd9 | headline | joint | 0 | 36 | 0 | 0 |

## Requested harness targets

| Tier | Bubble | Live maximum threshold s | Live episodes | Final max s | Final episodes | Target met |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 10 | 147.15 | 41 | 1332.25 | 123 | False |
| 1 | 22 | 933.05 | 29 | 1763.75 | 28 | False |
| 3 | 9 | 171.75 | 236 | 1782.65 | 300 | False |
| 3 | 7 | 305.95 | 293 | 581.95 | 93 | False |

## Frame CPU and boot

Node CPU user+system per update; three prescribed areas,48000steps with600warmup steps. Adjacent fresh processes alternate AB/BA; every declared pair is retained. For each pair, the pooled ratio is the sum of the three after area means divided by the sum of the three before area means. The gate uses the arithmetic mean of those pair ratios. Per-area deltas also average paired ratios, so they need not equal the ratio of the displayed aggregate means. No GPU/FPS claim.

### cd11-input

| Tier | Pairs | Pooled mean delta % | Median delta % | ≤5% |
| --- | --- | --- | --- | --- |
| 1 | 8 | 12.91 | 8.87 | False |

| Tier | Area | Before µs | After µs | Mean delta % | State hashes equal |
| --- | --- | --- | --- | --- | --- |
| 1 | Centre | 678.25 | 772.64 | 16.02 | True |
| 1 | ĐBP | 517.37 | 582.75 | 11.66 | True |
| 1 | Cầu Đất | 443.71 | 480.71 | 10.94 | True |

| Tier | Pair | Order | Area ratios |
| --- | --- | --- | --- |
| 1 | 0 | before,after | 0.988533, 0.962503, 0.863636 |
| 1 | 1 | after,before | 1.146629, 1.124194, 0.871597 |
| 1 | 2 | before,after | 1.074385, 1.030442, 1.481187 |
| 1 | 3 | after,before | 1.473456, 1.224634, 0.855752 |
| 1 | 4 | before,after | 1.142032, 0.864118, 1.101264 |
| 1 | 5 | after,before | 0.808069, 1.063913, 0.869691 |
| 1 | 6 | before,after | 1.004367, 1.086098, 1.298976 |
| 1 | 7 | after,before | 1.644150, 1.576556, 1.532996 |

### shape-perf

| Tier | Pairs | Pooled mean delta % | Median delta % | ≤5% |
| --- | --- | --- | --- | --- |
| 1 | 4 | -19.24 | -20.28 | True |

| Tier | Area | Before µs | After µs | Mean delta % | State hashes equal |
| --- | --- | --- | --- | --- | --- |
| 1 | Centre | 562.47 | 452.89 | -18.25 | True |
| 1 | ĐBP | 459.68 | 341.76 | -24.53 | True |
| 1 | Cầu Đất | 376.73 | 316.13 | -14.18 | True |

| Tier | Pair | Order | Area ratios |
| --- | --- | --- | --- |
| 1 | 0 | before,after | 0.718466, 0.700445, 0.689617 |
| 1 | 1 | after,before | 0.947095, 0.846624, 1.001700 |
| 1 | 2 | before,after | 0.835812, 0.798424, 0.956842 |
| 1 | 3 | after,before | 0.768588, 0.673248, 0.784758 |

### shape-perf-t2

| Tier | Pairs | Pooled mean delta % | Median delta % | ≤5% |
| --- | --- | --- | --- | --- |
| 2 | 4 | -15.18 | -9.19 | True |

| Tier | Area | Before µs | After µs | Mean delta % | State hashes equal |
| --- | --- | --- | --- | --- | --- |
| 2 | Centre | 971.99 | 854.03 | -10.82 | True |
| 2 | ĐBP | 879.73 | 715.79 | -16.13 | True |
| 2 | Cầu Đất | 743.29 | 591.74 | -18.33 | True |

| Tier | Pair | Order | Area ratios |
| --- | --- | --- | --- |
| 2 | 0 | before,after | 1.054031, 0.861840, 0.641959 |
| 2 | 1 | after,before | 0.637322, 0.544572, 0.587698 |
| 2 | 2 | before,after | 0.896232, 1.012528, 0.979637 |
| 2 | 3 | after,before | 0.979508, 0.936048, 1.057444 |

### candidate-final

| Tier | Pairs | Pooled mean delta % | Median delta % | ≤5% |
| --- | --- | --- | --- | --- |
| 1 | 4 | -4.09 | -4.53 | True |
| 2 | 4 | -29.26 | -28.18 | True |

| Tier | Area | Before µs | After µs | Mean delta % | State hashes equal |
| --- | --- | --- | --- | --- | --- |
| 1 | Centre | 591.80 | 520.43 | -10.69 | True |
| 1 | ĐBP | 458.47 | 442.62 | -4.31 | True |
| 1 | Cầu Đất | 355.80 | 382.58 | 8.42 | True |
| 2 | Centre | 968.12 | 666.78 | -29.92 | True |
| 2 | ĐBP | 848.54 | 552.94 | -34.46 | True |
| 2 | Cầu Đất | 670.53 | 530.55 | -21.02 | True |

| Tier | Pair | Order | Area ratios |
| --- | --- | --- | --- |
| 1 | 0 | before,after | 0.897866, 0.807647, 1.286312 |
| 1 | 1 | after,before | 0.790306, 1.079265, 1.043415 |
| 1 | 2 | before,after | 0.794322, 1.053573, 0.991624 |
| 1 | 3 | after,before | 1.089971, 0.887055, 1.015345 |
| 2 | 0 | before,after | 0.796272, 0.656485, 0.817671 |
| 2 | 1 | after,before | 0.727910, 0.672059, 0.756130 |
| 2 | 2 | before,after | 0.719557, 0.710106, 0.732311 |
| 2 | 3 | after,before | 0.559557, 0.583010, 0.852914 |

Production TIER1 implies LITE=true. Both requested five-pair cohorts use that same effective profile, recorded in every sample.

| Cohort | Effective (tier, lite) | Before wall ms | After wall ms | Before CPU ms | After CPU ms | Before heap MiB | After heap MiB | Pairs | Geometry hashes equal |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| TIER1 | [(1, True)] | 888.28 | 821.36 | 1787.36 | 1633.25 | 106.30 | 102.12 | 5 | True |
| LITE | [(1, True)] | 865.10 | 829.27 | 1739.30 | 1605.30 | 104.81 | 116.84 | 5 | True |

## Earlier bridge placement probes

These are physical vehicle OBBs against the pole base, separate from the drawn-pose motion audit. All observations are retained, including rejected support-only and road-face-only placements. A zero-sample observation would be inconclusive.

| Source | Placement | Seed | Stripe distance m | Body samples | Vehicles | Overlaps | Minimum clearance m |
| --- | --- | --- | --- | --- | --- | --- | --- |
| candidate-d | final | 1 | 8.90 | 3266 | 27 | 0 | 0.36 |
| candidate-d | first-supported-proposal | 1 | 7.30 | 3303 | 27 | 143 | -0.18 |
| candidate-d | final | 2 | 8.90 | 11899 | 27 | 4 | -0.14 |
| candidate-d | first-supported-proposal | 2 | 7.30 | 17165 | 29 | 55 | -0.18 |
| candidate-d | final | 3 | 8.90 | 2477 | 24 | 0 | 0.66 |
| candidate-d | first-supported-proposal | 3 | 7.30 | 2525 | 24 | 86 | -0.18 |
| m04-road-clear | final | 1 | 8.41 | 3261 | 26 | 204 | -0.18 |
| m04-road-clear | final | 2 | 8.41 | 27871 | 33 | 132 | -0.18 |
| m04-road-clear | final | 3 | 8.41 | 2505 | 24 | 113 | -0.18 |

Centre input diagnostic profile, separate from paired acceptance timing:

| Function | Self samples | Self % |
| --- | --- | --- |
| advanceTrafficPose | 591 | 2.54 |
| writeInstances | 1261 | 5.43 |
| stepAgent | 2949 | 12.70 |
| (garbage collector) | 519 | 2.23 |

| Source | Vehicles | Fast properties | Property layouts |
| --- | --- | --- | --- |
| input-layouts | 74 | 74 | 2 |
| shape-layouts | 74 | 74 | 1 |

## Drawn motion

| Seed | State samples | Physical hashes equal | Bike exact backwards before | After | After material | Frame backwards after | Max lag m |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1200 | True | 999 | 0 | 0 | 0 | 2.06 |
| 2 | 1200 | True | 948 | 0 | 0 | 0 | 1.63 |
| 3 | 1200 | True | 714 | 0 | 0 | 0 | 0.53 |

Motion uses actual Float32 drawn poses, displacement>0.05m, at10Hz and consecutive frames; material backwards means dot<−0.00001m. The paired source is recorded in the analysis and raw files.

## Base versus final tests

| Run | Complete | Files | Tests | Pass | Fail | Skip |
| --- | --- | --- | --- | --- | --- | --- |
| cd11-base-all | True | 385 | 2351 | 2269 | 52 | 30 |
| candidate-final-all | True | 387 | 2353 | 2271 | 52 | 30 |
| candidate-final-strict | True | 30 | 124 | 124 | 0 | 0 |

| Kept repair | Base failures | Candidate failures | Same assertions pass |
| --- | --- | --- | --- |
| QA actual baseline failure comparison | 1 | 0 | True |
| P0-5 CPU: predeclare hot agent fields | 1 | 0 | True |
| QA portable source exports | 1 | 0 | True |
| QA CD11 finalizer module dispatch | 1 | 0 | True |

| New failure names | Inherited failure names | Resolved names | Missing files |
| --- | --- | --- | --- |
| 0 | 52 | 0 | 0 |

| Inherited failure by file and test name |
| --- |
| tests/a16a_facade.test.mjs :: tests/a16a_facade.test.mjs |
| tests/a2_npc4_textures.test.mjs :: resize uses premultiplied alpha and dilation does not grow cutout coverage |
| tests/a4_cde_art.test.mjs :: tests/a4_cde_art.test.mjs |
| tests/a7_audio.test.mjs :: A7 serializer is byte-identical to the supplied base package output |
| tests/act_compact.test.mjs :: activities retain actual state counts and every authored coach key |
| tests/char/n2_b2.test.mjs :: B2 independent audit anh_trang_bien female assets |
| tests/char/n2_b2.test.mjs :: B2 independent audit anh_trang_bien female assets_lite |
| tests/char/n2_b2.test.mjs :: B2 independent audit anh_trang_bien male assets |
| tests/char/n2_b2.test.mjs :: B2 independent audit anh_trang_bien male assets_lite |
| tests/char/n2_b2.test.mjs :: B2 independent audit cong_so female assets |
| tests/char/n2_b2.test.mjs :: B2 independent audit cong_so female assets_lite |
| tests/char/n2_b2.test.mjs :: B2 independent audit cong_so male assets |
| tests/char/n2_b2.test.mjs :: B2 independent audit cong_so male assets_lite |
| tests/char/n2_b2.test.mjs :: B2 independent audit hai_dang female assets |
| tests/char/n2_b2.test.mjs :: B2 independent audit hai_dang female assets_lite |
| tests/char/n2_b2.test.mjs :: B2 independent audit hai_dang male assets |
| tests/char/n2_b2.test.mjs :: B2 independent audit hai_dang male assets_lite |
| tests/char/n2_b2.test.mjs :: B2 independent audit long_van female assets |
| tests/char/n2_b2.test.mjs :: B2 independent audit long_van female assets_lite |
| tests/char/n2_b2.test.mjs :: B2 independent audit long_van male assets |
| tests/char/n2_b2.test.mjs :: B2 independent audit long_van male assets_lite |
| tests/char/n2_b2.test.mjs :: B2 independent audit pho_cang female assets |
| tests/char/n2_b2.test.mjs :: B2 independent audit pho_cang female assets_lite |
| tests/char/n2_b2.test.mjs :: B2 independent audit pho_cang male assets |
| tests/char/n2_b2.test.mjs :: B2 independent audit pho_cang male assets_lite |
| tests/char/n2_b2.test.mjs :: B2 independent audit phuong_do female assets |
| tests/char/n2_b2.test.mjs :: B2 independent audit phuong_do female assets_lite |
| tests/char/n2_b2.test.mjs :: B2 independent audit phuong_do male assets |
| tests/char/n2_b2.test.mjs :: B2 independent audit phuong_do male assets_lite |
| tests/char/n2_b2.test.mjs :: B2 independent audit tet female assets |
| tests/char/n2_b2.test.mjs :: B2 independent audit tet female assets_lite |
| tests/char/n2_b2.test.mjs :: B2 independent audit tet male assets |
| tests/char/n2_b2.test.mjs :: B2 independent audit tet male assets_lite |
| tests/char/n2_b2.test.mjs :: B2 independent audit trung_thu female assets |
| tests/char/n2_b2.test.mjs :: B2 independent audit trung_thu female assets_lite |
| tests/char/n2_b2.test.mjs :: B2 independent audit trung_thu male assets |
| tests/char/n2_b2.test.mjs :: B2 independent audit trung_thu male assets_lite |
| tests/char/n2_b2.test.mjs :: B2 pinned local assets commit contains every exact full/lite blob |
| tests/char/n2_b2.test.mjs :: B2 protects any triangle corner strictly above .30 joint weight |
| tests/char/n2_b2.test.mjs :: B2 repack removes dead bytes and retains strided accessor values |
| tests/ld_invite.test.mjs :: first page code transfer delta stays under 10 KiB and art references have provenance |
| tests/ld_queue_frontage.test.mjs :: tests/ld_queue_frontage.test.mjs |
| tests/ld_queue_server.test.mjs :: tests/ld_queue_server.test.mjs |
| tests/net/economy_review.test.mjs :: all sixteen N2 full assets split below Pages limit; actor parser receives reassembled bytes, lite loads whole |
| tests/net/helmet_relb_regression.test.mjs :: shipped N1 normals stay bit-identical; cover owns only position, with no stale tangent |
| tests/net/helmet_relb_regression.test.mjs :: shipped actor spawn timing sample (owned geometry, 30 fresh clones) |
| tests/net/helmet_remote_relb.test.mjs :: local motorcycle passenger root is seat minus .86 and N1 uses the ride hip offset |
| tests/net/icons.test.mjs :: manifest and favicon reference exact approved F3 branded derivatives |
| tests/pages/build_pages.test.mjs :: deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản |
| tests/preship_fixset.test.mjs :: rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice |
| tests/tour_overlay_policy.test.mjs :: save reminder waits behind cinematic and dismisses normally after ride without intercept deadlock |
| tests/ui3_brand.test.mjs :: tests/ui3_brand.test.mjs |

## Still open

- P0-1 remains unresolved after single-phase pace and simple-T reworks fail headline/harness retention. No crossing policy change is kept.

- P0-2 remains unresolved. Both missed-exit continuation release and admission-without-route repairs fail retention, including the complete long-duration composition and isolated bisection.

- P0-3 remains unresolved: physical-arm/full-chain exclusion raises headline maxima; all corresponding repairs are reverted.

- P0-4 remains unresolved: pavement routing, admitted-mouth commitment and actual walker progress all regress headline maxima or cycle samples.

- M1 ref42 retains the merged stop position. The scoped local unmarkedTtrim proposal fails headline maximum/cycle retention.

- M2 PhốGa retains its original timeout. The inherited per-edge clock reset stays; the twenty-second proposal fails the targeted harness.

- M4 remains open for host review. Bridge support alone overlaps moving traffic; the outer point still collides in one seed; adding road-face exclusion either moves into the bike lane or finds no nearby point. Fixing the conflicting bridge-render/traffic/adjacent-road geometry is outside a safe placement-only repair. All pole changes are reverted.

- The four originally requested harness targets remain unresolved; final raw-derived values are tabulated separately. Giving ownership through the observed obstructing bodies would violate safety.

- No Chrome/GPU is available. Host screenshots remain required at(-211,116),PhốGa(684,13),ref42/(-33.6,165.2),and the bridge approach near(-487,-481). No FPS or GPU conclusion is made.

- The historical host commits are absent from the flattened input. Every new repair/revert and its exported patch is preserved without history rewriting.

- Local CPU cost increases remain at TIER1 Cầu Đất. The pooled tier gates pass; every per-area pair and delta remains visible above.

## Evidence and reproduction

Raw per-cell gzip files, sealed source manifests/patches, failed probes, TAP logs, CPU pairs, motion and boot files are under `/work/evidence/`. Recompute comparisons with CD10 `analyze.py`, then this report script; `cd11-review.json` records piece disposition and provenance, never measured scalars. The frozen observer is exported under `observer/`. `analysis/source-patch-verification.json` records each patch basis and successful full-manifest reconstruction; counterfactuals apply to their named parent and ordinary source patches apply to the imported baseline. Previous patch exports are preserved separately. `candidate-final/resolved-selection.json` resolves the original literal HEAD without rewriting its manifest. No observer, seed, plan, gate, density or mapdata change is permitted. No push, browser or GPU run was performed.

STATUS: NO-GO: atLeastTwoP0
