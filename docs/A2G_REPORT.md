# A2G — Rebuild geometry NPC4 lite

**NO-GO for asset acceptance.** All 48 rebuilt candidates meet the static topology, triangle, byte, texture and rig checks. The CPU images still fail the visual requirement: P8 loses its nose/mouth/lower-face shape at the lite cap; bright/dark facets on P5 hair and small dark creases on P7 hair remain. Do not describe this package as “holes fixed” or repin it as accepted art.

Base: `78d906ce2c31279bc3c40bbfa3cb4fb2d74ec97c` (provided noibo snapshot). Source pin: `7e488f9fb56ce25704c1598d50683d8f0e1cac23`. All 96 input GLBs came from read-only `/work/attach/A2G-in/src/`; A2F texture issues are outside this job. Read together with `docs/A2_REPORT.md` and the A2 entry in `KNOWLEDGE.md`.

Delivery: `/work/evidence/out-assets/assets_lite/` contains **48 `.glb.gz` candidates**, with `/work/evidence/out-assets/MANIFEST.json`. Every output is meshopt-packed, so there is no `NEEDS_MESHOPT.txt`. GLB bytes total **32,413,576 B**, gzip bytes total **25,064,517 B**. Manifest SHA-256: `6ed84d222791c8865671b77322bdd3d4c01f857d61847a9a2a77766315ba017b`. Manifest hashes and byte counts describe the decompressed GLBs. `README.txt` explicitly marks the candidates NO-GO.

## Step 0 — measured before edits

All 96 files measured before any repository changes. Counts weld positions only at Euclidean tolerance `1e-5 × bbox diagonal`; UV/normal splits do not create boundary edges. Every input has one triangle primitive. Full has 4–160 open edges, compared with 2,768–3,145 in lite. Full is not closed; its existing boundaries and non-manifold edges remain reference limits. No degenerate input triangles. Raw data and original measurement script: `/work/evidence/a2g/step0.json`, `step0.tsv`, `measure.mjs`.

| File | Triangles | Vertices (attribute splits) | Open edges | Non-manifold edges | Degenerate triangles | Bytes |
|---|---:|---:|---:|---:|---:|---:|
| assets/npc4_P1_l0_f0.glb | 6746 | 11488 | 17 | 23 | 0 | 1962540 |
| assets/npc4_P1_l0_f1.glb | 6746 | 11488 | 17 | 23 | 0 | 1962540 |
| assets/npc4_P1_l1_f0.glb | 6746 | 11488 | 17 | 23 | 0 | 1345200 |
| assets/npc4_P1_l1_f1.glb | 6746 | 11488 | 17 | 23 | 0 | 1345200 |
| assets/npc4_P1_l2_f0.glb | 6746 | 11488 | 17 | 23 | 0 | 1418356 |
| assets/npc4_P1_l2_f1.glb | 6746 | 11488 | 17 | 23 | 0 | 1418356 |
| assets/npc4_P2_l0_f0.glb | 6606 | 11631 | 72 | 118 | 0 | 2381684 |
| assets/npc4_P2_l0_f1.glb | 6606 | 11631 | 72 | 118 | 0 | 2381684 |
| assets/npc4_P2_l1_f0.glb | 6606 | 11631 | 72 | 118 | 0 | 1610584 |
| assets/npc4_P2_l1_f1.glb | 6606 | 11631 | 72 | 118 | 0 | 1610584 |
| assets/npc4_P2_l2_f0.glb | 6606 | 11631 | 72 | 118 | 0 | 1664676 |
| assets/npc4_P2_l2_f1.glb | 6606 | 11631 | 72 | 118 | 0 | 1664676 |
| assets/npc4_P3_l0_f0.glb | 6778 | 9520 | 4 | 2 | 0 | 1961112 |
| assets/npc4_P3_l0_f1.glb | 6778 | 9520 | 4 | 2 | 0 | 1961112 |
| assets/npc4_P3_l1_f0.glb | 6778 | 9520 | 4 | 2 | 0 | 1276652 |
| assets/npc4_P3_l1_f1.glb | 6778 | 9520 | 4 | 2 | 0 | 1276652 |
| assets/npc4_P3_l2_f0.glb | 6778 | 9520 | 4 | 2 | 0 | 1298008 |
| assets/npc4_P3_l2_f1.glb | 6778 | 9520 | 4 | 2 | 0 | 1298008 |
| assets/npc4_P4_l0_f0.glb | 6700 | 10487 | 8 | 7 | 0 | 1876516 |
| assets/npc4_P4_l0_f1.glb | 6700 | 10487 | 8 | 7 | 0 | 1876516 |
| assets/npc4_P4_l1_f0.glb | 6700 | 10487 | 8 | 7 | 0 | 1294640 |
| assets/npc4_P4_l1_f1.glb | 6700 | 10487 | 8 | 7 | 0 | 1294640 |
| assets/npc4_P4_l2_f0.glb | 6700 | 10487 | 8 | 7 | 0 | 1356656 |
| assets/npc4_P4_l2_f1.glb | 6700 | 10487 | 8 | 7 | 0 | 1356656 |
| assets/npc4_P5_l0_f0.glb | 6750 | 9917 | 11 | 9 | 0 | 1869732 |
| assets/npc4_P5_l0_f1.glb | 6750 | 9917 | 11 | 9 | 0 | 1869732 |
| assets/npc4_P5_l1_f0.glb | 6750 | 9917 | 11 | 9 | 0 | 1308588 |
| assets/npc4_P5_l1_f1.glb | 6750 | 9917 | 11 | 9 | 0 | 1308588 |
| assets/npc4_P5_l2_f0.glb | 6750 | 9917 | 11 | 9 | 0 | 1372244 |
| assets/npc4_P5_l2_f1.glb | 6750 | 9917 | 11 | 9 | 0 | 1372244 |
| assets/npc4_P6_l0_f0.glb | 6742 | 11553 | 12 | 26 | 0 | 2155552 |
| assets/npc4_P6_l0_f1.glb | 6742 | 11553 | 12 | 26 | 0 | 2155552 |
| assets/npc4_P6_l1_f0.glb | 6742 | 11553 | 12 | 26 | 0 | 1605276 |
| assets/npc4_P6_l1_f1.glb | 6742 | 11553 | 12 | 26 | 0 | 1605276 |
| assets/npc4_P6_l2_f0.glb | 6742 | 11553 | 12 | 26 | 0 | 1549596 |
| assets/npc4_P6_l2_f1.glb | 6742 | 11553 | 12 | 26 | 0 | 1549596 |
| assets/npc4_P7_l0_f0.glb | 6629 | 11723 | 92 | 79 | 0 | 2286544 |
| assets/npc4_P7_l0_f1.glb | 6629 | 11723 | 92 | 79 | 0 | 2286544 |
| assets/npc4_P7_l1_f0.glb | 6629 | 11723 | 92 | 79 | 0 | 1602480 |
| assets/npc4_P7_l1_f1.glb | 6629 | 11723 | 92 | 79 | 0 | 1602480 |
| assets/npc4_P7_l2_f0.glb | 6629 | 11723 | 92 | 79 | 0 | 1602056 |
| assets/npc4_P7_l2_f1.glb | 6629 | 11723 | 92 | 79 | 0 | 1602056 |
| assets/npc4_P8_l0_f0.glb | 6496 | 11096 | 160 | 135 | 0 | 2223368 |
| assets/npc4_P8_l0_f1.glb | 6496 | 11096 | 160 | 135 | 0 | 2223368 |
| assets/npc4_P8_l1_f0.glb | 6496 | 11096 | 160 | 135 | 0 | 1548560 |
| assets/npc4_P8_l1_f1.glb | 6496 | 11096 | 160 | 135 | 0 | 1548560 |
| assets/npc4_P8_l2_f0.glb | 6496 | 11096 | 160 | 135 | 0 | 1476844 |
| assets/npc4_P8_l2_f1.glb | 6496 | 11096 | 160 | 135 | 0 | 1476844 |
| assets_lite/npc4_P1_l0_f0.glb | 1850 | 3586 | 3050 | 0 | 0 | 734828 |
| assets_lite/npc4_P1_l0_f1.glb | 1850 | 3588 | 3052 | 0 | 0 | 734964 |
| assets_lite/npc4_P1_l1_f0.glb | 1850 | 3586 | 3050 | 0 | 0 | 557880 |
| assets_lite/npc4_P1_l1_f1.glb | 1850 | 3588 | 3052 | 0 | 0 | 558016 |
| assets_lite/npc4_P1_l2_f0.glb | 1850 | 3586 | 3050 | 0 | 0 | 573816 |
| assets_lite/npc4_P1_l2_f1.glb | 1850 | 3588 | 3052 | 0 | 0 | 573952 |
| assets_lite/npc4_P2_l0_f0.glb | 1849 | 3729 | 3145 | 0 | 0 | 1024052 |
| assets_lite/npc4_P2_l0_f1.glb | 1849 | 3729 | 3143 | 0 | 0 | 1024052 |
| assets_lite/npc4_P2_l1_f0.glb | 1849 | 3729 | 3145 | 0 | 0 | 805792 |
| assets_lite/npc4_P2_l1_f1.glb | 1849 | 3729 | 3143 | 0 | 0 | 805792 |
| assets_lite/npc4_P2_l2_f0.glb | 1849 | 3729 | 3145 | 0 | 0 | 817912 |
| assets_lite/npc4_P2_l2_f1.glb | 1849 | 3729 | 3143 | 0 | 0 | 817912 |
| assets_lite/npc4_P3_l0_f0.glb | 1849 | 3368 | 3011 | 0 | 0 | 797416 |
| assets_lite/npc4_P3_l0_f1.glb | 1849 | 3354 | 3005 | 0 | 0 | 796464 |
| assets_lite/npc4_P3_l1_f0.glb | 1849 | 3368 | 3011 | 0 | 0 | 603016 |
| assets_lite/npc4_P3_l1_f1.glb | 1849 | 3354 | 3005 | 0 | 0 | 602064 |
| assets_lite/npc4_P3_l2_f0.glb | 1849 | 3368 | 3011 | 0 | 0 | 608276 |
| assets_lite/npc4_P3_l2_f1.glb | 1849 | 3354 | 3005 | 0 | 0 | 607324 |
| assets_lite/npc4_P4_l0_f0.glb | 1850 | 3564 | 3088 | 0 | 0 | 734752 |
| assets_lite/npc4_P4_l0_f1.glb | 1850 | 3562 | 3090 | 0 | 0 | 734616 |
| assets_lite/npc4_P4_l1_f0.glb | 1850 | 3564 | 3088 | 0 | 0 | 570432 |
| assets_lite/npc4_P4_l1_f1.glb | 1850 | 3562 | 3090 | 0 | 0 | 570296 |
| assets_lite/npc4_P4_l2_f0.glb | 1850 | 3564 | 3088 | 0 | 0 | 583332 |
| assets_lite/npc4_P4_l2_f1.glb | 1850 | 3562 | 3090 | 0 | 0 | 583196 |
| assets_lite/npc4_P5_l0_f0.glb | 1850 | 3253 | 2768 | 0 | 0 | 756752 |
| assets_lite/npc4_P5_l0_f1.glb | 1850 | 3246 | 2768 | 0 | 0 | 756276 |
| assets_lite/npc4_P5_l1_f0.glb | 1850 | 3253 | 2768 | 0 | 0 | 583680 |
| assets_lite/npc4_P5_l1_f1.glb | 1850 | 3246 | 2768 | 0 | 0 | 583204 |
| assets_lite/npc4_P5_l2_f0.glb | 1850 | 3253 | 2768 | 0 | 0 | 600164 |
| assets_lite/npc4_P5_l2_f1.glb | 1850 | 3246 | 2768 | 0 | 0 | 599688 |
| assets_lite/npc4_P6_l0_f0.glb | 1850 | 3650 | 3132 | 0 | 0 | 877616 |
| assets_lite/npc4_P6_l0_f1.glb | 1850 | 3648 | 3142 | 0 | 0 | 877480 |
| assets_lite/npc4_P6_l1_f0.glb | 1850 | 3650 | 3132 | 0 | 0 | 714868 |
| assets_lite/npc4_P6_l1_f1.glb | 1850 | 3648 | 3142 | 0 | 0 | 714732 |
| assets_lite/npc4_P6_l2_f0.glb | 1850 | 3650 | 3132 | 0 | 0 | 699172 |
| assets_lite/npc4_P6_l2_f1.glb | 1850 | 3648 | 3142 | 0 | 0 | 699036 |
| assets_lite/npc4_P7_l0_f0.glb | 1850 | 3722 | 3052 | 0 | 0 | 913604 |
| assets_lite/npc4_P7_l0_f1.glb | 1850 | 3720 | 3066 | 0 | 0 | 913472 |
| assets_lite/npc4_P7_l1_f0.glb | 1850 | 3722 | 3052 | 0 | 0 | 728256 |
| assets_lite/npc4_P7_l1_f1.glb | 1850 | 3720 | 3066 | 0 | 0 | 728124 |
| assets_lite/npc4_P7_l2_f0.glb | 1850 | 3722 | 3052 | 0 | 0 | 723568 |
| assets_lite/npc4_P7_l2_f1.glb | 1850 | 3720 | 3066 | 0 | 0 | 723436 |
| assets_lite/npc4_P8_l0_f0.glb | 1850 | 3428 | 2772 | 0 | 0 | 908808 |
| assets_lite/npc4_P8_l0_f1.glb | 1850 | 3442 | 2782 | 0 | 0 | 909760 |
| assets_lite/npc4_P8_l1_f0.glb | 1850 | 3428 | 2772 | 0 | 0 | 716652 |
| assets_lite/npc4_P8_l1_f1.glb | 1850 | 3442 | 2782 | 0 | 0 | 717604 |
| assets_lite/npc4_P8_l2_f0.glb | 1850 | 3428 | 2772 | 0 | 0 | 694832 |
| assets_lite/npc4_P8_l2_f1.glb | 1850 | 3442 | 2782 | 0 | 0 | 695784 |

## Method and reproducibility

`tools/npc4_lite_geom.mjs` uses the supplied gltfpack 1.3.0 WASM meshoptimizer simplifier/encoder. No library is vendored or installed. The CLI accepts a source root containing `assets/` and `assets_lite/`, measures all 96 sources before writing geometry, and writes gzip assets plus incremental `MANIFEST.json`, `VALIDATION.json` and `SOURCE_METRICS.json` outside the source root:

```sh
timeout 600 node tools/npc4_lite_geom.mjs /work/attach/A2G-in/src /work/evidence/a2g/production
```

The default module is `/work/attach/A2G-in/gltfpack/library.js`; on another host set `GLTFPACK_MODULE` to that supplied build's `library.js` next to its WASM. This is a tool for this NPC4 source layout (one indexed triangle primitive), not a general GLTF converter. P7/P8 protected face IDs require an exact index/UV signature; changed source topology fails closed.

1. Read geometry, every skin/joint attribute, inverse bind matrix, node and animation from the same-variant FULL file. Measure topology after Euclidean position welding at `1e-5 × bbox diagonal`, using a spatial grid with neighboring-cell checks and deterministic union representatives. Count an edge used once as open and more than twice as non-manifold. Repeated welded vertices and zero/near-zero cross-product triangles count as degenerate; all measured inputs/outputs have zero.
2. Simplify a POSITION/UV proxy using `-si`, `-se`, **`-slb`** and `-noq`. The proxy removes normal/tangent splits from the simplifier's constraints, then restores retained source-corner attributes and their splits. No `-sa`, per-triangle deletion, texture encoding or `-tc` is used. P7/P8 use `-sp` (permissive attribute handling) with borders still locked and all resulting topology measured. This does not certify visual fidelity.
3. Keep original faces around problematic junctions and lock their shared perimeter in subsequent simplification passes. Give P3's whole head and P5/P7's front face priority using head/neck skin weights; P7/P8 additionally use guarded source-face selections. Every protected face is retained, and the rest is simplified within the same total budget. Hands have no separate successful priority pass; they remain part of the simplification/skin checks and visual gate. Stronger P8 face protection stalled above the cap (examples: 104 protected face triangles gave 2,030 total, 182 gave 2,076 before junction repair). Position-only P8 simplification produced unacceptable UV patchwork and was rejected. These unsuccessful trials remain evidence, not deliverables.
4. The six variants of each base have identical index/UV order but f1 can have different positions. Reuse only retained vertex IDs and collapse decisions; read every output position, UV, normal, tangent, joint, weight and morph value from that variant's own FULL. The index/UV signature is checked before applying a plan. There are no morph targets in the actual 96 inputs (`a2g/input-layout.json`); a sparse morph is exercised by the synthetic fixture.
5. Compress the resulting geometry with `-c -noq -kv -kn -km -ke`. A temporary UV vertex ID carries the encoder's permutation. Restore original skin/morph attributes by that ID, because gltfpack otherwise quantizes skin weights even with `-noq`. Nodes, skins and animation payloads never pass through the simplifier/encoder. Positions/UVs/normals/tangents are checked for exact retained-source values after packing.
6. Use `tools/lib/glb_io.mjs` to assemble the FULL rig/geometry with the old lite images, materials, textures and samplers. Check image bytes immediately after gltfpack and again in the final file. Material names/order, image metadata/order and sampler JSON remain identical. All 48 output files use `EXT_meshopt_compression`; there is no uncompressed fallback package.

Final simplification settings (protected counts include junction faces):

| Base | Protected source faces | Error limit | Requested ratio | Mode |
|---|---:|---:|---:|---|
| P1 | 284 | 0.0140 | remaining target / mutable triangles | standard, borders locked |
| P2 | 103 | 0.0140 | remaining target / mutable triangles | standard, borders locked |
| P3 | 602 | 0.0150 | remaining target / mutable triangles | standard, borders locked |
| P4 | 55 | 0.0140 | remaining target / mutable triangles | standard, borders locked |
| P5 | 340 | 0.0150 | remaining target / mutable triangles | standard, borders locked |
| P6 | 287 | 0.0140 | remaining target / mutable triangles | standard, borders locked |
| P7 | 182 | 0.1000 | 0.2 | permissive, borders locked |
| P8 | 14 | 0.1500 | 0.23 | permissive, borders locked |

Two complete builds produce **48/48 identical decompressed GLBs and 48/48 identical gzip files**. Evidence: `a2g/production.log`, `repeat.log`, `determinism.json`, `gzip-hashes.json`. The final CLI and final P7 plan produced this manifest; earlier probe files are not used. Full and local baseline assets were hash-checked again; `step0-recheck.json` has 96 files and zero differences, and `local-lite-restored.json` confirms restoration of all 48 local lite files after the smoke check.

## Acceptance measurements

| Requirement | Measured result | Outcome |
|---|---|---|
| Open edges ≤ full × 1.02 | 48/48; old lite 2,768–3,145, candidate 4–161. P2 73 vs full 72; P8 161 vs 160; all other bases equal full. Totals: 144,198 → 2,268, full 2,256. | PASS |
| Non-manifold ≤ full; zero degenerate triangles | 48/48; non-manifold total 2,340 vs full 2,394. The old triangle-dropped lite had zero non-manifold edges because most adjacency was missing. Zero output degenerates. | PASS |
| Triangles within ±5% | 48/48; old 1,849–1,850, candidate 1,848–1,942; ratio 0.998919–1.049730. No upper cap rounded upward. | PASS |
| Bytes ≤ old lite × 1.10 and A2 aggregate cap | 48/48; largest individual ratio 0.974485. Total 34,656,720 → 32,413,576 B (−6.47%). | PASS |
| Animated nearest-vertex p95 ≤1% height | All 48 × 2 clips × 10 samples pass in the **lite→full direction**; worst 0.465275%. Reverse full→lite diagnostic reaches 3.808233%; this is not a symmetric surface-fidelity pass. | Directed check PASS; see limitation below |
| Joints, bind matrices, animation contracts | Node/skin/scene/animation JSON identical to FULL; every bind/animation accessor payload byte-identical in all 48. Skin values follow the retained same-variant source vertex. | PASS |
| Textures unchanged | 144/144 image SHA-256 values identical to old lite; materials/textures/samplers unchanged. Largest image 512×512, within A2 lite 1024 cap. | PASS |
| CPU visual gate at TIER 1 | 54 captures, 24 paired 200% crops; P8 facial collapse and remaining P5/P7 hair artifacts. | **FAIL** |
| Tests | New fixture tests pass; existing failures and missing-input A2 integration are detailed below. | No demonstrated code regression; integration unavailable |
| Game scope | `js/npc4.js`, all game files, `ASSETS_SHA`, full sources and A2 tests unchanged. | PASS |

A2 texture memory arithmetic remains exactly **167,352,729.6 B** for the 48 lite files (`Σ width×height×4×1.33`), because every image is unchanged. This is aggregate texture arithmetic, not GPU residency or performance. No texture bug listed in A2F-FOLLOWUP was modified.

The following table covers every delivered variant. `V` includes attribute splits; `NM` is welded edge incidence >2. Input vertex counts are in Step 0. All rows are meshopt-packed and have image/rig identity checks; per-image SHA-256, source hashes, full metrics and settings are in `a2g/production/VALIDATION.json`.

| Variant | Tri before → after | V after | Open before → after (full) | NM after / full | Deg | Bytes before → after | Lite→full p95 max / height |
|---|---:|---:|---:|---:|---:|---:|---:|
| npc4_P1_l0_f0.glb | 1850 → 1850 | 3421 | 3050 → 17 (17) | 22 / 23 | 0 | 734828 → 683440 | 0.2611% |
| npc4_P1_l0_f1.glb | 1850 → 1850 | 3421 | 3052 → 17 (17) | 22 / 23 | 0 | 734964 → 683452 | 0.2615% |
| npc4_P1_l1_f0.glb | 1850 → 1850 | 3421 | 3050 → 17 (17) | 22 / 23 | 0 | 557880 → 506492 | 0.2611% |
| npc4_P1_l1_f1.glb | 1850 → 1850 | 3421 | 3052 → 17 (17) | 22 / 23 | 0 | 558016 → 506504 | 0.2615% |
| npc4_P1_l2_f0.glb | 1850 → 1850 | 3421 | 3050 → 17 (17) | 22 / 23 | 0 | 573816 → 522428 | 0.2611% |
| npc4_P1_l2_f1.glb | 1850 → 1850 | 3421 | 3052 → 17 (17) | 22 / 23 | 0 | 573952 → 522440 | 0.2615% |
| npc4_P2_l0_f0.glb | 1849 → 1884 | 3667 | 3145 → 73 (72) | 113 / 118 | 0 | 1024052 → 975184 | 0.4653% |
| npc4_P2_l0_f1.glb | 1849 → 1884 | 3667 | 3143 → 73 (72) | 113 / 118 | 0 | 1024052 → 975512 | 0.4606% |
| npc4_P2_l1_f0.glb | 1849 → 1884 | 3667 | 3145 → 73 (72) | 113 / 118 | 0 | 805792 → 756920 | 0.4653% |
| npc4_P2_l1_f1.glb | 1849 → 1884 | 3667 | 3143 → 73 (72) | 113 / 118 | 0 | 805792 → 757248 | 0.4606% |
| npc4_P2_l2_f0.glb | 1849 → 1884 | 3667 | 3145 → 73 (72) | 113 / 118 | 0 | 817912 → 769044 | 0.4653% |
| npc4_P2_l2_f1.glb | 1849 → 1884 | 3667 | 3143 → 73 (72) | 113 / 118 | 0 | 817912 → 769372 | 0.4606% |
| npc4_P3_l0_f0.glb | 1849 → 1848 | 2753 | 3011 → 4 (4) | 2 / 2 | 0 | 797416 → 722672 | 0.0958% |
| npc4_P3_l0_f1.glb | 1849 → 1848 | 2753 | 3005 → 4 (4) | 2 / 2 | 0 | 796464 → 722676 | 0.0958% |
| npc4_P3_l1_f0.glb | 1849 → 1848 | 2753 | 3011 → 4 (4) | 2 / 2 | 0 | 603016 → 528272 | 0.0958% |
| npc4_P3_l1_f1.glb | 1849 → 1848 | 2753 | 3005 → 4 (4) | 2 / 2 | 0 | 602064 → 528276 | 0.0958% |
| npc4_P3_l2_f0.glb | 1849 → 1848 | 2753 | 3011 → 4 (4) | 2 / 2 | 0 | 608276 → 533532 | 0.0958% |
| npc4_P3_l2_f1.glb | 1849 → 1848 | 2753 | 3005 → 4 (4) | 2 / 2 | 0 | 607324 → 533536 | 0.0958% |
| npc4_P4_l0_f0.glb | 1850 → 1850 | 3365 | 3088 → 8 (8) | 4 / 7 | 0 | 734752 → 683056 | 0.0816% |
| npc4_P4_l0_f1.glb | 1850 → 1850 | 3365 | 3090 → 8 (8) | 4 / 7 | 0 | 734616 → 683056 | 0.0816% |
| npc4_P4_l1_f0.glb | 1850 → 1850 | 3365 | 3088 → 8 (8) | 4 / 7 | 0 | 570432 → 518736 | 0.0816% |
| npc4_P4_l1_f1.glb | 1850 → 1850 | 3365 | 3090 → 8 (8) | 4 / 7 | 0 | 570296 → 518736 | 0.0816% |
| npc4_P4_l2_f0.glb | 1850 → 1850 | 3365 | 3088 → 8 (8) | 4 / 7 | 0 | 583332 → 531636 | 0.0816% |
| npc4_P4_l2_f1.glb | 1850 → 1850 | 3365 | 3090 → 8 (8) | 4 / 7 | 0 | 583196 → 531636 | 0.0816% |
| npc4_P5_l0_f0.glb | 1850 → 1848 | 3265 | 2768 → 11 (11) | 9 / 9 | 0 | 756752 → 718932 | 0.2748% |
| npc4_P5_l0_f1.glb | 1850 → 1848 | 3265 | 2768 → 11 (11) | 9 / 9 | 0 | 756276 → 719084 | 0.2748% |
| npc4_P5_l1_f0.glb | 1850 → 1848 | 3265 | 2768 → 11 (11) | 9 / 9 | 0 | 583680 → 545860 | 0.2748% |
| npc4_P5_l1_f1.glb | 1850 → 1848 | 3265 | 2768 → 11 (11) | 9 / 9 | 0 | 583204 → 546012 | 0.2748% |
| npc4_P5_l2_f0.glb | 1850 → 1848 | 3265 | 2768 → 11 (11) | 9 / 9 | 0 | 600164 → 562344 | 0.2748% |
| npc4_P5_l2_f1.glb | 1850 → 1848 | 3265 | 2768 → 11 (11) | 9 / 9 | 0 | 599688 → 562496 | 0.2748% |
| npc4_P6_l0_f0.glb | 1850 → 1942 | 3809 | 3132 → 12 (12) | 26 / 26 | 0 | 877616 → 843428 | 0.1471% |
| npc4_P6_l0_f1.glb | 1850 → 1942 | 3809 | 3142 → 12 (12) | 26 / 26 | 0 | 877480 → 843616 | 0.1471% |
| npc4_P6_l1_f0.glb | 1850 → 1942 | 3809 | 3132 → 12 (12) | 26 / 26 | 0 | 714868 → 680680 | 0.1471% |
| npc4_P6_l1_f1.glb | 1850 → 1942 | 3809 | 3142 → 12 (12) | 26 / 26 | 0 | 714732 → 680868 | 0.1471% |
| npc4_P6_l2_f0.glb | 1850 → 1942 | 3809 | 3132 → 12 (12) | 26 / 26 | 0 | 699172 → 664984 | 0.1471% |
| npc4_P6_l2_f1.glb | 1850 → 1942 | 3809 | 3142 → 12 (12) | 26 / 26 | 0 | 699036 → 665172 | 0.1471% |
| npc4_P7_l0_f0.glb | 1850 → 1919 | 3556 | 3052 → 92 (92) | 79 / 79 | 0 | 913604 → 860800 | 0.1607% |
| npc4_P7_l0_f1.glb | 1850 → 1919 | 3556 | 3066 → 92 (92) | 79 / 79 | 0 | 913472 → 860836 | 0.1607% |
| npc4_P7_l1_f0.glb | 1850 → 1919 | 3556 | 3052 → 92 (92) | 79 / 79 | 0 | 728256 → 675452 | 0.1607% |
| npc4_P7_l1_f1.glb | 1850 → 1919 | 3556 | 3066 → 92 (92) | 79 / 79 | 0 | 728124 → 675488 | 0.1607% |
| npc4_P7_l2_f0.glb | 1850 → 1919 | 3556 | 3052 → 92 (92) | 79 / 79 | 0 | 723568 → 670764 | 0.1607% |
| npc4_P7_l2_f1.glb | 1850 → 1919 | 3556 | 3066 → 92 (92) | 79 / 79 | 0 | 723436 → 670800 | 0.1607% |
| npc4_P8_l0_f0.glb | 1850 → 1942 | 3749 | 2772 → 161 (160) | 135 / 135 | 0 | 908808 → 885620 | 0.2396% |
| npc4_P8_l0_f1.glb | 1850 → 1942 | 3749 | 2782 → 161 (160) | 135 / 135 | 0 | 909760 → 885836 | 0.2396% |
| npc4_P8_l1_f0.glb | 1850 → 1942 | 3749 | 2772 → 161 (160) | 135 / 135 | 0 | 716652 → 693464 | 0.2396% |
| npc4_P8_l1_f1.glb | 1850 → 1942 | 3749 | 2782 → 161 (160) | 135 / 135 | 0 | 717604 → 693680 | 0.2396% |
| npc4_P8_l2_f0.glb | 1850 → 1942 | 3749 | 2772 → 161 (160) | 135 / 135 | 0 | 694832 → 671644 | 0.2396% |
| npc4_P8_l2_f1.glb | 1850 → 1942 | 3749 | 2782 → 161 (160) | 135 / 135 | 0 | 695784 → 671860 | 0.2396% |

## Image SHA-256 identity

Each value below is shared by the old lite image and the delivered candidate image at that index. All 144 comparisons pass; no image was re-encoded. The image byte lengths and metadata checks are also recorded in VALIDATION.json.

| Variant | Image 0 SHA-256 | Image 1 SHA-256 | Image 2 SHA-256 |
|---|---|---|---|
| npc4_P1_l0_f0.glb | f7b04f55f541795c75fd8c062ccd31ce990712030cecf8e4b50f1e9eacd8c69a | 222dee00451d0f84622683b0142657b6a33f2b6d034e50d1e6bfa6099e98fda6 | 1317be4f143b87d2c7f8f644b10ade4338f3301fd034e89e712db538ea1184e3 |
| npc4_P1_l0_f1.glb | f7b04f55f541795c75fd8c062ccd31ce990712030cecf8e4b50f1e9eacd8c69a | 222dee00451d0f84622683b0142657b6a33f2b6d034e50d1e6bfa6099e98fda6 | 1317be4f143b87d2c7f8f644b10ade4338f3301fd034e89e712db538ea1184e3 |
| npc4_P1_l1_f0.glb | 7ee951ebdb52a9c448d2425ea68999a0ac74128322aeaa557b630606723b089c | 9de7c081e186a9cb316f0a702ef702c88ab6909bcb49a86f159cec876506eddc | b2f604ca0b05c138ca0fa28781dcdd90d39afa21d031393bb4e6440b7c9cb46a |
| npc4_P1_l1_f1.glb | 7ee951ebdb52a9c448d2425ea68999a0ac74128322aeaa557b630606723b089c | 9de7c081e186a9cb316f0a702ef702c88ab6909bcb49a86f159cec876506eddc | b2f604ca0b05c138ca0fa28781dcdd90d39afa21d031393bb4e6440b7c9cb46a |
| npc4_P1_l2_f0.glb | df34315fa49b60a0653691666b1ab68cd7714b5ce290ee13f25a40bf538896ea | 29d83730017b26a422134e3866030d48a2a86c3502ed8831e390ff41f3013c5f | a45fef12cb1273e4cc4635ce64c38c96fa4a77854bb857d7a761550ff719836e |
| npc4_P1_l2_f1.glb | df34315fa49b60a0653691666b1ab68cd7714b5ce290ee13f25a40bf538896ea | 29d83730017b26a422134e3866030d48a2a86c3502ed8831e390ff41f3013c5f | a45fef12cb1273e4cc4635ce64c38c96fa4a77854bb857d7a761550ff719836e |
| npc4_P2_l0_f0.glb | 681dba07d74174987fe936179117c2f649c0f84cd779e1a34bb99646a59ced9c | 898550f88be182db0aa6f4f7d2a1395324d91848a3a3adb1b2b965c92b8c7a88 | 8590d0f2a35e09ce94a33fd901a7503d93b8944ce89405cb2793bfa1793a979d |
| npc4_P2_l0_f1.glb | 681dba07d74174987fe936179117c2f649c0f84cd779e1a34bb99646a59ced9c | 898550f88be182db0aa6f4f7d2a1395324d91848a3a3adb1b2b965c92b8c7a88 | 8590d0f2a35e09ce94a33fd901a7503d93b8944ce89405cb2793bfa1793a979d |
| npc4_P2_l1_f0.glb | a62bfec79ca00c96e1da65b3b943c3cdeef906229b470390a4ea2c050520f5fa | ed4118729b419e1ef263a317d71c15468c0d8f9d527da344685becfe312fc0fb | 7d53fb4e2effe863c9a8b5e74f33975e68ff1760f35ff98c55f0a7882c7632ef |
| npc4_P2_l1_f1.glb | a62bfec79ca00c96e1da65b3b943c3cdeef906229b470390a4ea2c050520f5fa | ed4118729b419e1ef263a317d71c15468c0d8f9d527da344685becfe312fc0fb | 7d53fb4e2effe863c9a8b5e74f33975e68ff1760f35ff98c55f0a7882c7632ef |
| npc4_P2_l2_f0.glb | 01c4abd76c0fe6f82c13345ca4806132dc6e3550a80a1615cb8d8157b080dcd2 | 3c72faf742925263544dc2a57d6ff80af5714d1771ba797c7dde56ec0cc51e02 | cb4f7bfb9c449a336d5c0c167a2e6e4c0ac5312eab66245c443436ac87ce7d7a |
| npc4_P2_l2_f1.glb | 01c4abd76c0fe6f82c13345ca4806132dc6e3550a80a1615cb8d8157b080dcd2 | 3c72faf742925263544dc2a57d6ff80af5714d1771ba797c7dde56ec0cc51e02 | cb4f7bfb9c449a336d5c0c167a2e6e4c0ac5312eab66245c443436ac87ce7d7a |
| npc4_P3_l0_f0.glb | 6417cd8d3648c8e7d85e31a0c5d41e5f1ae45d83578107106fe87aa5ab6a781e | 0f9c24eee307b559d71531d52c2f0b864a3542dfcdc7a2e8dd046660a6dadafa | 0c3ce0c5b7bdc55e8195db0b56b527f78717f691c01469a2e72dc186ef91bc9f |
| npc4_P3_l0_f1.glb | 6417cd8d3648c8e7d85e31a0c5d41e5f1ae45d83578107106fe87aa5ab6a781e | 0f9c24eee307b559d71531d52c2f0b864a3542dfcdc7a2e8dd046660a6dadafa | 0c3ce0c5b7bdc55e8195db0b56b527f78717f691c01469a2e72dc186ef91bc9f |
| npc4_P3_l1_f0.glb | 97e784d1572d1658a336f160fe7b9feeb14a1133993635a19b267becbd4c1bda | eb94216f12c0470324662b70d0d54998df94ff5065abb0d7052d6bec59f99279 | 2730fc2ad986f39403ff91ab068cb7ca4000e5b50dcec650746382a7e8925b41 |
| npc4_P3_l1_f1.glb | 97e784d1572d1658a336f160fe7b9feeb14a1133993635a19b267becbd4c1bda | eb94216f12c0470324662b70d0d54998df94ff5065abb0d7052d6bec59f99279 | 2730fc2ad986f39403ff91ab068cb7ca4000e5b50dcec650746382a7e8925b41 |
| npc4_P3_l2_f0.glb | 8b877176981bb02f93b16b7461498b74a61f79cf8a44d853cb668293699f7b3f | 731b8ba7e7868c0cc3f4c69239e6a079cc60c9c76c30d60fcc4d461248686698 | d6cc425db5dbee3a3618e92ad42f52c1a33c4e30d25007a563e963e8a924c186 |
| npc4_P3_l2_f1.glb | 8b877176981bb02f93b16b7461498b74a61f79cf8a44d853cb668293699f7b3f | 731b8ba7e7868c0cc3f4c69239e6a079cc60c9c76c30d60fcc4d461248686698 | d6cc425db5dbee3a3618e92ad42f52c1a33c4e30d25007a563e963e8a924c186 |
| npc4_P4_l0_f0.glb | d77d8eaa8e4b1d8842a03e5922ba90753e5e73b1d1a2f35b1f2f7827906d43cf | 4bde8921a4b16ea4a35b6765ba801b63c8bcdb88fa613030e8454ecaec773179 | eba6a1b16c099978acb7d09033b6b970c76bd944b3b77216e4d47486f17332a9 |
| npc4_P4_l0_f1.glb | d77d8eaa8e4b1d8842a03e5922ba90753e5e73b1d1a2f35b1f2f7827906d43cf | 4bde8921a4b16ea4a35b6765ba801b63c8bcdb88fa613030e8454ecaec773179 | eba6a1b16c099978acb7d09033b6b970c76bd944b3b77216e4d47486f17332a9 |
| npc4_P4_l1_f0.glb | 32ae30397bdf2d6d968fc2032df0cd6d4c6e2c18ba23f7d2b4f274f9648fe71c | e578730c1ecc9e409edd079e79c45f6eaa475a0b7d8f0891a7be6db9a86e170e | 06cd68828a4b85e12b8f16ff8681f078d3f85ede306ceb020e284f8905942cc2 |
| npc4_P4_l1_f1.glb | 32ae30397bdf2d6d968fc2032df0cd6d4c6e2c18ba23f7d2b4f274f9648fe71c | e578730c1ecc9e409edd079e79c45f6eaa475a0b7d8f0891a7be6db9a86e170e | 06cd68828a4b85e12b8f16ff8681f078d3f85ede306ceb020e284f8905942cc2 |
| npc4_P4_l2_f0.glb | 702da6fa6a52614fc556fcc1fdb5141dc758c67a6ffe337959bad2c83604b38d | 7755ea73ad4d10a0fa5ee332d8997383d17a170d025c10dc6f2418375f7d718b | d2c65cf2a12850480f9a100a11e65fe2985536ce52af1ab21cd62d32a1f8f55f |
| npc4_P4_l2_f1.glb | 702da6fa6a52614fc556fcc1fdb5141dc758c67a6ffe337959bad2c83604b38d | 7755ea73ad4d10a0fa5ee332d8997383d17a170d025c10dc6f2418375f7d718b | d2c65cf2a12850480f9a100a11e65fe2985536ce52af1ab21cd62d32a1f8f55f |
| npc4_P5_l0_f0.glb | 5ec9a21c70b05d6ff0dee2377813a4b220db14be3ca0824242783337de1bd7ca | b0d01579638fa1586f0bbb4f3c9853947aa6d8eb939b4457bcc5036af4387b72 | 69c9a95a3d0d0a3d4ecf996ae820ff98f342865b35922ff3d30ef9162272fc7b |
| npc4_P5_l0_f1.glb | 5ec9a21c70b05d6ff0dee2377813a4b220db14be3ca0824242783337de1bd7ca | b0d01579638fa1586f0bbb4f3c9853947aa6d8eb939b4457bcc5036af4387b72 | 69c9a95a3d0d0a3d4ecf996ae820ff98f342865b35922ff3d30ef9162272fc7b |
| npc4_P5_l1_f0.glb | 9369dae6a10823cdef8e25c80c7c57644f3c792430311e700951a918a90381ea | f5a5d10fe0eae709b39838d52a8b07e5b8a0499eb8d83ce84abfa7d4c5aef708 | 28fb2f459ce677d162914e9dd2bca607ff6c643d829fcdf1cee0b4705d7bc848 |
| npc4_P5_l1_f1.glb | 9369dae6a10823cdef8e25c80c7c57644f3c792430311e700951a918a90381ea | f5a5d10fe0eae709b39838d52a8b07e5b8a0499eb8d83ce84abfa7d4c5aef708 | 28fb2f459ce677d162914e9dd2bca607ff6c643d829fcdf1cee0b4705d7bc848 |
| npc4_P5_l2_f0.glb | 5b926011f3e9eb2daad950cab9679dbd59670b8941764261d17bcd0594145ea8 | ed2ac9587021cd7a8d93dce9c68de3c2e08c8bb635072a686add88eed2b86144 | eec57409faf270e7e797568db55628733f6f657e13605237d3133c639a9971fc |
| npc4_P5_l2_f1.glb | 5b926011f3e9eb2daad950cab9679dbd59670b8941764261d17bcd0594145ea8 | ed2ac9587021cd7a8d93dce9c68de3c2e08c8bb635072a686add88eed2b86144 | eec57409faf270e7e797568db55628733f6f657e13605237d3133c639a9971fc |
| npc4_P6_l0_f0.glb | e51ecbe57085fd54bb5023c07c9001431fa842e23acf4ca0b40c7a7059fc14bd | 1760a5baafb31c609aad68f9dcbb373a356d9d25a69fcfe85f9e72856567d8f6 | f63f89b69ae784cf5f4f2e22d16747fb492ac64b03b2f7fc22a32f054a6279a4 |
| npc4_P6_l0_f1.glb | e51ecbe57085fd54bb5023c07c9001431fa842e23acf4ca0b40c7a7059fc14bd | 1760a5baafb31c609aad68f9dcbb373a356d9d25a69fcfe85f9e72856567d8f6 | f63f89b69ae784cf5f4f2e22d16747fb492ac64b03b2f7fc22a32f054a6279a4 |
| npc4_P6_l1_f0.glb | 0b6f40b9b030a42335d879dff75c6ccd87e059565c7de85379f56c447c50b02c | ad5a627f76c13202ba6158c47627b26ecbef7720fbc74f96e9709bd36a5a5d20 | e03375f373e0282ebdfc015cbc70247eceadf139dfaadfa3d5d4ca7e88de0cda |
| npc4_P6_l1_f1.glb | 0b6f40b9b030a42335d879dff75c6ccd87e059565c7de85379f56c447c50b02c | ad5a627f76c13202ba6158c47627b26ecbef7720fbc74f96e9709bd36a5a5d20 | e03375f373e0282ebdfc015cbc70247eceadf139dfaadfa3d5d4ca7e88de0cda |
| npc4_P6_l2_f0.glb | e5e8e2e96cda61d45b6e1971dac664c0eebf3213cf81f0851015bd0ae6b9bb24 | 78386a8c97c5fe77d811bff8e158e94feec4e4668b45104221efea3afb4bbe5b | 776923a5c546cc517b3935bd0f9f83949b58a825c7689612b29a5f7b6642bd84 |
| npc4_P6_l2_f1.glb | e5e8e2e96cda61d45b6e1971dac664c0eebf3213cf81f0851015bd0ae6b9bb24 | 78386a8c97c5fe77d811bff8e158e94feec4e4668b45104221efea3afb4bbe5b | 776923a5c546cc517b3935bd0f9f83949b58a825c7689612b29a5f7b6642bd84 |
| npc4_P7_l0_f0.glb | 48120b4e89b66efec4b4e2f4a01c98150f2a858e64d45a9e9232e2fd50a8d149 | 7b89cf48349a185de3c7f6edb7fc642769eafcdb9bb71658ad797d12913b507b | 0894d1df5c2c9ef049c416bf0b901971a2c55423862f99393a58f43b827f10dc |
| npc4_P7_l0_f1.glb | 48120b4e89b66efec4b4e2f4a01c98150f2a858e64d45a9e9232e2fd50a8d149 | 7b89cf48349a185de3c7f6edb7fc642769eafcdb9bb71658ad797d12913b507b | 0894d1df5c2c9ef049c416bf0b901971a2c55423862f99393a58f43b827f10dc |
| npc4_P7_l1_f0.glb | 5074b725557bbf07842feb5112af6a7c59f46396827ffbf3a595f65f5bbe479a | a55f624aebfeb82d7c07882dfd3c25cb7cfd648648ce0d523518c95edcb523ca | 115a1f8492b0c1fe807dccba177a1642eee33055b108e11033a1e91bee2977f0 |
| npc4_P7_l1_f1.glb | 5074b725557bbf07842feb5112af6a7c59f46396827ffbf3a595f65f5bbe479a | a55f624aebfeb82d7c07882dfd3c25cb7cfd648648ce0d523518c95edcb523ca | 115a1f8492b0c1fe807dccba177a1642eee33055b108e11033a1e91bee2977f0 |
| npc4_P7_l2_f0.glb | 2498322dc0fc44af1d3c36eb83a30a231f5649dc825de60d96dad015fe267a4c | a6cdb4a328b53cb914b536c3e9c5ffa8c14af80c3e84a53dbdc373cf7d0797eb | 6c22d818a0c4e23bb37b712d8c3e9c8bce135b9d8768e5b21457b6a015910d97 |
| npc4_P7_l2_f1.glb | 2498322dc0fc44af1d3c36eb83a30a231f5649dc825de60d96dad015fe267a4c | a6cdb4a328b53cb914b536c3e9c5ffa8c14af80c3e84a53dbdc373cf7d0797eb | 6c22d818a0c4e23bb37b712d8c3e9c8bce135b9d8768e5b21457b6a015910d97 |
| npc4_P8_l0_f0.glb | 16d90d6acb201827d42637842354846c1dcc1277f8cdb9529eb4c90b2b8b46f8 | f1f361d08e79762a7f0be34e4d532b002785fc3c55ef2e6a74854882a3387961 | 9746dfd6d1f58c2cabec34f6b604b5da595fe543f8dcd08ed9be2fdcb0bc89b0 |
| npc4_P8_l0_f1.glb | 16d90d6acb201827d42637842354846c1dcc1277f8cdb9529eb4c90b2b8b46f8 | f1f361d08e79762a7f0be34e4d532b002785fc3c55ef2e6a74854882a3387961 | 9746dfd6d1f58c2cabec34f6b604b5da595fe543f8dcd08ed9be2fdcb0bc89b0 |
| npc4_P8_l1_f0.glb | f4b91a9441df7f87b3dddc8d7c0071e3a9d07b38f6bba2ca9a608b297a5b2e70 | dec7b93b6b8d7d7d625f7bff75ed7fc4cbedab256335738b7391a5553b4efd6b | a53b568cf7c250ae9edd9a8b2c18d33e7f93605f999876eccc93893a3352732b |
| npc4_P8_l1_f1.glb | f4b91a9441df7f87b3dddc8d7c0071e3a9d07b38f6bba2ca9a608b297a5b2e70 | dec7b93b6b8d7d7d625f7bff75ed7fc4cbedab256335738b7391a5553b4efd6b | a53b568cf7c250ae9edd9a8b2c18d33e7f93605f999876eccc93893a3352732b |
| npc4_P8_l2_f0.glb | 8f189cc2a224376f4f06ab839c2890d8458f617d7f794234e5cffd4f9697da7a | 7b2976eeec90691a95ef5ef690bf220b6e36e3c027e4fa4cbdbb875c5973325e | 1089a4b1e6a5b50e3da987c3de6b9af6eb4bf4c0589e9052692fe8370542dfa5 |
| npc4_P8_l2_f1.glb | 8f189cc2a224376f4f06ab839c2890d8458f617d7f794234e5cffd4f9697da7a | 7b2976eeec90691a95ef5ef690bf220b6e36e3c027e4fa4cbdbb875c5973325e | 1089a4b1e6a5b50e3da987c3de6b9af6eb4bf4c0589e9052692fe8370542dfa5 |

## Animated skinning check

`a2g/skin-final.mjs` loads FULL and candidate through the actual Three GLTFLoader/MeshoptDecoder, evaluates AnimationMixer and SkinnedMesh vertex positions, applies world matrices and the game's height normalization. Each clip uses ten inclusive times `i × duration / 9`, `i=0…9`, with LoopOnce/clamp at the endpoint. A nearest-neighbor tree measures all render vertices after animation; duplicate attribute vertices remain represented. The maximum p95 over all twenty poses is reported per variant above. Raw 960 sample rows: `a2g/skinning-samples.json.gz`; summaries: `a2g/skinning-summary.json`.

| Base | Idle / walk clips actually present | Max lite→full p95 / height | Max full→lite p95 / height |
|---|---|---:|---:|
| P1 | Idle / Walk | 0.261541% | 2.497294% |
| P2 | Idle / Walk | 0.465275% | 2.825896% |
| P3 | Idle / Walk | 0.095798% | 2.549549% |
| P4 | Rest / ElderWalk | 0.081593% | 2.213330% |
| P5 | Idle / Walk | 0.274838% | 2.516467% |
| P6 | Idle / Walk | 0.147148% | 2.569154% |
| P7 | Idle / ElderWalk | 0.160726% | 3.272745% |
| P8 | Idle / Walk | 0.239551% | 3.808233% |

P4 has no clips literally named Idle or Walk; Rest/ElderWalk are the source equivalents. P7 has ElderWalk. Names and durations were preserved instead of inventing or renaming clips. `rig-byte-identity.json` verifies the underlying bind and animation bytes, while `VALIDATION.json` lists every animation name/duration.

A supplementary check found identical joint-weight tuples across coincident seam vertices in both full and candidate P3/P5/P7/P8 l2 f0 (seam-skin-diagnostic.json); mismatched seam skin weights do not explain the remaining facets. The directed distance checks whether retained animated vertices still follow the full character. It cannot detect a missing nose or a large triangle spanning a curved source surface: deleted full vertices do not contribute to lite→full. The reverse measurement exposes that limitation and exceeds 1% for every base. If the requirement is interpreted symmetrically, acceptance 2 also fails. Neither the directed metric nor static open-edge counts replace the failed visual gate.

## CPU images and crop index

All final images are under `/work/evidence/quality/`. Chromium **156.0.8078.73**, ANGLE Vulkan **SwiftShader Device (Subzero)**, `qaTier=1`, `quality=lite`, 960×540 at DPR1, no MSAA/postprocessing. The studio imports the game's `daynight.js` and `actor_material.js`, calls `daynight.update` after setting the hour to establish the light direction, and disables scene fog for close-up visibility. The scene uses the same camera, light, framing and frozen Idle time 0.7 s before/after. P4 lacks Idle and is shown at rest in the lineup. No software-render timing is treated as performance evidence.

`a2g/visual-final-index.json` records 54 final capture hashes, actual TIER/GPU, cameras, rotations and lighting; zero page/console errors and zero failed requests. `final-visual.json` is the initial capture run, with final P7/P8/lineup updates in `changed-visual.json`; the combined final index is authoritative. All 16 rendered l2 GLBs match the final manifest (visual-source-verification.json), and all paired cameras/lights and capture hashes match their index (visual-pair-verification.json). Scripts and camera cases are saved as `visual.html`, `visual.mjs`, `final-views.json`, `changed-views.json`. The candidate URL root was the decompressed final candidate staging directory; the baseline root was the attached lite directory.

| View | Files in `/work/evidence/quality/` |
|---|---|
| 16 actors, P1–P8 × f0/f1, l2, day/night | `a2g-before-{10,21}-lineup.png`, `a2g-candidate-{10,21}-lineup.png` |
| Face/hair/neck, P5/P3/P7 l2 f0, front/back | `a2g-{before,candidate}-{10,21}-P{5,3,7}-head-{front,back}.png` |
| Forearms/hands and clothing, same variants/front/back | `a2g-{before,candidate}-{10,21}-P{5,3,7}-arms-{front,back}.png` |
| **24 paired 200% crops**, before left / candidate right | `a2g-{10,21}-P{5,3,7}-{head,arms}-{front,back}-200pct-before-after.png` |
| Reviewed candidate contact sheets | `a2g-review-{10,21}-{head,arms}.png` |
| Failed P8 facial detail | `a2g-candidate-{10,21}-P8-head-front.png` |
| Functional full-world smoke | `a2g-before-smoke.png`, `a2g-after-smoke.png` |

The 200% crops use nearest-neighbor enlargement without smoothing. Exact pixel rectangles and source filenames are in `a2g/crops.json`. For example, compare `a2g-21-P7-head-front-200pct-before-after.png` for the major reduction in missing-triangle gaps and `a2g-10-P5-arms-front-200pct-before-after.png` for forearms. These improvements do **not** meet the whole visual acceptance: P8's lower face is flattened, P5 hair retains a bright/dark crown, P7 hair has dark creases, and faceted/patchy shading remains on skin and clothing. Source full controls also show hard facets; unchanged texture bytes do not guarantee unchanged appearance after simplification. The formal review is `a2g/visual-review.json` (`acceptance4:false`).

`/opt/box/game-shot.mjs` smoke checks before (day) and after (night) both entered the game and passed with zero page errors, zero failed JS/GLB requests and no final GLB fetch failure. Both encountered the same unrelated missing bicycle-bell audio 404 twice. These two smoke images are functional checks, not same-camera A/B evidence; the studio pairs provide that comparison. Logs: `a2g/game-{before,after}.log`, `a2g/game-smoke-summary.json`, `shots/a2g-{before,after}-smoke/summary.json`.

## Tests and baseline comparison

```sh
timeout 120 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/a2g_npc4_geom.test.mjs
timeout 1200 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs
```

The new test uses only a tiny generated skinned box with six UV/normal charts, two bones, Idle/Walk, a deliberate triangular hole and a sparse morph; no GLB or third-party code is committed. Tests cover Euclidean seam welding, hole incidence, non-manifold/degenerate detection, material/image mutation rejection, exact locked perimeter positions, preserved skin/morph tuples and rig, triangle/byte rejection, and deterministic meshopt packing. **7/7 pass** with the supplied WASM. Elsewhere the encoder integration test explicitly reports an environment skip when the supplied library/WASM is absent; six pure tests still run. `fixture-final.log` and `focused-final.log` preserve the results.

Existing A2 tests are byte-identical to base. Before delivery staging, their available tests pass **8/8**, with five integration tests skipped because the original A2 donors/96-file texture-only output package are absent. The combined focused run is **15 pass, 5 skip, 0 fail**. A2G independently checks all 144 final image hashes and A2 size/memory caps; it does not pretend to reproduce the old A2 recoloring integration run.

A pre-existing path collision matters after delivery: the old tests default `A2_OUTPUT_DIR=/work/evidence/out-assets` and assume **96 texture-only files with unchanged same-tier geometry**. The required A2G delivery has **48 rebuilt lite geometries**. Running the old test at that default after delivery yields **8 pass / 5 fail**, reproduced on untouched noibo with the same installed sharp dependency: one 48-vs-96 assertion and four missing-original-donor errors. Evidence: `a2-default-after-delivery.log`, `noibo-a2-default-same-deps.log`. The earlier noibo run without the supplied dependency additionally failed on missing sharp and is retained as `noibo-a2-default-after-delivery.log`. For an actual A2 integration rerun, set `A2_SOURCE_DIR`, `A2_LITE_SOURCE_DIR` and `A2_OUTPUT_DIR` to a genuine A2 texture-only package. Do not point that contract at the A2G package or fabricate donor files to make it pass.

The isolated required root command completed in 739.730 s with **2,744 tests: 2,617 pass, 16 fail, 110 skip, 1 todo** (exit 1; no Chromium running). All 16 failure names and normalized assertion messages exactly match the untouched noibo reproduction; no candidate-only failures remain. Evidence: `root-verification.log`, `test-failure-comparison.json`, `test-assertion-comparison.json`. The final required command was then rerun with the completed delivery directory present: **2,744 tests: 2,617 pass, 21 fail, 105 skip, 1 todo**, 732.322 s, exit 1 (`root-delivery.log`). All 21 failure names and normalized assertion messages match untouched noibo: the 16 baseline failures plus the five A2 package-path failures described above. `test-delivery-comparison.json` records 21/21 identical assertions and zero candidate-only failures.

The original complete root run before fixture additions had 2,737 tests: 2,610 pass, 16 fail, 110 skip, 1 todo. Each of those 16 failures reproduced on untouched base `78d906c` in `/work/a2g-noibo`: 94 selected tests, 78 pass / 16 fail (`root-candidate.log`, `noibo-failures.log`). The affected files are `a9_trees`, `d5_brand`, `e10_hermetic_census`, `e15_vehicle_lamps`, `e3b_buildings`, `e3c1_contract` (2), `e3c1_pinned`, `e3c1_strips` (2), `gfx_capture_gate`, `gfx_patch_audit`, `gfx_xb2a_provides`, `j11_phone_fit`, `j12b_spots`, and `j13a_allocation`. Exact names/assertions/stacks remain in those logs; no out-of-scope tests were changed.

A subsequent `root-final.log` run while Chromium was active had an additional wall-clock J13b AI slice failure (2,744 tests: 2,616 pass / 17 fail / 110 skip / 1 todo). Isolated noibo J13b passed 11/11 (`noibo-j13b.log`), so that transient is not claimed as a reproduced baseline failure. The isolated verification result is reported separately above. A16a facade memory is an existing TODO, not a newly accepted pass. The initial 120-second interrupted run (`root-initial.log`) is not completion evidence.

## Scope, evidence and remaining work

The code patch contains only the new tool, the new test/generated fixture, this report and the A2 KNOWLEDGE amendment. `tools/lib/glb_io.mjs`, `tools/npc4_lite_rebuild.mjs`, `tests/a2_npc4_textures.test.mjs`, `js/npc4.js`, every game file and `ASSETS_SHA` are unchanged from noibo. No full file was modified; no asset import, push or repin occurred. Local ignored lite files were restored after the functional smoke. Heavy GLBs are only in external evidence, never in the Git patch.

Evidence roots: `a2g/step0.{json,tsv}` for the pre-change inventory; `a2g/production/{SOURCE_METRICS,VALIDATION,MANIFEST}.json` for final measurements; `a2g/delivery-verification.json` for gzip/hash checks; `a2g/rig-byte-identity.json`, `texture-dimensions.json`, `determinism.json`, `scope-identity.json`, `final-scope-verification.json`, and `skinning-samples.json.gz` for invariants. `out-assets/` is the only handoff package. `a2g/probe/`, `priority/` and other experiment files are rejected or superseded controls, including the unacceptable position-only P8; never import them as final assets.

A follow-up must retain P8 facial shape within the unchanged triangle budget and resolve the remaining visible patchwork/creases before acceptance 4 can pass. The attempted seam-preserving simplifier settings did not achieve both quality and that cap; this is not a proof that the cap is mathematically impossible. Texture recoloring and runtime work remain outside this job. A22G real-GPU confirmation remains open and cannot turn the current failed CPU visual result into a GO without a corrected candidate. A20G must not publish/repin these candidates as accepted art.

STATUS: NO-GO: P8 mất chi tiết mặt ở ngân sách lite; nghiệm thu hình ảnh chưa đạt


## A2GF — final fix round, 07/11/2026

**NO-GO: needs full re-export. No A2GF replacement satisfies the mandatory triangle cap.** The new common head/neck + UV protection restores P8's facial geometry in a rejected diagnostic, but the protected source region alone already exceeds the cap on P5/P6/P7/P8. P5/P7 hair facets and P8 face/neck wedges remain visible even in unchanged FULL controls. Carrying those FULL normals/tangents cannot remove the source defects. No claim of “holes fixed”, accepted art, or successful rebalance is made.

The production CLI fails closed before emitting any replacement GLB. `/work/evidence/out-assets/` contains **48 byte-identical retained A2G controls**, not a new fix: 32,413,576 decompressed bytes, 25,064,517 gzip bytes. Manifest SHA-256: `9c2d8ec5919b43f4e073d4ca8529b068d788b5b39e6fc1ed3fd5cb653638ed22`. Its manifest marks every entry `accepted:false` and `role:retained A2G control; no A2GF replacement met the cap`; `NO_GO.txt` prohibits import/repin. All retained controls still satisfy static acceptance 1/3 and rig identity, but retain A2G's failed appearance/head-distance gates. An over-budget diagnostic is isolated under `a2g/rejected-diagnostic/`, solely to show what exact head protection does. It must never be imported as the requested lite package. This is an explicitly incomplete asset outcome, not a substituted success.

Inputs: supplied checkout `e342eb8` (one `base` commit, described by the task as rv/A2G 63d1c6d1), 96 attached GLBs at source pin `7e488f9fb56ce25704c1598d50683d8f0e1cac23`, gltfpack 1.3.0. The object `63d1c6d1`, a separate noibo history, `phaseD/jobs/A2G.md`, and prior A2G raw evidence were **not supplied**. The primer, this task and the retained A2G report were used; no missing specification/history was invented. The unchanged base tool reproduced all 48 prior A2G GLB hashes and the documented total byte count before editing. Source hashes were rechecked at the end. No dependencies were installed.

### What changed, and why the cap fails

`tools/npc4_lite_geom.mjs` replaces the per-file P7/P8 face-ID lists and permissive 0.10/0.15 error exceptions with one rule for all eight bases: a vertex belongs to the head/neck when that is its dominant skin influence or the summed head/neck weight is at least 0.5. All incident triangles are protected, including transition triangles. Exact position/UV connectivity identifies face charts from front head seeds; the remaining head charts cover crown, hair and nape. Both sets are excluded from simplification, so misclassifying a face chart as hair cannot unlock the face. This conservative face/hair label is an atlas grouping, not a texture colour classifier.

The garment pass retains `-slb`, UVs, exact retained FULL corner normals/tangents/skin/morphs and meshopt packing. Its error is fixed at **0.008**, with no automatic error escalation to obtain a green count. Clothing/legs/shoes receive the remaining budget. A source sliver prepass detects longest-edge-squared / twice-area >1000 and excludes those faces from collapse while retaining their perimeter. It deliberately does not delete faces and introduce holes. All eight source bases contain **zero** such extreme slivers, so this prepass cannot cure the observed black wedges; it is not reported as a successful wedge repair. The original A2G already copied source normals, rather than recomputing them. The fixture now also checks exact NORMAL and TANGENT tuples through the real encoder. A welded-position audit finds FULL normal splits >30° at 851 P5, 1,139 P7 and 1,315 P8 head positions (`full-normal-seams.json`); these counts describe source seams, not automatic classification of every seam as an art defect. The visible FULL controls substantiate the remaining appearance failure.

| Base | Face-chart tris | Other head/neck tris | Protected source tris | Strict cap | Rejected diagnostic tris | Reason strict build refuses |
|---|---:|---:|---:|---:|---:|---|
| P1 | 796 | 917 | 1713 | 1942 | 3668 | Protected regions exceed target |
| P2 | 832 | 1107 | 1939 | 1941 | 3470 | Protected regions exceed target |
| P3 | 499 | 136 | 635 | 1941 | 2292 | Could not meet topology/triangle limits with garment error <= 0.008 and locked UV borders (2300 triangles) |
| P4 | 895 | 190 | 1085 | 1942 | 3116 | Could not meet topology/triangle limits with garment error <= 0.008 and locked UV borders (3150 triangles) |
| P5 | 1228 | 1027 | 2255 | 1942 | 3568 | Protected region alone exceeds triangle cap: 2255 > 1942 |
| P6 | 1234 | 836 | 2070 | 1942 | 3572 | Protected region alone exceeds triangle cap: 2070 > 1942 |
| P7 | 1059 | 1628 | 2687 | 1942 | 4283 | Protected region alone exceeds triangle cap: 2687 > 1942 |
| P8 | 1056 | 2123 | 3179 | 1942 | 4300 | Protected region alone exceeds triangle cap: 3179 > 1942 |

The caps above use the attached current-lite donors (1,849/1,850 triangles), as in A2G. Even if “current” were interpreted as the previous rebuilt A2G counts, the P5/P7/P8 protected counts still exceed those counts +5%. The all-head source counts prove incompatibility for this exact preservation rule; they do not prove that every conceivable alternative artistic re-export is impossible. Earlier bounded probes that protected only a forward face subset still required 2,500 P8 / 2,245 P7 triangles at error 0.015, with topology repair and ratio 0.05. Those probes were not selected as deliverables.

The rejected diagnostic requests ratio 0.01 on mutable geometry, preserves the same head regions and keeps garment error 0.008. It has 2,292–4,300 triangles and 40,386,672 bytes, so **48/48 fail the triangle budget**, 36/48 also fail the individual byte budget, and the aggregate byte cap fails. Open edges, degenerates and non-manifold limits still pass. It is retained only outside the release package. Its external diagnostic script explicitly bypasses the budget to measure this failure; **the committed production tool has no budget-bypass option**.

### Skinning: both directions, every file

`tools/npc4_skin_check.mjs` evaluates the original animation channels with LINEAR/STEP interpolation and quaternion slerp, hierarchical node transforms, original inverse binds and the same float32 skin-weight normalization as GLTFLoader. It compares all attribute-split vertices in world space. The denominator is the FULL bind-pose height; p95 is nearest-rank; each table value is the **maximum sample p95 over idle + walk ×10 samples**, at `duration × k/10`, k=0…9. P4 uses its existing Rest/ElderWalk and P7 uses Idle/ElderWalk. Nothing is renamed or resampled. Raw 960-sample records per package are in `retained-skin/skinning-samples.json.gz` and `rejected-skin/skinning-samples.json.gz`.

Head full→lite samples use the same documented head/neck vertex mask. `assertHeadDistance` rejects any sample p95 above 1% and rejects an empty/unmeasured region. The fixture deliberately removes head vertices: lite→full remains exactly zero while full→lite and head full→lite fail. Browser cross-checks on P3/P8 FULL Idle at 0.7 s match Three.js world positions within **4.81e-10 m** (`skinning-three-parity.json`).

The one-way values below are exactly zero because the output contains retained source position/joint/weight tuples. The earlier A2G 0.4653% figure came from its separate measurement path, whose script was not supplied; it is preserved above as history, not reused as the present measurement. Exact source-tuple identity and independent Three.js parity substantiate the new values. Reverse nearest-vertex distance also measures vertex density on retained surfaces; it is not a point-to-triangle surface Hausdorff distance and is not described as one.

**Retained deliverable / A2G control:** all 48 files exceed 1% in the full→lite direction; 42/48 also fail the head-specific gate. P3's head passes, but its simplified body does not. Every exceeding row is labelled with the measured region responsible; none is waived as accepted.

| File | Lite→full p95 % | Full→lite p95 % | Head full→lite p95 % | Body full→lite p95 % | Cause of >1% |
|---|---:|---:|---:|---:|---|
| npc4_P1_l0_f0.glb | 0.0000 | 2.4831 | 1.8131 | 2.6456 | removed head vertices + body simplification |
| npc4_P1_l0_f1.glb | 0.0000 | 2.4831 | 1.8480 | 2.6456 | removed head vertices + body simplification |
| npc4_P1_l1_f0.glb | 0.0000 | 2.4831 | 1.8131 | 2.6456 | removed head vertices + body simplification |
| npc4_P1_l1_f1.glb | 0.0000 | 2.4831 | 1.8480 | 2.6456 | removed head vertices + body simplification |
| npc4_P1_l2_f0.glb | 0.0000 | 2.4831 | 1.8131 | 2.6456 | removed head vertices + body simplification |
| npc4_P1_l2_f1.glb | 0.0000 | 2.4831 | 1.8480 | 2.6456 | removed head vertices + body simplification |
| npc4_P2_l0_f0.glb | 0.0000 | 2.7946 | 1.6651 | 3.0144 | removed head vertices + body simplification |
| npc4_P2_l0_f1.glb | 0.0000 | 2.7930 | 1.6992 | 3.0144 | removed head vertices + body simplification |
| npc4_P2_l1_f0.glb | 0.0000 | 2.7946 | 1.6651 | 3.0144 | removed head vertices + body simplification |
| npc4_P2_l1_f1.glb | 0.0000 | 2.7930 | 1.6992 | 3.0144 | removed head vertices + body simplification |
| npc4_P2_l2_f0.glb | 0.0000 | 2.7946 | 1.6651 | 3.0144 | removed head vertices + body simplification |
| npc4_P2_l2_f1.glb | 0.0000 | 2.7930 | 1.6992 | 3.0144 | removed head vertices + body simplification |
| npc4_P3_l0_f0.glb | 0.0000 | 2.5623 | 0.0000 | 2.6128 | body simplification; head retained |
| npc4_P3_l0_f1.glb | 0.0000 | 2.5623 | 0.0000 | 2.6128 | body simplification; head retained |
| npc4_P3_l1_f0.glb | 0.0000 | 2.5623 | 0.0000 | 2.6128 | body simplification; head retained |
| npc4_P3_l1_f1.glb | 0.0000 | 2.5623 | 0.0000 | 2.6128 | body simplification; head retained |
| npc4_P3_l2_f0.glb | 0.0000 | 2.5623 | 0.0000 | 2.6128 | body simplification; head retained |
| npc4_P3_l2_f1.glb | 0.0000 | 2.5623 | 0.0000 | 2.6128 | body simplification; head retained |
| npc4_P4_l0_f0.glb | 0.0000 | 2.2006 | 2.2407 | 2.2090 | removed head vertices + body simplification |
| npc4_P4_l0_f1.glb | 0.0000 | 2.2138 | 2.2755 | 2.2090 | removed head vertices + body simplification |
| npc4_P4_l1_f0.glb | 0.0000 | 2.2006 | 2.2407 | 2.2090 | removed head vertices + body simplification |
| npc4_P4_l1_f1.glb | 0.0000 | 2.2138 | 2.2755 | 2.2090 | removed head vertices + body simplification |
| npc4_P4_l2_f0.glb | 0.0000 | 2.2006 | 2.2407 | 2.2090 | removed head vertices + body simplification |
| npc4_P4_l2_f1.glb | 0.0000 | 2.2138 | 2.2755 | 2.2090 | removed head vertices + body simplification |
| npc4_P5_l0_f0.glb | 0.0000 | 2.4988 | 1.5574 | 2.6992 | removed head vertices + body simplification |
| npc4_P5_l0_f1.glb | 0.0000 | 2.5043 | 1.5817 | 2.6992 | removed head vertices + body simplification |
| npc4_P5_l1_f0.glb | 0.0000 | 2.4988 | 1.5574 | 2.6992 | removed head vertices + body simplification |
| npc4_P5_l1_f1.glb | 0.0000 | 2.5043 | 1.5817 | 2.6992 | removed head vertices + body simplification |
| npc4_P5_l2_f0.glb | 0.0000 | 2.4988 | 1.5574 | 2.6992 | removed head vertices + body simplification |
| npc4_P5_l2_f1.glb | 0.0000 | 2.5043 | 1.5817 | 2.6992 | removed head vertices + body simplification |
| npc4_P6_l0_f0.glb | 0.0000 | 2.5874 | 1.7066 | 2.7866 | removed head vertices + body simplification |
| npc4_P6_l0_f1.glb | 0.0000 | 2.5935 | 1.6898 | 2.7866 | removed head vertices + body simplification |
| npc4_P6_l1_f0.glb | 0.0000 | 2.5874 | 1.7066 | 2.7866 | removed head vertices + body simplification |
| npc4_P6_l1_f1.glb | 0.0000 | 2.5935 | 1.6898 | 2.7866 | removed head vertices + body simplification |
| npc4_P6_l2_f0.glb | 0.0000 | 2.5874 | 1.7066 | 2.7866 | removed head vertices + body simplification |
| npc4_P6_l2_f1.glb | 0.0000 | 2.5935 | 1.6898 | 2.7866 | removed head vertices + body simplification |
| npc4_P7_l0_f0.glb | 0.0000 | 3.2768 | 1.5450 | 3.7674 | removed head vertices + body simplification |
| npc4_P7_l0_f1.glb | 0.0000 | 3.2768 | 1.5777 | 3.7674 | removed head vertices + body simplification |
| npc4_P7_l1_f0.glb | 0.0000 | 3.2768 | 1.5450 | 3.7674 | removed head vertices + body simplification |
| npc4_P7_l1_f1.glb | 0.0000 | 3.2768 | 1.5777 | 3.7674 | removed head vertices + body simplification |
| npc4_P7_l2_f0.glb | 0.0000 | 3.2768 | 1.5450 | 3.7674 | removed head vertices + body simplification |
| npc4_P7_l2_f1.glb | 0.0000 | 3.2768 | 1.5777 | 3.7674 | removed head vertices + body simplification |
| npc4_P8_l0_f0.glb | 0.0000 | 3.8152 | 1.4900 | 4.5960 | removed head vertices + body simplification |
| npc4_P8_l0_f1.glb | 0.0000 | 3.8040 | 1.5372 | 4.5960 | removed head vertices + body simplification |
| npc4_P8_l1_f0.glb | 0.0000 | 3.8152 | 1.4900 | 4.5960 | removed head vertices + body simplification |
| npc4_P8_l1_f1.glb | 0.0000 | 3.8040 | 1.5372 | 4.5960 | removed head vertices + body simplification |
| npc4_P8_l2_f0.glb | 0.0000 | 3.8152 | 1.4900 | 4.5960 | removed head vertices + body simplification |
| npc4_P8_l2_f1.glb | 0.0000 | 3.8040 | 1.5372 | 4.5960 | removed head vertices + body simplification |

**Rejected head-locked diagnostic:** all 48 head checks pass at 0%, but all 48 whole-body reverse checks remain >1%. In every row the measured head contribution is zero and body reverse p95 is >1%; the cause is intentional removal of torso/limb/shoe vertices in the garment pass. This explains the failure without accepting it. These files fail the triangle cap and are not the delivered replacements.

| File | Lite→full p95 % | Full→lite p95 % | Head full→lite p95 % | Body full→lite p95 % | Cause of >1% |
|---|---:|---:|---:|---:|---|
| npc4_P1_l0_f0.glb | 0.0000 | 1.7925 | 0.0000 | 1.9614 | garment/limb/shoe vertex removal; head exact |
| npc4_P1_l0_f1.glb | 0.0000 | 1.7925 | 0.0000 | 1.9614 | garment/limb/shoe vertex removal; head exact |
| npc4_P1_l1_f0.glb | 0.0000 | 1.7925 | 0.0000 | 1.9614 | garment/limb/shoe vertex removal; head exact |
| npc4_P1_l1_f1.glb | 0.0000 | 1.7925 | 0.0000 | 1.9614 | garment/limb/shoe vertex removal; head exact |
| npc4_P1_l2_f0.glb | 0.0000 | 1.7925 | 0.0000 | 1.9614 | garment/limb/shoe vertex removal; head exact |
| npc4_P1_l2_f1.glb | 0.0000 | 1.7925 | 0.0000 | 1.9614 | garment/limb/shoe vertex removal; head exact |
| npc4_P2_l0_f0.glb | 0.0000 | 1.8674 | 0.0000 | 2.0625 | garment/limb/shoe vertex removal; head exact |
| npc4_P2_l0_f1.glb | 0.0000 | 1.8674 | 0.0000 | 2.0625 | garment/limb/shoe vertex removal; head exact |
| npc4_P2_l1_f0.glb | 0.0000 | 1.8674 | 0.0000 | 2.0625 | garment/limb/shoe vertex removal; head exact |
| npc4_P2_l1_f1.glb | 0.0000 | 1.8674 | 0.0000 | 2.0625 | garment/limb/shoe vertex removal; head exact |
| npc4_P2_l2_f0.glb | 0.0000 | 1.8674 | 0.0000 | 2.0625 | garment/limb/shoe vertex removal; head exact |
| npc4_P2_l2_f1.glb | 0.0000 | 1.8674 | 0.0000 | 2.0625 | garment/limb/shoe vertex removal; head exact |
| npc4_P3_l0_f0.glb | 0.0000 | 2.0748 | 0.0000 | 2.1146 | garment/limb/shoe vertex removal; head exact |
| npc4_P3_l0_f1.glb | 0.0000 | 2.0748 | 0.0000 | 2.1146 | garment/limb/shoe vertex removal; head exact |
| npc4_P3_l1_f0.glb | 0.0000 | 2.0748 | 0.0000 | 2.1146 | garment/limb/shoe vertex removal; head exact |
| npc4_P3_l1_f1.glb | 0.0000 | 2.0748 | 0.0000 | 2.1146 | garment/limb/shoe vertex removal; head exact |
| npc4_P3_l2_f0.glb | 0.0000 | 2.0748 | 0.0000 | 2.1146 | garment/limb/shoe vertex removal; head exact |
| npc4_P3_l2_f1.glb | 0.0000 | 2.0748 | 0.0000 | 2.1146 | garment/limb/shoe vertex removal; head exact |
| npc4_P4_l0_f0.glb | 0.0000 | 1.7621 | 0.0000 | 1.8353 | garment/limb/shoe vertex removal; head exact |
| npc4_P4_l0_f1.glb | 0.0000 | 1.7621 | 0.0000 | 1.8353 | garment/limb/shoe vertex removal; head exact |
| npc4_P4_l1_f0.glb | 0.0000 | 1.7621 | 0.0000 | 1.8353 | garment/limb/shoe vertex removal; head exact |
| npc4_P4_l1_f1.glb | 0.0000 | 1.7621 | 0.0000 | 1.8353 | garment/limb/shoe vertex removal; head exact |
| npc4_P4_l2_f0.glb | 0.0000 | 1.7621 | 0.0000 | 1.8353 | garment/limb/shoe vertex removal; head exact |
| npc4_P4_l2_f1.glb | 0.0000 | 1.7621 | 0.0000 | 1.8353 | garment/limb/shoe vertex removal; head exact |
| npc4_P5_l0_f0.glb | 0.0000 | 1.7135 | 0.0000 | 1.9700 | garment/limb/shoe vertex removal; head exact |
| npc4_P5_l0_f1.glb | 0.0000 | 1.7135 | 0.0000 | 1.9700 | garment/limb/shoe vertex removal; head exact |
| npc4_P5_l1_f0.glb | 0.0000 | 1.7135 | 0.0000 | 1.9700 | garment/limb/shoe vertex removal; head exact |
| npc4_P5_l1_f1.glb | 0.0000 | 1.7135 | 0.0000 | 1.9700 | garment/limb/shoe vertex removal; head exact |
| npc4_P5_l2_f0.glb | 0.0000 | 1.7135 | 0.0000 | 1.9700 | garment/limb/shoe vertex removal; head exact |
| npc4_P5_l2_f1.glb | 0.0000 | 1.7135 | 0.0000 | 1.9700 | garment/limb/shoe vertex removal; head exact |
| npc4_P6_l0_f0.glb | 0.0000 | 1.6726 | 0.0000 | 1.8343 | garment/limb/shoe vertex removal; head exact |
| npc4_P6_l0_f1.glb | 0.0000 | 1.6726 | 0.0000 | 1.8343 | garment/limb/shoe vertex removal; head exact |
| npc4_P6_l1_f0.glb | 0.0000 | 1.6726 | 0.0000 | 1.8343 | garment/limb/shoe vertex removal; head exact |
| npc4_P6_l1_f1.glb | 0.0000 | 1.6726 | 0.0000 | 1.8343 | garment/limb/shoe vertex removal; head exact |
| npc4_P6_l2_f0.glb | 0.0000 | 1.6726 | 0.0000 | 1.8343 | garment/limb/shoe vertex removal; head exact |
| npc4_P6_l2_f1.glb | 0.0000 | 1.6726 | 0.0000 | 1.8343 | garment/limb/shoe vertex removal; head exact |
| npc4_P7_l0_f0.glb | 0.0000 | 1.6218 | 0.0000 | 1.9349 | garment/limb/shoe vertex removal; head exact |
| npc4_P7_l0_f1.glb | 0.0000 | 1.6218 | 0.0000 | 1.9349 | garment/limb/shoe vertex removal; head exact |
| npc4_P7_l1_f0.glb | 0.0000 | 1.6218 | 0.0000 | 1.9349 | garment/limb/shoe vertex removal; head exact |
| npc4_P7_l1_f1.glb | 0.0000 | 1.6218 | 0.0000 | 1.9349 | garment/limb/shoe vertex removal; head exact |
| npc4_P7_l2_f0.glb | 0.0000 | 1.6218 | 0.0000 | 1.9349 | garment/limb/shoe vertex removal; head exact |
| npc4_P7_l2_f1.glb | 0.0000 | 1.6218 | 0.0000 | 1.9349 | garment/limb/shoe vertex removal; head exact |
| npc4_P8_l0_f0.glb | 0.0000 | 1.6002 | 0.0000 | 2.1104 | garment/limb/shoe vertex removal; head exact |
| npc4_P8_l0_f1.glb | 0.0000 | 1.6002 | 0.0000 | 2.1104 | garment/limb/shoe vertex removal; head exact |
| npc4_P8_l1_f0.glb | 0.0000 | 1.6002 | 0.0000 | 2.1104 | garment/limb/shoe vertex removal; head exact |
| npc4_P8_l1_f1.glb | 0.0000 | 1.6002 | 0.0000 | 2.1104 | garment/limb/shoe vertex removal; head exact |
| npc4_P8_l2_f0.glb | 0.0000 | 1.6002 | 0.0000 | 2.1104 | garment/limb/shoe vertex removal; head exact |
| npc4_P8_l2_f1.glb | 0.0000 | 1.6002 | 0.0000 | 2.1104 | garment/limb/shoe vertex removal; head exact |

### Texture, rig and scope checks

`attribute-texture-rig-audit.json` independently reopens every gzip and verifies all 144 retained-package image SHA-256 values against the attached lite images, material/texture/sampler metadata, complete FULL node/scene/skin/animation JSON and accessor values, plus exact same-variant POSITION/NORMAL/TANGENT/UV/JOINTS/WEIGHTS tuples. **Zero tuple mismatches** in either 48-file package; 144/144 image hashes also match for the rejected diagnostic. Both use the actual supplied meshopt encoder. The retained package has zero static failures; the diagnostic has 48 triangle failures. All source FULL and attached lite hashes remain identical to inventory. No runtime/game file, `js/npc4.js`, `ASSETS_SHA`, import tooling, package metadata or asset source was modified. No push or `import-assets --write` was run.

### CPU images, native DPR3 wedges and crop index

53 captures under `/work/evidence/quality/`, plus 35 crops. Chromium 156, ANGLE SwiftShader, actual **TIER 1** recorded per image, game `daynight.js`, `actorMaterial`, tone mapping and exposure 0.92. Close-ups disable fog after updating the game's day/night lighting; pose is frozen Idle/Rest 0.7 s. The cameras are derived from the unchanged FULL control, so before/after comparisons use the same camera even when candidate bounds differ. The studio uses 640×360 DPR1 and the requested 390×844 DPR3 body view (1170×2532 physical pixels). No CPU FPS/timing is used as performance evidence.

Image naming is explicit: `before` = reproduced A2G, `after` = **rejected over-budget diagnostic**, `full` = unchanged FULL control. “After” is not an accepted deliverable. The 48 retained out-assets are unchanged from `before`.

| View / crop | Files under quality/ |
|---|---|
| 16 l2 actors P1–P8 × f0/f1, day/night | `a2gf-{before,after}-{10,21}-lineup.png` |
| P8/P5/P7 l2 f0 front+back; P3 front | `a2gf-{before,after}-{10,21}-P{8,5,7,3}-head-{front,back}.png` (P3 front only) |
| Unchanged FULL hair/face controls | `a2gf-full-{10,21}-P{8,5,7}-head-{front,back}.png` |
| 14 before/after 200% nearest-neighbour crops | `a2gf-{10,21}-P{8,5,7,3}-head-{front,back}-200pct-before-after.png` |
| 12 diagnostic/FULL 200% crops | `a2gf-{10,21}-P{8,5,7}-head-{front,back}-200pct-diagnostic-full.png` |
| Nine 390×844 DPR3 full-body captures | `a2gf-{before,after,full}-10-P{8,3,5}-body-front-390x844-DPR3.png` |
| Nine native-device-pixel torso/trouser crops | `a2gf-{before,after,full}-P{8,3,5}-torso-trousers-native-DPR3.png` |

Exact rectangles, scales and hashes are in `crops.json`; cameras, tiers and hashes are in `visual-index.json` and `visual-audit.json`. Inspecting the FULL controls confirms broad bright/dark P5 crown facets and P7 bun/crown creases, carried into the protected diagnostic. P8's nose/mouth return but the source face/neck still has sharp planar patches. Native DPR3 crops visibly retain garment slits/wedges and faceted trousers on P8/P3/P5, including dark runs of **13/14/9 device pixels (4.33/4.67/3 CSS pixels)** for P8/P3/P5 respectively. **The no-black-wedge gate fails**, not merely “awaiting review”. Pixel ROI measurements are recorded separately, with manual ROI selection and threshold limitations stated.

The visual capture has no page/console error or rejected GLTF load, but its raw request log contains seven `net::ERR_ABORTED` notifications despite successful decodes; it is not reported as a clean strict network pass. The supplied `/opt/box/game-shot.mjs` smoke entered the unmodified lite game and exited 0, with zero page errors and zero final JS/GLB fetch failures; two unrelated audio 404/console errors remain in its log. This smoke is functional baseline evidence, not validation of an accepted replacement. A22G real-GPU acceptance remains open.

### Tests and handoff

Focused command (real encoder present):

```sh
GLTFPACK_MODULE=/work/attach/A2G-in/gltfpack/library.js timeout 120 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/a2g_npc4_geom.test.mjs
```

**11/11 pass, zero skips.** Coverage adds common head/UV protection, refusal of an impossible cap, the extreme-sliver classifier, exact source normals/tangents through meshopt, 20 animation samples, and the one-way-pass / missing-head reverse-failure regression. `fixture-final.log` contains the complete result.

Complete root command, with the retained 48-file delivery directory present:

```sh
GLTFPACK_MODULE=/work/attach/A2G-in/gltfpack/library.js timeout 1200 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/*.test.mjs
```

**2,748 tests: 2,621 pass, 21 fail, 105 skip, 1 TODO**, zero cancelled, exit 1, 739.668 s. All **21/21 failure names and normalized error messages** reproduce on an untouched clone of the supplied `e342eb8` base, with **107 selected tests: 86 pass / 21 fail**. No candidate-only failure. This is a root suite result, not a claim about unrun nested/server suites. The failure files are `a2_npc4_textures` (5), `a9_trees`, `d5_brand`, `e10_hermetic_census`, `e15_vehicle_lamps`, `e3b_buildings`, `e3c1_contract` (2), `e3c1_pinned`, `e3c1_strips` (2), `gfx_capture_gate`, `gfx_patch_audit`, `gfx_xb2a_provides`, `j11_phone_fit`, `j12b_spots`, and `j13a_allocation`. Exact test names/errors are in `test-comparison.json`; logs are `root-suite.log`, `base-failures.log`, and `base-late-failures.log`.

The existing A2 tests expect the unrelated 96-file texture-only package; here they see the requested 48-file geometry package, causing the known 48-vs-96 assertion and missing original A2 donor errors on both trees. The first baseline attempt lacked dependency resolution and hit `sharp` earlier; `base-without-deps.log` preserves it. The final baseline uses `NODE_PATH=/work/repo/server/node_modules:/usr/local/lib/node_modules` to read the same **preinstalled** dependencies, with no installation, copy or symlink. `GLTFPACK_MODULE` points to the supplied encoder in both runs. The separate noibo object is unavailable, so this is a **supplied-base reproduction**, not a fabricated direct noibo rerun. The task's known 21 baseline failures all reproduce here.

Reproduce the strict failure with `timeout 180 node tools/npc4_lite_geom.mjs /work/attach/A2G-in/src /work/evidence/a2g/strict-new-directory`; it exits 1 with `REGION_PREFLIGHT.json` and no replacement assets. Measure the retained controls with `timeout 600 node tools/npc4_skin_check.mjs /work/attach/A2G-in/src /work/evidence/out-assets /work/evidence/a2g/retained-skin`; it exits 1 because 42 head checks fail. The isolated over-budget diagnostic uses the saved external `diagnostic-tool.mjs`, not a production budget exception.

No further art-fix round was performed. The required next input is a corrected FULL re-export with usable facial/hair geometry, normals/tangents and fewer split/sliver/overlap defects; it must support a genuinely protected face/head region within the unchanged lite cap. Repacking these sources or copying the same normals again cannot certify the requested appearance. A20G must not import/repin either the unchanged NO-GO controls or the rejected diagnostic as accepted assets.

STATUS: NO-GO: needs full re-export
