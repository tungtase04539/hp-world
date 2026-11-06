# G17aFU — Nối danh tiếng vào composition v2 (2026-11-06)

Base: snapshot một commit `4b142d1b75ad8b75f84ab562f01f797be7999f79`. Đã đọc `/work/attach/primer/PROJECT_PRIMER.md` trước mọi thao tác, sau đó `docs/G17a_REPORT.md`; xác nhận đủ bốn tiền điều kiện bằng nội dung tệp. Không dùng lịch sử/ancestry để suy đoán trạng thái merge.

Bằng chứng ghi dần tại `/work/evidence/g17afu/`: `baseline.json`, `base_rep_feature.txt`, `client_new.txt`, `client_g17a.txt`, `server_rep.txt`, `server_composition.txt` và các kết quả JSON tương ứng.

## Thay đổi

- Thêm `server/src/game/v2/features/rep.js`, theo adapter shop4: export async `register(app,ctx)`, gọi API bằng `{enabled:true,bus:ctx?.bus}`. Registry hiện hữu tự nạp khi bật v2; API sở hữu bốn route, refresh 600 giây và sampler ghé nhà 60 giây.
- Thêm `server/test/rep_feature.test.js`, dùng server thật với PGlite và `FEATURES` hiện hữu, discovery mặc định và cổng ngẫu nhiên. `V2_ENABLED` unset/`0`: `/v1/rep` trả 404, không service/route/timer rep. `true`: đủ bốn route có auth (không token trả 401), gọi được cả hai callback timer. `app.stop` hủy chúng trước khi nhả bus; cuối cùng timer count và bus size đều 0.
- Thêm `tests/v2/g17aFU_transport.test.mjs`: thiếu `baseUrl` hoặc `authHeaders` hiện `Sắp mở`; ca transport thật do mount tạo chờ header xác thực, unmount rồi mới trả header không gửi request nào và không dựng lại DOM. Không cần sửa `js/phone/rep.js`.

Migration 229, API/engine G17a, báo cáo G17a và mọi tệp tracked cũ giữ nguyên. Không sửa default-path client, manifest hoặc nguồn dữ liệu shop/Sổ; các phần bàn giao I1 và giới hạn G17a trong báo cáo gốc vẫn áp dụng. Không thêm mục KNOWLEDGE vì allowlist task này chỉ cho bốn tệp mới.

## Chứng minh test đỏ trước triển khai

Chạy chính tệp test server cuối trước khi tạo feature adapter:

```sh
cd server && node --test --test-concurrency=1 test/rep_feature.test.js
```

Exit 1, **1 pass / 1 fail**, dòng lỗi nguyên văn trong `base_rep_feature.txt`:

```text
✖ G17aFU flag on: default v2 discovery serves four rep routes and stops both timers (4878.916079ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
```

`actual: []`; expected: `GET /v1/rep`, `GET /v1/rep/board`, `GET /v1/rep/votes`, `POST /v1/rep/vote`. Sau đó chỉ thêm adapter năm dòng để hoàn tất implementation.

## Lệnh đã chạy

| Lệnh | Kết quả |
|---|---|
| `node --test tests/v2/g17a_*.test.mjs` | 15 pass, 0 fail/skip |
| `node --test tests/v2/g17aFU_*.test.mjs` | 2 pass, 0 fail/skip |
| `cd server && node --test --test-concurrency=1 test/rep_*.test.js` | 24 pass, 0 fail/skip |
| `cd server && node --test --test-concurrency=1 test/v2_features.test.js` | 3 pass, 0 fail/skip; discovery `[jobs4,rep,shop4]` bằng danh sách explicit |
| `git diff --check` | Đạt |

Các lệnh được wrapper `/work/evidence/g17afu/run_check.py` ghi nguyên output và exit code. Không cài gói, chạy Chromium/GPU, gọi tác tử con hoặc push. PGlite kiểm chức năng/transaction trong hộp, không chứng nhận khóa nhiều kết nối PostgreSQL thật hoặc hiệu năng.

## Phạm vi diff

Đầu ra `git diff --name-status` sau `git add -N` và trước commit (đối chiếu lại bằng `git diff --cached --name-status` sau stage):

```text
A	docs/G17aFU_REPORT.md
A	server/src/game/v2/features/rep.js
A	server/test/rep_feature.test.js
A	tests/v2/g17aFU_transport.test.mjs
```

Tổng cộng **44/44** kiểm thử đạt, không skip/TODO. `scope_audit.json` xác nhận chỉ bốn additions, đều là tệp thường; hash migration 229, báo cáo G17a, API/engine/phone rep, adapter shop4 và KNOWLEDGE khớp base. Phạm vi stage được kiểm bằng `git diff --cached --name-status` và `git diff --cached --check` trước commit. SHA commit cục bộ được ghi ngoài repo trong `delivery.json` để tránh tự tham chiếu. Trailer commit dùng `Co-Authored-By: gpt-6.1-sol <noreply@openai.com>`.

STATUS: GO
