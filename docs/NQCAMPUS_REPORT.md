# NQCAMPUS — 2026-11-14

**NO-GO.** The campus replacement and its walkable routes are implemented, but fixed-camera architectural fidelity, palette and the installed T1 whole-school budget fail. Final-source performance acceptance has failed metrics; its run is complete. This branch is for review and further correction, not release.

Base: `4c7460a296cdc080041a2ef8400ea7c9326e6a21`. Branch: `mac/NQCAMPUS`. Evidence root E: `/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS`. No push, deployment, package installation or child agents. Dependency proposal remains `NQCAMPUS: []`, post-release-1; nothing was added to RGBUILD2 dependencies. Elapsed at this report write: 177.8 minutes of180.

## Delivered and scope

One existing `thptnq` compound: original canvas atlas extended and cached per tier; inward faces replaced with open arcades, doors and narrow wall/pier solids; one yard/court, raised beds and existing tree kits, clock/steps/planters, rear shed and wall, supported stairs/drum, and optional classroom furniture. No frame callback was added. Actual merged buffers, not builder estimates, enforce six calls.

Provides: `js/lm/thptnq_campus.js :: export function campusPlan`, `js/lm/thptnq.js :: build(k)`. Production runtime use and exports are asserted before new-module imports. Existing Activities tabs, Board API v1 and fishing/kite hold split files are unchanged. The optional NQ flag adapter still finds trailing cloth indices and hides the original cloth when its own cloth is visible.

WRITE_SET changes are the three allowed LM files, two new tests, two tools under `tools/qa/nqcampus/`, this report, plus the two permitted test-oracle assertions below. `KNOWLEDGE.md`, world, registry, index, shared kits, trees, terrain, physics, all `js/nq/**`, assets, generated output, server and traffic were not edited. [scope.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS/scope.json) expands16 sibling/FU scopes and records zero intersections. The initial pre-edit check used the owner-declared disjoint scopes; the complete scheduler/FU expansion happened after initial edits, so the strict pre-edit census timing requirement was missed. Queues/dependencies/logs were read only.

[survey.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS/survey.json) freezes metre estimates, wing/photo mapping and uncertainty before the build. Its tall two-storey inward-clock estimate under the retained north roof proved visually wrong. Final audit amendments removed end-return overlap, preserved the NQ cloth ordering contract and detoured the veranda route around the existing NQ photo frame; camera coordinates and original palette estimates were not retuned.

## Geometry, replacement and access

| Tier | BASE school triangles | Final school triangles | Actual calls | Added installed plant triangles | Combined school + plants |
|---|---:|---:|---:|---:|---:|
| T1 | 8950 | 8928 | 6 | 2976 | 11904 |
| T3 | 15583 | 16166 | 6 | 7132 | 23298 |

T0=8928 and T2=16117 triangles, six calls. All-module totals T1=128694/130000 and T3=297354/300000. HVT remains separate:58326 triangles/five calls. Invalid vertices/indices/normals=0. The checker school-buffer limits pass (9000/25000), and the separately specified vegetation limits pass (2976/4000 and7132/8000). Combined installed T1 is11904>9000, so the literal WHOLE-school installed cap fails A2. The separate buffer and vegetation limits do not waive that failure.

[lm-thptnq.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS/lm-thptnq.json), [lm-all.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS/lm-all.json), [lm-T0.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS/lm-T0.json), [lm-T2.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS/lm-T2.json), [measure-T1.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS/measure-T1.json), [measure-T3.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS/measure-T3.json). BASE checks used the pinned archive through `--root`; see [lm-base.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS/lm-base.json) and [lm-all-base.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS/lm-all-base.json).

Protected world-position/material/normal signatures at1mm:6232 T1 and11082 T3 triangles retained, zero missing. Block-roof triangles330/370 retained, roof drift0m. Exact old/new duplicate triangles=0 and positive-area old/new coplanar overlaps=0 after removing47 overlapping pier-return pairs. Both side-gate leaves are the enumerated exception: existing hinges retained, opened by1.48rad with a2.75m leaf top; main gate positions/signs/roofs remain unchanged. [ownership.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS/ownership.json), [street-signature.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS/street-signature.json) and [capture-source.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS/capture-source.json) contain the inventory and proof.

One pole at SITE(-241.235,246.688),11m, interaction r=.4; one clock, one yard, two row beds, one square corner bed, two front planters and one rear shed. Eight actual installed plants, zero filtered/relocated/duplicate plants,28 installed support surfaces. Worker-packet, JSON-cache-packet and fallback installation execute the production installer and yield identical counts. Native worker import fails identically on BASE/final and takes the existing fallback; real worker/IDB-hit coverage is unverified and is not claimed as a pass.

Capsule tests sample every.25m with required obstacle clearance.45m; minimum measured clearance is.50m. Door openings1.4m, veranda clear width1.93m. Maximum support rise.17m, with no unsupported stair gap. Both main gates, d1, centre, two verandas, side gate, rear and stair landing are connected; negative wall/bed crossings are blocked. Layout/collision/plants/support hashes match T0..T3. [trace.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS/trace.json) finds no student/alumni role spawn in the picker/install/main trace; entry anchors and routes are verified instead. The main-entry inner anchors are outside the rectangular yard and connect to its centre; they are not claimed as role spawns.

Live optional NQ-on T1/T3: five active prop colliders, all eight activity kinds, zero blocked route samples, original flag cloth hidden; see [nq-enabled.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS/nq-enabled.json). The fixed night W-input stair walk and current NQ-off captures are in [native.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS/native.json). No changes to SITE or NQ content were needed.

## C1–C10 and A1

[facts.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS/facts.json) maps every owner row to thresholds, production plan values, emitted-buffer measurements, installed trees/surfaces, photo names, test and shot evidence. Numeric minima pass where asserted; complete C-row acceptance fails with the visual audit. C4/C5 survey fidelity, C6 clock framing, C8 rear composition, C9 cream/enclosure and C10 classroom enclosure are not certified by a green feature-count test.

`D240 node --import ./tests/net/register.mjs --test tests/nqcampus_geometry.test.mjs tests/nqcampus_access.test.mjs`: exit0, seven parent gates/30 leaf checks, zero skips. Plain `node --test` also exits0. SAME tests with `TEST_TARGET_ROOT=E/base-tree`: exit1,0/7 parent gates, missing campus/yard/clock/drum/access assertions, zero setup/import errors. Duplicate emitted pole, removed planter and blocked veranda mutations are rejected and logged as `NQCAMPUS_MUTATION`. [a1-final.log](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS/a1-final.log), [a1-plain.log](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS/a1-plain.log), [a1-base.log](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS/a1-base.log).

C10: T3 has four desk/bench places, one green board and one static fan,250 furniture triangles, zero added calls. T1 furniture is deferred because total with it would be9178>9000 (178 excess); only furniture is deferred and C9 remains present. T3 room/ceiling enclosure is visually inadequate; this optional feature is not waived by its low triangle count.

## A3 regression selection

Final manifest: `full=false`,678/1808 selected, ten changed files. The continuation was stopped via the recorded PID, unchanged parent, session group, cwd and start-time checks in continuation-stop.json; no process was selected by name or port. Selected file set matches the original manifest. All selector/manifest commands requested D5400 and later invocations were clamped by the overall job deadline; the run requested D5400 and waited1s for Mac slot5/6. [test-select-final-manifest.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS/test-select-final-manifest.json), [selector-coverage.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS/selector-coverage.json).

Actual selector line:

```text
TEST_SELECT_INFO base=4c7460a296cdc080041a2ef8400ea7c9326e6a21 changed=6 selected=678/1808 full=no graph_ms=1525 parsed=5209 reparsed=5209
```

Final manifest line:

```text
TEST_SELECT_INFO base=4c7460a296cdc080041a2ef8400ea7c9326e6a21 changed=10 selected=678/1808 full=no graph_ms=1697 parsed=5210 reparsed=5210
```

Selected-manifest continuation (same planRuns/runTests implementation, per-file timeout120s, Mac slot5/6): `INCOMPLETE: stopped our verified process group near176 minutes to close the job; v2/pages/other batches completed, server batch remained.`. See [continuation-coverage.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS/continuation-coverage.json) and [test-select-continuation.log](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS/test-select-continuation.log). It excludes only the reproduced I1e hang and supplied Darwin quarantine; the original invocation remains incomplete.

Terminal `TEST_SELECT pass=...` line from the original invocation: NOT EMITTED — original --run timed out after90min in tests/v2/i1e_activation.test.mjs; exit124, run INCOMPLETE.

Root/net portion reported1695 tests:1678 pass,11 fail,6 skips. Two NX142 total pins were corrected minimally and now2/2 pass. The NQFLAGFIX total pin was also updated under the same exception; all7 focused tests pass in nqflagfix-final.log. The other nine failing assertions reproduce on the pinned BASE: `a10_lm_night`, both `gfx_xb2c_health_world_t1/t3`, `gfx_xb5bsl_slices`, four `nx86_mackit_negative_fixture` assertions, and `world1_ridge_dragons`. The continuation also found NX07/NX75/NX76 supervisor failures; the two NX07 and twelve NX75/NX76 assertions reproduce on BASE, see [base-env-nx07.log](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS/base-env-nx07.log) and [base-env-nx75-nx76.log](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS/base-env-nx75-nx76.log). Page-build findings/guards and the recovery-run NX83 timeout are separately replayed in base-env-pages.log and base-env-nx83.log; the page/NX83 replays did not complete within their guards and remain unclassified rather than being called base/env. No page/tool assertion was changed. The I1e detached-grandchild fixture also reproduces the `/proc` failure and hang on BASE (own replay timeout600s). [base-a10.log](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS/base-a10.log), [base-env-root.log](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS/base-env-root.log), [base-env-i1e.log](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS/base-env-i1e.log). These are base/env, not the reason for this deliverable's visual/performance NO-GO.

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is the supplied macOS `/proc` quarantine; Linux laptop CI reruns it. Existing selected browser tests were run headless as selected. No full suite was run.

Required explicit regression list:87 tests,86 pass, one `a10_lm_night` base/env snapshot failure. This includes release guards, night/budget, page release/policy, schoolpack drift and NQ role tests. [required-regressions.log](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS/required-regressions.log). No inherited assertions were weakened. [nx142-final.log](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS/nx142-final.log) records the corrected pin checks.

## A4 fixed-camera review and palette

1600x1200,DPR1,FOV55,daylight10:00/clear. All prescribed world eye/target coordinates were calibrated once and kept identical for BASE/final. [cameras.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS/cameras.json). BASE/final T1/T3 PNGs are under E/A4; private redacted reference/BASE/final sheets under E/sheets. T1 N049/N050 final furniture shots are omitted only for measured C10 deferral. Original JPEGs remain private and never enter game textures or commits. The seven explicit cleaned inputs are labelled **AI-cleaned (small details may differ)** and used only for layout; original photographs/owner facts govern colours/metres. [README.md](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS/README.md) records consent and handling.

Scores below are proportions/detail/palette/ground, each /5. Required total>=16 and every category>=3. Four reliable structural ties within5% of the image diagonal were not established for any row. N037's measured clock/gable/eave candidates miss by roughly10–12% of the diagonal; the pole foot alone is close. No C-feature is waived by the score.

| Photo | T1 P/D/Pa/G total | T3 P/D/Pa/G total | Verdict |
|---|---|---|---|
| N037 | 2/2/2/2 = 8 | 2/3/2/2 = 9 | FAIL |
| N041 | 1/2/2/2 = 7 | 1/3/2/2 = 8 | FAIL |
| N042 | 2/2/2/2 = 8 | 2/3/2/2 = 9 | FAIL |
| N065 | 1/2/2/2 = 7 | 1/2/2/2 = 7 | FAIL |
| N083 | 1/2/2/2 = 7 | 1/2/2/2 = 7 | FAIL |
| N124 | 1/2/2/2 = 7 | 1/3/2/2 = 8 | FAIL |
| N043 | 2/2/2/2 = 8 | 2/3/2/2 = 9 | FAIL |
| N049 | deferred | 2/2/2/2 = 8 | FAIL |
| N050 | deferred | 2/2/2/2 = 8 | FAIL |
| N081 | 2/3/2/2 = 9 | 2/3/2/2 = 9 | FAIL |
| N086 | 1/2/2/2 = 7 | 1/3/2/2 = 8 | FAIL |
| N087 | 2/2/2/2 = 8 | 2/3/2/2 = 9 | FAIL |
| N135 | 3/3/2/3 = 11 | 3/3/2/3 = 11 | FAIL |

[visual-scores.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS/visual-scores.json) records mismatches. Main defects: tall clock storeys and missing N041 clock framing, planter-row orientation in N065, wrong rear composition in N083, and one-sided legacy street shutters visible through classroom/stair openings. The classroom furniture exists but its enclosure and fan mounting do not match the reference.

Three original unoccluded candidate patches per class are logged with xy/RGB/Lab, with one fixed N041 white-trim luminance normalization and no per-class colour fitting. Cross-photo illumination remains an uncertainty. Required median deltaE76<=15:

| Tier/class | Median deltaE76 | Verdict |
|---|---:|---|
| T1 ochre | 18.31 | FAIL |
| T1 trim | 4.24 | PASS |
| T1 green | 15.86 | FAIL |
| T1 roof | 29.10 | FAIL |
| T1 curb | 34.46 | FAIL |
| T1 cream | 35.70 | FAIL |
| T1 ground | 31.23 | FAIL |
| T3 ochre | 26.64 | FAIL |
| T3 trim | 2.51 | PASS |
| T3 green | 10.68 | PASS |
| T3 roof | 29.82 | FAIL |
| T3 curb | 45.54 | FAIL |
| T3 cream | 36.72 | FAIL |
| T3 ground | 31.51 | FAIL |

[palette-original.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS/palette-original.json), [palette-final.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS/palette-final.json). Owner-only drum/tread/wood/board HSL ranges are asserted from emitted flat-buffer colours, independently of cleaned-image pixels. Existing missing local assets cause HTTP404/asset console errors on both BASE/final; native worker blob import also falls back on both. No new page/shader exception was observed, but the requested zero-error boot gate is not green. Diagnostic evidence is in [diag.log](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS/diag.log) and [diag-retry.log](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS/diag-retry.log).

## A5 real Metal performance

Every run records `__hp.tier` and `__hp.gpu`: ANGLE Metal Renderer,Apple M5 Ultra. One Apple GPU lease, preinstalled Chrome, no SwiftShader/D3D11 claims. Same viewport,DPR,scene,clear weather,daytime,actor seed14112026 and yard/street bins. Each sample warms10s and samples30s (15s/bin); three BASE noise samples and six interleaved pairs/tier. At noise>5%, the harness repeats that tier once. Threshold: `min(.05*BASE,max(.02*BASE,2*BASE_MAD))`. Current-source run complete: **True**. [native.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS/native.json), [native.log](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS/native.log).

| Tier/bin/metric | BASE ms | Final ms | Allowed delta ms | BASE noise | Verdict |
|---|---:|---:|---:|---:|---|
| T1 yard cpu p50 | 2.700 | 2.500 | 0.054 | 0.00% | PASS |
| T1 yard cpu p95 | 4.300 | 3.950 | 0.086 | 0.00% | PASS |
| T1 yard renderCPU p50 | 2.100 | 1.900 | 0.042 | 0.00% | PASS |
| T1 yard renderCPU p95 | 3.300 | 3.100 | 0.066 | 0.00% | PASS |
| T1 street cpu p50 | 2.400 | 2.200 | 0.048 | 0.00% | PASS |
| T1 street cpu p95 | 3.850 | 3.900 | 0.192 | 2.70% | PASS |
| T1 street renderCPU p50 | 1.700 | 1.600 | 0.034 | 0.00% | PASS |
| T1 street renderCPU p95 | 2.750 | 2.850 | 0.138 | 7.69% | FAIL |
| T3 yard cpu p50 | 3.050 | 3.000 | 0.061 | 0.00% | PASS |
| T3 yard cpu p95 | 3.400 | 3.350 | 0.068 | 0.00% | PASS |
| T3 yard renderCPU p50 | 2.150 | 2.200 | 0.043 | 0.00% | FAIL |
| T3 yard renderCPU p95 | 2.500 | 2.500 | 0.050 | 0.00% | PASS |
| T3 street cpu p50 | 2.650 | 2.600 | 0.053 | 0.00% | PASS |
| T3 street cpu p95 | 3.050 | 2.950 | 0.061 | 0.00% | PASS |
| T3 street renderCPU p50 | 1.750 | 1.800 | 0.035 | 0.00% | FAIL |
| T3 street renderCPU p95 | 2.050 | 2.050 | 0.041 | 0.00% | PASS |

| Tier/bin | BASE/final calls | BASE/final scene triangles | BASE/final textures | Final >100ms stalls |
|---|---:|---:|---:|---:|
| T1 yard, attempt1 | 405/405 | 1028893/1031849 | 259/259 | 0 |
| T1 street, attempt1 | 281/281 | 907383/910339 | 259/259 | 0 |
| T3 yard, attempt0 | 358/358 | 1958521/1966224 | 273/273 | 0 |
| T3 street, attempt0 | 254/254 | 1678320/1686023 | 273/273 | 0 |

Whole-scene calls include installed vegetation. Source-freeze hashes match: **True**. Initial diagnostic hit our nested browser-child lease; the capture harness now closes its browser/releases its lease before starting `D240 node tools/diag.mjs --port <owned-ephemeral-port>`. Diagnostic retry reported real Metal and only inherited missing-asset console errors. The corrected-source rerun exceeded the35-minute GPU phase allocation; the overall180-minute deadline remains binding. No foreign process was signalled; deadline wrappers only stop their own spawned session groups. The native harness closes its own browser and ephemeral servers in `finally`.

## Test oracles updated

`tests/nx142_lm_budget.test.mjs:90`:

```js
// before
assert.equal(total,tier===3?296771:128716);
// after
assert.equal(total,tier===3?297354:128694); // NQCAMPUS C1-C10: inward replacement; original hard caps retained.
```

Retained: All per-module/total caps, flame ledger, candidate delta and golden-frustum assertions.

`tests/nq/nqflagfix.test.mjs:56`:

```js
// before
assert.equal(row.calls,6);assert.equal(row.tris,tier===1?8950:15583);
// after
assert.equal(row.calls,6);assert.equal(row.tris,tier===1?8928:16166); // NQCAMPUS C1-C10 replacement; cloth/pole/call assertions retained.
```

Retained: All exact24 cloth triangles,12 pole triangles,red/yellow counts,neutral preceding pole,one cloth tail and6-call assertions.

Decision: mandated NQCAMPUS C1–C10 inward replacement plus the owner/orchestrator **MAC HOST RULES — TEST ORACLES OUTSIDE WRITE_SET (2026-11-14)**. Only old expected total literals/comments change; all caps, cloth/pole/call invariants and unrelated assertions remain. See [test-oracles.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS/test-oracles.json).

## Incidental

No census/registry/fixture incidental edits. Both outside-WRITE_SET oracles are explicitly listed above. Private evidence and base archive remain under E and are not committed. Final diff/status/brand checks are in [self_review.md](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS/self_review.md), [diff-stat.txt](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS/diff-stat.txt), [brand.log](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS/brand.log); command exits are in [commands.jsonl](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUS/commands.jsonl).

## NQCAMPUS (2026-11-14)

Treat the inward photo elevation and retained outward envelope as separate survey surfaces before choosing storey heights. Counts and merged calls can pass while an inherited tall roof and one-sided room shells still fail the fixed camera. Install real plants and optional NQ props before freezing routes, preserve downstream buffer-order contracts, and check coplanar area overlap in addition to exact duplicate triangles. KNOWLEDGE.md remains read-only for NQOE.

STATUS: NO-GO: architectural/palette/tie-point fidelity and installed T1 whole-school budget fail; performance acceptance is not green; selected regression run incomplete on a reproduced base/env fixture.
