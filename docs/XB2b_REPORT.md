# XB2b — Attempt B: dừng ở cổng hợp đồng (2026-11-06)

Không triển khai XB2b vì stop rule bắt buộc: **22/23 REQUIRES khớp trên base**, còn `js/gfx/materials/chunks.js :: \bregisterChunk\b` không khớp. Đây là lệch đường dẫn/tên API của cổng dispatch; không phải bằng chứng rằng khả năng đăng ký shader chunk của XB3 bị thiếu.

Base cục bộ: `0b6a535a6d0844dde9e4cb6189a6a4e8e369cbd9` (root commit từ archive), đã tạo tag `noibo` đúng yêu cầu. Đã đọc `/work/attach/primer/PROJECT_PRIMER.md` trước mọi thao tác repo. Không có ref/history `noibo` của host để suy diễn thêm.

## Điều kiện dừng và API thực tế

Đề bài quy định: “every REQUIRES line above matches … → else `STATUS: NO-GO: XB2a chưa đủ`”. Kiểm tra trực tiếp bằng `git show noibo:<path>` và regex Python, không dùng số dòng cũ.

- `js/gfx/materials/chunks.js:2`: `export function createChunks(){`
- `js/gfx/materials/chunks.js:4`: `function register(slot,{id,code,uniforms={}}={}){`
- `js/gfx/materials/chunks.js:13`: `return {register,hash,code,uniforms,lock(){locked=true;},get locked(){return locked;}};`
- `js/gfx/materials/library.js:182`: `function registerChunk(slot,def){chunks.register(slot,def);for(const m of materials.values())m.needsUpdate=true;}`
- `docs/gfx/XB3_MATERIALS.md:159`: `library.registerChunk('light_end', {`
- `docs/gfx/XB3_MATERIALS.md:166`: `chunks.register(slot,{id,code,uniforms});`

`chunks.js` trả API `register`; wrapper `registerChunk` có trong `library.js`. Handoff XB3 cũng mô tả hai cách gọi đúng như trên. Không thêm alias/comment để ép regex đạt: cả hai tệp đều ngoài allowlist XB2b. Host cần sửa REQUIRES thành `js/gfx/materials/library.js :: \bregisterChunk\b`, hoặc điều chỉnh hợp đồng upstream theo quyết định của chủ gói, rồi chạy lại preflight. Đây là đề xuất sửa cổng; lượt này không tự bỏ qua stop rule.

Dòng cuối `docs/XB2a_REPORT.md` trên base:

> STATUS: PARTIAL: đã có commit 1–6 và bàn giao; còn geometry prose/cap literal/night prose ở mục 3, authored material/visual acceptance ở mục 4, rồi cập nhật cost/probe/report tương ứng.

Đã đọc toàn bộ `docs/gfx/XB2_KITS.md`, gồm `For XB2b`, `For XB2c` và `Open`; đã đối chiếu ghi chú XB2aFU trong KNOWLEDGE. Báo cáo gốc vẫn là PARTIAL. Lượt này dừng vì REQUIRES sai nên không chứng nhận độc lập phần hình học còn mở của XB2a. Các hợp đồng assembler, normalizeKit, LOD0 chunks, batch và plan table trong danh sách đều khớp.

## SHA đầu vào

| Gói | Tệp kiểm | Thiếu/sai | SHA256 manifest |
| --- | ---: | ---: | --- |
| XB2-in | 79 | 0 | `1741beca707a59a4aed22e48e77b26959d4e1a64c95b8dbc4ba56a61abb7abba` |
| X0e-in | 39 | 0 | `345d7a0501b998de206bcac94fa1fc02cd13c26a2e2d41051351edd7df5509f7` |
| XB3-in | 9 | 0 | `83e023f1310367f88110d172ee3756c89bac5f0c5404dadc4c68bb81fef748b3` |

Đối chiếu mọi `files[]` của các manifest được chỉ định; bỏ qua `X0e-in/basis/` đúng yêu cầu. Các `samples/MANIFEST.json` nằm trong danh sách đã kiểm. Bằng chứng từng tệp gồm SHA kỳ vọng/thực tế trong `/work/evidence/xb2b/attach_checks.json`. Không sửa attachment.

## Công việc và kiểm chứng

- Đã hoàn tất primer, tag base, SHA đầu vào, toàn bộ regex REQUIRES và xác nhận tên API thực tế.
- Đã tạo worktree `/work/base` và thử khởi chạy suite nền theo lệnh yêu cầu. Không có TAP output, exit marker hoặc tiến trình còn chạy khi kiểm tra lại; **không coi là baseline đã chạy xong hay đã đạt**. Log rỗng được giữ trong evidence.
- Encode mẫu chưa khởi chạy: cổng hợp đồng lỗi trước bước này. Không có sample KTX2 để tuyên bố đã nghiệm thu.
- Chưa tạo test XB2b đỏ trên base, planner/catalogue/fallback, LOD1/LOD2, shader, bake hoặc probe. Không có số coverage, memory, triangles, programs, ΔE, window parity hay cost để báo cáo.
- Suite final, waterbfs và smoke Chromium chưa chạy do dừng preflight. Không có thay đổi mã game hay shader cần xác minh trong lượt này.
- Chỉ thêm báo cáo này và append mục XB2b vào cuối KNOWLEDGE; không sửa module có sẵn, budget, asset, tệp sinh tự động hay protected paths. Không push/deploy/cài gói/tạo tác tử con.

## Bằng chứng và phạm vi

Mọi số trong báo cáo được sinh từ JSON kiểm tra bằng `/work/evidence/xb2b/write_preflight_report.py`; không ước lượng hay mượn số nghiệm thu của lượt khác.

- `contracts.json`: cả danh sách REQUIRES, kết quả trên `noibo`, SHA256 nguồn.
- `attach_checks.json`: chi tiết từng attachment.
- `preflight_summary.json`: kết luận, vị trí API và trạng thái chưa chạy các bước sau.
- `chunks_base.txt`: nguồn `chunks.js` trên base để review lỗi cổng.
- `scope_check.json`, `diff_stat.txt`: kiểm allowlist, KNOWLEDGE append-only và thống kê diff sau khi viết báo cáo.

Diff so với `noibo` (chỉ các đường dẫn được phép):

```text
 KNOWLEDGE.md        |  5 ++++
 docs/XB2b_REPORT.md | 69 +++++++++++++++++++++++++++++++++++++++++++++++++++++
 2 files changed, 74 insertions(+)
```

## Quyết định, tự đánh giá và bàn giao host

Tuân thủ stop rule; không dùng `library.registerChunk` để tiếp tục khi regex bắt buộc vẫn sai. Không phát sinh quyết định thiết kế về card, packing, T0, cell size hay shader. Chưa có sản phẩm XB2b để đánh giá khác biệt thị giác (tint edges/parallax/interiors/fallback); mọi acceptance liên quan vẫn chưa được kiểm.

Host cần sửa hoặc xác nhận lại hợp đồng dispatch rồi giao lại XB2b. Toàn bộ việc còn lại theo thứ tự commit: (1) tests đỏ; (2) planner/catalogue/fallback và gates coverage/memory; (3) builders + cost; (4) shader + compile smoke; (5) bake hai lượt/encode/verify/runbook; (6) probe ΔE/night/counts; (7) suite và báo cáo nghiệm thu đầy đủ. Chưa đủ cơ sở viết lệnh full bake, ước lượng thời gian, OCR spot check hay publish/repin cho một tool chưa tồn tại. Không publish hay repin từ lượt NO-GO này.

STATUS: NO-GO: XB2a chưa đủ
