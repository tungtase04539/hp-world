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

# Fix round F — NQCAMPUSF (2026-11-14)

**NO-GO: photo architecture and per-row structural correspondence remain below acceptance.** Installed T1 is now 8950/9000 triangles with classroom furniture restored; all-module T3 is 296242/300000, 529 below the pinned BASE. All seven measured palette classes pass in both tiers. This fix round improves the reviewed defects but does not certify the remaining fixed-camera composition. Historical sections above describe the original job; this section contains the final F evidence.

## Preconditions and scope

Pinned BASE: `8f2a989c1b618695685b94a1c1a5320251f414dc`. Current branch: `mac/NQCAMPUSF`. E: `/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF`. Merge: `c60f2d973077a1581083e2828ab1247aa10cec79`. The requested `git merge --no-ff fix/NQCAMPUS` returned already up to date: this local ref was still at `4c7460a296cdc080041a2ef8400ea7c9326e6a21`. The reviewed NQCAMPUS deliverable was available at `mac/NQCAMPUS`, `a0e2e55f42a1ca4a21777bfa86acd1f4bc2461d8`; it was merged with `--no-ff` into this job's branch. There were no conflicts; both the pinned base and reviewed work are retained. No stale `noibo` diff was used and no other branch was committed to or updated.

Read CLAUDE.md, relevant KNOWLEDGE sections and the supplied original NQCAMPUS.md. APPROACH_NQCAMPUS.md was absent from the checkout/attachments; the original contract plus the explicit F wall-clock-performance override was used. Frozen cameras are byte-identical to the original job, SHA256 `6d2583746ec533a3bb95bcb2ed85f4b9376c4dc1a87299ad47af04f8295b63a0`. No js/nq, registry, index, KNOWLEDGE, content, shared kits, assets or server production changes. Activities tabs, Board host API v1 and fishing/kite hold split remain intact. [scope.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/scope.json) lists ten allowed/excepted paths and zero untracked files. The original pre-edit sibling-census timing miss remains historical; F does not claim a fresh scheduler census. No incidental fixture/count edits.

No child agents, installs, network fetches, push, deploy or server restart. Loopback QA servers bind port 0 and close in `finally`. Real GPU work uses the shared gpulock lease and ANGLE Metal on Apple M5 Ultra. Elapsed at report generation: 126.3 minutes of 180.

## Findings and measured results

F1: T1 plants use an existing cheaper kit variant with the same eight positions, heights and radii. T1 arches, brackets and decorative bands are thinner; the original roof/parapet/coping geometry remains. Classroom furniture is restored at both tiers, including downward-facing fan blades and N049/N050 T1 captures. Combined installed T1 falls by 2954 triangles versus the reviewed 11904. F11 A1, nx142 and nqflagfix were rerun after the merge and final changes.

F2: the inward clock elevation is two storeys, top 7.7 m, clock centre 8.45 m, with a lower gable. N037 now has four measured structural ties within 1.51% of the image diagonal. Two raised long-axis beds now read in N065, with soil/green fill and ochre top rings. **Partial:** the retained high roof/setback third-storey wall, rear layout and interior enclosure still differ, as scored below. The complete C4 two-storey mass requirement remains unfulfilled despite the local two-floor elevation. No camera was adjusted to conceal this.

F3/F7: roof red is darker and less saturated than the original reviewed rendering; ochre/curb, warmer cream and cooler grey ground were re-derived from original patches. White-trim exposure normalization is retained. Tile motifs use a deterministic avalanche hash, varied local rotation/offset and lower stripe contrast. Veranda piers use the existing white stucco trim; curbs have a separate ochre class.

F4/F5: short angled clock braces remain below the eave. Wall panels close to the stair pier/backing; doors and shutters have 0.1 m recessed reveals and frames. The one-sided legacy faces are absent from the replaced opening panels. N043 no longer shows the reviewed slit beside its shutter.

F6/F8: the shed clears the actual rear arcade by approximately 3.41 m, has 0.14 m posts on 0.30 m bases, a back rail/plinth and a visible underside. Rear wall plinth/dado and separate grey paving are present. Beds are 0.4 m high with upward-facing ochre lip triangles; each 5.5 m row holds three installed trees. F9 regressions/base replays and 404 classification are below. F10 adds phone 390x844/DPR3 and 21:00 frames for N037/N043/N065.

| Tier | School buffers | Actual installed plants | Whole school | Whole-school cap | Calls | All-module total / cap |
|---|---:|---:|---:|---:|---:|---:|
| T1 | 7798 | 1152 | 8950 | 9000 | 6 | 127564 / 130000 |
| T3 | 15054 | 7132 | 22186 | 25000 | 6 | 296242 / 300000 |

T0 school 7798 + plants 1152 = 8950; T2 school 15005 + plants 7132 = 22137. T3 all-module margin 3758; T1 margin 2436. T3 net does not grow against pinned BASE 296771. HVT remains separate 58326/five calls. Invalid vertices/indices/normals=0. Both vegetation-specific caps also pass. [lm-all.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/lm-all.json), [lm-thptnq.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/lm-thptnq.json), [lm-T0.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/lm-T0.json), [lm-T2.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/lm-T2.json), [geometry-audit-T1.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/geometry-audit-T1.json), [geometry-audit-T3.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/geometry-audit-T3.json).

Eight trees survive the actual installer, with no filtered/relocated/duplicate plants. Twenty-eight support surfaces; maximum support rise 0.16 m. Route samples every 0.25 m retain minimum clearance 0.50 m; doors 1.4 m and veranda clear width 1.93 m. Layout/collision/physical plant dimensions/support hashes match T0..T3. Worker-packet, JSON-cache packet and fallback execute the production installer with equal counts. Actual browser worker blob import still falls back on BASE/final; a live worker/IDB-hit is unverified and is not claimed.

Current-source NQ-on smoke passes both tiers: zero blocked samples with five optional prop colliders, all eight activity kinds, original cloth hidden. [nq-enabled.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/nq-enabled.json). NQ-off live night W-input walks rise 2.0 m and finish 0.297m/0.255m from the landing in T1/T3. An earlier fixed 1.8 s input attempt stopped short under shared-host timing; the harness now holds W until the unchanged arrival/rise condition, with 15 s timeout and guaranteed key release. Final capture passes; no walk assertion was relaxed. [native.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/native.json).

Protected roof positions: 330/370 triangles retained, roof drift 0 m at 1 mm quantization. T3 protected geometry missing 0. T1 protected geometric signatures differ on 1320 triangles because F1 explicitly calls for lower-tier decor/bracket reduction; F3 changes roof colours at both tiers. Raw material/normal/colour signatures report these differences rather than claiming full equality. Duplicate old/new triangles 0 and positive-area old/new coplanar overlap pairs 0. Side leaves retain the enumerated opened-hinge exception. [street-signature.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/street-signature.json). [facts.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/facts.json) maps all C1–C10 thresholds, features, tests and frames; numerical feature minima do not certify their visual acceptance.

## A1 and focused tests

`timeout 240 node --import ./tests/net/register.mjs --test tests/nqcampus_geometry.test.mjs tests/nqcampus_access.test.mjs tests/nx142_lm_budget.test.mjs tests/nq/nqflagfix.test.mjs`: exit 0, 16/16 parent tests. Plain Node for A1+nqflagfix: exit 0, 14/14. A1 comprises seven parent gates, 34 child checks plus cross-tier layout comparison. BASE target on the pinned tree: exit 1, 0/7, assertions for missing campus/clock/drum/access and zero import/setup errors. Duplicate-pole, removed-planter and veranda-blocker mutations are rejected. These checks cover local emitted features and access; they do not certify the complete C4 mass.

[final-focused-preload.log](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/final-focused-preload.log), [final-focused-plain.log](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/final-focused-plain.log), [a1-final-base.log](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/a1-final-base.log). New tests self-load register as their first statement and import repo modules dynamically. All seven selected tests/nq files also pass with preload: 100/100; they ran plainly in the selector's other group. The explicit nq18_role case passes plain 20/20 and with preload in the required regression list. [nq-selected-preload.log](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/nq-selected-preload.log), [nq18-role-plain.log](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/nq18-role-plain.log).

## A3 serial selector and BASE classification

No full suite. Every selector invocation has timeout 5400 s. The original --run used `--no-cache --serial E/serial.json --concurrency 1 --test-timeout 180000`; Mac slot wait 1 ms, slot 2/6. Browser tests selected by the regression selector ran headless. Actual original line:

```text
TEST_SELECT_INFO base=8f2a989c1b618695685b94a1c1a5320251f414dc changed=10 selected=680/1811 full=no graph_ms=1632 parsed=5218 reparsed=5218
```

The original invocation reached its 90-minute timeout in `server/test/nx111_social.test.js`, exit 124, and did **not** emit a terminal TEST_SELECT summary. Root 183, v2 172, pages 17 and other 65 files had finished, together with the 130 preceding server files. The interrupted file plus 111 unexecuted selected server files were resumed using the selector's same `planRuns/runTests`, serial options and Mac slot (continuation wait 57 ms, slot 2/6). Completed selected-file union=679, with one supplied Darwin quarantine; no missing files. Final/initial selected manifests are equal. This is a continuation of selected coverage, not a claim that the original invocation exited successfully. Actual continuation line:

```text
TEST_SELECT pass=1186 fail=2 files=112 ms=1179073 skip=3
```

[test-select-run.log](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/test-select-run.log), [test-select-continuation.log](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/test-select-continuation.log), [test-select-final-manifest.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/test-select-final-manifest.json), [selector-coverage.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/selector-coverage.json). `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` is base/env; Linux CI reruns it. SELECTOR_FULL_SKIPPED is not applicable: full=false.

| Candidate failures | Pinned BASE replay and classification |
|---|---|
| a10_lm_night helper snapshot | Same spire/roseWindow hashes; base/env, [base-a10.log](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/base-a10.log) |
| gfx_xb2c_health_world T1/T3, gfx_xb5bsl_slices, nx86 four assertions, world1_ridge_dragons | Same eight assertions on BASE; base/env, [base-root-failures.log](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/base-root-failures.log) |
| NX142 two old expected totals during implementation | Genuine candidate pin failures; minimally updated and final focused2/2 pass |
| I1e detached-grandchild fixture | Same ENOENT `/proc` and hang on BASE; base/env, [base-i1e.log](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/base-i1e.log) |
| NX07 two, NX75 four, NX76 eight | Same Linux supervisor/readable-/proc failures on BASE; base/env, [base-v2-failures.log](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/base-v2-failures.log) |
| Three page-build/deploy-guard assertions | Same source-context/missing `docs/gfx/sampler_budget.json` findings on BASE; base/env, [base-pages-nx83.log](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/base-pages-nx83.log) |
| I1a durable restart, I1e internal child check | Same `/work` and `/proc/self/task` ENOENT on BASE; base/env, [base-server-failures.log](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/base-server-failures.log) |
| NX140 injected throw and clean seeded sequence | Same fault-control assertion and child-rss-ceiling on BASE; base/env, [base-nx140.log](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/base-nx140.log) |

NX83 replay is now classified: all four parent tests pass on BASE, including its complete original consumer (102104ms). The required explicit regression list ran once:87 tests,86 pass, one inherited a10 snapshot failure. [required-regressions.log](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/required-regressions.log), [regression-classification.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/regression-classification.json). No assertion outside the two permitted pins was changed.

The Linux I1e fixture held the selector open. Its descendants were selected only through FD1/2 writers of this job's unique selector log and verified parent/start-time/cwd ancestry. Individual signals were limited to those owned descendants; proof and remaining-owned-PID checks are in [selector-ownership.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/selector-ownership.json), [selector-fixture-cleanup.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/selector-fixture-cleanup.json), [base-i1e-ownership.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/base-i1e-ownership.json). The original selector log has no remaining writer. No foreign process/port/temp file was targeted.

## A4 frozen-camera review

All13 prescribed views have BASE/final T1/T3 frames (52). Both T1 classroom views are restored. Private reference/BASE/final sheets remain under E/sheets; originals are not committed or used as textures. AI-cleaned inputs retain their label and do not determine colour/metre oracles. Phone uses T1 at390x844 DPR3, actual1170x2532; owner desktop frames use final T3,1600x1200 DPR1, FOV55, daylight10:00 or night21:00. Four desktop owner views by day/night plus three phone views by day/night=14 owner frames. [capture-source-final.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/capture-source-final.json) records68 frame hashes including two night input walks and matching production source hashes.

Scores are proportions/detail/palette/ground /5, honestly reviewed after the fixes. Required total>=16 and every category>=3. N037's four ties pass at1.51%,1.19%,0.08%,1.42% of the image diagonal; original manual landmark uncertainty8px. Other rows do not have four certified correspondences and are marked unverified. Per-row procedural causes are recorded; they are not used to manufacture a visual pass. [tie-points.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/tie-points.json), [visual-scores.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/visual-scores.json).

| Photo | T1 P/D/Pa/G total | T3 P/D/Pa/G total | Ties | Remaining cause |
|---|---|---|---|---|
| N037 | 2/3/4/3 = 12 | 2/3/4/3 = 12 | 4/4 | Clock and gable are now framed, with four measured ties; the retained tall north roof and setback third-storey wall dominate the photographed two-storey elevation. |
| N041 | 2/3/4/3 = 12 | 2/3/4/3 = 12 | unverified | Clock is in view and braces are below eave. The tall retained roof, setback storey, simpler white trim and planter/step framing differ. Four independent original correspondences are not certified. |
| N042 | 2/3/4/3 = 12 | 2/3/4/3 = 12 | unverified | Square raised corner bed and seven-metre tree exist. Coarse tree crown, open stair shell and retained taller wing do not reproduce the enclosed L-corner composition. |
| N065 | 3/3/4/3 = 13 | 3/3/4/3 = 13 | unverified | Two 0.4m ochre raised beds, soil/green fill and three trees each now read from the frozen eye. Their staggered short composition and generic crowns still differ from the long continuous planted row. |
| N083 | 2/3/4/3 = 12 | 2/3/4/3 = 12 | unverified | Shed clears the actual arcade by 3.41m, has thicker based posts, underside and back rail; wall has plinth/dado. Retained wing/boundary alignment and tree silhouette still differ from the photograph. |
| N124 | 2/3/4/3 = 12 | 2/3/4/3 = 12 | unverified | Open bays, green joinery and white piers are present; retained storey count, arch proportions and narrow columns differ from the reference wing. |
| N043 | 2/3/3/3 = 11 | 2/3/3/3 = 11 | unverified | Wall-panel slit is closed and green doors/shutters have recessed reveals and frames. The fixed eye sees an open veranda rather than the enclosed narrow corridor; pillar proportions and ceiling lighting differ. |
| N049 | 2/2/3/3 = 10 | 2/2/3/3 = 10 | unverified | Four cheap desk/bench places, green board, enclosed room and visible static fan are restored at both tiers. The room is too dark and its opening pattern, desk count and ceiling system remain simpler than the reference. |
| N050 | 2/2/3/3 = 10 | 2/2/3/3 = 10 | unverified | T1 shot is restored, with four places, board and fan. Enclosure lighting, furniture arrangement and external window framing remain a procedural approximation. |
| N081 | 2/3/3/3 = 11 | 2/3/3/3 = 11 | unverified | Supported red drum/stand is visible under a continuous stair shell. The large dark underside, open rear enclosure, support posts and rail silhouette differ from the photographed enclosed stairwell. |
| N086 | 2/2/3/3 = 10 | 2/2/3/3 = 10 | unverified | Red treads and supported drum are present and live stair input reaches the landing. Stair flights partially occlude the drum and their enclosure, landing turn and rail proportions remain inaccurate. |
| N087 | 2/3/3/3 = 11 | 2/3/3/3 = 11 | unverified | Two supported flights and repeated iron rail motifs exist; turn geometry and coarse open ironwork do not match the photographed enclosed stair return. |
| N135 | 3/3/4/3 = 13 | 3/3/4/3 = 13 | unverified | Original hinged side leaves are opened; arch, roof and walk passage survive. Portal/roof proportions and adjacent street frontage remain different. |

Primary owner frames: [N037](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/owner/N037-T3-desktop1600x1200-DPR1-day10.png), [N041](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/owner/N041-T3-desktop1600x1200-DPR1-day10.png), [N043](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/owner/N043_20261114_130855_aiclean-T3-desktop1600x1200-DPR1-day10.png), [N065](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/owner/N065-T3-desktop1600x1200-DPR1-day10.png). Night/phone companions are in the same owner directory and frame manifest.

## Palette-final

Three original unoccluded patches/class, 5x5 medians, sRGB-to-CIELAB and one fixed N041 white-trim linear-luminance ratio per tier. No per-class exposure fitting. Original ochre legacy candidate 1227,433 was foliage; the documented original wall replacements are 92,345 / 705,460 / 1030,565. Curb originals are 841,819 / 1054,861 / 1010,910. All other original coordinates are preserved and re-read as 5x5 medians. Candidate regions follow actual rendered surfaces (roof N065, cream corridor N043), with xy/RGB/Lab and normalization in JSON. Cross-photo illumination remains an uncertainty.

| Class | T1 median ΔE76 | T3 median ΔE76 | Gate <=15 |
|---|---:|---:|---|
| ochre | 9.56 | 6.81 | PASS |
| trim | 2.89 | 4.69 | PASS |
| green | 10.29 | 5.38 | PASS |
| roof | 10.65 | 13.68 | PASS |
| curb | 14.16 | 13.91 | PASS |
| cream | 11.80 | 9.65 | PASS |
| ground | 11.54 | 9.58 | PASS |

All classes pass; no palette exception is requested. [palette-original.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/palette-original.json) preserves legacy candidates; [palette-original-rechecked.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/palette-original-rechecked.json) documents corrections; [palette-final.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/palette-final.json) and [palette-patches.png](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/palette-patches.png) provide final patch evidence. The last pre-correction T3 roof median 15.69 was retained in palette-pre-roof-correction.json; the final source was recaptured after a small roof brightness correction. White trim remains the sole exposure reference.

## Deterministic rendering and boot

Wall-clock performance/noise is nonbinding per explicit F/APPROACH instruction, so the original noise/pair wall-clock gate was not repeated. Binding deterministic checks use 60 real rendered frames/bin with seed14112026, clear weather/day10, same GPU, tier, frozen camera and viewport. Calls<=BASE+2 and zero new >100ms stalls pass. Scene counts include installed plants. Whole-module caps are separately measured above.

| Tier/bin | BASE/final calls | BASE/final scene triangles | BASE/final textures | Final stalls |
|---|---:|---:|---:|---:|
| T1 yard | 403/404 | 1028012/1028012 | 258/259 | 0 |
| T1 street | 279/280 | 906518/906518 | 258/259 | 0 |
| T3 yard | 356/356 | 1957638/1964241 | 273/273 | 0 |
| T3 street | 252/252 | 1677453/1684056 | 273/273 | 0 |

[deterministic-final.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/deterministic-final.json), [native.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/native.json). T1 has one extra shared plant call and one extra texture; T3 call/texture counts are unchanged. Page and shader exceptions=0. Native worker fallback occurs on both versions. Diagnostic retry exits 1 solely on inherited missing-asset 404 console findings; it records real Metal. All 24 unique final 404 paths were requested against separate BASE/final loopback servers and return identical 404, including footstep/voice paths that only fired during the final walk. [diag-retry.log](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/diag-retry.log), [diag-retry.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/diag-retry.json), [boot404-base-replay.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/boot404-base-replay.json). This does not claim a zero-console-error boot. Inherited 404s and selected macOS failures are not the reason for F's NO-GO.

## Test oracles updated

Fix F explicit exception: “the pinned triangle literals in tests/nx142_lm_budget.test.mjs and tests/nq/nqflagfix.test.mjs may be re-pinned again after your triangle changes — minimal edit of expected totals only; caps and cloth invariants unchanged.” This supplements the owner/orchestrator 14/11 test-oracle rule. Only expected numerical totals changed in this fix; original comments remain.

- `tests/nx142_lm_budget.test.mjs:90`: reviewed `tier===3?297354:128694` → `tier===3?296242:127564` (pinned BASE was 296771/128716).
- `tests/nq/nqflagfix.test.mjs:56`: reviewed `tier===1?8928:16166` → `tier===1?7798:15054` (pinned BASE was 8950/15583).

Caps 130000/300000, module limits, six calls, 24 cloth triangles, 12 pole triangles, neutral preceding pole, one cloth tail, flame ledger and golden-frustum matrix remain asserted. Focused nx142 2/2 and nqflagfix 7/7 pass; nqflagfix also passes plain Node.

## Incidental and A6

No incidental census/registry/snapshot edits. Only the declared WRITE_SET and two expected-total exceptions changed. [self_review.md](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/self_review.md), [scope.json](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/scope.json), [diff-stat.txt](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/diff-stat.txt), [brand-final.log](/Users/macstudio/hp-world-work/jobs-out/NQCAMPUSF/brand-final.log). Source-freeze hashes match the final captures, NQ-on smoke and diagnostic. Final diff check/brand scan pass. All owned GPU/browser/loopback capture resources closed. Code is committed only on mac/NQCAMPUSF; commit provenance is recorded separately in E/commit.json to avoid self-referential report hashes.

## NQCAMPUS (2026-11-14) — lesson for KNOWLEDGE

Count the installed school plus actual vegetation before reserving optional furniture. Freeze cameras before A/B and use per-row structural correspondences to distinguish a correctly placed clock from a still-wrong building mass. Protect roof geometry separately from a mandated palette change, close every visible reveal/underside, and verify upward-facing curb/fan surfaces in emitted triangles. A real-input walkthrough should stop on arrival rather than assume wall-clock progress on a shared Mac. Keep inherited platform failures separate from unpassed visual work. KNOWLEDGE.md remains unchanged.

STATUS: NO-GO: architectural photo fidelity remains below 16/20 and four structural ties are unverified for 12 of 13 rows.
