# LTSTADFP2b — FP stand camera

LTSTADFP2b_DECIDED: REVERTED
MERGE_ADVICE: HOLD

The FP implementation was rejected. A drag that starts before sitting still changes the saved chase yaw during FP; an independent production-listener probe fails with -0.26 instead of 0. Exact decoded RGBA parity also fails in the captured outside-seat controls. The runtime and new regression test are exported to E and restored/removed from the delivery. This commit retains only three QA scripts and this report. It does not provide the requested camera feature.

## Pins, authorization and scope

- BASE: efcdc6b6ad5201ea861eec36a984c4438bb143a7; branch mac/LTSTADFP2b; native darwin/arm64.
- Start 2026-11-14T09:44:18.018Z; command deadline 2026-11-14T12:39:18.019Z. Long commands use E/deadline.mjs, capped to this deadline. Every selector command requests 5400 seconds; no full suite was run.
- Worktree /Users/macstudio/hp-world-work/macq/wt/LTSTADFP2b; evidence E=/Users/macstudio/hp-world-work/jobs-out/LTSTADFP2b. Read CLAUDE.md, relevant KNOWLEDGE.md, attached LTSTADb/LTSTADbFUF/LTSTADROOF specs/reports, rejected patch, live/static evidence, and ownership.json before edits. Input SHA256s and the source census are in preflight.json.
- Ownership audit: disjoint=true; accepted before edits. No old branch was merged. No queue/dependency/log/ownership file was edited.
- Setup first ran the attached n1_assets.sh against preinstalled local blobs. Four authorized N1 GLBs use asset pin 0120be106238e95d8db230ce960061a1defa15ec. No download, install, fetch, extraction, deploy, push, restart, paid API, child agent or credential access.
- Final WRITE_SET: tools/qa/ltstadfp/run.mjs, browser.mjs, static.mjs; docs/LTSTADFP2b_REPORT.md. Only three QA scripts. No incidental edits. No test oracles updated. KNOWLEDGE.md is read-only for this task; the lesson is below.

## A0 — baseline, contracts and frozen inputs

Pre-edit source contracts: 18/18 passed; see preflight.json for each REQUIRES/REQUIRES_NOT, attachment hash, scope census and input pin. Final checks separately recheck BASE and delivery. main.js, updateCamera, poseSeat, character, n1_character, gamehooks, input, stadium source, all geometry/material/descriptor builders and all other production sources remain byte-identical to BASE after withdrawal. Pre-edit stadium freeze and BASE/HEAD freezes preserve buffers, seat descriptors, slabs, terraces and material fields at T1/T3. Captured stadium object buffer/material hashes match for all eight initial FP views.

The collector uses a seeded RNG, fixed wall/performance clocks, asset warmup at dt=0 followed by production RAF at dt=1/30, fixed daytime/weather and traffic off. Own servers listen on port 0. One gpulock lease admits one headless native Metal browser, reporting ANGLE Metal Renderer: Apple M5 Ultra. Preliminary clock/timeout runs are archived and excluded from final comparisons. evidence-map.json documents promotion of a complete pinned BASE repeat to base, preserving original phase labels. Final collection exits are in native-final-exits.json. The console asset-load failure for missing local lechan.glb appears on BASE and HEAD; it was not suppressed or fetched.

TRAFFIC_GATE: UNCHANGED

Conservative closure: 1738 files; BASE/final SHA256 1a2cb68fd379df5371b21534d957910657d7cae4805566d93e05bd16d4116908. The closure covers traffic runtime/data/import dependencies, net loader/graph fixtures, trjam/cd10 QA, traffic_cd9_run.py and traffic_cpu_ab.mjs; preflight.json lists each hash. traffic-final.json and final-scope.json record comparison. Traffic k/12 bubbles/oracles/dormancy/body-swept/CPU gates: NOT RUN, not PASS. No traffic tuning or experiment.

## A1 — regression and rejected implementation

The exported test self-loads ./net/register.mjs as its first statement, then dynamically imports game modules. It calls the existing stand_seat.init, accepted interaction/pose, real extracted production updateCamera, pose/tick/camera/frame/rendered order and built W-top rows. An independent procedural-eye assertion is the BASE oracle.

| Check | Exit | Result / evidence |
|---|---:|---|
| BASE overlay, exact required test name | 1 | base-red.log: LTSTADFP2b eye distance 7.629969; tests=1, pass=0, fail=1, skip=0; no import/syntax/factory/timeout red |
| Candidate plain node --test | 0 | final-plain.log: tests=17, pass=17, fail=0, skipped=0 |
| Candidate preload plus existing seat/camera regressions | 0 | final-preload.log: tests=34, pass=34, fail=0, skipped=0 |
| Supplemental pre-seat pointer boundary, plain | 1 | pre-seat-drag-plain.log: saved chase yaw -0.26 !== 0 |
| Same boundary, preload | 1 | pre-seat-drag-preload.log: identical intended assertion |

The 17 initial tests cover all 14244 slots (W 5928, E 4294, NW 2020, SE 2002), exact accepted pose row.y+.42-.86 and unchanged yaw, private look bounds/sensitivity/invert, input translation priorities, near/projection/inverse restoration before chase including first TP evaluation, horizon/scene render order, secondary-camera isolation, hard exits and suspension, late rigs/rows/outfits, other contexts/seats, pre-hidden visibility and 20 init/dispose cycles. These passes do not override the additional failing boundary case. The external probe uses verbatim production pointer listeners: pointerdown before accepted sit, then a 50px move while camera near=.08 and the local skin is hidden. It establishes a real no-look-leak failure; no runtime fix was made after the bounded implementation window.

The candidate computes the posed eye from the actual Head bone, correcting inherited world scale for a metric 150 mm upward / 80 mm forward offset from its skull-base pivot; N1 armature uses centimetres under .01 scale. The procedural neck/head offset is documented in the candidate. The anatomical oracle CPU-skins actual Head-weighted face-band vertices and the Head-to-head_end segment independently of the factory. Errors: male full .079895558 m, male lite .080991352 m, female full .049785242 m, female lite .048370843 m, procedural approximately .018 m, all <=.10 m. No chase +2.2 target shift was used. The merged local skin required hiding the whole local group; child/bone visibility and shared/remote/world resources were not edited.

Candidate Provides (present only in exported patch): createStandFirstPerson export, stand_seat integration, named LTSTADFP2b regression. Final Provides: NOT PRODUCED after mandated withdrawal. Never infer feature completion from retained QA.

Candidate patch SHA256: d46f1e54a8c0968bcde6ecd20db21d538a4d1838634453c38b0073808cd5f0f2.

- js/ui/stand_seat.js: c3077cdeec1dd027f2b0f62439d2ce97ca5cb69cb3534faee50b791c0627e69b
- js/ui/stand_first_person.js: 62c71fa3af589bd796679dfed1316044af6b44f4b802387f8c6604a98803458c
- tests/ltstadfp_camera.test.mjs: 5b857d43bcbab6c025e6c79d9c1e5d4da9ae866292acaf79cb8f198cbbd0ab29

Supplemental probe SHA256: ad1d272780b6197eb06e06878bf05bb86c43b9530ae5179ee59f996dba623bc1. Exported sources/tests and patch are under E/candidate and E/candidate.patch; rejection.json records final disposition and hashes. SHA256SUMS and export-proof.json verify the exported files; git apply --check rejected-candidate.patch exits0 on the restored BASE runtime.

## A2/A3 — native views and visibility

All eight initial FP views used real gate teleport (626.5,739.7), walk/climb/sit interaction and production auto aim. No QA camera/pose/FOV writes. PC 1920x1080/DPR1 and phone 390x844/DPR3, touch/mobile UA; phone PNG 1170x2532. W-centre row153/slot0; W-column row155/slot17 at 2.438161 m from its column. Row/slot inference uses unique frozen seat descriptors. Native initial eye y=14.753261330 at row.y=13.6; near=.08 during pre-render and actual scene render, restored=.3 after rendered. FOV/aspect/far remain unchanged.

| View | Row/slot | Clear/potential | Pitch fraction | Aim | Nearest stadium surface | PNG SHA256 |
|---|---|---:|---:|---:|---:|---|
| T1 pc W-top-centre | 153/0 | 368/368 | 15.972222% | 0° | 1.153261 m | 8abae12a0f671546967226d5517991b6427386469e8a7dcfb8fd1fc93e5c355b |
| T1 pc W-top-column | 155/17 | 212/212 | 9.201389% | 0° | 1.153261 m | d8dd9139b06d7d54280a93b919c936fca01f04c5df60b9b7dcdc3eb6c20a8740 |
| T1 phone W-top-centre | 153/0 | 448/448 | 19.444444% | 0° | 1.153261 m | e3b80f4fecf49e0d5dc5714e84f500c383f2ac7c4dae57170d739f5163ab68f8 |
| T1 phone W-top-column | 155/17 | 342/342 | 14.843750% | 0° | 1.153261 m | 10eb20dfda7678699c2e35b67e8e26e156f17da89ae91aa4499607cc1b6a5e17 |
| T3 pc W-top-centre | 153/0 | 368/368 | 15.972222% | 0° | 0.758368 m | 82d710ebb7b4a9d3089d9db268bd4e79527071220b856c1d4df97e47bfb60471 |
| T3 pc W-top-column | 155/17 | 212/212 | 9.201389% | 0° | 0.723883 m | c13a9171f375f1b392f8c7edaf9d9e01f3ac1ef7ebfdc619898e497c12ee9e51 |
| T3 phone W-top-centre | 153/0 | 448/448 | 19.444444% | 0° | 0.758368 m | 14f3f7bdd0a68a46b59a9aae2002cab295ab4243682663b9c9a59272c4f69aad |
| T3 phone W-top-column | 155/17 | 342/342 | 14.843750% | 0° | 0.723883 m | 6264ce358fa74e73831926fc91d28c2f54b6a12c509b4354c775cbd040dfa7b6 |

Sampler: exactly 64x36 NDC cell-centre rays (2304), THREE.Raycaster far=1000 against actual stadium meshes plus local avatar; s=(2-origin.y)/dir.y; potential requires 0<s<1000 and point inside way242712123 game_xz; clear requires no hit before s-.001. Only production-hidden self hits are ignored. Full raw sorted hit stacks, matrices, source/geometry/material hashes, actual render-near samples and PNGs are retained in base/, base-repeat/, head/. Same sampler/classifier is used for BASE and HEAD. For the frozen pose, Float64 memoization of original SkinnedMesh.getVertexPosition values leaves original objects/geometry/materials and THREE.Raycaster unchanged; five full uncached/cached stack comparisons pass, then getters are restored. Hidden-self cross-checks pass in all eight views. No stadium blocker omission, pixel substitute, fade or ablation.

A3 numerical initial-view rule passes 8/8: clear/potential=1, aim=0 degrees, pitchFrac .092014–.194444 >=.05; the superseded .20 criterion is not applied. A conservative enclosing near-plane swept sphere is clear for all orientations: radius .123595 m PC / .094810 m phone versus minimum stadium distance .723883 m or greater. The explicitly requested look grid was NOT RUN. Initial numerical A3 success is partial evidence, not full acceptance.

Native C and touch button TP/FP, stand/re-sit, E rows, look extremes and vi/en labels/hit bounds were captured. Buttons measure >=48 CSS px; destination label and aria-pressed semantics match the candidate tests. Contrast day15.709742/night14.156459 >=4.5. Visual review is in visual-review.md; inspected views show no local head/hair or near clipping wedge, and unchanged roof bands. The 21:00 pitch is patterned and dark; no new lighting claim. Native T0/T2, NW/SE smoke and full zero-JS-error acceptance are incomplete: local missing asset errors remain (also BASE). No owner visual approval claimed.

## A4 — exact outside-seat parity failed

Each row below compares decoded RGBA bytes, with PNG/RGBA hashes in compare.json. All 16 captured BASE/HEAD pre-state/camera/projection objects match exactly, but nonzero RGBA differences fail acceptance. BASE/BASE phone controls are also not uniformly exact; no noise waiver or causal attribution is used. T3 PC BASE/BASE is exact at all four points, while three BASE/HEAD captures differ.

| Profile | Control | BASE/BASE differing bytes | BASE/HEAD differing bytes | Captured state equal |
|---|---|---:|---:|---|
| T1 pc | street | 0 | 0 | true |
| T1 pc | W-column-standing | 0 | 0 | true |
| T1 pc | W-mid-standing | 0 | 0 | true |
| T1 pc | pitch-to-W | 0 | 0 | true |
| T1 phone | street | 14057 | 0 | true |
| T1 phone | W-column-standing | 943 | 0 | true |
| T1 phone | W-mid-standing | 963 | 968 | true |
| T1 phone | pitch-to-W | 0 | 0 | true |
| T3 pc | street | 0 | 0 | true |
| T3 pc | W-column-standing | 0 | 680 | true |
| T3 pc | W-mid-standing | 0 | 6037 | true |
| T3 pc | pitch-to-W | 0 | 5081 | true |
| T3 phone | street | 13803 | 13803 | true |
| T3 phone | W-column-standing | 0 | 1596 | true |
| T3 phone | W-mid-standing | 865 | 3453 | true |
| T3 phone | pitch-to-W | 0 | 26018 | true |

Seated TP captured chase state matches BASE 4/4 after 30 frames. The recorded pre-state is a subset; complete pState/input byte serialization was NOT RUN. The native FIRST-return-frame pixel test was NOT RUN; Node first-evaluation near/avatar/projection tests passed. RB boom, full exterior, bench/chess, moto, drone and lmproc-off native controls were NOT RUN after rejection. Their absence is not excused by the passing subset.

## A5 — performance and resource limits

NOT RUN as a complete acceptance gate. Raw 120-warmup/600-RAF-step diagnostic samples exist with p50 and p95(sorted[ceil(.95*N)-1]), calls/tris/resources; an actual 600-render count was not certified. The camera-event-to-frame interval is not exclusive updateCamera CPU. perf-diagnostic-summary.json aggregates all 72 raw repetitions with acceptance=false and exclusiveCameraCpu=false. Phase-wide three repeats do not establish the requested quiet paired BASE/HEAD protocol or a valid frozen baseline-noise budget. Some final HEAD diagnostics overlap the start of selected Node tests. They are not accepted performance evidence. Unexecuted instrumentation was removed from the retained runner. No B/H perf PASS claim and no contention waiver.

| Profile | Cycles | Geometry growth | Texture growth | Program growth |
|---|---:|---:|---:|---:|
| T1 pc | 20 | 0 | 0 | 0 |
| T1 phone | 20 | 0 | 0 | 0 |
| T3 pc | 20 | 0 | 0 | -1 |
| T3 phone | 20 | 1 | 0 | -1 |

The T3 phone +1 geometry fails the no-growth check; its cause was not resolved. Outside +0 calls/tris/resources across all required controls remains NOT RUN. compare.json fails closed for missing acceptance, independently of the input/parity failures.

## Selected tests and base/env audit

Candidate selected command: node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base efcdc6b6ad5201ea861eec36a984c4438bb143a7 --run --no-cache, wrapped with 5400 seconds. Candidate summary: tests=629, pass=622, fail=4, skipped=2, tests=689, pass=680, fail=7, skipped=2, tests=301, pass=298, fail=3, skipped=0, tests=743, pass=729, fail=2, skipped=12, tests=2021, pass=2014, fail=3, skipped=4. Candidate selection full=false, 436/1800 files (no full suite).

```text
TEST_SELECT_INFO base=efcdc6b6ad5201ea861eec36a984c4438bb143a7 changed=6 selected=436/1800 full=no graph_ms=1999 parsed=5189 reparsed=5189
TEST_SELECT_SERIAL mặc định trong mã (1 mẫu serialOnly)
TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs (tools/qa/gfx/xb10_watchdog.mjs đọc /proc (macOS không có) ⇒ không giết con 'node -e while(true) {}' detached; 6 bản làm load Mac 115 lúc 22:50 13/11 (§8e #111), fixed by WDMAC) — base/env, laptop CI chạy lại trên Linux
TEST_SELECT_WAIT 2 slot=2/6
TEST_SELECT_RUN [root+net (register)] 74 tệp, concurrency=1
TEST_SELECT_RUN [v2] 61 tệp, concurrency=1
TEST_SELECT_RUN [pages+wave7+mapdata] 17 tệp, concurrency=4(env)
TEST_SELECT_RUN [other] 44 tệp, concurrency=4(env)
TEST_SELECT_WAIT_QUEUED 0 slots=1/1 — chờ suất test toàn Mac (tối đa 0′ rồi chạy luôn), KHÔNG phải treo
TEST_SELECT_WAIT_OVERFLOW 611 slots=1/1 — chạy luôn (fail-open)
TEST_SELECT_WAIT 1 slot=1/1
TEST_SELECT_WAIT 0 slot=1/2
TEST_SELECT_WAIT_QUEUED 0 slots=1/2 — chờ suất test toàn Mac (tối đa 0′ rồi chạy luôn), KHÔNG phải treo
TEST_SELECT_WAIT_OVERFLOW 309 slots=1/2 — chạy luôn (fail-open)
TEST_SELECT_WAIT_QUEUED 0 slots=1/2 — chờ suất test toàn Mac (tối đa 0′ rồi chạy luôn), KHÔNG phải treo
TEST_SELECT_WAIT_OVERFLOW 305 slots=1/2 — chạy luôn (fail-open)
TEST_SELECT_RUN [server] 239 tệp, concurrency=1
TEST_SELECT_FAILED server/test/i1a_economy.test.js
TEST_SELECT_FAILED server/test/i1e_internal.test.js
TEST_SELECT_FAILED server/test/nx140_gateway_seq_fuzz.test.js
TEST_SELECT_FAILED tests/nx86_mackit_negative_fixture.test.mjs
TEST_SELECT_FAILED tests/pages/build_pages.test.mjs
TEST_SELECT_FAILED tests/pages/glb_parts.test.mjs
TEST_SELECT_FAILED tests/tools/tsport_test_select.test.mjs
TEST_SELECT_FAILED tests/v2/i1e_activation.test.mjs
TEST_SELECT_FAILED tests/v2/nx07_migration_scope.test.mjs
TEST_SELECT_FAILED tests/v2/nx75_migration_fixture_lifetime.test.mjs
TEST_SELECT pass=4343 fail=19 files=435 ms=3336351 skip=21
```

Final retained-delivery selection: 72/1799, full=false. Same pinned command and timeout. Summary: tests=191, pass=190, fail=0, skipped=1, tests=181, pass=180, fail=1, skipped=0, tests=119, pass=117, fail=2, skipped=0, tests=385, pass=379, fail=2, skipped=4, tests=53, pass=51, fail=0, skipped=2.

Final failure audit: 5/5 reproduced on pinned BASE; unresolved 0; see base-env-audit-final.json.

```text
TEST_SELECT_INFO base=efcdc6b6ad5201ea861eec36a984c4438bb143a7 changed=4 selected=72/1799 full=no graph_ms=1814 parsed=5187 reparsed=5187
TEST_SELECT_SERIAL mặc định trong mã (1 mẫu serialOnly)
TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs (tools/qa/gfx/xb10_watchdog.mjs đọc /proc (macOS không có) ⇒ không giết con 'node -e while(true) {}' detached; 6 bản làm load Mac 115 lúc 22:50 13/11 (§8e #111), fixed by WDMAC) — base/env, laptop CI chạy lại trên Linux
TEST_SELECT_WAIT_QUEUED 0 slots=5/6 — chờ suất test toàn Mac (tối đa 20′ rồi chạy luôn), KHÔNG phải treo
TEST_SELECT_WAIT_QUEUED 300889 slots=5/6 — chờ suất test toàn Mac (tối đa 20′ rồi chạy luôn), KHÔNG phải treo
TEST_SELECT_WAIT 369083 slot=2/6
TEST_SELECT_RUN [root+net (register)] 25 tệp, concurrency=1
TEST_SELECT_RUN [v2] 16 tệp, concurrency=1
TEST_SELECT_RUN [pages+wave7+mapdata] 6 tệp, concurrency=4(env)
TEST_SELECT_RUN [other] 19 tệp, concurrency=4(env)
TEST_SELECT_WAIT_QUEUED 0 slots=1/1 — chờ suất test toàn Mac (tối đa 0′ rồi chạy luôn), KHÔNG phải treo
TEST_SELECT_WAIT_OVERFLOW 606 slots=1/1 — chạy luôn (fail-open)
TEST_SELECT_WAIT 1 slot=1/1
TEST_SELECT_WAIT 0 slot=1/2
TEST_SELECT_WAIT_QUEUED 0 slots=1/2 — chờ suất test toàn Mac (tối đa 0′ rồi chạy luôn), KHÔNG phải treo
TEST_SELECT_WAIT_OVERFLOW 304 slots=1/2 — chạy luôn (fail-open)
TEST_SELECT_WAIT_QUEUED 0 slots=1/2 — chờ suất test toàn Mac (tối đa 0′ rồi chạy luôn), KHÔNG phải treo
TEST_SELECT_WAIT_OVERFLOW 303 slots=1/2 — chạy luôn (fail-open)
TEST_SELECT_RUN [server] 5 tệp, concurrency=1
TEST_SELECT_FAILED tests/pages/build_pages.test.mjs
TEST_SELECT_FAILED tests/tools/tsport_test_select.test.mjs
TEST_SELECT_FAILED tests/v2/i1e_activation.test.mjs
TEST_SELECT pass=917 fail=5 files=71 ms=633390 skip=7
```

Base/env replays on the detached pinned BASE reproduce these selected failures: NX86 (4, Python prctl absent on Darwin); I1e activation (1, /proc absent); NX07/NX75 migrations (6, Linux subreaper/unsupported-host preconditions and matching held-start assertion); pages build/glb parts (3, existing source-text context findings outside WRITE_SET); selector semaphore fixtures (2, inherited job label LTSTADFP2b versus test's '-' expectation); server I1a (1, /work temporary path absent), server I1e (1, /proc absent). NX140 resource-baseline RSS-ceiling replay is in base-env-nx140.log; it is classified only if its case/site/error signature matches. Exact candidate audit: 19/19 matched; unresolved: none. See base-env-nx86.log, base-env-i1e.log, base-env-migration.log, base-env-pages-tools.log, base-env-server.log and base-env-audit.json. Only dynamic fixture paths/PIDs/timings are normalized in signatures. These base/env failures are not reasons alone for NO-GO; the candidate input/parity/resource failures are. DARWIN_SKIP is recorded verbatim above and will be rerun by Linux CI. Existing browser-driven selected tests ran headless as selected. No old tests/pins/oracles or protected text-analysis tools were changed.

The NX140 BASE replay additionally fails its two fault-injection controls; those extra BASE failures are not counted as candidate failures. The candidate's seeded resource-baseline RSS failure matches the BASE case/site/error after normalizing only its owned temporary directory.

## Final verification and cleanup

| Check | Status | Exit | Evidence |
|---|---|---:|---|
| candidate-export | PASS | 0 | candidate-export.log |
| runtime-rollback | PASS | 0 | runtime-rollback.log |
| compare-final | FAIL | 1 | compare-final.log |
| report-draft | PASS | 0 | report-draft.log |
| selector-json | PASS | 0 | selection.json |
| selector-run | FAIL | 1 | test-select.log |
| diag | FAIL | 1 | diag.log |
| brand | PASS | 0 | brand.log |
| syntax-run | PASS | 0 | syntax-run.log |
| syntax-browser | PASS | 0 | syntax-browser.log |
| syntax-static | PASS | 0 | syntax-static.log |
| diff-check | PASS | 0 | diff-check.log |
| audit-candidate | PASS | 0 | audit-candidate.log |
| audit-final | PASS | 0 | audit-final.log |
| cleanup-owned | PASS | 0 | cleanup-owned.log |
| report-final | PASS | 0 | report-final.log |
| scope-final | PASS | 0 | scope-final.log |
| stage | PASS | 0 | stage.log |
| staged-whitespace | PASS | 0 | staged-whitespace.log |
| self-review | PASS | 0 | self-review.log |
| patch-reviewable | PASS | 0 | patch-reviewable.log |
| export-integrity | PASS | 0 | export-integrity.log |
| diff-stat | PASS | 0 | diff-stat.log |

Retained QA SHA256s:

- tools/qa/ltstadfp/run.mjs: 422fb9a6f3d7fe3fcd749ab9c3b14a8ddcd59602804d743943ad7a796f20b3ab
- tools/qa/ltstadfp/browser.mjs: 7e22523bcd9ed73802b93c18f67f81c30315c49658dd7bac2326828048ffc173
- tools/qa/ltstadfp/static.mjs: bdbcc8d7b3aa1ae1daf3e94e14d576e100689ee2088364efb0b153ec1da7b5d2

The delivery commit SHA and committed file list are recorded in E/commit.json after the local commit; no push or deployment follows it.

Final runtime/test rollback, scope, source contracts, absent final Provides, traffic closure, retained QA source SHA256s and attachment/selector pins are in final-scope.json. Full/lite diagnostic commands use own port-zero servers and delegate GPU admission to tools/diag.mjs/openGame; no nested parent lease. Diagnostic failures are recorded without a pass claim. Brand and syntax/diff checks are separate.

Diagnostics: full/T3 and lite/T1 each exit1 on actual Metal, own web/game ports63539/63549. Full reports129 vehicles/18 walkers, lite74/10; both report populated type groups but legacy bikes/cars/walkers counters0, triggering the missing-type assertion, plus four HTTP404 console errors. Both snapshots report zero wrong-side/off-road/wrong-way/overlap/outside violations. These are diagnostic observations, not the dedicated traffic gates. Full hpReady/start8704/10088 ms; lite7949/9405 ms. See diag-run.json, diag-full.log and diag-lite.log; cleanup reports cleaned=true. No diagnostic PASS or source fix is claimed.

Cleanup: PASS: own baseline removed, four exact-target own links removed, pre-existing links preserved, no live own root/native/fixture identities. Details are in cleanup-final.json. Own dependency links and detached baseline were removed after BASE replays. Pre-existing dependency links and shared assets are preserved. Initial collector cancellation and I1e fixture cleanup include PID/start/parent/cwd/ancestry proofs under E/qa-*-owned-stop.json and i1-owned-*.json; no process was selected by name, command line, port or base SHA. The timed preliminary orphan was allowed to finish through its own deadline rather than signalled without current ancestry. Native final browser/server cleanup reports cleaned=true. No shared port was freed and no other job files were deleted.

## LTSTADFP2b (2026-11-14)

Exercise pointer ownership across the transition into a seat, including a drag that began while no seat session existed. A controller can pass normal FP drags while the production chase listener still owns an older pointer. Exact camera/projection equality also does not establish pixel parity; retain independent BASE/BASE decoded controls and actual rendered-near evidence. Admit performance only after the full paired, quiet, exclusive-camera protocol is complete. Exporting a rejected candidate preserves the useful anatomy/render-order tests without shipping a failed camera mode.

Required acceptance remains FAIL/NOT RUN, so MERGE_ADVICE stays HOLD. Detailed item-by-item command/exit/evidence review: E/self_review.md.

STATUS: NO-GO: pre-seat drag leaks chase yaw; A4 pixel parity failed; required native/performance proof incomplete
