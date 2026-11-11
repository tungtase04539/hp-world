# CIFIX14 — Khôi phục hàng chờ Shop4 qua cổng I1 mượn

`tests/v2/i1d_online.test.mjs` tái hiện trên base hộp `17a85110ae9f4e4f5296e57de1e971b1c90f8be3`: G8 có vị trí chờ thật nhưng Shop4 không dựng `QueueCard`, nên `assert.ok(row)` ở `tests/v2/i1d_online.test.mjs:16` thất bại. Log CI đính kèm trên `0ed513b` chỉ ghi `SIGKILL` ở cấp tiến trình test; lần chạy đúng lệnh trên base hộp thoát 1 với assertion cụ thể. Merge đầu tiên theo bisect đính kèm là `84e15ae` (NX34a).

`culprit.diff:749–760` cho thấy trước NX34a, Shop4 nhận cổng sẵn sàng có `request()` và gọi trực tiếp. NX34a thêm handle có thể hủy, đồng thời yêu cầu `net.economyAccountId?.() === ready.ports.account`. Cổng trong `tools/qa/i1d_server.mjs:51` đã gắn tài khoản vào `request` và trả mã đó qua `net`, nhưng không công bố `ports.account`. So sánh mã tài khoản với `undefined` làm `clientHandle` ném `account_changed` ngay lúc khởi tạo, trước GET `/v1/shop4` và trước khi dựng hàng chờ. `orig_spec.md:35` yêu cầu giữ cổng mượn, không tạo phiên xác thực trên đường ready-I1 và “no behavior/price/placement changes”; không có yêu cầu bắt cổng khai báo thêm `account`.

`js/phone/shop4.js:78–82` chụp mã tài khoản hiện tại của `net` khi cổng mượn không cung cấp `account` (`undefined`). Nếu cổng khai báo mã, kể cả giá trị `null`, handle vẫn dùng đúng giá trị đó để kiểm tra. Điều kiện kiểm tra `net`, tài khoản, cờ bật và vòng đời I1 cùng cơ chế hủy theo từng handle vẫn hoạt động. Shop4 tiếp tục gọi cổng mượn và không tạo phiên hay giải phóng cổng đó. Ghi bẫy này vào `KNOWLEDGE.md` §10.

Không đổi tệp test, fixture, kỳ vọng hay ngưỡng. Bài G8 giữ nguyên kiểm tra vị trí chờ, `QueueCard`, đúng một lệnh `queue_leave` cho `k1` có UUID và hàng chờ được cập nhật trong DB.

## Kiểm thử trước và sau

Chạy từng tệp từ gốc repo trên Node `v24.21.0`. Bảng ghi **đạt / hỏng / skip**.

| Tệp | Trước | Sau |
| --- | ---: | ---: |
| `tests/v2/i1d_online.test.mjs` | 4 / 1 / 0 | 5 / 0 / 0 |
| `tests/net/nx34a_session_lifecycle.test.mjs` | 158 / 0 / 0 | 158 / 0 / 0 |
| `tests/v2/g8_client.test.mjs` | 11 / 0 / 0 | 11 / 0 / 0 |
| `tests/v2/i1d_apps.test.mjs` | 12 / 0 / 0 | 12 / 0 / 0 |
| `tests/v2/i1d_lifecycle.test.mjs` | 7 / 0 / 0 | 7 / 0 / 0 |
| `tests/v2/nx27_shop_geometry.test.mjs` | 25 / 0 / 0 | 25 / 0 / 0 |
| **Tổng** | **217 / 1 / 0** | **218 / 0 / 0** |

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1d_online.test.mjs
node /work/attach/primer/test_select.mjs --files js/phone/shop4.js,KNOWLEDGE.md,docs/CIFIX14_REPORT.md --json
```

Trên base, năm tệp hỗ trợ dùng cùng lệnh Node với đường dẫn tệp tương ứng. Sau sửa, từng tệp hỗ trợ dùng lệnh dưới (`$test_file` là đường dẫn trong bảng); runner giữ cùng preload và concurrency, thêm reporter để ghi `TEST_SELECT`.

```sh
node --input-type=module -e 'import {runTests} from "/work/attach/primer/test_select.mjs"; process.exitCode = runTests(process.cwd(), process.argv.slice(1), {concurrency:1});' "$test_file"
node --import ./tests/net/register.mjs /work/evidence/CIFIX14/check-borrowed-account.mjs
git diff --check
```

Plan tự chọn 67/1284 tệp (`full=false`), gồm cả các tệp đồ họa, đóng gói và kiểm tra do trùng tên. Theo phạm vi CIFIX14, chỉ chạy tệp CI và năm tệp liên quan trực tiếp đến Shop4/I1 trong bảng. Năm dòng `TEST_SELECT pass=… fail=0 files=1` trong log lần lượt có 158, 11, 12, 7 và 25 bài đạt. Kiểm tra bổ sung với cổng thiếu `account`: phản hồi muộn sau đổi tài khoản bị từ chối và yêu cầu cũ bị hủy; tài khoản cũ hoặc `null` được khai báo bị từ chối trước khi gửi yêu cầu; cổng mượn không bị dispose.

Log trước/sau, mã thoát, plan selector và kiểm tra cổng mượn nằm trong `/work/evidence/CIFIX14/`. Kiểm tra cấu trúc sau commit dùng `node /work/attach/primer/accept_check.mjs --tag CIFIX14 --spec /in/task.md --no-tests --out /work/evidence/CIFIX14/acceptance.json` để giữ phạm vi test như trên.

STATUS: GO
