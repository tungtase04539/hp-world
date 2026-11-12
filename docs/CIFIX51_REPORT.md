CIFIX51 — sửa hồi quy NX110, ngày 2026-11-12, base `5e9815f11c90e18344cb7751b30ed7a433392003`.

Đúng lệnh CI `cd server && node --test --test-concurrency=1 test/nx110_ownership.test.js`: trước **1 đạt / 6 hỏng / 0 skip**, sau **7 đạt / 0 hỏng / 0 skip**. Không tệp đích nào đã xanh trên base. Bảy test ownership cũ giữ nguyên từng byte; sửa controller thực thi kịch bản. Tổng bốn tệp test thuộc vùng controller/capture đã kiểm đạt **23 / 0 / 0**, không hủy/TODO.

Đã đọc primer trước, rồi `CLAUDE.md`, kiến thức liên quan, `docs/CIFIX44_REPORT.md`, đặc tả NXZaR, failures và patch đính kèm. Không tìm merge hoặc dựng lại tổ tiên noibo. `baseline.json` đối chiếu ba tệp NXZaR với phần thêm mới trong `culprit.diff`: controller, test, báo cáo đều khớp byte. Mọi bằng chứng dưới `/work/evidence/CIFIX51/`; không sửa báo cáo lịch sử CIFIX44/NX110.

Nguyên nhân gốc gồm hai lỗi trong controller NXZaR:

1. Dòng cũ 197 ép `TRANSPORT:'uws'`; dòng 219 ép transport native cho cả API ownership. Native Linux x64/ABI137 cần GLIBC_2.38 nhưng hộp có 2.36; `safeFailure` che lỗi loader thành `nx110_run_failed`. Vì vậy sáu ca thất bại trước ownership/passive, kể cả các control writer/abort/disconnect/corruption. Đây là ràng buộc backend không cần thiết cho API kiểm chức năng bằng HTTP/WS thật, khác với kiểm native admission. `native-check.json` xác nhận Node v24.21.0, uWS package 20.71.0 và binary SHA-256 `f351ea7c11b26012c91673947ada450ebe5ded104c0fcc3f0844d76f4997546c`; banner 20.70.0 là thông báo cứng.
2. Sau khi API chạy bằng ws thật, lệnh CI còn **6 đạt / 1 hỏng / 0 skip**: ca real-route thất bại tại `summary.passive.shop4_passive.applied>0`. Controller cũ chỉ chờ thời lượng yêu cầu và `86400000 / vehicle.passivePerDay` cho credit đầu tiên của fleet, rồi collect. Shop còn phải có khách thật trước khi `shopIncomeStep` tạo credit; credit còn được làm tròn xuống số nguyên. Summary trung gian ghi GO, shop applied=0, fleet applied=2, wallet collect=2. Không phải assertion sai hoặc cần tăng ngưỡng test: controller chưa bảo đảm mục tiêu thu nhập của cả hai nguồn. Xem `after.tap`, `after/*/live.jsonl.summary.json`, `js/shared/v2/shop_sim.js:267`, `js/shared/v2/econ.js:74`.

Sửa trong `server/bots/v2_scen_ownership.mjs`:

- `:25`: thêm tùy chọn API `transport:'ws'|'uws'`, mặc định `ws`, từ chối `auto`/giá trị sai trước I/O. Đây là lựa chọn transport cụ thể, không tự fallback. I1g cũng dùng ws khi không yêu cầu worker (`server/bots/v2_scenarios.mjs:391`).
- `:200`: summary ghi transport requested/actual; public config hash vẫn bao gồm transport. `:220` kiểm `loadUws()` khi yêu cầu uWS, trả mã `nx110_native_unavailable` rõ ràng. `:228` xác nhận backend thực tế đúng yêu cầu và DB PGlite. FEATURES, `whenI1Ready`, inventory, geometry/catalog, HTTP/WS và DB authority đều thật.
- `:340`: giờ mở shop lấy từ `server.app.nowMs()`, đồng bộ với authority kể cả máy chủ test-clock riêng.
- `:389`: settle bằng GET `/v1/shop4` và `/v1/fleet` thật. Với real clock, `:400` chờ các hàng `v2_passive_credit` đã commit có `applied>0` từ cả `shop4_passive` và `fleet_accrual` cho từng actor, rồi mới collect. Deadline mới hữu hạn 120 s, đọc mỗi 5 s để không chia thời gian thành khoản thu nhập nguyên luôn bằng 0; không thay deadline/assertion test. Hết hạn → `nx110_passive_income_timeout`, không GO. Bản test-clock cố ý làm đầy cap và chặn thu nhập vẫn chạy đường cũ, giữ toàn bộ assertion daily-cap/full-till/replay.
- `:485`: CLI năm cờ gốc vẫn bắt buộc `uws`. A0 native không biến thành fallback/skip; lỗi native vẫn làm CLI exit 1/NO-GO.

Căn cứ giữ ý định NXZaR: đặc tả gốc `orig_spec.md:56` yêu cầu “one disposable loopback PGlite server, normal FEATURES” và “real WS participants”; các điều kiện này được kiểm bằng server/WS thật trên API ws. `:59–60` yêu cầu thu nhập, collect, replay và đối soát bằng đồng hồ thật; controller nay chờ dữ kiện đã commit thay vì suy từ đồng đầu tiên của fleet. `:77` yêu cầu “Worktree loadUws must load; mismatch/failure => NO-GO, never skip.” Điều này tiếp tục bắt buộc cho CLI/native API. CIFIX51 thay chính sách mặc định của API ownership để chạy kiểm chức năng trên CI; không tuyên bố ws là bằng chứng uWS.

Không sửa `server/test/nx110_ownership.test.js`: SHA-256 trước/sau `2c03681236e95bdde791b554251477225a586a1de1af06f3e01eade27a1378a0`, khớp patch thủ phạm. Không đổi kỳ vọng/fixture/timeout, không dùng ngoại lệ test sai. Thêm `server/test/nx110_transport.test.js`:

- `:37`: từ chối transport mơ hồ/sai trước tạo capture/summary.
- `:46`: chặn loader native trong tiến trình con, vẫn boot server thật, kết nối một WS thật, xác nhận không hề thử nạp native và cleanup 0 sau abort.
- `:69`: explicit uWS khi thiếu native phải lỗi tại boot, không kết nối actor hay fallback.
- `:83`: gọi chính entry CLI với năm cờ gốc, vẫn exit 1/NO-GO khi native lỗi. Mỗi tiến trình con phải chạy tới marker cuối (`:30`), tránh coi assertion crash cùng exit 1 là control đạt.

Cùng byte test mới chạy với controller nguyên bản đã lưu trước sửa cho **1 đạt / 3 hỏng / 0 skip**; không thay dependency hay dựng tổ tiên để làm đối chứng. Script luôn phục hồi controller candidate trong `finally`. Log `transport-verified-base-red.tap/.json` ghi SHA test. Kết quả candidate **4 / 0 / 0**. Giữ cả log phát triển trước khi bổ sung marker và lỗi mới ban đầu do observer đọc nhầm `server.config` thay vì `server.app.config`; chỉ sửa test mới đó, không ảnh hưởng bảy test cũ.

| Kiểm tra | Lệnh từ gốc repo | Đạt | Hỏng | Skip | Exit |
| --- | --- | ---: | ---: | ---: | ---: |
| Base, đúng lệnh CI | `cd server && node --test --test-concurrency=1 test/nx110_ownership.test.js` | 1 | 6 | 0 | 1 |
| Sau đổi transport, phát hiện lỗi passive thật | cùng lệnh CI | 6 | 1 | 0 | 1 |
| Candidate cuối, giữ nguyên test cũ | cùng lệnh CI | 7 | 0 | 0 | 0 |
| Test transport mới trên controller base | `cd server && node --test --test-concurrency=1 test/nx110_transport.test.js` | 1 | 3 | 0 | 1 |
| Test transport mới trên candidate | cùng lệnh transport | 4 | 0 | 0 | 0 |
| Capture và harness I1g liên quan | `cd server && node --test --test-concurrency=1 test/i1g_capture.test.js test/i1g_harness.test.js` | 12 | 0 | 0 | 0 |

Lệnh base chạy không override môi trường. Các lượt candidate dùng `OUT=/work/evidence/CIFIX51/<thư-mục>` chỉ để cơ chế có sẵn của test giữ capture/summary ngoài repo. TAP lần lượt là `before.tap`, `after.tap`, `final.tap`, `transport-verified-base-red.tap`, `transport-verified.tap`, `i1g.tap`. `test-results.json` tổng hợp số và hash TAP; `retained-summaries.json` giữ sáu summary cuối. Tất cả lượt hoàn tất có cancelled=0, TODO=0; các lỗi phát triển transport trước candidate cuối còn ở `transport*.tap`.

Ca real-route cuối: 2/2 actor hoàn tất, 2 offer thật, 22 replay, không server/HTTP/bot error; shop +4đ, fleet +18đ, collect 22đ, passive audit v2_till áp dụng 0. Bảng wallet độc lập có house_buy -24.000.000đ, front_buy -60.000.000đ, fleet_buy -2.860.000đ; số dư từng actor khớp opening + delta = final và không âm. Capture dùng 92,438 giây thật (18,552 phút game), không trình bày đây là smoke 20 actor/30 phút hoặc đo hiệu năng. Clock tổng hợp và dữ kiện lỗi có chủ ý của từng ca nằm trong summary; cleanup đều 0 timer/socket/waiter.

Chỉ chạy test đích, test transport và hai tệp capture/harness cùng vùng; không chạy cả bộ. Đã xem selection bằng `node /work/attach/primer/test_select.mjs --base 5e9815f11c90e18344cb7751b30ed7a433392003 --json --no-cache`: full=false, 34/1474 tệp; `selection-code.json` giữ lý do. Không chạy 34 tệp vì gồm scanner Pages/render/release ngoài vùng sửa; yêu cầu CIFIX51 ưu tiên giới hạn test đích và vùng liên quan. Không có dòng TEST_SELECT pass/fail từ một lượt `--run`, không suy diễn kết quả cho các tệp chưa chạy. Nghiệm thu tĩnh sau commit dùng `node /work/attach/primer/accept_check.mjs --tag CIFIX51 --no-tests --out /work/evidence/CIFIX51/accept.json`; các test liên quan đã chạy bằng lệnh trên, CI noibo chạy đầy đủ sau gộp.

`KNOWLEDGE.md:1` và mục nhật ký §10 thêm nguyên nhân/bẫy cùng commit. Phạm vi gồm controller, một test mới, knowledge và báo cáo này; không sửa production server/src, dependency/lock, asset/ASSETS_SHA, tools/ai hoặc symlink; không cài gói, push/deploy hay gọi tác tử con. Native uWS trong hộp vẫn không khả dụng; không chạy lại A3 20-actor native smoke hoặc tuyên bố A0 đạt. GO dưới đây xác nhận sửa hồi quy chức năng CIFIX51 và các test đã nêu.

STATUS: GO
