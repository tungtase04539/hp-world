# NPCQBpinF — ghim NPCQB 23545943, khóa test và đo native Mac

Kết luận: **NO-GO**. FPS tương đối đạt ở cả T1/T2, nhưng T1 vượt ngân sách tris/GPU ở mọi view; T2 vượt mức tăng GPU memory kế thừa tại hai view và tăng shader program trong crowd. Vì cổng hiệu năng FAIL, giữ nguyên literal pin cũ trong NX300 theo đúng điều kiện sửa. Ảnh còn vi phạm URL lite ở P6 T2/T3 và giới hạn phủ bàn chân nêu dưới.

NPC_LITE_T1: FAIL
NPC_LITE_T2: FAIL
IPHONE_CHECK: OWNER_PENDING

BASE: `0dfdfb2a4ffe025c22ab1ebe4441841ae548fbe8`; nhánh `mac/NPCQBpinF`. E: `/Users/macstudio/hp-world-work/jobs-out/NPCQBpinF`. Mọi diff/control dùng BASE ghim này, không dùng ref noibo local. Commit cuối được ghi trong `E/commit.txt`. Không push, deploy, fetch, cài đặt, restart dịch vụ hoặc sửa assets-storage.

## A0–A3: xuất bản, pin và test fails-on-base

Đã đọc CLAUDE.md, KNOWLEDGE.md, báo cáo NPCQBFU và spec gốc qua MAC_ATTACH. 11 REQUIRES nguồn trên BASE đạt; test mới chưa có trên BASE. `git merge --no-ff fix/NPCQBpin` đầu việc trả `Already up to date.`: ref local là `6dcafab2858787129359bef6e88e5fcb3623bca7`, thuộc lịch sử LTSTADaFU, không có pin/test/báo cáo mô tả trong job. Đã dựng lại đúng thay đổi được phép trên nhánh hiện tại; không fetch hay sửa nhánh khác. Bằng chứng: `requires.json`, `attachments.json`, `census.txt`, `xd3d.json`.

Objects local đầy đủ: `23545943032b3dbdb0c66c1fcd4019b8ca086d08` → parent `29f55cf8c9503df4a52d5a077bcf6a0fbc598787` → pin cũ `0120be106238e95d8db230ce960061a1defa15ec`. 48/48 blob khớp bytes/SHA-256 của manifest. Manifest SHA-256 `3b2048e0162f4fa6b287a282c073bdea5fa232d7dc1fd1bfa87643b02239d2c6`; tar SHA-256 `38e86c1e9c21ad4846aafba172a7a0f0fbf079d86948c3b5faca38be7cd47da7` khớp chứng thực `PUBLISHED.json` và báo cáo nguồn. Không có console log xuất bản riêng trong attachment; không tạo dòng `ASSETS_PUBLISHED` giả, không đọc/tạo `final_gate.log`.

| Hạng mục | Trước | Sau / kết quả |
| --- | --- | --- |
| ASSETS_SHA | 0120be106238e95d8db230ce960061a1defa15ec | 23545943032b3dbdb0c66c1fcd4019b8ca086d08 |
| 48 lite NPC4 GLB | 34,656,720 bytes | 54,755,068 bytes; +20,098,348 bytes (19.17 MiB) |
| Diff assets-storage | 0120be10 → 23545943 | đúng 48 M NPC4 lite + 12 A KTX2 xd3d |
| ASSET_MB full / lite / mobile | 916 / 285 / 285 | 916 / 304 / 304; 91 URL |
| check_assets | node tools/check_assets.mjs | exit 0; check_assets.log |

`js/assets.js` chỉ đổi một literal. `js/assetsizes.js` được tái sinh bằng `node tools/gen_assetsizes.mjs`, không sửa tay, cùng commit với pin. 12 KTX2 GBDC đi kèm chưa được js/content trên BASE dùng (`git grep gfx/tex/xd3d` rỗng). Check assets xác nhận GLB full/lite, 436 audio, 1.684 horizon và 478 KTX2; ref origin/assets-storage local vẫn cũ nhưng objects của pin mới hợp lệ, không fetch.

Test mới tự chứa 48 literal path/bytes/hash/tris/components/openEdges/maps, không đọc E/attachment; chỉ dùng local git objects và header PNG/JPEG, không sharp/gltfpack. Bốn test kiểm tra full-mesh parity, hash/bytes, ancestry/diff và meshopt/topology/maps. `GIT_NO_LAZY_FETCH=1`; thiếu object đi qua `envSkip('NPCQBPIN_STORAGE')` với gitHas. Kết quả strict cuối không có skip.

| Lệnh / bằng chứng | Pass / fail / skip | Kết luận |
| --- | --- | --- |
| BASE + test cuối; base-red-final.log | 0 / 4 / 0 | đỏ đúng: NPCQBpin npc4_P1_l0_f0.glb lite=1850 full=6746 |
| HP_TEST_STRICT=1 node --test tests/npcqbpin_publish.test.mjs; pin-plain-final.log | 4 / 0 / 0 | PASS plain |
| HP_TEST_STRICT=1 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/npcqbpin_publish.test.mjs tests/net/firstload.test.mjs; pin-preload-final.log | 12 / 0 / 0 | 4 publisher + 8 firstload PASS |
| node --import ./tests/net/register.mjs --test tests/net/firstload.test.mjs; firstload-final.log | 8 / 0 / 0 | PASS lệnh yêu cầu |
| node --test tests/pages/nx300_static_pin.test.mjs; nx300-plain-final.log | 33 / 1 / 0 | FAIL có chủ ý giữ khóa khi perf FAIL |

NX300 lỗi duy nhất: `NX300: actual client pin and part size remain unchanged without importing client modules`, actual 23545943, expected 0120be10. Không sửa test này để làm xanh khi cổng chưa đạt.

## A4: roots và tính toàn vẹn phép đo

A = detached BASE, B = snapshot commit thử `1dac0b3cd8740913edf7e8802ab05969adb8981c` với pin mới và sizes đã sinh. Shared có 2.798 tệp; từng root dùng symlink per-file, riêng 48 lite NPC4 là file thật từ pin của root. `roots.json` chứng minh HTTP 200 của `/assets_lite/npc4_P6_l0_f0.glb`:

| Root | Bytes | SHA-256 |
| --- | --- | --- |
| A | 877616 | 358e448b8a080703236018f3aba22ccd215417eb622643bb167206d9a747e165 |
| B | 1302372 | 7d412e7ef9e956a88dff944b3955bbb2417852d7e317a09e015c88f3c37e590b |

Runtime B bằng runtime commit cuối; khác biệt sau snapshot chỉ ở test/report. `runtime-hashes.json` và `measurement-audit.json` xác nhận npc4/main/mapdata/budget/perf_gate/perf_gate_lib/launch/KNOWLEDGE giữ nguyên BASE; observer không đổi trong phép đo. Các lần setup/capture thử lỗi được giữ riêng trong log/`first-pass`; bảng này dùng bộ roots và ảnh cuối đã kiểm chứng, không dùng lần thử lỗi.

Tất cả phép đo GPU thật qua `node tools/qa/gpulock.mjs run -- …`, Chrome nối tiếp, native ANGLE Metal; GPU thực: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. Không dùng SwiftShader/D3D11 cho số đo. Viewport 1280×720, DPR 1, seed 314159, time=10/timefreeze=1/weather=clear/aq=0; `qaTier=n` được assert và quality=lite ở T0/T1. Profile giải quyết lần lượt T0/T1/T2/T3, source `provisional-tier`. Dùng loopback port 0/ephemeral theo MAC HOST RULES binding, thay dải 18220–18239 trong spec cũ. Mỗi raw window/boot/ảnh có tier, GPU, profile, root và URL; summary perf giữ schema gốc, bổ sung `npcqbpinContext` suy ra sau đo.

## A5: ảnh 3 m và crowd ABBA

42 PNG, 21 cặp A/B cùng camera/FOV, 168 crop 200% (face/hair/hem/shoes). Metadata cuối: `shots/index.json`, `shots/pairs.json`, `shots/crops.json`, `shots/visual-review.json`. P6 gần Nhà hát, P3 walker đang hoạt động và rider dùng model/material do runtime chọn; named `tour_toan` T2/T3 giữ cùng `/assets/npc4_P4_l2_f1.glb` và cùng SHA. Camera ngang ngực 1,3 m, cách 3 m, frontal và +45°; FOV 50° người đứng/55° rider, giống nhau trên A/B. Chỉ khi chụp chi tiết: dừng simulation/mixer.timeScale=0 giữ pose, giấu các NPC4 khác; rider được tách ra khỏi xe để thấy body. Crowd/perf không áp dụng fixture ảnh này.

Đã xem bốn contact sheet B `shots/review_B_1.png` … `_4.png` (84 crop). Không thấy shard/gap/spike rõ ở vùng hiển thị. **Giới hạn:** 30/42 bounding box chiếu vượt đáy viewport khoảng 15–57 px; 15 crop giày B chỉ phủ một phần, nên full-silhouette review chưa đạt. Không kết luận phần bị cắt là sạch. Các crop mặt chỉ kiểm tra lỗi hình học thô; nghệ thuật S, seam miệng/mũi và duyệt owner không nằm trong job.

| Tier | Ảnh B không named | Đối chiếu manifest lite | Kết luận URL |
| --- | --- | --- | --- |
| T0 | 1 | PASS | tất cả lite |
| T1 | 6 | PASS | tất cả lite |
| T2 | 6 | FAIL | P6 chọn full ở cả 2 góc |
| T3 | 6 | FAIL | P6 chọn full ở cả 2 góc |

P6 T2/T3 thực tế dùng `/assets/npc4_P6_l0_f0.glb` do chính sách near hiện có; đây là bất đồng với giả định spec rằng mọi unnamed đều lite. Không ép useLite hay sửa npc4 để che kết quả. P3/rider và P6 T0/T1 dùng lite, tris/components/openEdges/maps khớp manifest; full P6 hợp lệ nhưng không đạt hợp đồng URL lite. Named full A/B không đổi; mọi cặp camera khớp.

Bốn khung owner tại `/Users/macstudio/hp-world-work/jobs-out/NPCQBpinF/owner/`:

- `B_T1_P3walker_threequarter_3m.png`
- `B_T1_P6crowd_front_3m.png`
- `B_T2_P6crowd_threequarter_3m.png`
- `B_T3_P3walker_front_3m.png`

Crowd: đúng 20 boot độc lập (T1 ABBA×2, T2/T3/T0 ABBA×1); hai view mỗi boot, mỗi view 30 s sau modelLoads flat ≥3 s trong ≤20 s. Tổng 40 window, tất cả settled, không lỗi JS. `crowd_T*.json` + `crowd_raw/` giữ stats trước/sau và mẫu 1 s, near/mid/rider thiếu model, memoryDeferred, source variants, bytes fetched và programsDelta. Bảng là trung vị các lượt; FPS/p1 tính từ rendered frames, không lấy 1/frame_p95.

| Tier/profile (Metal) | View | FPS mean/p1 A → B | Tris p95 M A → B | GPU MiB p95 A → B | Programs A → B | A5 body gate |
| --- | --- | --- | --- | --- | --- | --- |
| T1/T1 | opera_crowd | 51.85/32.68 → 52.13/31.80 | 1.261 → 1.321 | 351.30 → 362.31 | 102 → 102 | PASS |
| T1/T1 | traffic_street | 51.40/33.22 → 51.46/33.28 | 1.238 → 1.248 | 335.84 → 341.76 | 107 → 107 | PASS |
| T2/T2 | opera_crowd | 52.68/31.20 → 52.94/30.72 | 2.624 → 2.715 | 1101.97 → 1111.32 | 215 → 216 | FAIL |
| T2/T2 | traffic_street | 51.35/32.57 → 51.83/32.28 | 2.621 → 2.660 | 1085.71 → 1097.34 | 219.5 → 221 | FAIL |
| T3/T3 | opera_crowd | 53.23/30.00 → 53.38/29.94 | 4.256 → 4.313 | 1160.50 → 1169.60 | 215 → 214 | PASS |
| T3/T3 | traffic_street | 51.88/30.67 → 51.96/31.30 | 4.232 → 4.246 | 1125.42 → 1138.09 | 219.5 → 219 | PASS |
| T0/T0 | opera_crowd | 50.59/31.91 → 51.08/32.16 | 1.214 → 1.239 | 325.76 → 329.03 | 102 → 102 | PASS |
| T0/T0 | traffic_street | 50.49/32.21 → 50.69/32.79 | 1.153 → 1.164 | 312.41 → 317.04 | 107 → 107 | PASS |

| Tier | View | Model-less A → B | Deferred A → B | NPC4 texture MiB A → B / limit | Lite variants A → B | Crowd drawn estimate A → B | GLB MiB fetched total A → B |
| --- | --- | --- | --- | --- | --- | --- | --- |
| T1 | opera_crowd | 1.5 → 1 | 8 → 6 | 30.67 → 30.67 / 32 | 8 → 8 | 9 → 9.5 | 16.14 → 21.43 |
| T1 | traffic_street | 0 → 0 | 8 → 6 | 28.67 → 28.67 / 32 | 8 → 8 | 0 → 1.5 | 16.87 → 24.80 |
| T2 | opera_crowd | 0 → 0 | 0 → 0 | 58.67 → 56.67 / 64 | 8.5 → 8 | 13 → 11 | 10.14 → 13.69 |
| T2 | traffic_street | 0 → 0 | 0 → 0 | 60.67 → 60.67 / 64 | 9 → 9 | 3.5 → 1.5 | 10.48 → 14.76 |
| T3 | opera_crowd | 0 → 0 | 0 → 0 | 92.67 → 92.67 / 96 | 11 → 11 | 15.5 → 14.5 | 17.95 → 22.26 |
| T3 | traffic_street | 0 → 0 | 0 → 0 | 92.67 → 92.67 / 96 | 11 → 11 | 7 → 3 | 17.95 → 22.26 |
| T0 | opera_crowd | 0 → 0.5 | 3.5 → 2 | 22.67 → 22.67 / 24 | 5 → 5 | 3.5 → 3 | 13.61 → 15.61 |
| T0 | traffic_street | 0 → 0 | 3.5 → 2 | 22.67 → 20.67 / 24 | 5.5 → 6 | 0 → 0.5 | 15.53 → 18.99 |

Texture ratio B/A ≤1,05 và limits 24/32/64/96 MiB đều đạt; missing/deferred B−A ≤1 đều đạt. Programs T2: opera +1, street +1,5 >0 ⇒ FAIL; các tier khác không tăng. T3 B tris 4,246–4,313M <6M và GPU 1138,09–1169,60 MiB <1536 ⇒ cap trực tiếp PASS, không cần inherited. Giá trị lịch sử 6,56M trong spec không được dùng thay số đo. Drawn count là ước lượng bảo thủ từ model visible và điểm root/head trong frustum; resident variants đếm source lite thực sự giữ trong map, không lấy số lượng toàn catalog.

## A6: perf_gate T1/T2 đủ năm cặp

Sáu view cố định trước đo: Nhà hát; hai tọa độ A22G ledger; top 3 của d13Views được đếm trên A: pano_055_h000=28, pano_007_h090=5, cam_spawn=5 (`view-census.json`, `crowd_views.json`). Mỗi tier 20 fresh boot ABBA×5 × 6 view =120 hàng, valid=120, invalid=0, 120/120 FPS window khớp đúng n frame của sampler. Hai tier có GPU timer WebGL2 thật, 0 lỗi JS. `perf_t1/perf.csv`, `perf_t2/perf.csv`, metadata/boot_*.json giữ số liệu gốc; `gate-analysis.json` tính các ngưỡng, không coi tool exit 0 là PASS.

Đã chạy tuần tự qua gpulock:

```sh
node --import E/perf-preload.mjs tools/qa/gfx/perf_gate.mjs --pairs 5 --tier 1 --a-root E/base --b-root E/final --views E/crowd_views.json --out E/perf_t1
node --import E/perf-preload.mjs tools/qa/gfx/perf_gate.mjs --pairs 5 --tier 2 --a-root E/base --b-root E/final --views E/crowd_views.json --out E/perf_t2
```

`perf-preload.mjs`/`perf-observer.mjs` trong E chỉ thêm đọc tier/GPU/NPC state và bắt đúng cửa sổ rendered-frame của stats.window; không sửa code sampler, budget hoặc ngưỡng trong repo. FPS mean =1000×n/ΣframeMs; p1 là nghịch đảo p99 frameMs. Với mỗi cặp ABBA lấy median hai A/hai B rồi median năm tỉ số hoặc mức giảm; tài nguyên là median 10 lượt mỗi side, dùng resolved profile row.

### T1 / profile T1 / Apple Metal

| View | Paired frame p95 B/A | FPS drop % | FPS A → B | Tris A → B | GPU MiB A → B | A6 |
| --- | --- | --- | --- | --- | --- | --- |
| opera_crowd | 0.99481 | 0.02136 | 59.993 → 59.972 | 1.23978e+06 → 1.29655e+06 | 348.88 → 359.87 | FAIL |
| a22g_ledger_1 | 1.00000 | 0.00368 | 59.998 → 59.999 | 1.16344e+06 → 1.17329e+06 | 337.08 → 339.41 | FAIL |
| a22g_ledger_2 | 1.00266 | 0.00059 | 59.977 → 59.997 | 1.21215e+06 → 1.22197e+06 | 335.01 → 337.24 | FAIL |
| pano_055_h000 | 1.00000 | 0.00578 | 59.997 → 59.993 | 1.23311e+06 → 1.29132e+06 | 349.59 → 361.25 | FAIL |
| pano_007_h090 | 1.00767 | 0.00021 | 59.997 → 59.995 | 1.45983e+06 → 1.46476e+06 | 330.10 → 330.55 | FAIL |
| cam_spawn | 0.98990 | 0.00815 | 59.994 → 59.992 | 1.2275e+06 → 1.26853e+06 | 349.00 → 355.26 | FAIL |

### T2 / profile T2 / Apple Metal

| View | Paired frame p95 B/A | FPS drop % | FPS A → B | Tris A → B | GPU MiB A → B | A6 |
| --- | --- | --- | --- | --- | --- | --- |
| opera_crowd | 0.96018 | -0.10141 | 59.915 → 59.982 | 2.58648e+06 → 2.65954e+06 | 1098.89 → 1109.33 | FAIL |
| a22g_ledger_1 | 1.00883 | 0.03565 | 59.987 → 59.960 | 2.49331e+06 → 2.51287e+06 | 1085.85 → 1090.52 | PASS |
| a22g_ledger_2 | 1.00879 | -0.00952 | 59.984 → 59.990 | 2.76083e+06 → 2.78033e+06 | 1089.46 → 1094.04 | PASS |
| pano_055_h000 | 0.88036 | -0.02416 | 59.978 → 59.991 | 2.57875e+06 → 2.66143e+06 | 1112.40 → 1125.09 | FAIL |
| pano_007_h090 | 1.00000 | 0.07294 | 59.978 → 59.982 | 2.88755e+06 → 2.90215e+06 | 1081.19 → 1082.96 | PASS |
| cam_spawn | 0.98242 | -0.00065 | 59.986 → 59.991 | 2.56524e+06 → 2.59943e+06 | 1092.84 → 1098.88 | PASS |

T1: cả sáu frame ratios ≤1,05, FPS drop ≤5%, GPU Δ≤16 MiB; **cả sáu B tris >1e6 và GPU >300 MiB ⇒ FAIL**. A cũng vượt cap, nhưng spec chỉ cho ngoại lệ inherited ở T2/T3; không nới sang T1.

T2: tất cả frame ratios ≤1,08, FPS drop ≤8%, tris B <4e6. A/B GPU đều vượt 1024 MiB, nên áp dụng đúng inherited Δ≤0,8 MiB×resident lite variants:

| View | GPU Δ MiB | Resident lite variants B | Δ limit MiB | Kết quả |
| --- | --- | --- | --- | --- |
| opera_crowd | 10.4442 | 8 | 6.4000 | FAIL inherited |
| a22g_ledger_1 | 4.6758 | 8 | 6.4000 | PASS inherited |
| a22g_ledger_2 | 4.5758 | 9 | 7.2000 | PASS inherited |
| pano_055_h000 | 12.6921 | 10 | 8.0000 | FAIL inherited |
| pano_007_h090 | 1.7676 | 9 | 7.2000 | PASS inherited |
| cam_spawn | 6.0405 | 9 | 7.2000 | PASS inherited |

Hai view FAIL inherited: opera +10,4442 >6,4 MiB; pano_055 +12,6921 >8 MiB. Bốn view còn lại PASS inherited; không có tris inherited được sử dụng. FPS đạt trên Apple M5 Ultra không thay đổi các thất bại tài nguyên này.

| Thứ tự và mốc UTC | Kết quả / bằng chứng |
| --- | --- |
| A5 → diag/waterbfs/tour → A7 xong trước perf | a7-complete.json; timeline.json |
| diag trên B, gpulock | exit 0, hpReady 7658 ms; 132 vehicles/18 walkers, invariants 0, NPC4 không invalid/overCap; diag.log |
| waterbfs trên B | exit 0, 5 route reachable; waterbfs.log + waterbfs/water_debug.png |
| tour trên B, gpulock | exit 0, NO JS ERRORS, 27 PNG đã xem trong tour-review-{1,2,3}.png; một số view chuẩn bị cây/cầu che, không suy ra landmark đều thông thoáng |
| T1 2026-11-13T22:14:48.849Z → 2026-11-13T22:39:47.357Z | exit 0 thu đủ dữ liệu; gate FAIL |
| T2 2026-11-13T22:39:47.357Z → 2026-11-13T23:05:49.896Z | exit 0 thu đủ dữ liệu; gate FAIL |

A7 hoàn tất trước perf lúc 22:14:48.780Z; không chạy lệnh job khác trong khoảng đo 22:14:48.847Z–23:05:49.897Z. Chỉ poll tiến trình đang chạy và cập nhật người dùng. Mọi lệnh dài có timeout; perf mỗi tier 2100 s, selector 5400 s.

## A7: regression và test_select

Đã chạy nguyên danh sách regression A7 (11 tệp, strict, preload register, test-concurrency=1). HEAD cuối: 90 tests, 67 pass/18 fail/5 skip; BASE không có tệp mới: 86 tests, 64 pass/17 fail/5 skip. 17 lỗi giữ nguyên gồm fixture gltfpack thiếu (`/work/attach/A2G-in/gltfpack/library.js`), census/env-contract có sẵn. Lỗi thêm duy nhất là NX300 khóa literal; bốn test publisher mới đều xanh. Bằng chứng: `regression-final.log`, `base-regression.log`, `census-fixed.log`.

```sh
HP_TEST_STRICT=1 timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 0dfdfb2a4ffe025c22ab1ebe4441841ae548fbe8 --json --no-cache
HP_TEST_STRICT=1 timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 0dfdfb2a4ffe025c22ab1ebe4441841ae548fbe8 --run --no-cache
```

TEST_SELECT pass=7946 fail=45 files=693 ms=5092940 skip=19

`selection.json`: selected 694/1739, full=false; không chạy full suite. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là /proc base/env; thực chạy 693 tệp. Selector có chờ slot, không dùng việc chờ làm NO-GO. Các browser-driven test có sẵn được chạy headless theo selector; chúng không phải phép đo GPU Metal của A5/A6.

Đối chiếu exact (file, test name) của 45 lỗi selector: **44 tái hiện trên BASE, 1 lỗi thêm NX300** (`test-comparison.json`). Control logs `base-selector-{cpu,browser,v2,pages,lm,server,fuzz}.log`, `base-i1e.log`, `base-fuzz-isolated.log`. Nhóm 44 gồm cả lỗi môi trường macOS/Linux và lỗi baseline/fixture có sẵn; không gọi tất cả là lỗi môi trường. NX140 valid-sequence có độ nhạy fixture: chạy gộp BASE từng xanh, nhưng chạy isolated BASE/HEAD cùng thất bại startup child exit 1, stdout/stderr rỗng; giữ cả hai bằng chứng `base-fuzz-isolated.log`/`head-fuzz-replay.log`. Không lấy lỗi chỉ tái hiện trên BASE làm lý do NO-GO cho deliverable.

Một fixture I1e của selector lỗi đọc /proc rồi để lại hai child của chính job, gây chờ. Chỉ SIGTERM hai PID sau khi xác minh ancestry sống về shell job và cwd đúng worktree, leaf trước parent; `selector-fixture-cleanup.json`, `selector-owned-tree.json` lưu bằng chứng. Control BASE dùng cleanup giới hạn descendants/cwd (`owned-fixture-cleanup.jsonl`). Không kill theo tên, port, SHA hoặc process của job khác. Các lệnh regression/control/selector đã kết thúc trước perf; lệnh plain NX300 bổ sung chạy sau khi cả hai perf kết thúc. Selector bao phủ phiên bản test rộng hơn; sau khi chốt bốn case cuối và env contract, đã chạy lại plain/preload, firstload và toàn regression chỉ định; không đổi runtime sau selector.

## A8, phạm vi, rollback và owner

Chỉ bốn tệp có diff: `js/assets.js`, `js/assetsizes.js`, `tests/npcqbpin_publish.test.mjs`, `docs/NPCQBpin_REPORT.md`; đều trong WRITE_SET mở rộng. NX300 không đổi theo nhánh FAIL. Incidental: none. Không sửa mapdata, npc4, tools, content, KNOWLEDGE; không thêm UI text. `measurement-audit.json` kiểm tra hash read-only; `cleanup.json` xác nhận đã gỡ đúng E/base, E/final, E/base-tests và E/shared, giữ evidence, không chạm worktree khác. `self_review.md` ghi PASS/FAIL từng mục, `final-audit.json` ghi scope/diff/report hash; working tree sạch sau commit.

Rollback bằng `git revert <commit trong E/commit.txt>`: trả pin về 0120be10 và sizes lite/mobile về 285 cùng nhau. Commit được giữ để review dữ liệu và thay đổi; **NO-GO không cho phép thông qua pin**. Không có yêu cầu push/deploy trong job.

Owner iPhone: dùng bản local được owner phục vụ qua LAN với `http://<host-lan-ip>:<port>/?qa=1&bench=1&timefreeze=1`; URL là mẫu, không có public deployment. Chủ máy chọn IP/port của phiên riêng khi thử. Chưa thử iPhone; Chrome T1 trên Apple GPU không tương đương iOS. T0 chỉ smoke, T3 chỉ crowd; chưa có perf_gate T3. Bốn ảnh owner và bằng chứng Mac không phải duyệt owner/art/iPhone.

Vướng gì: T1 cap tuyệt đối không đạt, T2 memory delta và programs tăng, P6 near T2/T3 chọn full; ảnh giày phủ chưa trọn. Tính gì: đã đo đủ A5 ABBA và A6 năm cặp trên sáu view, không nới ngưỡng hay sửa runtime ngoài WRITE_SET. Cần quyết gì: owner cần xử lý ngân sách/chính sách near/programs trong job có phạm vi phù hợp, chụp lại khung đủ chân và chạy lại cổng trước khi mở khóa NX300; iPhone do owner kiểm tra. Không thực hiện nghệ thuật S trong job này.

## NPCQBpin (2026-11-14)

Bài học: kiểm tra live-pin assertion trước repin; sinh assetsizes từ đúng pin trong cùng commit; không suy lite từ tier mà phải ghi URL/source thực tế. Với FPS cần bắt đúng rendered-frame window thay vì đổi p95 thành mean. T1 không có inherited exception; T2 phải tính delta theo resident variants thực, không dùng số lịch sử. Xác minh cả bounding box trong viewport trước khi duyệt crop giày. REQUIRES nguồn và publication JSON phải được phân biệt với raw console log. KNOWLEDGE.md giữ nguyên, bài học chỉ ghi trong báo cáo này.

STATUS: NO-GO: T1 vượt tris/GPU cap; T2 vượt inherited GPU delta và tăng programs; cổng ảnh chưa đạt, NX300 giữ khóa
