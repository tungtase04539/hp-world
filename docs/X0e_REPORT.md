# X0e — dừng tại kiểm tra đầu vào (2026-11-05)

Thiếu toàn bộ thư mục `/work/attach/X0e-in/basis/`, bao gồm `MANIFEST.json`. Áp dụng đúng điều kiện dừng của đề bài: “If `basis/MANIFEST.json` is missing, stop at once”. Chưa triển khai đường ống KTX2.

Base của hộp: `86a3021f773eff547e016e59cfc8d36139afa99b`; đã tạo tag cục bộ `noibo` trỏ root commit theo yêu cầu. Đọc primer trước mọi thao tác khác; đã đọc `CLAUDE.md`, các mục X0a/X0b liên quan trong `KNOWLEDGE.md`, báo cáo và handoff X0a.

## Bằng chứng kiểm tra

Dữ liệu do `/work/evidence/x0e/preflight.mjs` đọc trực tiếp từ cây hiện tại; kết quả: [preflight.json](/work/evidence/x0e/preflight.json). Thời điểm kiểm: `2026-11-05T16:50:53.608Z`.

| Điều kiện | Kết quả |
| --- | --- |
| X0a: REVISION khác 160, các tệp KTX2/transcoder có mặt | Đạt điều kiện dừng kỹ thuật: REVISION 186, đọc bằng import thực từ three.module.js (re-export từ three.core.js) |
| X0b: BUDGET/budgetFor và các hàng texture | Đạt điều kiện dừng kỹ thuật; giá trị bên dưới đọc bằng budgetFor |
| Đầu vào encoder basis/MANIFEST.json | Thiếu; basis/ cũng không tồn tại |
| Kiểm sha256 attach/encoder | Chưa chạy: dừng ngay tại đầu vào bắt buộc bị thiếu |

Thư mục đầu vào hiện chỉ chứa: `ATTACH_MANIFEST.json`, `design`, `samples`. Không tải hoặc thay thế encoder bằng nguồn khác. Không có encoder tag/API, VENDOR.json hoặc phép kiểm license/hash để báo cáo.

| Hồ sơ | tilingTexRes | heroTexRes | gfx2TexMiB |
| --- | ---: | ---: | ---: |
| T3 | 1024 | 2048 | 384 |
| T2 | 1024 | 1024 | 256 |
| T2M | 512 | 1024 | 96 |
| T1 | 512 | none | 48 |
| T0 | 256 | none | 16 |

Đây là kiểm tra sự hiện diện và giá trị của điều kiện X0b; chưa đo resident bytes. Báo cáo X0a có trạng thái PARTIAL riêng; kết quả trên không thay đổi kết luận parity của X0a. Handoff X0a còn yêu cầu REL2 xuất `lib/jsm/libs/basis/*.wasm`.

## Kiểm thử và phạm vi

Không tạo test tái hiện nên không có log test đỏ trên base. Bộ suite base/final, waterbfs, diag, encode/decode, determinism, probe, budget worst-case, plan và check_assets chưa chạy do điều kiện dừng kích hoạt ngay kiểm tra đầu vào. Không coi các mục này là đạt. Không có samples_table, contact sheet, số PSNR, số byte, encode-time estimate hoặc kết quả visual check.

Chỉ thêm báo cáo này và append mục X0e vào KNOWLEDGE.md. Không có thay đổi mã game, công cụ, asset hoặc runtime. Chi tiết phạm vi cuối được lưu tại [diff_stat.txt](/work/evidence/x0e/diff_stat.txt) và [scope.json](/work/evidence/x0e/scope.json).

## Tự đánh giá / Claude decides

Chưa có kết quả đủ để đánh giá chất lượng hình ảnh, độ liền mép, mức làm phẳng vết bẩn, normal hoặc artefact ETC1S. Không đề xuất thay threshold, hero mapping hay quyết định alpha. Không có phép đo để kết luận GO.

## Still open — handoff

Cần cấp đúng thư mục `X0e-in/basis/`: `basis_encoder.js`, `basis_encoder.wasm`, `LICENSE`, `NOTICE` nếu upstream có, và `MANIFEST.json` chứa nguồn/tag/commit/hash/bytes. Kiểm sha256 trước sử dụng; không cần thay đổi phạm vi hoặc ngân sách.

Sau khi cấp đầu vào, toàn bộ công việc triển khai còn lại theo thứ tự commit của đề bài: vendor encoder; test đỏ; tex_formats + texproc + pack/verify; ingestion + budget; runtime + probe; hook check_assets; tài liệu đầy đủ + report + KNOWLEDGE. Chạy lại suite base ở đầu lượt tiếp theo. Các quyết định XB3/XB2 về alpha metal mask, mapping hero, tải thừa hero T2, chất lượng và thời gian encode vẫn chưa được giải quyết.

STATUS: NO-GO: thiếu đầu vào X0e-in/basis
