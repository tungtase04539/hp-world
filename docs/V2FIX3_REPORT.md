# V2FIX3 — điều kiện dựng bản phát hành trên Mac

A0 dừng tại bước nạp `esbuild@0.28.2`. Trên nhánh `fix/V2FIX3`, BASE và `noibo` lúc nhận việc cùng trỏ tới `d3c5d36784496212f403b83d2b726b9516199765`. Cả 12 điều kiện REQUIRES và một điều kiện REQUIRES_NOT đều đạt khi kiểm tra blob Git. Commit `ASSETS_SHA` ghim tại `9073cf7f5a87f03794ce3aa3ba1d5ec2421d860e` có trong kho local.

Node v24.22.2 trên macOS arm64 trả `MODULE_NOT_FOUND` khi dùng `createRequire` từ `tools/qa/package.json`. Thư mục `tools/qa/node_modules` của worktree chưa có. Gọi trực tiếp `releaseText('js/v2/flag.js', …)` của Pages cũng thoát 1 với lỗi “Thiếu esbuild”. Điều kiện chạy tiếp là worktree nạp và chạy được đúng bản esbuild đã ghim. Bằng chứng ở `jobs-out/V2FIX3/requires.json` và `jobs-out/V2FIX3/a0_release_text.log`.

| Phạm vi | Kết quả |
| --- | --- |
| TASK 1–6 | Dừng tại A0 trước khi tạo ứng viên hoặc test. Commit của lượt này chỉ chứa báo cáo. |
| A1 và A3, T0/T1 | Chưa chạy boot. Chưa có số request, heap sau GC/raw, peak, byte raw/gzip, boot ms, hay giá trị quan sát của `__hp.tier` và `__hp.gpu`. Chưa xác minh ngưỡng +60 request và +32 MiB. |
| Graph và initiator | Chưa có bundle để đếm EXCLUSIVE/external hoặc so sánh request trực tiếp. |
| A2, A4 và A5 | Chưa chạy TAP đỏ/xanh, đối chiếu hành vi, hồi quy và selector. Chưa có lỗi ứng viên được phân loại là kế thừa. |
| A6 | Phạm vi Git chỉ gồm báo cáo. Các export trong Provides còn thiếu trên BASE. |

Phép đo iPhone thật thuộc chủ dự án. Bằng chứng của lượt này chỉ xác nhận điều kiện dựng trên Mac. Danh sách gate và lệnh kiểm lại ở `jobs-out/V2FIX3/gates.json` và `jobs-out/V2FIX3/self_review.md`.

## V2FIX3 (2026-11-21)

Khi cấp worktree Mac cho Pages, kiểm tra nạp esbuild từ chính `tools/qa/package.json` và gọi một phép biến đổi nhỏ trước khi dành tài nguyên cho Chrome. Lần này manifest đúng phiên bản và commit asset có sẵn, nhưng bộ dựng dừng ngay ở tệp JS đầu vào thử nghiệm.

STATUS: NO-GO: esbuild missing on Mac
