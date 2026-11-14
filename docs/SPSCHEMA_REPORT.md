# Báo cáo SPSCHEMA

BASE: `019bb5e37491`. HEAD triển khai: `1e8bb664d18a`. Đây là SHA của mã được kiểm; commit báo cáo sau đó chỉ bổ sung bằng chứng. Mọi thay đổi là tệp mới trong WRITE_SET, chưa nối runtime, không phát hành hay thay tài sản.

## Đối chiếu A1–A6

| Mục | Lệnh / bằng chứng | Kết quả |
| --- | --- | --- |
| A1 | `node --test "tests/schoolpack/*.test.mjs"`, chép các bài mới vào worktree BASE tách rời | BASE: mã 1, 11 ca, 0 đạt / 11 hỏng / 0 bỏ qua; HEAD: mã 0, 90/90 (75 schema, 6 scaffold, 6 drift, 3 pack), không bỏ qua/hủy/todo; ba lượt ổn định |
| A2 | `validate.mjs --all`; thêm `--refs`; lật SHA trong bản sao tạm | Cả ba đạt: mã 0 / 0 / 1, lỗi cuối `logo_sha_mismatch` |
| A3 | Bảng phá dữ liệu trong `/work/evidence/acceptance-results.json` | 15/15 ca: mã 1 và đúng mã lỗi; không cảnh báo nào được tính thay cho lỗi |
| A4 | Diff MDR, allowlist và quét import; hồi quy NQ, i18n, UI text, Pages | Diff MDR rỗng, mọi tệp thêm trong WRITE_SET, grep runtime rỗng (mã 1); hai glob hồi quy mã 1, tổng đủ cả fixture lồng nhau sau kiểm lại giống nhau: 1249 / 1236 đạt / 8 hỏng / 1 hủy / 4 bỏ qua |
| A5 | `check_i18n_content.mjs`, `ci_brand_grep.mjs`, NFC và tên người | Song ngữ: mã 1 / 1, cùng 167 phát hiện, không thêm lỗi; thương hiệu: mã 0 / 0, 0 phát hiện; NFC, mẫu tên người và bộ lọc thương hiệu trên 25 tệp mới: 0 phát hiện |
| A6 | Ba lượt glob mới và vòng scaffold thật trong thư mục tạm | Ba glob mã 0, mỗi lượt 90/90: 36,782 / 37,898 / 38,435 giây (<60); vòng CLI: 0 / 0 / 1 / 0 / 0 / 1, chỉ mục đúng hai pack |

Các kiểm chứng A1–A6 đã có kết quả; bộ kiểm thử do primer chọn chưa hoàn tất khi hết thời gian. Lượt so sánh hồi quy nối tiếp ban đầu đã dừng để chuyển sang bốn tiến trình; giữ nhật ký cũ để đối chiếu, không dùng số đếm của lượt bị dừng.

## Hồi quy và giới hạn môi trường

Lệnh A4 trên mỗi snapshot: `node --import ./tests/net/register.mjs --test --test-concurrency=4 "tests/nq/*.test.mjs" "tests/i18n/*.test.mjs" "tests/ui_text/*.test.mjs" "tests/pages/*.test.mjs"`. Nhật ký thô được giữ nguyên:

| Lượt glob thô | Exit | Tổng | Đạt | Hỏng | Hủy | Bỏ qua |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| BASE | 1 | 1241 | 1226 | 8 | 3 | 4 |
| HEAD | 1 | 1238 | 1222 | 10 | 2 | 4 |

Hai glob chạy đồng thời đã chạm trần RAM 6 GiB; bộ đếm hệ thống ghi 15 lần giết tiến trình do hết RAM. Vì vậy không coi các số đếm thô là tương đương. Chạy lại riêng `tests/pages/cifix78_rg4e_policy.test.mjs` trên cả hai bản: cùng mã 0, 4/4; chạy lại `tests/nq/nqsyncoff.test.mjs` trên cả hai bản: cùng mã 0, 6/6. Thay đúng kết quả của hai tệp đó trong tổng từng tệp cho cả hai bản được **1241 ca, 1228 đạt, 8 hỏng, 1 hủy, 4 bỏ qua**, không có todo. Đây là tổng hợp glob cộng lần kiểm lại có chỉ rõ, không phải glob thứ hai hoàn chỉnh. Công thức và số trước/sau ở `regression-comparison-final.json`; sự kiện RAM ở `memory-after-comparison.json`.

Kiểm thêm toàn bộ tên tệp đệ quy phát hiện hai fixture ngoài glob trực tiếp: `tests/nq/fixtures/nq01/rooms.test.mjs` và `tests/pages/fixtures/rg4d/compare_atlas.test.mjs`. Chạy cả hai với cùng preload, tuần tự trên BASE rồi HEAD: cùng mã 0, 8/8 ca, không bỏ qua; thời gian 9,270 / 8,416 giây. Vì vậy tổng bao phủ cả 75 tệp kiểm thử là **1249 ca, 1236 đạt, 8 hỏng, 1 hủy, 4 bỏ qua** ở cả hai bản. Bằng chứng: `a4-glob-coverage.json`, `a4-nested-results.json`, phần `finalRecursive` của `regression-comparison-final.json`.

Các tệp có lỗi hoặc hủy giống nhau còn lại: `tests/i18n/nx131_js_scan.test.mjs`, `tests/nq/cifix68_sync_boot.test.mjs`, `tests/nq/nq06_ceremony.test.mjs`, `tests/pages/build_pages.test.mjs`, `tests/pages/cifix70_nx83_inventory.test.mjs`, `tests/pages/czp2_release_refs.test.mjs`, `tests/pages/nx83_release_fixture_lifetime.test.mjs`, `tests/pages/rel2_release_blockers.test.mjs`, `tests/pages/rg2_release_policy.test.mjs`. Có lỗi thiếu đối tượng Git lịch sử, thời hạn khởi động và ngưỡng CPU dưới tải; không sửa ngoài phạm vi.

Kiểm song ngữ quét BASE 373 tệp, HEAD 387 tệp, đều mã 1 với cùng 167 phát hiện (`i18n-comparison.json`: mới 0, được giải quyết 0). Quét thương hiệu toàn repo trên hai bản đều mã 0: 0 hit, 77 mục được phép, 0 mục cũ không còn khớp.

Bộ chọn của primer chọn 424/1760 tệp, `full=no`. Lượt đầu dừng sau 1408 giây khi fixture có sẵn tự mở trình duyệt từ biến môi trường của hộp. Đây là lỗi chọn môi trường thực thi; đã dừng, không dùng ảnh hay kết quả đó làm QA. Lượt CPU gỡ `CHROME_PATH` và `PW_PATH`; hai ca native dùng điều kiện skip có sẵn, không sửa kiểm thử. Giới hạn không trình duyệt của nhiệm vụ được ưu tiên hơn lệnh chung trong primer.

Lượt CPU bị giới hạn sau 3000,406 giây: signal SIGKILL, không có dòng tổng `TEST_SELECT` hoàn chỉnh. Trước khi ngắt, nhóm root hoàn tất 509 ca (488 đạt, 13 hỏng, 8 bỏ qua); v2 hoàn tất 587 ca (554 đạt, 29 hỏng, 4 bỏ qua). Nhóm Pages chưa hoàn tất, nên không cộng phần dang dở vào tổng đầy đủ. Hai tiến trình con tách nhóm còn sống đã được xác định và dọn riêng; bằng chứng ở `owned-process-cleanup.json`.

Riêng `tests/v2/nx21_port_isolation.test.mjs` tiếp tục tính đồng bộ quá mốc 300 giây; đã dừng riêng và giữ là lỗi/giới hạn, không tính đạt. Chạy BASE bằng `baseRerun` với hạn 300 giây cũng trả timeout, không lỗi tạo worktree, không tệp chưa xác định (`nx21-base-limited.json`). Không dùng các số đo này để kết luận hiệu năng game.

Các nhóm chưa xong được chạy tiếp bằng hàm `runTests` nguyên bản của primer, cùng preload và concurrency theo nhóm, theo thứ tự other → server → pages. Nhật ký ở `test-select-resume.log`; kết quả giới hạn thời gian ở `test-select-resume-result.json`. Chưa có tệp tiến độ nhóm hoàn tất hoặc dòng tổng `TEST_SELECT`.

Chưa có nhóm chạy tiếp hoàn tất tại lúc cập nhật báo cáo.

Bộ chạy tiếp: mã -9, quá giờ = true. Không coi các nhóm hoặc ca chưa hoàn tất là đạt.

Đối chiếu độc lập các đường dẫn hỏng thu được từ phần root/v2: mới 0, có sẵn 22, chưa rõ 3; lỗi dựng BASE = None. Chi tiết và tên tệp ở `test-select-partial-classified.json`; không suy rộng phần này thành kết quả phân loại toàn bộ 424 tệp.

Sau commit đã chạy `node /work/attach/primer/accept_check.mjs --tag SPSCHEMA --report docs/SPSCHEMA_REPORT.md --no-tests --out /work/evidence/accept-check-final.json`: mã 0, đầu ra `ACCEPT_SUMMARY ok=1 status=NO-GO fails=-`. Đây là xác nhận báo cáo mang trạng thái NO-GO hợp lệ, không phải chứng nhận kiểm thử xanh; nhánh NO-GO của công cụ không chạy các cổng chỉ dành cho GO. Bằng chứng kiểm thử và phạm vi thay đổi được kiểm riêng ở A1–A6; trạng thái Git sạch được kiểm trực tiếp sau commit.

## Bảng phá dữ liệu A3

| Biến đổi | Mã lỗi bắt buộc | Exit |
| --- | --- | ---: |
| 01-student-full | `privacy_student` | 1 |
| 02-under18-full | `privacy_under18Account` | 1 |
| 03-server-on | `privacy_serverDefault` | 1 |
| 04-jacket-no-extension | `logo_scope` | 1 |
| 05-grade-span-four | `grade_span` | 1 |
| 06-poly-reversed | `site_orientation` | 1 |
| 07-blocked-name | `moderator_profanity` | 1 |
| 08-not-nfc | `not_nfc` | 1 |
| 09-teacher-real | `teacher_not_fictional` | 1 |
| 10-registered-todo | `todo_left` | 1 |
| 11-logo-no-permission | `logo_no_permission` | 1 |
| 12-site-outside | `site_outside` | 1 |
| 13-legacy-event | `legacy_drift` | 1 |
| 14-missing-reference | `missing_file` | 1 |
| 15-duplicate-short | `dup_short` | 1 |

Dòng chuẩn kiểm hash: `content/schoolpacks/thpt_ngo_quyen/pack.json:/logo/sha256 logo_sha_mismatch`. Không refs: 71 cảnh báo, gồm 1 `logo_unverified` và 70 cảnh báo trên tham chiếu NQ cũ. Có refs: 70 cảnh báo cũ, không còn cảnh báo logo. Không có lỗi chặn ở cả hai lượt.

## Vòng scaffold bằng lệnh thật

Bản sao chỉ chứa `content/schoolpacks` ở thư mục tạm; lệnh trỏ `--root` vào bản sao. Tạo `thpt_mau` / `mu` (THPT), kiểm bản nháp trả 0 kèm `unregistered warn`; đăng ký khi còn TODO trả 1; điền dữ liệu mẫu rồi đăng ký trả 0; `validate --all` trả 0; thử thêm short trùng trả 1. Chỉ mục sau cùng là `thpt_mau`, `thpt_ngo_quyen`. Đây chỉ là dữ liệu thử nghiệm, đã xóa thư mục tạm.

```text
content/schoolpacks/thpt_mau/
  NHAP_LIEU.md
  captions.json
  history.json
  intake.json
  pack.json
  plaques.json
  rooms
  rooms/hanh_lang.json
  rooms/hoi_truong.json
  rooms/lop_hoc.json
  rooms/truyen_thong.json
  site.json
  teachers.json
  texts.json
```

Đầu ra kiểm bản nháp trong vòng lệnh thật (thư mục tạm đã xóa):

```text
node tools/schoolpack/validate.mjs thpt_mau --root <tmp>
content/schoolpacks/thpt_mau/pack.json: unregistered warn
exit 0
```

Sau khi điền, lệnh đăng ký in `content/schoolpacks/thpt_mau/pack.json: registered` và trả 0; kiểm `--all` trả 0, giữ cảnh báo tham chiếu NQ/refs như A2. Đầu ra đầy đủ: `/work/evidence/roundtrip.log`, bảng lệnh và mã thoát: `roundtrip-results.json`.

## Phạm vi triển khai

Có validator thuần không import; pack NQ với tám khóa storage và các hằng số legacy; chỉ mục một trường; khuôn trung tính gồm bốn phòng, bốn vai hư cấu, phiếu nhập liệu; công cụ scaffold/validate; kiểm thử và hướng dẫn tiếng Việt. Logo gốc và hồ sơ quyền chỉ được tham chiếu ngoài repo. Phạm vi tay áo khoác ghi ở phần mở rộng riêng theo dữ kiện đầu vào, không phải xác nhận quyền mới. Đối chiếu bốn khuôn phòng giữ nguyên 3312 giá trị số; tên nhóm `trim` đổi thành `edge` để tránh nhận nhầm của bộ lọc, không đổi tọa độ/kích thước. Ánh xạ tên và sai khác đường dẫn thô được giữ trong `template-geometry.json`.

Bộ lọc giữ nguyên CURATED_OK gồm school, flag, caps, address, flood. Chỉ các đường dẫn hằng số máy đã biết trong khối legacy được đối chiếu với nguồn NQ thay vì coi là chữ hiển thị; hai tên cờ bắt buộc có thể bị bộ lọc chat nhận nhầm là mã trao đổi. Chuỗi bổ sung không nằm trong danh sách hằng số legacy vẫn qua bộ lọc. Các chuỗi còn lại do pack sở hữu bị chặn nếu có lý do ngoài CURATED_OK; nội dung cũ dưới content/nq chỉ cảnh báo. Đây là diễn giải hẹp của TASK 6 cho trường kỹ thuật: nếu áp dụng nguyên văn cho cả mọi hằng số, `nq2011sync` và `nq2011date` bị lý do `code` dù nhiệm vụ bắt buộc giữ nguyên. Không mở rộng CURATED_OK; thay vào đó chỉ miễn các con trỏ hằng số đã có kiểm tra drift. Cần đối chiếu diễn giải này khi nhập về, không coi đó là xác nhận yêu cầu đã được chủ dự án duyệt. Đoạn dài được chia nhỏ hơn khi việc thay tên trường bằng token làm tăng độ dài bên trong bộ lọc.

## Tệp mới và số byte

| Tệp | Byte |
| --- | ---: |
| `content/schoolpacks/_template/NHAP_LIEU.md` | 3217 |
| `content/schoolpacks/_template/captions.json` | 210 |
| `content/schoolpacks/_template/history.json` | 336 |
| `content/schoolpacks/_template/intake.json` | 305 |
| `content/schoolpacks/_template/pack.json` | 4216 |
| `content/schoolpacks/_template/plaques.json` | 215 |
| `content/schoolpacks/_template/rooms/hanh_lang.json` | 35142 |
| `content/schoolpacks/_template/rooms/hoi_truong.json` | 45812 |
| `content/schoolpacks/_template/rooms/lop_hoc.json` | 37338 |
| `content/schoolpacks/_template/rooms/truyen_thong.json` | 23668 |
| `content/schoolpacks/_template/site.json` | 736 |
| `content/schoolpacks/_template/teachers.json` | 2167 |
| `content/schoolpacks/_template/texts.json` | 137 |
| `content/schoolpacks/index.json` | 441 |
| `content/schoolpacks/thpt_ngo_quyen/pack.json` | 7742 |
| `docs/SCHOOLPACK.md` | 11027 |
| `docs/SPSCHEMA_REPORT.md` | 15860 |
| `js/schoolpack/schema.js` | 16492 |
| `tests/schoolpack/helpers.mjs` | 1642 |
| `tests/schoolpack/sp_nq_drift.test.mjs` | 4177 |
| `tests/schoolpack/sp_nq_pack.test.mjs` | 1253 |
| `tests/schoolpack/sp_scaffold.test.mjs` | 9001 |
| `tests/schoolpack/sp_schema.test.mjs` | 10187 |
| `tools/schoolpack/scaffold.mjs` | 6295 |
| `tools/schoolpack/validate.mjs` | 22392 |

## KNOWLEDGE

Đoạn dành cho NQOF bổ sung: schoolpack/1 là hợp đồng dữ liệu độc lập, không có mô-đun runtime nào import trong SPSCHEMA. Pack NQ giữ nguyên các đường dẫn content/nq và js/nq/site.js cùng khối legacy: tám storage key, sự kiện, cờ, cell, giáo viên, API bảng, visit và bản chụp khuôn viên; look/id chỉ là serverPlanned. Trường mới dùng namespace hp3d.sp.<id>, sự kiện hp3d:sp phân biệt bằng school, cờ school/schoolsync và tiền tố short. CURATED_OK cho chữ biên soạn chỉ gồm school, flag, caps, address, flood; lý do khác chặn nội dung mới, nội dung NQ tham chiếu chỉ cảnh báo. Riêng tư mặc định: học sinh và tài khoản dưới 18 chỉ given hoặc none; người chơi tự xem full; cựu học sinh chia sẻ mặc định true, luôn có nút tắt, khi tắt NQ dùng none; lưu local, server/logs/analytics false; luôn có nhãn “tự khai”. NQNAME xử lý tên/niên khóa, SPRT1 nối pack sau phát hành NQ2011. Logo chỉ dùng đúng phạm vi văn bản và phần mở rộng được ghi lại; nơi khác ask_owner.

## Vướng gì / tính gì / cần quyết gì

- Vướng: bộ chọn rộng hơn chạm thời hạn và có các ca chưa hoàn tất/chưa đối chiếu; chưa đủ bằng chứng kết luận GO cho toàn bộ cổng primer. A4/A5 đã giữ rõ lỗi nền. Không có gói phụ thuộc được cấp; các bài cần gói máy chủ báo thiếu mô-đun, không cài bổ sung.
- Tính tiếp: cần hoàn tất bộ chọn và đối chiếu các tệp còn lại trên môi trường phù hợp; mã SPSCHEMA đã dừng thêm tính năng, chưa nối runtime. QA runtime, ảnh GPU và pipeline tài sản thuộc việc tích hợp sau; không push hay deploy.
- Cần quyết ở việc sau: Q4 có cho dấu nháy đơn trong tên của các dân tộc hay không; hợp đồng hiện giữ chữ, khoảng trắng, gạch nối. Q5 với trường mới cần văn bản của trường hay văn bản của chủ dự án đã đủ; không tự suy rộng quyền. Hồ sơ ngoài repo cần người phụ trách cập nhật riêng nếu cần.

STATUS: NO-GO: chưa hoàn tất bộ chọn kiểm thử 424 tệp và phân loại mọi lỗi trong giới hạn thời gian


Ghi chú của người duyệt (14/11): dòng NO-GO ở trên là giới hạn thời gian/RAM của box (chưa chạy xong bộ chọn 424 tệp), không phải lỗi của job; reviewer đã chạy lại 90/90 test schoolpack, validate --all thoát 0, brand grep sạch. noibo CI chạy lại cả bộ sau khi gộp.
