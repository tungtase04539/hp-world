# NQPOLISH2 — Trường Ngô Quyền: sửa lỗi dùng thử

Ngày: 18/11/2026, Mac arm64. Nhánh: `mac/NQPOLISH2`. Base duy nhất: `e3767127caebd410b810710480bffb226d91f61c`.

Hoàn thành **8/9 mục: 1–7 và 9**. Mục 8 **not done**: hợp đồng chữ ký hiện tại bị khóa ở cả client, API và cơ sở dữ liệu; yêu cầu client-only/server unchanged không cho phép sửa trọn vẹn. Không đưa lựa chọn gửi thất bại vào giao diện. GO áp dụng cho tám mục hoàn thành, không có nghĩa mục 8 đã được sửa.

Bằng chứng ngoài Git: `/Users/macstudio/hp-world-work/jobs-out/NQPOLISH2/`. Báo cáo này được sao chép nguyên byte sang `E/NQPOLISH2_REPORT.md` và `jobs-out/NQPOLISH2/NQPOLISH2_REPORT.md`; không commit E hoặc ảnh/log.

## Theo từng mục

| Mục | Tái hiện trên base | Sửa và kiểm chứng | Kết quả |
| --- | --- | --- | --- |
| 1. Timeline trên điện thoại | Có. 932×430: nút Xong ở y=486.17–538.17, ngoài panel kết thúc ở y=414. | Header/timer và hàng nút nằm ngoài vùng nội dung cuộn. Hàng nút cố định phía đáy; input tối thiểu 48 px, thẻ tối thiểu 54 px. `nqpolish2_layout` kiểm ba vòng 4/5/6 thẻ, VI/EN, hai kích thước, cuộn từng thẻ, hit-test và clipping. Ảnh sau: nút ở y=342–394. | DONE |
| 2. Trở lại trò sau khi đọc mốc | Có. Sau khi reader đóng, danh sách thẻ rỗng trên base. | Giữ DOM, vòng, thứ tự và kết quả; tạm nhường phím/focus cho reader, tiếp tục sau khi reader được đóng. Giữ động tác thầy chỉ mốc 4 s. Rời phòng, gather/flag, dispose hủy việc mở lại; lỗi mở reader trở về trò. `nqpolish2_timeline`; game thật xác nhận cùng thứ tự thẻ ở cả hai kích thước. | DONE |
| 3. Khách mất phiên ảnh | Có. Khách joined/countdown trở về idle không có lời báo. | Snapshot `hostLeft` và câu VI/EN qua contentTable/contentText/setUiText. Giữ lời báo qua poll idle; lượt mới xóa lời báo. Có kiểm hủy ở lần đọc consent cuối; tự rời, host tự hủy và ảnh hoàn tất không báo nhầm. `nqpolish2_classphoto`. | DONE |
| 4. Đi xa góc ảnh | Có. Panel và membership còn nguyên sau khi đi xa. | Xa anchor hơn 8 m liên tục 2 s thì đóng panel và Leave phiên hosted/joined, kể cả đã đóng panel thủ công. Trở lại gần đặt lại thời gian; không cắt countdown/capture/preview. Retry Leave thất bại cách nhau ít nhất 2 s. `nqpolish2_classphoto` kiểm idle/host/guest, thời gian đệm, đóng thủ công và các trạng thái đang chụp. | DONE |
| 5. Nút ảnh lớp landscape | Có. Nút ở y=374.5–422.5 trong panel kết thúc ở y=406, bị cắt một phần. | Chuyển nội dung/pose/danh sách người vào vùng cuộn riêng; hàng Chụp ngay/Hủy/Đóng ở footer. CSS cuối tệp có khối NQPOLISH2. Test cả host đủ 12 người, VI/EN, hai kích thước và hai đầu vùng cuộn. Ảnh sau 932×430: cả ba nút ở y=321.5–369.5, cao 48 px. | DONE |
| 6. Ghi chú lớp học | Có. Roll-call/quạt/đèn/cửa không tự đóng. | Hạn 4 s theo đồng hồ `now` trong tick hiện có; hover hoặc giữ pointer hoãn đóng, khi rời/nhả được thêm 4 s. Giữ nút Đóng, dọn listener khi đóng/dispose; không tạo timer nền. `nqpolish2_rooms` chạy builder thật và kiểm từng loại ghi chú. | DONE |
| 7. Thứ tự đối thoại giáo viên | Có. Tặng hoa ở cuối sau Đóng; trạng thái disabled đứng trước các thao tác hữu ích. | Dùng cùng một thứ tự cho DOM, focus đầu và Tab: Tặng hoa/nhận hoa khả dụng, Trò chuyện tiếp, thao tác/trạng thái phụ, Đóng cuối. Disabled không đứng đầu. Chuyển text sink của talk sang UiText từ nội dung có sẵn. `nqpolish2_rooms`, NQ08, NQTT1, NQ13 và ảnh teacher trước/sau. | DONE |
| 8. Chữ ký khách | Có. `getRole={role:'guest'}` vẫn chọn student; gửi `sig:'guest'` trả `{ok:false,reason:'invalid'}`. | **Not done**. Store, sync, API và CHECK constraint chỉ chấp nhận student/alumni/parent. Không đổi nội dung/signature để giả vai, không thêm option hỏng. Xem ràng buộc bên dưới và ảnh `before-932x430-guest-signature.png`. | NOT DONE |
| 9. Bảng tên và nguồn | Có. `view_names`/`view_sources` không xuất hiện trong danh sách action thực thi và không mở reader. | `entriesFor` trả tên đã duyệt và domain đã có trong exhibitEntries; nối hai action vào reader hiện có bằng đúng một dòng thêm ở glue. Không thêm dữ kiện lịch sử. `nqpolish2_rooms`, test installation thật trong `nqpolish2_timeline`, và QA game thật xác nhận cả hai reader ở hai kích thước. | DONE |

## Mục 8: ràng buộc cụ thể

- `js/nq/board/store.js:4` và `:8`: whitelist không nhận guest; ngoài WRITE_SET.
- `js/nq/board/sync.js:60`: từ chối guest ở dữ liệu local/remote; ngoài WRITE_SET.
- `server/src/api/nq_board.js:50`: POST guest bị từ chối; server bị cấm sửa.
- `server/src/db/migrations/245_nq_board.sql:19`: CHECK chỉ nhận ba chữ ký cũ; cần một thay đổi schema tương thích trong công việc riêng.

`before-gpu.json` lưu selector ba lựa chọn, mặc định student, kết quả POST local bị từ chối. Không có bản sửa dở cho mục này.

## Kiểm thử

Theo chỉ dẫn orchestrator cuối: “Do NOT run the 53-minute test selector: run only the tests named below plus tests that reference the files you change, one file at a time, plain and with --import”. Chỉ dẫn này ghi đè yêu cầu selector ở phần đầu. **Không chạy test_select --run, không chạy full suite.**

Dòng ghi nhận trong `selected.log` của runner giới hạn phạm vi (không phải kết quả chạy công cụ test_select):

```text
TEST_SELECT NOT_RUN: overridden by the final 18/11 orchestrator instruction; named + direct-reference tests only; full suite forbidden.
NQPOLISH2_SELECTED files=38 runs=76 pass=994 fail=2 badRuns=2
```

`selected-files.json` ghi danh sách và lý do chọn. `selected-results.json` ghi từng lệnh/chế độ, thời gian, mã thoát và đường dẫn log. Mỗi tệp được chạy riêng bằng `node --test <file>` và `node --import ./tests/net/register.mjs --test <file>`, timeout riêng; runner có timeout 90 phút. Tổng 1000 ca: **994 pass, 2 fail giống base, 4 skip có sẵn, 0 cancelled, 0 todo**. Test browser có sẵn `nqfix1ffu_preview_layout` đã chạy headless như được chọn. `nqclass2` đã chạy và qua cả bước dựng dist cục bộ ở hai chế độ; không deploy.

Kiểm cuối việc giữ focus khi sắp nút: `nqpolish2_rooms`, `nq08_teachers`, `nqtt1_timeline`, `nq13_integration` được chạy lại plain/preload: **114 pass, 0 fail, 0 skip**. Log `final-{rooms,nq08,nqtt1,nq13}-{plain,preload}.log` ghi kết quả trên mã cuối. Số ca của từng tệp không đổi.

Các gate bắt buộc đều xanh ở cả hai chế độ; số ca pass **mỗi chế độ**:

| Tệp `tests/nq/*.test.mjs` | Pass |
| --- | ---: |
| nqqa1_solo | 16 |
| nqqa2_classphoto | 2 |
| nqqa2_board_wall | 3 |
| nqphoto2_start_limit | 8 |
| nqfix1f_classphoto | 9 |
| nqfix2_classphoto_leave | 14 |
| nqpolish1_pose | 2 |
| nqpolish1_feedback | 62 |
| nq07_board | 39 |
| nq08_teachers | 17 |
| nq01_controller | 22 |
| nq13_integration | 20 |
| nqtt3_classphoto | 18 |
| nqtt1_timeline | 12 |

### Test mới: đỏ trên base, xanh trên nhánh

Mọi tệp mới có `await import('../net/register.mjs');` ở statement đầu; import repo động sau register. Không có skip/todo trong test mới. Kết quả trong bảng là **mỗi chế độ**, giống nhau ở plain và preload:

| Test mới | Mục | Base pass/fail | Nhánh pass/fail |
| --- | --- | ---: | ---: |
| nqpolish2_layout.test.mjs | 1, 5 | 4 / 4 | 8 / 0 |
| nqpolish2_timeline.test.mjs | 2, 9 installation | 3 / 4 | 7 / 0 |
| nqpolish2_classphoto.test.mjs | 3, 4 | 2 / 9 | 11 / 0 |
| nqpolish2_rooms.test.mjs | 6, 7, 9 nội dung | 0 / 8 | 8 / 0 |
| **Tổng** | **8 mục đã sửa** | **9 / 25** | **34 / 0** |

Tái hiện ban đầu trước sửa được lưu ở `base-new-*.log`. Sau khi hoàn tất test, `replay-base.mjs` tạm phục hồi chính xác byte của chín tệp runtime thay đổi từ base ghim, chạy toàn bộ test mới cuối cùng và NQNAME ở hai chế độ, rồi phục hồi toàn bộ byte nhánh. `base-replay-results.json` ghi hash base/nhánh và `restored:true`; log cuối là `base-final-*.log`. Không đổi nhánh, không stash, không dùng noibo.

### Base/env giữ nguyên

- `tests/nq/nqname_identity.test.mjs:181`, ca “OFF main bootstrap and unconditional graph never reach identity code or policy”: cả base và nhánh đều nhận `['js/nq/flag.js','js/nq/shared/ceremony.js','js/nq/site.js']`, trong khi oracle đòi riêng flag. **6 pass / 1 fail mỗi chế độ trên cả hai source**, cùng assertion và diff. Phân loại base/env; không sửa oracle ngoài tính năng của job. Đối chiếu `base-final-nqname_identity-{plain,preload}.log` và `tests/tests_nq_nqname_identity-{plain,preload}.log`.
- Hai ca có sẵn của `nqod5_extras` skip mỗi chế độ vì `NQOD5_MESHY unset: staged Meshy bodies required`; không thêm skip và không dùng chúng làm bằng chứng cho NQPOLISH2.

## Bằng chứng GPU và giao diện

Lệnh: `HPW_NO_DEPLOY=1 timeout 3600 node tools/qa/gpulock.mjs run -- node /Users/macstudio/hp-world-work/jobs-out/NQPOLISH2/capture.mjs before` và tương tự `after`.

- Chrome headless, ANGLE Metal **Apple M5 Ultra**, TIER 1, DPR 2, touch, 932×430 và 430×932; một browser mỗi lần dưới gpulock.
- Local static server cổng 0, URL có `?server=off&qa=1`; timeline đi qua `__hp.nq.qa.enter`, `walkTo`, `act` và nút của thầy. Base được phục vụ bằng overlay byte từ SHA ghim, cùng nội dung/asset/viewport.
- Asset còn thiếu trong checkout được đọc từ Git tại ASSETS_SHA `76247b71f3fe1efbebd1c60a36cace698ab9333a` vào fixture riêng của job. Không đọc host sản xuất, không kết nối game server.
- Ảnh lớp dùng factory UI/session production trên scene game thật với transport fixture cho trạng thái hosting; không tuyên bố đây là phiên server online. Hành vi session được kiểm bởi test mới và các regression router/client hiện có.
- Mỗi lượt trước/sau ở hai kích thước: **0 page errors, 0 console errors/HTTP errors** trong log cuối. Còn warning Three.js sẵn có và cảnh báo service worker bị QA chặn.
- `before-gpu.json`/`after-gpu.json`: renderer, tier, viewport, rect/hit-test của nút, trạng thái timeline trước/sau reader, khả dụng/nội dung của hai reader. Nhánh trả đúng cùng thứ tự thẻ; base không trả lại trò.
- Ảnh: `{before,after}-{932x430,430x932}-timeline.png`, `{before,after}-{932x430,430x932}-photo-host.png`, `{before,after}-932x430-teacher.png`. Đã xem ảnh sau sửa ở landscape và portrait; hàng nút đủ lớn, không bị cắt. `before-932x430-guest-signature.png` chỉ chứng minh mục 8 còn mở.
- Test layout mới chạy Chrome CPU với `--disable-gpu`; bằng chứng GPU là các lượt Metal riêng nêu trên, không dựa vào CPU renderer.

## Phạm vi và vệ sinh

- Thay đổi runtime: timeline/ui, classphoto/session + ui, rooms/classroom + truyen_thong, teachers/talk, một nhãn VI/EN trong classphoto.json, khối CSS NQPOLISH2 ở cuối nq.css.
- **Ngoại lệ glue đã được spec cho phép:** đúng **một dòng thêm** tại `js/nq/glue/install.js:128`, nối hai reader của mục 9. Không sửa `glue/view.js`, `interior/controller.js` hoặc `js/main.js`.
- KNOWLEDGE.md chỉ append; toàn bộ prefix byte/line-ending cũ được giữ nguyên. CSS cũng chỉ append và giữ nguyên prefix byte.
- Không sửa server, js/net, js/ui, classphoto/stage/slots, n1_character, checker text hoặc build_pages. Không thêm nội dung lịch sử. NQ13 kiểm provenance toàn bộ module NQ đã xanh.
- ESM syntax check mọi JS/MJS thay đổi bằng `node --input-type=module --check < file`; JSON hợp lệ; `git diff --check` sạch. Không có từ iPhone/iPad trong phần JS/CSS mới.
- Không push/deploy/release/restart, không Docker/OrbStack, không đọc credential hay auth home, không child agent. Chỉ đóng browser/server do job tạo; thư mục test tạm được dọn. Commit tiếng Việt trên nhánh job.
- Công việc hoàn thành trong giới hạn 110 phút.

## Test oracles updated

Không có. Giữ nguyên mọi assertion hiện hữu, kể cả NQNAME đỏ trên base.

## Incidental

Không có census/registry/count/snapshot edit ngoài WRITE_SET. `docs/NQPOLISH2_REPORT.md` là báo cáo task yêu cầu; E và jobs-out không được đưa vào commit.

STATUS: GO
