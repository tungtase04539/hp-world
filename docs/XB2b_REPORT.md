# XB2b — báo cáo preflight

Dừng tại điều kiện tiên quyết bắt buộc, trước triển khai. Không có thay đổi runtime, công cụ bake, catalogue hoặc shader XB2b; không sửa XB3 để làm khớp hợp đồng.

## Base và điều kiện dừng

Đã đọc `/work/attach/primer/PROJECT_PRIMER.md` trước thao tác repo; đọc `CLAUDE.md`, các phần KNOWLEDGE liên quan và toàn bộ `docs/gfx/XB2_KITS.md`. Base archive/root duy nhất: `3176e448117d2f4e8388a33706f57ed69e7b5d10`. Đã tạo tag cục bộ `noibo` trỏ đúng root; không push.

Kiểm tra trực tiếp từng cặp đường dẫn/regex của REQUIRES trên base: **22/23 đạt**, một điều kiện không đạt:

```text
REQUIRES: js/gfx/materials/chunks.js :: \bregisterChunk\b
actual: no match
```

`js/gfx/materials/chunks.js` xuất `createChunks()`; đối tượng trả về có phương thức `register`, không có tên `registerChunk`. SHA-256 của file trên `noibo` và working tree đều là `2276e3c24698077306fd05d9ab63dbe8e638a2cb446263fc752cc5b20d45f9d2`. Kiểm lại bằng `git show noibo:js/gfx/materials/chunks.js`, không chỉ kiểm working tree.

API `registerChunk(slot, def)` thực tế nằm trong `js/gfx/materials/library.js:182` và được trả ra ở dòng184. `docs/gfx/XB3_MATERIALS.md`, phần “Program family and extensions”, cũng ghi đúng hai dạng `library.registerChunk(...)` và `createChunks().register(...)`. Đây là sai vị trí anchor trong hợp đồng dispatch; bằng chứng không cho thấy thiếu chức năng XB3.

Task quy định: “every REQUIRES line above matches … else `STATUS: NO-GO: XB2a chưa đủ`”. Vì vậy không tự thay điều kiện này bằng API ở file khác. `chunks.js` và `library.js` đều nằm ngoài allowlist chỉnh sửa. Host có thể sửa REQUIRES sang `js/gfx/materials/library.js :: \bregisterChunk\b` sau khi xác nhận hợp đồng, hoặc cung cấp base phù hợp rồi chạy lại XB2b.

`docs/XB2a_REPORT.md` kết thúc bằng `STATUS: PARTIAL` với các phần geometry prose/cap literal/night prose và authored material/visual acceptance còn mở. Handoff hiện có ghi các API assembler/chunks/batch/plan và follow-up XB2aFU. Không tiến hành đánh giá triển khai tiếp sau khi gate REQUIRES đã trượt.

## SHA-256 đầu vào

Đọc `files[]` của ba manifest và đối chiếu SHA-256 từng file; bỏ `X0e-in/basis/` đúng yêu cầu task.

| Gói | Đã kiểm | Sai/thiếu |
| --- | ---: | ---: |
| XB2-in | 79 | 0 |
| X0e-in, trừ basis | 39 | 0 |
| XB3-in | 9 | 0 |
| Tổng | 127 | 0 |

Nguồn số: `/work/evidence/xb2b/attach_sha256.json`; tóm tắt được sinh từ file này trong `preflight_summary.json`. Đã kiểm các file `samples/MANIFEST.json` và raster có trong `files[]`; không sao chép ảnh vào repo.

## Kiểm thử và các mục chưa chạy

Đã tạo worktree `/work/base` từ `noibo` và khởi chạy bộ nền:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs
```

Đã kết thúc tiến trình Node do gate tiên quyết trượt, rồi hoàn tất lệnh chờ duy nhất. Raw log giữ tại `/work/evidence/xb2b/tests_base.txt`; exit code **1** trong `base.exit`, nguyên nhân dừng được ghi tại `baseline_cancelled.json`. Bộ nền bị ngắt và có các test cancelled; đây **không phải một lần chạy baseline hoàn chỉnh**, không dùng các fail/cancel này để kết luận lỗi base hoặc candidate. Không có candidate runtime để so sánh.

Theo stop rule, chưa chạy sample encode, chưa thêm test đỏ/Provides XB2b, chưa lập card plan/coverage/memory, chưa dựng LOD1/LOD2 hoặc mở rộng cost, chưa có compile smoke, bake/determinism/KTX2 verify/contact sheets, probe ΔE/night parity/program/GL count, whole-suite final hoặc waterbfs. Không có số liệu giả lập để thay các gate này. Các commit triển khai1–6 chưa được tạo. Commit bàn giao chỉ gồm báo cáo này và đoạn KNOWLEDGE append.

## Bằng chứng và phạm vi

Bằng chứng trong `/work/evidence/xb2b/`:

- `start.json`: thời điểm bắt đầu.
- `attach_sha256.json`: expected/actual SHA-256 cho từng file.
- `requires.json`: kết quả từng điều kiện REQUIRES.
- `stop_gate.json`: root hash, SHA-256 base/working và nội dung file gây trượt.
- `preflight_summary.json`: tổng hợp đọc từ các kết quả thô.
- `tests_base.txt`, `base.exit`, `base.pid`, `baseline_cancelled.json`: lần chạy baseline bị ngắt theo stop rule.
- `scope.json`, `diff_stat.txt`, `evidence_inventory.json`: kiểm append-only, allowlist và kích thước evidence cuối.

Không có binary, raster, KTX2 hoặc đầu ra probe được commit. Không đổi file game, vật liệu XB3, budget, asset, generated data, cấu hình hay input. Kiểm scope xác nhận chỉ có `docs/XB2b_REPORT.md` và append cuối `KNOWLEDGE.md`; toàn bộ prefix KNOWLEDGE trên base giữ nguyên byte. `git diff --check` đạt. `git diff --stat noibo` được lưu trong `diff_stat.txt`; kích thước evidence trong `evidence_inventory.json`, dưới giới hạn task. Không có test implementation mới để tuyên bố “đỏ trên base / xanh trên final”.

## Quyết định, tự kiểm và bàn giao host

Không có quyết định thiết kế về card packing, kích thước, T0, geometry, shader hay chất lượng profile trong lượt này. Không thể đánh giá khác biệt paint mask/parallax/interior/fallback vì chưa triển khai. Không có kết luận màu hoặc hiệu năng SwiftShader; Chromium chưa chạy.

Host cần sửa hoặc đáp ứng điều kiện REQUIRES nêu trên trước. Sau đó chạy lại toàn bộ XB2b theo thứ tự commit: test đỏ; plan/catalogue/fallback; builders/cost; shader và compile smoke; bake/KTX2/runbook; probe ΔE; báo cáo/KNOWLEDGE. Full bake, OCR spot check, publish một commit `assets-storage` và repin tuần tự vẫn thuộc lượt hoàn thiện sau; chưa có runbook được đo để bàn giao.

STATUS: NO-GO: XB2a chưa đủ
