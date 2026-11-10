# CIFIX12 — sửa test provenance XB5b8

Base hiện tại: `8dac6c0d1ef4741e5a13ef85c9de876123a8ca8d` (snapshot noibo trong hộp). Chạy đúng lệnh CI trước khi sửa: **25 đạt / 1 hỏng / 0 skip**, exit 1. Không có tệp được báo nào đã xanh trên base này.

## Nguyên nhân gốc

Trong `culprit.diff:1222` và `:1225`, test mới gọi `git rev-list --max-parents=0 HEAD` rồi đòi root có `js/gfx/street/place.js`. Root của kho không phải bản lưu dispatch XB5b8. Bản hiện tại còn đọc `render.js` từ root để so pin lịch sử:

- CI noibo: root `5a7629a2…` chưa có `render.js`, `git show` exit 128 (`failures.txt`).
- Hộp hiện tại: root có renderer sau XB5b8FFU; SHA chuẩn hóa thực tế `03d24350…` khác pin `20c3b58b…`, assertion ở dòng 66 trước sửa. Cùng giả định sai gây lỗi ở hai dạng checkout.

Đây là lỗi của test provenance, không phải hồi quy placement. Không dựng lại tổ tiên, không tạo Git object giả. Fixture dispatch độc lập đã được chính merge thủ phạm thêm vào repo và ghim SHA; nó là đầu vào đối chứng sẵn có.

## Ngoại lệ sửa test: yêu cầu và giá trị cũ → mới

Chỉ sửa test `dispatch provenance and the actual post-XB5b9 pass1/2 bytes survive every profile` trong `tests/gfx_xb5b8_contract.test.mjs`; không sửa kỳ vọng của 25 test còn lại.

| Căn cứ | Kỳ vọng cũ → mới | Vì sao đúng |
|---|---|---|
| `orig_spec.md`, phần mở đầu: “ONE-COMMIT snapshot”; kiểm tiền điều kiện bằng nội dung. `culprit.diff` thêm fixture dispatch và pin `9d8ce706…`. | Root Git phải có file dispatch/renderer → checkout phải có fixture dispatch đúng SHA `9d8ce706b1e23aa5cd31d609a8b3ebd747c9eafb5ef35cc7a612e795073cdaf7`. | Root không xác định phiên bản dispatch; kiểm tồn tại file ở root cũng không xác thực nội dung. SHA fixture có sẵn và ba pin producer/context xác thực bản đối chứng độc lập mà không cần lịch sử. SHA fixture không đổi. |
| `orig_spec.md`, task 1: cho phép sửa `render.js` “for the import expressions only (… no behaviour change)”. | Chuẩn hóa hai import URL `.href` → giữ phép chuẩn hóa đó, đồng thời bắt mỗi literal xuất hiện đúng một lần. | Giữ thay đổi isolation được duyệt; không chuẩn hóa tùy ý hoặc chấp nhận thiếu import. |
| `docs/XB5b8_REPORT.md`, phần XB5b8FFU §2: “ghép **14 trang vào một draw** … Không giảm số biển, không sửa plan”; §3–4 ghi renderer là nơi task yêu cầu thay. `docs/gfx/XB5b8_API.md:98` xác nhận composition này. | SHA renderer chuẩn hóa `20c3b58bd6fc12b75b3bb720eca1b5f0d2471a59f555e890f453f680e3eb4d72` trên root → `03d2435095b12562687c717418a29df8cdb7352eaf32c7ba964ae5352ba90a44` trên file hiện hành. | Hash cũ là renderer trước thay đổi batching có chủ đích đã được ghi nhận. Pin mới bao phủ renderer đang chạy và được kiểm bằng test batching/resource thực. SHA thô hiện hành: `f5828ad35003b1ca317719d5176cdf919a79d49a01dcc66f933f02903883a23b`. |
| `orig_spec.md`, task 2: “compare passes 1/2 output (still byte-identical)”. | **Không đổi** pin poles/wires/context, fixture dispatch, deepEqual items/wires/colliders trên năm profile và số strand `93/87/71/48/36`. | Kiểm byte placement vẫn thực thi đủ với input tổng hợp và tape đường thật. Không ghi lại fixture hoặc lấy output candidate làm kỳ vọng. |

Không thêm skip/TODO, không đổi ngưỡng, ABI hay mã runtime. GO ở báo cáo này chỉ xác nhận sửa hồi quy test; các giới hạn planner/GPU ghi ở báo cáo XB5b8FFU vẫn là lịch sử riêng.

## Thay đổi

- `tests/gfx_xb5b8_contract.test.mjs:51`: bỏ phụ thuộc root Git/`gitHas`, pin renderer hiện hành, kiểm hai literal import; dùng lại fixture dispatch với SHA giữ nguyên tại dòng 68. Các so byte từ dòng 72 giữ nguyên.
- `KNOWLEDGE.md:2345` và `:13557`: thêm bẫy root Git và cách pin provenance tự đủ, tại §10 và mục XB5b8.

## Kiểm thử

Tất cả lệnh chạy từ gốc repo; P/F/S = đạt/hỏng/skip. Chạy tệp bị báo, kiểm tra provenance/renderer và các tệp mà selector primer chọn do đọc test/KNOWLEDGE; không chạy cả bộ.

| Lệnh | Trước P/F/S; exit | Sau P/F/S; exit |
|---|---|---|
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb5b8_contract.test.mjs` | 25/1/0; 1 | 26/0/0; 0 |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb5b8ffu.test.mjs tests/gfx_street_hook.test.mjs` | 13/0/0; 0 | 13/0/0; 0 |

`node /work/evidence/CIFIX12/provenance-validation.mjs`: **PROVENANCE_CHECK pass=4 fail=0**. Script preload chặn Git và chọn đúng subtest provenance (lệnh con đầy đủ trong `provenance-results.json`): code trước sửa đỏ vì gọi Git; code sau sửa xanh khi Git bị chặn; thêm comment vào nội dung renderer hoặc fixture qua lớp đọc thử đều khiến assertion SHA đỏ (exit 1 như mong đợi). Không thay file runtime trong repo. Đây là đối chứng âm, không phải failure được bỏ qua.

Tổng kiểm trực tiếp: **38/1/0 trước → 39/0/0 sau**. Các lần chạy kiểm chứng/selector có lặp tệp, không cộng dồn thành số test độc lập.

`node /work/attach/primer/test_select.mjs --base 8dac6c0d1ef4741e5a13ef85c9de876123a8ca8d --run` chọn **22/1.238 tệp**, `full=no`, exit 1:

```text
TEST_SELECT pass=247 fail=1 files=22 ms=395929 skip=14
```

Failure duy nhất: `tests/e10_hermetic_census.test.mjs`, assertion `E10 every pinned Git, host or box input declares its environment contract`, báo `tests/npc5/nk1b.test.mjs: host path`. Đã chạy lại **trên chính base snapshot 8dac6c0**, qua `node --input-type=module` gọi API `baseRerun` của `/work/attach/primer/accept_check.mjs` (file census duy nhất, deadline 120 s, per-file 30 s): cũng **fail**, không có input chưa rõ. Hai file census/nk1b có SHA giống hệt base. Đây là failure có sẵn, ngoài phạm vi CIFIX12; bằng chứng `census-base-rerun.json`, `census-source-parity.json`, `test-select.log`. Không sửa chúng.

14 skip là guard có sẵn: 2 thiếu dữ liệu ring opt-in, 4 thiếu Git asset/audio storage, 8 thiếu Python/Pillow. Test CIFIX12 sửa không có skip/TODO; các skip selector không được tính là đã kiểm đầu vào vắng mặt.

Kiểm nghiệm thu sau commit: `node /work/attach/primer/accept_check.mjs --tag CIFIX12 --out /work/evidence/CIFIX12/accept-check.json`; nhật ký ở `accept-check.log`. Check này chạy lại selector và đối chiếu failure với base.

Bằng chứng: `/work/evidence/CIFIX12/` chứa baseline SHA, hash nguồn, nhật ký trước/sau, preload/runner và nhật ký từng đối chứng âm. Không có phép đo GPU/hiệu năng hoặc asset trong lượt này.

STATUS: GO
