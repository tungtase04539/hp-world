# I1dFU — follow-up chức năng/giao diện, 07/11/2026

BASE snapshot: `07c3b2a` (noibo sau I1d). Preconditions kiểm theo nội dung: `mountI1Phone`, `createI1PhoneKit`, `I1_PHONE_KIT_APPS` đều có. Phạm vi: các view/helper I1d, tám producer test đã nêu trong task; G7FFU nằm đúng `tests/v2/g7_shop.test.mjs`, G17aFU đúng `tests/v2/g17aFU_transport.test.mjs`, không thêm đường dẫn ngoại lệ. Không sửa launcher/registry/bootstrap, mapdata, shop_sim, asset, dependency hoặc tệp cấu hình bảo vệ.

T1 baseline tái hiện đúng 16 lỗi (`/work/evidence/i1dfu/producer-base.tap`). Harness dùng DOM hành vi chung, G14 thật; có head/dataset/ownerDocument/events/contains/querySelector/text nodes. Fixtures giữ adapter thật/port công khai, chờ readiness và xử lý click async xong trước lệnh kế tiếp. G7/G12 tách nhánh off: không DOM/CSS/readiness, disposer đồng bộ; nhánh enabled+ready giữ các kiểm tra cũ. G12 bổ sung snapshot getter của service; G8 bổ sung v2 context và đủ tiền trong fixture kiểm lệnh mua, selector tiêu đề trỏ đúng lot thay vì tiêu đề Két của G14.

Sau khi sửa DOM, assertion gốc còn lộ hồi quy thật: rep mất “Sắp mở” cả khi thiếu transport lẫn bảng chưa mở; queue đổi nhãn vị trí/countdown/nhận mua; lifecycle khôi phục open của details theo vị trí ghi đè filter nội thất. Khôi phục các nhãn này trên G14 thật; House tự quản details qua tùy chọn `preserveDetails:false` của paint. Đây là sửa view dùng chung, không có nhánh fake-kit/DOM-shim trong runtime. Không xóa/skip/giảm kiểm tra chức năng; assertion tiền G8 đổi chính xác space thành NBSP theo T6 (vẫn kiểm đúng 500.000 đ, chặt thêm typography).

T3: rep/cups giữ bảng và chip, không dựng RankBadge bậc nghề từ ordinal/division; có assertion DOM. Gap/tên component G14 cần bổ sung được ghi trong `docs/v2/I1_PHONE.md`.

T4: G9 state fuel=5 được view ghi đúng `5,0 km` cả VI/EN, một thanh condition, không litre/bar nhiên liệu giả; kiểm thêm state không đổi khi render.

T5: `js/talent/ui/strings.js` vẫn có phí/mô tả cũ, owner G19; không sửa tệp này.

T6: giữ glyph tile xuất thân; tiền dùng NBSP trong phone adapter/render/update và picker; locked job chỉ tên, một tier chip, “Nghề này chưa khả dụng”, không placeholder thời gian/tiền/KN/XP. Dots dùng ink-2/accent; gallery đo contrast riêng.

Kết quả nghiệm thu tại snapshot candidate (commit chứa báo cáo này; hashes trong `/work/evidence/i1dfu/scope-and-hashes.json`):

| Kiểm tra | BASE | Candidate | Bằng chứng |
| --- | --- | --- | --- |
| Producer, đúng lệnh T1 | 66 pass / 16 fail | **82 pass / 0 fail / 0 skip**, exit 0 | `producer-base.tap`, `producer-verified.tap`, `producer-status.json` |
| I1d + G14 + phone icons | Không chạy lại BASE cho nhóm này | **173 pass / 0 fail / 0 skip**, exit 0 | `focused-verified.tap`, `focused-status.json` |
| D3 gallery | I1d gốc: 0 PNG (lỗi lịch sử giữ trong báo cáo I1d) | **MET**: 192 tổ hợp, 216 ảnh + 16 contact sheet | `/work/evidence/i1d/gallery/summary.json`, `visual-review.json` |
| Scope / diff | BASE `07c3b2a6cd7e6b781713ed862e8841a920fe36dd` | 23 tệp, 0 ngoài allowlist; diff check sạch | `scope-and-hashes.json`, Git diff |

Các lệnh kiểm tra cuối chạy nguyên tập test yêu cầu, không `--test-force-exit`, không loại tên test:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g11_ui.test.mjs tests/v2/g12_talk.test.mjs tests/v2/g16d_view.test.mjs tests/v2/g17a_client.test.mjs tests/v2/g8_client.test.mjs tests/v2/g7*.test.mjs tests/v2/g17aFU*.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1d_*.test.mjs tests/v2/g14_*.test.mjs tests/a14_phone_icons.test.mjs
timeout 1800 node tools/qa/i1d_gallery.mjs --out /work/evidence/i1d/gallery --review
```

Hai lệnh Node được bọc bởi `run_checks.py` ngoài repo để ghi mã thoát thực, lần lượt 24,718s và 55,657s. Các lượt debug/harness đỏ trung gian và assertion counts được giữ, không ghi đè thành baseline xanh. G7 có diagnostic so nguồn D3 gốc không sẵn ngoài attachment; không coi đó là bằng chứng nguồn đã đối chiếu, dù không có test skip.

Gallery dùng **đúng một Chromium lifetime**, không chạy công cụ browser khác trước/trong/sau nó. Một round đủ cả 12 màn hình, mỗi màn hình 16 tổ hợp: 390×844 và desktop 1280×900; day/night; blur/solid; full/reduced motion (VI/EN). Lưu mọi frame, thêm chi tiết origin/pager và locked jobs; tạo contact sheet cho mọi tổ hợp. Gõ `finish` sau khi xem ảnh, không cần round sửa lại và không xóa ảnh. Không có ảnh audit trượt ở round này; các log lỗi test ban đầu vẫn giữ.

Đã xem bốn contact sheet điện thoại/desktop ngày/đêm, cùng ảnh gốc xuất thân/pager VI và EN, locked jobs, fleet, Sổ desktop, cups desktop và service 390px. Danh sách chính xác trong `/work/evidence/i1dfu/visual-review.json`. Không phát hiện chữ bị cắt/tràn, target <44px hoặc sprite thiếu. Nội dung dài cuộn theo chiều dọc. D3 ghi **0 pageerror, 0 request lỗi, 0 lỗi audit**; 19.728 kiểm tra tương phản chữ, 7.240 target, 1.704 sprite; cả ba font tải đúng ở 192 frame. T6 có 256 card khóa, 96 tile art, 48 dots và 3.248 số tiền NBSP được kiểm; tương phản dots ban ngày 390px tối thiểu **5,231:1** (yêu cầu ≥3:1).

Polling phiên exec ngoài cùng trả 143; log ứng dụng đã in `{"pass":true,"rounds":1}`, JSON cuối `pass:true`, đủ 232 PNG và browser/server đã đóng, không còn Node/Chromium. Vì không ghi riêng mã thoát OS của lệnh gallery, báo cáo không khẳng định gallery exit 0; D3 MET dựa vào đủ ảnh đã xem và audit hoàn chỉnh. Không mở thêm Chromium để thay bằng chứng này.

Giới hạn/handoff: đây là gallery DOM tĩnh với G14/controller thật, native IndexedDB trong browser và port readiness/clock rõ ràng. Không boot world, không đo FPS/GPU, không thay QA tích hợp I1e hoặc các gate full-suite/public V2GATE lịch sử. G14 còn cần `OrdinalRankBadge`/`CupDivisionBadge`; G19 sở hữu legacy talent strings đang ghi phí cố định 30.000 đ và mô tả cũ. Không sửa producer authority hoặc quy đổi nhiên liệu.

STATUS: PASS — phạm vi follow-up I1dFU (test chức năng và bằng chứng D3); các handoff component/legacy/world nêu trên còn đúng owner.
