# NQOCWF — một vòng sửa NQOCW, P7/P8 full/lite

Kết quả hiện tại: NO-GO. Đã sửa được stretch cứng 4/4, motion 4/4, biên sọc 4/4 và isolation logo sau codec 4/4. Chưa đạt 8 vùng navy/quần dưới clamp gốc và 7/8 crop speckle ở 2 m; chữ logo ở 0,7 m chưa thể đọc chắc chắn. Không cấp dòng chứng nhận bundle; NQOE tiếp tục bị chặn. Hồ sơ NQOCW cũ ở phần cuối chỉ là lịch sử, không phải số đo hiện tại.

E = `/Users/macstudio/hp-world-work/jobs-out/NQOCWF`. Báo cáo này giống byte với `E/NQOCWF_REPORT.md` và `E/NQOCW_REPORT.md`. Không push, deploy, restart server, fetch/install, Meshy/API mới hoặc thay asset ref/pin. Không dùng child agent.

## A0 — base, bàn giao và nguồn

- Base ghim: `32a5cd83553c`; branch riêng `mac/NQOCWF`. `git merge --no-ff fix/NQOCW` trả “Already up to date”: ref đó ở `7b0a9ffce026`, thiếu cả winter_profile và report. Lịch sử local có đúng commit bàn giao `d887ef198` trên `mac/NQOCW`; đã merge commit này vào branch riêng, merge `d9e76b00f`. Không sửa ref của job khác.
- Sau merge có `tools/char/nqo/winter_profile.mjs`; report bàn giao kết thúc NO-GO với 34 lỗi A3 + A6 FAIL. `requires.json` xác nhận 14/14 contract trên base ghim, 7 file thuật toán/export/preview chung giữ nguyên byte. Đã đọc CLAUDE.md, KNOWLEDGE.md §5/quyết định lossy 31/10, original NQOCW spec, NQOC report, kế hoạch C1–C8 và các đầu vào MAC_ATTACH; không đọc final_gate.log.
- Stage xác minh đúng 2 entries P7/P8, 8/8 source SHA, action IDs và rename map, logo/quyền jacket_sleeve_right và encoder. P/OLD `0120be106238` có local object; không fetch. `stage.log`, `stage.json`, `preflight.log` là bằng chứng.
- MANIFEST SHA256 `24da90b22fed7848fea0ba5f043bf3a218af486d7b8124337d26df89e202db22`; prompts `fd45a344ae647dbc4a64f27c8323cf9456f87840a55d8a4d0788878e706b0771`; logo `172d6bdf39ce9dd97eaf9ea9acbbe59dd818d713ae930d5005a94a23741cf1ac`. gltfpack 1.3.0 JS `fdeee2ee7b38`, WASM `ddd1658ec64b`; args `-c -noq -kv -kn -km -ke`.

NQO_MESHY_WINTER_ALL entries=2 files=8 sha256=OK actionIds=OK rename=OK logo=OK gltfpack=OK

## Tệp hiện tại — cả 4 GLB đã đo lại

| Path | Bytes | SHA256 đầy đủ | Tris | Height m | texGpuBytes | headTop / bunBack m |
| --- | ---: | --- | ---: | ---: | ---: | --- |
| `assets/n2/nq_hsw_male.glb` | 13599640 | `5c09624b8e157f47483ed4351108e619b34cf2eeb41421056382ca958febef3d` | 29900 | 1.700059 | 68506960 | 1.700059 / -0.132807 |
| `assets_lite/n2/nq_hsw_male.glb` | 5966044 | `02432941d8a39763d4175ff7f7d5621ecfc495cbcc45d3caae720c401eef1f33` | 14900 | 1.700940 | 18175312 | 1.700173 / -0.134521 |
| `assets/n2/nq_hsw_female.glb` | 13776136 | `861dc10f54051e550d8fa3824e641786862ea887f174f2b0056bf25ccaa22ae2` | 29899 | 1.580001 | 68506960 | 1.580001 / -0.170849 |
| `assets_lite/n2/nq_hsw_female.glb` | 5951776 | `46e2a362f51cb8ad9ec44f532a94ee811b530b542a7183cdce2e135d546970d0` | 14900 | 1.580232 | 18175312 | 1.580231 / -0.171162 |

Mỗi tệp: 24 joints đúng tên JOINTS và phuong_do tại P; giữ đủ Idle/Walk/Run/Wave/Phone/SitDown/Sit/Stand và duration nguồn trong 1e-5 s. Full 3 PBR map 2048, lite 3 PBR map 1024; normal/MR PNG không bỏ. Có thêm đúng một PNG logo 512 trên quad RightArm. Full ≤29.900 tris, lite ≤14.900, height ±2%, lite <8 MiB. Không có OVERSIZE_NEEDED. Blender 5.2.3 CPU: 2 export song song, mỗi process 4 threads, reserve 2 tris cho badge; lite đi đường N1. Extras giữ nqo/tag/source task IDs/provenance owner-permitted school logo.

## 1. Jacket stretch — PASS cứng, vẫn báo vượt mục tiêu 1,5

Weld vị trí 10 µm, 48 lượt inverse-edge-length smoothing blend 0,6, chuẩn hoá bốn influences; bỏ leg leakage trong vùng áo được chọn. Gấu ribbed đi theo Hips với chuyển tiếp smoothstep bên trên/dưới. Không đổi rest geometry, joint hierarchy, inverse bind hoặc clip để che lỗi: bind error đo độc lập dưới 2 µm nên không cần dịch rest pose.

Population hem/sleeves lấy từ weights/height **trước sửa**, giữ nguyên cạnh và chiều dài bind >1 µm qua cả 20 mẫu Walk/Run/SitDown/Sit. Sau meshopt remap bằng position+UV và giữ từng cạnh nguồn; không chọn lại population nhỏ hơn theo weights đã sửa. Các p99 before dưới đây đã tái đo, khớp bàn giao.

| Tệp | Before p99 | After p99 | After max ratio | Bind error µm | Kết quả |
| --- | ---: | ---: | ---: | ---: | --- |
| P7/full | 2.871872 | 1.560767 | 3.603791 | 2.102 | PASS cứng; >1,5 |
| P7/lite | 2.762983 | 1.502502 | 3.046982 | 2.105 | PASS cứng; >1,5 |
| P8/full | 3.723130 | 1.640331 | 7.401945 | 1.374 | PASS cứng; >1,5 |
| P8/lite | 3.690180 | 1.578757 | 15.747084 | 1.380 | PASS cứng; >1,5 |

Ngưỡng cứng vẫn p99 ≤2,0; mục tiêu 1,5 không đổi. Max ratio ở sliver edges vẫn được giữ trong metrics, không bỏ hoặc đổi cutoff. Contact sheets không thấy lỗ/spike lớn ở các mẫu; không suy từ ảnh tĩnh rằng mọi frame đều sạch.

## 2. Speckle / streaks — FAIL ở crop thật

Trước: bàn giao mô tả scratches/dots nhưng không cung cấp số crop L*60; GLB post cũ không nằm trong MAC_ATTACH, nên không gán một số before giả. Hiện tại đã dựng UV chart topology, trim fringe tối đa 2 px, copy màu interior của chính chart, rồi Voronoi dilation 12 px full/8 px lite vào vùng trống. Vùng navy/quần bị resize nhiễm trắng được trả về màu cùng texel nguồn qua Lab/clamp gốc. Lite lấy full trước codec resize 1024, rồi xử lý fringe/gutter riêng. Không tràn màu lên occupied chart lân cận; vì atlas chật, vùng grow dừng tại đường phân chia nearest island, chưa tạo được khoảng cách UV thật giữa mọi chart.

Theo quyền task 2 đã tăng JPEG quality 90 → 100, 4:4:4; normal/MR vẫn PNG. `codec_probe.json` ghi thử 90/95/98/100. Q100 giữ được step nhỏ ở male lite; không thay threshold hoặc lightness clamp.

Atlas sau codec: 0 pixel >L*60 trong cả 8 mask navy/quần. **Số đó không đủ để PASS**: render mips/filter vẫn lộ vệt trắng/hồng. Crop studio 2 m được đo trên pixel RGB render thật, dùng cùng source UV/material mask để loại background/da/dải trắng thật; không erode mask màn hình sau chụp. Mọi crop/mask/rect/SHA/renderer nằm trong preview/index.json.

| Tệp | Trousers >L*60 | Lower jacket >L*60 | Gate ≤0,1% |
| --- | ---: | ---: | --- |
| P7/full | 0.099758% | 0.284464% | FAIL |
| P7/lite | 0.169653% | 0.441794% | FAIL |
| P8/full | 0.165289% | 1.146690% | FAIL |
| P8/lite | 0.191904% | 1.442201% | FAIL |

Chỉ male full/trousers đạt (0,099758%); 7/8 crop còn FAIL. Không đổi gate 0,1%, camera hoặc footprint để làm xanh.

## 3. Colour — dừng mục này và chuyển Cần quyết

Bounded change chỉ cho P7/P8 jacket-navy/trousers: median loại tối đa 2 px ở edge mask để giảm nhiễm fringe; phép Lab và gate vẫn áp lên **toàn bộ mask nguồn**, dE76≤20 + height band trừ skin/hair, count ≥2.000. L* ratio vẫn clamp [0,75;1,35], a*/b* dịch target−median. Không dùng ngoại lệ clamp của NQOCFU cho P7/P8.

Before ΔRGB bàn giao: male full/lite navy 24/17/19, quần 25/23/22; female full navy 9/7/8, quần 10/10/11; female lite navy 9/7/8, quần 11/10/11. After đo độc lập từ JPEG cuối:

| Tệp | Vùng | Median RGB | Target RGB | ΔRGB | Gate ≤6/kênh |
| --- | --- | --- | --- | --- | --- |
| P7/full | jacket-white | 244/244/241 | 244/245/242 | 0/1/1 | PASS |
| P7/full | jacket-navy | 8/25/65 | 31/42/85 | 23/17/20 | FAIL |
| P7/full | trousers | 5/13/29 | 30/36/51 | 25/23/22 | FAIL |
| P7/full | sneakers | 244/245/242 | 244/245/242 | 0/0/0 | PASS |
| P7/lite | jacket-white | 244/244/241 | 244/245/242 | 0/1/1 | PASS |
| P7/lite | jacket-navy | 8/25/65 | 31/42/85 | 23/17/20 | FAIL |
| P7/lite | trousers | 5/13/30 | 30/36/51 | 25/23/21 | FAIL |
| P7/lite | sneakers | 244/245/242 | 244/245/242 | 0/0/0 | PASS |
| P8/full | jacket-white | 244/245/242 | 244/245/242 | 0/0/0 | PASS |
| P8/full | jacket-navy | 22/35/77 | 31/42/85 | 9/7/8 | FAIL |
| P8/full | trousers | 20/26/40 | 30/36/51 | 10/10/11 | FAIL |
| P8/full | sneakers | 244/245/241 | 244/245/242 | 0/0/1 | PASS |
| P8/lite | jacket-white | 244/244/242 | 244/245/242 | 0/1/0 | PASS |
| P8/lite | jacket-navy | 22/35/77 | 31/42/85 | 9/7/8 | FAIL |
| P8/lite | trousers | 19/26/41 | 30/36/51 | 11/10/10 | FAIL |
| P8/lite | sneakers | 244/245/241 | 244/245/242 | 0/0/1 | PASS |

| Tag | Vùng | Source interior median L* | Ratio cần để tới target L* (chưa codec) | Ratio đã dùng |
| --- | --- | ---: | ---: | ---: |
| P7 | jacket-navy | 7.55 | 2.434121 | 1,35 |
| P7 | trousers | 2.80 | 5.096052 | 1,35 |
| P8 | jacket-navy | 11.17 | 1.645265 | 1,35 |
| P8 | trousers | 6.84 | 2.086103 | 1,35 |

Lite dùng donor full; gate lite được đo riêng. Ratio lý tưởng là số tính, không phải phép đã áp hay bảo đảm qua JPEG. P7 quần cần khoảng 5,096; chỉ nâng trần lên 4 như ngoại lệ khác vẫn chưa đủ. Giữ tất cả 8 FAIL trong gates/metrics.

## 4. Logo — isolation PASS; visual/text FAIL

Before sau q90 4:4:4, changed left/chest/back: male full 90/0/0; male lite 9/10/0; female full 324/0/0; female lite 244/0/0. Nay decal dùng PNG 512 riêng ở **mỗi tier**, không chung ảnh hoặc block DCT với albedo áo. So JPEG post-colour đã encode với JPEG trong GLB cuối: bằng nhau từng byte, mọi off-footprint/left/chest/back bằng 0; các SHA trong logoIsolation. Tách codec này không phụ thuộc q90 hay q100.

Master vẫn lấy logo owner sạch 512×369, median3/border-only flood fill, không vẽ lại chữ; mean dE2000 0.997195, aspect error 0.085702%. Padding giữ aspect, 488 px artwork trên PNG 512; keyline trắng 2 px. Không tìm được band trắng ≥7 cm ở t được xét, chọn navy; footprint rest 7×5 cm nằm trong một band, có ≥128 decal pixels across và không thêm tag/chữ khác. Validator 512 chỉ thuộc winter profile; validator/default NQOC 256 không đổi.

| Tệp | t | Band rest | Atlas width nếu bake px | Decal / artwork px | After left/chest/back | Verdict |
| --- | ---: | --- | ---: | --- | --- | --- |
| P7/full | 0.42 | navy | 79.87 | 512 / 488 | 0 / 0 / 0 | PASS số đo rest; FAIL chữ/crop |
| P7/lite | 0.41 | navy | 40.55 | 512 / 488 | 0 / 0 / 0 | PASS số đo rest; FAIL chữ/crop |
| P8/full | 0.46 | navy | 84.76 | 512 / 488 | 0 / 0 / 0 | PASS số đo rest; FAIL chữ/crop |
| P8/lite | 0.45 | navy | 42.87 | 512 / 488 | 0 / 0 / 0 | PASS số đo rest; FAIL chữ/crop |

Đã nhìn đủ crop 2 m và 0,7 m cả 4 tệp: thấy badge ở tay phải nhưng chữ đỏ chưa đọc chắc chắn; mép planar patch còn thấy và gần biên trắng/navy khi posed. Rest projection/bộ số isolation không thay cho kiểm tra visual này. Không chứng nhận owner approval hoặc độ đọc chữ.

## 5. Stripes — PASS số đo sau codec

Before edge: male full “9” (= không thấy edge trong radius8), male lite2, female full1, female lite4. After: snap/flat fill step tối đa 2 px trong interior cùng UV chart rồi JPEG 4:4:4. Fraction đo toàn jacket band. Edge đo symmetric Chebyshev chính xác giữa dark/white band trong cùng chart, trừ duy nhất fringe chart 2 px đã được task 2 cho phép trim; không coi ranh hai chart khác nhau là sọc liên tục. Test dịch cạnh 3 px vẫn FAIL; giới hạn 2 px và ±3 điểm % không đổi.

| Tệp | Navy source → output % | Δ điểm % | Edge max px | Source edges | Kết quả |
| --- | --- | ---: | ---: | ---: | --- |
| P7/full | 55.133687 → 55.170740 | 0.037053 | 0 | 11653 | PASS |
| P7/lite | 55.140572 → 55.231375 | 0.090804 | 0 | 4367 | PASS |
| P8/full | 48.885810 → 48.947327 | 0.061517 | 0 | 11424 | PASS |
| P8/lite | 48.844547 → 48.939253 | 0.094705 | 0 | 4419 | PASS |

## 6. Motion — PASS tuyệt đối, không cần waiver clip

Before: nam Walk seam 5,364°, Run14,809°; nữ Run14,791°, Sit2,490°; feet thấp nhất −27,335/−26,857 mm. Áp closeLoop từ transforms.mjs lên **OUTPUT** rotations: tail smoothstep→frame0 (Run2 frames; nam Walk3 sau thử2 không đạt slide). Không cắt duration/key grid. liftHipsY offset toàn curve Y ở clip cần, mỗi lift ≤15 mm, X/Z giữ in-place. Reuse runtime_motion.mjs để đo sole/fade thật trên CPU; shared correct_motion/runtime/pipeline không sửa. Tất cả 32 output clips finite, mọi feet ≥−20 mm, 5 loop roles ≤3°/bone, Walk/Run <30 mm và drift ≤2 cm.

| Tệp | Walk / Run slide mm | Seams Idle / Walk / Run / Sit / Phone ° | Feet min mm | Walk/Run drift m |
| --- | --- | --- | ---: | ---: |
| P7/full | 24.750859 / 19.218901 | 0.007053 / 0.000003 / 0.000004 / 0.188242 / 0.364063 | -19.636008 | 6.94e-18 |
| P7/lite | 24.750859 / 19.218901 | 0.007053 / 0.000003 / 0.000004 / 0.188242 / 0.364063 | -19.636008 | 6.94e-18 |
| P8/full | 14.651333 / 17.939516 | 0.007052 / 0.000251 / 0.000004 / 2.489664 / 0.364111 | -18.999999 | 0 |
| P8/lite | 14.651333 / 17.939516 | 0.007052 / 0.000251 / 0.000004 / 2.489664 / 0.364111 | -18.999999 | 0 |

Nam Walk slide tăng từ17,185 lên24,751 mm sau seam blend, vẫn dưới30; Run và hai gait nữ giữ tương ứng. Runtime/per-bone evidence và từng transform/attempt lưu trong metrics.json; không lấy relative waiver NQOC làm cổng thay thế.

## 7. Bundle, A4/A5/A7 — deterministic, chưa chứng nhận phát hành

Tar hiện tại `nqocw_assets.tar`: 39321600 bytes, SHA256 `37f6ffedf0c25064d41c9cf630e4fd1bc6a4b923c9913124235c6cc084999404`. Hai fresh packs giống byte; verify exit0, exact4 paths + NQOCW_MANIFEST.json. Generator `a59b83ac3b48b426761f83c4ec57f2f0d09c8761f205d2695a55c642ea3600ea` khớp source cuối. Các dòng SHA này chỉ nhận diện artifact NO-GO, không phải chứng nhận bundle. Dòng chứng nhận cũ đã bỏ và không cấp dòng mới vì A3/A6 chưa đạt.

Final tar được pack lại sau khi hoàn thiện preview path validation và crop audit; 4 GLB byte-identical với capture. `preview_bundle_receipt.json` giữ cả capture tar hash cũ và final tar hash, chứng minh mọi served SHA của 160 shot +16 crop khớp manifest cuối; không sửa lịch sử capture để giả là lượt chụp khác.

Mỗi full texGpuBytes 68.506.960 ≈65,3333 MiB; lite18.175.312 ≈17,3333 MiB, gồm PNG512+mips. Hai winter full130,6667 MiB/lite34,6667 MiB. T1 budget300 MiB:43,56%/11,56%; T2M450 MiB:29,04%/7,70%. Cộng NQOC theo docs/NQOC_REPORT.md (384,33/96,33 MiB):8 outfit≈514,9967/130,9967 MiB. Full vượt cả T1/T2M; đây chỉ là RGBA8+mips, không phải VRAM/world/FPS/iPhone measurement. Chi tiết texture_budget.json.

Dry trên base ghim: OLD `0120be106238`, NQOC_NOT_YET_PUBLISHED 0/12. Private index + dangling tree `e86474c7b674`/commit `82252a159386` có đúng4 A; check_assets exit0,2/2 full “lite OK”, asset ref giữ nguyên. Worktree/symlink/index riêng đã gỡ, dry_cleanup.json. Không publish host hoặc cập nhật assets-storage.

## 8. Regression và A0–A9

New tests tự nạp register ở statement đầu và chỉ dynamic-import repo modules sau đó. `nqocw_fix` cùng byte cuối trên detached pinned base:0 pass/6 AssertionError/0 skip, không lấy SyntaxError/timeout/module failure làm red. Sau sửa: 40 pass/0 fail/0 skip ở cả plain và --import register. Test fixture hem tạo tear thật khi thigh xoay, sửa trên cùng vertex/edge, bind/clip nguyên; test atlas/stripe/clamp/fringe và PNG512 validator đều chạy. CLI default + --profile nqoc pack/verify 12 tên, tar byte-identical với legacy packer cùng files/metadata; tests/nqo/nqoc_build.test.mjs nguyên byte.

| Gate | Exit / kết quả | Evidence |
| --- | --- | --- |
| A0 | 0;14/14 contract,8/8 input SHA | preflight.log,requires.json,stage.json |
| A1 base-red | 1;0/6/0, AssertionError | base_red_final.log |
| A1 final plain/preload | 0;40/0/0 mỗi lượt | final_tests.log,final_tests_preload.log |
| A2 | 0;2 CPU Blender,4 post | export_P7.log,export_P8.log,post.log |
| A3 | 1;15 required FAIL =8 colour +7 rendered speckle | audit.log,gates.json,metrics.json |
| A4 | 0;2 tar byte-identical,verify0 | pack_twice.json,verify.log |
| A5 | 0;budget measured | texture_budget.json |
| A6 | capture0;self-review FAIL | preview/index.json,visual_review.json |
| A7 | 0;2 full+lite OK,no ref change | dry_check.log,dry.json,dry_cleanup.json |
| A8 named regressions | 0;59/0/0 | regression.log |
| A8 brand | 0;0 hits | brand.log |
| A8 selector | 1;15/15 failures reproduced base/env | test_select_run.log,base_env_summary.json |
| A9 | PASS;14 paths within WRITE_SET;2 deleted code +2 dòng report bàn giao | scope.json,diff_stat.txt |

TEST_SELECT pass=927 fail=15 files=67 ms=825778 skip=11

Selector command: `/opt/homebrew/bin/timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 32a5cd83553c72527eca43756c004f650cff7242 --run --no-cache` (GLTFPACK_MODULE supplied). Selected68/1785, full=false; một Darwin quarantine →67 files run. Chờ slot150.512 ms; không dùng waiting làm NO-GO. TEST_SELECT_DARWIN_SKIP fix2fu_watchdog là base/env. Existing browser-driven tests đã chạy headless như selection; không chạy full suite.

Selector hoàn tất trước bước cuối bổ sung bộ đếm decoded RGB isolation; toàn bộ40 test trực tiếp đã chạy lại plain/preload sau bước này, A3 audit cũng đo lại4 GLB. Selection cuối vẫn68, không có test mới ngoài tập đã chạy (selector_coverage.json).

15 failure khớp cùng assertion và first diagnostic trên detached base: E10 legacy box default1; E3b thiếu herokit_keep1; NX86 prctl4; I1e /proc1; NX07 Linux supervisor2; NX75 Linux supervisor4; Pages build/check-login source refusals2. base_env.log +base_env_pages.log +base_env_summary.json đối chiếu15/15. Đây là base/env, không phải lý do NO-GO của deliverable. Không sửa shared text/source gate để làm chúng xanh.

I1e để lại hai fixture sống sau lỗi /proc trên mỗi cây. Chỉ SIGTERM4 PID cụ thể thuộc hai lượt của job sau khi xác minh live ancestry tới runner/timeout riêng và cwd ở worktree/E; JSONL giữ chain/cwd ngay trước signal. Không signal theo tên/port/base SHA hoặc đụng process job khác.

A6 dùng NQOC studio qua wrapper, game FOV60,day10:00,3 m,1280×720, T1/T3,8 roles×10 times×4 views=160 shots;16 crops. Renderer: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. Lượt capture thành công trong một browser/một acquireGpu lease,0 errors. Lượt đầu lỗi guard đường dẫn slash trong wrapper (chưa render) được sửa, log/index lỗi vẫn giữ ở preview_first_attempt.*. Đã xem4 sheets và toàn bộ16 crop; visual FAIL được giữ nguyên.

## Files changed / deleted-line list / Incidental

| File | Thay đổi |
| --- | --- |
| `tools/char/nqo/build.mjs` | Bàn giao NQOCW: thêm P7/P8, dispatch profile; 2 dòng cũ thay |
| `tools/char/nqo/winter_profile.mjs` | Profile 4 paths; thêm dispatch wrapper/validator badge 512, default delegate nguyên NQOC |
| `tools/char/nqo/winter_stage.mjs` | Mới: hash/rig/pin/offline receipt |
| `tools/char/nqo/winter_skin.mjs` | Mới: smooth weights, pelvis hem, audit population và remap meshopt |
| `tools/char/nqo/winter_atlas.mjs` | Mới: UV chart labels, own-colour gutters/fringe, bounded median, codec/stripe/speckle checks |
| `tools/char/nqo/winter_badge.mjs` | Mới: cleaned PNG 512, chọn band, independent quad và validator winter |
| `tools/char/nqo/winter_motion.mjs` | Mới: gọi transforms/runtime measurement, đóng seam và lift OUTPUT clips |
| `tools/char/nqo/winter_post.mjs` | Mới: orchestration cả 4 GLB, packGeometry/rigIdentity và metrics |
| `tools/char/nqo/winter_audit.mjs` | Mới: mở lại GLB, đo độc lập và nhập gate crop thật |
| `tools/char/nqo/winter_preview.mjs` | Mới: dùng studio NQOC qua adapter, một browser/lease mỗi lượt, crop và source-mask render |
| `tools/char/nqo/winter_dry.mjs` | Mới: private index, dangling commit, pinned-base check_assets, cleanup riêng |
| `tests/nqo/nqocw_build.test.mjs` | Bàn giao + hai regression CLI default 12 paths/badge 512 |
| `tests/nqo/nqocw_fix.test.mjs` | Mới: 6 test hermetic, tự load register ở statement đầu |
| `docs/NQOCW_REPORT.md` | Báo cáo mới + hồ sơ cũ thu gọn; bỏ 2 dòng cũ |

Diff so pinned base có **2 deleted lines** ở build.mjs; report là tệp mới so base. So riêng bàn giao d887ef198, report bỏ thêm2 dòng. Tổng4 dòng từng tồn tại trước job, không quá6:

1. build.mjs:10 (bàn giao): before `export { packBundle, verify, ustar, untar } from './bundle.mjs';`; after export packBundle/verify/bundleProfile từ winter_profile; ustar/untar vẫn export từ bundle ở dòng12.
2. build.mjs:23, before `const {main}=await import('./pipeline.mjs');`; after dispatch --profile nqocw sang winter_profile, default vẫn pipeline.
3. docs/NQOCW_REPORT.md dòng147 của bàn giao: bỏ dòng chứng nhận tar cũ (SHA bắt đầu454512668eb9); không chép lại dòng đó vào báo cáo.
4. docs/NQOCW_REPORT.md dòng148: bỏ status lịch sử khỏi cuối hồ sơ; status hiện tại nằm ở dòng cuối toàn báo cáo.

winter_profile chỉ thêm4 dòng trong vòng này; mọi wrapper mới và test bổ sung đều additive. pipeline.mjs/correct_motion.mjs/runtime_motion.mjs/bundle.mjs/export.py/preview.mjs/preview.html giữ nguyên byte so pinned base. Không đổi tests/nqo/nqoc_build.test.mjs, runtime game, assets pin hoặc nội dung JSON. Fixtures mới commit0 B. **Incidental: không có.** Lịch sử report cũ được giữ dưới details để chỉ xóa2 dòng tài liệu, không xóa hàng loạt.

## Vướng gì / tính gì / cần quyết gì

- **Vướng:** A3 còn8 colour +7 screen speckle; A6 còn streaks, mép planar badge và chữ0,7 m không đạt. Không thể GO chỉ vì atlas metrics hoặc deterministic pack xanh.
- **Tính:** giữ wrapper/test và artifact NO-GO để tái hiện. Cần tách UV charts với gutter thật cho footprint mip, không chỉ nearest fill trong atlas chật; badge cần bám bề mặt/weights của sleeve tốt hơn. Chưa làm hoặc chứng nhận một atlas repack/curved badge chưa đo. Không mở thêm Meshy call.
- **Cần quyết (màu, task3):** cho phép bounded clamp mới chỉ P7/P8 navy/quần (ratio lý tưởng phía trên; P7 quần≈5,096 trước codec, trần4 chưa đủ) **hoặc** owner-waived gate cho đúng8 vùng/numbers đã liệt kê. Không tự nới6/kênh,1,35 hay dùng offset L* để lách clamp.
- **Cần quyết (art/logo):** orchestrator phải xử lý tiếp atlas/surface badge và kiểm lại2 m/0,7 m; nếu muốn thay chuẩn đọc chữ phải được quyết định rõ, không tự đánh dấu PASS. Chưa cần motion waiver; p99>1,5 vẫn là cảnh báo mục tiêu cần nhìn tiếp. NQOE giữ blocked; không phát hành bundle này.

## NQOCWF (2026-11-14) — bài học

Skin reweight chỉ có ý nghĩa khi audit giữ source edge population, kể cả meshopt reorder. Màu source gần đen không thể tới palette dưới tỷ lệ L*1,35 bằng việc thay selection nhỏ. Independent PNG tách được DCT isolation nhưng không tự tạo độ đọc chữ hoặc bám mặt áo. Atlas0 bright texel vẫn có thể render streaks vì mip/filter và các chart sát nhau; đo crop thật là cổng quyết định. CLI round-trip phải kiểm cùng default12, không chỉ gọi API profile4.

<details>
<summary>Hồ sơ NQOCW trước vòng sửa — số liệu lịch sử, bị thay thế bởi báo cáo NQOCWF ở trên</summary>

# NQOCW — 2 đồng phục mùa đông, full/lite

Đã bổ sung profile `nqocw`, dựng và đóng gói đúng 4 GLB; chưa đủ điều kiện GO. A3 có 34 lỗi bắt buộc, A6 tự kiểm FAIL. Bundle này chỉ để kiểm tra và bàn giao, chưa đủ điều kiện phát hành. Không có push, deploy, thay pin hoặc cập nhật assets-storage.

## A0 — nguồn và hợp đồng

Base trước sửa: `7b0a9ffce026`; nhánh riêng `mac/NQOCW`. Pin P và OLD: `0120be106238`. Đã đọc CLAUDE.md, phần Meshy/quyết định lossy 31/10 trong KNOWLEDGE.md, tools/char/nqo, docs/NQOC_REPORT.md, kế hoạch C1–C8 và các đầu vào qua MAC_ATTACH. Bài học của job ghi ở cuối báo cáo theo WRITE_SET.

REQUIRES/REQUIRES_NOT đo bằng git show/cat-file trên base: 14/14 PASS (requires.json). Manifest có đúng P7/P8, key nq_hsw, v0, rig 1,70/1,58 m; 8/8 tệp khớp SHA. Action IDs nam/nữ và rename map khớp prompts. Logo + gltfpack 1.3.0 JS/WASM khớp SHA yêu cầu. P có local commit và origin/assets-storage có sẵn; không fetch. Log: preflight.log, inputs.json, stage.json.

NQO_MESHY_WINTER_ALL entries=2 files=8 sha256=OK actionIds=OK rename=OK logo=OK gltfpack=OK

| Nguồn | SHA256 |
| --- | --- |
| MANIFEST đầu vào | `24da90b22fed7848fea0ba5f043bf3a218af486d7b8124337d26df89e202db22` |
| Prompts | `fd45a344ae647dbc4a64f27c8323cf9456f87840a55d8a4d0788878e706b0771` |
| Logo gốc | `172d6bdf39ce9dd97eaf9ea9acbbe59dd818d713ae930d5005a94a23741cf1ac` |
| Quyền logo | `ea4a63713f034008a04f6f23763de85ccdfcb407856447e9b295c8346c91dd5d` |
| Generator | `bb86eeaf7c33077375c45bc6844fddd261f6f94e6a7d9c3d832aab5fd40b74f3` |
| library.js | `fdeee2ee7b3828939fc6d346b4f6452201e0c9cd0994e0dd743f2a4d86704ee9` |
| library.wasm | `ddd1658ec64b95916dc2b8d5ecff906501c178b5aa2df2fbf22eb8ae5422a417` |

## Tệp bàn giao và số đo

Tar: nqocw_assets.tar, 29648384 bytes, SHA256 `454512668eb939b453d19870bbb3a67860a416a903ba46a0e6607a5dee27b56f`; đi kèm .sha256 đúng basename, NQOCW_MANIFEST.json, metrics.json, gates.json, texture_budget.json và preview/. GLB cuối nằm ở post/. Không commit GLB/PNG/tar/logo vào source.

| Path | Bytes | SHA256 đầy đủ cho NQOE | Tris | Base/normal/MR px | texGpuBytes | Height m | headTop / bunBack m |
| --- | ---: | --- | ---: | --- | ---: | ---: | --- |
| `assets_lite/n2/nq_hsw_female.glb` | 4423428 | `b715aa1e93bca025735e56d8b4acc2fc6599e48aa8ca1b073e4a9c87c0793185` | 14898 | 1024/1024/1024 | 16777212 | 1.580 | 1.580 / -0.171 |
| `assets_lite/n2/nq_hsw_male.glb` | 4451260 | `21c4c46776c3103010c457df7e52a327dc5266695baef079f45e88710316ca77` | 14898 | 1024/1024/1024 | 16777212 | 1.701 | 1.700 / -0.135 |
| `assets/n2/nq_hsw_female.glb` | 10373584 | `fea2c9530fabe2126b37733cd7dd31800db039dd9073d46fabf66e43352f9db0` | 29897 | 2048/2048/2048 | 67108860 | 1.580 | 1.580 / -0.171 |
| `assets/n2/nq_hsw_male.glb` | 10363512 | `afe8cf44caed671912f4b0bf2e86b83123eff159d79b58c9be02f475329d6a8a` | 29898 | 2048/2048/2048 | 67108860 | 1.700 | 1.700 / -0.133 |

Cả bốn: 24 joints đúng JOINTS và đúng tên tại P trong phuong_do_<gender>.glb; 8 clip; EXT_meshopt_compression. Base JPEG q90 4:4:4, normal/MR PNG lossless; full 2048 và lite 1024. Chiều cao trong ±2%; lite dưới 8 MiB. Không tệp full nào trên 25 MiB, nên không có OVERSIZE_NEEDED. asset.extras có nqo=NQOCW, đúng tag, rig/animation task IDs và provenance cho phép logo; extras_check.json xác nhận 4/4.

## A1, A2 — kiểm thử đỏ và xuất

Failing-first: base_red.log và lần chạy lại bản test cuối trên detached base trong base_red_final.log: 25 pass, 7 fail, 0 skip; exit 1. Test đầu chính xác “NQOCW profile lists the 4 winter paths” thất bại bằng AssertionError vì bundleProfile chưa có. Không lấy SyntaxError, timeout hay skip làm chứng cứ đỏ.

Sau sửa: plain node --test và --import ./tests/net/register.mjs đều 32 pass / 0 fail / 0 skip (final_tests.log, final_tests_preload.log). Test tự nạp register ở statement đầu; repo imports đều dynamic sau đó. Kiểm profile 4 tên; default NQOC 12 tên; vùng màu/sọc tổng hợp; logo-only; tar lặp byte-identical; tamper/inventory/12-path rejection; và CLI verify thực để bắt vòng import. Fixture tổng hợp dùng lại fixture có sẵn, không thêm bitmap/GLB fixture.

Hai Blender 5.2.3 chạy song song, --background --factory-startup --threads 4, CPU; export.py giữ UV/index để khôi phục PBR rig. P7 nguồn 31.185 tris → full 29.898/lite 14.898; P8 31.087 → full 29.897/lite 14.898. Reserve 2 tris; không cần quad sau đo mật độ. Lite theo đường N1 decimate giữ skin, không dùng lite_from_full. Export 30 Hz, NLA bắt đầu frame 0, giữ đúng duration nguồn. export_P7.log/export_P8.log và raw_motion.log lưu bằng chứng.

Post dùng các hàm NQOC build.mjs và các helper hiện có; orchestration riêng ở jobs-out/NQOCW/post.mjs. Freeze Walk/Run chỉ X/Z về mẫu đầu, mọi giá trị Y byte-equal với bản export (8/8 kiểm tra). Không b0 patch-out. rigIdentity kiểm sau thay ảnh, packGeometry chạy qua pack_worker có stack riêng, rồi kiểm identity lần nữa. raw_input_motion.json đối chiếu trực tiếp nguồn: sai khác Walk/Run slide dưới 0,002 mm và seam dưới 0,00003°, lỗi motion đã có trên input; chúng vẫn là lỗi bắt buộc của asset bàn giao.

## A3 — màu, chuyển động, vải và logo

Mask = dE76 ≤20 tới token AND height band, trừ skin/hair; vùng chồng nhau chọn token gần nhất. Jacket .50–.88, trousers .04–.56, sneakers 0–.08 của chiều cao bind. Mọi vùng ở cả bốn tệp có ≥2.000 texel, không skip. Shift L* theo median với clamp .75–1.35, dịch a*/b* theo mục tiêu, giữ chi tiết. Không áp ngoại lệ NQOCFU của P1–P4 sang P7/P8. Trắng đạt; navy/quần nguồn quá tối nên 8 vùng còn vượt |Δ|≤6/kênh sau JPEG.

| Path | Δ RGB jacket-white ; jacket-navy ; trousers ; sneakers | Vùng FAIL |
| --- | --- | --- |
| `assets/n2/nq_hsw_male.glb` | 0/1/0 ; 24/17/19 ; 25/23/22 ; 0/0/0 | jacket-navy, trousers |
| `assets_lite/n2/nq_hsw_male.glb` | 0/1/0 ; 24/17/19 ; 25/23/22 ; 0/1/0 | jacket-navy, trousers |
| `assets/n2/nq_hsw_female.glb` | 0/1/0 ; 9/7/8 ; 10/10/11 ; 0/1/0 | jacket-navy, trousers |
| `assets_lite/n2/nq_hsw_female.glb` | 0/1/0 ; 9/7/8 ; 11/10/11 ; 0/0/0 | jacket-navy, trousers |

Clip đều finite; Hips drift Walk/Run ≤2 cm; slide đều <30 mm. Loop gate Idle/Walk/Run/Sit/Phone ≤3° mỗi bone; bảng là max bone. Feet lấy min joint + foot surface. Còn 10 lỗi feet và 6 lỗi seam qua 4 tệp. Seam từng bone lưu gates.json. Vải: 4 clip Walk/Run/SitDown/Sit × 5 thời điểm, đo riêng hem và sleeves; edges bind >1 µm; xác minh bind skinning sai khác vị trí <2 µm. Hem theo Hips/Spine >.25, Arm <.25, Leg <.5, height .56–.63; sleeves Arm/ForeArm >.5, Hand <.25, height .45–.90. Cả bốn p99 >2 nên FAIL cứng; không đổi skin weights để che gate.

| Path | Walk / Run slide mm | Seams Idle / Walk / Run / Sit / Phone ° | Feet min mm | Jacket p99 max |
| --- | --- | --- | ---: | ---: |
| `assets/n2/nq_hsw_male.glb` | 17.185 / 19.219 | 0.007 / 5.364 / 14.809 / 0.188 / 0.364 | -27.335 | 2.872 |
| `assets_lite/n2/nq_hsw_male.glb` | 17.185 / 19.219 | 0.007 / 5.364 / 14.809 / 0.188 / 0.364 | -27.335 | 2.763 |
| `assets/n2/nq_hsw_female.glb` | 14.651 / 17.940 | 0.007 / 0.000 / 14.791 / 2.490 / 0.364 | -26.857 | 3.723 |
| `assets_lite/n2/nq_hsw_female.glb` | 14.651 / 17.940 | 0.007 / 0.000 / 14.791 / 2.490 / 0.364 | -26.857 | 3.690 |

Logo sạch 512×369 từ JPEG gốc: aspect error 0.0857%, opaque mean dE2000 0.9972≤3; median3 denoise, border flood-fill trắng→alpha, trắng kín được giữ; không vẽ lại chữ. Logo vật lý 7×5 cm, có padding để giữ aspect, chỉ RightArm-dominant, t=.40, normal·lateral>.5. Mật độ P7 93,4 px, P8 108,7 px tại 2048; đều ≥64 nên bake, không thêm primitive/tag. Không có white band ≥5,5 cm chứa trọn footprint với tâm trong t=.25–.55; chọn stripe area. Footprint P7: trắng 223/navy 6002 texel; P8: trắng 1818/navy 6614. Dilation 8 px chỉ quanh decal, occupied cloth ngoài footprint được phục hồi nguyên byte trước codec.

Trước codec: thay đổi ngoài footprint/left/chest/back bằng 0. Kiểm độc lập sau codec so với JPEG q90 4:4:4 của chính post-colour albedo phát hiện thay đổi nhỏ ở các đảo UV lân cận: 4/4 FAIL điều kiện 0 texel. Không gọi số đo raw là bằng chứng đạt sau JPEG. Stripe navy fraction đều trong ±3 điểm %; raw edges ≤2 px. Sau JPEG trước logo, hai tệp có biên >2 px: giữ FAIL. Khoảng cách biên UV đo đối xứng Chebyshev; “9” là không tìm được trong 8 px, không phải số dịch chính xác.

| Path | Navy source → post-colour JPEG % | Chênh tuyệt đối | Biên max px | Logo texel đổi trái/ngực/lưng |
| --- | --- | --- | ---: | --- |
| `assets/n2/nq_hsw_male.glb` | 55.0000 → 55.0031 | 0.0031 điểm % | 9 (>8) | 90/0/0 |
| `assets_lite/n2/nq_hsw_male.glb` | 54.9967 → 55.0166 | 0.0198 điểm % | 2 | 9/10/0 |
| `assets/n2/nq_hsw_female.glb` | 48.7664 → 48.7685 | 0.0021 điểm % | 1 | 324/0/0 |
| `assets_lite/n2/nq_hsw_female.glb` | 48.7024 → 48.7043 | 0.0019 điểm % | 4 | 244/0/0 |

A3 tổng 34 lỗi: 16 motion + 8 màu + 4 stretch + 2 encoded stripe + 4 logo isolation. audit.log exit 1; gates.json/metrics.json giữ tất cả FAIL, không nới ngưỡng.

## A4, A5 — gói xác định byte và bộ nhớ

pack --profile nqocw vào hai thư mục mới: tar SHA giống nhau 454512668eb939b453d19870bbb3a67860a416a903ba46a0e6607a5dee27b56f; verify exit 0, đúng 4 tên và manifest schema hp.nqocw-bundle/1. Ustar sorted, mtime=0, mode0644, uid/gid0, không extended header; manifest sinh lại facts/SHA/bytes và không chứa host path. Generator SHA trong manifest khớp lại với mã cuối. FileFacts tái dùng validator NQOC với alias phân loại nq_hs chỉ để nhận sleeve fallback contract; path trả về luôn là nq_hsw thật, bytes không đổi. Default pack/verify tiếp tục delegate nguyên API NQOC.

| Profile | Budget MiB | 2 winter full/lite MiB | Winter full/lite / budget | 8 outfit full/lite MiB | 8 full/lite / budget |
| --- | ---: | --- | --- | --- | --- |
| T1 | 300 | 128.00 / 32.00 | 42.67% / 10.67% | 512.33 / 128.33 | 170.78% / 42.78% |
| T2M | 450 | 128.00 / 32.00 | 28.44% / 7.11% | 512.33 / 128.33 | 113.85% / 28.52% |

Mỗi full 67108860 B ≈64 MiB; mỗi lite 16777212 B ≈16 MiB. Tổng 8 bộ cộng số từ docs/NQOC_REPORT.md: 6 full384,33 MiB + winter128; 6 lite96,33 MiB + winter32. Độ chính xác NQOC chỉ .01 MiB như báo cáo nguồn. Đây là texture RGBA8+mip, chưa gồm geometry/world/driver/render targets hay FPS. 8 full vượt T1 và T2M; NQOE cần chính sách nhiều người dùng lite và đo world.

## A6 — preview và tự kiểm

NQOC preview.mjs/preview.html chạy qua adapter trong OUT để chọn profile/tên P7/P8 và thêm góc phải/lưng; không sửa source preview. Một browser trong một acquireGpu lease, ANGLE Metal: ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version). Ngày10:00, tone mapping game, FOV60, 1280×720, 3 m. T1/lite và T3/full; 160 shots = 2 bộ×2 tier×10 mẫu×4 góc (front,45°,right−90°,back180°); đủ 8 clips, Walk/Run25/75%, Sit mid; 4 crop tay phải2 m. Served SHA khớp manifest, 0 lỗi browser/HTTP/WebGL. preview/index.json ghi renderer/tier/camera/SHA.

Đã xem 4 contact sheets và 4 crop2 m (visual_review.json). Tư thế tại mẫu tự nhiên, không thấy lỗ lớn/spike/tà rủ; sọc nối trước/sau, cổ/zip/gấu/cuffs navy, sneakers trắng, P8 có ponytail; không tag/chữ thêm. FAIL: T1 có lốm đốm đen ở áo trắng/ngực/nách; logo thấy được nhưng nhỏ/mờ, crop2 m chưa đủ chứng nhận logo rõ. Navy numeric cũng chưa đạt. Ảnh tĩnh không thay seam/feet/stretch gate. Đây là tự kiểm của job, không phải owner/visual approval; không chứng nhận iPhone hay FPS.

## A7 — dry publish

NQOC_NOT_YET_PUBLISHED: OLD chưa có 12 đường dẫn NQOC (0/12); giữ nguyên OLD. Private index read-tree OLD, hash-object 4 GLB, write-tree `f0139787dd69`, dangling commit-tree `a1541d08e521`; diff đúng 4 A. Detached temp worktree tại base `7b0a9ffce026`, chỉ tạm đổi ASSETS_SHA và append 2 full paths vào N2_FILES. dl600 check_assets exit0, 2/2 “OK … lite OK”; file pin đã phục hồi, refsUnchanged=true. Symlink node_modules do job tạo được rm và kiểm không tồn tại; worktree/index đã dọn (cleanup.json). Không commit/update assets-storage, không fetch/push.

## A0–A9 — exits và hồi quy

| Gate | Exit/kết quả | Bằng chứng |
| --- | --- | --- |
| A0 | 0, 14 contract + 8 input SHA PASS | requires.json, inputs.json, preflight.log |
| A1 base | 1, assertion red; 25 pass/7 fail/0 skip | base_red.log, base_red_final.log |
| A1 final plain/preload | 0, mỗi lượt32 pass/0 fail/0 skip | final_tests.log, final_tests_preload.log |
| A2 | 0, 2 CPU Blender + 4 post | export_P7.log, export_P8.log, post.log |
| A3 | 1, 34 lỗi bắt buộc | audit.log, gates.json, metrics.json |
| A4 | 0, tar identical + verify | pack.log, pack_twice.json |
| A5 | 0, định lượng texture | texture_budget.json |
| A6 | 0 capture, tự kiểm FAIL | preview/index.json, visual_review.json |
| A7 | 0, 2 full/lite OK | dry_check.log, dry.json, cleanup.json |
| A8 regressions | 0, 59 pass/0 fail/0 skip | regression.log |
| A8 brand | 0, 0 content hits | brand.log |
| A8 selector | 1, lỗi hiện có/base-env theo đối chiếu dưới | test_select_run.log, base_env_*.log |
| A9 | PASS scope, chỉ WRITE_SET; 2 dòng cũ thay | scope.json, diff_stat.txt |

TEST_SELECT pass=919 fail=15 files=66 ms=1260316 skip=11

Selector --base ghim, --json rồi --run --no-cache, timeout5400s mỗi lệnh. Selection cuối 67/1778 tệp, full=false; không chạy full suite. TEST_SELECT_WAIT được chờ bình thường. Darwin quarantine là base/env, Linux CI chạy lại. Các test browser hiện có do selector chọn đã chạy headless như đã chọn; own new tests/gates không thêm browser ngoài A6 bắt buộc.

Đối chiếu detached base cho 15/15 lỗi hiện có trong selector (7 tệp, base/env, không dùng làm lý do NO-GO của asset): E10 còn box-default path ở tests/nqo/nqoc_build.test.mjs; E3b thiếu audit/herokit_keep_v1.json; NX86 thiếu prctl trên macOS; I1e scandir /proc; NX07/NX75 yêu cầu Linux supervisor; hai lỗi Pages kế hoạch dựng/check-login cùng bị source-text refusals có sẵn trên base. base_env_summary.json giữ tên lỗi và log đối chiếu; không sửa tools/source_text_context.mjs, tools/pre_c2c_content.mjs hoặc tools/build_pages.mjs để làm chúng xanh.

I1e để lại hai fixture giữ Node sống sau lỗi /proc: chỉ SIGTERM các PID do lượt selector này tạo, có ancestry tới tiến trình wrapper sở hữu và cwd trong worktree. Khi tái hiện base cũng chỉ dọn hai PID con có ancestry tới runner riêng và cwd trong jobs-out/NQOCW. owned_fixture_cleanup.jsonl/base_owned_fixture_cleanup.jsonl lưu PID/chain/cwd trước signal. Không signal theo tên/cổng/SHA hoặc đụng tiến trình job khác.

## A9 — phạm vi và từng dòng cũ thay đổi

Chỉ 4 source paths: tests/nqo/nqocw_build.test.mjs, docs/NQOCW_REPORT.md, tools/char/nqo/build.mjs và file thêm mới tools/char/nqo/winter_profile.mjs. tests/nqo/nqoc_build.test.mjs nguyên byte và xanh. Không sửa js/assets.js, export.py, preview source, shared text/build tools hoặc file ngoài WRITE_SET. Incidental: không có. Fixture mới commit: 0 bytes.

Mọi dòng sửa trong file có sẵn (2 deleted lines ≤6):

1. tools/char/nqo/build.mjs:10 (base:10), before: `export { packBundle, verify, ustar, untar } from './bundle.mjs';`; after: `export { packBundle, verify, bundleProfile } from './winter_profile.mjs';`. Ustar/untar vẫn re-export từ bundle.mjs ở dòng12. Wrapper chỉ thêm profile nqocw, mặc định delegate NQOC.
2. tools/char/nqo/build.mjs:23 (base:12), before: `const {main}=await import('./pipeline.mjs');`; after: `const {main}=await import(process.argv[process.argv.indexOf('--profile')+1]==='nqocw'?'./winter_profile.mjs':'./pipeline.mjs');`. Chỉ --profile nqocw chọn CLI bổ sung; default main nguyên pipeline NQOC.

Dòng thêm build:11–21 chỉ import adapter, P7/P8 region rows, logo-only decal rows và hàm áp bảng. winter_profile.mjs là file mới: profile inventory/schema/manifest, validator/pack delegating NQOC và selector mask cho bảng mới; không thay thuật toán màu/motion/packer chung. Lệnh CLI và synthetic regression bắt lỗi vòng import; không gọi post NQOCFU vốn cần crops/reference khác hợp đồng NQOCW. Các script orchestration/evidence nằm trong OUT, giữ source core read-only.

## Vướng gì / tính gì / cần quyết gì

- Vướng: 34 lỗi A3 (màu navy/quần, feet/seam nguồn, stretch, biên/ngoài-footprint sau JPEG) và tự kiểm A6 chưa đạt. Không đủ điều kiện publish bundle này.
- Tính: giữ code/profile/test và gói xác định byte để tái hiện; sửa dữ liệu/skin/motion và xử lý codec UV trong vòng được cấp phạm vi phù hợp, rồi chạy lại đủ gates. Không đổi ngưỡng/clamp/định nghĩa texel để lấy GO.
- Cần quyết: điều phối cấp vòng sửa source motion/skin/atlas hoặc đầu vào đạt chuẩn. NQOE chỉ lấy SHA bàn giao sau khi các lỗi bắt buộc hết; không cần publish trong job này.

## NQOCW (2026-11-14)

Default NQOC phải được kiểm cùng profile mới: table/profile extension không được đổi bundle12 cũ. Test module import chưa bắt được CLI top-level-await cycle, nên cần round-trip CLI verify thực. Raw decal isolation bằng 0 chưa chứng minh JPEG isolation; atlas islands kề nhau có thể nhận sai khác DCT. Stripe fraction đúng chưa chứng minh mọi biên đúng. Clip nguồn và preview tĩnh đẹp chưa thay được seam, feet hay stretch p99; nguồn quá tối có thể không đạt palette trong clamp L* đã cho phép. Ghi FAIL đầy đủ là điều kiện bàn giao trung thực.


</details>

STATUS: NO-GO: 8 vùng màu vượt gate; 7/8 crop speckle và chữ logo 0.7 m chưa đạt.
