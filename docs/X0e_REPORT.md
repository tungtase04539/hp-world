# X0e — Attempt B: dừng tại kiểm tra đầu vào

Ngày: 2026-11-05. Base: `7ff5780c4218bfed4182201db3dd57d3ff893151`; tag local `noibo` trỏ đúng root commit. Đã đọc `/work/attach/primer/PROJECT_PRIMER.md` trước mọi thao tác kiểm tra repo, cùng `CLAUDE.md` và phần liên quan của `KNOWLEDGE.md`.

## Điều kiện dừng và bằng chứng

`/work/attach/X0e-in/` tồn tại, nhưng thư mục `basis/` và tệp bắt buộc `/work/attach/X0e-in/basis/MANIFEST.json` đều không tồn tại. Spec yêu cầu: “If `basis/MANIFEST.json` is missing, stop at once”. Vì vậy dừng trước triển khai, không thay encoder bằng nguồn khác.

Bằng chứng: `/work/evidence/x0e/stop_checks.json`. Lệnh tái kiểm: `python3 /work/evidence/x0e/stop_check_command.py`.

| Kiểm tra đã thực hiện | Kết quả |
|---|---|
| X0a | `REVISION = '186'` tại `lib/three.core.js`, được `lib/three.module.js` import; các loader, WorkerPool, ktx-parse, zstddec và basis transcoder JS/WASM yêu cầu đều có. |
| X0b | Đã đọc `js/gfx/budget.js`; có `BUDGET`, `budgetFor`, `tilingTexRes`, `heroTexRes`, `gfx2TexMiB` và các giá trị yêu cầu. Chưa chạy kiểm chứng bằng test do stop rule. |
| SHA256 attach / encoder | Không thể kiểm: thiếu manifest encoder. Không có kết luận về tính toàn vẹn đầu vào. |
| Working tree trước báo cáo | Sạch. |

## Công việc chưa thực hiện

Chưa vendor encoder, viết test đỏ, triển khai processing/packing/verification, ingestion/budget, runtime/probe hoặc hook `check_assets`. Chưa có số đo mẫu, bảng ngân sách, kế hoạch ingestion, kiểm determinism, contact sheets hay kết quả chất lượng.

Bộ test base/final, test mới, `waterbfs`, diag và probe không chạy: điều kiện dừng bắt buộc được phát hiện trước triển khai. Không tuyên bố các mục acceptance này đạt. Mã game và mọi tệp hiện hữu không thay đổi; chỉ thêm báo cáo này. `git diff --stat noibo` và kiểm phạm vi được lưu trong `/work/evidence/x0e/git_diff_stat.txt` và `scope_check.json` sau commit.

## Tự đánh giá / Claude decides / still open

Đây là báo cáo chặn đầu vào, không phải sản phẩm KTX2 dùng được. Chưa có cơ sở đánh giá chất lượng hình ảnh, lựa chọn encoder, hero mapping, ngưỡng hay thời gian encode. Không đề xuất hạ ngưỡng hoặc đổi ngân sách.

Host cần cấp thư mục `X0e-in/basis/` đúng spec, gồm encoder JS/WASM, LICENSE, NOTICE nếu upstream có và MANIFEST.json chứa nguồn/tag/commit/hash/bytes, rồi chạy lại X0e từ kiểm tra đầu vào và commit vendor. Toàn bộ pipeline và handoff cho XB3/XB2/REL2 vẫn chưa thực hiện. Không có commit triển khai; chỉ commit báo cáo tình trạng dừng.

STATUS: NO-GO: thiếu đầu vào X0e-in/basis
