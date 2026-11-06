# G0cT — kiểm thử discovery theo danh sách feature đã giao

Ngày chạy: 2026-11-06. Nhánh: `fix/G0cT`.
Base: `27b6ecc3a17a804826e18df2c52f29669caea109` (HEAD và noibo lúc nhận việc).
Binding: `phaseD/jobs/APPROACH_G0c.md`. Môi trường host Windows, Node v24.15.0.
Đã chạy `npm ci --no-audit --no-fund` trong server; package/lockfile không đổi.

## Thay đổi

- Chỉ thay test cuối của `server/test/v2_features.test.js`; hai test trước và helper dùng chung giữ nguyên byte.
- Boot A dùng danh sách `[name, module]` từ các tệp thường khớp `V2_FEATURE_FILE`, sắp bằng so sánh chuỗi thuần; boot B dùng discovery thật. So sánh toàn bộ snapshot routes/adminRoutes/timerCount, kể cả thứ tự route.
- Boot C dùng `explicitEmpty: true`, so với một boot riêng có `features: []`; giữ probe 404. Kiểm `v2bus.size() === 0` sau cả bốn lần stop; giữ dạng diagnostic có số routes/adminRoutes/timerCount.
- `docs/v2/CONTRACTS.md` chỉ thêm đúng câu G0cT được yêu cầu ngay dưới mục G0c feature registration. `KNOWLEDGE.md` chỉ nối mục G0cT. Không sửa registry, test khác hay runtime.

## Chứng minh có feature thật

Tạo bản sao tạm từ base của server/js/content/docs-v2, liên kết phụ thuộc server đã cài, rồi thêm duy nhất `features/zz_probe.js`. Adapter đăng ký `GET /v1/g0c_probe`, không thêm timer.

Chạy cùng một lệnh trên test gốc rồi test đã sửa trong bản sao:

```powershell
node --test --test-concurrency=1 "--test-name-pattern=G0c shipped feature" test/v2_features.test.js
```

- Test gốc: 0 pass / 1 fail, exit 1; assertion snapshot chỉ ra route thêm `GET /v1/g0c_probe`.
- Test mới: 1 pass / 0 fail, exit 0. Discovery và explicit `[zz_probe]` cùng 119 routes, 5 admin routes, 52 timers. Explicit-empty vẫn 118 routes, 5 admin routes, 52 timers và probe 404; các kiểm bus sau stop đều đạt.
- Đã xóa dummy bằng patch và bỏ junction phụ thuộc. Thư mục feature trong worktree thật luôn chỉ có README.md; không có dummy trong commit.

## Kiểm thử và đối chiếu

Hai lượt full chạy nối tiếp, mỗi cây đúng một lượt; baseline hoàn tất khi worktree còn sạch. Lệnh con thực tế, cwd là server:

```powershell
node --test --test-concurrency=1 test/v2_features.test.js test/v2_g0b_hooks.test.js
node --test --test-concurrency=1 "test/*.test.js"
```

| Lượt | Tổng | Pass | Fail | Skip | Exit |
|---|---:|---:|---:|---:|---:|
| Full base | 1600 | 1583 | 11 | 6 | 1 |
| Tập trung G0c + G0b | 10 | 10 | 0 | 0 | 0 |
| Full candidate | 1600 | 1583 | 11 | 6 | 1 |
| Capacity trên base, 6 lượt riêng | 12 | 12 | 0 | 0 | 0 mỗi lượt |
| Capacity trên candidate, 1 lượt riêng | 2 | 2 | 0 | 0 | 0 |

Hai full suite không có cancelled/TODO. Test discovery mới cũng đạt trong full candidate: 118 routes, 5 admin routes, 52 timers cho cả hai so sánh; explicit-empty probe 404.

Đối chiếu từng tên trong `suite-comparison.json`:

- Mười lỗi trùng tên: assertion `F2: OPS1 catalog stays byte-identical and unknown kinds fold to ops` và chín kiểm OPS1 backup/restore.
- Full base có native Wasm abort ở `test/boot.test.js`; tệp này đạt cả hai test trong full candidate.
- Full candidate có native Wasm abort ở `test/fix_server_capacity.test.js`, trong khi full base đạt hai test của tệp này. Cả hai abort cùng chuỗi `jit_page_->allocations_.erase(addr) == 1`.

Đã khôi phục test G0c gốc trong bản sao base sau proof, rồi chạy riêng nguyên lệnh dưới sáu lần trên base và một lần trên candidate:

```powershell
node --test --test-concurrency=1 test/fix_server_capacity.test.js
```

Cả bảy lượt đều đạt 2/2; không tái hiện abort capacity trên base. Tệp capacity có cùng SHA-256 `FFE8CE0B937C73FEF56752E9B05F1C650433257F4AE87D54BE2947A8A2CD6AFF` ở hai cây; runtime của nó không đổi. Số lượng pass/fail bằng nhau, nhưng vẫn có **một tệp lỗi candidate chưa xác minh là kế thừa**. Giữ gate “no new failures” chưa đạt; không sửa test khác, runtime hay cờ V8 để che abort.

## Bằng chứng và phạm vi

Bằng chứng nằm tại `C:/Users/Admin/AppData/Local/Temp/hp-G0cT-8797a9fb0dfe410683de7318bbd16795/`: `server-base.log`, `server-final.log`, `targeted.log`, `proof-original.log`, `proof-candidate.log` và các tệp `.result.json` tương ứng. `suite-comparison.json` chứa số liệu và tên lỗi base/candidate; `capacity-base.json`, `capacity-candidate.json` và các log cùng tiền tố giữ bảy lượt đối chứng. `scope-check.json` xác nhận đúng bốn tệp cho phép, hợp đồng chỉ thêm một câu, KNOWLEDGE append-only và phần trước test đích không đổi. `git diff --check` sạch.

Review tĩnh đã bổ sung danh sách tên tệp vào thông báo assertion discovery. Không mở rộng snapshot hay helper ngoài phạm vi yêu cầu.

Điểm đọc: [test discovery](../server/test/v2_features.test.js#L106), [câu hợp đồng](v2/CONTRACTS.md#L478), [ghi chú kỹ thuật](../KNOWLEDGE.md#G0cT).

## Cleanup còn lại

Bộ duyệt tự động từ chối xóa bản sao và archive, chỉ trả `blocked by policy`, không kèm lý do cụ thể. Đã dừng các lần thử xóa. Trong thư mục bằng chứng vẫn còn `copy/` và `copy.tar`; dummy và junction đã được xóa riêng. `cleanup-state.json` ghi trạng thái còn lại. Chưa đáp ứng yêu cầu xóa toàn bộ bản sao tạm.

STATUS: NO-GO: native abort capacity trên full candidate chưa tái hiện trên base; cleanup bản sao tạm bị bộ duyệt tự động chặn.
