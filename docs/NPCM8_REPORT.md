# NPCM8 report

STATUS verdict: NO-GO. The unchanged NPCM2 exporter rejects six of the twelve required bodies. No body pins, NPCM assets manifest, asset URL declaration, storage branch, storage commit, bundle or repin was produced. Six strict-valid body builds and both exact NPCM5 cream corrections are retained outside Git for diagnosis and follow-up.

## Source and scope

BASE captured before edits: `5013c60c029de58926e0dfeca14b17b6d8cbb3dd` on `mac/NPCM8`. Every base/diff target uses this pinned commit. Current asset pin and recorded local assets-storage tip are both `0120be106238e95d8db230ce960061a1defa15ec`; ancestry passes and non-NPCM storage drift is empty. No dependency marker was synthesized; trusted admission owns REQUIRES_LOG. All 22 REQUIRES/REQUIRES_NOT checks pass against BASE.

Mac Studio native arm64; Node 24.22.2; Blender 5.2.3; gltfpack 1.3. All rendering uses Cycles CPU, eight samples; no GPU lease or GPU claim. No external network, external generation, spend, push, deployment, release, credentials or child agents. The read-only NPCM2/NPCM4/NPCM5/NPCM6 tools and runtime/content outside WRITE_SET remain byte-identical to BASE. KNOWLEDGE.md remains read-only; the required lesson is below.

Written code: tools/npcm/ingest.mjs, tests/npcm/ingest.test.mjs, tests/npcm/fixtures/ingest/roster.json, this report. The tool gates all inputs before building, limits builds to three concurrent workers, drains every build before refusing the twelve-body gate, validates reused builds, delegates colour/export/pin/pack to their existing tools, and implements strict storage/hash/twin/drift checks. The downstream real pin/pack/storage path is implemented but was not reached and is not accepted as validated real-roster output.

## A0/A1 inputs

Archives are read-only MAC_ATTACH files. SHA-256, regular-file-only extraction, absolute/parent path rejection and no links pass; 33 regular files were extracted and all 32 MANIFEST.json entries match their SHA-256. The first archive attempt stopped on the system Python lacking hashlib.file_digest before any extraction; a streaming SHA-256 verifier then completed with a per-archive 180-second alarm. A0-archives.json records times and successful exits. No source GLB entered the repository.

| Archive | SHA-256 | Files | Exit |
|---|---|---:|---:|
| NPCM8-in.tar | `2d8e031c6d4655e80b6682836b2b952489b6058ceba743b318411288a62c7db2` | 21 | 0 |
| NPCM8-in-a.tar | `caad2f077cba5776c4907d7f3969450dc86e3bdfef3558d64e5c2c6c8346dfdd` | 6 | 0 |
| NPCM8-in-b.tar | `9d311a84acfc5b9e2b685473436544010c92787dbf33cd5ec464eea39a18bc14` | 6 | 0 |

All twelve input hashes equal both packet bodies.json and the registry rigSha256, including the P3b Thảo hash. Every input has 24 canonical joints, embedded base and normal maps, at most four influences, and normalized weights. Maximum observed weight-sum error is below 1.5e-7; full bind-receipt hashes are in ingest/input-gates.json.

| Body | Source SHA-256 | Bytes | Joints | Max influences | Weight error |
|---|---|---:|---:|---:|---:|
| guide | `be66f40900e7e5fa2b4b0558b02b76574135a87bc101575e2e4cb70f4225c153` | 39813640 | 24 | 4 | 1.42e-07 |
| thao_hoa | `08419ef042fa1067bd20a0a43faaacded499b40e5e33177c93d48ee220d36b1e` | 39140196 | 24 | 4 | 1.34e-07 |
| coba | `c613e7269d5cf118a1f5f985f5d96dfe3ca6de5fdeca84780690ab575279a60e` | 43766048 | 24 | 4 | 1.3e-07 |
| tour_minh | `1e55a72ed186f0d48149a64a935e18976a351ffb3fba407fbfafa1f4a8f871b4` | 40867960 | 24 | 4 | 1.32e-07 |
| tour_nu | `801cea1e6c4896c6b2b8c2fa4b0f25240255e813f7b7c5964349844961a44cf0` | 38076784 | 24 | 4 | 1.49e-07 |
| tour_hong | `20a614e1cec545ee4df9fa797cd1d77fbb741102a8702d9f6c653b5460b51341` | 34020576 | 24 | 4 | 1.34e-07 |
| dieu_bt | `71a555b09356aa11103d2ba2d13de25f74ed9acdcf9ca9166dc53c4f431698a2` | 36610972 | 24 | 4 | 1.3e-07 |
| loc_ho | `a26b126a730351e9f5c9a4cebba5ede8116580dea7e564c7378aa9b9c7191d8e` | 51177280 | 24 | 4 | 1.38e-07 |
| captain | `d6be63fb06ef2d9caa9bab98710233603734b3c2f83019928f417a6cc803f294` | 39408396 | 24 | 4 | 1.42e-07 |
| tour_lam | `9ba9b341a6a745e86caa35ec45f41ab717f29679fea4a382d0116595be61130d` | 39966592 | 24 | 4 | 1.37e-07 |
| hue_nhanghi | `ebb9a31190d22641b58fc7bafaad49b50d00b432be713c06fdde10d598ca814c` | 45960964 | 24 | 4 | 1.47e-07 |
| sau_bien3 | `818a9a0336fa48e5e26f92f6ccc4f76a31672a05894725c0fdeee74941b385f5` | 42441696 | 24 | 4 | 1.43e-07 |

## TASK 2: cream corrections

The unchanged albedo.py and albedo.mjs splice were run for tour_hong and tour_nu only. Every field of each variants.json albedoCorrections record matches exactly, including corrected output SHA, mask SHA, concept SHA, colour medians and bind receipt. The tools prove identical joints/nodes/skins/bind receipt and original BIN prefix. Only the base image reference and PNG MIME, appended image bufferView and necessary buffer lengths change; all original binary bytes remain. Records and record-comparison.json are under ingest/corrections/<id>/. Byte-identical corrected delivery copies are at OUT/corrected/<id>.glb, verified in corrected-delivery.json. Repeated correction runs also reproduce the expected output SHA. No colour regeneration occurred.

| Body | Region | dE2000 before | dE2000 after / cap 3 | Corrected GLB SHA-256 |
|---|---|---:|---:|---|
| tour_hong | shirt | 7.820204461 | 0.030246488 | `9025fcdc4a9c15e3092e35e755d92c66fbab79e5b8489e61c9bd718da2513dd9` |
| tour_nu | bib_apron | 10.819206528 | 0.121465259 | `b068ec37d19c185431e037bf0dd13ac3bc4ae487d583102b5815ad71f57c3001` |

## TASK 3: twelve-body export gate

All twelve builds were attempted with at most three in parallel. The initial Promise.all implementation returned on the first rejection while remaining workers drained; the corrected implementation collects every result before refusing further stages. The bounded rerun retained all twelve outcomes in ingest/build-receipts.json. NPCM2 owns the following six failures; its files were not changed and no cap was weakened.

| Body | Result | Exact rejection |
|---|---|---|
| guide | rejected | weld altered face-corner UV multiset |
| thao_hoa | rejected | weld altered face-corner UV multiset |
| coba | rejected | BYTE_CAP hero_t2: 900936 > 838860 |
| tour_minh | strict-pass | strict validator passes |
| tour_nu | rejected | BYTE_CAP l1: 24440 > 24000 |
| tour_hong | strict-pass | strict validator passes |
| dieu_bt | strict-pass | strict validator passes |
| loc_ho | rejected | BYTE_CAP hero_t2: 900768 > 838860 |
| captain | strict-pass | strict validator passes |
| tour_lam | strict-pass | strict validator passes |
| hue_nhanghi | rejected | BYTE_CAP hero_t2: 892380 > 838860 |
| sau_bien3 | strict-pass | strict validator passes |

Guide and Thảo fail export.py:537 → feasibility/blender_common.py:215 at the second UV chart weld. Cô Ba, Chú Lộc and Huệ exceed hero_t2's 838,860-byte cap; Cô Nụ exceeds L1's 24,000-byte cap. These required deliverable failures prevent GO regardless of inherited selected-test failures. No substitute source, geometry/texture workaround or artistic change was made.

The exact validate.mjs --build command returns 0 for the six complete directories only; it excludes failed staging directories and is not evidence of twelve accepted bodies. bodies.mjs check returns named=12, extras=2, ready=0. No pin command was allowed past the aggregate gate. Pack, twelve-ready content and real T0–T3 budgets are unmeasured. No animation retarget or runtime wiring is claimed.

| Body | D4 height m | Measured source crown m | Class | Complete strict build |
|---|---:|---:|---|---|
| guide | 1.60 | 1.600307530 | f_y | no |
| thao_hoa | 1.57 | 1.569999965 | f_y | no |
| coba | 1.55 | 1.549999952 | f_me | no |
| tour_minh | 1.72 | 1.720000029 | m_y | yes |
| tour_nu | 1.56 | 1.559999704 | f_y | no |
| tour_hong | 1.62 | 1.620000124 | f_y | yes |
| dieu_bt | 1.60 | 1.600000024 | f_y | yes |
| loc_ho | 1.67 | 1.669999957 | m_e | no |
| captain | 1.70 | 1.699999928 | m_e | yes |
| tour_lam | 1.69 | 1.690000057 | m_e | yes |
| hue_nhanghi | 1.59 | 1.590000033 | f_y | no |
| sau_bien3 | 1.72 | 1.720000029 | m_e | yes |

Per body/LOD measurements follow. GPU MiB is complete RGBA8 texture mip allocation, excluding geometry and shared pages. L0/L1 reference separate tile rows. “raw” denotes an uncompressed intermediate from an aborted export; its byte count is diagnostic, not a shipping-cap claim. Rejected staged files are measured but never pinned. Missing entries have no substituted measurements. Detailed geometry bytes, bounds, bind errors, hashes and source paths are in measurements.json and the per-build validation.json files.

| Body | LOD | Tris | Bytes | Textures | Texture GPU MiB | State |
|---|---|---:|---:|---|---:|---|
| guide | hero_t3 | 11895 | 1217140 | base 1024×1024 jpeg, normal 256×256 png | 5.666664 | raw |
| guide | hero_t2 | 11895 | 1344336 | base 512×512 jpeg, normal 512×512 png | 2.666664 | raw |
| guide | hero_lite | 5874 | 552536 | base 512×512 jpeg | 1.333332 | raw |
| guide | l0 | — | — | — | — | missing |
| guide | l1 | — | — | — | — | missing |
| guide | tile256 | — | — | — | — | missing |
| guide | tile128 | — | — | — | — | missing |
| thao_hoa | hero_t3 | 11940 | 1239544 | base 1024×1024 jpeg, normal 256×256 png | 5.666664 | raw |
| thao_hoa | hero_t2 | 11940 | 1376048 | base 512×512 jpeg, normal 512×512 png | 2.666664 | raw |
| thao_hoa | hero_lite | 5937 | 558768 | base 512×512 jpeg | 1.333332 | raw |
| thao_hoa | l0 | — | — | — | — | missing |
| thao_hoa | l1 | — | — | — | — | missing |
| thao_hoa | tile256 | — | — | — | — | missing |
| thao_hoa | tile128 | — | — | — | — | missing |
| coba | hero_t3 | 11936 | 752260 | base 1024×1024 jpeg, normal 256×256 png | 5.666664 | rejected |
| coba | hero_t2 | 11936 | 900936 | base 512×512 jpeg, normal 512×512 png | 2.666664 | rejected |
| coba | hero_lite | 5934 | 249192 | base 512×512 jpeg | 1.333332 | rejected |
| coba | l0 | 5934 | 62548 | none | 0.000000 | rejected |
| coba | l1 | 1433 | 21800 | none | 0.000000 | rejected |
| coba | tile256 | — | 26543 | tile 256×256 jpeg | 0.333332 | rejected |
| coba | tile128 | — | 8867 | tile 128×128 jpeg | 0.083332 | rejected |
| tour_minh | hero_t3 | 11996 | 661956 | base 1024×1024 jpeg, normal 256×256 png | 5.666664 | strict-pass |
| tour_minh | hero_t2 | 11996 | 770992 | base 512×512 jpeg, normal 512×512 png | 2.666664 | strict-pass |
| tour_minh | hero_lite | 5997 | 219988 | base 512×512 jpeg | 1.333332 | strict-pass |
| tour_minh | l0 | 5997 | 58928 | none | 0.000000 | strict-pass |
| tour_minh | l1 | 1495 | 22216 | none | 0.000000 | strict-pass |
| tour_minh | tile256 | — | 27541 | tile 256×256 jpeg | 0.333332 | strict-pass |
| tour_minh | tile128 | — | 9661 | tile 128×128 jpeg | 0.083332 | strict-pass |
| tour_nu | hero_t3 | 11916 | 723804 | base 1024×1024 jpeg, normal 256×256 png | 5.666664 | rejected |
| tour_nu | hero_t2 | 11916 | 838336 | base 512×512 jpeg, normal 512×512 png | 2.666664 | rejected |
| tour_nu | hero_lite | 5913 | 252296 | base 512×512 jpeg | 1.333332 | rejected |
| tour_nu | l0 | 5913 | 66424 | none | 0.000000 | rejected |
| tour_nu | l1 | 1413 | 24440 | none | 0.000000 | rejected |
| tour_nu | tile256 | — | 25074 | tile 256×256 jpeg | 0.333332 | rejected |
| tour_nu | tile128 | — | 9211 | tile 128×128 jpeg | 0.083332 | rejected |
| tour_hong | hero_t3 | 11999 | 612980 | base 1024×1024 jpeg, normal 256×256 png | 5.666664 | strict-pass |
| tour_hong | hero_t2 | 11999 | 762368 | base 512×512 jpeg, normal 512×512 png | 2.666664 | strict-pass |
| tour_hong | hero_lite | 5999 | 211776 | base 512×512 jpeg | 1.333332 | strict-pass |
| tour_hong | l0 | 5999 | 58012 | none | 0.000000 | strict-pass |
| tour_hong | l1 | 1499 | 22108 | none | 0.000000 | strict-pass |
| tour_hong | tile256 | — | 18660 | tile 256×256 jpeg | 0.333332 | strict-pass |
| tour_hong | tile128 | — | 7620 | tile 128×128 jpeg | 0.083332 | strict-pass |
| dieu_bt | hero_t3 | 11962 | 645936 | base 1024×1024 jpeg, normal 256×256 png | 5.666664 | strict-pass |
| dieu_bt | hero_t2 | 11962 | 746272 | base 512×512 jpeg, normal 512×512 png | 2.666664 | strict-pass |
| dieu_bt | hero_lite | 5953 | 221792 | base 512×512 jpeg | 1.333332 | strict-pass |
| dieu_bt | l0 | 5953 | 57776 | none | 0.000000 | strict-pass |
| dieu_bt | l1 | 1453 | 22008 | none | 0.000000 | strict-pass |
| dieu_bt | tile256 | — | 22702 | tile 256×256 jpeg | 0.333332 | strict-pass |
| dieu_bt | tile128 | — | 8054 | tile 128×128 jpeg | 0.083332 | strict-pass |
| loc_ho | hero_t3 | 11985 | 761792 | base 1024×1024 jpeg, normal 256×256 png | 5.666664 | rejected |
| loc_ho | hero_t2 | 11985 | 900768 | base 512×512 jpeg, normal 512×512 png | 2.666664 | rejected |
| loc_ho | hero_lite | 5984 | 231364 | base 512×512 jpeg | 1.333332 | rejected |
| loc_ho | l0 | 5984 | 55020 | none | 0.000000 | rejected |
| loc_ho | l1 | 1483 | 20176 | none | 0.000000 | rejected |
| loc_ho | tile256 | — | 27187 | tile 256×256 jpeg | 0.333332 | rejected |
| loc_ho | tile128 | — | 8592 | tile 128×128 jpeg | 0.083332 | rejected |
| captain | hero_t3 | 11997 | 622180 | base 1024×1024 jpeg, normal 256×256 png | 5.666664 | strict-pass |
| captain | hero_t2 | 11997 | 750868 | base 512×512 jpeg, normal 512×512 png | 2.666664 | strict-pass |
| captain | hero_lite | 5997 | 208036 | base 512×512 jpeg | 1.333332 | strict-pass |
| captain | l0 | 5997 | 58200 | none | 0.000000 | strict-pass |
| captain | l1 | 1495 | 21908 | none | 0.000000 | strict-pass |
| captain | tile256 | — | 21384 | tile 256×256 jpeg | 0.333332 | strict-pass |
| captain | tile128 | — | 8237 | tile 128×128 jpeg | 0.083332 | strict-pass |
| tour_lam | hero_t3 | 11999 | 607168 | base 1024×1024 jpeg, normal 256×256 png | 5.666664 | strict-pass |
| tour_lam | hero_t2 | 11999 | 730868 | base 512×512 jpeg, normal 512×512 png | 2.666664 | strict-pass |
| tour_lam | hero_lite | 5998 | 197948 | base 512×512 jpeg | 1.333332 | strict-pass |
| tour_lam | l0 | 5998 | 60256 | none | 0.000000 | strict-pass |
| tour_lam | l1 | 1499 | 23220 | none | 0.000000 | strict-pass |
| tour_lam | tile256 | — | 20492 | tile 256×256 jpeg | 0.333332 | strict-pass |
| tour_lam | tile128 | — | 7350 | tile 128×128 jpeg | 0.083332 | strict-pass |
| hue_nhanghi | hero_t3 | 11993 | 815920 | base 1024×1024 jpeg, normal 256×256 png | 5.666664 | rejected |
| hue_nhanghi | hero_t2 | 11993 | 892380 | base 512×512 jpeg, normal 512×512 png | 2.666664 | rejected |
| hue_nhanghi | hero_lite | 5993 | 267208 | base 512×512 jpeg | 1.333332 | rejected |
| hue_nhanghi | l0 | 5993 | 62044 | none | 0.000000 | rejected |
| hue_nhanghi | l1 | 1491 | 23860 | none | 0.000000 | rejected |
| hue_nhanghi | tile256 | — | 32106 | tile 256×256 jpeg | 0.333332 | rejected |
| hue_nhanghi | tile128 | — | 10516 | tile 128×128 jpeg | 0.083332 | rejected |
| sau_bien3 | hero_t3 | 11998 | 669112 | base 1024×1024 jpeg, normal 256×256 png | 5.666664 | strict-pass |
| sau_bien3 | hero_t2 | 11998 | 794324 | base 512×512 jpeg, normal 512×512 png | 2.666664 | strict-pass |
| sau_bien3 | hero_lite | 5998 | 215400 | base 512×512 jpeg | 1.333332 | strict-pass |
| sau_bien3 | l0 | 5998 | 60312 | none | 0.000000 | strict-pass |
| sau_bien3 | l1 | 1499 | 22864 | none | 0.000000 | strict-pass |
| sau_bien3 | tile256 | — | 29134 | tile 256×256 jpeg | 0.333332 | strict-pass |
| sau_bien3 | tile128 | — | 10469 | tile 128×128 jpeg | 0.083332 | strict-pass |

| Tier | First payload limit | Resident limit | Hero texture limit | Actual twelve-body result |
|---|---:|---:|---:|---|
| T0 | 2 MiB | 16 MiB | 0 | UNMEASURED: export gate failed |
| T1 | 2 MiB | 32 MiB | 4 MiB | UNMEASURED: export gate failed |
| T2 | 4 MiB | 64 MiB | 8 MiB | UNMEASURED: export gate failed |
| T3 | 4 MiB | 96 MiB | 24 MiB | UNMEASURED: export gate failed |

The synthetic hermetic control executes npcmFirstPayload/npcmResident for all four tiers and all mandatory refusals; it does not establish real-roster budgets. The intended K1 set is n01/n02/n05/n08/n09 (guide, thao_hoa, coba, tour_minh, tour_nu). P4 packs remain unchanged inputs and are not shipped by this NO-GO branch.

tour_hong rebuilt from the corrected GLB into OUT/rebuild: all eight files, including manifest.json, are byte-identical to the first strict-valid build. A3-rebuild-equality.json records every SHA. OUT/owner_sheet.png has 28 numeric cells: 26 CPU renders and two 0 placeholders for missing Guide/Thảo L1. Labels are canonical row numbers and 1=hero_t3, 2=L1, 3=original, 4=cream-corrected. The bottom row compares Hồng and Nụ before/after. Some images are rejected staging/raw exports; the sheet is diagnostic and not in-game or owner approval. No new art or GPU performance claim follows.

## TASK 4/5: storage, asset scanner and Pages follow-up

Storage preflight passes: CURRENT_PIN is reachable and ancestor of the local assets-storage tip, both the same SHA above. The twelve-body gate prevents creating OUT/storage-wt, npcm8/storage, storage.bundle or a storage commit. OUT/storage.json explicitly records null commit/bundle and zero new files/bytes. refs/heads/assets-storage and the asset pin remain unchanged. blob-identity.json verifies all 100 existing full URLs and their 100 lite twins retain their blob IDs at the unchanged pin, and js/assets.js retains its BASE blob ID. This unchanged-pin proof does not substitute for a new repin. The storage fixture proves rejection of a non-NPCM blob change, an extra unlisted file, missing GLB or JPG lite twins, wrong size/hash, and hero_t3/hero_t2 twins that must equal hero_lite bytes.

For the required red scanner probe, a temporary declaration listed the 68 required body/class-pack/impostor GLB paths at the unchanged pin: check_assets returns 1 with all 68 missing; A3-check-assets-red-proof.json proves exact restoration of js/assets.js afterward. This was a diagnostic probe, not a candidate. The unchanged pin returns green with its 91 existing release-counted GLB URLs. gen_assetsizes was run through its owner tool and produces unchanged ASSET_MB: old/new full=916, lite=285, mobile=285. No first-load text shift occurs in this NO-GO branch. A successful repin must report the future shift, including flag-off text, for the orchestrator's decision.

The read-only planBuild(BASE) diagnostic omits all content/v2/npcm JSON files; its NPCM entries are only the 24 already-listed portrait WebPs. It also contains inherited errors, retained unfiltered in pages-plan-base.json. NPCM10 follow-up entries are exactly:

- content/v2/npcm/bodies.json
- content/v2/npcm/assets.json
- content/v2/npcm/variants.json
- assets/npcm/*/tile128.jpg and assets/npcm/*/tile256.jpg
- assets_lite/npcm/*/tile128.jpg and assets_lite/npcm/*/tile256.jpg
- assets/npcm/clips/*.json and assets_lite/npcm/clips/*.json

The future NPCM_FILES declaration feeds GLBs and their lite twins through the existing scanner. Non-GLB storage provenance must also be supplied by the Pages owner. tools/pages_manifest.json was not edited.

Merge note for the eventual successful follow-up: before merging a code repin, the orchestrator must fetch storage.bundle into the laptop repo and CI host and fast-forward local assets-storage on laptop, Mac and CI; otherwise check_assets and later ancestor gates fail. There is no bundle to import from this attempt. NPCM9 owns runtime/recognition approval.

## TASK 6 / A2 tests

The regression was written before ingest.mjs. Original exact A2 invocation: 0 pass, 4 fail, with explicit FEATURE NPCM8 missing-ingest assertions; base-red-initial.log retains it. Final test file replayed against a detached clean BASE checkout with only the byte-identical new test and text fixture copied in: base-red-final.tap has 0 pass, 6 fail, all FEATURE NPCM8 missing-ingest assertions, no setup/timeout/skip/TODO. The tracked diff is empty; base-red-final-proof.json records BASE and both byte comparisons. The earlier temporary-absence replay remains in base-red.tap/base-red-proof.json.

Final candidate A2: final.tap has 3 pass, 3 fail, 0 skipped/TODO. The three passing hermetic tests cover source gates, a disposable Git storage fixture and synthetic content/payload/resident refusals. The three acceptance failures explicitly require absent NPCM_FILES and the accepted twelve-body assets manifest. They remain red because the actual ingest cannot cross NPCM2's required export gate. No skip or synthetic artifact disguises the incomplete real deliverable.

## A4 selected tests

Pinned-base selection: full=false, 46/1506 files at the final changed paths. The final canonical selection and literal TEST_SELECT line are retained in A4-selection.json/A4-selection.stderr/A4-run.log. No full suite ran.

`TEST_SELECT pass=603 fail=18 files=46 ms=993019 skip=10`

Base/env comparison (paired logs and assertion-message proof are retained in OUT; the disposable clean base checkout is removed after comparison, with A4-base-worktree-proof.json): {"base": "5013c60c029de58926e0dfeca14b17b6d8cbb3dd", "full": false, "selected": {"pass": 603, "fail": 18, "files": 46, "skip": 10}, "baseEnvFailures": 15, "ownAcceptanceFailures": 3, "unmatchedSelectedFailures": 0, "cases": [{"file": "tests/nx86_mackit_negative_fixture.test.mjs", "name": "NX86 actual original consumer passes inside a three-slot outer environment", "classification": "base/env", "identical": true}, {"file": "tests/nx86_mackit_negative_fixture.test.mjs", "name": "NX86 supervisor reaps detached descendants and removes owned fixtures on failure", "classification": "base/env", "identical": true}, {"file": "tests/nx86_mackit_negative_fixture.test.mjs", "name": "NX86 supervisor reaps detached descendants and removes owned fixtures on abort", "classification": "base/env", "identical": true}, {"file": "tests/nx86_mackit_negative_fixture.test.mjs", "name": "NX86 supervisor reaps detached descendants and removes owned fixtures on deadline", "classification": "base/env", "identical": true}, {"file": "tests/v2/g16a_ingestion.test.mjs", "name": "G16a generator: all182 exact outputs reproducible with ICN1,196 symbols,198 IDs and0 gaps", "classification": "base/env", "identical": true}, {"file": "tests/v2/i1e_activation.test.mjs", "name": "I1e smoke timeout cleans a real detached grandchild before returning", "classification": "base/env", "identical": true}, {"file": "tests/v2/nx07_migration_scope.test.mjs", "name": "NX07 migration scope: migration 220 target accepts current catch-up", "classification": "base/env", "identical": true}, {"file": "tests/v2/nx07_migration_scope.test.mjs", "name": "NX07 migration scope: G9r migration 240 target accepts current catch-up", "classification": "base/env", "identical": true}, {"file": "tests/v2/nx46_so_release_metadata.test.mjs", "name": "NX46 portable ICN1-complete generation is deterministic and matches all 182 current outputs", "classification": "base/env", "identical": true}, {"file": "tests/v2/nx75_migration_fixture_lifetime.test.mjs", "name": "NX75 lifetime: actual NX07 target cancellation drains startup before the next target", "classification": "base/env", "identical": true}, {"file": "tests/v2/nx75_migration_fixture_lifetime.test.mjs", "name": "NX75 lifetime: actual G7 startup cancellation closes the acquired DB before game mode starts", "classification": "base/env", "identical": true}, {"file": "tests/v2/nx75_migration_fixture_lifetime.test.mjs", "name": "NX75 lifetime: acquisition, assertion and cleanup faults retain ownership and rejection", "classification": "base/env", "identical": true}, {"file": "tests/v2/nx75_migration_fixture_lifetime.test.mjs", "name": "NX75 lifetime: parent exit and deadline both reap detached owners before scratch removal", "classification": "base/env", "identical": true}, {"file": "tests/pages/build_pages.test.mjs", "name": "kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD", "classification": "base/env", "identical": true}, {"file": "tests/pages/build_pages.test.mjs", "name": "deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản", "classification": "base/env", "identical": true}], "baseOnlyAdditionalPagesFailures": ["NX106 catalog batches preserve large blobs, small shared backings and hash/size/missing refusals"], "note": "The two focused Pages cases were replayed in the selector plain mode. Full baseline Pages also had one extra failure, not counted as a candidate failure. Fixture cleanup scope mistake is recorded separately."}

Identical selected failures on this Mac are classified base/env only after paired evidence. Such failures do not determine the missing twelve-body deliverable.

Cleanup incident: the first cleanup of the recorded I1e /proc failure matched the exact mock interval command but omitted a worktree-cwd check. It sent SIGTERM to 22 mock parent processes and 21 interval children, potentially including earlier jobs. Ownership was not fully established. A4-owned-fixture-cleanup.json retains every PID/command and explicitly marks ownershipVerifiedByCwd=false. The cleanup helper now requires cwd to equal this job worktree or its detached BASE checkout. This was a host-scope mistake; no service restart is claimed and the test failures remain counted. The self-review marks this audit FAIL.

## Exact acceptance commands and exits

Environment abbreviations: INPUT=OUT/in; OUT=/Users/macstudio/hp-world-work/jobs-out/NPCM8; BASE is the pinned SHA above. Each listed long command uses the packet deadline helper. The archive verifier uses a 180-second signal alarm per tar.

| Step | Command | Exit / evidence |
|---|---|---|
| A0 | node "$INPUT/deadline.mjs" 180 python3 "$OUT/archive_gate.py" (180 s/tar alarm) | 0; A0-archive-gate.log and A0-archives.json |
| A1 tools | node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" tools | 0; A1-tools.log |
| A1 inputs | node "$INPUT/deadline.mjs" 300 node "$INPUT/check.mjs" inputs | 0; A1-inputs.log |
| A1 requires | node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" requires "$BASE" | 0; A1-requires.log |
| A2 base | node "$INPUT/deadline.mjs" 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/npcm/ingest.test.mjs | 1 expected; base-red-initial.log |
| A2 final | node "$INPUT/deadline.mjs" 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/npcm/ingest.test.mjs | 1; A2-final-exact.log / final.tap |
| A3 initial | node "$INPUT/deadline.mjs" 7200 node tools/npcm/ingest.mjs run --bodies "$INPUT/bodies.json" --glb "$INPUT/glb" --packs "$INPUT/packs" --concepts "$INPUT/concepts" --crops "$INPUT/crop" --out "$OUT/ingest" | 1; A3-ingest.log |
| A3 all-body rerun | same exact ingest command | 1; A3-ingest-retry.log, all twelve receipts |
| A3 strict | node "$INPUT/deadline.mjs" 600 node tools/npcm/validate.mjs --build "$OUT/ingest/build" --strict | 0 for six complete directories; A3-validate.log |
| A3 check original pin | node "$INPUT/deadline.mjs" 300 node tools/check_assets.mjs | 0; A3-check-assets-current.log |
| A3 scanner red | temporary 68-GLB declaration, same check_assets command with 300 s timeout; original restored | 1 expected; A3-check-assets-before-repin.log |
| A3 sizes | node "$INPUT/deadline.mjs" 180 node tools/gen_assetsizes.mjs | 0; A3-gen-assetsizes-current.log |
| A3 registry check | node "$INPUT/deadline.mjs" 120 node tools/npcm/bodies.mjs check content/v2/npcm/bodies.json | 0 schema / ready=0; A3-bodies-check.log |
| A3 rebuild | node "$INPUT/deadline.mjs" 300 node tools/npcm/build.mjs build --rigged "$OUT/ingest/corrected/tour_hong.glb" --id tour_hong --sex F --height 1.62 --out "$OUT/rebuild" | 0; A3-rebuild-tour-hong.log |
| A3 owner sheet | node "$INPUT/deadline.mjs" 1200 "$BLENDER_PATH" --background --factory-startup --disable-autoexec --threads 4 --python-exit-code 1 --python "$OUT/owner_sheet.py" | 0; A3-owner-sheet.log |
| A4 cleanup | node "$INPUT/deadline.mjs" 60 python3 "$OUT/cleanup_i1e.py" | 0 process cleanup / FAIL scope audit; A4-owned-fixture-cleanup.json |
| A4 selection | node "$INPUT/deadline.mjs" 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base "$BASE" --json --no-cache | see A4-selection.exit / A4-selection.stderr |
| A4 run | node "$INPUT/deadline.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base "$BASE" --run --no-cache | see A4-run.exit / A4-run.log |
| A5 final | node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" final "$BASE" | 1 from absent Provides; A5-final.log |

The exact child argument vectors and exit data for focused reruns, base/env comparisons and diagnostics are retained in their evidence scripts/logs. No acceptance command for pin/pack/storage was represented as executed after its required predecessor failed.

## A5 Provides, allowlists and brands

All 7 Provides expressions are checked by the final helper and the new regression. Only tools/npcm/ingest.mjs :: storage.bundle exists; NPCM_FILES, schema/assets, albedoCorrection, packs, ready rows and captain asset paths remain absent. This is an incomplete contract, not a GO. Code changes are limited to WRITE_SET, the text-only fixture is below 64 KiB, no binary is tracked, and all staged storage mutation is unreachable on this failed run. A5-final.log records scope, cap, brand and diff-stat checks. A5-glb-brands.json checks 58 generated/corrected GLB JSON chunks and has zero hits. Numeric CPU renders were visually inspected; they do not certify source likeness, gameplay recognition or motion quality.

## NPCM8 (2026-11-12)

A source pin, valid rig and successful colour correction do not establish export readiness. Preserve byte/UV guards across the real roster, collect every failed body, and block pins/storage until all twelve strict exports pass. A directory-level validator silently excludes failed staging directories: compare its body count with the roster. Validate both GLB and tile lite twins and preserve every non-NPCM blob across a storage repin. Keep inherited Mac test failures separate from missing required outputs.

Final self-review: OUT/self_review.md maps TASK 1–6 and A0–A5 to commands and evidence. Unresolved required failures prohibit GO.

STATUS: NO-GO: NPCM2 export rejects six required bodies; ingest/storage incomplete; host cleanup scope audit failed
