# GBDCpinRF — published size contract, no-copy parity and live residency

NO-GO: the size contract and decal-factory fixes pass their Node gates and zero-byte pixel parity on SwiftShader and Metal. The final T2M drive and final T3 activation reject mandatory in-radius demand through the unchanged street headroom guard. A 512px LITE republication is not needed for the size fix, and none was performed. Whole-app T2M context restoration also raises geometry-buffer page errors despite successful material-layer reuploads. There is no complete live-fit certificate for repinning.

RESIDENCY_LIVE: T1 PASS T2M FAIL T3 FAIL

BASE: `e2dc82eab2f449f99f4db4cb5241deb8bb37af49`. Branch: `mac/GBDCpinRF`. Evidence: `/Users/macstudio/hp-world-work/jobs-out/GBDCpinRF`. Native macOS arm64 / Node 24.22.2. Generated: 2026-11-13T16:58:22.666062+00:00.

## Merge and preconditions

The requested `git merge --no-ff fix/GBDCpinR` returned “Already up to date”: that stale local ref pointed to `bf2da305631605b4e6e8d0a0a6f0f0b15cde3e99`, an ancestor of BASE, without the required patch. The supplied F bundle was unbundled locally without fetching. The real R tip was already available on local `mac/GBDCpinR`, commit `252cc84717cd7cf357b33cb6761ef7bc5f8c6397`; merging that exact tip produced `07811a6cf`, without conflicts. No other branch was moved.

All three preconditions now pass: the two `HPW r186 backport (GBDCpinR)` markers in vendored Three, `library.restore()`, and `ASSETS_SHA = '29f55cf8c9503df4a52d5a077bcf6a0fbc598787'`. The inherited R code keeps the two-expression vendor backport, CPU-backing getter and context-restoration barrier. No comparison uses the stale noibo ref.

## Size contract and factory fixes

`270795ed1` adds explicit per-file dimensions to all six XD3D rows, generated exclusively with:

```sh
node tools/gfx/decal_gen.mjs contract --into content/gfx/textures.json --assets-sha 29f55cf8c9503df4a52d5a077bcf6a0fbc598787
```

The generator verifies all twelve local Git blobs against manifest sizes, SHA-256, KTX2 headers and provenance before writing. It changes only row size metadata; paths, file hashes, payload bytes and profile caps are preserved. Encoding future sources emits the same metadata. Re-running the command returns `{"changed":false,"rows":6,"files":12}`. A forged payload hash is rejected without changing the target.

All six FULL headers are 1024×1024/11 levels, and all six LITE headers are 256×256/9 levels. The loader adapter `pickPublishedVariant` in `js/gfx/textures.js` now measures from the declared source chain and selects the existing FULL chain when the smaller LITE cannot supply the profile's desired mip. Unannotated rows keep their original selection.

| Profile | File | Source mip skipped | Selected size / levels |
|---|---|---:|---|
| T3 / T2 | FULL | 0 | 1024×1024 / 11 |
| T2M | FULL | 1 | 512×512 / 10 |
| T1 / T0 | LITE | 0 | 256×256 / 9 |

This is the texture-loader contract. `536295b3f` places the adapter at this boundary and restores provenance-pinned `tex_formats.js` byte-for-byte to BASE. The selector caught the initial helper edit; the final `gfx_xb3r_selection` gate passes 8/8 without altering residency JSON. All **865** row/profile outputs match the earlier size-fix implementation (`variant-policy-refactor-equivalence.json`). The library subsequently applies its existing residency mip skip, including T2M phone skip 1, without changing residency JSON or pool dimensions. Evidence: `headers-before.json`, `headers-after.json`, `contract-idempotent.json`.

Loading real art exposed a second failure: `createDecalBatch` chose the catalog's first rgba row, whose unrelated `decal:albedo:256x144` pool has no reservation. `f2b898383` starts the mesh in an acquired row's pool. Existing `setDecal` pool selection and the single-pool batch guard remain. The regression uses the real catalog/residency and confirms the unrelated pool remains unallocated. No street source was edited.

## A5 pixel parity

PASS on both renderers: three actual pinned layers (opaque albedo, XD3D decal, linear nrao), each sampled at mips 0, 1 and 3 into 64×64 targets. All nine comparisons per renderer have **0 differing bytes**, nonzero readbacks and GL errors 0. Targets are ETC2_RGB, ETC2_RGBA and ASTC_4x4.

The reference is the unchanged CPU-mirror pool and unpatched Three from an archive of pinned BASE, served in a separate import-map scope. The candidate selects `copyTextureToTexture`; the reference selects `cpu_layer_updates`. Both sample array layer 1. Exact reference source hashes and per-readback hashes are recorded.

```sh
node E/parity.mjs
GPU=1 node tools/qa/gpulock.mjs run -- node E/parity.mjs --gpu
```

SwiftShader: `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver)`.
Metal: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`.
Evidence: `parity-swiftshader.json`, `parity-metal.json`, `parity.mjs`. The first complete SwiftShader matrix was rejected only for a favicon 404 from the evidence server; that attempt is retained, the server now serves it with 204, and the final matrix has no page/console/HTTP errors. No raster payload was published or committed.

## A4 live SwiftShader, 320×180 / DPR 1

| Profile | First ready from configure / navigation | Result |
|---|---|---|
| T1 | 188617.8 / 218910.5 ms | PASS: strict, drive, teleport, zero post-ready creates, zero page errors |
| T2M | 255418.8 / 286755.2 ms | Initial readiness/strict PASS; later scripted view admission FAIL |
| T3 | Not reached | Activation admission FAIL; not eligible for PASS_UNSETTLED |

T1's 34 resource observations have maximum texture+shared **33,547,012 B / 50,331,648 B = 0.666519 L**, and CPU+shared **41,831,196 B / 50,331,648 B = 0.831111 L**. Both stay below 0.85 L. All original harness checks are true, with zero program creates after ready and zero page errors. T1 ground decals remain policy-disabled.

Before its later admission rejection, T2M renders all **4,320 decals**, `missingArt=0`, with **4 XD3D HTTP 200 responses**. Every observed non-token pool uses `copyTextureToTexture`. Maximum retained texture+shared in the completed resource snapshots is **69,975,332 B / 100,663,296 B = 0.695142 L**; CPU+shared is **52,459,932 B / 100,663,296 B = 0.521143 L**. These are within the 0.70 target. This does not certify the failed view: the guard rejects projected mandatory demand before allocating it. The failure has `admission.fits=false`, reason `In-radius street residency exceeds headroom`, phase `update`. The drive aborts before the final program-journal query and its result is not claimed as zero.

The final T3 run independently reproduces the same admission reason at activation, with `ready=false`. This is a real failure, not an otherwise-valid profile merely waiting at 1500 seconds. Its pre-allocation diagnostic does not represent complete retained street backing and is not presented as a whole-profile fit. `failure.resources` preserves the rejected-demand diagnostic.

Final committed-code evidence: `committed/T1/`, `committed/T2M/`, `committed/T3/`, `live-summary.json`. The earlier `after/T1/` and `final/T2M|T3/` runs before the behavior-identical adapter move are retained. The supplied measure/observer scripts were copied through MAC_ATTACH with root/output replacements. The T1 and full T2M script logic is unchanged; T3 passes a 1500-second timeout explicitly into browser evaluation. Early T2M/T3 attempts hit an evidence-harness closure error before settlement; those attempts are retained and superseded. The obsolete T3 attempt was closed only after exact PID, parent-chain and cwd verification; a final committed-code run then confirmed the admission failure.

### T2M context restoration

Overall **FAIL**: material-layer restoration itself passes (`True`), comparing 5 arrays / 28 real resident layers. The probe records **81 page errors** after context loss, all `Cannot read properties of null (reading 'byteLength')`. Its journal also records 0 program create after initial ready **before** the observer initiates loss; this covers the initial pre-loss window only. Re-upload counts: `{"albedo:256x144":0,"nrao:albedo:256x144":0,"albedo:256x256":8,"nrao:albedo:256x256":8,"albedoA:256x256":0,"nrao:albedoA:256x256":0,"albedo:512x512":4,"nrao:albedo:512x512":4,"decal:albedoA:256x256":4,"decal:albedoA:256x144":0,"decal:albedo:144x256":0,"decal:albedoA:144x256":0}`. Error: `Initial restore probe checks failed`.

This independent probe uses the original initial ready/strict checks, then real `WEBGL_lose_context.loseContext()/restoreContext()`. The observer records the latest resident uid/layer/mip count for each destination array before loss and compares every tuple after the library restoration barrier. It does not substitute for the failed multi-view live gate. Final evidence: `committed-restore/T2M/`, `measure_restore.mjs`, `observe_extra.mjs`. The first observer attempt incorrectly included a 2D table texture among arrays; it is retained under `restore/T2M/` and superseded by the array-only comparison. The corrected run saves the full before/after comparison even on failure. The preceding corrected attempt (`restore-final/T2M/`) also restored all five arrays, with 20 page errors and one pre-loss program create. The preceding trace attempt (`restore-stacks/T2M/`) records zero pre-loss creates and 32 page errors; the final committed-code result is stated above. Their identical stacks enter `WebGLAttributes.createBuffer` at `lib/three.module.js:70` through the shadow-cache draw. `js/citygen.js:2255` contains the sole explicit null-array writer under `js/`, freeing static attributes on upload; that source is byte-identical to BASE. No whole-app context recovery or base/env waiver is claimed from the material-array success.

### Native T2M boot

The Metal run reaches first readiness and strict initial settlement, with zero page errors; the browser closes during the later drive at about 300 seconds, so the full native harness and native restore are not certified. Its card/LOD2 shader logs include the inherited 16 texture-image-unit limit: **METAL_INHERITED_GSAMP**. GSAMP is absent from pinned BASE; this lane does not alter its sampler layout. The separate Metal parity matrix passes cleanly. Evidence: `metal-final/T2M/`.

## Node regressions and selector

Four new tests: **BASE 0 pass / 4 fail; candidate 4 pass / 0 fail**, plain and register-preloaded candidate. The merged-R size tests were red before the contract fix; the real-residency factory regression was red before `f2b898383`. The expanded seven-file core group is **61/61**, and the final nine-file focused selector rerun is **83/83**, including the inherited no-copy/restore tests, pool cleanup, publication and runtime tests. The generator/publication group is **20/20**. `check_assets` exits 0 and validates the pinned storage; the stale origin/assets-storage warning is retained without fetching.

Evidence: `base-red-refactor.tap`, `base-red-final.tap`, `merged-red.tap`, `decal-factory-red.tap`, `new-plain-refactor.tap`, `core-refactor.tap`, `selector-reruns-corrected.log`, `core-regression-final.tap`, `generator-publish.tap`, `check-assets.log`.

SELECTOR_FULL_SKIPPED: the pinned-base selector requests FULL because **1006/1716** files exceed its 50% threshold; the task forbids the full suite. The pre-expansion per-file dependency/name union is run instead, preserving loader and group modes. The initial union has 1026 files, plus one KNOWLEDGE-only supplement (`gfx_gbrhffu_handoff`, 1/1). Existing selected browser tests run headless. No full-suite expansion executes.

The requested CLI is retained in `selector-plan.json` / `selector-final-plan.json`; a bounded `--base BASE --run --files ...` attempt preserves its interrupted log. The full permitted union uses exported selector graph/mode functions, durable per-file TAP journals, 300-second test bounds and checkpointed disjoint groups; after the server/auxiliary groups finish, three workers claim only unfinished client files atomically. After the active test completed, the initial controller was paused/stopped only with verified ownership before the groups resumed. The one unjournaled active file is run again. One later checkpoint window expired while an active browser test was still closing, so the controller was resumed; the next checkpoint succeeded. Focused final-code reruns replace earlier rows by file. A mistyped nonexistent pool-test path in an evidence command is retained as an invalid invocation, excluded from selector coverage and corrected to the real pool/program tests.

TEST_SELECT pass=10827 fail=112 files=1027 ms=7087300 skip=71

The footer covers **1027 unique files**, includes the passing one-file supplement and latest focused reruns, and sums per-file elapsed milliseconds. `fail` also includes bounded invocations whose timeout or output-capture limit prevents a final TAP footer; these are retained as failures, with partial passes not credited. Coverage: `selector-coverage.json`; raw and final rows: `selector-results.jsonl`, `selector-final-results.json`. Full-suite expansion remains skipped.

| Candidate failing file | Failed tests | BASE comparison |
|---|---:|---|
| `server/test/i1a_economy.test.js` | 1 | base/env — matching failed checks |
| `server/test/i1e_internal.test.js` | 1 | base/env — matching failed checks |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 3 | base/env — matching failed checks |
| `tests/a10_lm_night.test.mjs` | 1 | base/env — matching failed checks |
| `tests/cityx_data.test.mjs` | 1 | base/env — matching failed checks |
| `tests/cityx_traffic_data.test.mjs` | 3 | base/env — matching failed checks |
| `tests/doson_flagoff.test.mjs` | 1 | base/env — matching failed checks |
| `tests/e10_hermetic_census.test.mjs` | 1 | base/env — matching failed checks |
| `tests/lm/m2l2_baodai.test.mjs` | 1 | base/env — matching failed checks |
| `tests/nq/nq13_integration.test.mjs` | 1 | base/env — matching failed checks |
| `tests/fix2fu_watchdog.test.mjs` | 1 | base/env — matching failed checks |
| `tests/gfx_ao1a_bake.test.mjs` | 1 | base/env — matching failed checks |
| `tests/pages/build_pages.test.mjs` | 2 | base/env — matching failed checks |
| `tests/pages/glb_parts.test.mjs` | 1 | base/env — matching failed checks |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 3 | base/env — matching failed checks |
| `tests/gfx_xb2c_health_world_t1.test.mjs` | 1 | base/env — matching failed checks |
| `tests/schools/sc07r_legacy.test.mjs` | 1 | base/env — matching failed checks |
| `tests/gfx_xb2c_health_world_t3.test.mjs` | 1 | BASE also fails; differing pattern retained, unwaived |
| `tests/gfx_xb5bsl_slices.test.mjs` | 1 | base/env — matching failed checks |
| `tests/net/e15_bridge_signal_mount.test.mjs` | 1 | base/env — matching failed checks |
| `tests/net/nx79_road_scope_lifetime.test.mjs` | 1 | base/env — matching failed checks |
| `tests/net/traffic_cd5.test.mjs` | 1 | base/env — matching failed checks |
| `tests/nx225_hermetic_census.test.mjs` | 2 | base/env — matching failed checks |
| `tests/nx78_cityx_fixture_isolation.test.mjs` | 4 | base/env — matching failed checks |
| `tests/nx20_hermetic_inputs.test.mjs` | 3 | base/env — matching failed checks |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | base/env — matching failed checks |
| `tests/ring_a_ne.test.mjs` | 1 | base/env — matching failed checks |
| `tests/ring_a_sw.test.mjs` | 1 | base/env — matching failed checks |
| `tests/ring_surface.test.mjs` | 1 | base/env — matching failed checks |
| `tests/v2/g17b_cups_tab_dom.test.mjs` | 3 | BASE also fails; differing pattern retained, unwaived |
| `tests/v2/g3a_isolation.test.mjs` | 1 | base/env — matching failed checks |
| `tests/v2/g3c_isolation.test.mjs` | 1 | base/env — matching failed checks |
| `tests/v2/g4a_isolation.test.mjs` | 1 | base/env — matching failed checks |
| `tests/v2/g4b_isolation.test.mjs` | 1 | base/env — matching failed checks |
| `tests/v2/g4c_isolation.test.mjs` | 1 | base/env — matching failed checks |
| `tests/v2/g4d_isolation.test.mjs` | 1 | base/env — matching failed checks |
| `tests/v2/g4e_isolation.test.mjs` | 1 | base/env — matching failed checks |
| `tests/v2/g5b_integration.test.mjs` | 1 | base/env — matching failed checks |
| `tests/v2/i1c_qa.test.mjs` | 1 | base/env — matching failed checks |
| `tests/v2/fixtures/nxjc/rendered.test.mjs` | 2 | base/env — matching failed checks |
| `tests/v2/i1e_proof.test.mjs` | 1 | base/env — matching failed checks |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | base/env — matching failed checks |
| `tests/v2/nx21_port_isolation.test.mjs` | 36 | base/env — matching failed checks |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | 8 | base/env — matching failed checks |
| `tests/world1_ridge_dragons.test.mjs` | 1 | base/env — matching failed checks |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | base/env — matching failed checks |
| `tests/v2/i1e_activation.test.mjs` | 1 | base/env — matching failed checks |

**45/47 final failing files** have matching BASE failure signatures. Two varying browser results stay unwaived: the T3 cache test was initially cut off during bounded capture; its final retry fails `post_frames` on the second load, while BASE completes loads but fails for the absent horizon image. The G17b DOM check fails the same flag-off CSS assertion on both trees, with varying day/night and width cases; its compact reporter preserves the extra cases instead of calling them identical. The large G5b TAP hit capture limits on both trees; an additional same-register in-process reporter confirms identical first 12 floating-point differences and 4 pass / 1 fail on each. See `health-T3-final.tap`, `compact-candidate.jsonl`, `compact-base.jsonl`, `g5b-*-registered.jsonl`. These files are unchanged by this task.

All comparisons use pinned BASE in an E-owned detached worktree, the same preinstalled dependencies and matching locally materialised gfx inputs. Exact failing subtests and assertions are retained in `base-comparisons/`; matching failures are labelled base/env in `failure-classification.json` after comparing their errors, operators and actual/expected values; normalization is listed in that manifest, including NX83 per-run metadata and the XB2C diagnostic checks; assertion values and failed checks are preserved. New/changed-test failures are not waived.

### Known NX140

Both the pinned-base archive and the detached pinned-base worktree reproduce the async-handler replay assertion at line 33, as does the merged tree. All three NX140 cases fail on this Mac: the two minimized replay assertions and the seeded run's `child-rss-ceiling` baseline. No server source changes were made. This is **base/env**, and does not independently determine this job's NO-GO. Evidence: `nx140-base.tap`, `nx140-base-worktree.tap`, `nx140-merged.tap` and the selector's paired logs.

## Scope, incidental and cleanup

Completed code commits: `270795ed1`, `f2b898383`, `536295b3f`; merge: `07811a6cf`. The own implementation changes are `js/gfx/textures.js`, `tools/gfx/decal_gen.mjs`, generated `content/gfx/textures.json`, `js/gfx/materials/decal.js`, the new regression, and the short KNOWLEDGE lesson. Reports update `docs/GBDCpinR_REPORT.md` and `docs/GBDCpin_REPORT.md`.

Incidental: one added `tests/e10_hermetic_census.test.mjs` registry line declares the new test's immutable local Git-header input. No assertion logic changes. Its unrelated TXP2c missing registry entry fails identically on BASE and candidate.

`js/gfx/budget.js`, `js/gfx/tex_formats.js`, all 0.85 guards, `js/gfx/street/**`, materials/residency JSON, Activities, chess Board API v1, fishing and kite are byte-identical to pinned BASE. Pinned gfx directories were absent before this session and have been removed after the probes/tests. The E-owned detached BASE worktree was verified clean and removed; its ignored dependency symlinks were unlinked without following their targets. All four final live measurement cleanup records confirm browser/server closure and lease release. The read-only process watcher was stopped by its own sentinel. Evidence: `cleanup.json`, `scope-check.json`, `owned-signals.jsonl`. The BASE source archive remains as parity-reference evidence. Final audit also records two BASE-test fixtures (PIDs 26304/26305) reparented after the activation test timed out. Their original ownership chains and matching births are recorded, but current ancestry no longer reaches this session; they are left untouched under the host rule. The Codex code-mode host is retained. See `owned-process-audit-final.json`. No claim of complete fixture-process cleanup is made. Only session-owned recorded PIDs may be signalled after ancestry and cwd checks. No name-, port- or base-SHA-based process termination, push, deploy, server restart, fetch, install, storage publication, paid API or child agent is used.

## GBDCpinRF lesson

An encoder cap is not an immutable publication's source size. Derive row variant dimensions from verified headers and pick a chain that actually contains the required mip. A decal factory must begin in an acquired pool rather than assuming the first catalog row has a reservation. Successful no-copy pixels and initial fit still do not prove mandatory in-radius demand fits every scripted view; preserve rejection evidence and withhold the repin certificate.

STATUS: NO-GO: T2M/T3 residency admission fails; T2M restore raises page errors
