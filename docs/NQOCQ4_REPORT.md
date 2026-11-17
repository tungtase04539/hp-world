# NQOCQ4 — hiệu chuẩn BASE và chặn đầu vào release 2b (2026-11-17)

Chưa tạo ứng viên. 16 preimage đã xác minh; hiệu chuẩn detector trên BASE đã chạy đầy đủ và đạt. Cổng đầu vào không đạt vì thiếu tám ảnh crop khái niệm gốc. Dừng trước sửa GLB, không thay thế thiếu đầu vào bằng số đo concept cũ. Không có tar, manifest thay thế, marker ứng viên, bản SAU hoặc gói để orchestrator phát hành.

Nhánh `mac/NQOCQ4`; BASE code ghim `d5d3464759205afd2d73020cf5d58c1bb8a2a3fa`. Bắt đầu 04:31:11 UTC, hard STOP 08:26:11 UTC (235 phút), `deadline-state.json` và wrapper riêng. GPU: **ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)**, một browser, gpulock, Metal. Không agent, cài đặt/tải ngoài, Meshy (0 credit), push, deploy, release, sửa runtime hay đổi ASSETS_SHA/pin.

## Đầu vào và 16 preimage / rollback

14 đường dẫn lấy từ R1 `9073cf7f5a87f03794ce3aa3ba1d5ec2421d860e`; hai P2 lấy từ plain-bar đã duyệt `76247b71f3fe1efbebd1c60a36cace698ab9333a`. Tất cả blob ID, SHA256 và byte được xác minh trước công việc asset khác bằng Git blob; không checkout asset. Tổng 126381372 byte. Hash manifest R1 `9c6a41f5bd3cb793e7dd948089a7f896f688332a026621de6e6d6d5cd22fc676`. Bảng này cũng là danh sách rollback; chưa có byte mới, mọi `changed=false`.

| Bộ/tier | Đường dẫn | Blob preimage | SHA256 preimage | Byte |
|---|---|---|---|---:|
| P4 full | `assets/n2/nq_cn_female.glb` | `573a47bfa07ec5eb92008085c313869720fd69be` | `7615b510cfe419342c73da2cf4937b12fe2a6a4366260923cf3d3eb2ca1b8846` | 12355228 |
| P3 full | `assets/n2/nq_cn_male.glb` | `bf415b5046d5ce6f4edfa5f7949df59ffff75ad0` | `cccc45bd32e0005550ab89afb00a2b28bc3abc45a6137c90b33d0ad7cb700f80` | 11322372 |
| P2 full | `assets/n2/nq_hs_female.glb` | `2d09ccce9a7c79d66ee3249b5f0ab5c65fb0f1c5` | `93a262d01b18c246519427abae199d4e9f3df42c80bb32ce0c6668ad3cf6744b` | 11180944 |
| P1 full | `assets/n2/nq_hs_male.glb` | `8f3ee6cec47d59a785e35c129474f00ba3cd12fb` | `644515256da8f7cac982a5d7869e4befff1e2c071aa95af27c8d2f904c136f45` | 10003624 |
| P8 full | `assets/n2/nq_hsw_female.glb` | `69c0bb948a959f3f1aad2849a992e8d910567686` | `a8ec75a289baf10c23175c755dcfe3f79d874305f1fb825c40bdc9ff318e076a` | 10761012 |
| P7 full | `assets/n2/nq_hsw_male.glb` | `3ad5d017501cf5e10851a577e868805230467829` | `f7f8cf0f804b7cacbd0af44fbc1fd1ff3b97338b5c168341944e72f1fe2dddb8` | 10607628 |
| P6 full | `assets/n2/nq_le_female.glb` | `15fdf36eec8c123172daf30de8c0cb0c1c90441c` | `1262c9412c501f57b8370109f4baff3401aaf22f6a7d4a2bee38c0a0b1361d58` | 9756572 |
| P5 full | `assets/n2/nq_le_male.glb` | `74a2f1974cf373010e218f0cb3216a6e9b6f9dff` | `a3c3ee7b9619cd84054a9f5d06ccaabff3fda402b9cd2b9b78ff0411ca5148de` | 10914308 |
| P4 lite | `assets_lite/n2/nq_cn_female.glb` | `6e202c9ccf4bc7742ee1b20fd2a083bc6e05069e` | `ebf0e2558670ef82daf20c71fcb0e7dd7f38c1f194da7f2f4190cd08b27a9642` | 5637544 |
| P3 lite | `assets_lite/n2/nq_cn_male.glb` | `89e53ba83edb7c663094f9fd34fa529964857cdb` | `1ed6b2458e0282e8499f8347407d659eef80495b566366c309719d69b47826e6` | 4902016 |
| P2 lite | `assets_lite/n2/nq_hs_female.glb` | `40da87251e0aacee1e7fe409031f19c9b6ab58ad` | `542451836894583009a154f109a92c0d6f66de8c5536f18fd6985e98d9bf22a0` | 5091800 |
| P1 lite | `assets_lite/n2/nq_hs_male.glb` | `5c7ec6ca58a1cea246707f0b8dbbfa02a22a7d75` | `d81a4e37104bbc6796bc16dc19f994b28b73ceebb85d27c1c8a3eaf8432a2eed` | 4542808 |
| P8 lite | `assets_lite/n2/nq_hsw_female.glb` | `df130daae77c46e9d689015074a5defad586790c` | `da97fd6c95c4d3aedec2be7740e134386e0a335a3fb1bd8529f56d7d8960fb0e` | 4884668 |
| P7 lite | `assets_lite/n2/nq_hsw_male.glb` | `3704f1958d601a67d7b99e90a9cb1bdcf94d8585` | `e5def52b631d828bcef32f2dcb360a04275d9cd7458042fd64095a96f41dfd40` | 4896192 |
| P6 lite | `assets_lite/n2/nq_le_female.glb` | `d0348aebefaf973651132691a9cdb29d67870729` | `db1bce5ee0c9b947b2897623886fc81af40c0ee2f17a850f61022b94aea1414e` | 4532904 |
| P5 lite | `assets_lite/n2/nq_le_male.glb` | `472b031cb40995106f3bf11af9ff20fec284ee3c` | `ea1f324e85378d0e0d65f41cfbaf9b34ac9b79ec9b69e403b0ea0776f6ad8b7c` | 4991752 |

`inputs.json` giữ 16 facts, tool gltfpack JS/WASM, export donor và mask nguồn đã kiểm hash. Font Be Vietnam Pro của ảnh owner được đối chiếu receipt cũ trong `owner/index.json`. Tám đầu vào thiếu dưới đây có hash kỳ vọng từ manifest; không tìm thấy ở vị trí đã ghi và các thư mục bằng chứng tiền nhiệm được task nêu. Câu hỏi về vị trí mới đã gửi; tại thời điểm báo cáo chưa có đường dẫn thay thế.

- `/Users/macstudio/hp-world-work/macq/jobs/NQOCQ2F/incoming/inputs/jobs-out/NQ2011/routeM/crops/NQO_P4_nq_cn_f/1_front.png`; SHA256 cần có `4f55d1b39d3d4b16e1966883eafe15ba7b30399ddff7608bd576f720e39e3be3`.
- `/Users/macstudio/hp-world-work/macq/jobs/NQOCQ2F/incoming/inputs/jobs-out/NQ2011/routeM/crops/NQO_P3_nq_cn_m/1_front.png`; SHA256 cần có `1b022447d4255b2405adba234bafda85f2416fe1c4023e083ed724f33ce89148`.
- `/Users/macstudio/hp-world-work/macq/jobs/NQOCQ2F/incoming/inputs/jobs-out/NQ2011/routeM/crops/NQO_P2_nq_hs_f/1_front.png`; SHA256 cần có `e1a8a741807d8a927236231a3e6515ffcf500da0298712ac0e2a372daab9ada1`.
- `/Users/macstudio/hp-world-work/macq/jobs/NQOCQ2F/incoming/inputs/jobs-out/NQ2011/routeM/crops/NQO_P1_nq_hs_m/1_front.png`; SHA256 cần có `5885262996b793b93d5389d4c3bbe316ab263f8c5a94c5ba5353060a31106cd4`.
- `/Users/macstudio/hp-world-work/macq/jobs/NQOCQ2F/incoming/inputs/jobs-out/NQ2011/routeM/crops/NQO_P8_nq_hsw_f/1_front.png`; SHA256 cần có `c1b9190c9422d3edf0c17a6742d4c0c23d5dd74aa8d3e29b1340377f937d2e98`.
- `/Users/macstudio/hp-world-work/macq/jobs/NQOCQ2F/incoming/inputs/jobs-out/NQ2011/routeM/crops/NQO_P7_nq_hsw_m/1_front.png`; SHA256 cần có `bbfef150b322846a4d55caa2c413ef397893835f962df77f1d3ddbe77908425e`.
- `/Users/macstudio/hp-world-work/macq/jobs/NQOCQ2F/incoming/inputs/jobs-out/NQ2011/routeM/crops/NQO_P6_nq_le_f/1_front.png`; SHA256 cần có `d41e8c9f7619e26d91fc1adc9e0c97bd6fdc62fd87094ee705542102e4baa03e`.
- `/Users/macstudio/hp-world-work/macq/jobs/NQOCQ2F/incoming/inputs/jobs-out/NQ2011/routeM/crops/NQO_P5_nq_le_m/1_front.png`; SHA256 cần có `6ddcac92b9de7c4817bf52794d76dff159ead5bb4bd754807d37e8881608fe94`.

## Thay đổi công cụ

- Sửa closure của preview NQOCQ3 để thực thi hàm `change` production sau NPCIDLE2; thêm camera gấu áo 1 m. Giữ runtime nguyên vẹn.
- Thêm công cụ NQOCQ4 để xác minh mixed preimage, khóa support logo/thanh P2, tạo mask từ BASE, chụp native, lấy anchor geometry, hiệu chuẩn và kiểm hash. Mask sleeve dùng vị trí xương BASE, không chọn theo weight ứng viên; tóc không nhận nhầm nhãn ở thân.
- Detector nhận cutoff trong đúng dải cho phép; giữ ring, màu và geodesic của detector cũ, thêm fault fraction và mask để tính T. Healthy/defect annotations chỉ dùng BASE, đã sửa tọa độ zipper và hai crop có vùng đo không hợp lệ trước freeze cuối; mọi lần thử giữ riêng dưới `calibration-attempt-*`. Freeze cuối đo control vải trên cả albedo/shaded, và ghép control với đúng mode/plate của hàng T; verifier kiểm cả mảng control, không chỉ cờ PASS.
- Build/pack NQOCQ3 nhận `--release 2b` hoặc schema calibration Q4; audit tự nhận schema Q4. Không còn đòi logo ideal Q3 ở nhánh này. Các bước này vẫn từ chối khi thiếu đầu vào, T/control/hash/identity không đạt. Engine sửa và audit ứng viên toàn phần **chưa được triển khai/không chạy**; không có success stub hoặc builder flag để cấp GO.

## Hiệu chuẩn BASE trước sửa

`baseline-preview/index.json`: 640 khung pose và 974 khung chi tiết; 864 khung quality = 288 nhóm × 3 lần. Đủ torso/sleeves/back/legs, albedo/shaded/mask, tóc shown/hidden/mask trên hai nền. Native 1280×720, DPR1, FOV60, ngày10, quality2m; ảnh anatomy1m. GLB/PNG/mask/camera/tier đều gắn hash. Không lỗi browser; browser, server và GPU lease đã đóng.

Freeze cuối `calibration.json` SHA256 **`04f178847d0b228fa16fbb9ef77c91271e20f4bfc7fb0e29322cde722908c3dc`**, read-only + sidecar. Hash tool/annotation được chụp trước đo và kiểm lại sau đo. 160 hàng crop có T số; 52 control (vải albedo/shaded và tóc trên cả hai nền), mỗi control ba lần; 192 kiểm RGB nền đạt. Công thức nguyên vẹn `T=max(1/A,Cmax+3*MAD)≤0.005`; A≥1000 cho vải, A≥100 cho tóc; không trung bình hóa crop. Cmax là giá trị xấu nhất của healthy cùng loại/tier/mode/plate với hàng đo, không lấy màu ứng viên. Cutoff nhỏ nhất trong lưới thử BASE (vải/exterior bước0.25, interior bước0.5), không tuyên bố cực tiểu liên tục ngoài lưới. Lượt shaded-only và lượt gộp sai mode được lưu để truy vết, không dùng làm kết quả cuối.

| Loại/tier | Cutoff chọn | Control | Số trial | Hàng T | Min–max T |
|---|---|---|---:|---:|---|
| cloth full | `{"cloth":8.75}` | PASS | 4 | 64 | 0.002677376–0.004476276 |
| cloth lite | `{"cloth":8.5}` | PASS | 3 | 64 | 0.003403676–0.004084411 |
| hair full | `{"exterior":4.25,"interior":12.5}` | PASS | 67 | 16 | 0.004081633–0.004081633 |
| hair lite | `{"exterior":3,"interior":14.5}` | PASS | 6 | 16 | 0.004098361–0.004098361 |

DetectorPass=true, InputPass=false, RepairAuthorized=false. 11 negative controls: ridge6px/speckle3px, fleck tóc2px ở trong và ngoài cho cả hai tier; xóa/đóng khung badge; dịch một đỉnh ngón tay donor thật 1cm. Tất cả phải bị từ chối; ngón tay được kiểm bằng `protectedSurfaceWitness` và `skinInvariant` trên GLB đột biến trong bộ nhớ, healthy donor phải đạt trước. Đây là kiểm độ nhạy trên BASE, không phải audit final byte.

`legacy_strict.json` chạy hàm NQOCQ2 nguyên vẹn ở 8/3/12 trên cùng frozen mask, repeat0. Đã có 160 hàng, 138 hàng đỏ theo luật cũ. Không gọi các score ở cutoff đã chọn là legacy strict.

## Bảo vệ logo/thanh P2

Q3 logo/tag được loại khỏi việc này theo quyết định NQOCQ4. `protected_regions.json` giữ mask BASE của logo tay phải P1/P2/P7/P8 và thanh P2, gutters, hash mask; proof mip gồm RGBA8 premultiplied 2×2 đến1×1. Proof hiện tại là preimage so với chính nó, **chưa phải chứng minh bảo vệ trên final candidate**. Test mới bắt cả thay đổi alpha và thay đổi xa support truyền đến mip1×1. `nqtagbar.test.mjs` đã đạt6/6 cả plain/preload trên hai P2 preimage được duyệt; final P2 bytes chưa tồn tại nên gate final NOT RUN.

## Geometry BASE và Q1–Q6

Giữ nguyên anchor gốc, ba lần noise0; coverage100% chỉ trong tập winter legacy đã freeze. Chưa có census toàn bộ vải hem/sleeve, không nhận coverage của subset làm Q6 toàn phần.

| Bộ/tier | Cạnh legacy | p99 | Max | Noise |
|---|---:|---:|---:|---:|
| P8 full | 11915 | 3.723130260 | 10.705098596 | 0 |
| P7 full | 12490 | 1.985697940 | 5.762635759 | 0 |
| P8 lite | 4305 | 3.734177905 | 9.801873771 | 0 |
| P7 lite | 5903 | 1.942007670 | 4.206308081 | 0 |

Midface loss cả8 lite bằng0. Đối chứng core finger/neck với full donor dưới đây là chẩn đoán thiếu triangle; không tự gọi mọi triangle thiếu là lỗi mới hoặc tuyên bố đã khôi phục.

| Lite | Midface mất | Core finger/neck thiếu / full |
|---|---:|---:|
| P4 lite | 0 | 1365/1430 |
| P3 lite | 0 | 2116/2328 |
| P2 lite | 0 | 1570/1612 |
| P1 lite | 0 | 2136/2458 |
| P8 lite | 0 | 1632/1723 |
| P7 lite | 0 | 1871/2114 |
| P6 lite | 0 | 1073/1089 |
| P5 lite | 0 | 2328/2557 |

| Cổng | Trạng thái cuối |
|---|---|
| Q1 | Đã hiệu chuẩn detector BASE; final ridge/UV crack,48 color row,≥80% reduction,witness clearance NOT RUN. |
| Q2 | Hai nền đúng và control BASE đạt; final IoU/wisp/zero fleck/≥80% reduction NOT RUN. |
| Q3 | Loại khỏi scope; chỉ chuẩn bị bảo vệ logo/thanh đã duyệt, chưa có final proof. |
| Q4 | Có donor/midface BASE và negative ngón tay thật; sửa P2/P4/P6 lite, skin delta/junction/calls final NOT RUN. Calls final phải≤BASE, không cộng logo draw. |
| Q5 | 16 preimage qua facts16; chưa audit final structure/triangle/height/byte/memory. |
| Q6 | Tái hiện anchor winter; exhaustive identities,128 raw+production actions/edges/N1 và6 fallback P3/P4/P6 final NOT RUN. Không waiver winter. |

Không repair hoặc encode GLB thay thế, double-build, final audit, replacement tar/manifest hoặc overlay. GLB đột biến chỉ tồn tại trong bộ nhớ để kiểm negative. Các file ứng viên yêu cầu bởi spec chưa được tạo; không chèn marker ứng viên vào báo cáo.

## Kiểm thử và selector

| Lượt | Pass | Fail | Skip | Exit | Bằng chứng |
|---|---:|---:|---:|---:|---|
| Mới plain | 10 | 0 | 0 | 0 | `own-plain.tap` |
| Mới preload | 10 | 0 | 0 | 0 | `own-preload.tap` |
| BASE plain | 5 | 5 | 0 | 1 | `base-regression-plain.tap` |
| BASE preload | 5 | 5 | 0 | 1 | `base-regression-preload.tap` |
| P2 plain (preimage) | 6 | 0 | 0 | 0 | `approved-p2-bar-plain.tap` |
| P2 preload (preimage) | 6 | 0 | 0 | 0 | `approved-p2-bar-preload.tap` |

Hồi quy mới đỏ trên code BASE thật ở5 assertion công cụ (cutoff vải/interior/exterior, chặn cutoff ngoài dải và closure preview); không phải lỗi import, timeout hay skip. Đây không thay thế bộ asset-quality red/green bắt buộc trên ứng viên. Test mới tự nạp register ở câu đầu và import module repo động. Kiểm syntax MJS/inline module bằng `node --input-type=module --check < file`: xem `syntax.log`.

`SELECTOR_FULL_SKIPPED`: tests/nqo/fixtures/nqocq4_annotations.json được 75 test dùng (> 40). Spec cấm full suite; giữ selection gốc, hợp closure API cho toàn bộ thay đổi và từng file, thêm test mới và `tests/char/nqtagbar.test.mjs`; giữ Darwin quarantine, serial/exclusive và test slot toàn Mac. Closure chọn 133/1992, chạy 132, quarantine 1. Không dùng `--files-from` che FULL. Timeout selector≥90 phút, không tính chờ slot là lỗi.

`TEST_SELECT pass=1475 fail=18 files=132 ms=1745621 skip=19`

- `tests/a14_phone_icons.test.mjs`: **SCRATCH_FIXED** — Lượt đầu readFileSync gặp symlink E của chính job (EISDIR). Đã unlink đúng link, giữ bằng chứng; current chạy lại9/9, BASE9/9. Không tính là base/env; đối chứng `base-logs/tests_a14_phone_icons.test.mjs.log`.
- `tests/e3b_buildings.test.mjs`: **base/env** — Cùng ENOENT audit/herokit_keep_v1.json, cùng assertion keepFates trên BASE ghim; đối chứng `base-logs/tests_e3b_buildings.test.mjs.log`.
- `tests/nx20_hermetic_inputs.test.mjs`: **base/env** — Cùng snapshot G5b: actual -0.7253087079993067, expected -0.7253087079993069; hai lỗi gồm wrapper trên BASE. Không nới so sánh float; đối chứng `base-logs/tests_nx20_hermetic_inputs.test.mjs.log`.
- `tests/nx86_mackit_negative_fixture.test.mjs`: **base/env** — Cùng bốn ca supervisor Python gọi prctl không có trên Darwin (dlsym symbol not found); đối chứng `base-logs/tests_nx86_mackit_negative_fixture.test.mjs.log`.
- `tests/pages/build_pages.test.mjs`: **base/env** — Cùng assertion byte assets/art/cde/D_portrait_man_ga.webp:10650 !=42648 trên BASE. Chưa kết luận nguyên nhân codec; không sửa build_pages/pin ngoài task; đối chứng `base-logs/tests_pages_build_pages.test.mjs.log`.
- `tests/tools/tsport_test_select.test.mjs`: **base/env** — Cùng hai ca F2: primer host nhận job=NQOCQ4 trong khi oracle đòi job=-; môi trường selector đang giữ SEM_HELD làm config null. Giữ nguyên slot/serial/exclusive; đối chứng `base-logs/tests_tools_tsport_test_select.test.mjs.log`.
- `tests/v2/i1e_activation.test.mjs`: **base/env** — Cùng ENOENT scandir /proc trong processRows của i1_boot_smoke; cleanup chỉ fixture riêng, có kiểm live ancestry/cwd trước từng signal; đối chứng `base-logs/tests_v2_i1e_activation.test.mjs.log`.
- `tests/v2/nx07_migration_scope.test.mjs`: **base/env** — Cùng hai target migration bị supervisor NX75 từ chối Linux /proc/prctl trên Darwin; đối chứng `base-logs/tests_v2_nx07_migration_scope.test.mjs.log`.
- `tests/v2/nx75_migration_fixture_lifetime.test.mjs`: **base/env** — Cùng startup-not-held sau35s và ba ca Linux supervisor refusal; cả bốn ca tái hiện trên BASE; đối chứng `base-logs/tests_v2_nx75_migration_fixture_lifetime.test.mjs.log`.

Lượt selector gốc ở trên được giữ nguyên. A14 ban đầu gặp `EISDIR` do symlink scratch `E` của chính job; đã unlink đúng symlink, không xóa thư mục bằng chứng. Đây là lỗi scratch đã xử lý, không quy thành base/env. `scratch-link-cleanup.json` và lượt chạy bù dưới đây giữ đối chứng.

Lượt gốc cũng có skip hiện hữu do cờ R0, Python/Pillow và default gltfpack Linux. Chạy bù A14 sau cleanup và hai tệp đóng gói với `GLTFPACK_MODULE` trỏ đúng JS/WASM đính kèm; không cài thêm package. Không lấy các skip này làm bằng chứng quality PASS.

| Chạy bù | Phase | Exit | Kết quả | Bằng chứng |
|---|---|---:|---|---|
| `tests/a14_phone_icons.test.mjs` | current | 0 | `TEST_SELECT pass=9 fail=0 files=1 ms=1787` | `supplemental-logs/current_tests_a14_phone_icons.test.mjs.log` |
| `tests/nqo/nqoc_build.test.mjs` | current | 0 | `TEST_SELECT pass=32 fail=0 files=1 ms=546` | `supplemental-logs/current_tests_nqo_nqoc_build.test.mjs.log` |
| `tests/nqo/nqocq2_quality.test.mjs` | current | 0 | `TEST_SELECT pass=31 fail=0 files=1 ms=577` | `supplemental-logs/current_tests_nqo_nqocq2_quality.test.mjs.log` |

Darwin quarantine là base/env, CI laptop chạy lại Linux. Danh sách và log đầy đủ ở `selection.json`, `selection-closure.json`, `test-select.log`, `base-classification.json`. `selection-final-coverage.json` đối chiếu lại graph cuối với tập đã chạy. Không chạy full suite.

Selector có chọn test browser hiện hữu `tests/v2/fixtures/nxjc/rendered.test.mjs`: đã chạy headless bằng probe `tools/qa/nxj_origin_viewports.mjs`, qua gpulock/ANGLE Metal. Test mới của job chỉ chạy Node. Không dùng hạn chế “Node-only” của test mới để bỏ test browser do selector chọn.

Fixture I1e của lượt selector gặp lỗi census process trên Darwin và để lại hai process con riêng. Đã xác minh ancestry sống đến controller của lượt này và cwd trong worktree trước **mỗi** SIGTERM, xử lý con sâu nhất trước; không tìm/kill theo tên, port hay SHA. Bằng chứng `selector-process-diagnosis.json`, `selector-fixture-cleanup.json`. Lượt BASE cũng dọn đúng hai process fixture riêng bằng cùng kiểm tra, ghi `base-fixture-cleanup.jsonl`. Checkout BASE riêng và symlink scratch E đã được dọn; `cleanup-check.json` xác nhận không còn process công việc, loại riêng host công cụ Codex đã nhận diện và không signal host này.

## Ảnh owner và khả năng tái tạo

`owner/P1.jpg`…`P8.jpg` và `owner/tong_quan.jpg`, tất cả≤2000px rộng, caption tiếng Việt bằng HTML/font thật; nguồn ảnh GPU Metal được gắn hash trong `owner/index.json`. Có mặt trước/sau full/lite2m, gấu winter1m và ngực/tay P2 lite1m. Đây là **BASE chẩn đoán**, có ghi chưa có SAU; một số frame BASE toàn thân bị cắt bàn chân. Chưa đủ bộ TRƯỚC|SAU để owner phê duyệt. `owner/tom_tat.txt`7 dòng, không SVG text.

Tái tạo vào OUT mới trong paths được phép, mọi lệnh đi qua deadline wrapper:

1. Import `verifyInputs`, `freezeProtected`, `freezeGeometry` từ `tools/char/nqocq4/{inputs,protected,geometry}.mjs`; đặt MAC_ATTACH_DIR đúng inputs job và gọi lần lượt với OUT.
2. `node tools/qa/gpulock.mjs run -- node tools/char/nqocq4/preview.mjs --out OUT`.
3. `node tools/char/nqocq4/calibration.mjs --out OUT` (exit1 nếu vẫn thiếu crop).
4. `node tools/char/nqocq3/build.mjs build --release 2b --out OUT` và `pack --release 2b --out OUT`: phải dừng ở prerequisite, không logo ideal.
5. `node tools/char/nqocq3/audit.mjs --out OUT`: exit1, audit nhận schema Q4 và liệt kê cổng chưa chạy. Chưa có lệnh regenerate/publish ứng viên đạt.

## Ngoài WRITE_SET (cần thiết)

Không có thay đổi code ngoài WRITE_SET.

## Test oracles updated

Không sửa assertion hiện hữu.

## Incidental

Không có incidental edit.

## Tự duyệt và bàn giao

`self_review.md` phân biệt PASS/FAIL/NOT RUN cho từng Q/A, requires/provides, read-only hash, cleanup, brand và diff. `ci_brand_grep`, diff-check, syntax, phạm vi và bản sao báo cáo được ghi log riêng. Không commit E/GLB; chỉ tools/tests, báo cáo và một mục KNOWLEDGE. Chưa đáp ứng deliverable asset release2b; không xin waiver hoặc phát hành preimage làm ứng viên.

STATUS: NO-GO: thiếu tám crop khái niệm gốc; chưa sửa 16 GLB và chưa có audit/gói ứng viên release 2b.
