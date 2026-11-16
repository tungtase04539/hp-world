# VETCAM1 — character UV bleed clamp

Base/diff: `0b0038829a4d3794c2e6d14f2d4c50a030637143`. Branch: `mac/VETCAM1`.
Implementation commit: `0299406bf9aab7faf583c576a0b164a2e775cadc`.
Evidence directory E: `/Users/macstudio/hp-world-work/jobs-out/VETCAM1`.

The character-only shader clamp removes most orange/tan clothing streaks without changing assets. At the diagnosis's 150 px/m, the student bleed index falls **2.86% → 0.39%**, and Anh Hiển **0.74% → 0.23%**. Small dots remain where UV islands touch within two texels, including P3 trousers. This is fix A; UV repacking/resampling is outside this change.

## Implementation

`js/actor_material.js` clamps map, emissiveMap, normalMap, roughnessMap and metalnessMap samples using `textureGrad`. Each sampler obtains its own level-zero `textureSize`; `lod = log2(max(length(dx*size), length(dy*size)))`, with a finite floor for constant UVs, and `k = exp2(min(0, 1.5-lod))`. The gradients remain unchanged below the limit. `ACTOR_TEXTURE_LOD_MAX` supplies the GLSL define and is included in `:actor_lod_clamp_v1:1.5`. The default Three cache key retains the preceding hook's identity. Installation is idempotent.

The hook runs only when `renderer.capabilities.isWebGL2 === true`. WebGL1/unsupported shaders retain their source bytes. Existing actor fill, exposure, scalar material values, texture objects, filters and anisotropy are preserved. No material prototype or non-character material is patched.

NPC4 clothmask now calls its previous hook with `(shader, renderer)` and extends its cache key. The following fade wrapper also forwards both arguments and `this`; forwarding only the shader would silently disable the WebGL2 clamp. Existing actor-look accessors compose correctly with these snapshots. Far/rider impostor paths retain their own shaders. `js/n1_character.js` already routes full, cheap and Lambert materials through `actorMaterial`, so it needs no edit; `js/gfx/actors/look.js` also needs no edit. Runtime idle selection remains the dispatch C3; M2 is used for the requested paired studio evidence.

No texture, GLB or `ASSETS_SHA` changed. Asset pin remains `9073cf7f5a87f03794ce3aa3ba1d5ec2421d860e`. The offline diagnostic inputs match the attached diagnosis:

| Input | SHA-256 |
|---|---|
| `assets/n2/nq_hs_male.glb` | `644515256da8f7cac982a5d7869e4befff1e2c071aa95af27c8d2f904c136f45` |
| `assets/npc4_P3_l0_f1.glb` | `2ecd28ba4be5cf4dc81ede5ae1a97d6c3f60b7a971572bd6670a8d2e5f9b0d95` |

`KNOWLEDGE.md` has a characters-section entry “UV bleed → clamp LOD,” including hook forwarding and residual-dot limitations.

## Native visual and motion evidence

All look/performance captures use `tools/qa/gpulock.mjs` and native `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. The final capture has **errors=[], missing=[]**. Before uses the two exact production modules from the pinned base; after uses the committed modules, whose hashes match `capture.json`. Assets are served from the immutable pin over an ephemeral loopback server. No external network, Meshy call or substitute assets are used.

- `E/owner/vet_cam_truoc_sau.jpg`: full before/after grid, with original 1280×720 NPCIDLE4 M1/M2 studio views, student in the NQ yard at about 8 m, and Anh Hiển at 6 m and 20 m at night.
- `E/owner/studio-m2-before-after.png`: 1280×720 M2 paired 2×2 view. The original studio camera, model scale, lighting and pose preparation are retained. Source: `E/studio.html`.
- `E/owner/chi_tiet_vet_cam.jpg`: nearest-neighbour trousers/shoes crops; no smoothing hides residual dots. Full-resolution PNGs are retained for all eight views.
- `E/owner/di_bo_truoc_sau.mp4`: six seconds, 15 fps, 90 frames, 2560×764 paired walking student at mid distance. Both sides retain 90 distinct 1280×720 JPEG source frames. CPU H.264 encoding is independently checked by `owner/video-validation.json`: duration=6, fps=15, frames=90.
- `E/owner/walking-contact.jpg`: sampled poses at frames 0/15/30/45/60/75/89. Trousers stay visibly cleaner through the walk; small hair/shoe dots remain. No observed shimmer increase outweighs the removed streaks in these poses, so LOD 1.5 is retained on every tier and bias −1 is not selected. The complete clip is included for continuous review.
- `E/owner/tom_tat.txt`: Vietnamese, exactly six lines, with measured before/after bleed percentages.

The live NQ scene supplies terrain, buildings, lighting, shadows and the production render/composer path. QA places repeatable actors at `(-242, 2, 278)`. Students use real `makeN1Player` rigs and their full/lite selection; the controlled P3 fixture uses the pinned Anh Hiển GLB, the same actor material, M2 and cosmetic width 0.93. The unit regression separately executes the actual production NPC4 cloth/fade hook bodies.

`E/owner-validation.json` checks source hashes, Metal identity, empty errors/missing, all eight still dimensions, 90 distinct hashes on each side and in the paired sequence, MP4 metadata, and summary length. First capture attempt failed in the QA server (shipped UI assets incorrectly requested from the GLB pin, and an unguarded readiness predicate); its log/metadata are retained as `capture-attempt1.*`. The corrected final run has no such errors.

## Bleed measurement and remaining dots

The attached `render2.mjs`, `glbload.mjs` and sampling math are preserved under `E/scripts`. Only the Windows image I/O is adapted to installed Sharp on this Mac; meshopt decoding and raster/sampling/threshold math are unchanged. The method renders unlit bind pose at 150 px/m using trilinear mip sampling versus 6× supersampled mip 0, then counts fully covered character pixels whose maximum sRGB channel difference exceeds 48/255.

| Character | Interior pixels | Bleed pixels before → after | Bleed % before → after |
|---|---:|---:|---:|
| Student | 11,295 | 323 → 44 | 2.86 → 0.39 |
| Anh Hiển | 17,255 | 127 → 40 | 0.74 → 0.23 |

Logs: `E/bleed-{student,hien}-{before,after}.json`. Reproduction: `timeout 300s node E/scripts/render2.mjs E/student.glb E/student 150 clamp:1.5` (use `plain` for baseline). This is the diagnosis's CPU metric, not a GPU pixel percentage; GPU-generated mip chains and animated perspective views differ from the CPU reference.

Fix A cannot separate colours already mixed at mip 0–1 in ≤2-texel gaps. P3 trousers retain isolated orange/tan dots at those seams; minor dots remain on shoe edges/hair. P3 l1/l2's previously documented tiny recolour residue is also outside this shader fix. Removing these completely requires the separately scoped fix B / UV padding and texture resampling; no such asset work was performed here.

## Performance

Five complete ABBA blocks per tier, 30 simultaneously visible and selected NQ student rigs, actual NQ yard, same 1280×720/PR1, pinned quality, static scene, production frame/composer and default 60 fps cap. Only the measured context runs; the other context's animation-frame queue is paused. Tier 1 is the forced quality tier on the same M5 Ultra, not a claim about physical iPhone performance. `E/capture.json` retains every window; `E/perf-summary.json` validates order, count=30, at least 120 samples/window, PR1 and the ±2% frame-p95 comparison for each block.

| Tier | Frames before / after | Frame p50 ms | Frame p95 ms | CPU frame p50 ms | GPU p50 ms |
|---|---:|---:|---:|---:|---:|
| T3 | 1,322 / 1,322 | 16.7 → 16.7 | 16.7 → 16.7 | 5.50 → 5.70 | 2.827 → 3.063 |
| T1 | 1,321 / 1,321 | 16.7 → 16.7 | 16.7 → 16.7 | 5.40 → 5.30 | 1.127 → 1.139 |

Frame p95 delta is 0% within numerical noise on both tiers, and each ABBA block meets ±2%. Draw calls remain 453 on T3 and 502 on T1. Background triangle-count variation is 16–20 triangles, below 0.001% of the scene.

The 60 fps frame result is capped. **T3 GPU render cost increases 0.235 ms / 8.32%; T1 increases 0.013 ms / 1.12%.** These are measured WebGL2 timer queries, not GPU estimates from CPU time. The frame deadline comparison does not establish an uncapped-throughput delta within 2%; no zero-cost GPU claim is made.

## Tests and diagnostics

- New `tests/vetcam1.test.mjs`: 4/4 both plain and `--import ./tests/net/register.mjs`. Covers all actor-material paths and five map samples, previous hooks and renderer/context, real NPC4 cloth/fade bodies, actor look on/off, clamp cache identity, unsupported shader byte preservation, idempotence and unrelated material isolation.
- Same test bytes against exact pinned-base actor/NPC4 modules: **1 pass / 3 assertion failures**, both launch modes. It fails on missing clamp/chain behaviour, not missing new exports. `E/fails-on-base-{plain,register}.log`; the unsupported-path control still passes.
- Focused standard set: **406 tests, 405 pass, 0 fail/cancel, 1 existing skip**, both modes. Logs: `focused-final-{plain,register}.log` (399 tests) and `economy-{plain,register}.log` (7 tests). Set: npcidle1/2/3/3f/4, linh_seat, net/economy_review, npc4_seated, npc4_lod_regression, npc4_npcqfix, a2g_npc4_geom, vetcam1. Existing skip is the unavailable gltfpack library/WASM fixture.
- Actor-look regression: 17/17 with register, `E/actor-look-final.log`. No shader/kit fixture values changed.
- E10/CIFIX73/84/94 census: 12/12 after tracking the new file, `E/census-final.log` + `E/cifix73.log`; no incidental census changes required.
- `tools/diag.mjs`: native Metal T3, all entities OK, 0 JS errors, all traffic violation counters zero (`E/diag.log`).
- `tools/waterbfs.mjs`: 5/5 destinations reachable (`E/waterbfs.log`, `water_debug.png`).
- `planBuild` at the implementation commit: default and phocang both **errors=[]**, `E/plan-build.json`. Plan only; no build/deploy/restart.
- Syntax and `git diff --check` pass.

## Required selector

```text
timeout 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 0b0038829a4d3794c2e6d14f2d4c50a030637143 --run --test-timeout 180000
```

```text
TEST_SELECT_INFO base=0b0038829a4d3794c2e6d14f2d4c50a030637143 changed=5 selected=547/1921 full=no graph_ms=769 parsed=5459 reparsed=1
TEST_SELECT pass=5761 fail=18 files=546 ms=3776181 skip=79
```

The selector completed with raw exit code 1: **5,761 passes, 18 failed cases in 9 files, 79 skips**. Every failed case reproduces on the pinned base with the same assertion/error; **unmatched=[]**, baseOnly=[]. These are base/environment failures under the MAC TEST RULE. New/changed character tests and the deliverable diagnostics pass. The plan selects **547 files = 546 executed + 1 Darwin quarantine**; full=no throughout. Log: `E/test-select-run.log`.

The observed inherited failures are checked in a detached worktree at the exact pinned base, using the same Mac preload and launch mode (register for root/v2, plain for pages/server). `--test-force-exit` is added only on bounded base diagnostic reruns to avoid a failed Linux cleanup fixture retaining the test runner. No assertion in these environment tests is changed.

| Selected file | Failed cases | Identical base/environment cause | Base log in E |
|---|---:|---|---|
| `tests/npc4_gpulock.test.mjs:4` | 1 | Mac compatibility queue value 250 vs historical 3000 | `base-root-env.log` |
| `tests/nx86_mackit_negative_fixture.test.mjs:8,34` | 4 | Darwin `dlsym(...prctl)` missing in Linux supervisor | `base-root-env.log` |
| `tests/v2/i1e_activation.test.mjs:153` | 1 | `ENOENT`, `scandir /proc` | `base-v2-env.log` |
| `tests/v2/nx07_migration_scope.test.mjs:12,17` | 2 | NX75 supervisor explicitly requires Linux `/proc`/`prctl` | `base-v2-migration-env.log` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs:32,88,107,207` | 4 | Same unsupported supervisor; startup cannot reach held state | `base-v2-migration-env.log` |
| `tests/pages/build_pages.test.mjs:175` | 1 | Same portrait WebP assertion, `10650 !== 42648` | `base-pages-build-env.log` |
| `server/test/i1a_economy.test.js:50` | 1 | `ENOENT`, `mkdtemp /work/i1a-restart-XXXXXX` | `base-server-env.log` |
| `server/test/i1e_internal.test.js:24` | 1 | `ENOENT`, `/proc/self/task/<PID>/children` | `base-server-env.log` |
| `server/test/nx140_gateway_seq_fuzz.test.js:9,24,39` | 3 | Same `false !== true`; seeded preflight reports `child-rss-ceiling` / `resource-baseline` on Node 24 arm64 | `base-server-nx140-env.log` |

`E/selector-base-comparison.json` indexes the paired failed cases; `E/compare-selector.py` reproduces the comparison, normalizing checkout prefixes, title durations, the PID in `/proc/self/task/<PID>/children` and NX140’s unique temporary evidence-directory suffix. No fault/resource result field is normalized. The numeric queue/WebP assertion values are unchanged on base. The Darwin quarantine skips `tests/fix2fu_watchdog.test.mjs` (known `/proc` fixture leak) with `TEST_SELECT_DARWIN_SKIP`; laptop CI re-runs these environment cases on Linux after merge.

Selected browser-driven regressions are run headlessly as selected, including the existing E9 font-atlas and GFX draw checks; these functional tests are separate from the Metal visual/performance captures. The selector never requests FULL. Its 20-minute Mac-wide slot queue ended with `TEST_SELECT_WAIT_OVERFLOW`, after which the configured runner continued. The report-inclusive plan remains 547 selected files with no additions/removals from the final source plan (`E/selector-selection-comparison.json`).

## Test oracles updated

These are the only edits outside the original WRITE_SET, under the owner's “TEST ORACLES OUTSIDE WRITE_SET” authorization. Cited decision: **VETCAM1 owner 17/11, task A §1–2 requires a character LOD clamp, preserving preceding hooks and including the clamp in customProgramCacheKey.** No test is deleted and no unrelated assertion is weakened.

- `tests/npcidle3.test.mjs:123`: before, the entire `js/npc4.js` hash had to equal historical dispatch, pinning the overwritten cloth hook and lost renderer. After, the entire source must equal historical dispatch plus exactly three literal replacements for the authorized cloth-chain declaration/call, key extension and fade renderer forwarding. All other NPC4 bytes, all four other source-file hashes and the female-base assertion remain pinned. Verified in both modes; initial failure is retained in `focused-{plain,register}.log`.
- `tests/npcidle4.test.mjs:64`: same before/after byte-oracle adjustment. The rest of the file's legacy/female/standing phase and clip assertions remain unchanged. The combined NPCIDLE3/4 checks pass 130/130 in each mode (`oracles-{plain,register}.log`, also in the final focused run).
- `tests/gfx_xb7_look.test.mjs:15`: before, actor plain/club keys equalled the pre-clamp key, even with XB7 off. After, exactly four actor rows add `:actor_lod_clamp_v1:1.5` before the club suffix, and their SHA-256 keys are recomputed. Plain cache hash `0f4ffcfc…` → `46dc95ce…`; club `da754f45…` → `3ba25801…`. Every vertex/fragment hash, kit key/hash, other actor row and flag grammar assertion remains pinned. Historical fixture is untouched. `actor-look.log` retains the pre-adjustment failure; final 17/17 passes.

## Incidental and delivery

No incidental census/registry/snapshot edits. No assets, asset pin, non-character materials, source-text checkers or build/deploy tools changed. No push, deployment, release, product-server restart, credentials/auth-home access, sudo, external network, Meshy call or child agents. No port cleanup or signalling of other jobs. The selected I1e cleanup test failed on the absent Darwin `/proc` and left its own detached fixtures keeping the selector open. After fresh verification of both PIDs’ ancestry through this session’s selector launcher and their worktree cwd, only those two fixtures (44108 and 44105) received SIGTERM; `E/selector-owned-cleanup.jsonl` records the verification. The selector then continued. QA uses owned ephemeral servers and closes its own browser/servers in `finally`.

Canonical report copies in `docs/VETCAM1_REPORT.md` and E have identical content. Implementation is committed on `mac/VETCAM1`; report commit is separate.

STATUS: GO
