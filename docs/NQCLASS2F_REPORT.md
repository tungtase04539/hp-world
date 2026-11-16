# NQCLASS2F — chín ảnh trường riêng, một bảng Hoàng Thế Thiện

Base ghim: `f580e59986a6411a9c7cb44f66ee86c076f966cd`. Nhánh: `mac/NQCLASS2F`. Ngày 16/11/2026. E = `/Users/macstudio/hp-world-work/jobs-out/NQCLASS2F`.

Đã xử lý các finding theo override chủ dự án/orchestrator 18:06 và `CLASS2_SELFCHECK.md`: chín nguồn ảnh gốc khác nhau cho chín khung; chỉ một bảng danh nhân; slot dự phòng hiện ảnh trường và giữ `namesakePhoto: null`. Chữ bảng lớn hơn, cân giữa; N062 được xoay thẳng; bộ chủ dự án có ảnh N049 thật và camera đã fit. Ngân sách hình học và texture giữ đúng base.

Lệnh tiền điều kiện `git merge --no-ff fix/NQCLASS2` trả `Already up to date`: ref Mac này đang ở `2d971731e` (NQCLASS1F). Đã tìm và kiểm bản NQCLASS2 hoàn tất `e9d17a3b8` trên `mac/NQCLASS2`, rồi merge no-ff bằng `cb932db10` trước khi sửa. Commit triển khai NQCLASS2F: `974463a0add5b5cadf97355e7ec5147c2a49e835`. Mọi diff/đối chứng dùng base ghim, không dùng ref noibo cũ.

## Ảnh và nội dung khung

Chọn phương án sprite JPEG được task cho phép: một file `assets/nq/school_photos/school_wall.jpg`, 306×411 px, quality 80, **37.251 bytes**, SHA-256 `c5f481697610c43006dfd0f1e8df1141ce1502af071223dc72fbb34a6fdacca5`. Chín vùng 102×137 px khớp khung 0,29×0,39 m, cover-crop giữ tỷ lệ. Bỏ JPEG N062 đơn cũ. Manifest có đúng một include đích danh cho sprite; không dùng glob ảnh rộng vì build guard chỉ cho miễn ảnh đích danh. Hai subtraction regex và PHOTO_OK pin đúng file này.

| Khung | Nguồn | Chủ thể crop |
|---|---|---|
| gallery_00 | N037 | Mái nhà đồng hồ, cửa chớp phía trên |
| gallery_01 | N038 | Vườn sân và thân cây |
| gallery_02 | N039 | Gốc cây, bồn cây, hành lang phía sau |
| gallery_03 | N040 | Hoa leo, cửa sổ loggia |
| gallery_04 | N062 | Cửa xanh và pilaster; xoay **5,5° CCW** |
| gallery_05 | N065 | Cây sân và bồn trồng nhìn từ tầng trên |
| gallery_06 | N070 | Mái hiên và tán cây |
| gallery_07 | N104 | Cờ, trời và sân nhìn từ trên |
| gallery_08 | Tự viết | Bảng thông tin Hoàng Thế Thiện duy nhất |
| gallery_09 | N116 | Giếng trời; giữ id và `namesakePhoto: null` |

`PROVENANCE.json` ghi từng nguồn, hash gốc, kích thước, crop box sau rotation, góc rotation, sprite box và quyền “owner's own photo 14/11/2026, owner-permitted texture”. Mọi texture lấy từ `*_original_nopeople.jpg` đính kèm. Đã mở từng crop, contact sheet và sprite cuối: vùng chọn không có người, brand đọc được, biển số hoặc slogan. Những phần đó trong ảnh toàn cảnh đã bị loại. N042/N066/N083/N106 không chọn; lý do cụ thể có trong ledger (thẻ/biển chữ, xe/biển số hoặc trùng chủ thể với ảnh đã chọn). Không dùng ảnh web của danh nhân.

Tên bảng VI/EN qua `contentTable → contentText/uiWrap → drawUiText`. Font title 38→46 px (+21%), body 30→37 px (+23%); tính chiều cao nhóm sau wrap để cân giữa, sao/ribbon tự vẽ đặt dưới chữ. Giữ đủ ba thông tin owner yêu cầu: Hoàng Thế Thiện (1922–1995); tên khai sinh Lưu Văn Thi, lớn lên ở Hải Phòng; Anh hùng Lực lượng vũ trang nhân dân. Không dùng placeholder “sẽ bổ sung” vì override mới yêu cầu fill kín bằng ảnh trường.

Inventory `E/frames.json` ghi đủ mười khung lớp, portrait/corner/đồng hồ, các bảng hành lang và 12 panel/15 mốc phòng truyền thống. Nội dung lịch sử thật giữ nguyên; hội trường không có placeholder khung ảnh. Chín khung trường không lặp nguồn hoặc vùng ảnh.

## Atlas, tải ảnh và ngân sách

Chia đôi riêng bốn tile ảnh cũ, thêm bốn region; mặt chữ vẫn giữ toàn bộ độ phân giải. `atlasFaces` nhận region chuẩn hóa tùy chọn; mọi caller khác giữ mapping mặc định. Một `Image` cho sprite và một cho portrait, có guard `typeof Image === 'function'`, không nối ảnh vào `ready`. Tracker xóa handler/src, dọn map và chặn callback muộn. Ảnh chỉ được vẽ vào atlas phòng hiện có, không tạo texture hoặc draw call riêng.

`E/budgets.json`: base và candidate bằng nhau từng trường ở cả bốn tier. Các hard gate nq02_rooms không sửa.

| Tier | Draw calls base → sau | Triangles base → sau | Atlas cạnh | Texture objects base → sau |
|---|---|---|---|---|
| T0 | 22 → 22 | 8.886 → 8.886 | 1024 | 3 → 3 |
| T1 | 22 → 22 | 10.550 → 10.550 | 1024 | 3 → 3 |
| T2 | 23 → 23 | 13.078 → 13.078 | 2048 | 5 → 5 |
| T3 | 23 → 23 | 13.878 → 13.878 | 2048 | 5 → 5 |

## Kiểm thử và bản dựng

| Kiểm tra / log trong E/logs | Kết quả |
|---|---|
| focused-plain.log và focused-preload.log | Mỗi chế độ **76 đạt / 0 lỗi**: nqclass1, nqclass1f, nqclass2, nq02_rooms, nq02_readability, nq14_tour và hai rgclean slice |
| slices-final-plain/preload.log | Sau dọn CRLF ở hai dòng sửa: mỗi chế độ **22 đạt / 0 lỗi**; git diff --check sạch |
| regression-base-plain/preload.log | Test mới chép nguyên vào detached pinned base: mỗi chế độ **0 đạt / 4 lỗi** đúng phần chưa có: frame assignments, provenance, namesake copy, sprite loader |
| regression-before-fix.log; regression-after-fix.log | Hồi quy cũng đỏ trên NQCLASS2 đã merge; tập primary/lifecycle/budget sau sửa **5 đạt / 0 lỗi** |
| contract-links.log | **26 đạt / 0 lỗi**; validateCell bốn phòng hợp lệ; toàn đồ thị giữ đúng finding base `nq_hoi_truong:mc_spot: unreachable point`, đối chứng validation(-base).json |
| i18n-content.log, i18n-js.log, brand.log | Cả ba exit 0; content 408 files / 167 findings baseline; JS 9036 strict findings baseline; brand content 0 hits |
| build-delivery.json; build-phocang.log | Plan/build **default và phocang đều errors=[]**, mỗi bản 4.460 files; JPEG trong cả hai dist trùng từng byte/hash bản commit |
| native-capture.log | **7 runs, errors=[]**, tất cả chín nguồn loaded; Metal, GPU lock |

Test `tests/nq/nqclass2.test.mjs` tự nạp register ở câu lệnh đầu, import repo động, đạt cả plain và `--import ./tests/net/register.mjs`. Kiểm marker JPEG không EXIF/XMP/IPTC, giới hạn bytes/dimensions, nguồn được phép, chín vùng UV không chồng nhau, cover-crop, layout VI/EN, load không chặn ready và dispose đúng một lần. Không giảm body floors, ngân sách, baseline i18n hay guard thương hiệu.

Helper gom hai full build vào cùng một process đã OOM sau khi default thành công (`build-validate.log`, exit 134). Phocang được chạy lại trong process riêng có timeout, exit 0; `dist-default` và `dist-phocang-final` đều hoàn tất và được kiểm byte. Lỗi helper được lưu nguyên; không đổi build checker để xử lý nó. Chỉ scratch/lock của lần build lỗi này đã được dọn, ghi trong discarded-build-scratch.json.

## Selector và lỗi base/env

Đã chạy lệnh yêu cầu với timeout 5700 giây và HPW_NO_DEPLOY=1:

```text
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base f580e59986a6411a9c7cb44f66ee86c076f966cd --run
TEST_SELECT_INFO base=f580e59986a6411a9c7cb44f66ee86c076f966cd changed=14 selected=526/1913 full=no graph_ms=519 parsed=5444 reparsed=0
TEST_SELECT pass=5160 fail=22 files=525 ms=3168299 skip=35
```

Lượt nguyên gốc bị fixture I1e `/proc` giữ sống; cùng ca base cũng mắc. Đã lưu log nguyên gốc, kiểm ancestry/cwd của từng PID do phiên này tạo trước khi dừng (`owned-process-stop-audit.json`). Chạy lại bằng wrapper E `selector_force_exit.mjs` theo ngoại lệ NQCLASS1, chỉ thêm `--test-force-exit` vào child Node test. Không đổi selector hoặc danh sách chọn; không chạy full suite. Log cuối `E/logs/test-select.log`, exit 1 vì **22 ca base/env** (gồm bốn cancelled). `E/selector-failure-comparison.json` đối chiếu đủ 22/22 tên ca, error message và actual/expected với cùng base; chỉ chuẩn hóa PID và hậu tố scratch. Không có failure riêng của deliverable. Toàn bộ 526 file được chọn, chạy 525 file và bỏ một file Darwin theo policy. TEST_SELECT_DARWIN_SKIP của watchdog là base/env theo runner Mac. Mọi test browser có sẵn được chọn vẫn chạy headless như selector yêu cầu.

| Tệp / số ca selector | Đối chứng cùng base ghim |
|---|---|
| tests/nqcampus4c_detail.test.mjs / 2 | base-env-first.log: cùng assertion task 4M 1b về night switch, ngoài phạm vi lớp |
| tests/nx86_mackit_negative_fixture.test.mjs / 4 | base-env-first.log: cùng lỗi Darwin thiếu prctl |
| tests/v2/i1e_activation.test.mjs:153 / 1 | base-env-first.log: cùng ENOENT scandir /proc |
| tests/v2/nx07_migration_scope.test.mjs / 2; nx75_migration_fixture_lifetime.test.mjs / 4 | base-env-v2.log: 3 đạt / 6 lỗi, cùng supervisor Linux/subreaper hoặc chờ startup-held không thể khởi chạy trên Darwin |
| tests/pages/build_pages.test.mjs:263 / 1 | base-env-pages.log: cùng ảnh assets/art/cde/D_portrait_man_ga.webp 10650 ≠ 42648 bytes |
| tests/pages/rgclean3g_slice.test.mjs:193,243 / 2 cancelled | base-env-rgclean3g-full.log: 4 đạt / 2 cancelled, cùng “Promise resolution is still pending but the event loop has already resolved”; selector tính hai ca này vào fail |
| tests/nq/nqname_identity.test.mjs:151,176 / 2 cancelled | base-env-nqname.log: cùng hai ca VM import pending/event loop resolved trên pinned base |
| server/test/i1a_economy.test.js:51 / 1 | base-env-server-final.log: cùng mkdtemp /work/i1a-restart-* ENOENT |
| server/test/i1e_internal.test.js:31 / 1 | base-env-server-final.log: cùng thiếu /proc/self/task/<pid>/children |
| server/test/nx140_gateway_seq_fuzz.test.js:18,33 / 2 | base-env-server-final.log: cùng minimizedReplay.verified false ≠ true cho hai ca throw/reject; không đổi bounds hoặc harness |

Plan sau thêm báo cáo: **15 file đổi, 526/1913 được chọn, full=false; added=[] / removed=[]** so với plan chạy. Bằng chứng selector-with-report.json và selector-plan-diff.json. Không có SELECTOR_FULL; không chạy full suite. Hai dòng CRLF trong slice test đã được dọn và 22 ca của chúng chạy lại đạt ở cả plain/preload; thay đổi này không thêm file test được chọn.

## Bộ chủ dự án và tự kiểm

`E/owner/K_tuong_anh.jpg`: ảnh N049 thật ở cột 1 | game T3 | game T1. `K_can_canh.jpg`: đủ mười khung. `K_danh_nhan.jpg`: cụm bốn khung và bảng danh nhân. `K_dien_thoai.jpg`: view T1 390×844. `K_tom_tat.txt`: bảy dòng tiếng Việt. Đã mở cả bốn sheet cuối, crop và sprite; ghi trong `E/visual-self-check.json`. `E/owner-integrity.json` xác nhận hash của chín ảnh nguồn khớp ledger, kích thước/hash bốn JPEG sheet và bảy dòng tóm tắt.

Camera N049 lấy nguyên bảy tham số đính kèm `jobs-out/NQCLASS1F/mac/evidence/owner_fits.json`, Euler YXZ; tám tie projection khớp 1e-8 px. RMS fit gốc **39,66128824529044 px ở 1448×1086**, không fit lại/warp. Reference đính kèm `N049_20261114_130949_aiclean.jpg` chỉ nằm trong sheet so sánh E, không đưa vào texture hoặc dist.

Capture dùng builder lớp thật, font thật, light/Image thật trong scoped Three stage; mọi GPU qua `tools/qa/gpulock.mjs`, ANGLE **Metal / Apple M5 Ultra**, port 0. `owner/capture.json` ghi tier, GPU, hash nguồn/reference, camera, trạng thái ảnh và dispose. Hash của cả năm file mã/content/sprite chụp hình đã được đối chiếu lại, vẫn trùng worktree cuối. Hai PMREM cache texture của renderer còn ổn định sau dispose; texture do room sở hữu đã được Node gate kiểm dọn đủ. Hai lần thử harness trước (assert PMREM về 0 và audio 404 ở still stage) được giữ trong capture-attempt1/2; capture cuối mute public audio setting và errors=[]. Đây là ảnh cell, không chứng nhận full-city boot, âm thanh hoặc FPS toàn game.

## Test oracles updated

Không cập nhật oracle ngoài WRITE_SET. Các pin trong phạm vi thay đổi tối thiểu đúng hành vi được ủy quyền:

| File:line | Trước → sau | Quyết định |
|---|---|---|
| tests/nq/nqclass1.test.mjs:123–124 | Một portrait Image → hai Image (portrait + sprite); gọi thử callback muộn của cả hai sau dispose | NQCLASS2 loader vào atlas; thay đổi đã có từ NQCLASS2 được merge |
| tests/nq/nqclass2.test.mjs:42,92,120,148 | Tám khung dùng N062 / hai board → chín nguồn khác nhau / một board / spare hiển thị N116; font, UV, provenance và lifecycle chặt hơn | Override 16/11 18:06 + CLASS2_SELFCHECK |
| tests/pages/build_pages.test.mjs:223 | PHOTO_OK N062.jpg → school_wall.jpg | Phương án một sprite JPEG trong finding 1 |
| tests/pages/rgclean3b_slice.test.mjs:338; rgclean3d_slice.test.mjs:224 | Subtract chính xác một include N062.jpg → school_wall.jpg, giữ vị trí và why | Manifest một include; spec yêu cầu đúng một subtraction regex mỗi test |

## Incidental

Không có edit incidental ngoài WRITE_SET.

Mã và báo cáo commit trên nhánh riêng; không push/deploy/release, không repin ASSETS_SHA, không cài/fetch, không đọc auth home/credential, không sudo, không child agents. Checker tools source_text_context/pre_c2c_content/build_pages không sửa. Chỉ dùng worktree, đầu vào đính kèm và E theo task.

STATUS: GO
