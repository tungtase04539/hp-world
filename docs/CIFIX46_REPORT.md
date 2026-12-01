# CIFIX46 — fixture NX143 thiếu dịch vụ ban bắt buộc của NX170

Base hiện tại: `5d8ab3c84669e11b26475cbdb54d70eae8cc6155`, working tree sạch trước lượt. Node `v24.21.0`, hộp Linux, dùng phụ thuộc có sẵn. Tái hiện nguyên lệnh CI: **2 đạt / 7 hỏng / 0 skip**, exit 1; sau sửa: **10 đạt / 0 hỏng / 0 skip**, exit 0, gồm đủ 9 ca cũ và 1 ca bảo vệ mới. Không có tệp được giao nào đã xanh trên base này.

## Nguyên nhân gốc và ngoại lệ sửa fixture

Đối chiếu `/work/attach/CIFIX46-in/culprit.diff:292`: NX170 thay phép kiểm `accounts.status` cũ trong NPC boundary bằng `await gateActor(app,claims.sub)`. `server/src/http/actor_gate.js:30` yêu cầu dịch vụ `chat.isBanned`; thiếu dịch vụ trả 503 tại dòng 13, trước `ensure()`, drain, talk hoặc gift. Fixture `setup()/mount()` của NX143 trước sửa chỉ cấp auth, sessions, v2bus, worldclock và quest3Authority, không có chat. Cả bảy ca lỗi đều dùng fixture này; ca A1 boot `FEATURES` thật vốn cấp chat và vẫn đạt trên base.

Đây là thiếu sót của tiền điều kiện test sau thay đổi có chủ đích, không phải sai quy tắc thưởng. Căn cứ ngoại lệ tại mục 3 của CIFIX46:

- **R1 — NX170 TASK 1**, `/work/attach/CIFIX46-in/orig_spec.md:31`: “banned 403 incl. chat.isBanned” và “fail closed (503) when a needed service is missing.” Giả định cũ **không cấp chat nhưng vẫn tới nghiệp vụ** phải đổi thành **cấp dịch vụ chat trước khi kiểm nghiệp vụ**. Khi thực sự thiếu chat, kỳ vọng đúng là 503.
- **R2 — NX170 TASK 2**, cùng tệp dòng 32: “BEFORE any write or side effect” và “gate in boundary() before fn()”. Cho phép NPC chạy khi không thể kiểm ban sẽ làm trái yêu cầu này.
- Production `server/src/main.js:76` đã đăng ký chat; `server/src/chat/index.js:1186` gọi `chat.init()` trước khi provide. Fixture được sửa theo cùng tiền điều kiện, với DB thật và clock được tiêm sẵn. Toàn bộ tài khoản của fixture NX143 là `18+`; actor gate chủ đích không cần playtime cho người lớn.

Vì R1/R2 yêu cầu giữ 503 khi thiếu dịch vụ, bản sửa nằm ở phần dựng fixture. **Không đổi mã production, không nới cổng actor, không đổi bất kỳ kỳ vọng/assertion/timeout nào của 9 ca cũ.** `assertion-integrity.json` đối chiếu byte và SHA-256 của từng thân test với base: 9/9 giống hệt; diff toàn bộ `server/src` rỗng.

## Bằng chứng cho từng ca cũ

Tên dưới đây là phần tên sau tiền tố `NX143 `. Mỗi hàng lỗi áp dụng R1/R2 ở trên: cung cấp chat thật để ca nghiệp vụ chạy sau cổng hợp lệ. Cột “kỳ vọng cũ → mới” chứng minh không thay giá trị kỳ vọng để làm xanh test.

| Test | Thực tế trước → sau | Kỳ vọng cũ → mới và tính đúng |
| --- | --- | --- |
| `simultaneous drains, new request replay and durable restart keep one completion and gain` | GET NPC 503 → 200 | HTTP 200 → 200; +8 và replay +0 giữ nguyên, vẫn kiểm một completion/gain và restart bền vững. |
| `incomplete and uncommitted producer work rolls back without a relationship receipt` | GET NPC 503 → 200 | HTTP 200 → 200; rollback vẫn 0 điểm/0 receipt, retry sau commit mới +8. |
| `list, reader, relationship write and receipt faults remain retryable and atomic` | GET NPC 503 → 200 | HTTP 200 → 200; đủ bốn fault vẫn rollback, retry đúng +8 sau commit, đủ bốn cảnh báo. |
| `ownership and canonical historical attribution reject unknown leads with one terminal refusal` | GET NPC 503 → 200 | HTTP 200 → 200; tài khoản khác vẫn +0, lead lịch sử đúng +8, lead không biết giữ một refusal. |
| `spoofed client facts, elapsed occurrences and valid bus notices cannot grant points` | POST talk 503 → 400 | HTTP 400 → 400; actor hợp lệ mới tới bộ kiểm payload giả, vẫn 0 điểm, không producer fact giả. |
| `both receipt identities are excluded before LIMIT and foreign receipts cannot hide help` | GET NPC 503 → 200 | HTTP 200 → 200; vẫn một receipt, +8 một lần và anti-join theo cả hai định danh. |
| `two bounded passes survive 200 permanent refusals and restart before real valid help` | GET NPC 503 → 200 | HTTP 200 → 200; 201 help thật, hai trang 128/73, 200 refusal, restart rồi +8 một lần giữ nguyên. |
| `A1 normal production discovery awards eight only for committed authenticated help` | Đạt → đạt | Không sửa thân ca; boot production đã có chat, +8/+0/replay/ownership giữ nguyên. |
| `flag off does not touch host services or expose NPC/help routes` | Đạt → đạt | Không sửa thân ca; flag off vẫn không chạm host hay lộ route. |

## Sửa gì

- `server/test/nx143_event_relationship.test.js:17`: import `createChat` production.
- `server/test/nx143_event_relationship.test.js:157`: mỗi mount tạo chat với DB và clock fixture, `await chat.init()`, provide trước API NPC và flush lúc unmount. Restart cũng tạo/khởi tạo lại service; không dùng stub `isBanned: false`.
- `server/test/nx143_event_relationship.test.js:389`: thêm một ca bảo vệ. Có help đã commit đang chờ drain, lần lượt GET NPC/POST talk/POST gift phải trả chính xác 503 khi mất chat và 403 `banned` với ban tạm thời thật. Trạng thái account vẫn active; help, số relationship/receipt, trang drain và gain event chứng minh không xử lý nghiệp vụ khi bị từ chối. Thu hồi sanction rồi GET mới nhận +8 và đúng một receipt/gain.
- `KNOWLEDGE.md:1` và §10: ghi bẫy fixture sau NX170 và cách khởi tạo đúng. Không sửa asset, ASSETS_SHA, công cụ AI, phụ thuộc hoặc đường dẫn bị cấm.

## Lệnh và kết quả

Đếm theo **đạt / hỏng / skip**. Log thô nằm tại `/work/evidence/CIFIX46/`.

| Lệnh từ gốc repo | Trước | Sau | Exit và bằng chứng |
| --- | --- | --- | --- |
| `cd server && node --test --test-concurrency=1 test/nx143_event_relationship.test.js` | 2 / 7 / 0 (9 ca) | 10 / 0 / 0 (9 cũ + 1 mới) | 1 → 0; `before-nx143.tap`, `after-nx143.tap` |
| `cd server && node --test --test-concurrency=1 --test-timeout=1200000 test/nx170_actor_gate.test.js` | Không chạy trước; mã gate và tệp test NX170 không đổi | 8 / 0 / 0 | 0; `region-nx170.tap` |
| Kiểm hash từng thân test cũ với `git show 5d8ab3c:server/test/nx143_event_relationship.test.js`, và diff `server/src` | 9 thân test gốc | 9/9 byte-identical, thêm 1 ca; runtime diff rỗng | 0; `assertion-integrity.json` |
| `git diff --check` | — | Đạt | 0 |

Tệp NX170 giữ nguyên cả kiểm thứ tự/mã lỗi, thiếu dịch vụ, age/playtime, ban, quota, các route tự phục vụ và census. Kết quả census: 25 hàng owned gốc, 23 resolved, 2 intentional còn mở, **0 rejected-with-side-effect, 0 new gaps, 0 coverage errors**. Tổng sau sửa hai tệp: **18 đạt / 0 hỏng / 0 skip**. Tóm tắt máy đọc: `test-summary.json`.

Đã dùng selector **chỉ lập kế hoạch**: `node /work/attach/primer/test_select.mjs --base 5d8ab3c84669e11b26475cbdb54d70eae8cc6155 --json --no-cache`; exit 0, `full=false`, chọn 34/1460 tệp trước khi bổ sung tài liệu (`selection-before-docs.json`). Danh sách kéo theo scanner/bot/asset/native/GPU ngoài hai khu vực đang kiểm. Theo mục 4 của đề bài CIFIX46, không chạy `--run` hay cả bộ; không có dòng `TEST_SELECT pass=…` để báo là đã chạy. Kiểm nghiệm thu dùng `--no-tests` sau khi đã chạy độc lập hai tệp ở bảng trên, không thay bộ chọn hay che lỗi test.

## Giới hạn và nghiệm thu

Chỉ hai tệp test NX143/NX170 được chạy. Không tái dựng tổ tiên noibo; nguyên nhân lịch sử đối chiếu bằng `culprit.diff` được cấp. Không push/deploy, không cài phụ thuộc hoặc dùng tác tử con. Bộ đầy đủ thuộc CI noibo sau gộp.

Lệnh nghiệm thu sau commit: `node /work/attach/primer/accept_check.mjs --tag CIFIX46 --no-tests --out /work/evidence/CIFIX46/acceptance.json`; dùng spec mặc định `/in/task.md`, báo cáo này và phạm vi test hẹp đã ghi trên. Exit 0: `ACCEPT_SUMMARY ok=1 status=GO fails=-`, `todo_skip=0`, `uncommitted=0`; cảnh báo `tests_skipped` chỉ việc không chạy selector, không phải skip trong hai tệp test. Kết quả lưu ngoài repo trong `acceptance.json` và `acceptance.log`.

STATUS: GO
