# XB13 — legacy draw-call diet

2026-11-05. Base: `fb79670`, the archive root tagged locally as `noibo`; the historical `e230f508` is not available in this box. No push, deploy, dependency installation or sub-agents. Evidence is under `/work/evidence/xb13/`.

**NO-GO for Stage 1 acceptance.** The census, guarded entry point, QA-only A candidate, opt-in T2M experiment and tests are delivered. No class is enabled by default; the required draw-call reduction and strict image identity were not achieved.

## Scope and implementation

The flag is default OFF: `gfx2=1` or a case-sensitive comma token `diet` enables the entry point. No localStorage, menu, profile module, input-based quality, shader code, look parameter or Three.js revision changes. Four added lines / zero deletions in `js/world.js`, committed separately; all other code lives in the allowed new diet files.

No diet class is enabled by default: A is retained only behind local `gfx2=diet&dietOnly=A`. The T1 candidate replaces zero meshes and fails its build/saving gates. The normal enabled entry point is a scene-preserving no-op; the separate QA T2M shadow rule remains opt-in. Day candidate runs explicitly use dietOnly=A; night and T2M runs measure the final default class selection.

A carries the same material instance, all supported typed attributes, normal/tangent transforms and mirrored winding into world-space cell geometry. It rejects all unsafe/owned/hidden/dynamic cases and transactions without a net object reduction. `lmp_` sources are isolated by landmark id; multi-material landmarks remain excluded. The actual roadnet instance is the sole audited shader allowlist, limited to identity consumers and its known attributes/cache key/texture. LampGlow Lambert sources are excluded from A, preserving the exact vertex scan used by lamp pools. Source buffers are never disposed while external handles may reference them. Private entropy restores Math.random even on errors.

B/C/D/E are not implemented. Instance tests verify that diet never overwrites the visibility, matrices or colours owned by instcull/trees/props/activities. The T2M rule is local QA only and executes once before A, after the old merges.

## Measurement method and limitations

One Chromium per census invocation, service workers blocked, seed 314159, D13 camera/clear-weather/time setup, traffic off, tree wind zero, hidden player, 1280×720. All 39 views comprise 24 std + 2 high + 8 far + 5 street. Existing X0b subsystem rules and known roots are reused without stamping scene metadata; material names refine flattened cellAtlas/cellmat buildings. Unknown prefixes remain unknown. Attribution sums match synchronous renderer main calls and triangles in all 156 base/candidate views (attribution_audit.json).

The provided box has only lite payloads. T3 and the T2 control also request assets/n2s/N1_body_male.glb, which is absent; the server records that 404 in missing even though requestfailed and console/page error lists are empty. Zero page errors therefore do not establish a complete asset payload. The static server shares those untracked files into the base worktree and records every full→lite fallback. T3 is therefore a geometry proxy, not the full-asset host result. No GPU-time or FPS conclusions are drawn. Geometry bytes deduplicate backing ArrayBuffers and exclude textures, render targets and driver allocation.

The launch inventory is browser_runs.json: 15 total launches including the initial failed diagnostic, two discarded T1 attempts, the interrupted T2 experiment and the standalone diagnostic pair. No concurrent Chrome or extra reboot was used. Two preliminary T1 boots were discarded (partial raw JSON retained) after continuous RAF rendering queued SwiftShader work and asynchronous publication changed the scene. The final harness pauses unsolicited RAF work, waits for deferred landmark construction and executes a fixed game update per view after 1.8 s settling. Measured main-pass callbacks are restored before the forced-shadow full pipeline. T3 count-only main uses a 1×1 scissor while full screenshots retain the viewport. T1 without post/shadow needs only its main render. These deviations from live D13 and asynchronous HLOD/CITYX/actor population limit strict identity evidence.

The legacy HUD hide list leaves coach-overlay visible. css/coach.css defines its 1.5-second coach-breathe pulse and gold #ffe17b ring; js/coach/index.js expands the target rectangle by five pixels. This supplies a concrete UI-motion confound for viewport-corner differences. It is not depth-precision noise and no gate is relaxed. Host captures should control this overlay before repeating identity gates. Interior differences remain unresolved.

CIEDE2000 uses decoded sRGB→linear RGB→D65 XYZ/Lab. Five published reference pairs, symmetry and identical-image checks pass. Compare-self T1: 39 exact count/hash matches and 24 exact decoded images. Large failing difference fields use an enclosing scaled crop; all cluster coordinates remain in JSON. This does not certify individual depth-fighting explanations.

## Acceptance ledger

| Gate | Result | Evidence / practical limit |
|---|---|---|
| New tests fail on base / pass final | PASS | Four copied test files fail on base; all 48 final tests pass. |
| Flag-OFF source hooks | PASS | Removing exactly four added lines reproduces base world.js SHA-256; new modules consume no random values at import. This is source/structural evidence, not a pixel certificate. |
| Flag-OFF counts and pixels | FAIL | T1 count tuples 10/39 and decoded images 13/24 exact; T3 9/39 and 14/24. Shader-key sets are exact in all 39 views per tier. |
| T1 required main median / p90 ratios | FAIL | Forced A: 1.01613 / 1.00274, against 0.70 / 0.75. A replaces zero meshes. |
| T3 required main / full median ratios | FAIL | Forced A: 0.89123 / 0.95161, against 0.75 / 0.75. |
| No worse view / triangle cap / bytes / programs | MIXED | T3 candidate passes these numerical limits; T1 observed deltas fail despite zero A replacements. Treat uncontrolled deltas as failed evidence, not A savings. |
| Candidate build cost | FAIL | T1 399.0 ms / 17.37% of base freeze; T3 449.6 ms / 20.06%. A remains QA-only; no idle publisher is shipped. |
| Tick body p95 | PASS (inactive path) | Measured p95 at most about 0.1 ms; B is unimplemented, so this is a throttled no-op body, not CPU-submit savings. |
| Class A visual gate, day | FAIL | Both tiers fail strict identity. All >4-pixel day clusters are indexed in visual_findings.json; interior differences remain unresolved. |
| Night default ON/OFF control | FAIL | Six views each complete. Default ON makes no transform, but the harness still produces count/image differences. This does not test A at night. |
| T2M caster experiment | INCOMPLETE, report only | Control 24/24; experiment interrupted at 10/24. See the separate T2 section; no identity gate is waived for A. |
| Phone gaps and owners | DONE | Both measured base and quarantined-candidate proxies are reported; other remains 13–14%, above the 5% attribution goal. |
| Whole suite, matched test names | PASS with inherited failures | 0 new failing names and 0 unmatched names after base dependency/fixture replays; 87 final failing names are inherited. |
| waterbfs / standalone diag | MATCHED inherited diag failure | waterbfs 5/5 identical; diag has the same missing committed herokit fixture in base/final, with no JS problems. |
| Patch scope / hook budget | PASS | Only allowed paths; world.js +4 / -0. KNOWLEDGE.md receives one append-only section. |

No valid SwiftShader noise floor was established. Replaying the first base T3 view after the route changed scene population (2361→2966 objects, 272→292 main calls), so that replay cannot excuse any pixel difference. Full-size PNGs remain outside evidence under /work/tmp. Exported thumbnails are consolidated to the six worst views per source run in thumbnails/; thumbnail_manifest.json records selection and rewritten comparison references. Every crop remains in its comparison directory.

## Baseline census

### TIER 1: 39/39 views; completed=True

Main median 310; full median 310. Core34 median 335 versus historical 382 (0.8770×); street5 median 240.

| Prefix | Material | First blocker | Calls summed | Per-view median |
|---|---|---|---:|---:|
| mrgm1 | MeshLambertMaterial | already merged | 1676 | 30 |
| mrg00 | MeshLambertMaterial | already merged | 1373 | 30 |
| mrg10 | MeshLambertMaterial | already merged | 1188 | 26 |
| (unnamed) | MeshLambertMaterial | single-in-bucket | 1176 | 20 |
| roads | MeshPhongMaterial | non-Lambert | 1029 | 22 |
| sidewalk | MeshPhongMaterial | non-Lambert | 968 | 21 |
| fab_main | MeshLambertMaterial | noMerge | 868 | 20 |
| (unnamed) | MeshLambertMaterial | dyn | 606 | 15 |
| mrgm0 | MeshLambertMaterial | already merged | 578 | 13 |
| (unnamed) | MeshBasicMaterial | non-Lambert | 339 | 6 |
| (unnamed) | MeshLambertMaterial | transparent | 273 | 4 |
| (unnamed) | MeshLambertMaterial | array material | 252 | 6 |
| (unnamed) | MeshLambertMaterial | farHide | 199 | 3 |
| mrgm0 | MeshLambertMaterial | attribute set | 159 | 1 |
| lm_ubnd | MeshLambertMaterial | single-in-bucket | 76 | 0 |
| water | MeshStandardMaterial | dyn | 72 | 2 |
| garden_lawn | MeshLambertMaterial | attribute set | 70 | 0 |
| (unnamed) | SpriteMaterial | non-Lambert | 47 | 1 |
| lm_thcsnq | MeshLambertMaterial | single-in-bucket | 42 | 2 |
| lm_thcstp | MeshLambertMaterial | single-in-bucket | 42 | 2 |
| char1 | MeshStandardMaterial | non-Lambert | 40 | 0 |
| horizon_ground | MeshLambertMaterial | single-in-bucket | 39 | 1 |
| horizon_bridges_ports | MeshLambertMaterial | single-in-bucket | 39 | 1 |
| sky_dome | ShaderMaterial | non-Lambert | 39 | 1 |
| props_cables | ShaderMaterial | non-Lambert | 39 | 1 |

| Budget group | Main-call sum | Share | Provisional T1/T2M share |
|---|---:|---:|---:|
| kits | 6313 | 42.54% | 35.0 |
| other | 1953 | 13.16% | unassigned |
| traffic_npc_actors | 854 | 5.75% | 15.0 |
| street | 2986 | 20.12% | 15.0 |
| water_sky_hlod_cityx | 370 | 2.49% | 10.0 |
| veg | 484 | 3.26% | 10.0 |
| landmarks | 1880 | 12.67% | 10.0 |

| Drift metric | Current | Historical | Ratio |
|---|---:|---:|---:|
| coreMainMedian | 335 | 382 | 0.8770 |
| coreMainMax | 931 | 1004 | 0.9273 |
| coreTrisMedian | 1237771 | 1193736 | 1.0369 |
| coreFullMedian | 335 | None | — |
| coreFullMax | 931 | None | — |

| Fine subsystem | Main-call sum | Share |
|---|---:|---:|
| buildings | 6313 | 42.54% |
| other | 1953 | 13.16% |
| actors | 713 | 4.80% |
| ground | 225 | 1.52% |
| water | 94 | 0.63% |
| street | 2761 | 18.61% |
| veg | 484 | 3.26% |
| landmarks | 1880 | 12.67% |
| traffic | 60 | 0.40% |
| npc | 81 | 0.55% |
| hlod | 237 | 1.60% |
| sky | 39 | 0.26% |

Top untagged prefixes: `[["(unnamed)", 1934], ["mesh", 19]]`. The ≤5% other target is not met if the table shows more; no guessed ownership is substituted.

### TIER 3: 39/39 views; completed=True

Main median 285; full median 372. Core34 median 300 versus historical 311 (0.9646×); street5 median 213.

| Prefix | Material | First blocker | Calls summed | Per-view median |
|---|---|---|---:|---:|
| mrgm1 | MeshLambertMaterial | already merged | 1733 | 37 |
| roads | MeshPhongMaterial | non-Lambert | 1029 | 22 |
| sidewalk | MeshPhongMaterial | non-Lambert | 968 | 21 |
| (unnamed) | MeshLambertMaterial | single-in-bucket | 940 | 13 |
| fab_main | MeshLambertMaterial | noMerge | 868 | 20 |
| (unnamed) | MeshLambertMaterial | dyn | 606 | 15 |
| mrg10 | MeshLambertMaterial | already merged | 500 | 11 |
| mrg00 | MeshLambertMaterial | already merged | 348 | 5 |
| (unnamed) | MeshBasicMaterial | non-Lambert | 339 | 6 |
| (unnamed) | SpriteMaterial | non-Lambert | 292 | 6 |
| (unnamed) | MeshLambertMaterial | transparent | 273 | 4 |
| (unnamed) | MeshLambertMaterial | array material | 252 | 6 |
| (unnamed) | MeshLambertMaterial | farHide | 136 | 2 |
| mrgm1 | MeshLambertMaterial | attribute set | 103 | 1 |
| char1 | MeshStandardMaterial | non-Lambert | 89 | 0 |
| lm_ubnd | MeshLambertMaterial | single-in-bucket | 76 | 0 |
| traffic-helmet | MeshStandardMaterial | instanced | 73 | 0 |
| water | MeshStandardMaterial | dyn | 72 | 2 |
| garden_lawn | MeshLambertMaterial | attribute set | 55 | 1 |
| lm_thcsnq | MeshLambertMaterial | single-in-bucket | 42 | 2 |
| lm_thcstp | MeshLambertMaterial | single-in-bucket | 42 | 2 |
| horizon_ground | MeshLambertMaterial | single-in-bucket | 39 | 1 |
| horizon_bridges_ports | MeshLambertMaterial | single-in-bucket | 39 | 1 |
| sky_dome | ShaderMaterial | non-Lambert | 39 | 1 |
| props_cables | ShaderMaterial | non-Lambert | 39 | 1 |

| Budget group | Main-call sum | Share | Provisional T1/T2M share |
|---|---:|---:|---:|
| kits | 4069 | 31.05% | 35.0 |
| traffic_npc_actors | 1238 | 9.45% | 15.0 |
| street | 3069 | 23.42% | 15.0 |
| water_sky_hlod_cityx | 512 | 3.91% | 10.0 |
| veg | 553 | 4.22% | 10.0 |
| other | 1820 | 13.89% | unassigned |
| landmarks | 1843 | 14.06% | 10.0 |

| Drift metric | Current | Historical | Ratio |
|---|---:|---:|---:|
| coreMainMedian | 300 | 311 | 0.9646 |
| coreMainMax | 727 | 706 | 1.0297 |
| coreTrisMedian | 2455563 | 2169625 | 1.1318 |
| coreFullMedian | 483 | 467 | 1.0343 |
| coreFullMax | 796 | 782 | 1.0179 |

| Fine subsystem | Main-call sum | Share |
|---|---:|---:|
| buildings | 4069 | 31.05% |
| actors | 721 | 5.50% |
| ground | 216 | 1.65% |
| water | 94 | 0.72% |
| street | 2853 | 21.77% |
| veg | 553 | 4.22% |
| other | 1820 | 13.89% |
| landmarks | 1843 | 14.06% |
| traffic | 149 | 1.14% |
| npc | 368 | 2.81% |
| hlod | 379 | 2.89% |
| sky | 39 | 0.30% |

Top untagged prefixes: `[["(unnamed)", 1801], ["mesh", 19]]`. The ≤5% other target is not met if the table shows more; no guessed ownership is substituted.

## Class decisions

| Candidate | T1 measured opportunity | Decision |
|---|---|---|
| A_plain | {"sum": 122, "median": 2, "shareOfMainSum": 0.008221024258760107} | Implement and gate A |
| A_roadnet | {"sum": 2064, "median": 44, "shareOfMainSum": 0.13908355795148247} | Implement and gate A |
| D_self_managed | {"sum": 922, "median": 29, "shareOfMainSum": 0.062129380053908355} | Owner follow-up only |
| E_far_hide | {"sum": 207, "median": 4, "shareOfMainSum": 0.01394878706199461} | Skip: below threshold or unsafe ownership |
| E_sign_named | {"sum": 200, "median": 5, "shareOfMainSum": 0.013477088948787063} | Skip: below threshold or unsafe ownership |
| C_duplicate_upper_bound | {"sum": 225, "median": 3, "max": 24, "excludesArrayMaterialGroupDraws": true} | Skip: below threshold or unsafe ownership |
| optimistic_all_candidate_calls_removed | {"views": 39, "completed": true, "mainMedian": 260, "baseMedian": 310, "medianRatio": 0.8387096774193549, "note": "Not a proof over every possible transform: all identified A/E calls removed for free, plus residual Lambert duplicate upper bound; ignores safety and per-cell replacement cost."} | Bound only, not a transform |

T3 candidate evidence: `{"A_plain": {"sum": 138, "median": 3, "shareOfMainSum": 0.010531135531135532}, "A_roadnet": {"sum": 2064, "median": 44, "shareOfMainSum": 0.1575091575091575}, "D_self_managed": {"sum": 1092, "median": 35, "shareOfMainSum": 0.08333333333333333}, "E_far_hide": {"sum": 144, "median": 2, "shareOfMainSum": 0.01098901098901099}, "E_sign_named": {"sum": 211, "median": 6, "shareOfMainSum": 0.0161019536019536}, "C_duplicate_upper_bound": {"sum": 225, "median": 3, "max": 24, "excludesArrayMaterialGroupDraws": true}, "optimistic_all_candidate_calls_removed": {"views": 39, "completed": true, "mainMedian": 227, "baseMedian": 285, "medianRatio": 0.7964912280701755, "note": "Not a proof over every possible transform: all identified A/E calls removed for free, plus residual Lambert duplicate upper bound; ignores safety and per-cell replacement cost."}}`.


C numbers are an upper bound from geometry/material reuse among drawn Mesh objects, excluding material arrays. They still include possible post-freeze owners; actual safe savings can only be smaller. E has no convincing ≥3% median-call opportunity in this baseline, which already includes an A6 shop-sign atlas. D is prohibited in this job despite its measurable share.

Class B empty-object upper bounds: `{"1": {"emptyMedian": 46, "emptyMax": 84, "sceneObjectsMedian": 2376, "emptyShareMax": 0.035398230088495575, "submittedMedian": 309, "note": "All empty objects are an upper bound; registered instcull, trees and props already own their visibility. No B mutation implemented."}, "3": {"emptyMedian": 34, "emptyMax": 78, "sceneObjectsMedian": 2294, "emptyShareMax": 0.034046268005237884, "submittedMedian": 284, "note": "All empty objects are an upper bound; registered instcull, trees and props already own their visibility. No B mutation implemented."}}`. Even all empty objects are below 5% of scene objects in every base view; existing visibility owners already suppress their submission. No B savings are claimed.

T1 A run stats: `{"on": true, "classes": {"A": {"meshesIn": 0, "meshesOut": 0, "callsSavedEst": 0, "candidates": 105, "materialAllowlist": 1, "groupsRejectedNoSaving": 1}}, "buildMs": 399, "extraGeoBytes": 0, "excluded": {"lookup name": 4, "dyn ancestor": 86, "noMerge": 5, "farHide": 91, "object type": 78, "transparent": 24, "array material": 4, "onBeforeCompile": 106, "hidden": 2, "renderOrder": 1, "landmark lookup prefix": 23}, "shadow": {"on": false, "casters": 0, "triangles": 0}, "tick": {"n": 44, "p95": 0, "max": 0.09999999403953552}}`.

T3 A run stats: `{"on": true, "classes": {"A": {"meshesIn": 100, "meshesOut": 49, "callsSavedEst": 51, "candidates": 105, "materialAllowlist": 1, "groupsRejectedNoSaving": 0}}, "buildMs": 449.59999999403954, "extraGeoBytes": 9188954, "excluded": {"lookup name": 4, "dyn ancestor": 86, "noMerge": 5, "farHide": 46, "object type": 78, "transparent": 24, "array material": 4, "onBeforeCompile": 84, "hidden": 208, "renderOrder": 1, "landmark lookup prefix": 23}, "shadow": {"on": false, "casters": 0, "triangles": 0}, "tick": {"n": 43, "p95": 0.09999999403953552, "max": 0.10000000894069672}}`.

A was selected first because the audited roadnet candidate contributes median 44 calls at both tiers (13.91%/15.75% of summed main calls). Plain non-Lambert leftovers contribute median 2/3; C and E are below the 3% call threshold and B below 5% of visited objects. Implementing those smaller candidates cannot be credited as a path to the required ratios from this census.

## Measured candidate summary

These are explicit local QA A runs. A is disabled in the final default path, so these savings are not advertised for plain gfx2=diet. Object submission counts are a CPU-work proxy, not measured CPU submit time.

| Tier | Main median | Full median | Submitted-object median | Direct mesh replacement | Geometry bytes added by A | Build ms / base freeze | Tick body p95 / max ms |
|---|---:|---:|---:|---|---:|---:|---:|
| T1 | 310→315 | 310→315 | 309→314 | 0→0 (estimated 0 calls globally) | 0.000 MiB | 399.0 / 17.37% | 0.000 / 0.100 |
| T3 | 285→254 | 372→354 | 284→254 | 100→49 (estimated 51 calls globally) | 8.763 MiB | 449.6 / 20.06% | 0.100 / 0.100 |

T1 main/p90 call ratios must be ≤0.70/0.75; T3 main/full median ratios must be ≤0.75/0.75. Both tiers fail. Build must be ≤15% of base freeze (T3 also ≤400 ms); both candidates fail the relative limit and T3 fails the absolute limit. No idle rebuild is shipped because A is quarantined. The final default path performs no geometry traversal or transformation.

## Flag-off identity and flag-on gates

The A candidate cannot be credited for asynchronous scene changes. Its T1 build changed zero meshes. Strict flag-off equality is evaluated without excusing UI/compositor or streaming differences. The initial baseline T1 harness rendered one redundant extra frame; subsequent T1 runs omit that render. The current runs record source and harness hashes. The earliest T1 baseline predates harness hashing; its extra render is documented rather than inferred from a nonexistent hash. The six-view night default-on run is a no-transform control, not an A night gate.

### compare_off_t1

Coverage: 39 views / 24 images. Count identity=False; shader-key identity=True; decoded-pixel identity=False; A–C visual gate=False. No-view-more-calls=True; triangle gate=True; max geometry delta=0.000 MiB; max program delta=0.

| Metric | Ratio of medians | Ratio of p90 | Median paired ratio | P90 paired ratio | Worst paired view |
|---|---:|---:|---:|---:|---|
| calls | 1.00000 | 1.00000 | 1.00000 | 1.00000 | {'view': 'pano_001_h270', 'ratio': 1} |
| fullCalls | 1.00000 | 1.00000 | 1.00000 | 1.00000 | {'view': 'pano_001_h270', 'ratio': 1} |
| triangles | 0.99997 | 0.99999 | 0.99999 | 1.00000 | {'view': 'pano_001_h090', 'ratio': 1.0000016863975176} |
| fullTriangles | 0.99997 | 0.99999 | 0.99999 | 1.00000 | {'view': 'pano_001_h270', 'ratio': 1} |
| objects | 1.00000 | 1.00000 | 1.00000 | 1.00000 | {'view': 'pano_001_h270', 'ratio': 1} |
| geometryBytes | 1.00000 | 1.00000 | 1.00000 | 1.00000 | {'view': 'pano_001_h270', 'ratio': 1} |

| View | Main before→after | Full before→after | Main tri ratio | Objects before→after | MiB delta | Exact pixels | ΔE mean / p95 / max |
|---|---:|---:|---:|---:|---:|---:|---|
| pano_001_h270 | 335→335 | 335→335 | 1.00000 | 2361→2361 | 0.000 | 99.99935% | 0.00044 / 0 / 79.20025 |
| pano_001_h090 | 435→435 | 435→435 | 1.00000 | 2417→2417 | 0.000 | 100.00000% | 0 / 0 / 0 |
| pano_007_h090 | 578→578 | 578→578 | 1.00000 | 2361→2361 | 0.000 | 99.99664% | 0.00094 / 0 / 89.51056 |
| pano_014_h180 | 604→604 | 604→604 | 1.00000 | 2361→2361 | 0.000 | 99.99805% | 0.00016 / 0 / 26.99807 |
| pano_021_h270 | 572→572 | 572→572 | 1.00000 | 2389→2389 | 0.000 | 99.99989% | 0.0 / 0 / 0.6853 |
| pano_055_h000 | 456→456 | 456→456 | 1.00000 | 2719→2719 | 0.000 | 100.00000% | 0 / 0 / 0 |
| pano_062_h090 | 403→403 | 403→403 | 0.99999 | 2361→2361 | 0.000 | 99.99642% | 0.00052 / 0 / 56.92429 |
| pano_085_h180 | 251→251 | 251→251 | 0.99999 | 2361→2361 | 0.000 | 100.00000% | 0 / 0 / 0 |
| pano_089_h270 | 805→805 | 805→805 | 0.99999 | 2361→2361 | 0.000 | 100.00000% | 0 / 0 / 0 |
| pano_092_h000 | 201→201 | 201→201 | 0.99998 | 2372→2372 | 0.000 | 99.99588% | 0.00072 / 0 / 71.82487 |
| pano_102_h090 | 480→480 | 480→480 | 0.99999 | 2372→2372 | 0.000 | 99.99653% | 0.00056 / 0 / 73.38746 |
| pano_141_h000 | 616→616 | 616→616 | 0.99999 | 2400→2400 | 0.000 | 100.00000% | 0 / 0 / 0 |
| pano_150_h090 | 500→500 | 500→500 | 0.99999 | 2372→2372 | 0.000 | 100.00000% | 0 / 0 / 0 |
| pano_190_h180 | 104→104 | 104→104 | 0.99996 | 2372→2372 | 0.000 | 100.00000% | 0 / 0 / 0 |
| pano_457_h270 | 306→306 | 306→306 | 0.99998 | 2372→2372 | 0.000 | 99.99924% | 2e-05 / 0 / 6.74635 |
| pano_071_h180 | 731→731 | 731→731 | 0.99999 | 2428→2428 | 0.000 | 100.00000% | 0 / 0 / 0 |
| cam_spawn | 430→430 | 430→430 | 0.99998 | 2580→2580 | 0.000 | 100.00000% | 0 / 0 / 0 |
| cam_high_center | 454→454 | 454→454 | 0.99998 | 2372→2372 | 0.000 | 99.99989% | 8e-05 / 0 / 78.33549 |
| cam_high_lake | 227→227 | 227→227 | 0.99997 | 2372→2372 | 0.000 | 99.99740% | 0.00031 / 0 / 48.4893 |
| cam_street_low | 310→310 | 310→310 | 0.99997 | 2486→2486 | 0.000 | 100.00000% | 0 / 0 / 0 |
| game_1 | 316→316 | 316→316 | 0.99997 | 2517→2517 | 0.000 | 99.99957% | 2e-05 / 0 / 8.19836 |
| game_3 | 361→361 | 361→361 | 0.99997 | 2429→2429 | 0.000 | 100.00000% | 0 / 0 / 0 |
| game_6 | 335→335 | 335→335 | 0.99997 | 2429→2429 | 0.000 | 100.00000% | 0 / 0 / 0 |
| game_8 | 216→216 | 216→216 | 0.99994 | 2429→2429 | 0.000 | 100.00000% | 0 / 0 / 0 |
| high_0 | 931→931 | 931→931 | 0.99998 | 2373→2373 | 0.000 | — | — |
| high_1 | 875→875 | 875→875 | 0.99998 | 2373→2373 | 0.000 | — | — |
| far_0 | 266→266 | 266→266 | 1.00000 | 2373→2373 | 0.000 | — | — |
| far_1 | 266→266 | 266→266 | 1.00000 | 2373→2373 | 0.000 | — | — |
| far_2 | 266→266 | 266→266 | 1.00000 | 2373→2373 | 0.000 | — | — |
| far_3 | 266→266 | 266→266 | 1.00000 | 2373→2373 | 0.000 | — | — |
| far_4 | 271→271 | 271→271 | 1.00000 | 2433→2433 | 0.000 | — | — |
| far_5 | 214→214 | 214→214 | 1.00000 | 2376→2376 | 0.000 | — | — |
| far_6 | 214→214 | 214→214 | 1.00000 | 2376→2376 | 0.000 | — | — |
| far_7 | 185→185 | 185→185 | 1.00000 | 2376→2376 | 0.000 | — | — |
| street_extra_0 | 240→240 | 240→240 | 0.99995 | 2376→2376 | 0.000 | — | — |
| street_extra_1 | 149→149 | 149→149 | 0.99995 | 2406→2406 | 0.000 | — | — |
| street_extra_2 | 254→254 | 254→254 | 0.99996 | 2404→2404 | 0.000 | — | — |
| street_extra_3 | 248→248 | 248→248 | 0.99995 | 2376→2376 | 0.000 | — | — |
| street_extra_4 | 169→169 | 169→169 | 0.99994 | 2432→2432 | 0.000 | — | — |

Crops: `compare_off_t1_images/`; every >4-pixel cluster's box is in `compare_off_t1.json`. Failed broad changes are not attributed to depth precision without evidence.

### compare_off_t3

Coverage: 39 views / 24 images. Count identity=False; shader-key identity=True; decoded-pixel identity=False; A–C visual gate=False. No-view-more-calls=True; triangle gate=True; max geometry delta=0.000 MiB; max program delta=0.

| Metric | Ratio of medians | Ratio of p90 | Median paired ratio | P90 paired ratio | Worst paired view |
|---|---:|---:|---:|---:|---|
| calls | 1.00000 | 1.00000 | 1.00000 | 1.00000 | {'view': 'pano_001_h270', 'ratio': 1} |
| fullCalls | 1.00000 | 1.00000 | 1.00000 | 1.00000 | {'view': 'pano_001_h270', 'ratio': 1} |
| triangles | 1.00000 | 1.00000 | 1.00000 | 1.00001 | {'view': 'street_extra_4', 'ratio': 1.000006564572969} |
| fullTriangles | 1.00000 | 1.00000 | 1.00000 | 1.00000 | {'view': 'street_extra_1', 'ratio': 1.0000052122425152} |
| objects | 1.00000 | 1.00000 | 1.00000 | 1.00000 | {'view': 'pano_001_h270', 'ratio': 1} |
| geometryBytes | 1.00000 | 1.00000 | 1.00000 | 1.00000 | {'view': 'pano_001_h270', 'ratio': 1} |

| View | Main before→after | Full before→after | Main tri ratio | Objects before→after | MiB delta | Exact pixels | ΔE mean / p95 / max |
|---|---:|---:|---:|---:|---:|---:|---|
| pano_001_h270 | 272→272 | 372→372 | 1.00000 | 2361→2361 | 0.000 | 100.00000% | 0 / 0 / 0 |
| pano_001_h090 | 374→374 | 483→483 | 1.00000 | 2471→2471 | 0.000 | 99.99685% | 0.00052 / 0 / 64.37718 |
| pano_007_h090 | 481→481 | 574→574 | 1.00000 | 2271→2271 | 0.000 | 99.99631% | 0.00108 / 0 / 89.2795 |
| pano_014_h180 | 515→515 | 592→592 | 1.00000 | 2271→2271 | 0.000 | 100.00000% | 0 / 0 / 0 |
| pano_021_h270 | 480→480 | 566→566 | 1.00000 | 2299→2299 | 0.000 | 100.00000% | 0 / 0 / 0 |
| pano_055_h000 | 377→377 | 486→486 | 1.00000 | 2679→2679 | 0.000 | 100.00000% | 0 / 0 / 0 |
| pano_062_h090 | 334→334 | 421→421 | 1.00000 | 2271→2271 | 0.000 | 99.99978% | 1e-05 / 0 / 3.80301 |
| pano_085_h180 | 234→234 | 291→291 | 1.00000 | 2271→2271 | 0.000 | 100.00000% | 0 / 0 / 0 |
| pano_089_h270 | 636→636 | 706→706 | 1.00000 | 2271→2271 | 0.000 | 99.99891% | 0.00012 / 0 / 29.82868 |
| pano_092_h000 | 175→175 | 252→252 | 1.00000 | 2290→2290 | 0.000 | 99.99750% | 0.00034 / 0 / 55.60656 |
| pano_102_h090 | 410→410 | 485→485 | 1.00000 | 2290→2290 | 0.000 | 100.00000% | 0 / 0 / 0 |
| pano_141_h000 | 514→514 | 581→581 | 1.00000 | 2408→2408 | 0.000 | 99.99685% | 0.00051 / 0 / 69.61292 |
| pano_150_h090 | 431→431 | 497→497 | 1.00000 | 2290→2290 | 0.000 | 99.99816% | 0.00014 / 0 / 36.71346 |
| pano_190_h180 | 121→121 | 174→174 | 1.00000 | 2290→2290 | 0.000 | 100.00000% | 0 / 0 / 0 |
| pano_457_h270 | 258→258 | 320→320 | 1.00000 | 2290→2290 | 0.000 | 100.00000% | 0 / 0 / 0 |
| pano_071_h180 | 626→626 | 692→692 | 1.00000 | 2290→2290 | 0.000 | 100.00000% | 0 / 0 / 0 |
| cam_spawn | 384→384 | 495→495 | 1.00000 | 2790→2790 | 0.000 | 100.00000% | 0 / 0 / 0 |
| cam_high_center | 391→391 | 488→488 | 1.00000 | 2612→2612 | 0.000 | 99.99750% | 0.00037 / 0 / 47.11609 |
| cam_high_lake | 228→228 | 303→303 | 1.00000 | 2558→2558 | 0.000 | 100.00000% | 0 / 0 / 0 |
| cam_street_low | 278→278 | 367→367 | 1.00000 | 2734→2734 | 0.000 | 99.97711% | 0.01149 / 0 / 78.37157 |
| game_1 | 293→293 | 607→607 | 1.00000 | 2559→2559 | 0.000 | 100.00000% | 0 / 0 / 0 |
| game_3 | 320→320 | 734→734 | 1.00000 | 2437→2437 | 0.000 | 100.00000% | 0 / 0 / 0 |
| game_6 | 281→281 | 646→646 | 1.00000 | 2291→2291 | 0.000 | 99.99967% | 0.0 / 0 / 0.91823 |
| game_8 | 192→192 | 451→451 | 1.00001 | 2409→2409 | 0.000 | 100.00000% | 0 / 0 / 0 |
| high_0 | 727→727 | 796→796 | 1.00000 | 2291→2291 | 0.000 | — | — |
| high_1 | 680→680 | 740→740 | 1.00000 | 2291→2291 | 0.000 | — | — |
| far_0 | 285→285 | 295→295 | 1.00000 | 2291→2291 | 0.000 | — | — |
| far_1 | 287→287 | 294→294 | 1.00000 | 2291→2291 | 0.000 | — | — |
| far_2 | 285→285 | 297→297 | 1.00000 | 2291→2291 | 0.000 | — | — |
| far_3 | 285→285 | 293→293 | 1.00000 | 2291→2291 | 0.000 | — | — |
| far_4 | 300→300 | 310→310 | 1.00000 | 2527→2527 | 0.000 | — | — |
| far_5 | 231→231 | 236→236 | 1.00000 | 2294→2294 | 0.000 | — | — |
| far_6 | 231→231 | 240→240 | 1.00000 | 2294→2294 | 0.000 | — | — |
| far_7 | 205→205 | 223→223 | 1.00000 | 2294→2294 | 0.000 | — | — |
| street_extra_0 | 213→213 | 273→273 | 1.00001 | 2294→2294 | 0.000 | — | — |
| street_extra_1 | 137→137 | 214→214 | 1.00001 | 2294→2294 | 0.000 | — | — |
| street_extra_2 | 256→256 | 342→342 | 1.00000 | 2562→2562 | 0.000 | — | — |
| street_extra_3 | 222→222 | 303→303 | 1.00001 | 2382→2382 | 0.000 | — | — |
| street_extra_4 | 155→155 | 244→244 | 1.00001 | 2294→2294 | 0.000 | — | — |

Crops: `compare_off_t3_images/`; every >4-pixel cluster's box is in `compare_off_t3.json`. Failed broad changes are not attributed to depth precision without evidence.

### compare_t1

Coverage: 39 views / 24 images. Count identity=False; shader-key identity=False; decoded-pixel identity=False; A–C visual gate=False. No-view-more-calls=False; triangle gate=False; max geometry delta=15.660 MiB; max program delta=1.

| Metric | Ratio of medians | Ratio of p90 | Median paired ratio | P90 paired ratio | Worst paired view |
|---|---:|---:|---:|---:|---|
| calls | 1.01613 | 1.00274 | 1.00000 | 1.00460 | {'view': 'street_extra_3', 'ratio': 1.0443548387096775} |
| fullCalls | 1.01613 | 1.00274 | 1.00000 | 1.00460 | {'view': 'street_extra_3', 'ratio': 1.0443548387096775} |
| triangles | 0.99997 | 1.02663 | 1.00000 | 1.03414 | {'view': 'cam_street_low', 'ratio': 1.093765122879527} |
| fullTriangles | 0.99997 | 1.02663 | 1.00000 | 1.03414 | {'view': 'cam_street_low', 'ratio': 1.093765122879527} |
| objects | 0.99958 | 1.00000 | 0.99958 | 1.00000 | {'view': 'pano_089_h270', 'ratio': 1.004235493434985} |
| geometryBytes | 1.00000 | 0.95486 | 1.00000 | 1.01433 | {'view': 'pano_089_h270', 'ratio': 1.1545196158903988} |

| View | Main before→after | Full before→after | Main tri ratio | Objects before→after | MiB delta | Exact pixels | ΔE mean / p95 / max |
|---|---:|---:|---:|---:|---:|---:|---|
| pano_001_h270 | 335→335 | 335→335 | 1.00000 | 2361→2361 | 0.000 | 99.99935% | 0.00044 / 0 / 79.20025 |
| pano_001_h090 | 435→437 | 435→437 | 1.00001 | 2417→2417 | 0.000 | 99.91808% | 0.03564 / 0 / 72.97742 |
| pano_007_h090 | 578→580 | 578→580 | 1.00000 | 2361→2361 | 0.000 | 99.99978% | 2e-05 / 0 / 7.44041 |
| pano_014_h180 | 604→606 | 604→606 | 1.00000 | 2361→2361 | 0.000 | 99.99935% | 2e-05 / 0 / 6.49185 |
| pano_021_h270 | 572→571 | 572→571 | 1.00000 | 2389→2389 | 0.000 | 99.99989% | 0.0 / 0 / 0.6853 |
| pano_055_h000 | 456→453 | 456→453 | 0.99968 | 2719→2719 | 0.000 | 99.34950% | 0.291 / 0 / 77.75303 |
| pano_062_h090 | 403→403 | 403→403 | 0.99999 | 2361→2361 | 0.000 | 99.99642% | 0.00052 / 0 / 56.92429 |
| pano_085_h180 | 251→252 | 251→252 | 1.00000 | 2361→2361 | 0.000 | 100.00000% | 0 / 0 / 0 |
| pano_089_h270 | 805→808 | 805→808 | 1.02663 | 2361→2371 | 15.660 | 99.99989% | 3e-05 / 0 / 24.9747 |
| pano_092_h000 | 201→201 | 201→201 | 1.04518 | 2372→2371 | 1.653 | 99.99588% | 0.00072 / 0 / 71.82487 |
| pano_102_h090 | 480→478 | 480→478 | 0.98348 | 2372→2371 | 1.653 | 100.00000% | 0 / 0 / 0 |
| pano_141_h000 | 616→614 | 616→614 | 1.01483 | 2400→2399 | 1.653 | 99.99674% | 0.00051 / 0 / 70.17864 |
| pano_150_h090 | 500→496 | 500→496 | 0.99729 | 2372→2371 | 1.653 | 100.00000% | 0 / 0 / 0 |
| pano_190_h180 | 104→106 | 104→106 | 1.03374 | 2372→2371 | 1.653 | 100.00000% | 0 / 0 / 0 |
| pano_457_h270 | 306→307 | 306→307 | 1.02278 | 2372→2371 | 1.653 | 100.00000% | 0 / 0 / 0 |
| pano_071_h180 | 731→733 | 731→733 | 1.00373 | 2428→2427 | 1.653 | 100.00000% | 0 / 0 / 0 |
| cam_spawn | 430→428 | 430→428 | 0.99621 | 2580→2579 | 1.653 | 99.85525% | 0.04383 / 0 / 73.55885 |
| cam_high_center | 454→452 | 454→452 | 1.01698 | 2372→2371 | 1.653 | 99.20942% | 0.18077 / 0 / 80.06889 |
| cam_high_lake | 227→228 | 227→228 | 1.02630 | 2372→2371 | 1.653 | 99.72830% | 0.05024 / 0 / 56.23006 |
| cam_street_low | 310→315 | 310→315 | 1.09377 | 2486→2486 | 2.966 | 100.00000% | 0 / 0 / 0 |
| game_1 | 316→317 | 316→317 | 1.03414 | 2517→2516 | -0.000 | 99.99957% | 2e-05 / 0 / 8.19836 |
| game_3 | 361→361 | 361→361 | 0.99997 | 2429→2428 | -0.000 | 100.00000% | 0 / 0 / 0 |
| game_6 | 335→335 | 335→335 | 0.99997 | 2429→2428 | -0.000 | 100.00000% | 0 / 0 / 0 |
| game_8 | 216→216 | 216→216 | 0.99995 | 2429→2428 | -0.000 | 99.99805% | 0.00024 / 0 / 34.68638 |
| high_0 | 931→932 | 931→932 | 1.01992 | 2373→2372 | -0.000 | — | — |
| high_1 | 875→876 | 875→876 | 1.02095 | 2373→2372 | -0.000 | — | — |
| far_0 | 266→265 | 266→265 | 1.00000 | 2373→2372 | -0.000 | — | — |
| far_1 | 266→265 | 266→265 | 1.00000 | 2373→2372 | -0.000 | — | — |
| far_2 | 266→265 | 266→265 | 1.00000 | 2373→2372 | -0.000 | — | — |
| far_3 | 266→265 | 266→265 | 1.00000 | 2373→2372 | -0.000 | — | — |
| far_4 | 271→210 | 271→210 | 0.38341 | 2433→2435 | 2.947 | — | — |
| far_5 | 214→214 | 214→214 | 0.90637 | 2376→2375 | -5.761 | — | — |
| far_6 | 214→214 | 214→214 | 0.90637 | 2376→2375 | -5.761 | — | — |
| far_7 | 185→184 | 185→184 | 0.89044 | 2376→2375 | -5.761 | — | — |
| street_extra_0 | 240→235 | 240→235 | 0.91215 | 2376→2375 | -5.761 | — | — |
| street_extra_1 | 149→148 | 149→148 | 1.00014 | 2406→2405 | -5.761 | — | — |
| street_extra_2 | 254→254 | 254→254 | 1.00008 | 2404→2403 | -5.761 | — | — |
| street_extra_3 | 248→259 | 248→259 | 1.05187 | 2376→2375 | -5.761 | — | — |
| street_extra_4 | 169→159 | 169→159 | 0.86281 | 2432→2431 | -5.761 | — | — |

Crops: `compare_t1_images/`; every >4-pixel cluster's box is in `compare_t1.json`. Failed broad changes are not attributed to depth precision without evidence.

### compare_t3

Coverage: 39 views / 24 images. Count identity=False; shader-key identity=True; decoded-pixel identity=False; A–C visual gate=False. No-view-more-calls=True; triangle gate=True; max geometry delta=8.763 MiB; max program delta=0.

| Metric | Ratio of medians | Ratio of p90 | Median paired ratio | P90 paired ratio | Worst paired view |
|---|---:|---:|---:|---:|---|
| calls | 0.89123 | 0.94728 | 0.93899 | 0.95833 | {'view': 'pano_190_h180', 'ratio': 0.9834710743801653} |
| fullCalls | 0.95161 | 0.95326 | 0.95053 | 0.98226 | {'view': 'pano_190_h180', 'ratio': 0.9885057471264368} |
| triangles | 0.99877 | 0.99726 | 0.99792 | 1.00026 | {'view': 'pano_071_h180', 'ratio': 1.0015836302640078} |
| fullTriangles | 0.99923 | 1.00134 | 0.99854 | 1.00022 | {'view': 'pano_071_h180', 'ratio': 1.0013382277775196} |
| objects | 0.97777 | 0.98047 | 0.97777 | 0.98047 | {'view': 'cam_spawn', 'ratio': 0.9817204301075269} |
| geometryBytes | 1.04061 | 1.03887 | 1.04061 | 1.05238 | {'view': 'pano_089_h270', 'ratio': 1.053831825208659} |

| View | Main before→after | Full before→after | Main tri ratio | Objects before→after | MiB delta | Exact pixels | ΔE mean / p95 / max |
|---|---:|---:|---:|---:|---:|---:|---|
| pano_001_h270 | 272→254 | 372→354 | 0.99977 | 2361→2310 | 8.763 | 99.99805% | 0.00026 / 0 / 44.47483 |
| pano_001_h090 | 374→353 | 483→462 | 0.99792 | 2471→2420 | 8.763 | 99.91298% | 0.03167 / 0 / 62.42495 |
| pano_007_h090 | 481→456 | 574→549 | 0.99671 | 2271→2220 | 8.763 | 2.67220% | 39.26156 / 71.31171 / 83.86498 |
| pano_014_h180 | 515→485 | 592→562 | 0.99661 | 2271→2220 | 8.763 | 100.00000% | 0 / 0 / 0 |
| pano_021_h270 | 480→452 | 566→538 | 0.99935 | 2299→2248 | 8.763 | 100.00000% | 0 / 0 / 0 |
| pano_055_h000 | 377→354 | 486→463 | 0.99876 | 2679→2628 | 8.763 | 99.31717% | 0.28446 / 0 / 79.17417 |
| pano_062_h090 | 334→313 | 421→400 | 0.99759 | 2271→2220 | 8.763 | 99.99978% | 1e-05 / 0 / 3.80301 |
| pano_085_h180 | 234→218 | 291→275 | 1.00001 | 2271→2220 | 8.763 | 100.00000% | 0 / 0 / 0 |
| pano_089_h270 | 636→603 | 706→673 | 1.00026 | 2271→2220 | 8.763 | 99.99891% | 0.00012 / 0 / 29.82868 |
| pano_092_h000 | 175→161 | 252→238 | 0.99409 | 2290→2239 | 8.763 | 99.99750% | 0.00034 / 0 / 55.60656 |
| pano_102_h090 | 410→389 | 485→464 | 0.99820 | 2290→2239 | 8.763 | 100.00000% | 0 / 0 / 0 |
| pano_141_h000 | 514→488 | 581→555 | 0.99900 | 2408→2357 | 8.763 | 100.00000% | 0 / 0 / 0 |
| pano_150_h090 | 431→399 | 497→465 | 0.99726 | 2290→2239 | 8.763 | 99.99816% | 0.00014 / 0 / 36.71346 |
| pano_190_h180 | 121→119 | 174→172 | 1.00008 | 2290→2239 | 8.763 | 100.00000% | 0 / 0 / 0 |
| pano_457_h270 | 258→238 | 320→300 | 0.99903 | 2290→2239 | 8.763 | 100.00000% | 0 / 0 / 0 |
| pano_071_h180 | 626→593 | 692→659 | 1.00158 | 2290→2239 | 8.763 | 100.00000% | 0 / 0 / 0 |
| cam_spawn | 384→364 | 495→475 | 0.99891 | 2790→2739 | 8.763 | 99.83127% | 0.0591 / 0 / 77.98714 |
| cam_high_center | 391→366 | 488→463 | 1.00000 | 2612→2561 | 8.763 | 99.50499% | 0.15446 / 0 / 78.79744 |
| cam_high_lake | 228→213 | 303→288 | 0.99739 | 2558→2507 | 8.763 | 99.99913% | 2e-05 / 0 / 4.38259 |
| cam_street_low | 278→261 | 367→350 | 0.99981 | 2734→2683 | 8.763 | 99.97700% | 0.01149 / 0 / 78.37157 |
| game_1 | 293→280 | 607→594 | 1.00099 | 2559→2508 | 8.763 | 100.00000% | 0 / 0 / 0 |
| game_3 | 320→310 | 734→724 | 0.99877 | 2437→2386 | 8.763 | 100.00000% | 0 / 0 / 0 |
| game_6 | 281→270 | 646→635 | 0.99498 | 2291→2240 | 8.763 | 99.99957% | 1e-05 / 0 / 1.68657 |
| game_8 | 192→184 | 451→443 | 0.99540 | 2409→2358 | 8.763 | 100.00000% | 0 / 0 / 0 |
| high_0 | 727→684 | 796→753 | 1.00001 | 2291→2240 | 8.763 | — | — |
| high_1 | 680→641 | 740→701 | 1.00054 | 2291→2240 | 8.763 | — | — |
| far_0 | 285→187 | 295→197 | 0.94626 | 2291→2240 | 8.763 | — | — |
| far_1 | 287→189 | 294→196 | 0.94628 | 2291→2240 | 8.763 | — | — |
| far_2 | 285→187 | 297→199 | 0.94626 | 2291→2240 | 8.763 | — | — |
| far_3 | 285→187 | 293→195 | 0.94626 | 2291→2240 | 8.763 | — | — |
| far_4 | 300→202 | 310→212 | 0.94662 | 2527→2476 | 8.763 | — | — |
| far_5 | 231→133 | 236→138 | 0.89314 | 2294→2243 | 8.763 | — | — |
| far_6 | 231→133 | 240→142 | 0.89314 | 2294→2243 | 8.763 | — | — |
| far_7 | 205→121 | 223→139 | 0.90935 | 2294→2243 | 8.763 | — | — |
| street_extra_0 | 213→201 | 273→261 | 1.00006 | 2294→2243 | 8.763 | — | — |
| street_extra_1 | 137→127 | 214→204 | 0.99443 | 2294→2243 | 8.763 | — | — |
| street_extra_2 | 256→241 | 342→327 | 0.99583 | 2562→2511 | 8.763 | — | — |
| street_extra_3 | 222→207 | 303→288 | 1.00001 | 2382→2331 | 8.763 | — | — |
| street_extra_4 | 155→146 | 244→235 | 0.99673 | 2294→2243 | 8.763 | — | — |

Crops: `compare_t3_images/`; every >4-pixel cluster's box is in `compare_t3.json`. Failed broad changes are not attributed to depth precision without evidence.

### compare_class_A_t1

Coverage: 39 views / 24 images. Count identity=False; shader-key identity=False; decoded-pixel identity=False; A–C visual gate=False. No-view-more-calls=False; triangle gate=False; max geometry delta=15.660 MiB; max program delta=1.

| Metric | Ratio of medians | Ratio of p90 | Median paired ratio | P90 paired ratio | Worst paired view |
|---|---:|---:|---:|---:|---|
| calls | 1.01613 | 1.00274 | 1.00000 | 1.00460 | {'view': 'street_extra_3', 'ratio': 1.0443548387096775} |
| fullCalls | 1.01613 | 1.00274 | 1.00000 | 1.00460 | {'view': 'street_extra_3', 'ratio': 1.0443548387096775} |
| triangles | 1.00000 | 1.02663 | 1.00000 | 1.03417 | {'view': 'cam_street_low', 'ratio': 1.0937957786480912} |
| fullTriangles | 1.00000 | 1.02663 | 1.00000 | 1.03417 | {'view': 'cam_street_low', 'ratio': 1.0937957786480912} |
| objects | 0.99958 | 1.00000 | 0.99958 | 1.00000 | {'view': 'pano_089_h270', 'ratio': 1.004235493434985} |
| geometryBytes | 1.00000 | 0.95486 | 1.00000 | 1.01433 | {'view': 'pano_089_h270', 'ratio': 1.1545196158903988} |

| View | Main before→after | Full before→after | Main tri ratio | Objects before→after | MiB delta | Exact pixels | ΔE mean / p95 / max |
|---|---:|---:|---:|---:|---:|---:|---|
| pano_001_h270 | 335→335 | 335→335 | 1.00000 | 2361→2361 | 0.000 | 100.00000% | 0 / 0 / 0 |
| pano_001_h090 | 435→437 | 435→437 | 1.00000 | 2417→2417 | 0.000 | 99.91808% | 0.03564 / 0 / 72.97742 |
| pano_007_h090 | 578→580 | 578→580 | 1.00000 | 2361→2361 | 0.000 | 99.99664% | 0.00095 / 0 / 89.51056 |
| pano_014_h180 | 604→606 | 604→606 | 1.00000 | 2361→2361 | 0.000 | 99.99805% | 0.00018 / 0 / 30.44616 |
| pano_021_h270 | 572→571 | 572→571 | 1.00000 | 2389→2389 | 0.000 | 100.00000% | 0 / 0 / 0 |
| pano_055_h000 | 456→453 | 456→453 | 0.99968 | 2719→2719 | 0.000 | 99.34950% | 0.291 / 0 / 77.75303 |
| pano_062_h090 | 403→403 | 403→403 | 1.00000 | 2361→2361 | 0.000 | 100.00000% | 0 / 0 / 0 |
| pano_085_h180 | 251→252 | 251→252 | 1.00001 | 2361→2361 | 0.000 | 100.00000% | 0 / 0 / 0 |
| pano_089_h270 | 805→808 | 805→808 | 1.02663 | 2361→2371 | 15.660 | 99.99989% | 3e-05 / 0 / 24.9747 |
| pano_092_h000 | 201→201 | 201→201 | 1.04520 | 2372→2371 | 1.653 | 100.00000% | 0 / 0 / 0 |
| pano_102_h090 | 480→478 | 480→478 | 0.98349 | 2372→2371 | 1.653 | 99.99653% | 0.00056 / 0 / 73.38746 |
| pano_141_h000 | 616→614 | 616→614 | 1.01484 | 2400→2399 | 1.653 | 99.99674% | 0.00051 / 0 / 70.17864 |
| pano_150_h090 | 500→496 | 500→496 | 0.99730 | 2372→2371 | 1.653 | 100.00000% | 0 / 0 / 0 |
| pano_190_h180 | 104→106 | 104→106 | 1.03378 | 2372→2371 | 1.653 | 100.00000% | 0 / 0 / 0 |
| pano_457_h270 | 306→307 | 306→307 | 1.02280 | 2372→2371 | 1.653 | 99.99924% | 2e-05 / 0 / 6.74635 |
| pano_071_h180 | 731→733 | 731→733 | 1.00374 | 2428→2427 | 1.653 | 100.00000% | 0 / 0 / 0 |
| cam_spawn | 430→428 | 430→428 | 0.99623 | 2580→2579 | 1.653 | 99.85525% | 0.04383 / 0 / 73.55885 |
| cam_high_center | 454→452 | 454→452 | 1.01700 | 2372→2371 | 1.653 | 99.20931% | 0.18085 / 0 / 80.06889 |
| cam_high_lake | 227→228 | 227→228 | 1.02633 | 2372→2371 | 1.653 | 99.72841% | 0.04994 / 0 / 30.14019 |
| cam_street_low | 310→315 | 310→315 | 1.09380 | 2486→2486 | 2.966 | 100.00000% | 0 / 0 / 0 |
| game_1 | 316→317 | 316→317 | 1.03417 | 2517→2516 | -0.000 | 100.00000% | 0 / 0 / 0 |
| game_3 | 361→361 | 361→361 | 1.00000 | 2429→2428 | -0.000 | 100.00000% | 0 / 0 / 0 |
| game_6 | 335→335 | 335→335 | 1.00000 | 2429→2428 | -0.000 | 100.00000% | 0 / 0 / 0 |
| game_8 | 216→216 | 216→216 | 1.00000 | 2429→2428 | -0.000 | 99.99805% | 0.00024 / 0 / 34.68638 |
| high_0 | 931→932 | 931→932 | 1.01994 | 2373→2372 | -0.000 | — | — |
| high_1 | 875→876 | 875→876 | 1.02097 | 2373→2372 | -0.000 | — | — |
| far_0 | 266→265 | 266→265 | 1.00000 | 2373→2372 | -0.000 | — | — |
| far_1 | 266→265 | 266→265 | 1.00000 | 2373→2372 | -0.000 | — | — |
| far_2 | 266→265 | 266→265 | 1.00000 | 2373→2372 | -0.000 | — | — |
| far_3 | 266→265 | 266→265 | 1.00000 | 2373→2372 | -0.000 | — | — |
| far_4 | 271→210 | 271→210 | 0.38341 | 2433→2435 | 2.947 | — | — |
| far_5 | 214→214 | 214→214 | 0.90637 | 2376→2375 | -5.761 | — | — |
| far_6 | 214→214 | 214→214 | 0.90637 | 2376→2375 | -5.761 | — | — |
| far_7 | 185→184 | 185→184 | 0.89044 | 2376→2375 | -5.761 | — | — |
| street_extra_0 | 240→235 | 240→235 | 0.91219 | 2376→2375 | -5.761 | — | — |
| street_extra_1 | 149→148 | 149→148 | 1.00020 | 2406→2405 | -5.761 | — | — |
| street_extra_2 | 254→254 | 254→254 | 1.00012 | 2404→2403 | -5.761 | — | — |
| street_extra_3 | 248→259 | 248→259 | 1.05192 | 2376→2375 | -5.761 | — | — |
| street_extra_4 | 169→159 | 169→159 | 0.86287 | 2432→2431 | -5.761 | — | — |

Crops: `compare_class_A_t1_images/`; every >4-pixel cluster's box is in `compare_class_A_t1.json`. Failed broad changes are not attributed to depth precision without evidence.

### compare_class_A_t3

Coverage: 39 views / 24 images. Count identity=False; shader-key identity=True; decoded-pixel identity=False; A–C visual gate=False. No-view-more-calls=True; triangle gate=True; max geometry delta=8.763 MiB; max program delta=0.

| Metric | Ratio of medians | Ratio of p90 | Median paired ratio | P90 paired ratio | Worst paired view |
|---|---:|---:|---:|---:|---|
| calls | 0.89123 | 0.94728 | 0.93899 | 0.95833 | {'view': 'pano_190_h180', 'ratio': 0.9834710743801653} |
| fullCalls | 0.95161 | 0.95326 | 0.95053 | 0.98226 | {'view': 'pano_190_h180', 'ratio': 0.9885057471264368} |
| triangles | 0.99876 | 0.99725 | 0.99792 | 1.00026 | {'view': 'pano_071_h180', 'ratio': 1.001581891080461} |
| fullTriangles | 0.99923 | 1.00134 | 0.99854 | 1.00022 | {'view': 'pano_071_h180', 'ratio': 1.0013362686897866} |
| objects | 0.97777 | 0.98047 | 0.97777 | 0.98047 | {'view': 'cam_spawn', 'ratio': 0.9817204301075269} |
| geometryBytes | 1.04061 | 1.03887 | 1.04061 | 1.05238 | {'view': 'pano_089_h270', 'ratio': 1.053831825208659} |

| View | Main before→after | Full before→after | Main tri ratio | Objects before→after | MiB delta | Exact pixels | ΔE mean / p95 / max |
|---|---:|---:|---:|---:|---:|---:|---|
| pano_001_h270 | 272→254 | 372→354 | 0.99977 | 2361→2310 | 8.763 | 99.99805% | 0.00026 / 0 / 44.47483 |
| pano_001_h090 | 374→353 | 483→462 | 0.99792 | 2471→2420 | 8.763 | 99.90994% | 0.03219 / 0 / 65.86851 |
| pano_007_h090 | 481→456 | 574→549 | 0.99671 | 2271→2220 | 8.763 | 2.67220% | 39.26131 / 71.31171 / 83.86498 |
| pano_014_h180 | 515→485 | 592→562 | 0.99660 | 2271→2220 | 8.763 | 100.00000% | 0 / 0 / 0 |
| pano_021_h270 | 480→452 | 566→538 | 0.99935 | 2299→2248 | 8.763 | 100.00000% | 0 / 0 / 0 |
| pano_055_h000 | 377→354 | 486→463 | 0.99876 | 2679→2628 | 8.763 | 99.31717% | 0.28446 / 0 / 79.17417 |
| pano_062_h090 | 334→313 | 421→400 | 0.99759 | 2271→2220 | 8.763 | 100.00000% | 0 / 0 / 0 |
| pano_085_h180 | 234→218 | 291→275 | 1.00001 | 2271→2220 | 8.763 | 100.00000% | 0 / 0 / 0 |
| pano_089_h270 | 636→603 | 706→673 | 1.00026 | 2271→2220 | 8.763 | 100.00000% | 0 / 0 / 0 |
| pano_092_h000 | 175→161 | 252→238 | 0.99408 | 2290→2239 | 8.763 | 100.00000% | 0 / 0 / 0 |
| pano_102_h090 | 410→389 | 485→464 | 0.99820 | 2290→2239 | 8.763 | 100.00000% | 0 / 0 / 0 |
| pano_141_h000 | 514→488 | 581→555 | 0.99900 | 2408→2357 | 8.763 | 99.99685% | 0.00051 / 0 / 69.61292 |
| pano_150_h090 | 431→399 | 497→465 | 0.99725 | 2290→2239 | 8.763 | 100.00000% | 0 / 0 / 0 |
| pano_190_h180 | 121→119 | 174→172 | 1.00008 | 2290→2239 | 8.763 | 100.00000% | 0 / 0 / 0 |
| pano_457_h270 | 258→238 | 320→300 | 0.99903 | 2290→2239 | 8.763 | 100.00000% | 0 / 0 / 0 |
| pano_071_h180 | 626→593 | 692→659 | 1.00158 | 2290→2239 | 8.763 | 100.00000% | 0 / 0 / 0 |
| cam_spawn | 384→364 | 495→475 | 0.99891 | 2790→2739 | 8.763 | 99.83127% | 0.0591 / 0 / 77.98714 |
| cam_high_center | 391→366 | 488→463 | 1.00000 | 2612→2561 | 8.763 | 99.50467% | 0.1544 / 0 / 78.79744 |
| cam_high_lake | 228→213 | 303→288 | 0.99739 | 2558→2507 | 8.763 | 99.99913% | 2e-05 / 0 / 4.38259 |
| cam_street_low | 278→261 | 367→350 | 0.99981 | 2734→2683 | 8.763 | 99.99989% | 0.0 / 0 / 1.35475 |
| game_1 | 293→280 | 607→594 | 1.00099 | 2559→2508 | 8.763 | 100.00000% | 0 / 0 / 0 |
| game_3 | 320→310 | 734→724 | 0.99876 | 2437→2386 | 8.763 | 100.00000% | 0 / 0 / 0 |
| game_6 | 281→270 | 646→635 | 0.99498 | 2291→2240 | 8.763 | 99.99967% | 1e-05 / 0 / 1.79269 |
| game_8 | 192→184 | 451→443 | 0.99539 | 2409→2358 | 8.763 | 100.00000% | 0 / 0 / 0 |
| high_0 | 727→684 | 796→753 | 1.00000 | 2291→2240 | 8.763 | — | — |
| high_1 | 680→641 | 740→701 | 1.00054 | 2291→2240 | 8.763 | — | — |
| far_0 | 285→187 | 295→197 | 0.94626 | 2291→2240 | 8.763 | — | — |
| far_1 | 287→189 | 294→196 | 0.94628 | 2291→2240 | 8.763 | — | — |
| far_2 | 285→187 | 297→199 | 0.94626 | 2291→2240 | 8.763 | — | — |
| far_3 | 285→187 | 293→195 | 0.94626 | 2291→2240 | 8.763 | — | — |
| far_4 | 300→202 | 310→212 | 0.94662 | 2527→2476 | 8.763 | — | — |
| far_5 | 231→133 | 236→138 | 0.89314 | 2294→2243 | 8.763 | — | — |
| far_6 | 231→133 | 240→142 | 0.89314 | 2294→2243 | 8.763 | — | — |
| far_7 | 205→121 | 223→139 | 0.90935 | 2294→2243 | 8.763 | — | — |
| street_extra_0 | 213→201 | 273→261 | 1.00006 | 2294→2243 | 8.763 | — | — |
| street_extra_1 | 137→127 | 214→204 | 0.99442 | 2294→2243 | 8.763 | — | — |
| street_extra_2 | 256→241 | 342→327 | 0.99583 | 2562→2511 | 8.763 | — | — |
| street_extra_3 | 222→207 | 303→288 | 1.00000 | 2382→2331 | 8.763 | — | — |
| street_extra_4 | 155→146 | 244→235 | 0.99672 | 2294→2243 | 8.763 | — | — |

Crops: `compare_class_A_t3_images/`; every >4-pixel cluster's box is in `compare_class_A_t3.json`. Failed broad changes are not attributed to depth precision without evidence.

### compare_night_t3

Coverage: 6 views / 6 images. Count identity=False; shader-key identity=False; decoded-pixel identity=False; A–C visual gate=False. No-view-more-calls=True; triangle gate=True; max geometry delta=0.000 MiB; max program delta=1.

| Metric | Ratio of medians | Ratio of p90 | Median paired ratio | P90 paired ratio | Worst paired view |
|---|---:|---:|---:|---:|---|
| calls | 0.99795 | 0.99808 | 0.99796 | 1.00000 | {'view': 'pano_001_h270', 'ratio': 1} |
| fullCalls | 0.99831 | 0.99838 | 0.99832 | 1.00000 | {'view': 'pano_001_h270', 'ratio': 1} |
| triangles | 1.00001 | 1.00001 | 1.00001 | 1.00001 | {'view': 'pano_001_h270', 'ratio': 1.0000137316021052} |
| fullTriangles | 1.00001 | 1.00001 | 1.00001 | 1.00001 | {'view': 'pano_014_h180', 'ratio': 1.0000105839780447} |
| objects | 0.99915 | 0.97910 | 1.00000 | 1.00000 | {'view': 'pano_001_h090', 'ratio': 1} |
| geometryBytes | 1.00000 | 0.99664 | 1.00000 | 1.00000 | {'view': 'pano_001_h090', 'ratio': 1} |

| View | Main before→after | Full before→after | Main tri ratio | Objects before→after | MiB delta | Exact pixels | ΔE mean / p95 / max |
|---|---:|---:|---:|---:|---:|---:|---|
| pano_001_h270 | 281→281 | 403→403 | 1.00001 | 2361→2359 | -0.683 | 99.99653% | 0.00079 / 0 / 79.20025 |
| pano_001_h090 | 383→382 | 507→506 | 1.00001 | 2471→2471 | 0.000 | 99.98459% | 0.00079 / 0 / 41.71953 |
| pano_007_h090 | 491→490 | 596→595 | 1.00001 | 2271→2271 | 0.000 | 2.67329% | 15.01546 / 26.94027 / 87.21321 |
| pano_014_h180 | 522→521 | 616→615 | 1.00001 | 2271→2271 | 0.000 | 99.99577% | 7e-05 / 0 / 2.89807 |
| pano_021_h270 | 488→487 | 591→590 | 1.00001 | 2299→2299 | 0.000 | 99.99067% | 0.00146 / 0 / 70.04346 |
| pano_055_h000 | 383→379 | 507→503 | 0.99839 | 2679→2623 | -0.533 | 54.29102% | 0.89113 / 1.36576 / 81.43178 |

Crops: `compare_night_t3_images/`; every >4-pixel cluster's box is in `compare_night_t3.json`. Failed broad changes are not attributed to depth precision without evidence.

### compare_shadow_t2

Coverage: 10 views / 10 images. Count identity=False; shader-key identity=False; decoded-pixel identity=False; A–C visual gate=False. No-view-more-calls=True; triangle gate=True; max geometry delta=0.000 MiB; max program delta=0.

| Metric | Ratio of medians | Ratio of p90 | Median paired ratio | P90 paired ratio | Worst paired view |
|---|---:|---:|---:|---:|---|
| calls | 1.00000 | 1.00000 | 1.00000 | 1.00000 | {'view': 'pano_001_h270', 'ratio': 1} |
| fullCalls | 1.00000 | 1.00000 | 1.00000 | 1.00000 | {'view': 'pano_001_h270', 'ratio': 1} |
| triangles | 0.99999 | 0.99999 | 0.99999 | 0.99999 | {'view': 'pano_089_h270', 'ratio': 0.9999904705635708} |
| fullTriangles | 0.99999 | 0.99999 | 0.99999 | 0.99999 | {'view': 'pano_021_h270', 'ratio': 0.9999918006023629} |
| objects | 1.00000 | 1.00000 | 1.00000 | 1.00000 | {'view': 'pano_001_h270', 'ratio': 1} |
| geometryBytes | 1.00000 | 1.00000 | 1.00000 | 1.00000 | {'view': 'pano_001_h270', 'ratio': 1} |

| View | Main before→after | Full before→after | Main tri ratio | Objects before→after | MiB delta | Exact pixels | ΔE mean / p95 / max |
|---|---:|---:|---:|---:|---:|---:|---|
| pano_001_h270 | 268→268 | 355→355 | 0.99998 | 2271→2271 | 0.000 | 99.99881% | 0.00059 / 0 / 79.35383 |
| pano_001_h090 | 370→370 | 464→464 | 0.99999 | 2327→2327 | 0.000 | 99.99805% | 0.00011 / 0 / 19.04261 |
| pano_007_h090 | 481→481 | 560→560 | 0.99999 | 2271→2271 | 0.000 | 99.99707% | 0.00059 / 0 / 63.98533 |
| pano_014_h180 | 515→515 | 587→587 | 0.99999 | 2271→2271 | 0.000 | 99.99967% | 0.0 / 0 / 1.81409 |
| pano_021_h270 | 485→485 | 565→565 | 0.99999 | 2359→2359 | 0.000 | 99.99349% | 0.00057 / 0 / 33.56674 |
| pano_055_h000 | 375→375 | 466→466 | 0.99999 | 2565→2565 | 0.000 | 100.00000% | 0 / 0 / 0 |
| pano_062_h090 | 334→334 | 406→406 | 0.99999 | 2271→2271 | 0.000 | 100.00000% | 0 / 0 / 0 |
| pano_085_h180 | 234→234 | 288→288 | 0.99998 | 2271→2271 | 0.000 | 99.99989% | 0.0 / 0 / 0.60958 |
| pano_089_h270 | 636→636 | 696→696 | 0.99999 | 2271→2271 | 0.000 | 100.00000% | 0 / 0 / 0 |
| pano_092_h000 | 175→175 | 243→243 | 0.99999 | 2290→2290 | 0.000 | 100.00000% | 0 / 0 / 0 |

Crops: `compare_shadow_t2_images/`; every >4-pixel cluster's box is in `compare_shadow_t2.json`. Failed broad changes are not attributed to depth precision without evidence.

## T2M small-caster experiment

Coverage is incomplete: control 24/24, shadow experiment 10/24. The census queue shell returned 143 and its runner/Chromium were no longer present; the cgroup OOM counters stayed zero. The cause was not established. The remaining two permitted Chrome launches were reserved for the standalone diagnostic pair. The partial raw record is preserved, and no full-route shadow claim is made.

Both runs use qaTier=2, gfx2=diet and no enabled merge class; the second adds qaProfile=T2M. The rule executes once after legacy merging, so small casters already baked into large geometry cannot be recovered. It is a QA-only report, separate from GO identity gates.

Direct rule: 3 static casters disabled, representing 240 source triangles; build 301.200 ms (11.60% of the 2597 ms control freeze). Source triangles are not guaranteed submitted shadow triangles. Observed per-view savings below are signed before-minus-after; asynchronous population and the coach overlay remain uncontrolled, so deltas are not all attributable to the shadow rule.

| View | Main calls saved | Full calls saved | Main triangles saved | Full triangles saved | ΔE mean / p95 / max | ΔE>2 share |
|---|---:|---:|---:|---:|---|---:|
| pano_001_h270 | 0 | 0 | 30 | 30 | 0.00059 / 0.00000 / 79.35383 | 0.00119% |
| pano_001_h090 | 0 | 0 | 30 | 30 | 0.00011 / 0.00000 / 19.04261 | 0.00130% |
| pano_007_h090 | 0 | 0 | 28 | 28 | 0.00059 / 0.00000 / 63.98533 | 0.00260% |
| pano_014_h180 | 0 | 0 | 26 | 26 | 0.00000 / 0.00000 / 1.81409 | 0.00000% |
| pano_021_h270 | 0 | 0 | 26 | 28 | 0.00057 / 0.00000 / 33.56674 | 0.00326% |
| pano_055_h000 | 0 | 0 | 26 | 26 | 0.00000 / 0.00000 / 0.00000 | 0.00000% |
| pano_062_h090 | 0 | 0 | 24 | 28 | 0.00000 / 0.00000 / 0.00000 | 0.00000% |
| pano_085_h180 | 0 | 0 | 26 | 26 | 0.00000 / 0.00000 / 0.60958 | 0.00000% |
| pano_089_h270 | 0 | 0 | 24 | 28 | 0.00000 / 0.00000 / 0.00000 | 0.00000% |
| pano_092_h000 | 0 | 0 | 24 | 24 | 0.00000 / 0.00000 / 0.00000 | 0.00000% |

Observed signed savings: `{"calls": {"medianPairedSaving": 0.0, "sumSaving": 0}, "fullCalls": {"medianPairedSaving": 0.0, "sumSaving": 0}, "triangles": {"medianPairedSaving": 26.0, "sumSaving": 264}, "fullTriangles": {"medianPairedSaving": 28.0, "sumSaving": 274}}`. All ten main/full call savings are zero. The full-minus-main triangle delta has median zero (sum 10), while main triangles also change by 24–30 per view; do not credit those main changes to a castShadow-only rule. Only the 10 matched view metrics and crop coordinates are in compare_shadow_t2.json; the remaining 14 experiment views are unmeasured. These results do not authorize a production T2M profile or a runtime caster toggle.

## Phone ceiling gap and remaining owners

The detailed owner tables below use the **quarantined A candidate**, not final default ON. They are report-only geometry proxies: T1 uses tier 1, T2M uses tier 3. Main ceilings 140 / 180; total ceilings 180 / 260. Positive gaps exceed the ceiling. The default path has no transform; a separate measured base/default structural proxy is shown first. No final default-ON day boot was run after quarantining A.

### Base/default structural proxy

Base counts below are measured; applying them to the no-transform default path is a structural proxy. The final default-ON day route still needs a controlled host run.

| Tier / proxy | View | Main | Total | Main gap | Total gap |
|---|---|---:|---:|---:|---:|
| T1 / T1 | pano_001_h270 | 335 | 335 | +195 | +155 |
| T1 / T1 | pano_001_h090 | 435 | 435 | +295 | +255 |
| T1 / T1 | pano_007_h090 | 578 | 578 | +438 | +398 |
| T1 / T1 | pano_014_h180 | 604 | 604 | +464 | +424 |
| T1 / T1 | pano_021_h270 | 572 | 572 | +432 | +392 |
| T1 / T1 | pano_055_h000 | 456 | 456 | +316 | +276 |
| T1 / T1 | pano_062_h090 | 403 | 403 | +263 | +223 |
| T1 / T1 | pano_085_h180 | 251 | 251 | +111 | +71 |
| T1 / T1 | pano_089_h270 | 805 | 805 | +665 | +625 |
| T1 / T1 | pano_092_h000 | 201 | 201 | +61 | +21 |
| T1 / T1 | pano_102_h090 | 480 | 480 | +340 | +300 |
| T1 / T1 | pano_141_h000 | 616 | 616 | +476 | +436 |
| T1 / T1 | pano_150_h090 | 500 | 500 | +360 | +320 |
| T1 / T1 | pano_190_h180 | 104 | 104 | -36 | -76 |
| T1 / T1 | pano_457_h270 | 306 | 306 | +166 | +126 |
| T1 / T1 | pano_071_h180 | 731 | 731 | +591 | +551 |
| T1 / T1 | cam_spawn | 430 | 430 | +290 | +250 |
| T1 / T1 | cam_high_center | 454 | 454 | +314 | +274 |
| T1 / T1 | cam_high_lake | 227 | 227 | +87 | +47 |
| T1 / T1 | cam_street_low | 310 | 310 | +170 | +130 |
| T1 / T1 | game_1 | 316 | 316 | +176 | +136 |
| T1 / T1 | game_3 | 361 | 361 | +221 | +181 |
| T1 / T1 | game_6 | 335 | 335 | +195 | +155 |
| T1 / T1 | game_8 | 216 | 216 | +76 | +36 |
| T1 / T1 | high_0 | 931 | 931 | +791 | +751 |
| T1 / T1 | high_1 | 875 | 875 | +735 | +695 |
| T1 / T1 | far_0 | 266 | 266 | +126 | +86 |
| T1 / T1 | far_1 | 266 | 266 | +126 | +86 |
| T1 / T1 | far_2 | 266 | 266 | +126 | +86 |
| T1 / T1 | far_3 | 266 | 266 | +126 | +86 |
| T1 / T1 | far_4 | 271 | 271 | +131 | +91 |
| T1 / T1 | far_5 | 214 | 214 | +74 | +34 |
| T1 / T1 | far_6 | 214 | 214 | +74 | +34 |
| T1 / T1 | far_7 | 185 | 185 | +45 | +5 |
| T1 / T1 | street_extra_0 | 240 | 240 | +100 | +60 |
| T1 / T1 | street_extra_1 | 149 | 149 | +9 | -31 |
| T1 / T1 | street_extra_2 | 254 | 254 | +114 | +74 |
| T1 / T1 | street_extra_3 | 248 | 248 | +108 | +68 |
| T1 / T1 | street_extra_4 | 169 | 169 | +29 | -11 |
| T3 / T2M | pano_001_h270 | 272 | 372 | +92 | +112 |
| T3 / T2M | pano_001_h090 | 374 | 483 | +194 | +223 |
| T3 / T2M | pano_007_h090 | 481 | 574 | +301 | +314 |
| T3 / T2M | pano_014_h180 | 515 | 592 | +335 | +332 |
| T3 / T2M | pano_021_h270 | 480 | 566 | +300 | +306 |
| T3 / T2M | pano_055_h000 | 377 | 486 | +197 | +226 |
| T3 / T2M | pano_062_h090 | 334 | 421 | +154 | +161 |
| T3 / T2M | pano_085_h180 | 234 | 291 | +54 | +31 |
| T3 / T2M | pano_089_h270 | 636 | 706 | +456 | +446 |
| T3 / T2M | pano_092_h000 | 175 | 252 | -5 | -8 |
| T3 / T2M | pano_102_h090 | 410 | 485 | +230 | +225 |
| T3 / T2M | pano_141_h000 | 514 | 581 | +334 | +321 |
| T3 / T2M | pano_150_h090 | 431 | 497 | +251 | +237 |
| T3 / T2M | pano_190_h180 | 121 | 174 | -59 | -86 |
| T3 / T2M | pano_457_h270 | 258 | 320 | +78 | +60 |
| T3 / T2M | pano_071_h180 | 626 | 692 | +446 | +432 |
| T3 / T2M | cam_spawn | 384 | 495 | +204 | +235 |
| T3 / T2M | cam_high_center | 391 | 488 | +211 | +228 |
| T3 / T2M | cam_high_lake | 228 | 303 | +48 | +43 |
| T3 / T2M | cam_street_low | 278 | 367 | +98 | +107 |
| T3 / T2M | game_1 | 293 | 607 | +113 | +347 |
| T3 / T2M | game_3 | 320 | 734 | +140 | +474 |
| T3 / T2M | game_6 | 281 | 646 | +101 | +386 |
| T3 / T2M | game_8 | 192 | 451 | +12 | +191 |
| T3 / T2M | high_0 | 727 | 796 | +547 | +536 |
| T3 / T2M | high_1 | 680 | 740 | +500 | +480 |
| T3 / T2M | far_0 | 285 | 295 | +105 | +35 |
| T3 / T2M | far_1 | 287 | 294 | +107 | +34 |
| T3 / T2M | far_2 | 285 | 297 | +105 | +37 |
| T3 / T2M | far_3 | 285 | 293 | +105 | +33 |
| T3 / T2M | far_4 | 300 | 310 | +120 | +50 |
| T3 / T2M | far_5 | 231 | 236 | +51 | -24 |
| T3 / T2M | far_6 | 231 | 240 | +51 | -20 |
| T3 / T2M | far_7 | 205 | 223 | +25 | -37 |
| T3 / T2M | street_extra_0 | 213 | 273 | +33 | +13 |
| T3 / T2M | street_extra_1 | 137 | 214 | -43 | -46 |
| T3 / T2M | street_extra_2 | 256 | 342 | +76 | +82 |
| T3 / T2M | street_extra_3 | 222 | 303 | +42 | +43 |
| T3 / T2M | street_extra_4 | 155 | 244 | -25 | -16 |

Candidate tables follow. G12/G5 must apply the graphics plan §2 acceptance lines to traffic/NPC/actor submissions; this job does not edit their owners. XB8 owns HLOD/CITYX, XB9 landmarks, XB2 kits, XB5 street and XB6 vegetation/water/surfaces. Post/UI shares cannot be inferred from main-pass mesh attribution.

### T1 candidate proxy (tier 1)

| View | Main | Total | Main gap | Total gap |
|---|---:|---:|---:|---:|
| pano_001_h270 | 335 | 335 | 195 | 155 |
| pano_001_h090 | 437 | 437 | 297 | 257 |
| pano_007_h090 | 580 | 580 | 440 | 400 |
| pano_014_h180 | 606 | 606 | 466 | 426 |
| pano_021_h270 | 571 | 571 | 431 | 391 |
| pano_055_h000 | 453 | 453 | 313 | 273 |
| pano_062_h090 | 403 | 403 | 263 | 223 |
| pano_085_h180 | 252 | 252 | 112 | 72 |
| pano_089_h270 | 808 | 808 | 668 | 628 |
| pano_092_h000 | 201 | 201 | 61 | 21 |
| pano_102_h090 | 478 | 478 | 338 | 298 |
| pano_141_h000 | 614 | 614 | 474 | 434 |
| pano_150_h090 | 496 | 496 | 356 | 316 |
| pano_190_h180 | 106 | 106 | -34 | -74 |
| pano_457_h270 | 307 | 307 | 167 | 127 |
| pano_071_h180 | 733 | 733 | 593 | 553 |
| cam_spawn | 428 | 428 | 288 | 248 |
| cam_high_center | 452 | 452 | 312 | 272 |
| cam_high_lake | 228 | 228 | 88 | 48 |
| cam_street_low | 315 | 315 | 175 | 135 |
| game_1 | 317 | 317 | 177 | 137 |
| game_3 | 361 | 361 | 221 | 181 |
| game_6 | 335 | 335 | 195 | 155 |
| game_8 | 216 | 216 | 76 | 36 |
| high_0 | 932 | 932 | 792 | 752 |
| high_1 | 876 | 876 | 736 | 696 |
| far_0 | 265 | 265 | 125 | 85 |
| far_1 | 265 | 265 | 125 | 85 |
| far_2 | 265 | 265 | 125 | 85 |
| far_3 | 265 | 265 | 125 | 85 |
| far_4 | 210 | 210 | 70 | 30 |
| far_5 | 214 | 214 | 74 | 34 |
| far_6 | 214 | 214 | 74 | 34 |
| far_7 | 184 | 184 | 44 | 4 |
| street_extra_0 | 235 | 235 | 95 | 55 |
| street_extra_1 | 148 | 148 | 8 | -32 |
| street_extra_2 | 254 | 254 | 114 | 74 |
| street_extra_3 | 259 | 259 | 119 | 79 |
| street_extra_4 | 159 | 159 | 19 | -21 |

| Remaining prefix | Subsystem | Material / blocker | Calls sum | Owner |
|---|---|---|---:|---|
| mrgm1 | buildings | MeshLambertMaterial / already merged | 1676 | XB2 kits |
| mrg00 | buildings | MeshLambertMaterial / already merged | 1373 | XB2 kits |
| mrg10 | buildings | MeshLambertMaterial / already merged | 1188 | XB2 kits |
| roads | street | MeshPhongMaterial / non-Lambert | 1029 | XB5 street; XB6 surfaces for roadnet |
| sidewalk | street | MeshPhongMaterial / non-Lambert | 968 | XB5 street; XB6 surfaces for roadnet |
| fab_main | buildings | MeshLambertMaterial / noMerge | 817 | XB2 kits |
| (unnamed) | other | MeshLambertMaterial / dyn | 606 | tag ownership on host |
| mrgm0 | buildings | MeshLambertMaterial / already merged | 578 | XB2 kits |
| (unnamed) | actors | MeshLambertMaterial / single-in-bucket | 505 | G12/G5 actors |
| (unnamed) | buildings | MeshLambertMaterial / single-in-bucket | 355 | XB2 kits |

| Subsystem | Main-call share | Owner |
|---|---:|---|
| buildings | 42.38% | XB2 kits |
| other | 13.22% | tag ownership on host |
| actors | 4.83% | G12/G5 actors |
| ground | 1.50% | XB6 surfaces |
| water | 0.64% | XB6 water |
| street | 18.68% | XB5 street; XB6 surfaces for roadnet |
| veg | 3.28% | XB6 vegetation |
| landmarks | 12.72% | XB9 landmarks |
| traffic | 0.41% | G12 traffic |
| npc | 0.55% | G5 NPC |
| hlod | 1.54% | XB8 HLOD |
| sky | 0.26% | sky owner |

| Share group | Measured share | Provisional share |
|---|---:|---:|
| kits | 42.38% | 35.00% |
| other | 13.22% | unassigned |
| traffic_npc_actors | 5.78% | 15.00% |
| street | 20.19% | 15.00% |
| water_sky_hlod_cityx | 2.44% | 10.00% |
| veg | 3.28% | 10.00% |
| landmarks | 12.72% | 10.00% |

Post UI is not inferred from main-pass attribution; full-pipeline totals are reported separately.

### T2M candidate proxy (tier 3)

| View | Main | Total | Main gap | Total gap |
|---|---:|---:|---:|---:|
| pano_001_h270 | 254 | 354 | 74 | 94 |
| pano_001_h090 | 353 | 462 | 173 | 202 |
| pano_007_h090 | 456 | 549 | 276 | 289 |
| pano_014_h180 | 485 | 562 | 305 | 302 |
| pano_021_h270 | 452 | 538 | 272 | 278 |
| pano_055_h000 | 354 | 463 | 174 | 203 |
| pano_062_h090 | 313 | 400 | 133 | 140 |
| pano_085_h180 | 218 | 275 | 38 | 15 |
| pano_089_h270 | 603 | 673 | 423 | 413 |
| pano_092_h000 | 161 | 238 | -19 | -22 |
| pano_102_h090 | 389 | 464 | 209 | 204 |
| pano_141_h000 | 488 | 555 | 308 | 295 |
| pano_150_h090 | 399 | 465 | 219 | 205 |
| pano_190_h180 | 119 | 172 | -61 | -88 |
| pano_457_h270 | 238 | 300 | 58 | 40 |
| pano_071_h180 | 593 | 659 | 413 | 399 |
| cam_spawn | 364 | 475 | 184 | 215 |
| cam_high_center | 366 | 463 | 186 | 203 |
| cam_high_lake | 213 | 288 | 33 | 28 |
| cam_street_low | 261 | 350 | 81 | 90 |
| game_1 | 280 | 594 | 100 | 334 |
| game_3 | 310 | 724 | 130 | 464 |
| game_6 | 270 | 635 | 90 | 375 |
| game_8 | 184 | 443 | 4 | 183 |
| high_0 | 684 | 753 | 504 | 493 |
| high_1 | 641 | 701 | 461 | 441 |
| far_0 | 187 | 197 | 7 | -63 |
| far_1 | 189 | 196 | 9 | -64 |
| far_2 | 187 | 199 | 7 | -61 |
| far_3 | 187 | 195 | 7 | -65 |
| far_4 | 202 | 212 | 22 | -48 |
| far_5 | 133 | 138 | -47 | -122 |
| far_6 | 133 | 142 | -47 | -118 |
| far_7 | 121 | 139 | -59 | -121 |
| street_extra_0 | 201 | 261 | 21 | 1 |
| street_extra_1 | 127 | 204 | -53 | -56 |
| street_extra_2 | 241 | 327 | 61 | 67 |
| street_extra_3 | 207 | 288 | 27 | 28 |
| street_extra_4 | 146 | 235 | -34 | -25 |

| Remaining prefix | Subsystem | Material / blocker | Calls sum | Owner |
|---|---|---|---:|---|
| mrgm1 | buildings | MeshLambertMaterial / already merged | 1733 | XB2 kits |
| fab_main | buildings | MeshLambertMaterial / noMerge | 868 | XB2 kits |
| (unnamed) | other | MeshLambertMaterial / dyn | 606 | tag ownership on host |
| dietX_A | street | MeshPhongMaterial / non-Lambert | 600 | XB5 street; XB6 surfaces for roadnet |
| (unnamed) | actors | MeshLambertMaterial / single-in-bucket | 505 | G12/G5 actors |
| mrg10 | buildings | MeshLambertMaterial / already merged | 500 | XB2 kits |
| mrg00 | buildings | MeshLambertMaterial / already merged | 348 | XB2 kits |
| (unnamed) | other | MeshLambertMaterial / transparent | 273 | tag ownership on host |
| (unnamed) | other | MeshLambertMaterial / array material | 252 | tag ownership on host |
| (unnamed) | buildings | MeshLambertMaterial / single-in-bucket | 250 | XB2 kits |

| Subsystem | Main-call share | Owner |
|---|---:|---|
| buildings | 34.75% | XB2 kits |
| actors | 6.16% | G12/G5 actors |
| ground | 1.84% | XB6 surfaces |
| water | 0.80% | XB6 water |
| street | 12.44% | XB5 street; XB6 surfaces for roadnet |
| veg | 4.72% | XB6 vegetation |
| other | 15.55% | tag ownership on host |
| landmarks | 15.74% | XB9 landmarks |
| traffic | 1.27% | G12 traffic |
| npc | 3.14% | G5 NPC |
| hlod | 3.24% | XB8 HLOD |
| sky | 0.33% | sky owner |

| Share group | Measured share | Provisional share |
|---|---:|---:|
| kits | 34.75% | 35.00% |
| traffic_npc_actors | 10.57% | 15.00% |
| street | 14.29% | 15.00% |
| water_sky_hlod_cityx | 4.37% | 10.00% |
| veg | 4.72% | 10.00% |
| other | 15.55% | unassigned |
| landmarks | 15.74% | 10.00% |

Post UI is not inferred from main-pass attribution; full-pipeline totals are reported separately.

## Tests and diagnostics

Four new files were copied temporarily into `/work/base/tests` and run with the requested loader. The flag/merge/instance tests fail on missing modules; both hook assertions fail because base has no hooks (`tests_new_on_base.txt`). Nothing was committed to the base worktree.

Suite comparison: `{"base": {"tests": 1551, "pass": 1515, "fail": 19, "skipped": 17, "todo": 0}, "final": {"tests": 1733, "pass": 1631, "fail": 87, "skipped": 14, "todo": 1}}`.

Initially new failing names (initial run and latest rerun are retained separately): `["LD preload/stream/retry: crash, tier 3", "LD preload/stream/retry: dedup, tier 1"]`; resolved on final retest: `["LD preload/stream/retry: crash, tier 3", "LD preload/stream/retry: dedup, tier 1"]`; remaining new failures after base reproductions: `[]`.

Inherited failing names:

- 20 L3 middlegame searches: slice p95 <=8ms and max <=16ms
- A13: deterministic encodes use pinned originals and reject untrusted source bytes
- A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds
- A13F: desktop and phone each fit 2,400,000 bytes; on-disk total is informational
- CPU visibility gate detects an accidentally restored covered body
- Design repaints encode once; A12F trung_thu changes only forearms and preserves all hem accents
- a reordered garment joint palette binds by name, as required after host gltfpack
- all 32 clothing GLBs: budgets, no identity meshes/maps, all clips, five poses and 12 CPU depth orbits
- assets/art/cde/D_portrait_binh_giao.webp
- assets/art/cde/D_portrait_hien_lai.webp
- assets/art/cde/D_portrait_loc_ho.webp
- assets/art/cde/D_portrait_mai_nhac.webp
- assets/art/cde/D_portrait_man_ga.webp
- assets/art/cde/D_portrait_nghiem_buu.webp
- assets/art/cde/D_portrait_phuc_anh.webp
- assets/art/cde/D_portrait_sau_bien3.webp
- assets/art/cde/D_portrait_thao_hoa.webp
- assets/art/cde/D_portrait_truc_so.webp
- assets/art/cde/D_portrait_yen_tra.webp
- assets/brand/ui3-out/entry-female.webp
- assets/brand/ui3-out/entry-male.webp
- assets/brand/ui3-out/hero-day.webp
- assets/brand/ui3-out/hero-night.webp
- assets/brand/ui3-out/wall-day.webp
- assets/brand/ui3-out/wall-night.webp
- assets/uikit/art/C_map_station-128.png
- assets/uikit/art/C_map_station-128.webp
- assets/uikit/art/C_map_station-256.png
- assets/uikit/art/C_map_station-256.webp
- assets/uikit/art/C_map_station-64.png
- assets/uikit/art/C_map_station-64.webp
- assets/uikit/art/achievement-128.png
- assets/uikit/art/achievement-128.webp
- assets/uikit/art/achievement-256.png
- assets/uikit/art/achievement-256.webp
- assets/uikit/art/achievement-64.png
- assets/uikit/art/achievement-64.webp
- assets/uikit/art/club-flag-128.png
- assets/uikit/art/club-flag-128.webp
- assets/uikit/art/club-flag-256.png
- assets/uikit/art/club-flag-256.webp
- assets/uikit/art/club-flag-64.png
- assets/uikit/art/club-flag-64.webp
- assets/uikit/art/club-frame-128.png
- assets/uikit/art/club-frame-128.webp
- assets/uikit/art/club-frame-256.png
- assets/uikit/art/club-frame-256.webp
- assets/uikit/art/club-frame-64.png
- assets/uikit/art/club-frame-64.webp
- assets/uikit/art/club-shirt-128.png
- assets/uikit/art/club-shirt-128.webp
- assets/uikit/art/club-shirt-256.png
- assets/uikit/art/club-shirt-256.webp
- assets/uikit/art/club-shirt-64.png
- assets/uikit/art/club-shirt-64.webp
- assets/uikit/art/map-club-128.webp
- assets/uikit/art/map-club-256.webp
- assets/uikit/art/map-club-64.webp
- assets/uikit/art/title-badge-128.png
- assets/uikit/art/title-badge-128.webp
- assets/uikit/art/title-badge-256.png
- assets/uikit/art/title-badge-256.webp
- assets/uikit/art/title-badge-64.png
- assets/uikit/art/title-badge-64.webp
- bare lite keeps legacy body; wearing and removing clothes swaps surfaces on the live rig
- both shared body profiles preserve every N1 geometry/skin/clip accessor and adds no second lossy image encode
- disposable capacity 2: burst and two tabs preserve cap, reconnect preserves session and durable balance/progress
- failed base acquire releases its reservation without disposing the remaining wearer
- first page code transfer delta stays under 10 KiB and art references have provenance
- full/N1_Nam: design, bytes, masks, normals, size, deterministic export and 5 animation times
- full/N1_Nu: design, bytes, masks, normals, size, deterministic export and 5 animation times
- invalid outfit leaves the previously visible actor intact
- lite/N1_Nam: design, bytes, masks, normals, size, deterministic export and 5 animation times
- lite/N1_Nu: design, bytes, masks, normals, size, deterministic export and 5 animation times
- mandatory content has no frontage requirement, and all leased fronts leave story/jobs/party APIs usable
- partial lite publication falls back atomically when its shared body has not arrived
- pending outfit keeps body/mixer/hold, rapid selection is atomic, and 404 uses old actor
- rendered guest reminder waits for its trigger and respects snooze
- rig B reserves a resolved outfit before rig A releases during its base await
- rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice
- same input gives identical GLB bytes in both tiers and supplied repaints are the texture source
- save reminder waits behind cinematic and dismisses normally after ride without intercept deadlock
- tests/act1_chess_look.test.mjs
- tests/j5_fidelity.test.mjs
- the same selected outfit can be retried after a failed attachment
- two actors share outfit resources, retain independent bones and release only after the last wearer
- whole worn actor stays below 64 MiB at TIER 2, including retained base buffers and grip textures

Base failures now passing: `["LD preload/stream/retry: dedup, tier 1", "resize uses premultiplied alpha and dilation does not grow cutout coverage"]`. 0 failing child names remain unmatched. Supplied-dependency base reruns reproduced the previously unmatched 74 failures without copying/installing packages (`tests_base_missing_children.txt`); queue failures have their own base replay. Full names are in `tests_compare.json`.

The root prebuilt node_modules directory is absent; server/node_modules exists only in the working tree, not the archive worktree. A base file import failure does not prove its unexecuted child tests passed. CJS NODE_PATH plus an evidence-only ESM resolver let the missing child tests run against the supplied dependencies; the A12 lite fixture root was pointed at the existing payload. Full asset/history acceptance still needs the host. No dependencies were installed or vendored.

`waterbfs` base and final both reach all five destinations; outputs are byte-identical. The initial direct `diag` attempt failed without its expected port-8177 server and is retained as an unsuccessful launch. The paired standalone rerun is detailed below. Census also records `__hp.diag()` when available; that is not the full traffic diagnostic.

### Standalone diagnostic pair

The unchanged tools/diag.mjs is invoked with --software --quality lite --port 8177 --settle 4000. HPW_QA_EXTRA adds qaTier=1, seed=314159, aq=0, and gfx2=diet on final only. The evidence-only Playwright adapter blocks service workers/external requests and enters male/solo; it changes no repository file.

- base: exit=1, signal=None, timedOut=False; log diag_base.txt, metadata diag_base.json.
- final: exit=1, signal=None, timedOut=False; log diag_final.txt, metadata diag_final.json.

Base/final problem blocks are identical. Raw logs retain timing and live population differences; they are not pixel evidence.

Both runs exit 1 only because checkHerokit reads audit/herokit_keep_v1.json through git show HEAD and that committed fixture is absent in the archived base. Traffic checks show no wrong-side/off-road/wrong-way/overlap/outside violations; no JS problems are reported. This inherited fixture failure is retained; no source or audit file was changed.

## Follow-up hook contract for XB5 / XB6

No change to either owner file is included. The census counts existing self-managed veg/street batches at 922 summed calls / median 29 per view on T1 (6.21% of main-call sum). T3 records 1,092 summed calls / median 35 (8.33%). Both owners already hide count-zero batches, so a second visibility writer would be incorrect.

XB5: in `js/props.js`, anchor `cullRegister(m, rMin, rMax, keepBehind)` inside the instanced builder; expose a descriptor on the existing returned mesh, at most four added lines:

```js
m.userData.gfxBatchDescriptor = {
  owner: 'street', band: [rMin, rMax], ownsVisibility: true,
  attributes: Object.keys(m.geometry.attributes), customDepth: m.customDepthMaterial || null
};
```

The receiving street package can read live `m.count`, `instanceMatrix`, `instanceColor`, geometry and material; it must commit replacement batches in the same update as `cullRegister`/the private `CULL` owner. Do not hand the current arrays to generic instcull: iVar/aOpt/aPath are compressed in lockstep.

XB6: in `js/trees.js`, anchor `const g = { mesh, cap, idx: ... }` inside `mkGroup`; at most five added lines:

```js
g.dietDescriptor = {
  owner: 'veg', mesh, capacity: cap, ownsVisibility: true,
  attributes: ['aInst', 'aShape', 'instanceMatrix', 'instanceColor'],
  customDepth: mesh.customDepthMaterial || null
};
```

Expose `groups.map(g => g.dietDescriptor)` through the existing `_built` handle (one additional line). Commit after `finish(g, rad)` has updated count, all custom attributes, bounds and visibility. Different kit geometry cannot become an ordinary InstancedMesh merely by concatenating arrays; XB6 must retain its species/band and shadow shader semantics. These descriptors are an owner handoff, not a proven draw-call reduction.

The small-caster hook is after the legacy merges by task contract. It cannot remove shadows of tiny objects already baked into large Lambert meshes. Report that limitation rather than changing the old passes.

## For the host (XB13-H / XH0)

- Run D13 ABBA with `D13_EXTRA='&gfx2=diet'` on 4060 and 890M: `HPW_GPU=igpu|dgpu bash tools/qa/d13.sh` (choose one value per run). Compare CPU submit p50/p95 against flag off on identical source/assets.
- The default diet path now has no transforms. To review quarantined A, add a separate local QA ABBA with `D13_EXTRA='&gfx2=diet&dietOnly=A'`; do not attribute candidate figures to the default path.
- Re-run strict off pixel/program/count identity after controlling the coach-overlay animation and deferred landmark/actor/HLOD publication. Validate every candidate class separately before making it default.
- Landmark material cache-key reuse and multi-material pieces remain an XB9 follow-up. A compares exact material instances; equal-looking material clones are not proof of safe sharing.
- Repeat the complete T2 shadow-control/qaProfile=T2M std24 pair; the box experiment ended at 10/24. Do not stitch the missing views into a new population and treat that as one matched route.
- Run a final default-ON day pair and an explicit A night gate; neither is certified by the current candidate-day/default-night mix.
- Run the eight golden scenes when the X0c fixture arrives; no golden scene file exists in this base.
- Re-run suite with identical dependencies/assets in base and final. Retain inherited fixture/history/DB failures separately.
- No E atlas was implemented; any later atlas needs its own filtering/colour/memory gate. No new density, fog, LOD or shadow look change is justified by these counts.

## Self-critique

The census attribution loses ancestor names when legacy freeze lifts meshes; other remains above target. Object callbacks count actual group draws, so a multi-material object is not interchangeable with several mergeable singles. Fixed RAF stepping and incomplete streaming determinism differ from live D13. Private entropy prevents direct UUID consumption but cannot stabilize the order of asynchronous owners. The recorded T1 pano_007_h090 PNG is nearly clear background with UI despite 578 main calls in both base and flag-off. High submitted counts do not prove visible coverage: the dark frame could come from occlusion or capture behavior. Its cause was not established, no gameplay bug is asserted, and no look parameter was changed to conceal it. Only lite GLBs are available. Source identity is stronger than the current asynchronous screenshot evidence. A net scene-object reduction does not guarantee fewer calls at each frustum or equal submitted triangles. The exact roadnet allowlist and program cache keys require re-audit after X0a; r185 culling, shader precision and shadow behavior may change both savings and identity. No host CPU/GPU claim follows from SwiftShader.

STATUS: NO-GO: required T1/T3 call savings and candidate build limits fail; strict flag-off and class-A pixel identity are uncertified; A remains local-QA only; T2M experiment coverage is 10/24.
