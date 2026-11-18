# NQPOLISH1 — Khảo sát, ảnh lớp và poll đá cầu

Ngày 18/11/2026. Nhánh `mac/NQPOLISH1`, base hotfix cố định `ecb1cae5e1c9a263ca7c86601497d14de9106c98`. Đã sửa và kiểm đủ ba lỗi phía client. Không đổi server, `js/main.js` hoặc các file NQ bị cấm. Không push/deploy/release, không dùng child agent.

Evidence: `/Users/macstudio/hp-world-work/jobs-out/NQPOLISH1/`. Báo cáo này được sao nguyên byte sang `E/NQPOLISH1_REPORT.md` và `jobs-out/NQPOLISH1/NQPOLISH1_REPORT.md`; thư mục E không được commit.

## Task 1 — Khảo sát chen vào hoạt động NQ

**Tái hiện: có.** Trên base, callback frame mở survey sau 1.201 giây dù root hoạt động NQ đang hiện; 57/62 trường hợp hồi quy đỏ. Guard cũ chỉ biết modal chung, interior/home và story/tutorial, nên bỏ sót UI NQ và lễ ngoài sân.

`js/demo_feedback.js` nhận các marker hiện có: `[data-nq-classphoto]`, `.nq-classphoto-preview`, `.nqBoardOverlay`, `.nqDialogClose`, `[data-nq-teacher-id]`, `.nqDrum`, `[data-nq-timeline]`, `[aria-labelledby="nq-role-title"]`, `[data-nq-reader]`, `[data-nq-keepsake]`, `[data-nq-classroom]`, `.nq-id-overlay`, và vase flying/toast/caption/confetti. Bỏ qua root/cha hidden hoặc display:none; các controls/clock/counter thường trực không làm hoãn vô hạn. Nhóm scene ảnh lớp và photoMode bảo vệ thời gian panel ẩn khi chờ khung chụp.

Guard lễ dùng chính `nqEnabled`, `inSite`, parser bảng lễ và `createCeremonyClock`. Kiểm cả năm buổi, sáu pha thật `gather/flag/speech/show/flowers/confetti` (pha kết thúc trong bảng là `confetti`), cùng QA date/phase và cách từ chối override sai/trùng. Survey chỉ đánh dấu đã hiện khi mở thật; ra ngoài trường, kết thúc lễ hoặc đóng hoạt động thì hiện lại.

Test: `tests/nq/nqpolish1_feedback.test.mjs`, **62/62 xanh** trong cả plain/preload. Evidence: `base-tests_nq_nqpolish1_feedback-*.log`, `branch-tests_nq_nqpolish1_feedback-*.log`.

## Task 2 — Người thật nghiêng trong ảnh lớp

**Tái hiện: có, bằng game thật trên GPU Metal.** Base chụp sau khoảng 0,8 giây warm, đúng lúc N1 nam còn trong Wave; ảnh thấy người nghiêng vào bạn bên cạnh. Ngoài ra, chọn clap gửi emote 3, làm N1 chuyển sang thân compatibility.

`slots.js` khai báo pose ảnh: emote 1 và thời gian ổn định 2,5 giây. `stage.js` dùng emote này cho cả local và remote, chờ Wave 2 giây cùng crossfade Idle 0,22 giây kết thúc. Ngay lúc chụp đưa locomotion local về đứng, giữ nguyên N1/uniform và hướng slot về camera. Cơ chế trả vị trí, camera, emote cũ và consent/visibility vẫn được kiểm. Stand-ins cũng đã kết thúc động tác khi lưu ảnh.

Test mới `tests/nq/nqpolish1_pose.test.mjs`: **2/2 đỏ trên base, 2/2 xanh trên branch**, cả plain/preload. Kiểm cả hai lựa chọn pose, remote spec, chưa chụp ở 2,2 giây, chụp sau khi ổn định và hoàn nguyên.

GPU: `node tools/qa/gpulock.mjs run -- node <OUT>/capture.mjs <before|after> [female]`, mỗi lượt có timeout 1.200 giây, một Chrome, ANGLE Metal **Apple M5 Ultra**, TIER 1, solo `?server=off`, local N1 thật + **8 stand-ins**. Asset pin `76247b71f3fe1efbebd1c60a36cace698ab9333a`; HTTP chỉ localhost. Before phục vụ stage/slots đúng từ Git base, không đổi checkout.

| N1 | Base | Branch | Kiểm model |
| --- | --- | --- | --- |
| Nam | Wave, nghiêng 26,35° | Idle, nghiêng 1,82° | N1 visible; legacy false; override nq_hs active |
| Nữ, đối chứng | Wave, 4,69° | Idle, 5,67° | N1 visible; legacy false; override nq_hs active |

Góc đo giữa trục Hips→neck và phương thẳng đứng tại render target 1600×900. Nữ vốn không có độ nghiêng lớn của nam trong mẫu này. Đã xem các PNG gốc; bốn lượt đều không có pageerror/HTTP lỗi. Evidence: `before-class-photo.png`, `after-class-photo.png`, `before-female-class-photo.png`, `after-female-class-photo.png`, các `*-preview.png` và `*-gpu.json`.

Đánh đổi: shutter chờ thêm khoảng **1,7 giây** so với mốc warm cũ. GPU chứng minh đường solo với stand-ins; remote được kiểm ở pose spec/consent và các hồi quy hiện có, không tuyên bố đã chụp hai người thật online.

## Task 3 — /v1/shuttle trả 403/400 trong sân

**Tái hiện: có, qua router và service thật.** `ext_b.js` poll `daily_state` mỗi 30 giây, kể cả khi đứng ở sân NQ. Base tiếp tục gửi sau 403 `not_eligible`: startup + chín lần poll thành 10 request. Request daily thiếu `requestId`; `shuttle2.command()` bắt buộc id cho mọi action trừ `state`, nên trả 400 `bad_request` trước khi chạy extension.

`index.js` nhớ đúng 403 `not_eligible` theo account trong RAM của phiên client, dùng chung cho mọi caller, giữ qua offline/reconnect cùng account; account khác vẫn được kiểm riêng. Response của transport/account cũ không được ghi cache. Network/503/daily_limit vẫn thử lại được. `ext_b.js` gửi UUID trong daily poll. Không đổi copy/UI hoặc server.

Test mới `tests/nq/nqpolish1_shuttle.test.mjs`: **2/6 đỏ trên base, 6/6 xanh trên branch**, cả plain/preload. Kiểm một request từ chối duy nhất, các action sau bị chặn, solo/account mới vẫn hoạt động, response cũ và lỗi tạm thời, daily poll nhận 200 từ router/service. Fixture dùng auth và DB adapter xác định trong RAM; không truy cập tài khoản hay dữ liệu thật. Evidence: `base-tests_nq_nqpolish1_shuttle-*.log`, `branch-tests_nq_nqpolish1_shuttle-*.log`, `tests-negative.json`.

## Kiểm thử

```text
TEST_SELECT SKIPPED_HOTFIX_OVERRIDE base=ecb1cae5e1c9a263ca7c86601497d14de9106c98 targeted_files=22 invocations=44
```

Dòng trên ghi nhận việc bỏ selector, không phải output giả của selector. Chỉ thị orchestrator 18/11 trong spec: **“Do NOT run the 53-minute test selector: run only the tests named below plus tests that reference the files you change”** thay thế yêu cầu selector chung ở đầu job. Không chạy `test_select --run` hoặc full suite.

- **22 file × plain/preload = 44 lượt xanh**, 396 test executions gồm subtest. Mỗi file chạy riêng, timeout 300 giây/lượt; manifest đầy đủ trong `tests-final.json` và từng log.
- Ba file mới: **70/70 xanh** mỗi mode; cả ba file đỏ khi replay source đúng base qua `NQPOLISH1_BASE`. Các ca đối chứng giữ hành vi cũ vẫn xanh trên base.
- Bốn file bắt buộc `nqfix1f_classphoto`, `nqfix2_classphoto_leave`, `nqphoto2_start_limit`, `nqqa2_classphoto`: xanh cả hai mode. Các test feedback, photo framing/visit/preview và shuttle liên quan cũng xanh.
- Preview layout hiện có được chạy Chrome headless, CPU (`--disable-gpu`), cả hai mode.
- ESM syntax check mọi file JS/MJS thay đổi bằng `node --input-type=module --check < file`: xanh. `git diff --check`: xanh. KNOWLEDGE được kiểm byte-prefix so với base: chỉ append, giữ nguyên line endings cũ.
- Gate riêng `tests/repo_hygiene_evidence.test.mjs`: xanh plain/preload sau staging; `E/NQPOLISH1_REPORT.md` được Git ignore, không nằm trong index.
- Không còn lỗi base/env trong tập cuối. Lượt đầu có lỗi/chờ ở fixture ghim shutter cũ; đã đối chiếu cùng test/source nguyên bản trên base (đều xanh) rồi cập nhật các mốc chờ dưới đây. `tests-baseline.json` ghi 10 lượt đối chiếu xanh.

## Test oracles updated

Căn cứ: Task 2 bắt buộc “capture on an upright frame … or use a calmer pose for the photo” và cấm kích hoạt thân compatibility; quy tắc **TEST ORACLES OUTSIDE WRITE_SET** của orchestrator cho phép cập nhật tối thiểu ghim hành vi cũ. Các oracle dưới đây chờ shutter 0,8 giây; chỉ tăng số frame tới pose mới và đổi tên một test cho đúng. Không xóa test hoặc bỏ/nới assertion về PNG, camera, restore, consent, visit, preview hay giới hạn Start.

| File:line | Trước → sau |
| --- | --- |
| `tests/nq/nqfix1f_classphoto.test.mjs:99` | Chờ 10 → 30 frame trước assertion done/preview |
| `tests/nq/nqphoto2_start_limit.test.mjs:118` | Chờ 12 → 30 frame trước kiểm Leave/Start rate limit |
| `tests/nq/nqfix1ffu_preview_layout.test.mjs:38` | Chờ 20 → 30 frame để có preview cho đo layout |
| `tests/nq/nqa34_world.test.mjs:184` | Sau countdown, 1 → 18 frame trước kiểm visit photo step |
| `tests/nq/nqtt3_classphoto.test.mjs:97` | Warm 8 → 25 frame trước kiểm fixed render target/restore |
| `tests/nq/nqtt3_classphoto.test.mjs:143` | Sau countdown, 1 → 18 frame; chuỗi đếm 5,4,3,2,1 và zero-network giữ nguyên |
| `tests/nq/nqtt3_classphoto.test.mjs:173` | Tên “visible pose peak” → “upright pose” |
| `tests/nq/nqtt3_classphoto.test.mjs:176` | Chưa có download sau 7 → 24 frame; frame kế tiếp vẫn phải tạo đúng một ảnh |
| `tests/nq/nqtt3_classphoto.test.mjs:187` | Warm 8 → 25 frame trước kiểm lock xuất hiện giữa placement/copy |

## Incidental

Không sửa census/registry/snapshot ngoài phạm vi. Ngoài năm file production trong WRITE_SET, ba test mới và KNOWLEDGE append, chỉ có năm oracle được liệt kê và báo cáo được yêu cầu. E/evidence, script QA và asset cache không được commit.

STATUS: GO
