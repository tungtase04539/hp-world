# CIFIX16 — báo cáo sửa hồi quy MIG1F

Base kiểm tra hiện tại là `b146d9d` (`base`). Tôi đã chạy đúng hai lệnh CI từ gốc repo trước khi sửa. Bằng chứng thô được lưu tại `/work/evidence/CIFIX16/`.

## Kết quả tái hiện

| Tệp | Trước sửa trên `b146d9d` | Sau sửa |
| --- | --- | --- |
| `mac-kit/tests/mackit.test.mjs` | 24 tests: 21 đạt, 3 hỏng, 0 skip; mã thoát 1 | 24 đạt, 0 hỏng, 0 skip; mã thoát 0 |
| `phaseD/tests/overlap.test.mjs` | 68 đạt, 0 hỏng, 0 skip; mã thoát 0 — **đã xanh trên b146d9d**, không đụng | 68 đạt, 0 hỏng, 0 skip; mã thoát 0 |

Lệnh đã chạy:

```sh
node --test --test-concurrency=1 mac-kit/tests/mackit.test.mjs
node --test --test-concurrency=1 phaseD/tests/overlap.test.mjs
```

Tệp khu vực khóa Mac được chạy thêm:

```sh
node --test --test-concurrency=1 tests/ai/mig1_mac_port.test.mjs
```

Kết quả trong Linux box: 5 đạt, 0 hỏng, 6 skip theo điều kiện Darwin của chính bộ kiểm thử. Đây là kiểm tra khu vực bị sửa, không phải thay đổi kỳ vọng.

## Nguyên nhân gốc

MIG1F bổ sung `mac-kit/mac_gpulock.mjs`. Ở dòng 72 bản lỗi, `acquireGpu()` lấy `HPW_MAC_GPU_SLOTS` từ `phaseD/env.mjs`, có giá trị mặc định `3`, rồi thử lần lượt `apple-gpu.lock`, `apple-gpu.lock-2` và `apple-gpu.lock-3`. Ba test mới trong `mac-kit/tests/mackit.test.mjs` không đặt biến này vì chúng kiểm tra một khóa logic duy nhất: mỗi test giữ `apple-gpu.lock` rồi yêu cầu contender phải timeout.

Vì CI noibo chạy trên Linux, contender đã chiếm slot thứ hai hoặc thứ ba thay vì chờ slot thứ nhất. Do đó các assertion hợp lệ ở dòng 184, 201 và 207 nhận được “Missing expected rejection”. Probe độc lập với `HPW_MAC_GPU_SLOTS=1` làm cả 24 test đạt, xác nhận lỗi là chính sách số slot chứ không phải timing, mtime hay quy trình reaper.

Đặc tả MIG1F yêu cầu “Mac behaviour stays as MIG1 delivered” và báo cáo MIG1 ghi “three independent Apple GPU pool slots”. Sửa giữ nguyên pool 3 slot trên Darwin, nơi runtime Mac thực sự chạy; trên Linux/Windows box, mặc định chỉ dùng một khóa logic khi không có cấu hình rõ ràng. Luồng Mac cutover vẫn đặt `HPW_MAC_GPU_SLOTS=3` tường minh trong `phaseD/mig_cutover.mjs`. Như vậy giá trị runtime Mac giữ nguyên 3 → 3; chỉ fallback kiểm thử ngoài Darwin đổi 3 → 1 để không tạo slot Mac giả.

## Sửa đã thực hiện

- `mac-kit/mac_gpulock.mjs:75`: chọn mặc định `3` khi `process.platform === 'darwin'`, và `1` trên nền tảng khác; `HPW_MAC_GPU_SLOTS` được ưu tiên nếu người gọi đặt rõ. Giới hạn 1..3, kế thừa lease, reaper, timeout và tên slot không đổi.
- `KNOWLEDGE.md:13628`: ghi lại bẫy này để các fixture ngoài Darwin không vô tình bỏ qua assertion timeout.
- Không sửa `mac-kit/tests/mackit.test.mjs`, `phaseD/tests/overlap.test.mjs`, kỳ vọng, ngưỡng, skip hay asset. Không đổi `ASSETS_SHA`, `tools/ai` hoặc deploy.

Kiểm tra cú pháp:

```sh
node --check mac-kit/mac_gpulock.mjs
```

Đạt. Probe cấu hình rõ `HPW_MAC_GPU_SLOTS=3` vẫn tạo đúng ba thư mục `apple-gpu.lock`, `apple-gpu.lock-2`, `apple-gpu.lock-3`.

## Đối chiếu test overlap

`phaseD/tests/overlap.test.mjs` hiện đã xanh nguyên trạng trên `b146d9d`; theo yêu cầu không chỉnh test hoặc mã của khu vực overlap. Log CI đính kèm ghi lỗi ENOENT với đường dẫn state tuyệt đối của môi trường noibo (`/home/agent/hp-world-work/phaseD/jobs/...`), trong khi lệnh chuẩn trên checkout hiện tại chạy toàn bộ fixture nội bộ và đạt 68/68. Không có bằng chứng cho phép thay đổi kỳ vọng hoặc thêm điều kiện bỏ qua, nên không sửa.

Các log thô tương ứng:

- `/work/evidence/CIFIX16/before_mackit.txt`
- `/work/evidence/CIFIX16/after_mackit.txt`
- `/work/evidence/CIFIX16/before_overlap.txt`
- `/work/evidence/CIFIX16/after_overlap.txt`
- `/work/evidence/CIFIX16/mig1_mac_port_linux.txt`
- `/work/evidence/CIFIX16/explicit_three_slots.txt`

STATUS: GO
