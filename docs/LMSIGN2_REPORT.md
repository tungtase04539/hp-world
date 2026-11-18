# LMSIGN2 - Biển địa danh Men cảng

Ngày 19/11/2026. Nhánh giao việc: `mac/LMSIGN2`. Base duy nhất: `c271a3356bf892c0a14f71ca663ece675ef35cc6` (LMSIGN1 trên hotfix line).

Đã hoàn tất sáu mục của LMSIGN2: mặt biển theo thiết kế đính kèm, hình học 1,9 x 0,95 m, font tiếng Việt và đổi ngôn ngữ trực tiếp, ánh sáng đêm dưới ngưỡng bloom, giao diện thẻ, và audit lại toàn bộ vị trí. Giữ đúng 29 biển đang hoạt động của LMSIGN1; cả vị trí, cao độ và hướng đều trùng base ở TIER 1 và TIER 3.

Bằng chứng ngoài Git: `/Users/macstudio/hp-world-work/jobs-out/LMSIGN2/`. Mở [gallery trước/sau](/Users/macstudio/hp-world-work/jobs-out/LMSIGN2/evidence.html), [đối chiếu thiết kế](/Users/macstudio/hp-world-work/jobs-out/LMSIGN2/game-vs-design.png), [ngân sách A/B](/Users/macstudio/hp-world-work/jobs-out/LMSIGN2/paired-budgets.json). Bản báo cáo này được sao chép nguyên byte tới `E/LMSIGN2_REPORT.md` và thư mục kết quả.

## Thay đổi

- `js/lm/place_sign_face.js`: tích hợp `place_sign_face.candidate.js` từ MAC_ATTACH, giữ bảng màu, mười biểu tượng, bố cục và typography Men cảng. Giữ các export LMSIGN1 sử dụng; thêm hàm huy hiệu dùng chung cho thẻ. Bỏ thao tác reset transform của candidate để không phá atlas. Mọi tên/phụ đề vẫn qua `contentTable`/`contentText`, `uiSlice`, `drawUiText`; không vẽ trực tiếp chuỗi nội dung.
- `content/places/info.json`: chỉ thêm `kindIcon` và `subtitle.vi/en` cho 33 mục. Trường `kind` đã là nhãn song ngữ nên được giữ nguyên. Không đổi tên, mô tả, facts, nội dung game hay nguồn; không thêm năm. Phụ đề dùng loại công trình thực tế, chẳng hạn Nhà hát thành phố / City theatre. Năm 1912 trong ảnh mẫu không được đưa vào nội dung.
- `js/lm/place_signs.js`: bảng 1,9 x 0,95 m, tâm cao 2,06 m, ngả sau 8 độ; hai cột gang bán kính 0,035 m, cách nhau 2,02 m; quả cầu đỉnh, mái gờ, hai chân đá; tổng cao 2,7 m. Gộp hết vào một `InstancedMesh`, một material, một atlas; giữ `noCull` và ID instance ổn định. Mặt sau men trơn, khung/cột/đá dùng vertex color và không phát sáng.
- Font: chờ `FontFaceSet.load` cho Baloo 2 800 và Be Vietnam Pro 600 bằng mẫu có dấu Việt, gồm Ễ/Ờ, rồi chờ `fonts.ready` mới hiện biển. VI -> EN -> VI vẽ lại cùng texture; hash atlas trở về đúng giá trị ban đầu ở cả hai tier. Ngày/đêm chỉ repaint khi qua ngưỡng, không upload mỗi frame.
- Đêm: tiếp tục đăng ký vào `world.signMats`; giá trị 0,55 của daynight nhân màu emissive tuyến tính 0,45/0,55 thành 0,45. Giữ bù exposure `1,18 / exposure` hiện có trong post.js; không thêm PointLight. Mặt ngày phục hồi nguyên vẹn sau đổi đêm -> ngày.
- `js/ui/place_card.js`, `css/place_card.css`: bo 24 px / 28 px ở tấm đáy; padding 32 / 24; rộng 440 px; tiêu đề Baloo 2 28/32, ngang 24/28; huy hiệu 48; icon facts 32/18; khối Trong game nền teal-soft; hai cột facts ở màn ngang. Dùng selector `#placeCard` để thắng skin dialog cũ. Giữ E/tap, khoảng cách, modal blocking, focus, Escape, nội dung và hành vi; dùng facts thật, không thêm hàng mẫu hoặc hành động chưa có.
- Collider chỉ tác động tại hai cột mảnh; khoảng giữa mở, tuyến xe/NPC không đổi. Kiểm thêm toàn bộ bao chiếu bảng/mái/đế bằng các đĩa chồng nhau và giữ trống trục cửa. Đây là kiểm tra cho hình học lớn hơn; không có biển nào phải đổi neo.
- `KNOWLEDGE.md`: append 10 dòng; byte phần cũ giữ nguyên. `js/main.js` giữ nguyên byte và đúng 1798 dòng. Không sửa NQ, builder địa danh, server, checker, manifest hoặc các tệp ghim hash.

## Bằng chứng GPU và vị trí

Chrome headless, `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`, qua `node tools/qa/gpulock.mjs run -- ...`, HTTP localhost cổng cấp phát tự động. Không dùng renderer phần mềm. Ảnh trước dùng năm tệp sản phẩm đúng từ base qua HTTP overlay; ảnh sau dùng mã hiện tại.

Đủ tám địa danh: Nhà hát lớn, Ga Hải Phòng, Chợ Sắt, Quán Hoa, Bảo tàng, Nhà thờ, Sân Lạch Tray, THPT Ngô Quyền. Mỗi phía có 24 ảnh: PC TIER 3 1280x720 lúc 12:00 và 19:30; điện thoại `qaTier=1` 932x430 lúc 12:00. Các contact sheet trước/sau: `compare-t3-12.png`, `compare-t3-19.5.png`, `compare-t1-12.png`. `game-vs-design.png` đặt biển trong game cạnh phần Nhà hát của ảnh `preview_day.png` đính kèm.

Thẻ cuối cùng: `audit-final/audit-card-{1280x720,932x430,430x932}-{vi,en}.png`. Màn PC, ngang và dọc đều nằm trong viewport; nút đóng 44x44; focus ở nút; thân thẻ cuộn khi cần. E, tap thật, nút bàn tay, chặn chuyển động khi modal mở và Escape đều đạt; drag và tap ngoài 12 m không mở thẻ. VI/EN đổi trực tiếp trên thẻ đang mở.

Đã chạy lại nguyên bản công cụ LMSIGN1, không sửa công cụ:

```sh
timeout 900 node tools/qa/gpulock.mjs run -- node tools/qa/lmsign_audit.mjs --out /Users/macstudio/hp-world-work/jobs-out/LMSIGN2/audit-final --phase audit --tiers 3,1 --ids opera,station,market,quanhoa,museum,cathedral,svd_lachtray,thptnq --cards
```

Audit kiểm toàn bộ 29 biển ở mỗi tier, không chỉ tám địa danh chụp ảnh: 29/29 đặt được, 0 unplaced; `walkable=true`; `road/water/insideSolid/obstructed/stairs/crossing=false`. Sai số cao độ tối đa 0 m; sai số hướng tối đa 0,000001708 độ; khoảng cách tâm tới mép đường nhỏ nhất 0,805934 m. Kiểm bao chiếu mới cũng đạt cho từng biển, không đè mép đường/khối đặc/trục cửa. Bốn mục nội dung ngoài tập 29 biển đang hoạt động giữ nguyên phạm vi LMSIGN1.

Các phiên before, final, audit-final và đo ngân sách đều có **0 page errors**. Checkout local thiếu một số GLB/audio/horizon, tạo HTTP 404 giống nhau trên base và nhánh; không nhận đây là kiểm chứng đầy đủ asset production. Ảnh dọc còn màn nhắc xoay có sẵn phía sau dialog.

## Ngân sách và đêm

Đo GPU A/B liên tiếp trong cùng một cảnh, cùng camera và trạng thái; lượt bỏ biển trước/sau có counters giống nhau. Đây là phép đo delta draw call, không dùng chênh lệch whole-frame giữa hai phiên có actor khác nhau.

| Phép đo | LMSIGN1 | LMSIGN2 | Chênh lệch |
| --- | ---: | ---: | ---: |
| TIER 3, tổng draw call trong cùng cảnh | 390 | 390 | 0 |
| TIER 1, tổng draw call trong cùng cảnh | 484 | 484 | 0 |
| Draw call riêng cho 29 biển, mỗi tier | 1 | 1 | 0 |
| TIER 1 atlas RGBA, 29 biển | 491.520 B | 838.656 B | +347.136 B |
| TIER 3 atlas RGBA, 29 biển | 4.194.304 B | 4.409.600 B | +215.296 B |
| TIER 1 atlas RGBA, đủ 33 mục | 497.664 B | 942.592 B | +444.928 B |
| Tam giác cho 29 biển, mỗi tier | 754 | 8.004 | +7.250 |

Giới hạn +0 draw call và tối đa +500.000 B atlas ở TIER 1 đều đạt, kể cả đủ 33 mục. Một atlas không mipmap; vẽ nháp 512x256 / 256x128 rồi thu vào ô 256x128 / 108x54, có gutter 2 px. Phần tăng tam giác là hai cột, quả cầu, mái gờ và chân đá đã gộp.

`final-hdr.json`: đọc pixel half-float trực tiếp trên GPU với đúng đèn cảnh, chỉ lớp biển, 19:30 và exposure 4, ở cả tám địa danh. Ngưỡng bloom = 0,87/4 = 0,2175; luminance lớn nhất 0,1642594, kênh lớn nhất 0,1861573; số pixel biển vượt ngưỡng = 0. Giữ tone mapping và cơ chế bù ánh sáng hiện có trong sản phẩm. Các phép đo này chứng minh giới hạn bloom/ngân sách; không suy ra chứng nhận hiệu năng trên thiết bị điện thoại vật lý.

## Kiểm thử

Ba tệp mới tự import `./net/register.mjs` ở câu lệnh đầu tiên và chỉ dynamic import mã repo sau đó. 11 ca mới đều đỏ trên snapshot đúng base và xanh trên nhánh, ở cả hai cách chạy. Snapshot dùng đúng phiên bản cuối của ba tệp test. Sáu tệp LMSIGN1 vẫn xanh: anchors, content, face, interaction, manifest_provenance, placement.

Chạy từng tệp riêng, có timeout, lần lượt:

```sh
timeout 180 node --test tests/lmsign2_design.test.mjs
timeout 180 node --import ./tests/net/register.mjs --test tests/lmsign2_design.test.mjs
```

Cùng hai mode cho cả chín tệp LMSIGN: **98/98 ca đạt**, 18 lượt tệp/mode, 0 fail. Log: `targeted-results.json`, `lmsign*.test-{plain,register}.log`; đỏ/base: `base-new-results.json`, `base-lmsign2*.log`. Test hygiene evidence đạt ở cả hai mode. ESM syntax check cả ba JS thay đổi bằng `node --input-type=module --check < file` đạt; `git diff --check` đạt.

Selector được chạy với timeout 90 phút và danh sách regression LMSIGN như cách chạy LMSIGN1, để đồng thời thực hiện `--run` và tuân thủ lệnh cấm selector rộng 53 phút/full suite:

```sh
timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base c271a3356bf892c0a14f71ca663ece675ef35cc6 --files tests/lmsign1_anchors.test.mjs,tests/lmsign1_content.test.mjs,tests/lmsign1_face.test.mjs,tests/lmsign1_interaction.test.mjs,tests/lmsign1_manifest_provenance.test.mjs,tests/lmsign1_placement.test.mjs,tests/lmsign2_design.test.mjs,tests/lmsign2_runtime.test.mjs,tests/lmsign2_card.test.mjs --run
```

```text
TEST_SELECT pass=1045 fail=13 files=84 ms=489234 skip=18
```

Selector giới hạn này chọn 85 tệp; một tệp Darwin quarantine nên thực chạy 84. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs`: fixture Linux `/proc`, phân loại base/env. Không chạy full suite. Preview theo toàn bộ diff: `changed=11 selected=515/2121 full=no`; không thực thi tập rộng bị task cấm. Không có quyết định FULL, nên `SELECTOR_FULL_SKIPPED` không áp dụng. Các tệp kiểm thử trực tiếp tham chiếu sản phẩm thay đổi đều nằm trong nhóm LMSIGN đã chạy cả hai mode; `tests/pages/entry_manifest_replay.mjs` là helper, được selector kiểm qua Pages.

13 lỗi selector đều tái hiện trên base bằng cùng nguyên nhân; đối chứng plain và preload, không chỉ so tên ca. Xem `base-env-comparison.json` và cặp log `env-{base,branch}-*.log`:

| Tệp | Số lỗi | Nguyên nhân giống nhau trên base và nhánh |
| --- | ---: | --- |
| `tests/e10_hermetic_census.test.mjs` | 1 | Bốn input cũ chưa khai báo: nqa12_clock host path và nqpolish1_feedback/pose/shuttle pinned Git input; cùng mảng actual ở hai phía. |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | `AttributeError: dlsym(RTLD_DEFAULT, prctl): symbol not found` trên macOS. |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | NX75 supervisor yêu cầu Linux `/proc` và `prctl`, từ chối `darwin`. |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | Một startup wait không tới migration 220; ba ca từ chối supervisor `darwin`; giống base. |
| `tests/nqo/nqoc_build.test.mjs` | 1 | `ReferenceError: remoteSoleMatrices is not defined` trong runtime_motion cũ. |
| `tests/pages/build_pages.test.mjs` | 1 | Pin `assets/art/cde/D_portrait_man_ga.webp`: actual 10650, expected 42648 trên cùng HEAD base; replay đúng ca lỗi ở cả hai mode. |

Phân loại **base/env**, không sửa hoặc nới các oracle này. Snapshot base lấy từ pinned commit; các lượt đầu thiếu docs/brand hoặc docs/art được giữ riêng với hậu tố `fixture-incomplete`, không dùng làm bằng chứng phân loại. Lượt Pages cuối có đủ fixture và tái hiện chính xác sai lệch 10650/42648. Không còn lỗi mới chưa giải thích.

## Test oracles updated

Các sửa tối thiểu sau đều thuộc hai tệp LMSIGN1 được WRITE_SET cho phép và có chú thích provenance LMSIGN2:

| Tệp:dòng hiện tại | Trước -> sau | Quyết định được viện dẫn |
| --- | --- | --- |
| `tests/lmsign1_face.test.mjs:16` | Fake canvas trả hàm trống cho `createLinearGradient` -> tạo gradient có `addColorStop`, ghi stops/màu một cách deterministic. Các assertion giữ nguyên. | Candidate/RECIPE yêu cầu gradient men và vệt đèn ở tier cao. |
| `tests/lmsign1_face.test.mjs:21` | Tên ca ghi trần 500 kB -> trần atlas LMSIGN1 cộng 0,5 MB. | Task mục 2 cho tăng tối đa 0,5 MB TIER 1. |
| `tests/lmsign1_face.test.mjs:29` | `textureBytes <= 500000` -> `textureBytes <= 497664 + 500000`; giữ một mesh/noCull/không mipmap. | Task mục 2; 497664 B là atlas đủ 33 mục của base. |
| `tests/lmsign1_placement.test.mjs:47` | Người thử tại x=0,1 cạnh cột giữa -> x=1,11 cạnh cột phải x=1,01. | RECIPE hai cột mảnh; owner tăng bảng lên 1,9 m, cột cách 2,02 m. |
| `tests/lmsign1_placement.test.mjs:48` | Kết quả x trong (0,48; 0,50) -> (1,46; 1,47), tương ứng 1,01 + 0,42 + 0,035 = 1,465. Assertion xe không đổi. | Cùng quyết định hình học hai cột bán kính 0,035 m. |
| `tests/lmsign1_placement.test.mjs:50` | Điểm đúng tâm cột (0,0), kiểm x hữu hạn/dương -> (1,01;0), kiểm z hữu hạn/dương theo hướng pháp tuyến. Assertion tầng cao giữ nguyên. | Cùng quyết định hai cột; giữ xử lý chia cho 0 tại tâm collider. |

## Incidental

Không có sửa incidental ngoài WRITE_SET. Báo cáo `docs/LMSIGN2_REPORT.md` là đầu ra được task yêu cầu. Không commit thư mục E hoặc ảnh/log. Các script bằng chứng được giữ ngoài phần commit; snapshot base và scratch riêng được dọn sau đối chứng. Không push, deploy, release hoặc thay đổi production.

STATUS: GO
