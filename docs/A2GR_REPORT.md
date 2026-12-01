# A2GR — re-export NPC4 P5–P8

**NO-GO for repin.** The 24 FULL candidates pass the measured count/topology/byte/normal-split contracts, but the new LITE meshes cannot retain the protected head within the required triangle cap. The 24 LITE outputs are explicitly rejected diagnostics: head p95 is 0%, whole-body full→lite p95 is 1.566–1.682%, triangles are 4,238–4,948 instead of 1,758–1,942, and bytes exceed 1.10× current. P5/P7 crown facets, P8 face/neck patches and garment wedges remain visible. Do not treat merged tools as accepted art.

Base code: `2a08700293e88e14645f6e0c1fadb95170470d7d`, the single box root snapshot. Current asset controls: `/work/attach/A2G-in/src/{assets,assets_lite}` from pin `7e488f9fb56ce25704c1598d50683d8f0e1cac23`. Owned Meshy inputs: `/work/attach/A2GR-in/src/P{5..8}_{generate,remesh,rig}` and their JSON/export receipts. `docs/A2GF_REPORT.md` is absent; the A2GF report is the final section of `docs/A2G_REPORT.md`, supplemented by attached `A2GF-FOLLOWUP.md`. No new Meshy call, source download, package install, runtime/ASSETS_SHA change or heavy Git asset.

## Method and reproduction

```sh
GLTFPACK_MODULE=/work/attach/A2G-in/gltfpack/library.js \
  node tools/npc4_full_reexport.mjs /work/attach/A2GR-in/src /work/evidence/out-assets
# Exit 1 is intentional: measured LITE acceptance fails. All 48 diagnostics are labelled.
NPC4_CURRENT_ROOT=/work/attach/A2G-in/src \
  node tools/qa/npc4_reexport_shots.mjs
GLTFPACK_MODULE=/work/attach/A2G-in/gltfpack/library.js \
  node --test tests/a2gr_full_reexport.test.mjs tests/a2g_npc4_geom.test.mjs
```

`tools/npc4_full_reexport.mjs` is deterministic and offline. `NPC4_CURRENT_ROOT` overrides the pinned control root on another host; `GLTFPACK_MODULE` points to the supplied library.js/WASM, which is never vendored. The CLI takes the directory containing P5.json/P5_generate, etc. Outputs must be outside both input roots. It writes `NO_GO.txt` before exporting and checkpoints source hashes, validation and manifest after each file.

1. Verify Meshy receipt success and 24 bones. Match remesh and pinned FULL by triangle-corner order and UVs, not an atlas-coordinate dictionary: unrelated positions can share UV texels. Fit axis scale/translation against all corresponding corners. Raw Meshy rig joint order differs from runtime order; match joint names, preserve the current joint hierarchy/order, inverse binds, nodes, scenes and animation accessors.
2. Reconstruct the original remesh positions through that transform. Transfer skin from the corresponding raw rig corners, average coincident surface weights deterministically, merge identical influences, take the four largest and normalize. No unweighted fallback vertex is invented.
3. Build a deterministic triangle BVH over the generated head area. Closest-point queries return surface barycentrics and interpolated source normals. Project old head positions to that surface, then insert one projected interior point into the worst face triangles, within the FULL +10% allowance. Each insertion replaces one triangle with three, preserving its three edges, and uses barycentric UV/skin interpolation. This recovers some high-poly shape between existing remesh vertices without T-junctions.
4. Compute angle-weighted vertex normal fans across coincident UV/normal splits with geometric crease threshold 60°. Head normals then use the high-poly surface samples; UV splits share the sampled normal. Recompute orthogonal tangents from the retained UV charts, including a finite basis for degenerate UV derivatives.
5. Derive each look/face from its own pinned FULL: reuse A2/A2F materials and textures, apply its authored f1 positional delta through the source-corner interpolation stencils, and keep its exact runtime rig/clip payload. Existing UV corners and chart boundaries stay fixed; inserted points interpolate inside their original triangle. No image is re-encoded. This is chart-preserving interpolation, not a new atlas/retexture. All 144 embedded images across the 48 files match their own tier/variant control SHA.
6. Pack with A2GF `packGeometry` and supplied gltfpack 1.3 (`-c -noq -kv -kn -km -ke`), restoring exact skin attributes through encoder vertex IDs. Geometry gets meshopt compression; animation, inverse binds and image payloads do not pass through a lossy encoder.
7. Call A2GF `anatomyRegions`/`rebuildGeometry` with the existing head lock, border lock and garment error 0.008. The cap gate fails. The fallback calls the same simplifier with the entire head protected and retains a labelled over-budget diagnostic for measurement/visual comparison. It never reports those files as accepted or silently relaxes the head/byte/triangle/distance gates.

The chosen method is a chart-preserving generated-surface refinement and vertex-normal transfer. It avoids re-encoding A2F textures but does **not** solve the requested region-budget rebalance. Keeping more facial geometry increases the already over-budget protected region.

| Source/transfer measurement | P5 | P6 | P7 | P8 |
|---|---:|---:|---:|---:|
| Generate triangles | 376288 | 605726 | 818690 | 735890 |
| Remesh/current FULL triangles | 6750 | 6742 | 6629 | 6496 |
| BVH triangles in head query bound | 162596 | 273525 | 454909 | 513529 |
| Unique old head surface samples | 1100 | 964 | 1328 | 1545 |
| Max old vertex displacement, mm | 0.284735 | 0.323404 | 0.296337 | 0.290099 |
| Inserted face points | 337 | 337 | 331 | 324 |
| Maximum inserted point displacement, mm | 2.827463 | 3.936449 | 3.583160 | 4.497748 |

Alignment residual is 1.21–3.33 micrometres; old head vertices are already almost on the generate surface (p95 0.000067–0.000107 mm). The missing detail is largely between retained vertices. Inserting face points adds surface displacement up to 2.83/3.94/3.58/4.50 mm. `source-inventory.json`, `SOURCES.json` and `VALIDATION.json` retain exact hashes, transforms, per-point displacement and query populations.

## Acceptance measurements

Position welding uses the same Euclidean tolerance as A2G: 1e-5 × object-space bounding-box diagonal, neighboring spatial cells and deterministic representatives. Open edges have incidence one; non-manifold edges have incidence >2. All 48 candidates have zero degenerate triangles. Head membership uses A2GF dominant head/neck OR summed head/neck weights ≥0.5. A head split is a welded position containing two unit normals separated by >30°. Counts do not assert that every old seam was an art defect.

| Gate | Result |
|---|---|
| FULL triangles ±10% | 24/24 pass: 7144–7424, +9.975–9.997% |
| Open edges ≤ current FULL | 48/48 pass, exactly the same 11/12/92/160 per base |
| Head splits reduced ≥70% | 48/48 pass against either current FULL or same-tier current: every candidate has 0 |
| FULL bytes ≤1.10× current | 24/24 pass; 41,201,680 → 39,982,980 B; per-file ratio 0.963915–0.978368 |
| LITE triangles ±5% | **0/24 pass:** 4238/4248/4945/4948, cap 1942 |
| LITE bytes ≤1.10× current | **0/24 pass:** 17,836,568 → 23,134,396 B; ratio 1.202813–1.416734 |
| Skin normalized / ≤4 influences | 48/48 pass; unweighted=0, max sum error 4.84287739e-08 |
| Skin full→lite p95 ≤1% height | **0/24 pass:** 1.566306–1.682124%; lite→full=0% and head full→lite=0% |
| Rig and image identity | 48/48 pass, 24 joints; all 144 embedded images retain SHA |
| Repeated build | 48/48 decompressed GLB and 48/48 gzip SHA match |
| Animation joint delta ≤1 cm | 0 m in 2280 samples across all available clips |
| Required visual gate | **FAIL:** residual crown/face/neck/garment artifacts |

Skin distances use A2GF animated **nearest-vertex** comparison in both directions, independent rest height, Idle and Walk/ElderWalk at ten times per clip. They are not nearest-surface errors. `VALIDATION.json` includes all 480 animation sample rows (24 LITE files × two clips × ten times); every head assertion passes because protected head corners are exact. That head pass does not rescue the whole-body >1% failure.

The protected triangle counts after refinement are P5 2929, P6 2744, P7 3349, P8 3827, already above 1942 before clothing/legs are added. `REGION_PREFLIGHT.json` records the A2GF rejection messages.

The additional, rejected trials are in `probe.log`, `rebalance-probe.json` and `unlocked-probe.log`: reducing just the head at error 0.012/0.02/0.04 produces 4678–5960 FULL triangles (all outside ±10%) and 1906–3003 LITE triangles with the head lock. Even the P5 trial at 1906 LITE triangles has only 5104 FULL triangles, outside its 6075–7425 FULL interval. Removing the head lock allows counts nearer the cap but head p95 rises to 1.26–2.22% and whole-body p95 to 1.81–3.82%. A separate pure angle-normal control still has 429/564/751/1002 head split positions and visible crown artifacts. These trials are not repin candidates; no claim of impossibility for other retopology methods is made.

Per-file figures follow. `Edges` compares the candidate to the **old FULL**, even on a LITE row. `Splits` compares the same-tier control to the candidate; the old FULL references are shown above. All head split reductions are 100%. Skin p95 is the worst sampled full→lite percentage of height; FULL rows use “—”.

| Path | Triangles old→new | Edges old FULL→new | Head splits old→new | Bytes old→new | Byte ratio | Skin p95 % |
|---|---:|---:|---:|---:|---:|---:|
| assets/npc4_P5_l0_f0.glb | 6750→7424 | 11→11 | 851→0 | 1869732→1822516 | 0.974747 | — |
| assets/npc4_P5_l0_f1.glb | 6750→7424 | 11→11 | 849→0 | 1869732→1822552 | 0.974766 | — |
| assets/npc4_P5_l1_f0.glb | 6750→7424 | 11→11 | 851→0 | 1308588→1261368 | 0.963915 | — |
| assets/npc4_P5_l1_f1.glb | 6750→7424 | 11→11 | 849→0 | 1308588→1261404 | 0.963943 | — |
| assets/npc4_P5_l2_f0.glb | 6750→7424 | 11→11 | 851→0 | 1372244→1325024 | 0.965589 | — |
| assets/npc4_P5_l2_f1.glb | 6750→7424 | 11→11 | 849→0 | 1372244→1325060 | 0.965615 | — |
| assets/npc4_P6_l0_f0.glb | 6742→7416 | 12→12 | 817→0 | 2155552→2104836 | 0.976472 | — |
| assets/npc4_P6_l0_f1.glb | 6742→7416 | 12→12 | 819→0 | 2155552→2104888 | 0.976496 | — |
| assets/npc4_P6_l1_f0.glb | 6742→7416 | 12→12 | 817→0 | 1605276→1554560 | 0.968407 | — |
| assets/npc4_P6_l1_f1.glb | 6742→7416 | 12→12 | 819→0 | 1605276→1554612 | 0.968439 | — |
| assets/npc4_P6_l2_f0.glb | 6742→7416 | 12→12 | 817→0 | 1549596→1498880 | 0.967271 | — |
| assets/npc4_P6_l2_f1.glb | 6742→7416 | 12→12 | 819→0 | 1549596→1498932 | 0.967305 | — |
| assets/npc4_P7_l0_f0.glb | 6629→7291 | 92→92 | 1139→0 | 2286544→2229436 | 0.975024 | — |
| assets/npc4_P7_l0_f1.glb | 6629→7291 | 92→92 | 1135→0 | 2286544→2229408 | 0.975012 | — |
| assets/npc4_P7_l1_f0.glb | 6629→7291 | 92→92 | 1139→0 | 1602480→1545368 | 0.964360 | — |
| assets/npc4_P7_l1_f1.glb | 6629→7291 | 92→92 | 1135→0 | 1602480→1545340 | 0.964343 | — |
| assets/npc4_P7_l2_f0.glb | 6629→7291 | 92→92 | 1139→0 | 1602056→1544944 | 0.964351 | — |
| assets/npc4_P7_l2_f1.glb | 6629→7291 | 92→92 | 1135→0 | 1602056→1544916 | 0.964333 | — |
| assets/npc4_P8_l0_f0.glb | 6496→7144 | 160→160 | 1315→0 | 2223368→2175256 | 0.978361 | — |
| assets/npc4_P8_l0_f1.glb | 6496→7144 | 160→160 | 1314→0 | 2223368→2175272 | 0.978368 | — |
| assets/npc4_P8_l1_f0.glb | 6496→7144 | 160→160 | 1315→0 | 1548560→1500452 | 0.968934 | — |
| assets/npc4_P8_l1_f1.glb | 6496→7144 | 160→160 | 1314→0 | 1548560→1500468 | 0.968944 | — |
| assets/npc4_P8_l2_f0.glb | 6496→7144 | 160→160 | 1315→0 | 1476844→1428736 | 0.967425 | — |
| assets/npc4_P8_l2_f1.glb | 6496→7144 | 160→160 | 1314→0 | 1476844→1428752 | 0.967436 | — |
| assets_lite/npc4_P5_l0_f0.glb | 1850→4238 | 11→11 | 34→0 | 756752→927028 | 1.225009 | 1.682124 |
| assets_lite/npc4_P5_l0_f1.glb | 1850→4238 | 11→11 | 33→0 | 756276→927032 | 1.225785 | 1.682124 |
| assets_lite/npc4_P5_l1_f0.glb | 1850→4238 | 11→11 | 34→0 | 583680→753956 | 1.291728 | 1.682124 |
| assets_lite/npc4_P5_l1_f1.glb | 1850→4238 | 11→11 | 33→0 | 583204→753960 | 1.292789 | 1.682124 |
| assets_lite/npc4_P5_l2_f0.glb | 1850→4238 | 11→11 | 34→0 | 600164→770440 | 1.283716 | 1.682124 |
| assets_lite/npc4_P5_l2_f1.glb | 1850→4238 | 11→11 | 33→0 | 599688→770444 | 1.284741 | 1.682124 |
| assets_lite/npc4_P6_l0_f0.glb | 1850→4248 | 12→12 | 57→0 | 877616→1055608 | 1.202813 | 1.649276 |
| assets_lite/npc4_P6_l0_f1.glb | 1850→4248 | 12→12 | 56→0 | 877480→1055632 | 1.203027 | 1.649276 |
| assets_lite/npc4_P6_l1_f0.glb | 1850→4248 | 12→12 | 57→0 | 714868→892860 | 1.248986 | 1.649276 |
| assets_lite/npc4_P6_l1_f1.glb | 1850→4248 | 12→12 | 56→0 | 714732→892884 | 1.249257 | 1.649276 |
| assets_lite/npc4_P6_l2_f0.glb | 1850→4248 | 12→12 | 57→0 | 699172→877164 | 1.254575 | 1.649276 |
| assets_lite/npc4_P6_l2_f1.glb | 1850→4248 | 12→12 | 56→0 | 699036→877188 | 1.254854 | 1.649276 |
| assets_lite/npc4_P7_l0_f0.glb | 1850→4945 | 92→92 | 46→0 | 913604→1158836 | 1.268423 | 1.580816 |
| assets_lite/npc4_P7_l0_f1.glb | 1850→4945 | 92→92 | 49→0 | 913472→1158832 | 1.268602 | 1.580816 |
| assets_lite/npc4_P7_l1_f0.glb | 1850→4945 | 92→92 | 46→0 | 728256→973488 | 1.336739 | 1.580816 |
| assets_lite/npc4_P7_l1_f1.glb | 1850→4945 | 92→92 | 49→0 | 728124→973484 | 1.336976 | 1.580816 |
| assets_lite/npc4_P7_l2_f0.glb | 1850→4945 | 92→92 | 46→0 | 723568→968800 | 1.338920 | 1.580816 |
| assets_lite/npc4_P7_l2_f1.glb | 1850→4945 | 92→92 | 49→0 | 723436→968796 | 1.339159 | 1.580816 |
| assets_lite/npc4_P8_l0_f0.glb | 1850→4948 | 160→160 | 84→0 | 908808→1198372 | 1.318620 | 1.566306 |
| assets_lite/npc4_P8_l0_f1.glb | 1850→4948 | 160→160 | 87→0 | 909760→1198376 | 1.317244 | 1.566306 |
| assets_lite/npc4_P8_l1_f0.glb | 1850→4948 | 160→160 | 84→0 | 716652→1006212 | 1.404045 | 1.566306 |
| assets_lite/npc4_P8_l1_f1.glb | 1850→4948 | 160→160 | 87→0 | 717604→1006216 | 1.402188 | 1.566306 |
| assets_lite/npc4_P8_l2_f0.glb | 1850→4948 | 160→160 | 84→0 | 694832→984392 | 1.416734 | 1.566306 |
| assets_lite/npc4_P8_l2_f1.glb | 1850→4948 | 160→160 | 87→0 | 695784→984396 | 1.414801 | 1.566306 |

## Animation contract

`a2gr/verification.json` and `joint-samples.json.gz` check every output against its pinned FULL rig. All node/skin/scene/animation JSON and every inverse-bind/time/value accessor are identical. Ten joint-origin samples per available clip give maximum delta 0 m, stronger than the 1 cm limit. The browser captures use frozen Idle 0.7 s; this is not a human judgment of temporal popping.

| Base | Clips copied without renaming/resampling |
|---|---|
| P5 | StudentWalk (4.000000s), Wave (5.375000s), Walk (4.166667s), Idle (4.041667s) |
| P6 | Guitar (4.000000s), Wave (4.125000s), Sit (11.375000s), Walk (1.000000s), Idle (4.041667s) |
| P7 | Exercise (4.000000s), Rest (10.875000s), Wave (5.375000s), ElderWalk (2.875000s), Idle (4.041667s) |
| P8 | StudentWalk (4.000000s), Phone (10.041667s), Wave (5.375000s), Walk (4.166667s), Idle (4.041667s) |

StudentWalk exists on P5/P8 only. P7 has ElderWalk rather than Walk; P6/P7 have no StudentWalk in their current contract. These absent clips are reported as absent, not fabricated or counted as passing playback samples. All existing clips, including Phone/Guitar/Sit/Rest/Exercise, were sampled.

## CPU visual evidence and crop index

`tools/qa/npc4_reexport_shots.mjs` runs one Chromium at a time, 640×360 DPR1, actual `qaTier=1`/`qaTier=3`, software ANGLE Vulkan SwiftShader. It imports game `daynight.js`, `actorMaterial` and `installToneMapping`, uses exposure 0.92, disables fog for close-ups and freezes Idle at 0.7 s. T1 selects LITE and no MSAA; T3 selects FULL and MSAA. This controlled studio does not add runtime role tint/hair morph, street lamps or game postprocessing. Head/body cameras come from the same unmodified FULL control for both sides.

136 final captures form 68 paired cases: four bases × two sides × head/body × two hours × two tiers × two variants, plus eight lineup images. 96 paired 200% crops use nearest-neighbour scaling. The before and after halves have identical camera position/quaternion/FOV. `visual-verification.json` verifies image hashes, all 68 camera pairs and every requested candidate GLB against the manifest.

| Evidence under `/work/evidence/quality/` | Index |
|---|---|
| P5–P8 front/back head: face/hair/neck, both hours/tiers | `a2gr-T{1,3}-{10,21}-P{5,6,7,8}-head-{front,back}-{baseline,candidate}.png` |
| P5–P8 front/back body/forearms/garments | `a2gr-T{1,3}-{10,21}-P{5,6,7,8}-body-{front,back}-{baseline,candidate}.png` |
| 16-actor lineup, mixed f0/f1 and front/back | `a2gr-T{1,3}-{10,21}-lineup-{baseline,candidate}.png` |
| 32 paired face/hair/neck 200% crops | `a2gr-T{1,3}-{10,21}-P{5,6,7,8}-{front,back}-face-hair-neck-200pct.png` |
| 32 paired forearm and 32 garment 200% crops | `a2gr-T{1,3}-{10,21}-P{5,6,7,8}-{front,back}-{forearms,garments}-200pct.png` |
| 12 geometric-smoothing controls, rejected | `a2gr-smoothing-P{5,7,8}-{front,back}-{baseline,candidate}.png` |
| 12 normal-map on/off controls, not acceptance pairs | `a2gr-normal-control-P{5,7,8}-{front,back}-{on,off}.png` |

Exact crop rectangles/order/hashes: `a2gr/crops.json` (before left, candidate right). Final cameras/renderer/source requests: `visual-index.json`. The first capture run and its favicon 404 were retained as `visual-initial-index.json`. The final run has zero page/console errors, five `net::ERR_ABORTED` notifications and two HTTP 404s from an unrelated Le Chan preload triggered by importing game lighting/assets (`/tools/qa/assets_lite/lechan.glb` and `/tools/qa/assets/lechan.glb`). All 36 NPC4 GLB responses are hash-recorded; every cancelled NPC URL also has a completed response and rendered capture. The harness keeps cancellations separate and refuses an unresolved one. The HTTP failures remain explicit in `errors`; the studio exits 1. These are not reported as a clean-request pass. `visual-verification.json` retains the final camera/hash checks and errors.

Image inspection fails acceptance: P5 lite missing-triangle holes are greatly reduced but its crown still has short angular highlights; P7 bun/crown has broad bright/dark planes; P8 nose/mouth are present but cheeks/neck remain sharply patched; garment dark runs and small seam speckles persist. The FULL controls already show related artifacts. Normal-map-off controls retain broad facets, so removing that texture is not demonstrated as a cure. Smoothed normals and 100% fewer normal-split counts do not imply an artifact-free image. No numerical CSS-pixel wedge-size success is claimed. Real GPU/A22G acceptance remains open.

Game functional smoke uses `/opt/box/game-shot.mjs`, not a custom title-screen shortcut. Before: `shots/a2gr-before/summary.json`. Candidate after: `shots/a2gr-after/summary.json`. The after run temporarily stages the 24 LITE files and restores the exact original local files in `finally`; backup/restoration hashes are in `local-asset-backup.json` / `local-assets-restored.json`. Both runs entered gameplay with zero page errors, zero failed JS/GLB requests and no final GLB fetch failures. The after run recorded two unrelated bicycle-bell audio 404s. These game views are smoke checks, not camera-matched visual comparisons. CPU timings are never used as performance evidence.

## Tests

Eight new synthetic A2GR tests cover corner UV alignment/aliases, true surface barycentrics, source-detail insertion without holes, four-influence normalization, 60-degree normal fans, tangent orthogonality, rig-name remapping, strict acceptance boundaries and real meshopt refined-mesh round trip. No heavy fixture is committed. Together with A2G: **19 pass, 0 fail, 0 skip**, with supplied encoder (`tests-focused.log`). Missing GLTFPACK_MODULE gets an explicit ENV skip for the one encoder-dependent A2GR test only.

Selector command: `GLTFPACK_MODULE=… node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run`. The final run exited 1 with **204 pass, 1 fail, 14 skip across 21 files** (`TEST_SELECT pass=204 fail=1 files=21 ms=166416 skip=14`); raw log: `test-select-final.log`. The sole failure is `E10 every pinned Git, host or box input declares its environment contract`. A detached checkout of **exact base 2a08700**, after checkout completion, reproduces the same 11 external-input names: e3c1_contract, e3c1_strips, gfx_street_data, gfx_xb8a_shaderpin and v2 g15d_transit/g2d_host/g4b_data/g5a_data/g5b_integration/g5d_acceptance/g7_rules. `e10-base.log` and `e10-current.log` preserve identical missing-input lists. It is not fixed or waived by this change. Selected-suite acceptance therefore remains failed even though the new tests pass.

## Output package and remaining work

`/work/evidence/out-assets/` contains exactly **48 `.glb.gz` files** under `assets/` and `assets_lite/`. Decompressed bytes total **63,117,376 B**; gzip bytes total **49,216,013 B**. Manifest SHA-256: `22a9f32ba5a24691f94b9cb7c4a44fdcd93ce39eb6bab426a79cf7675be993a3`. Hashes/bytes are for decompressed GLBs, with gzip hashes in `a2gr/determinism.json`. All 48 require EXT_meshopt_compression and are marked `accepted:false`; LITE entries explicitly say “rejected diagnostic”. `NO_GO.txt` prohibits host repin. No unchanged A2G mesh is substituted as an A2GR fix.

`a2gr/final-audit.json` independently verifies every decompressed output hash/byte count against the manifest, exact repeat gzip bytes, all 136 capture and 96 crop hashes, 480 skin sample rows and the six changed Git paths. Heavy outputs remain outside Git.

Required work is still open: a head/neck/chart topology redesign that leaves room for clothing at 1850±5% triangles, a source-detail/normal/texture combination that removes the visible patches, and ≤1% full→lite animated p95 without losing the face. Region reductions tested here do not achieve this; blindly increasing garment error or accepting an oversized lite mesh would violate the task. The current tool can inspect P1–P4 through its exported `reexportAll(...,{bases:[1,2,3,4]})` once their sources are supplied, but they were not processed or certified in this P5–P8 package.

STATUS: NO-GO: LITE protected-head triangle/byte/full→lite skin gates, CPU crown/face/garment visual gate and the inherited selected E10 test remain failed.
