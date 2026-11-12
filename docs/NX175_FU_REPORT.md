# NX175FU — Hoàn thiện phần Hẹn gặp

Baseline snapshot: `2e5a1a526200ff69adc247d5729d148e43de227f`. Commit mã/test đã kiểm: `337d8e3`. Hai tiền điều kiện nội dung đều đạt; không dùng lịch sử merge để xác minh. Phạm vi: chỉ `meetingSection()` trong `js/phone/npc_contacts.js`, bổ sung assertion/test trong `tests/v2/nx175_meet.test.mjs` và báo cáo này.

Snapshot đã có nhãn hành động vi/en, hai đoạn nơi/giờ và container actions. Bản sửa giữ thứ tự tiêu đề, nơi hẹn, giờ game, nút hành động; bọc toàn bộ dải giờ vào một span `white-space:nowrap`, giữ nguyên U+2013 và U+2060 của formatter. Container `i1-phone-actions nx45-actions` có khoảng cách trên `var(--space-2)` và gap từ CSS hiện có; nút dùng lớp primary. Xác nhận giữ nơi hẹn ở dòng đầu, giờ game ở dòng sau và dùng chung cách hiển thị dải giờ.

Copy hành động vẫn là object `{vi,en}` với “Đặt điểm hẹn” / “Set meeting point”. Không thêm số vào UI, emoji, thương hiệu hoặc giờ hẹn tự đặt. `key:'meet'`, khóa dưới Thân, disabled khi đang tải/không khả dụng và runtime hẹn gặp được giữ nguyên. `final-scope-proof.json` xác minh phần production ngoài `meetingSection()`, `js/v2/npc_meet.js`, `js/npc80/contacts.js` và toàn bộ tệp test hồi quy được yêu cầu ngoài NX175 byte-identical nền.

Bằng chứng được ghi tại `/work/evidence/NX175FU/`; `baseline.json` ghim baseline và hash trước sửa.

- Trước sửa production: `node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-name-pattern='NX175 A1c' tests/v2/nx175_meet.test.mjs` — exit 1, bốn ca vi/en × solo/online cùng đỏ ở assertion mới về node dải giờ; không lỗi harness, không skip/TODO. Log `base-red.tap` dùng reporter mặc định spec.
- Bản sửa: `node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/v2/nx45_*.test.mjs tests/v2/nx116_*.test.mjs tests/v2/g12_talk.test.mjs tests/v2/i1d_*.test.mjs tests/v2/nx175_*.test.mjs` — exit 0, **109 đạt, 0 lỗi, 0 skip/TODO/cancel** (`focused.tap`). Test cũ ngoài NX175 không sửa; assertion cũ NX175 giữ nguyên. Assertion mới kiểm nhãn không có chữ số, dải giờ chứa U+2013 trên đúng một text node, nowrap, thứ tự, khoảng cách, primary và xác nhận hai dòng. Thêm hai ca vi/en cho đang tải, thất bại và phục hồi; khóa dưới Thân tiếp tục được kiểm trong vi/en × solo/online.
- `node /work/evidence/NX175FU/browser.mjs` — exit 0; production component với nội dung NPC thật, vi/en ở 390×844 DPR 3 và 1280×720 DPR 1, tám PNG cuối đã xem (`*-section.png`, `*-confirmation.png`), không page/console error hoặc request hỏng (`browser-summary.json`, `visual-review.json`, `screenshots.sha256.json`). Dải giờ có đúng một rect, không tràn, khoảng cách trước nút bằng token, màu primary khớp accent/on-accent, xác nhận xuống dòng; dưới Thân không có nút meet. Ảnh đầu chụp trong transition CSS/disabled được giữ trong `browser-initial/`; ảnh cuối chờ stylesheet sẵn sàng và reduced motion. Đây là kiểm tra component bằng trình duyệt phần mềm, không phải world boot hay đo GPU/hiệu năng.
- `node tools/check_i18n_js.mjs --ci --json` — exit 1; ratchet toàn repo còn một finding/growth có sẵn ở `js/lm/index.js:85`; tệp này byte-identical baseline (`i18n.json.gz`). Scanner trên riêng contacts: baseline và candidate cùng 13 finding với fingerprint giống nhau, không có finding mới (`i18n-target.json`, `scope-proof.json`).
- `node tools/ci_brand_grep.mjs --json` — exit 0; không hits, waiting hoặc stale (`brand.json`).
- `git diff --check` — đạt. `env -u CHROME_PATH -u PW_PATH node /work/attach/primer/test_select.mjs --base 2e5a1a526200ff69adc247d5729d148e43de227f --run` — hoàn tất exit 1; chọn 339/1439 tệp, không full suite (`selection.json`, `selected.log`, `selected-summary.json`). Dòng tổng kết nguyên văn: `TEST_SELECT pass=3034 fail=104 files=339 ms=7548506 skip=61`. Lượt đầu với môi trường mặc định đi vào probe NXJc bắt buộc GPU phần cứng; đã dừng cây tiến trình riêng có xác minh PID/birth time và lưu `selected-initial.log`, `selector-initial-stop.json`. Lượt hoàn tất không cấp browser port native để fixture tự báo skip; bộ test trực tiếp và kiểm tra component phía trên không bị skip.

| Nhóm selector | Đạt | Lỗi | Skip |
|---|---:|---:|---:|
| root + net | 265 | 2 | 2 |
| v2 | 717 | 1 | 4 |
| pages + wave7 + mapdata | 90 | 0 | 5 |
| other | 362 | 6 | 38 |
| server | 1600 | 95 | 12 |

Danh sách cuối có 15 tệp lỗi, đều đã được phân loại (`selected-summary.json`, `failure-comparisons.json`). `baseRerun` của acceptance checker xác nhận 14 tệp cũng lỗi trên snapshot nền, cùng môi trường không có browser port native: root `e10_hermetic_census`, `gfx_xb2a_provides`; v2 `nx154_front_catalog`; nhóm khác `i18n/nx131_js_scan`, `qa/nx153_telemetry`; server `anticheat_review`, `nx110_ownership`, `nx143_event_relationship`, `nx144_gift`, `nx145_world_buy_relationship`, `nx151_shop_world`, `nx152_workers`, `nx176_jobs_limits`, `nx90_claim_relationship` (các `base-*.json`, loại trừ rõ lượt NX110 sai đường dẫn đã đánh dấu vô hiệu). Đây là đối chiếu ở cấp tệp, không khẳng định mọi case có cùng chữ ký lỗi. Không sửa các tệp ngoài phạm vi; không gọi selector là xanh.

`server/test/google.test.js` bị crash native trong Wasm JIT disposal ở lượt selector. Baseline chạy lại đạt; candidate chạy độc lập đạt 13/13, không skip (`base-google.json`, `google-replay.tap`). Các tệp nguồn/test/DB liên quan byte-identical nền (`google-source-proof.json`). Giữ nguyên crash gốc và ghi nhận là lỗi native nhất thời có replay đạt; không coi đó là lỗi nền đã chứng minh hoặc bản sửa mã.

Kiểm nhận sau commit dùng `node /work/attach/primer/accept_check.mjs --tag NX175FU --report docs/NX175_FU_REPORT.md --no-tests --out /work/evidence/NX175FU/acceptance.json` — exit 0, `ACCEPT_SUMMARY ok=1 status=GO fails=-`; cảnh báo duy nhất `tests_skipped` (`acceptance.json`, `acceptance.log`). Cờ `--no-tests` tránh lặp lượt selector vừa hoàn tất sau hơn hai giờ; kết quả test và đối chiếu nền độc lập được lưu đầy đủ phía trên. Kiểm nhận này không chứng nhận selector xanh, world boot hoặc GPU thật.

STATUS: GO Trong phạm vi NX175FU: sửa bố cục và 109/109 test yêu cầu đạt; selector rộng còn lỗi nền và một crash native đã replay đạt, với các giới hạn nêu trên.
