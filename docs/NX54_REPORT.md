NX54_HOME_MATERIAL_V1

NX54 / NXMa adds an optional synchronous material port to G7 home scenes. Installation belongs to NXMb; the page library and central composition remain NX19/I1 responsibilities. This delivery changes only `js/interior/home.js`, adds `js/interior/home_material_port.js`, and adds the requested tests, text fixtures and this report.

Immutable BASE_SHA: `0ed513bc29fc3bdec6c5f07badfd125d2079e228` (`noibo` at admission). Branch: `mac/NXMa`. Host: native arm64 macOS. Evidence root (OUT): `/Users/macstudio/hp-world-work/jobs-out/NXMa`. Input: `OUT/input/NXMa-in`. Input verification passed: 9 manifest files, 864832 bytes; all 33 normalized host-source hashes matched `facts.json` before production edits. The input archive was extracted under OUT with a 60-second subprocess timeout; `evidence.tar.gz` was never extracted.

The G7F, XB3B and NX04 dependencies are verified ancestors of BASE_SHA. `OUT/requires-log.txt` records the corresponding `NOIBO_MERGED` verification lines and exact merge SHAs; these are ancestry checks, not invented historical log messages. Read-only guidance used: `CLAUDE.md`, `KNOWLEDGE.md` G7/8e/MIG1, `docs/gfx/XB3_MATERIALS.md`, and supplied D3 SPEC sections 1–4/9–11 plus its data. Committed G7 lighting/material fixes take precedence, including metalness 0.2.

The v1 handoff is:

```js
const port = await createHomeMaterialPort({library, profile, signal});
const view = createHomeScene({furniture, houseId, cell, tier, materialPort:port});
// The caller may share port between scenes.
view.dispose();
port.dispose(); // Caller owns this lifetime; scenes never dispose it.
```

`HOME_MATERIAL_PORT_VERSION` and `HOME_MATERIAL_PORT_ADAPTER_VERSION` are 1. The adapter imports only Three. It accepts the supplied library/profile and never creates, reconfigures or disposes a page library. `HOME_MATERIAL_IDS` is frozen and exactly `{metal:'flat:metal'}`. Missing, extra, inherited/custom-prototype, symbolic-extra or different mappings fail with TypeError before acquire. T2M requires a T2 scene; other profiles match their numeric tier.

The consumer reads `opts.materialPort` only on the v2 path and validates its version, synchronous methods, ready stats/profile and closing state before allocating a scene. Every static batch is fully transformed and painted before bind, has no parent and no `instanceColor`, and binds before root.add or render, including cell/layout rebuilds. Local routes then use the original final Color in setColorAt; converted routes never allocate instanceColor. The legacy no-options path does not inspect the port.

The frozen descriptor contains:

| Field | v1 value |
| --- | --- |
| cellId/materialClass/tier/primitive | Actual G7 cell, class, numeric tier, b/c/p primitive |
| finish/cutaway | Nullable finish ID; boolean cutaway flag |
| paint | One frozen normalized sRGB triplet per instance, from the final lerped Color.getRGB({}, THREE.SRGBColorSpace) |
| g7Radii/map | Actual attribute/texture identity; null map when absent |
| uvMetres | Existing world-plane metre divisor: fabric .5, gach_bong .8, gach_the .48, men_60 .6, otherwise 1; null for untextured surfaces and original plane-UV decals |
| state | Actual material type, opacity, transparent, depthWrite, side, forceSinglePass, blending, toneMapped, alphaTest; roughness, metalness, envMapIntensity where applicable |

The adapter validates identities, finite/ranged values, exact cardinalities, primitive geometry type, positive finite transforms, unparented meshes, matching state/profile and one bind per mesh. It does not mutate descriptors or shared source materials. Only opaque, untextured, non-cutaway metal converts. Valid local MeshStandardMaterial surfaces remain supported. Local reasons, in precedence order, are `cutaway`, `textured`, `unmapped_class`, `non_opaque`.

Every converted batch gets its own clone. A source facade with empty userData avoids Material.copy serializing borrowed texture payloads. Gfx metadata and uniform wrappers are scoped per clone; gfxWet retains the page uniform identity. Source onBeforeRender and extension hooks remain active. Source onBeforeCompile runs with the clone as receiver. Checked anchors reject missing or ambiguous substitutions, including both roughness paths and the metalness path. Preflight uses real ShaderLib.standard source without a GPU. The shader restores `gfxAlbedoLin = vGfxTint;` immediately before `float gfxExposure=`, after the metal luminance clamp. This preserves dark black/green/teal paint. G7 taper and normal correction are retained. Clone state is DoubleSide, roughness .42, metalness .2, envMapIntensity .35, with the remaining descriptor state copied exactly.

Before prepare, the adapter sets mesh.userData.gfxMaterialId to flat:metal. Each instance uses setInstance with the unquantized paint triplet, shelter 1, mode 0, offset [0,0]. Tests verify every gfxAux and gfxTint value against paintLinear. The transfer reference is the specified sRGB triplet; Three's transfer approximation is not replaced with hex quantization or a different linear-colour reference.

Keys are `srcKey + '|nx54-v1:metal:' + primitive`, with one key per primitive for a fixed source/profile. The six cells use b/c metal batches, two distinct keys per profile. Animation, lighting and ordinary frame updates do not bind again, allocate resources or create additional keys.

Scenes own geometries, local legacy materials, maps, canvases and binding releases; adapters own clones and their one lease. Port clones/source materials are excluded from resources(). Bindings release before scene resources on rebuild, dispose and failure. Constructor Nth-bind failure releases successful bindings once, cleans partial resources and rethrows. A rebuild bind failure cleans the partial build and rebuilds once locally, retaining `mode:'local', reason:'bind_failed'` through later updates with no retry. Tagged late shader failures also fall back locally once in render, including hooks throwing null, undefined or a string; unrelated renderer errors propagate. No build/update/render path is async.

Abort/dispose closes binds, waits for live/in-progress bindings before releasing the adapter lease, and is idempotent. Tests cover pre-abort, waiting/rejected ready, rejected/late acquire, abort after readiness and during bind, source/prepare/setInstance failure, double disposal and two simultaneous scenes. Disposed-library release failures are caught and recorded as `leaseReleased:'library_disposed'`. A real NON-flat catalog sibling retains its exact live place/layer after home release plus port disposal, then returns to null only when its own lease is released. Flat-only acquisition performs zero texture loads and queues zero uploads even with a manifest-backed real pool. No tick or foreign-lease release occurs.

`scene.materialStats()` reports live static routes/counts by class and local reason, binding count, mode/reason, and local actors separately (`actors.local` counts batches, `actors.instances` counts body-part instances). `port.stats()` reports profile, closing, leaseReleased, live counts by class/reason and totals of successful bindings. Both expose no account data. Existing resources()/canvases() and no-port APIs are preserved. Page extension hooks must be registered before binding a fixed source/profile.

Validation evidence:

| Check | Result / evidence |
| --- | --- |
| Intended BASE red, before production edits | `OUT/base-red.log`: 1 pass / 1 fail / 0 skips. Failure is the real ward ignoring the port before render; no missing import. |
| Final test file on BASE, focused interface/no-port cases | `OUT/base-red-final.log`: same intended assertion failure; no-port signatures pass; 0 skips. Only new tests/fixtures were overlaid on the archive. |
| Frozen BASE fixture | 25 entries: legacy plus six cells × T0–T3, each with initial/day/night-off/night-on states. Mesh names/counts, geometry/index hashes, matrices/colours, material types/state/cache keys, map recipes and lights contain no UUIDs. SHA256 `774f03022b645210867b894b7693f4c8ed4ca7b07a4530212713a177b9afe2fc`; 5118694 bytes. Generated from the immutable BASE archive before production edits, never regenerated from candidate. |
| New suite | `OUT/final-green.log`: 23 pass, 0 fail, 0 skips. Real T1/T3 library, ShaderLib composition, all lifecycle/failure cases, local features and T0–T3 full layouts. |
| Unchanged G7/POL1 suites | `OUT/unchanged-g7-pol1.log`: 17 pass, 0 fail, 0 skips. |
| Required host selector | `OUT/test-select-run.log`: full=false, 62/1261 files; literal result below. |
| Final supplied selector | `OUT/test-select-final.log`: full=false, 62/1261 files; 648 pass / 20 base/env failures / 11 existing skips, literal result below. |
| Diagnostic, candidate once; BASE comparison | Both valid commands exit 1 with the same 7 console 404 problems; both reach tier 1, all traffic invariants zero. Zero new problems; see `OUT/diag-comparison.json` and the transport/audio qualifications below. CPU/software evidence only. |
| Final scope, hashes, Requires/Provides, brand scan | PASS; `OUT/self_review.md`, `OUT/contract-audit.json`, `OUT/deliverable-hashes.json`, `OUT/untracked-audit.json`, zero brand hits with the unchanged allowlist. |

Literal host-selector result:

```text
TEST_SELECT pass=646 fail=20 files=62 ms=494461 skip=11
```

Literal final supplied-selector result, after the non-Error recovery review fix:

```text
TEST_SELECT pass=648 fail=20 files=62 ms=373275 skip=11
```

Named BASE reruns classify every selected failure as `base/env`, with no new deliverable failure. `OUT/failure-classification.json` compares names and error signatures, including complete source-context sets and SENS1 hashes. The 20 failed results include the parent aggregate of failing NX21 controls. The host and supplied selector tools are byte-identical (SHA256 `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`). No full-suite fallback ran.

| Existing failing file(s) | BASE match / evidence |
| --- | --- |
| tests/e10_hermetic_census.test.mjs | Existing `tests/npc5/nk1b.test.mjs: host path`; `OUT/base-e10.log` |
| tests/sensitive_sites.test.mjs | Existing js/jobs4/port/crane.js hash mismatch, same actual/expected SHA256; `OUT/base-selected-failures.log` |
| tests/v2/g3a_isolation.test.mjs, g3c_isolation.test.mjs, nx21_port_isolation.test.mjs | Same `NX21_CRANE_LAYOUT: 390x844 host rectangles predictor clipped outside stage`, corresponding positive-control/source-export failures and aggregate proof-matrix failure; `OUT/base-selected-failures.log` |
| tests/v2/i1e_activation.test.mjs | Same ENOENT scandir /proc on macOS; `OUT/base-selected-failures.log` |
| tests/pages/build_pages.test.mjs, glb_parts.test.mjs | Same existing source-context error sets in named HEAD-plan and stub-only dry-run tests; `OUT/base-pages-failures.log` |

The base archive has no .git/worktree registration. E10's read-only git ls-files census used a private BASE index. Named page tests used isolated metadata in OUT with detached HEAD=BASE_SHA, private index, and read-only object alternates; no shared refs were changed. `OUT/base-selected-failures.log` also preserves extra archive-without-Git limitations from the first rerun, rather than claiming those are matching candidate failures. I1e's two owned fixture processes were terminated only after the test had recorded its failure, so the selector could continue; cleanup receipts retain that action. Existing selected skips remain visible. Existing tests were never edited or weakened.

The diagnostic candidate ran exactly once with the requested flags. Candidate/valid BASE hpReady were 13839/13881 ms, start-ready 25304/25253 ms; both had 74 vehicles, 36 walkers and zero reported traffic invariant violations. Both raw exits are 1 because of seven console 404 errors. Missing resource families are native GLBs, horizon land texture and ambience audio. Candidate selected street ambience while the later BASE selected rain ambience through the unchanged weather-dependent mixer. Direct BASE HEAD probes return 404 for both exact audio paths; both files are absent in both trees, and audio/weather/catalog source hashes match (`OUT/diag-base-audio-probe.json`). This is inherited missing input, not a newly introduced resource. No assets were downloaded.

The first BASE diagnostic attempt is retained separately as `OUT/diag-base.log/.json`: two module connection resets caused bootstrap timeout, so its world checks are NOT RUN. BASE alone was rerun with the same diagnostic argv using a larger static-server connection queue (128); valid comparison is `OUT/diag-base-final.log/.json`. Every server/browser child was job-owned and cleaned in finally; teardown/port checks are in `OUT/diag-comparison.json`. The software renderer reports SwiftShader; none of these numbers certify hardware GPU speed, Metal rendering or VRAM. The final non-Error hook fix affects only the optional adapter, which was not requested by the default diagnostic import graph; the expanded new suite and final selected rerun cover it. The default world/no-port runtime served by the one candidate diagnostic is unchanged by that fix.

Geometry/cost/residency evidence is printed as NX54_ROUTE_COST_TABLE, NX54_FULL_BUDGET_TABLE and NX54_RESIDENCY_TABLE in final-green.log. All six cells have identical port/no-port calls, triangles and transforms. Full-layout coverage includes 32-item apartments, 80-item spread townhouses, concentrated 80-bonsai layouts and maximum residents at every tier. The inherited concentrated T0 first-floor case remains 12 calls / 10494 triangles, under the 40/12000 hard budget and above the existing 75% triangle target; no budget was changed. T1/T3 node fixture pool allocation stays exactly 17664/21504 bytes before/after home work (capacities 8, token-backed fixture), pending uploads 0. These are library accounting/scene-graph checks, not measured VRAM or GPU timing.

Reproduction commands (run from the worktree unless marked BASE):

```sh
node "$INPUT/deadline.mjs" 60 node "$INPUT/check-inputs.mjs"
node "$INPUT/deadline.mjs" 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx54_home_material_port.test.mjs
node "$INPUT/deadline.mjs" 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g7_scene.test.mjs tests/v2/g7_polish.test.mjs tests/pol1_ui.test.mjs
node "$INPUT/deadline.mjs" 120 node "$INPUT/primer/test_select.mjs" --base "$BASE_SHA" --json
node "$INPUT/deadline.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base "$BASE_SHA" --run
node "$INPUT/deadline.mjs" 1800 node "$INPUT/primer/test_select.mjs" --base "$BASE_SHA" --run
node "$INPUT/deadline.mjs" 600 node tools/diag.mjs --software --quality lite --port 8177
```

The diagnostic is run with the native Mac preload and unchanged QA tools, a job-owned bounded loopback server and finally teardown. No launch shim, dependency/asset downloads, push, deploy, release, server restart or child agents are part of this delivery. All production paths outside the two allowed files remain read-only, including content/gfx, gfx, integration/host constructors, generators, budgets and KNOWLEDGE.md. Activities, Board API v1, fish/kite hold split and real place names are preserved.

Append-ready KNOWLEDGE note (not written to the read-only notebook):

> NX54/NXMa: G7 homes accept a ready optional v1 synchronous materialPort before scene allocation. Only opaque untextured non-cutaway metal maps to flat:metal, using per-batch clones with G7 BRDF, taper/normal correction, final sRGB triplets, shelter 1 and an absolute-paint override immediately before gfxExposure. Other classes remain local. Scenes release bindings before owned resources; rebuild/compile failures retire the scene's port route once with bind_failed. Caller owns the shared port and page library; port closure defers its one lease until all scenes release. NXMb installs this bridge through NX19/I1. Frozen BASE parity, real-library CPU shader/lifecycle/budget evidence does not certify hardware GPU performance.

STATUS: GO
