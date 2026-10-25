# S30-JOBS · Trải nghiệm

Ngày 26/10/2026 · nhánh `d-s30-jobs` · cổng QA 10520.

## Đã làm

- Danh mục `content/discover/spots.json` + schema riêng: 15 điểm tại ID và tọa độ của LIFE1, LIFE2, QUAN, INTERIOR và năm nghề D4 đang có thể mở. Tất cả có tên, lời giới thiệu VI/EN, chủ điểm, thời gian 2–5 phút, lợi ích theo luật hiện có và nhánh thiên phú dạng dữ liệu. Ba nghề xe ôm, taxi và ngư dân phụ thuộc xe/tuyến Đồ Sơn chưa sẵn sàng nên không hiện như điểm thử.
- Biểu tượng thế giới dùng một `InstancedMesh` (tối đa một draw call và 8/16/24 quad theo TIER); nhãn chiếu lên màn hình cập nhật 250 ms, ưu tiên điểm gần và mờ khi xa. Dấu lần đầu nhấp nháy; gợi ý 150 giây dùng mũi tên/nhấp nháy TUT-B khi hệ này đang rảnh. Tùy chọn Cài đặt bật/tắt biển và toast gần; toast không khóa điều khiển, tối đa một lần mỗi ba phút.
- Map2 có lớp Trải nghiệm, lọc loại, danh sách gần bạn, thẻ mô tả và Chỉ đường dùng tuyến có sẵn. Hợp đồng `window` event `hp3d:phone-open` với `{app:'map',layer:'experience'}` mở điện thoại vào lớp này. Sổ tay ghi “Đã thử n/M” từ ACK thao tác thật, không bắt buộc và không tạo tiền/XP mới.
- Cẩm nang đọc cùng JSON, giải thích nhập môn chương 1, truyện chính khoảng 30 phút và cách tự tìm hoạt động. Manifest Pages phát hành JSON; `KNOWLEDGE.md` §10 ghi hợp đồng và đường QA.

## Kiểm thử

- `node --check` các JS đã sửa và `git diff --check`: đạt.
- `node --test tests/discover.test.mjs tests/map2.test.mjs tests/phone.test.mjs`: 17/17 đạt. Danh mục được kiểm ID hệ thật, tọa độ trùng điểm bắt đầu, đất khô và cách đường dưới 100 m.
- `tests/net` toàn bộ: 343 đạt, 28 lỗi của nền hiện tại (nhiều bài Node thiếu `window` trong `js/device.js`, các bài cảm giác xe và ngưỡng thời gian roadprobe); không có assertion mới từ S30-JOBS.
- `tests/pages` + wave7: 79 đạt, 1 skip, 0 lỗi sau khi cài `esbuild` cục bộ (`jobs_review/pages-wave7.log`).
- `server npm test`: gói này không là SO-9 nên không lấy kết quả bộ kiểm máy chủ làm cổng chặn; chỉ SO-9 chịu trách nhiệm cổng này.
- E2E GPU khóa bằng `tools/qa/s30_jobs.sh`: PC 1366×768 và di động 390×844 đều mở lớp qua sự kiện, lọc cờ tướng, mở thẻ và chỉ đường tới cà phê. PC hoàn tất sáu loại bằng ACK thật: cà phê, cờ tướng, đá cầu, check-in, cửa hàng và TTTM; di động hoàn tất cà phê. Bài bổ sung `tools/qa/s30_jobs_extra.mjs` trên SwiftShader hoàn tất câu cá và mở xe đẩy, không lỗi JS. `jobs_review/` có 6 ảnh điểm, 2 ảnh bản đồ, `browser.json`, `extra.json` và log.
- Hiệu năng TIER 1: Nhà hát biển tắt/bật 471→473 draw call, 1.377.944→1.377.960 tam giác, 4 biểu tượng; Chợ Sắt 288→289 draw call, 1.080.743→1.079.857 tam giác, 1 biểu tượng. Giao thông động làm số đo dao động; lớp mới chỉ có một mesh, mỗi biểu tượng là 2 tam giác, tối đa 8 ở TIER 1.
- `diag` lite/full dựng thế giới và không có `pageerror`. Cả hai bị công cụ báo `JS` vì tài nguyên nền `assets_lite/horizon/land.png` hoặc `assets/horizon/land.png` trả HTTP 404 (ba lần thử tải mỗi cấu hình); đây là lỗi tài nguyên còn tồn tại, không phải ngoại lệ JS từ S30-JOBS.

## Giới hạn cần giữ rõ

- Các nghề trực tuyến dùng hợp đồng máy chủ D4; bản solo công khai chỉ dẫn đường và ghi rõ cần trực tuyến, không tự phát lương. Gói này không đổi thoại/truyện chương do S30-STORY đang làm song song.
- E2E chưa hoàn tất thể dục sáng và thả diều vì khung giờ/thời tiết lúc chạy QA không hợp lệ; năm nghề D4 cần phiên trực tuyến và xác nhận việc của máy chủ. Không đánh dấu “Đã thử” thay cho các điều kiện đó.
- Vị trí TTTM `rb-4191` là điểm tạm của INTERIOR. Thẻ ghi rõ điều đó.
- Tệp `vendor/humanizer/SKILL.md`, `docs/HUMANIZE_VI.md` và `PHONE_API.md` được nêu trong việc giao nhưng không có trong worktree hoặc cây `hp-world-work`; lời VI/EN được biên tập theo giọng ngắn, tự nhiên của nội dung hiện có.


## Đã sửa

- F-S30-JOBS: sửa HIGH bằng cách bật capability QUEST3 và nạp nội dung/NPC nghề của hệ hiện có khi có adapter online, không phụ thuộc hostname/query QA. Xét adapter ngay ở màn tiêu đề (mode còn idle); dot3q khởi tạo sau khi vào game. Giữ cổng QA cho các công cụ debug khác. E báo tạm nghỉ nếu menu chưa sẵn sàng.
- Sửa cả hai NOTE: bản đồ chọn điểm gần nhất trong ngưỡng và bộ lọc; chỉ ghi ID đã chào sau khi gửi toast, không tiêu thụ lượt khi tắt/cooldown.
- Test hồi quy cho cả ba lỗi: `tests/discover_review.test.mjs`, gồm boot public với adapter idle/online và solo không adapter; cập nhật assertion cổng nghề cũ trong `tests/solo_public.test.mjs`.
- Kiểm: node --check 5 module thay đổi và git diff --check đạt; catalog/map/phone/public-solo/hồi quy 28/28; Pages + wave7 79 đạt/1 skip; net 437 đạt/1 skip/1 lỗi D16 `traffic16_sim` (xe đứng >150s), không sửa giao thông ngoài phạm vi. SO-9 chạy riêng vẫn lỗi nền `bao-ve-bi-mat.ps1` thiếu pause, không sửa script vận hành trong gói JOBS. Log: `C:/Users/Admin/hp-world-work/phaseD/story30/jobs-*-fix.log`.
- Không còn finding HIGH/NOTE nào để lại. Chưa tái chứng nhận E2E online hoàn tất năm nghề, mobile/PC, diag lite/full hoặc ảnh/perf GPU; lượt sửa này chạy phần không cần GPU theo yêu cầu. Các giới hạn E2E/tài nguyên của báo cáo gốc vẫn giữ nguyên. Không push/phát hành.

- Full server npm test: 765 total, 761 pass, 3 skip, 1 fail (SO-9 only), 939 s. No additional server failures. Final focused suite: 28/28.
