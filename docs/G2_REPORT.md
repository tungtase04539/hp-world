# G2 — attempt B: kiểm tra hợp đồng, 2026-11-05

Base: `a42c16f70439e32bfa17fa8151946701ec5886f5`. Cây làm việc ban đầu sạch.
Đã đọc `/work/attach/primer/PROJECT_PRIMER.md` trước mọi thao tác khác và đọc toàn bộ `docs/v2/CONTRACTS.md`, gồm phần Hooks (G0b).

## Thiếu hợp đồng lõi — dừng theo Step 0.4

Thiếu **cơ chế đăng ký/nạp feature máy chủ trong `server/src/game/v2/registry.js`**, để registry gọi `server/src/api/jobs4.js:register(app)` khi bật v2 mà không sửa tệp G0 hoặc `server/src/main.js`.

Bằng chứng từ toàn bộ tệp registry hiện có (16 dòng):

- Dòng 1–2 chỉ import `bus.js` và `push.js`.
- Dòng 3 và 5 chỉ export `parseBool` và `register`.
- Dòng 6–7 kiểm cờ; dòng 8–15 chỉ bind bus, tạo push, provide `v2bus` và đăng ký cleanup.
- Không có danh sách feature, API đăng ký feature, callback/plugin loader, dynamic import hoặc phát hiện `server/src/api/jobs4.js`. Các option được sử dụng chỉ là `enabled`, `log`, `send`.

Phần “Bus catalog and isolated server composition” của CONTRACTS mô tả đúng giới hạn này; Hooks (G0b) nối registry vào cuối main nhưng không bổ sung loader feature. Chỉ tạo tệp API jobs4 sẽ không làm registry nạp nó. Sửa registry/main hoặc tự nối đường chạy ngoài registry đều vi phạm phạm vi G2.

Đây chính là điều kiện dừng được ghi rõ trong Step 0.4 và Item 3.8 của đề bài. Không tự đặt tên API G0 mới, không sửa tệp G0, không triển khai các item còn lại và **không tạo commit**. Việc đọc tiếp các hợp đồng không liên quan và tạo test mới dừng tại điều kiện này.

## Contracts used

Chưa có import cho mã triển khai G2. Probe chẩn đoán chạy bằng Node qua stdin, không thêm mã vào repo, dùng:

| Export thực tế | Tệp | Mục đích |
|---|---|---|
| `register` | `server/src/game/v2/registry.js` | Kiểm hành vi đăng ký khi cờ tắt/bật |
| `v2bus` | `server/src/game/v2/bus.js` | Đếm subscription trước cleanup và sau cleanup |

Probe cũng kiểm namespace export của registry, kết quả đúng hai tên `parseBool`, `register`.

## Contract gaps for a G0 follow-up

G0 cần cung cấp và ghi rõ cơ chế nạp/đăng ký feature phía máy chủ để tệp API mới của G2 được gọi chỉ khi cờ bật. Cơ chế phải hoạt động mà G2 không sửa registry hay main. Đây là gap lõi; không dùng fallback và không yêu cầu người dùng phê duyệt giữa lượt.

Các gap nhỏ khác chưa được kết luận; không áp dụng fallback ví solo, thiết bị, xuất thân hoặc talent bus trong lượt này.

## Kiểm chứng và bằng chứng

Probe gọi registry thật với app giả ghi nhận lời gọi, sau đó gọi mọi cleanup:

| Cờ v2 | Lời gọi app | Route | Subscription khi chạy | Sau cleanup |
|---|---|---:|---:|---:|
| `false` | Không có | 0 | 0 | 0 |
| `true` | `provide('v2bus', ...)`, `onStop(...)` | 0 | 17 | 0 |

Probe thành công chỉ chứng minh hành vi registry hiện tại; không phải nghiệm thu HTTP jobs4. Bằng chứng tại `/work/evidence/g2/`: `base.json`, `registry_source.txt`, `bus_source.txt`, `push_source.txt`, `contract_excerpts.txt`, `registry_probe.json`, `final_tree.txt`. Không có dữ liệu người chơi hoặc khóa.

Không tạo test G2 nên không có dòng lỗi test mới trên base để dán. Các bộ v2/client/server, economy simulator, kiểm u18 money-equality, daily-cap, idempotency và bảng đo group bonus **chưa chạy**; không nhận bất kỳ kết quả đạt nào cho chúng và không phân loại lỗi kế thừa khi chưa đo.

Không chạy Chromium/diag/waterbfs: không có thay đổi mã game. Không có mã client mới để tải khi tắt cờ.

## Phạm vi thay đổi

`git diff --name-status a42c16f70439e32bfa17fa8151946701ec5886f5` rỗng: không thay đổi tệp đã theo dõi. Báo cáo này là tệp mới chưa stage/commit, theo ngoại lệ “commit nothing” của Step 0.4. `git status --short`:

```text
?? docs/G2_REPORT.md
```

Không append KNOWLEDGE, không sửa G0, dependency, migration hoặc tệp có sẵn; không push/deploy.

## Khác biệt đầu vào và Left for later

Đề bài giả định G0 đã cung cấp cách đăng ký feature qua registry; base thực tế chưa có. Áp dụng quy tắc stop-and-report của đề bài. Chưa đánh giá các khác biệt số liệu GDD/BUILD_PLAN khác sau khi gặp điều kiện dừng; không có lựa chọn thiết kế hoặc số liệu mới được triển khai.

Còn toàn bộ G2 sau khi G0 bổ sung hợp đồng: shared host/rank/log, migration 221, core jobs4, API/cờ, ca nhóm, solo, UI và các test/nghiệm thu. Handoff đã nêu trong đề vẫn là I1 wiring, G19 tiêu thụ talent bus, G21 bulk seeding và D1/G14 visuals.

STATUS: NO-GO: missing contract server/src/game/v2/registry.js server feature registration/loading
