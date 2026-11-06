# G3gFUFU — chốt tài liệu G3gFU

Ngày 06/11/2026. Đã đọc primer trước; hai precondition theo nội dung đạt:
`port.js` có `clampQuality`, `docs/G3gFU_REPORT.md` tồn tại. Đầu vào thiếu mục
KNOWLEDGE G3gFU và còn kết quả/STATUS chờ kiểm trong báo cáo G3gFU.

- Chỉ append mục G3gFU vào `KNOWLEDGE.md`: re-baseline fixture G3fFU, lỗi mean
  sáu grade `0.8` thành `0.7999999999999999` và clamp G0, UNLOAD live payout,
  contract kiểm nội dung tệp.
- Chốt hai dòng kết quả và `STATUS: XONG` trong `docs/G3gFU_REPORT.md`, giữ
  các lỗi baseline và giới hạn lịch sử; bổ sung đường dẫn log chạy lại.

| Lệnh chạy lại | Kết quả | Log tại `/work/evidence/g3gfufu/` |
|---|---|---|
| `cd server && node --test --test-concurrency=1 test/jobs4_port_service.test.js` | 27/27 đạt | `server-final.log` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g3g_*.test.mjs` | 4/4 đạt | `contract-final.log` |

Cả hai exit0, 0 lỗi/cancelled/skip/TODO. Chỉ thay hai tài liệu được giao và báo cáo
này; mã và test giữ nguyên. `tests/v2/migration_220.test.mjs` thuộc G0, giữ nguyên
byte. Kiểm append-only, SHA-256 và phạm vi lưu trong `verification.json` cùng thư
mục bằng chứng; không cài gói hoặc dùng tác tử con.

STATUS: XONG
