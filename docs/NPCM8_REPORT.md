# NPCM8F report

Verdict: **NO-GO**. All twelve named bodies are strict-valid and pinned `ready`; the pack, NPCM_FILES, local storage commit/bundle and ASSETS_SHA repin are complete. A required unchanged registry test rejects the required ready registry. Cô Nụ’s L1 CPU preview also retains a conspicuous face band and apron artifacts; its visual cap acceptance remains unresolved. NPCM9 must remain blocked by this report.

## Blocking contract conflict

`tests/npcm/registry.test.mjs:348` asserts `assert.deepEqual(committed, bodies)`, where `bodies = B.build({choices, rigged})` always creates twelve pending exports. NPCM8/NPCM8F requires the committed registry to contain twelve ready bodies produced by `bodies.mjs pin`. These states cannot compare equal. The unchanged test passes on the pinned base and fails on the candidate; this is **not base/env**. Both registry.test.mjs and bodies.mjs are read-only in this job. No assertion, registry builder, required pin or gate was bypassed. Resolving the lifecycle snapshot requires a write outside this job’s WRITE_SET.

| Command / evidence stem | Exit | Result |
| --- | --- | --- |
| A4-base-registry | 0 | 1 pass / 0 fail on pinned base |
| A4-candidate-registry | 1 | 0 pass / 1 fail with required ready pins |
| A2-accepted-files | 0 | 24 pass / 0 fail / 0 skip; changed ingest/export tests |
| A2-npcm-verified | 1 | 88 pass / 1 fail / 0 skip; only the registry lifecycle snapshot fails |

## Source, inputs and safety

Pinned BASE: `752e14069f56253ddadd07a38bc4767e61dbbaac`. Code branch: `mac/NPCM8F`. Every base/diff comparison uses this SHA; the stale local noibo ref was never a diff target. Evidence E: `/Users/macstudio/hp-world-work/jobs-out/NPCM8F`. Native arm64, Blender 5.2.3, gltfpack 1.3, offline preinstalled tools. Body work and owner renders use Cycles CPU, eight render samples; no rendering/performance claim is made for a browser or GPU. No fetch from the network, package installation, new external generation/spend, push, deploy, release or child agent.

The dispatch checkout lacked NPCM8’s four files and the named branch.bundle was absent. The local `mac/NPCM8` commit `91302c58f12643c93f7ae92f3683861fdd6718b0` was already present. Only its four authorized ingest/test/fixture/report files were restored. A0-preconditions.json records their hashes and the actual old NO-GO report before this rewrite. No network or synthesized dependency marker was used. ingest-release/source.json records the pre-commit HEAD while the candidate source was in the working tree; final delivered source hashes and the code commit are recorded in final-handoff.json after the report commit.

| Archive | SHA-256 | Regular entries |
| --- | --- | --- |
| NPCM8-in.tar | 2d8e031c6d4655e80b6682836b2b952489b6058ceba743b318411288a62c7db2 | 21 |
| NPCM8-in-a.tar | caad2f077cba5776c4907d7f3969450dc86e3bdfef3558d64e5c2c6c8346dfdd | 6 |
| NPCM8-in-b.tar | 9d311a84acfc5b9e2b685473436544010c92787dbf33cd5ec464eea39a18bc14 | 6 |

All checksums match. Extraction rejected absolute paths, parent traversal, links and non-regular entries; no GLB entered the code worktree. Packet check.mjs tools/inputs/requires all exit 0. All 32 MANIFEST entries match. All twelve rig SHA values equal the packet and registry pins; every source has 24 canonical joints, base+normal maps, <=4 influences and normalized weights. The source gate/bind receipts are in ingest-release/input-gates.json.

| Body / row | Class | Height / crown m | Input rig SHA-256 |
| --- | --- | --- | --- |
| guide / n01 | f_y | 1.60 / 1.600000143 | be66f40900e7e5fa2b4b0558b02b76574135a87bc101575e2e4cb70f4225c153 |
| thao_hoa / n02 | f_y | 1.57 / 1.570000172 | 08419ef042fa1067bd20a0a43faaacded499b40e5e33177c93d48ee220d36b1e |
| coba / n05 | f_me | 1.55 / 1.549999952 | c613e7269d5cf118a1f5f985f5d96dfe3ca6de5fdeca84780690ab575279a60e |
| tour_minh / n08 | m_y | 1.72 / 1.720000029 | 1e55a72ed186f0d48149a64a935e18976a351ffb3fba407fbfafa1f4a8f871b4 |
| tour_nu / n09 | f_y | 1.56 / 1.559999704 | 801cea1e6c4896c6b2b8c2fa4b0f25240255e813f7b7c5964349844961a44cf0 |
| tour_hong / n12 | f_y | 1.62 / 1.620000124 | 20a614e1cec545ee4df9fa797cd1d77fbb741102a8702d9f6c653b5460b51341 |
| dieu_bt / n14 | f_y | 1.60 / 1.600000024 | 71a555b09356aa11103d2ba2d13de25f74ed9acdcf9ca9166dc53c4f431698a2 |
| loc_ho / n22 | m_e | 1.67 / 1.669999957 | a26b126a730351e9f5c9a4cebba5ede8116580dea7e564c7378aa9b9c7191d8e |
| captain / n37 | m_e | 1.70 / 1.699999928 | d6be63fb06ef2d9caa9bab98710233603734b3c2f83019928f417a6cc803f294 |
| tour_lam / n44 | m_e | 1.69 / 1.690000057 | 9ba9b341a6a745e86caa35ec45f41ab717f29679fea4a382d0116595be61130d |
| hue_nhanghi / n46 | f_y | 1.59 / 1.590000033 | ebb9a31190d22641b58fc7bafaad49b50d00b432be713c06fdde10d598ca814c |
| sau_bien3 / n51 | m_e | 1.72 / 1.720000029 | 818a9a0336fa48e5e26f92f6ccc4f76a31672a05894725c0fdeee74941b385f5 |

## UV weld and regression

The second 6000-level chart weld uses split_nonmanifold=False. Position-only remove_doubles can identify two distinct faces as one face after collapsing split source components, deleting three UV corners. The helper now excludes merges which would collapse a face or identify two faces, then welds all remaining safe pairs. The existing face-corner UV multiset assertion remains in force on every UV layer. Hero 12000 collapse also keeps discontinuous source UV charts separate; the 6000 geometry remains connected to avoid cracks.

| Real reproducer | Unsafe corners before / after | Duplicate mapped faces | Safe protected vertices | Safe UV multiset |
| --- | --- | --- | --- | --- |
| guide | 17622 / 17619 | 1 | 5 | True |
| thao_hoa | 17811 / 17808 | 1 | 4 | True |

The committed small weld-corners.json + weld-corners.py reproduces coincident faces, a short edge, two UV layers and a deform layer. It fails on pinned BASE with the original UV assertion and passes after the fix. The bleed fixture fails first with an actual cream-contaminated dark texel; the cap fixture rejects oversized T2 and L1 bytes at the original limits. A2-base-regressions-final.log contains both intended base failures, with no timeout/skip/setup failure.

## Byte caps and image checks

validate.mjs is byte-identical to BASE (see caps-unchanged.txt and paired caps-unchanged-grep.txt). T2 retains exactly 512² base and normal textures: normal components use 6-bit quantization with uniformly spaced PNG8 byte codes with measured decoded angular error <=1.8° max / <=1.5° p99; deterministic lossless deflate strategy selection saves another 20–30 KB. T2 geometry uses -vp 11 / -vn 6. Base JPEG quality is 94. L1 uses a global 1400 decimation target under the unchanged 1500 triangle / 24000-byte caps and -vp 10 / -vn 6. L0 keeps its original quantization. No body-specific cap or higher limit was introduced.

| Body / LOD | Previous bytes | Final bytes | Unchanged cap |
| --- | --- | --- | --- |
| coba / hero_t2 | 900936 | 837292 | 838860 |
| loc_ho / hero_t2 | 900768 | 826420 | 838860 |
| hue_nhanghi / hero_t2 | 892380 | 826064 | 838860 |
| tour_nu / l1 | 24440 | 23100 | 24000 |

| Body | T2 normal max / p99 angle ° | Hero-lite source UV face repairs |
| --- | --- | --- |
| guide | 1.469012 / 1.204974 | 36 |
| thao_hoa | 1.468809 / 1.214076 | 21 |
| coba | 1.510684 / 1.220001 | 24 |
| tour_minh | 1.504424 / 1.203328 | 38 |
| tour_nu | 1.460840 / 1.227624 | 84 |
| tour_hong | 1.488435 / 1.227665 | 21 |
| dieu_bt | 1.450360 / 1.203448 | 79 |
| loc_ho | 1.496868 / 1.216499 | 17 |
| captain | 1.465876 / 1.206302 | 6 |
| tour_lam | 1.484395 / 1.203448 | 14 |
| hue_nhanghi | 1.471629 / 1.205747 | 169 |
| sau_bien3 | 1.444951 / 1.202325 | 72 |

The owner cap_comparison.png has old/new T2 for rows 5/22/46 and old/new L1 for row 9. Numerical silhouettes and RGB differences are in cap-visual-metrics.json. The T2 pairs have similar appearance in these CPU views. Cô Nụ L1 has a prominent face band and apron artifacts, including differences from its older L1 preview. The byte gate passes, but the requirement to reduce L1 without visible damage is not approved; TASK 2 visual acceptance remains FAIL/unresolved. No safe final-art claim is inferred from numerical similarity. The extra hero-lite UV correction is separate from the weld: only derived coarse corner UVs on source-dark garment interiors are mapped to a nearby original source-face patch, using outward source rays and a nearest fallback. Positions, normals, weights and joints stay unchanged; all source UVs stay unchanged. Every patch and its luminance bound is recorded in the body manifest, with a 5% face ceiling. No correction in variants.json changes.

## Texture downscale and remaining art limits

Source UV charts are rasterized independently. Each chart extends its own colour four source texels into empty space. The linear box filter weights only the selected chart (premultiplied colour / coverage); four destination texels protect sampling beyond the chart. The gate measures decoded JPEG pixels against the same island’s source footprint, including source padding. A pixel is source-dark only when that footprint’s maximum linear Rec.709 luminance is <=0.15. The maximum outlier exceeds the brightest source footprint pixel; p99.9 delta compares with its mean.

Final calibration uses the nine already-clean bodies, excluding the three reviewed bodies. Their measured maxima are 0.028907631946355095 for the maximum outlier and 0.017539591554449674 for p99.9 delta. Fixed gates are **0.04 / 0.02** for every body and every hero base. Calibration v1/v2 and final data remain separate; final thresholds were not changed to accept a failure.

| Body | 1024 max / p99.9 | 512 max / p99.9 | Dark pixels 1024 / 512 |
| --- | --- | --- | --- |
| guide | 0.02890763 / 0.01231100 | 0.02040035 / 0.01394739 | 304000 / 83243 |
| thao_hoa | 0.01626776 / 0.00961509 | 0.01708710 / 0.00967267 | 359045 / 98464 |
| coba | 0.02113425 / 0.01156782 | 0.01992597 / 0.01172820 | 413544 / 111681 |
| tour_minh | 0.01557074 / 0.01242305 | 0.01636788 / 0.01238067 | 373098 / 96755 |
| tour_nu | 0.02018203 / 0.01067378 | 0.01695645 / 0.01193719 | 419374 / 114077 |
| tour_hong | 0.01116297 / 0.00512131 | 0.00674859 / 0.00549304 | 366325 / 98878 |
| dieu_bt | 0.01852057 / 0.00859409 | 0.01802387 / 0.00988261 | 376286 / 101447 |
| loc_ho | 0.02291282 / 0.01243149 | 0.02009649 / 0.01250141 | 417038 / 108527 |
| captain | 0.00994324 / 0.00690348 | 0.00734396 / 0.00399086 | 237691 / 62711 |
| tour_lam | 0.01565425 / 0.01036301 | 0.01364528 / 0.01084364 | 527738 / 136362 |
| hue_nhanghi | 0.02883010 / 0.01753959 | 0.02296050 / 0.01735808 | 369800 / 86094 |
| sau_bien3 | 0.01698713 / 0.00880255 | 0.01090554 / 0.00894392 | 503940 / 132943 |

Both 512 bases (hero_t2 and hero_lite) are measured. All 36 decoded base receipts pass. The image-only source gate does not certify all geometry/UV artifacts: the diagnostic 4096 texture on a decimated mesh retained some marks, proving a separate UV projection problem. The 12000 seam fix removes the reviewed T3 ROI bright outliers; residual 6000 UV marks remain visible and are disclosed below. TASK 3’s downscale implementation and numeric gate pass, while full coarse-LOD visual acceptance remains unresolved. There is no whole-LOD art approval.

| Body / LOD | Bright ROI pixels before / final | Missing interior alpha final |
| --- | --- | --- |
| tour_hong / hero_t3 | 43 / 0 | 0 |
| tour_hong / hero_t2 | 33 / 0 | 0 |
| tour_hong / hero_lite | 113 / 23 | 0 |
| dieu_bt / hero_t3 | 162 / 0 | 0 |
| dieu_bt / hero_t2 | 162 / 10 | 0 |
| dieu_bt / hero_lite | 51 / 51 | 0 |
| tour_lam / hero_t3 | 6 / 0 | 0 |
| tour_lam / hero_t2 | 5 / 0 | 0 |
| tour_lam / hero_lite | 17 / 17 | 0 |

![Source / hero_t3 / hero_t2 / hero_lite for rows 12, 14, 44](/Users/macstudio/hp-world-work/jobs-out/NPCM8F/bleed_comparison.png)

## Final body measurements

All rows below are final strict-valid shipping descriptors. GPU MiB denotes complete RGBA8 texture mip allocation, not a measured GPU/performance result. L0/L1 use their separately listed tiles. Full hashes and validator geometry/bind/bounds metrics are in measurements.json.

| Body | LOD | Tris | Bytes | Textures | GPU MiB |
| --- | --- | --- | --- | --- | --- |
| guide | hero_lite | 5874 | 265212 | base 512×512 jpeg | 1.333332 |
| guide | hero_t2 | 11999 | 759152 | base 512×512 jpeg, normal 512×512 png | 2.666664 |
| guide | hero_t3 | 11999 | 878248 | base 1024×1024 jpeg, normal 256×256 png | 5.666664 |
| guide | l0 | 5874 | 63648 | none | 0.000000 |
| guide | l1 | 1269 | 23676 | none | 0.000000 |
| guide | tile128 | — | 9262 | tile 128×128 jpeg | 0.083332 |
| guide | tile256 | — | 27325 | tile 256×256 jpeg | 0.333332 |
| thao_hoa | hero_lite | 5937 | 256148 | base 512×512 jpeg | 1.333332 |
| thao_hoa | hero_t2 | 11999 | 747268 | base 512×512 jpeg, normal 512×512 png | 2.666664 |
| thao_hoa | hero_t3 | 11999 | 833756 | base 1024×1024 jpeg, normal 256×256 png | 5.666664 |
| thao_hoa | l0 | 5937 | 58608 | none | 0.000000 |
| thao_hoa | l1 | 1336 | 19388 | none | 0.000000 |
| thao_hoa | tile128 | — | 7767 | tile 128×128 jpeg | 0.083332 |
| thao_hoa | tile256 | — | 24277 | tile 256×256 jpeg | 0.333332 |
| coba | hero_lite | 5934 | 277876 | base 512×512 jpeg | 1.333332 |
| coba | hero_t2 | 11999 | 837292 | base 512×512 jpeg, normal 512×512 png | 2.666664 |
| coba | hero_t3 | 11999 | 918016 | base 1024×1024 jpeg, normal 256×256 png | 5.666664 |
| coba | l0 | 5934 | 62548 | none | 0.000000 |
| coba | l1 | 1333 | 20516 | none | 0.000000 |
| coba | tile128 | — | 9130 | tile 128×128 jpeg | 0.083332 |
| coba | tile256 | — | 26543 | tile 256×256 jpeg | 0.333332 |
| tour_minh | hero_lite | 5997 | 242196 | base 512×512 jpeg | 1.333332 |
| tour_minh | hero_t2 | 11999 | 687220 | base 512×512 jpeg, normal 512×512 png | 2.666664 |
| tour_minh | hero_t3 | 11999 | 810808 | base 1024×1024 jpeg, normal 256×256 png | 5.666664 |
| tour_minh | l0 | 5997 | 58928 | none | 0.000000 |
| tour_minh | l1 | 1395 | 21256 | none | 0.000000 |
| tour_minh | tile128 | — | 8890 | tile 128×128 jpeg | 0.083332 |
| tour_minh | tile256 | — | 27541 | tile 256×256 jpeg | 0.333332 |
| tour_nu | hero_lite | 5913 | 281684 | base 512×512 jpeg | 1.333332 |
| tour_nu | hero_t2 | 11999 | 780056 | base 512×512 jpeg, normal 512×512 png | 2.666664 |
| tour_nu | hero_t3 | 11999 | 875968 | base 1024×1024 jpeg, normal 256×256 png | 5.666664 |
| tour_nu | l0 | 5913 | 66424 | none | 0.000000 |
| tour_nu | l1 | 1313 | 23100 | none | 0.000000 |
| tour_nu | tile128 | — | 9479 | tile 128×128 jpeg | 0.083332 |
| tour_nu | tile256 | — | 25074 | tile 256×256 jpeg | 0.333332 |
| tour_hong | hero_lite | 5999 | 232188 | base 512×512 jpeg | 1.333332 |
| tour_hong | hero_t2 | 11999 | 689868 | base 512×512 jpeg, normal 512×512 png | 2.666664 |
| tour_hong | hero_t3 | 11999 | 745360 | base 1024×1024 jpeg, normal 256×256 png | 5.666664 |
| tour_hong | l0 | 5999 | 58012 | none | 0.000000 |
| tour_hong | l1 | 1399 | 20876 | none | 0.000000 |
| tour_hong | tile128 | — | 8031 | tile 128×128 jpeg | 0.083332 |
| tour_hong | tile256 | — | 18660 | tile 256×256 jpeg | 0.333332 |
| dieu_bt | hero_lite | 5953 | 252660 | base 512×512 jpeg | 1.333332 |
| dieu_bt | hero_t2 | 11999 | 669384 | base 512×512 jpeg, normal 512×512 png | 2.666664 |
| dieu_bt | hero_t3 | 11999 | 792036 | base 1024×1024 jpeg, normal 256×256 png | 5.666664 |
| dieu_bt | l0 | 5953 | 57776 | none | 0.000000 |
| dieu_bt | l1 | 1353 | 20928 | none | 0.000000 |
| dieu_bt | tile128 | — | 8307 | tile 128×128 jpeg | 0.083332 |
| dieu_bt | tile256 | — | 22702 | tile 256×256 jpeg | 0.333332 |
| loc_ho | hero_lite | 5984 | 246048 | base 512×512 jpeg | 1.333332 |
| loc_ho | hero_t2 | 11999 | 826420 | base 512×512 jpeg, normal 512×512 png | 2.666664 |
| loc_ho | hero_t3 | 11999 | 919160 | base 1024×1024 jpeg, normal 256×256 png | 5.666664 |
| loc_ho | l0 | 5984 | 55020 | none | 0.000000 |
| loc_ho | l1 | 1383 | 19036 | none | 0.000000 |
| loc_ho | tile128 | — | 8678 | tile 128×128 jpeg | 0.083332 |
| loc_ho | tile256 | — | 27187 | tile 256×256 jpeg | 0.333332 |
| captain | hero_lite | 5997 | 229604 | base 512×512 jpeg | 1.333332 |
| captain | hero_t2 | 11999 | 677916 | base 512×512 jpeg, normal 512×512 png | 2.666664 |
| captain | hero_t3 | 11999 | 771148 | base 1024×1024 jpeg, normal 256×256 png | 5.666664 |
| captain | l0 | 5997 | 58200 | none | 0.000000 |
| captain | l1 | 1395 | 20916 | none | 0.000000 |
| captain | tile128 | — | 7805 | tile 128×128 jpeg | 0.083332 |
| captain | tile256 | — | 21384 | tile 256×256 jpeg | 0.333332 |
| tour_lam | hero_lite | 5998 | 217632 | base 512×512 jpeg | 1.333332 |
| tour_lam | hero_t2 | 11999 | 644784 | base 512×512 jpeg, normal 512×512 png | 2.666664 |
| tour_lam | hero_t3 | 11999 | 743148 | base 1024×1024 jpeg, normal 256×256 png | 5.666664 |
| tour_lam | l0 | 5998 | 60256 | none | 0.000000 |
| tour_lam | l1 | 1399 | 22020 | none | 0.000000 |
| tour_lam | tile128 | — | 7425 | tile 128×128 jpeg | 0.083332 |
| tour_lam | tile256 | — | 20492 | tile 256×256 jpeg | 0.333332 |
| hue_nhanghi | hero_lite | 5993 | 301368 | base 512×512 jpeg | 1.333332 |
| hue_nhanghi | hero_t2 | 11999 | 826064 | base 512×512 jpeg, normal 512×512 png | 2.666664 |
| hue_nhanghi | hero_t3 | 11999 | 985784 | base 1024×1024 jpeg, normal 256×256 png | 5.666664 |
| hue_nhanghi | l0 | 5993 | 62044 | none | 0.000000 |
| hue_nhanghi | l1 | 1391 | 22888 | none | 0.000000 |
| hue_nhanghi | tile128 | — | 10226 | tile 128×128 jpeg | 0.083332 |
| hue_nhanghi | tile256 | — | 32106 | tile 256×256 jpeg | 0.333332 |
| sau_bien3 | hero_lite | 5998 | 238132 | base 512×512 jpeg | 1.333332 |
| sau_bien3 | hero_t2 | 11999 | 707280 | base 512×512 jpeg, normal 512×512 png | 2.666664 |
| sau_bien3 | hero_t3 | 11999 | 806976 | base 1024×1024 jpeg, normal 256×256 png | 5.666664 |
| sau_bien3 | l0 | 5998 | 60312 | none | 0.000000 |
| sau_bien3 | l1 | 1399 | 21932 | none | 0.000000 |
| sau_bien3 | tile128 | — | 10233 | tile 128×128 jpeg | 0.083332 |
| sau_bien3 | tile256 | — | 29134 | tile 256×256 jpeg | 0.333332 |

## Cream correction and Cô Nụ audit

| Body | Region | dE2000 before / after | Corrected source SHA-256 |
| --- | --- | --- | --- |
| tour_hong | shirt | 7.820204461 / 0.030246488 | 9025fcdc4a9c15e3092e35e755d92c66fbab79e5b8489e61c9bd718da2513dd9 |
| tour_nu | bib_apron | 10.819206528 / 0.121465259 | b068ec37d19c185431e037bf0dd13ac3bc4ae487d583102b5815ad71f57c3001 |

NPCM5’s tools were run unchanged, then the image-only splice was verified. All expected record fields match variants.json exactly; joints, bind receipt and original BIN prefix are unchanged. Exactly tour_hong and tour_nu have albedoCorrection and source overrides.

Cô Nụ concept median Lab: [76.9734502666736, 3.2061554911952395, 13.775615985864388]. Shadow means Lab L < concept L − 10 = 66.9734502666736. A median is classified as shadow-biased only if the lit median rises by >2 L units. Both full and lit masks were measured; neither median is shadow-biased.

| Measurement | Median Lab | dE2000 | Shadow share | Lit median / dE2000 |
| --- | --- | --- | --- | --- |
| source | [92.56734358197252, 1.0623262263181887, 16.67593129628948] | 10.819206528 | 0.920203% | [92.5884482550603, 1.0623262263181887, 16.67593129628948] / 10.831392305 |
| corrected | [76.9087766855061, 3.1998595990541667, 13.59781678370593] | 0.121465259 | 1.265904% | [76.9087766855061, 3.1998595990541667, 13.59781678370593] / 0.121465259 |
| renderedCorrected | [78.29838489188725, 3.3486377732627193, 14.138099065789223] | 0.974198715 | 0.390041% | [78.31836743627201, 3.344368628316108, 14.138504198897417] / 0.987211295 |

The accepted correction stays unchanged with dE2000After 0.12146525852528786 <=3. variants.json remains byte-identical to BASE; no variant change is requested.

## Pin, pack, budgets and storage

The final complete run is ingest-release (A3-ingest-release.log/exit). It launches at most three body builds and drains all twelve before refusing a failed aggregate. Twelve independent strict validations pass. Only bodies.mjs pin writes the registry; bodies.mjs check reports named=12, extras=2, ready=12. The npcm-assets/1 manifest includes four unchanged nine-clip P4 packs with donor rest, selected pages, geometry accounting and exactly two correction records. K1 is n01/n02/n05/n08/n09.

| Tier | First bytes / cap | Resident bytes / cap | Hero bytes / cap |
| --- | --- | --- | --- |
| 0 | 380820 / 2097152 | 3772720 / 16777216 | 0 / 0 |
| 1 | 839756 / 2097152 | 12104520 / 33554432 | 1398100 / 4194304 |
| 2 | 825400 / 4194304 | 35957688 / 67108864 | 5592400 / 8388608 |
| 3 | 839756 / 4194304 | 59157820 / 100663296 | 23767712 / 25165824 |

CURRENT_PIN = tip = `0120be106238e95d8db230ce960061a1defa15ec`. New local branch `npcm8/storage`, one new commit `89b1f8c528c54688f85b9a2a654a0babceec4c51`. Its parent is the recorded tip. Author/committer npcm8 <npcm8@localhost>, fixed date 2026-11-12T12:00:00+07:00. `refs/heads/assets-storage` remains at the original tip. Earlier owned local candidates were amended after verifying recorded branch/head/parent/clean ownership; the final bundle contains the final single commit.

Storage: 98 full files, 196 full+lite entries, 45704988 bytes. Only assets/npcm/** and assets_lite/npcm/** changed. Lite twins are byte-identical, with hero_t2/hero_t3 twins using hero_lite. Closed inventory, sizes, SHA-256, blob equality and unlisted-file/drift checks pass. All 2798 pre-existing non-NPCM tree entries remain identical; all 100 pre-existing GLB URL full/lite pairs retain blob IDs.

Bundle: `/Users/macstudio/hp-world-work/jobs-out/NPCM8F/storage.bundle`, SHA-256 `3c95a9b1147afd677197aa9aebc09b52059cf692ed4868e0dc409c6421384302`. Inventory and receipt: storage.json, blob-identity.json, final-invariants.json. js/assets.js changes only NPCM_FILES (70 scanner-visible full GLB URLs) and ASSETS_SHA. check_assets is red at the original pin after declaring NPCM_FILES (exit 1, 70 missing/error entries), and green at the final pin (exit 0). js/assetsizes.js is generated only by gen_assetsizes.mjs: ASSET_MB full 916 → 944, lite/mobile 285 → 300. This text change applies while the NPCM runtime flag is off.

Fresh tour_hong rebuild matches all 7 files plus manifest byte for byte (A3-rebuild-equality-final.json). CPU render receipts cover all 48 views.

## Owner sheets and start-zone L1

owner_sheet.png: twelve hero_t3/L1 front pairs, then Hồng/Nụ before/after. Numeric labels are row IDs; columns 1=hero_t3, 2=L1, 3=before, 4=after. start_zone_L1.png explicitly pairs n01, n02, n05, n08, n09, in that order, for the T0–T3 starting zone. These are CPU previews, with the actual L1 tile applied. Owner review and NPCM9 runtime approval remain open.

![Five start-zone hero_t3 / L1 front pairs](/Users/macstudio/hp-world-work/jobs-out/NPCM8F/start_zone_L1.png)

![All twelve owner pairs and accepted corrections](/Users/macstudio/hp-world-work/jobs-out/NPCM8F/owner_sheet.png)

![Old / new cap-sensitive outputs](/Users/macstudio/hp-world-work/jobs-out/NPCM8F/cap_comparison.png)

## A4 selected tests

Pinned-base selection is full=false: 613/1548 files. The exact required --base <pinned SHA> --run --no-cache command was started and stopped only after an unchanged Linux /proc watchdog failed all three tests and kept its event loop/child alive. Matching candidate/base 15-second probes reproduce the same three named failures and hang. Ownership-checked cleanup is recorded. The public trusted selector runTests/loadSerial functions run the original remaining 612 selected files, with unchanged group concurrency and a 120-second file bound. One superseded recovery selected an additional 17 dependency files; it was stopped before the final stable run. The final source selection and separate base/env file are recorded in A4-stable-files.json. No full suite was run.

```text
TEST_SELECT pass=6473 fail=49 files=612 ms=5330249 skip=19
```

Focused run of the six required NPCM files from that same selection (A4-core.log):

```text
TEST_SELECT pass=88 fail=1 files=6 ms=2686
```
Only tests/npcm/registry.test.mjs fails in this focused run. It does not replace the broader selected run.

Failed files from that literal run:

- server/test/i1a_economy.test.js
- server/test/i1e_internal.test.js
- server/test/nx140_gateway_seq_fuzz.test.js
- tests/a10_lm_night.test.mjs
- tests/cityx_traffic_data.test.mjs
- tests/e3b_buildings.test.mjs
- tests/gfx_xb2c_health_world_t1.test.mjs
- tests/gfx_xb2c_health_world_t3.test.mjs
- tests/gfx_xb5bsl_slices.test.mjs
- tests/i18n/nx131_js_scan.test.mjs
- tests/npcm/registry.test.mjs
- tests/nx20_hermetic_inputs.test.mjs
- tests/nx78_cityx_fixture_isolation.test.mjs
- tests/nx86_mackit_negative_fixture.test.mjs
- tests/pages/build_pages.test.mjs
- tests/pages/glb_parts.test.mjs
- tests/pages/nx83_release_fixture_lifetime.test.mjs
- tests/v2/g16a_ingestion.test.mjs
- tests/v2/g17b_cups_tab_dom.test.mjs
- tests/v2/i1e_activation.test.mjs
- tests/v2/nx07_migration_scope.test.mjs
- tests/v2/nx46_so_release_metadata.test.mjs
- tests/v2/nx75_migration_fixture_lifetime.test.mjs
- tests/v2/nx76_phone_fixture_ownership.test.mjs
- tests/world1_ridge_dragons.test.mjs

Known matching base/env evidence includes the /proc watchdog, native floating-point legacy hashes in a10_lm_night/cityx_traffic_data, and missing audit/herokit_keep_v1.json in e3b_buildings. A4-base-comparison-final.json limits base/env labels to named matched failures. Further paired observations include G16a’s unchanged art.json regeneration assertion and the first two NX07 Linux-only supervisor errors, and the unchanged NX131 JS inventory baseline assertion at line 238. I1e reproduces the same detached-grandchild failure and held-open mocks on both revisions; its separate ownership audits retain the cleanup. The selected G17b SVG bounds/CSS snapshot failure does not reproduce in isolation: BASE and candidate each pass 96 tests. Its initial intermittent failure remains in the literal selected summary. Other selected failures remain unclassified; no matching-base claim is made for them. The one owned E10 census failure from the newly added temporary-Git test was fixed by asserting its fixture Git inputs through the existing env_gate helper; the actual E10 contract passes. Its broader NX20 run retains a matching native-float g5b failure. No inherited test assertion or fixture was changed. The registry ready/pending conflict is a candidate-only failure and is the decisive NO-GO.

## A5, allowlists and Pages follow-up

All 7 Provides regexes and their content/scanner/budget behaviors are present. The original packet A5 checker reports only the eight new export/build/fixture paths outside the old NPCM8 WRITE_SET; NPCM8F explicitly authorizes these paths. The copied expanded checker adds exactly that authorized scope and fixture limits; all original Requires/Provides/brand checks are preserved. It passes. final-invariants.json verifies read-only file hashes, generated sizes, all 140 new full/lite GLB JSON brand scans, storage closure, old URL identity and immutable asset-storage tip. No binary was added to the code branch.

The unchanged Pages planner automatically appends all new GLB full/lite URLs. Its unchanged allowlist omits the three content/v2/npcm JSON files and the 56 NPCM JPG/clip-JSON full/lite paths. The exact 59 paths are in pages-follow-up-precommit.json and pages-follow-up-committed.json. A5-pages-committed-verified exits 0 and confirms the same omissions against code commit c735288da027517371a890eacd5a22a6e6cbd593, whose asset/content files are unchanged by the final report amendment. The full unchanged planner also returns 2188 other source/reference errors, retained in that evidence; no green Pages build is claimed. tools/pages_manifest.json was not edited. NPCM10 owns this distribution follow-up.

## History and lessons

NPCM8 (local commit 91302c58) ended NO-GO: six accepted bodies and six rejections, no pins/pack/storage/NPCM_FILES/repin. The original report is retained verbatim as history-NPCM8_REPORT.md, SHA-256 b9a6d2fb4fd0bab4e8ce3bc8a00035abd67dd5abfb76e6a1bb0ee37bac8eb572. It contains the original weld assertion. Its exact last line is `STATUS: NO-GO: NPCM2 export rejects six required bodies; ingest/storage incomplete; host cleanup scope audit failed`; A0 records that this differs from a bare STATUS: NO-GO line. Diagnostics from this fix round are retained in separate attempt directories; only ingest-release and the final storage.json/storage.bundle describe the delivered candidate.

## NPCM8 (2026-11-12)

Drain every owned body worker before refusing an aggregate gate. Inspect every body, retain real strict validation errors and never infer twelve-body readiness from only the complete output directories.

## NPCM8F (2026-11-13)

Never kill processes by command match without verifying cwd == job worktree. Verify ancestry from this job’s recorded launch, then verify cwd is inside this worktree or this job’s evidence directory before every signal. NPCM8’s A4-owned-fixture-cleanup.json lacked that check for 22 mock parents / 21 children. This round did not repeat that cleanup: only recorded descendants were stopped, parents were frozen to retain ancestry, and cwd/ancestry was freshly checked before every signal. A4-owned-fixture-cleanup.json, A4-stable-restart-owned-cleanup.json and the paired watchdog timeout audits preserve the exact PIDs and proofs. No process-name, command-text, port or base-SHA kill matching was used.

## Merge note

This candidate is NO-GO and does not authorize NPCM9. If an owner later accepts a corrected gate, fetch this job’s final storage.bundle into the laptop repository and CI host and fast-forward local assets-storage first (also synchronize the Mac integration copy), before merging the code/repin. This job never moved assets-storage or pushed anything.

STATUS: NO-GO: read-only registry snapshot conflicts with ready pins; Cô Nụ L1 visual defects remain
