# XB2b — attempt B, kiểm tra điều kiện đầu vào (2026-11-06)

**NO-GO tại stop rule XB2a.** Chưa triển khai baker, catalogue, shader hoặc LOD1/LOD2. Ba manifest đầu vào hợp lệ và mọi API bắt buộc có mặt, nhưng điều kiện trạng thái của dependency chưa đạt: phần còn lại vẫn bao gồm hình học của assembler.

## Điều kiện dừng và bằng chứng

Task cho phép XB2a `PARTIAL` chỉ khi phần còn lại **không bao gồm assembler, chunks, batch hoặc plan table**. Đây là điều kiện riêng, ngoài việc regex của từng API có khớp hay không.

- `docs/XB2a_REPORT.md:3` xác nhận API đã triển khai nhưng hình học theo toàn bộ prose XD2 còn cần hoàn thiện.
- Dòng cuối `docs/XB2a_REPORT.md:18039`: `STATUS: PARTIAL: đã có commit 1–6 và bàn giao; còn geometry prose/cap literal/night prose ở mục 3, authored material/visual acceptance ở mục 4, rồi cập nhật cost/probe/report tương ứng.`
- Đã kiểm cả follow-up để tránh coi lỗi lịch sử là lỗi hiện tại: `docs/XB2aFU_REPORT.md:345` ghi `STATUS: PASS — các cổng kỹ thuật XB2aFU; phạm vi placement/art còn mở được liệt kê ở trên.` Follow-up đã sửa cap và nhiều nhánh night; **không dùng các lỗi cap cũ làm lý do dừng**.
- `docs/XB2aFU_REPORT.md:36` vẫn để mở compound nhiều hall/helper roof, French projecting wings, subtype crown silhouettes, civic pavilions và các phần placement khác. `docs/gfx/XB2_KITS.md:79` xác nhận cùng danh sách này. Đây là hình học/placement của assembler, không chỉ ảnh chưa publish hoặc QA trên GPU thật.
- Các phần đó liên quan trực tiếp tới handoff LOD1 tại `docs/gfx/XB2_KITS.md:67`: giữ full roof silhouette của villa, crown của highrise, pavilions và hall/roof silhouettes/compound identity của civic/market/temple. Không nhận nền này là đã hoàn thành assembler để nướng thẻ theo toàn bộ spec.

Việc xếp các phần geometry/placement này vào “assembler” là cách áp dụng điều kiện dừng của task, không phải kết quả một test runtime mới. Không suy ra rằng chunk/batch/plan API bị thiếu. Cũng không tự thay điều kiện bằng “API có mặt” hoặc “các cổng kỹ thuật follow-up đã pass”.

Raw có đường dẫn, số dòng, trích đoạn và SHA nguồn: `/work/evidence/xb2b/xb2a_stop_gate.json`. Không sửa báo cáo lịch sử, handoff XB2a hoặc code dependency để đổi kết luận.

## Preflight

Đã đọc `/work/attach/primer/PROJECT_PRIMER.md` trước các lệnh khác; đọc `CLAUDE.md`, phần XB2a/XB2aFU liên quan trong `KNOWLEDGE.md` và toàn bộ `docs/gfx/XB2_KITS.md`. Không tìm thấy heading “Sổ sai lầm” trong base này. Đã tạo tag cục bộ `noibo` trỏ root commit và worktree baseline `/work/base` theo task.

Base cục bộ: `1c825d45575a42f33041b676ab1dc09d1a6d2802`. API REQUIRES: **23/23 khớp**. Kiểm toàn bộ `files[]` của ba manifest (kể cả file basis trong checksum; không dùng basis attach để encode):

| Đầu vào | Tệp | Sai/thiếu SHA-256 |
| --- | ---: | ---: |
| `XB2-in` | 79 | 0 |
| `X0e-in` | 48 | 0 |
| `XB3-in` | 9 | 0 |

Raw: `/work/evidence/xb2b/{preflight,requires,attach_sha256,results}.json`. `summarize.py` đọc các raw output để sinh bảng/kết quả này; không lấy số lịch sử làm số đo của lượt hiện tại.

## Job nền đã khởi chạy

Baseline chạy trong `/work/base` bằng `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs`. Log: `tests_base.txt`, exit: `tests_base.exit`.

Kết quả baseline: exit **1**, tests=2407, suites=0, pass=2342, fail=25, cancelled=0, skipped=40, todo=0. Danh sách từng tên fail nằm trong `results.json → baseline.failedNames`.

Giới hạn môi trường baseline: worktree từ archive không có các cây node_modules bị ignore đã được cài sẵn tại `/work/repo`; không cài/chép dependency. Vì dừng tại preflight và chưa có implementation, không chạy suite final, không tuyên bố đạt gate base-vs-final hoặc nghiệm thu XB2b. Waterbfs được kiểm riêng bên dưới.

Encode mẫu chạy X0e `ingest --run --catalog /work/evidence/xb2b/sample_catalog.json --out /work/evidence/xb2b/ktx2 --jobs 2 --only` với các UID bên dưới. Catalogue lấy từ `readDesign`, đối chiếu SHA của design với sample manifests và trỏ tới raster read-only; không tự gán provenance/QC.

| UID mẫu | Hero theo X0e | Có output đã verify |
| --- | --- | --- |
| `XD5/wall_plaster_white_a` | không | có |
| `XD5/wall_stucco_ochre_a` | có | có |
| `XD5/roof_clay_interlock_a` | có | có |
| `XD2-f123/xd2_fs_doors` | không | có |
| `XD5/wall_plaster_white_c` | không | có |
| `XD5/wall_brick_red_a` | không | có |

Waterbfs base/final: **5/5 và 5/5**, exit 0/0. Raw: `waterbfs_base.txt`, `waterbfs_final.txt`, `waterbfs.json`. Hai lượt không thay đổi world/terrain.

Encode exit **0**; manifest có **6** row, **24** KTX2. Log/QC: `encode.log`, `ktx2/qc/`, `ktx2/textures_manifest.json`. Đây là output material X0e, chưa phải facade cards; không dùng các row này để bỏ qua stop rule.

Base suite và encode đã được chờ chung bằng một lệnh `timeout 2400 bash -c` kiểm hai exit-file mỗi 30 giây. Không có Chromium, không chạy bake/encode thẻ, không sửa X0e/XB3.

## Kiểm phạm vi

Chỉ `docs/XB2b_REPORT.md` và một mục append cuối `KNOWLEDGE.md` thay đổi. `final_checks.json` lưu allowlist, prefix KNOWLEDGE byte-identical, `git diff --check` và evidence inventory; `diff_stat.txt` lưu diff so với tag noibo. Patch không chứa symlink, dependency, raster hay KTX2. Ảnh `water_debug.png` do waterbfs sinh tạm ở mỗi worktree đã được chuyển vào evidence.

## Phạm vi chưa thực hiện

Stop rule được áp dụng trước commit test đỏ. Không có test mới để tuyên bố fail-on-base/pass-on-final; không tạo các export Provides giả hoặc catalogue placeholder.

Theo thứ tự commit yêu cầu: còn (1) tests đỏ; (2) planner/catalogue/fallback và coverage/memory gates; (3) builders/cost; (4) programs, wet/night parity và compile smoke; (5) bake đôi/KTX2/determinism/runbook; (6) probe ΔE/counts; (7) tài liệu bàn giao triển khai. Commit của lượt này chỉ ghi báo cáo NO-GO và ghi chú kiến thức. Không đặt tiêu đề một commit implementation cho công việc chưa thực hiện.

Chưa đo coverage, card memory, triangle budgets, program totals, ΔE, night parity hoặc chi phí LOD0+1+2; không có contact sheet/baked card. Sample material encode là kiểm chuẩn bị X0e, không phải bake kit. Chưa có thay đổi game, input, budget, asset hoặc ASSETS_SHA; không push/deploy/cài dependency/tạo tác tử con.

## Quyết định và tự đánh giá

Không đưa ra quyết định thiết kế LOD1/LOD2, không thêm constant, không hạ độ phân giải hay nới gate. Ban đầu dự định tiếp tục vì API và follow-up kỹ thuật đã có; sau khi đối chiếu danh sách geometry còn mở với stop rule, đã dừng trước khi viết mã implementation. Tình trạng chưa publish của ảnh tự nó không phải lý do NO-GO: task đã cho phép token fallback.

Lệch lịch chuẩn bị: base suite khởi chạy ngay sau khi tạo tag/worktree; encode mẫu khởi chạy muộn sau khi đọc handoff và chuẩn hóa catalogue, không ở phút 0 như yêu cầu. Không chạy lại baseline với dependency trees giống repo chính; do đó giữ giới hạn môi trường cùng kết quả gốc, không dùng nó để tuyên bố regression gate đã đạt.

Các giới hạn paint-mask edges, parallax góc xiên, interior mapping và fallback trước publish chưa được đánh giá vì không có implementation. Không có số đo SwiftShader của lượt này và không có kết luận về màu/performance.

## For Claude (host) / still open

Khép phần assembler được liệt kê trong XB2aFU/handoff và cập nhật trạng thái bàn giao trước khi chạy lại task. Nếu chủ dự án muốn chấp nhận các phần placement này còn mở cho XB2b, cần sửa rõ stop rule/scope trong task được phát lại; không chỉ đổi nhãn STATUS của báo cáo lịch sử. Chunks, batch và plan table không bị kết luận thiếu trong lượt này.

Full bake, OCR spot check XD2-f789, kiểm ΔE và publish một commit assets-storage + full/lite twins + check_assets + repin tuần tự vẫn chưa thực hiện; chưa có thẻ để publish. Không cung cấp lệnh host giả cho baker chưa tồn tại.

STATUS: NO-GO: XB2a chưa đủ
