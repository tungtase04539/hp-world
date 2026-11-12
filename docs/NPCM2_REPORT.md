# NPCM2 body export report

Source base captured before edits: `9d289ec04e37eca286b5a6dcf0207312833d757a`; branch `mac/NPCM2`.
Host: darwin/arm64, Node v24.22.2, Blender 5.2.3 LTS, gltfpack 1.3. Started 2026-11-12T01:22:22Z.

## Result and scope

The exporter, build CLI, pure Node validator and two committed L1 fixtures are complete. Both full trial builds pass strict validation across five LODs and two tiles. The final regression has 13 passes, zero failures, zero skips and zero TODOs.
Only the nine permitted source/report/fixture files are committed. Input GLBs remain outside the repository. Full hero/L0 outputs are under `$OUT/build`; `$OUT` is `/Users/macstudio/hp-world-work/jobs-out/NPCM2`.
All export work is CPU data processing and image encoding. No preview render or game renderer was used for NPCM2 evidence. No in-game visual or performance approval is claimed; NPCM9 owns that approval.

## Inputs and gates

| Input | Bytes | SHA-256 |
|---|---:|---|
| NPCM2-in.tar | — | `5c4a4169d3d447c9f04fe081c494dd5c1842770bf39e6b804d294ed6ccfd6c8d` |
| NPCM0-in.tar | — | `a5aa25bafe67c54b5dd3f03f7a91a7673ff7b0af14e3448c976a2e4fdaf397b7` |
| npcF_rigged.glb | 36105500 | `e9b49ce2fe7dd7fefbe2d4e78cf5af4f156d3d8e1f52f991d46671b0a7b86956` |
| npcM_rigged.glb | 51256344 | `83b2953e400d74738ec2ad9a935b30d5ab7b6b871a7b4a7dcb4fcde0b0cfc91f` |

Both adjacent tar digests matched. Extraction rejected absolute paths, `..`, links and non-regular entries under a 120-second alarm. Each packet’s own MANIFEST passed. Evidence: `packets.json`, `packet-bootstrap.log`, `A1-inputs.log`, `A1-NPCM0-inputs.log`.
A0 tool checks and all 14 source gates passed against the pinned base. NPCM0 approves 12000/6000/1500 for both trial bodies; its files and thresholds remain unchanged. Dependency admission is supplied by the trusted dispatcher; this job creates no admission markers.

## TASK 1–7

| Task | Result and evidence |
|---|---|
| 1: Five tiers, tiles, materials, skin, meshopt | PASS. `A3-delivery-f.log`, `A3-delivery-m.log`, `A3-delivery-strict.log`, `validation.json`. JPEG q90 bases; lossless PNG normals; roughness .8, metalness 0, no ORM map. |
| 2: Crown and requested height | PASS. Every final primitive has measured `extras.npc5Crown`; actual skinned top and runtime scale meet ±1 cm. |
| 3: Twelve joint-space sockets | PASS. 7 measured and five defaults per body; every socket passes every LOD’s bind AABB +5 cm. |
| 4: Linear-median tint triplet | PASS. Source base sampled at dominant-joint vertices; arms excluded from torso; Head front half for skin. |
| 5: Deadline build and deterministic manifest | PASS. `npcm-body/1`, canonical palette, 24 world XYZW quaternions + `restWorld.hipsY`, relative paths, SHA/bytes/texture descriptors. All eight repeat hashes match. |
| 6: Pure Node validation and runtime height | PASS. Structured errors and all eight labelled red controls; real GLTFLoader + createNpc5Rig checks in the 13-test regression. |
| 7: Trial rows and clamp fallback | PASS. F 1.60 m, M 1.72 m, no override needed. Separate 2.20 m request is flagged and uses the 1.58 m rounded crown; strict validation passes. |

## Per-body LOD and tier budgets

GPU columns are declared RGBA8 full-mip texture allocation, matching `npc5TextureBytes` and npc5 `heroBytes`. The runtime accounts geometry separately (`assets.js` geometry entries have `hero:false`); decoded geometry is also reported below. These are CPU allocation checks.

| Body | LOD | Tris | GLB bytes | Textures | Texture GPU MiB | Geometry MiB | Hero texture population / cap MiB |
|---|---|---:|---:|---|---:|---:|---|
| trial_f | hero_t3 | 11872 | 636352 | base 1024² jpeg + normal 256² png | 5.667 | 0.468 | 22.667 / 24.000 |
| trial_f | hero_t2 | 11872 | 824168 | base 512² jpeg + normal 512² png | 2.667 | 0.468 | 5.333 / 8.000 |
| trial_f | hero_lite | 5871 | 218092 | base 512² jpeg | 1.333 | 0.230 | 1.333 / 4.000 |
| trial_f | l0 | 5871 | 63824 | none | 0.000 | 0.142 | — |
| trial_f | l1 | 1370 | 23824 | none | 0.000 | 0.041 | — |
| trial_m | hero_t3 | 11994 | 700760 | base 1024² jpeg + normal 256² png | 5.667 | 0.438 | 22.667 / 24.000 |
| trial_m | hero_t2 | 11994 | 809928 | base 512² jpeg + normal 512² png | 2.667 | 0.438 | 5.333 / 8.000 |
| trial_m | hero_lite | 5993 | 223700 | base 512² jpeg | 1.333 | 0.221 | 1.333 / 4.000 |
| trial_m | l0 | 5993 | 58076 | none | 0.000 | 0.129 | — |
| trial_m | l1 | 1493 | 22092 | none | 0.000 | 0.035 | — |

T0 has zero heroes. T1/T2/T3 use 1/2/4 heroes and 1.333/5.333/22.667 MiB of their 4/8/24 MiB texture ceilings. The regression checks descriptors against the actual runtime mip calculator and hero limits.

| Body | Tile | JPEG bytes | Dimensions | RGBA8+mips bytes |
|---|---|---:|---|---:|
| trial_f | tile256 | 23833 | 256×256 | 349524 |
| trial_f | tile128 | 8648 | 128×128 | 87380 |
| trial_m | tile256 | 25740 | 256×256 | 349524 |
| trial_m | tile128 | 8072 | 128×128 | 87380 |

L0 decoded attribute/index bytes: F 148990, M 135498; both are also below 160000 bytes. L1 limits are enforced conservatively as 24000 file bytes; L0 as 160000 file bytes. Hero file caps are 1.2/.8/.5 MiB.

## Crown, bind and height

| Body | Source crown m | Row height m | Maximum height error m | Maximum bind-matrix error |
|---|---:|---:|---:|---:|
| trial_f | 1.5800001621246338 | 1.60 | 3.281e-7 | 1.418e-5 |
| trial_m | 1.7200002670288086 | 1.72 | 1.484e-7 | 1.581e-5 |

Each LOD records its own measured top after decimation. The validator replicates `rig.js:56–58` exactly, including the female fallback `1.630000114440918` and clamp .9–1.06. The tests also load each real L1 through GLTFLoader, verify primitive extras reach `geometry.userData`, evaluate its real skin, and call `createNpc5Rig`.
The missing-crown F control has an actual 1.52 m top and renders about 1.417423 m (about 1.42 m); both missing crown and wrong height are reported. `height-clamp-probe.log` verifies the out-of-clamp branch: requested 2.20 m, ratio 1.3924049204, used 1.58 m with `heightOverride`.
The source mesh node inherits .01 scale even though its skin operates on metre-space positions. Measurements therefore use the effective bind-shape `jointWorld × inverseBind`, retaining the original hierarchy and inverse binds. The palette alone is remapped into NPC5 order. The validator checks named joint order, rest quaternions/Hips y, parent links and inverse-world bind invariants on every packed LOD.

## Sockets and tint

| Socket | Joint | Measurement |
|---|---|---|
| S_HEAD_TOP | Head | highest Head-weight>.5 vertex +5mm world Y |
| S_FACE | headfront | frontmost face surface near headfront height |
| S_NECK | neck | default × crown/default-crown |
| S_CHEST | Spine02 | default × crown/default-crown |
| S_BACK | Spine02 | mesh surface ray along default direction |
| S_SH_R | RightShoulder | default × crown/default-crown |
| S_SH_L | LeftShoulder | mesh surface ray along default direction |
| S_RH | RightHand | centroid of Hand-weight>.5 vertices |
| S_LH | LeftHand | centroid of Hand-weight>.5 vertices |
| S_HIP_L | Hips | default × crown/default-crown |
| S_HIP_R | Hips | default × crown/default-crown |
| S_FOREARM_L | LeftForeArm | mesh surface ray along default direction |

All 7 surface/palm/head sockets are measured for both bodies; all three directional surface rays hit. The other five are marked `false`. Manifest offsets are source joint-local coordinates, including the .01 ancestor scale; multiplying by the joint world matrix recovers metres. The default constants are world-metre displacements before this conversion.

| Body | top | bottom | skin |
|---|---|---|---|
| trial_f | `#f9ebd8` | `#0f0e0b` | `#0f0906` |
| trial_m | `#424f51` | `#595654` | `#050605` |

The median is computed in linear RGB and encoded as sRGB hex. The Head front-half statistic includes the trial bodies’ baked hair, producing the measured dark values above. Sample counts and socket offsets are retained in each manifest.

## UV bake, packing and determinism

Hero UVs remain the source UVs. L0/L1 use conformal anatomical front/back charts with cuts for each disconnected component. Original corner UVs remain available for barycentric source-colour sampling onto each LOD’s own charts. Subtexel triangles receive a centroid colour sample before four-pixel dilation. No image is embedded in L0 or L1.
L0 retains 16-bit dyadic UV precision; L1 uses 10-bit dyadic UVs. Low LOD normals are area-weighted across coincident wedges. gltfpack uses meshopt `-cc -ce ext -kn -km -ke -kv`, float UVs, 14-bit positions/8-bit normals normally, and 11-bit positions/6-bit normals for L1. It performs no second triangle simplification. Optional GLB defaults are omitted; primitive crown JSON is patched after packing without changing compressed payload bytes.
Seed 471, fixed versions, sorted JSON and LF are pinned. The second F build in `$OUT/build2` matches all 7 output file hashes and the entire manifest hash. Evidence: `A3-delivery-repeat-f.log`, `determinism.json`.

| Body / tile | Raster-covered texels | Subtexel triangles | Added centroid texels |
|---|---:|---:|---:|
| trial_f / tile256 | 39779 | 1915 | 226 |
| trial_f / tile128 | 9284 | 528 | 135 |
| trial_m / tile256 | 32936 | 2426 | 43 |
| trial_m / tile128 | 8284 | 600 | 29 |

## Acceptance commands and evidence

`D=$OUT/NPCM2-in/deadline.mjs`, `INPUT=$OUT/NPCM2-in`, `G=$OUT/NPCM0-in/glb`; cwd is the provided NPCM2 worktree. All commands and exits, including rejected intermediate exports, are retained in `commands.jsonl` and the named logs.

| Gate | Command (with the variables above) | Exit / evidence |
|---|---|---|
| A0 | `node "$D" 120 node "$INPUT/check.mjs" tools` | 0; `A0-tools.log` |
| A1 | `node "$D" 60 node "$INPUT/check.mjs" inputs` | 0; `A1-inputs.log` |
| A1 | `node "$D" 300 node "$OUT/NPCM0-in/check.mjs" inputs` | 0; `A1-NPCM0-inputs.log` |
| A1 | `node "$D" 120 node "$INPUT/check.mjs" requires 9d289ec04e37eca286b5a6dcf0207312833d757a` | 0; `A1-requires.log` |
| A2 red | `node "$D" 600 node --test --test-reporter=tap --test-concurrency=1 tests/npcm/export.test.mjs` on unchanged production | 1, 12 intended feature assertions initially; final 13-test version also fails on missing tools in `base-red-final.tap` |
| A2 final | Same test command after implementation and fixture copy | 0, 13/13; `A2-delivery.log`, `final.tap` |
| A3 F | `node "$D" 3000 node tools/npcm/build.mjs build --rigged "$G/npcF_rigged.glb" --id trial_f --sex F --height 1.60 --out "$OUT/build"` | 0; `A3-delivery-f.log` |
| A3 M | Same build command for npcM_rigged.glb, trial_m, M, 1.72 | 0; `A3-delivery-m.log` |
| A3 strict | `node "$D" 300 node tools/npcm/validate.mjs --build "$OUT/build" --strict` | 0; `A3-delivery-strict.log`, `validation.json` |
| A3 repeat | F build command with `--out "$OUT/build2"` | 0; `A3-delivery-repeat-f.log`, eight equal SHA pairs in `determinism.json` |
| A4 select | `node "$D" 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 9d289ec04e37eca286b5a6dcf0207312833d757a --json --no-cache` | 0, full=false; `A4-selection.log` and final selection log |
| A4 exact run | `node "$D" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 9d289ec04e37eca286b5a6dcf0207312833d757a --run --no-cache` | 124 after stopping the stalled existing I1e test via its deadline controller; `A4-run.log` |
| A4 recovery | Same selector with evidence-only `--import "$OUT/selector_force_exit.mjs"` before the script | Real selector summary below; every child assertion remains enabled. `A4-force-exit.log` |
| A5 | `node "$D" 120 node "$INPUT/check.mjs" final 9d289ec04e37eca286b5a6dcf0207312833d757a` | 0; all source/Provides/scope/caps/brand checks pass; `A5-reviewed.log` |

## Selected tests and pinned-base comparison

```text
TEST_SELECT pass=408 fail=22 files=41 ms=685387 skip=10
```

The exact selector run and a retry with `--test-timeout 240000` stalled after the existing I1e assertions. Both were stopped through their owned deadline controllers and retained as blockers. The recovery preload adds only Node’s `--test-force-exit` to the selector’s test subprocesses, so all selected assertions and both original reporters still run. It changes no repository tool or test and does not change feature caps. The standalone NPCM2 test exits normally without it.
Selected failure names: 22; reproduced against the clean pinned base: 22; unresolved: 0. All are classified base/env under the Mac test rule.
For the replay, only newly added NPCM2 files are temporarily moved into `$OUT/base-replay-held`; HEAD and tracked source remain at the pinned base. `base-clean.json` records an empty Git status. The final new test is first replayed against unchanged production, then the selected failing files are replayed, and all NPCM2 file hashes are restored exactly. Evidence: `base-red-final.tap`, `base-env-root.tap`, `base-env-v2.tap`, `base-env-pages.tap`, `base-replay.json`.

Base/env categories: existing NPC5 host-input census entry; absent `audit/herokit_keep_v1.json`; Linux `/proc`/`prctl` supervisors on Darwin; existing release-plan/refusal differences; host GPU lease contention. The native-origin tests passed during the first base replay when the lease was available. An isolated current replay and a second clean-base replay both report the identical `GPU lock timeout` with 3 slots busy. That second replay also restores every NPCM2 hash. Evidence: `A4-native-isolated.log`, `base-env-native.tap`, `base-native.json`. No body renderer evidence is claimed. Individual names are retained in `classification.json` and selector logs. No full suite was run.

## Provides, scope and brands

PASS: all six Provides patterns plus their runtime behaviour are covered by A2 and the real builds. All source gates are evaluated against the pinned base, including the negative pre-existence gate.
Fixture inventory: exactly two bodies × (l1.glb + manifest.json); 94033 total bytes, below 262144. Each file is below 65536 bytes. Manifest paths are relative. No hero, L0, tile or input GLB is committed.
The final check validates changed-file scope and scans text plus GLB JSON chunks for brands. Diff statistics and the complete gate output are retained in `A5-reviewed.log`. No js/content/NPCM0/char/ai/assets/KNOWLEDGE/CI files are changed.

## NPCM2 (2026-11-12)

A skinned GLB’s mesh-node transform can differ from the effective bind transform by 100×. Derive bind-pose measurements from the skin, retain inverse binds by joint name, and verify with the real GLTFLoader. Small L1 budgets also require compact charts, smooth low-LOD normals, explicit UV precision and removal of redundant GLB defaults. Keep `npc5Crown` on primitive extras after gltfpack, and calculate full mip allocation rather than encoded image bytes.

## Remaining integration work and limits

NPCM4 must add JPEG decoding to the npc5 texture pool, consume the joint-local socket offsets, and apply NPCM3’s rest-corrected clips. Every texture descriptor records `encoding` explicitly. The current pool accepts PNG/KTX2 only, so this report does not certify loading these hero JPEGs through that unchanged pool.
NPCM6 owns atlas integration; NPCM8 owns artifact ingestion; NPCM9 owns in-game visuals and performance. The trial bodies have no D4 identity row. No paid API calls, installs, downloads, new art, release, deployment or push were performed. No child agents were used.

STATUS: GO

## Rà soát 12/11: tint `skin` và `bottom` chỉ mang tính tham khảo

`tint.skin` (#0f0906 / #050605) và `tint.bottom` của trial_f (#0f0e0b) gần đen vì vùng lấy mẫu nửa trước đầu dính tóc/đảo atlas tối. Đúng đặc tả nhưng KHÔNG phải màu da. NPCM4/NPCM6/D4 impostor KHÔNG dùng `skin` làm màu nền tô lại cho tới khi sửa lấy mẫu (chỉ lấy đỉnh mặt, lọc độ sáng/bão hoà, thêm kiểm tra luma hợp lý trong `validate.mjs` kèm control đỏ, dựng lại manifest/fixture bằng Blender trên Mac). Việc theo dõi: `phaseD/jobs/NPCM2-FOLLOWUP.md`.
