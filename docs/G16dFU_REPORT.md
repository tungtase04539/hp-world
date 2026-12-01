# G16dFU — test âm, ảnh cuối và nhãn Sổ/Album

Ngày 2026-11-06; baseline hộp `f57891f` (base noibo đã gộp G16d và sửa ranh giới G16a). Đọc `/work/attach/primer/PROJECT_PRIMER.md` trước thao tác repo. Chỉ sửa các tệp được giao và báo cáo mới này; KNOWLEDGE chỉ append. Không agent con, mạng, cài gói, push hoặc sửa Activities/Board/fishing/kite/net/G0/CSS/content/asset.

T1 giữ nguyên ngoại lệ reviewer, đưa bộ lọc vào helper dùng chung với test âm. Tệp giả `js/existing.js` trong thư mục tạm import so16 hoặc d2-icons phải ném assertion có đúng đường dẫn; import clock hợp lệ vẫn qua. Tên test: `G16a purity negative: a non-feature file importing so16/ or d2-icons.svg must fail`. Mutation tạm miễn mọi `js/` làm đúng test này đỏ exit1; khôi phục ranh giới làm xanh exit0. Không nhận purity trên base là đỏ: reviewer đã sửa nó. Chi tiết trong `g16a_negative_{red,green}.tap` và `g16a_red_green.json`.

T4 sửa tại hai wrapper điện thoại được allowlist: bỏ header eyebrow+h2 khi đã ở trong `#phone`, giữ heading cho mount độc lập. Tên khu lấy từ địa danh có sẵn trong catalog theo VI/EN; option.value/data ID và mô hình tiến độ không đổi. Quan sát DOM chỉ trong host để cập nhật nhãn sau render/bộ lọc; disposer tháo observer trước khi tháo view. Không sửa renderer dùng chung ngoài allowlist.

T2/T3 shooter dùng helper `/opt/box/game-shot.mjs`, đóng chọn xuất thân/cảnh truyện/thẻ xoay máy qua nút của từng UI và ghi những gì đã đóng. Kiểm tra hit-test nội dung và control, lỗi nếu bị che; không thêm CSS QA để giấu blocker. Bỏ thao tác ghi lại bảng hoa của shooter cũ. Thêm schema native sau shutter đầu tiên, race/cap/abort, readiness ảnh Album, nút Ẩn/Hiện và Hẹn giờ, hình học chống chồng lấn. Seed QA hai địa danh/hai công trình mở, món ăn đủ/thiếu dấu, một địa danh pending và ba vùng chờ; hai ảnh do shutter thật tạo. Các forcing này chỉ ở shooter.

| Lệnh | Baseline | Candidate |
|---|---|---|
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g16a_ingestion.test.mjs tests/v2/g16d_core.test.mjs tests/v2/g16d_view.test.mjs` | 52/52 đạt | 53/53 đạt |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 'tests/v2/*.test.mjs'` | 957 = 943 đạt / 1 lỗi / 13 skip | 958 = 944 đạt / 1 lỗi / 13 skip |
| Test âm theo tên, miễn mọi js rồi khôi phục | Đỏ exit1 | Xanh exit0 |

Full command exit1 ở cả baseline/candidate; baseline chỉ lỗi `G3c stage rectangles: portrait gauges, four bracket labels, predictor and controls never overlap` (`portrait-controls corner-1 clipped outside stage`). Không sửa assertion/provider đó. `test_name_comparison.json` đối chiếu đủ957 tên cũ: không mất tên, không đổi trạng thái, cùng13 skip do thiếu packet/base riêng; chỉ thêm test âm G16a PASS. Purity cũ PASS ở cả hai cây. Candidate không thêm lỗi.

Bằng chứng được lưu dần ở `/work/evidence/g16dfu/`, gồm trạng thái/hash base, các log test, nguồn shooter/CSS/helper và phiên Chromium. Kết quả thị giác/schema cuối và đối chiếu full v2 theo tên đã được xác nhận ở dưới. Không dùng Chromium CPU để kết luận hiệu năng; không nhận Safari/iOS/GPU/online đã được kiểm.

Bản mã đã chụp: `a6b9560` (sau checkpoint `28131f9`). Lệnh shooter như trên báo cáo cũ, output riêng `/work/evidence/g16dfu`; helper cuối thoát0, `session/summary.json` và `g16d.pass` đều true, **68/68 assertion đạt**. Chromium156.0.8078.73, WebGL2, tier1/SwiftShader CPU; `?v2=1&quality=lite`, service enabled/online=false. Mỗi lúc chỉ một Chromium; full v2 chạy sau khi phiên game đã đóng.

Đã mở xem từng PNG cuối và ghi hash/nhận xét trong `visual_review.json`; có đúng12 tệp PNG trong bằng chứng G16dFU. Viewport390×844/1366×768 kiểm đúng breakpoint PC của CSS; game renderer vẫn giữ pixel ratio0,5. Không dùng độ phân giải/thời gian CPU để đo perf.

| Màn | Phone | PC | Nhận xét thị giác |
|---|---|---|---|
| Mục lục | 01 · 10h | 02 · 21h | Một title; 9/281; đủ8 trang |
| Địa danh | 03 · 21h | 04 · 10h | Phone ba vùng chờ; PC mở/chưa mở/pending trọn ô |
| Công trình | 05 · 10h | 06 · 21h | Plate Nhà hát lớn/Rạp Tháng Tám, thước, ước tính và nhãn khu có tên |
| Ẩm thực | 07 · 21h | 08 · 10h | Dấu3/3,2/3,0/3 rõ |
| Album | 09 · 10h | 10 · 21h | Hai ảnh thật, khung tem/lấy liền, badge đúng đề |
| Overlay | 11 · 21h | 12 · 10h | Đề chụp mở, Ẩn giao diện, Hẹn giờ3giây và bộ lọc không giao nhau |

Shutter thật đầu tạo đúng1 event/1record; đổi picker giữa encoding không đổi mission đã nhận. Shutter sai đề vẫn lưu ảnh thứ2. Native mở DB ngay sau shutter đầu xác nhận version1 và đúng `images/photos/receipts` (afterShutters1); `native_schema_after_shutter.json` cùng `native_indexeddb.json` là bằng chứng schema cuối. Hai kết nối: cap100, replay cùng request đều true, full409, abort0slot, denied503.

`native_phone_labels.json` kiểm thêm EN qua DOM thật: đủ8 nhãn khu có tên, lọc K5 giữ nguyên ID và chỉ trả ga/Nhà Kèn, không title lặp ở Sổ/Album. Sau bộ ảnh URL4tạo/4thu hồi; sau kiểm bổ sung6/6, active0. Summary cuối: **0 pageerror, 0 console error, 0 request JS/GLB/other cùng origin lỗi, 0 GLB lỗi lần cuối;73 warnings** được giữ nguyên. Không nhận warnings bằng0.

Lượt trước bản cuối phát hiện caption cắt5px và pending sát mép. Sửa margin/padding trong wrapper giữ font11/16px và virtual row36px; shooter cuộn một hàng, kiểm caption bounds và tâm pending. `attempt1_*` giữ JSON/hash/log (kết thúc143 ở pha review, không nhận helper đạt); bộ PNG cuối thay cùng tên, không nhân bản ảnh. Ở390px nhãn Album “Đang treo” vẫn xuống2dòng an toàn, computed white-space normal; đây là nhận xét còn lại của CSS đang có, không làm control giao nhau và được ghi trong review.

Bổ sung vào báo cáo G16d cũ chỉ là đoạn **Đính chính G16dFU — 2026-11-06** ở cuối phần “Phiên CPU Chromium”; mọi lời ghi lỗi cũ và STATUS lịch sử được giữ nguyên. `scope_check.json`, `changed_brand.json` và source SHA256 kiểm allowlist/KNOWLEDGE append-only, CSS/helper/source final không đổi sau capture. Brand toàn repo vẫn1hit tại `js/gfx/profile.js:4`, tệp đó bằng byte base; cả4 tệp JS/MJS thay đổi0hit. Không thay world/render/terrain nên diag/tour/waterbfs không áp dụng.

STATUS: PASS — G16dFU T1–T4 đã kiểm; full v2 giữ đúng1 lỗi G3c kế thừa, không lỗi mới. G16 online/I1, GPU thật và Safari/iOS vẫn là bàn giao riêng.
