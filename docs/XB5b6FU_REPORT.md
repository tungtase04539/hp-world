# XB5b6FU — refresh XB5b9 evidence after XB5b6

XB5b9 passes **8/8** and XB5b6 remains **20/20**, with no skips/TODO in either named contract. The two initial failures were stale provenance; fresh actual-geometry and capacity measurements found no new reservation excess. Only three XB5b9 fixtures, this report and the required KNOWLEDGE line change. Runtime, both test files, reservations and every wire/pole output stay byte-identical.

Preconditions were verified by file contents before changes: meshes SHA-256 `689e68f76261f82243520cf817f7cc5140f8332c14c8561692117a313506a36d`, cull SHA-256 `a33cf5b27e34dade474f28b50370e8a08a6f829fc62ba4783125a6808a04e388`, and the `buildStreetVisuals` export is present. Baseline is the isolated root snapshot `7ffefde8a35c247737fe64a586b4abf7492dc5f6`; upstream ancestry was not assumed. Primer, CLAUDE, relevant KNOWLEDGE and all three XB5b9 reports were read.

The initial XB5b9 result was **6 pass / 2 fail / 0 skip / 0 TODO**. Exact failures, before fixture edits:

1. `all real wire batches and collapsed kit geometry fit immutable submitted reservations`: line 231, `assert.equal(matched.length,1,'measured inventory must match the executing runtime')`. Actual **0**, expected **1**, `ERR_ASSERTION` / `strictEqual`. Neither stored inventory arm matched the executing files. This failed before the capacity assertions; it was not an assertion of an actual overflow.
2. `CPU fixed-state alias and coverage both pass at the same source camera`: line 308, the SHA equality inside the candidate source-hash loop; exact message `CPU evidence must match the executing runtime: js/gfx/street/meshes.js`. Actual `689e68f76261f82243520cf817f7cc5140f8332c14c8561692117a313506a36d`, expected `abca9fb76d8763df218f972637f35d56875dd9a02c59685b7c789978686e254b`, `ERR_ASSERTION` / `strictEqual`.

All external evidence is in `/work/evidence/xb5b6f/`, with commands, scripts, failed/interrupted attempts and resumable progress. Initial TAP and hashes are `baseline_xb5b9_preload.tap`, `baseline_xb5b6.tap`, `baseline_hashes.json`. The latter named contract already passed 20/20 before edits.

Fresh world capture records the actual full pre-trim browser state: 3,071 items, 1,547 poles and 1,212 spans. It is replayed with Node `trimWires`, reproducing the XB5b9FUFU canonical procedure and every existing full-stream hash. A callback-key replay attempt was rejected on browser/Node floating-point coordinate differences around 1e-13 m; no missing observation or canonical hash was invented.

For every profile, all 95 actual wire batches are rebuilt with both the executing factory and the recovered full historical mesh file, whose entire SHA matches `abca9fb76d8763df218f972637f35d56875dd9a02c59685b7c789978686e254b`. All typed attributes, indices, mesh bounds, Float32 submission bounds and triangle counts are identical without tolerances. The `tag`, `buildKitMeshes`, `buildWireMeshes` and `streetMaterials` function bodies are identical; historical materials preimage matches `c909ee21467a2ccd18863da97d9c3dd24a908a1f09b059df94dbbf93805fd362`. Concatenated kit geometry, per-item costs and variant costs agree with `planCosts` and the inherited inventory, including all collapsed variants. No unverified historical cull reconstruction is used.

The fresh historical-procedure sweep has **16,279 named rows / 14,175 unique horizontal poses per profile**: eight headings at every pole and every cell centre/corner, 96 golden PC/phone/condition rows and seven pinned source poses. Duplicate horizontal poses are identified by the same historical 1e-9 key; raw per-pose rows are retained. Current actual costs/culling reproduce all stored worst-camera fields. Full weak-tier geometry, item selection, streams, costs and bounds match historical base; the measured excess IDs are retained in the raw sweep. No reservation is enlarged.

| Profile | Calls max / reservation | Submitted triangles max / reservation | Excess corners |
|---|---:|---:|---:|
| T3 | 13 / 28 | 259,344 / 480,000 | 0 |
| T2 | 13 / 24 | 215,300 / 320,000 | 0 |
| T2M | 11 / 13 | 118,976 / 144,000 | 0 |
| T1 | 11 / 10 | 59,080 / 80,000 | 3 inherited |
| T0 | 6 / 6 | 42,068 / 32,000 | 461 inherited |

T1/T0 retain their pre-existing excesses under the contract's unchanged no-regression rules. T3/T2/T2M fit strict reservations. This is the existing XB5b9 pole/wire runtime audit; it does not claim acceptance of the inactive Session2 composition or unavailable decal art.

`world.json.gz` and `budget_comparison.json` bind current sources only after the completed audit. Historical base/item table/streams, full-inventory identity and prior measurement-source hashes remain preserved. The new audit is `runtime_audit.json`, SHA-256 `a7238824a84c0fae9c49b6a85a4bde57daf4014bc42ac01568f923ebbd3e4dda`. Generators and raw full state/plans/submitted sweeps are included in evidence.

Fresh CPU measurement uses unchanged `tools/qa/gfx/street_shots.mjs` launch/pose procedure and unchanged `measureWireAlias`: 32 fixed-state spatial samples, nominal 10 seconds, union mask >2/255, no MSAA/post, DPR1. Main rows are 640×360; extra PC is 1280×720. Candidate/legacy use identical quality-lite and fallback mapping. Chromium 156 SwiftShader is functional/metric evidence, not hardware performance. Before/after and cross-arm world/inverse/projection matrices match exactly; every accepted context is complete with zero page/console errors, failed JS/GLB requests or final asset errors.

The XB5b9FUFU frozen evidence-local orchestration file `ecbb068a4844d584544fb366d843df9f410d4cb2914b2bddef452c8d6ade87c8` was not supplied. It was **not executed or claimed recovered**. Its historical rows, baseline, runner hashes and original measurement-source identities remain verbatim in the fixture. The executing-source binding is justified by the exact factory/full-world geometry revalidation plus the separate fresh CPU32 gates. New results and their real observation-driver provenance are explicitly under `runtimeRevalidation`; `measurementSourceHashes` and `measurementProtocol` preserve historical identities. The fixture describes this distinction instead of attributing new data to the unavailable frozen script.

- New observation/orchestration driver `remeasure_cpu.mjs`: `9798f586e8d8fc38824073093413eb8538ad059e45d3379f36b13338ceb9545c`.
- Unchanged `street_shots.mjs`: `e29e21f1dfd4609525905d78c0e938ca387db69959ca507cce893dd9e6e5041e`.
- Unchanged `wire_alias.mjs`: `bb597bbabb50b70d05128dac62ef8e4dba946c8d67f0d237a87cd54ad4b50caf`.
- Historical cameras: `ba96b3521da496b861c855985ae3331114896e03933dca7bee3725514e54ad1e`.
- SHA-verified legacy props: `22a5b183355fb6cc236bf963a0291b494d26bbf6606855f6975a026bcfb1ee5a`.

An interim docs-only selector opened an E9 font-check Chrome during the first candidate T3 C2 capture. It was interrupted (exit 143), with log retained and no final validation claim. That original C2 result passed but is discarded. The correction was predeclared in `serial_recheck_plan.json` before the replacement ran: after all six contexts closed, repeat C2 alone using the unchanged driver, and use that result unconditionally regardless of score. The final summary requires this seventh context. Every accepted capture therefore follows the single-Chrome procedure. Final test selection runs only after these browsers close.

| Profile / pose | Legacy alias / coverage | Fresh candidate alias / coverage | Alias ratio | Coverage ratio | Gate |
|---|---:|---:|---:|---:|---|
| T3 c2_walk | 226.204975987 / 22,688 | 94.297574539 / 33,045 | 0.416867817 | 1.456496827 | PASS |
| T3 tangle_1 | 275.678826590 / 36,506 | 15.079556631 / 37,163 | 0.054699727 | 1.017997042 | PASS |
| T3 tangle_2 | 150.081147400 / 26,917 | 25.216673021 / 40,165 | 0.168020257 | 1.492179663 | PASS |
| T3 tangle_3 | 284.407948459 / 43,534 | 37.902696094 / 58,712 | 0.133268765 | 1.348647035 | PASS |
| T1 c2_walk | 223.472336078 / 19,007 | 38.366855165 / 24,860 | 0.171685032 | 1.307939180 | PASS |
| T3 c2_walk PC | 627.012582544 / 83,813 | 273.912207808 / 117,738 | 0.436852809 | 1.404770143 | PASS coverage |

All five main rows satisfy the unchanged alias ≤0.5 AND coverage ≥1 gate. PC retains the inherited coverage ≥1 requirement, while its raw alias remains visible. No threshold, source pose, sample count or legacy denominator is changed. `cpu_remeasurement.json` and per-context summaries retain raw variances, sample parameters, exact matrices, screenshots and exits. `refresh_metric.mjs` refuses to run unless full geometry and fresh CPU32 gates pass. Its protocol explicitly distinguishes the preserved historical data from new observations.

Five full canonical wire hashes remain unchanged; all 3,071 item records hash to `69b2acf7cd0cf2eca98eb3c43fbef2e859f76c818de6fa7f289f08d24d8083d7`. Recorded real-input replay pins also regenerate exactly. Independent P/S/T/R mass recounts and ranges match the existing fixture. Thus `pins.json`, `mass.json` and `input.json.gz` remain byte-identical (`unaffected_fixtures_audit.json`).

| Profile | Wires | Unchanged canonical SHA-256 |
|---|---:|---|
| T3 | 31987 | `5fbcfa2cf9970d1217b023a95ac0b8b73eee38442fa309a1cf4732f725130012` |
| T2 | 29735 | `e66319c74f88112b575d34fab5ef2a162d5fec67a5af9a515ff7c3a15ce38cd0` |
| T2M | 23601 | `89623b977e2e7eb0d0d6d26aae50fb01e7c44002faa84f73703c1e451c0f1e03` |
| T1 | 17207 | `d65f6532ce311d14818e475bead95bf98c63384a1ffe3321083fec7806bb35f8` |
| T0 | 13912 | `f2ba16584bafaa84f92717fbe1a99118a982b02e7530eb80437a1901dfd23037` |

Final fixture file hashes:

| Fixture | SHA-256 | Disposition |
|---|---|---|
| `budget_comparison.json` | `f030ffbbbc5d3fa95d008a7a792701aa897946a3694c8dd64f4f1a9b2f909849` | regenerated |
| `input.json.gz` | `914434e1a5d4e1a03f760d803b0d8fae8267fb966926e45274ed0d4ba37afb2b` | unchanged; revalidated |
| `mass.json` | `50890591155edef8e296fbb7ecc411501e91355870ab0854191eadc397ca217a` | unchanged; revalidated |
| `metric.json.gz` | `401c3424fa7fe3b2b0e87dc43a4c6f76607aaa36d0aa8a2d090d5c95682cf788` | regenerated |
| `pins.json` | `da13d636f782644cd4e05be96b58ddfd131a7076b72a084f048d665ab377057e` | unchanged; revalidated |
| `world.json.gz` | `276ddc261aa85077c3c2dbd6ccc380fd62a0fe2bedd5e8b24a3112592bc2b6ff` | regenerated |

Final executing runtime source hashes, all unchanged by this fix:

- `js/gfx/street/wires.js`: `e9aaadcac3def8ef2735de6a03ea44b7896d758c8d4818bfdfd87a6f0654c453`.
- `js/gfx/street/wire_material.js`: `85e023c8ebac142873a7932d55792ecf0cc6a94b9d98290783b4792fc5c4ebda`.
- `js/gfx/street/meshes.js`: `689e68f76261f82243520cf817f7cc5140f8332c14c8561692117a313506a36d`.
- `js/gfx/street/cull.js`: `a33cf5b27e34dade474f28b50370e8a08a6f829fc62ba4783125a6808a04e388`.
- `js/gfx/street/street_data.js`: `802cfb564b90b9576f1fb8957a7b824f8f45aad5df979ced6a9e5f43d692e693`.

Test-file hashes are also unchanged, so all assertions, including wire hash assertions, remain intact:

- `tests/gfx_xb5b9_contract.test.mjs`: `b7f7ba2dde03fededba4963a4e51a70f013e75101ad7ac022f27a53fcc0d7868`.
- `tests/gfx_xb5b6_contract.test.mjs`: `935a4bd3e09a2f28af6786ad1826410c6af30d67a820f8e99eac19a361b2f180`.

Final named commands: `node --import ./tests/net/register.mjs --test --test-reporter=tap tests/gfx_xb5b9_contract.test.mjs` → 8 pass / 0 fail; the same command for `tests/gfx_xb5b6_contract.test.mjs` → 20 pass / 0 fail; zero skips/TODO. Logs: `final_xb5b9.tap`, `final_xb5b6.tap`. Equivalently set `NODE_OPTIONS=--import=./tests/net/register.mjs` before the requested `node --test` invocation. Without this documented repository preload, plain Node fails resolving `three` before tests; no dependency was installed or test changed to mask the environment requirement.

Final selector: `node /work/attach/primer/test_select.mjs --base 7ffefde8a35c247737fe64a586b4abf7492dc5f6 --run`. Exact result:
`TEST_SELECT pass=293 fail=3 files=46 ms=454461 skip=14`.
The three failing files (`server/test/nx11_world_provider.test.js`, `server/test/world_v2_http.test.js`, `tests/e10_hermetic_census.test.mjs`) each fail again on the untouched base with the same selector test harness. `test_select_classification.json` records **new=[]**, **unknown=[]**, **unattributed=[]** and all three as pre-existing. They are outside this fixture fix; no assertion or unrelated code is changed. The 14 selector skips are inherited environment gates and are not counted as passed coverage.

Scope/provenance audit `final_scope.json` passes: only the three stale XB5b9 fixtures, this report and KNOWLEDGE change; historical metric rows/baseline/runner identities and wire/pole pins are retained. No other test/fixture/runtime/config/dependency/asset/symlink changes, package installation, agent delegation or push. Evidence is below the box 300 MB compressed cap.

Decal art, inherited diag/brand failures and real-GPU checks remain out of scope; none is certified by this fix. The missing original orchestration preimage limits byte-for-byte runner reproduction and is explicitly preserved as a provenance limitation, with independently measured results under a distinct driver identity.

Post-commit acceptance command: `node /work/attach/primer/accept_check.mjs --tag XB5b6F --base 7ffefde8a35c247737fe64a586b4abf7492dc5f6 --spec /in/task.md --report docs/XB5b6FU_REPORT.md --out /work/evidence/xb5b6f/accept_check.json`. Its final JSON/log records selected-test baseline classification and clean commit status. No full suite is run.

STATUS: GO — XB5b9 fixture/runtime revalidation complete; 8/8 and 20/20 named contracts pass with unchanged assertions, streams and reservations.
