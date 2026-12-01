# CIFIX9 — sửa nguồn AO đã cũ sau X0eS2F

Base trong hộp: `69745a9113983f79fb9057dabef1239a5311126c` (`base`), working tree sạch trước khi chạy. Node `v24.21.0`. Dùng primer và diff đính kèm; không tìm hay dựng lại lịch sử noibo. Chỉ tệp được giao `tests/gfx_ao1a_bake.test.mjs` hỏng trên base này; không có tệp được giao nào đã xanh sẵn.

## Nguyên nhân gốc

Lệnh CI nguyên văn tái hiện 7 test: **6 đạt / 1 hỏng / 0 skip**, lỗi `Stale AO kitGeometry` ở test “generated default data imports inertly and validates against current real inputs” (`tests/gfx_ao1a_bake.test.mjs:183`).

X0eS2F giữ paver/cement bằng cách thêm tra `textureAliases` trong `js/gfx/kits/dialects.js:65`, cập nhật `content/gfx/materials.json` và tái sinh `content/gfx/material_residency.json`. Ba thay đổi đều hiện trong `culprit.diff` đính kèm (dòng 194–224, 225–318, 3865–3877). Merge không tái sinh mô-đun AO phụ thuộc vào chúng.

`aoSourceIdentity()` (`tools/gfx/bake_kit_ao.mjs:124`) băm closure import tĩnh từ lod0/cards. Closure này bao gồm **cả dialects và residency**; danh sách `consumed` còn ghim catalogue (`:150`). So sánh dữ liệu AO cũ với file thật xác nhận đúng hai nguồn closure và ba nguồn tiêu thụ này lệch hash; không nguồn nào khác lệch. `validateAOCatalog()` (`js/gfx/kits/ao_geometry.js:126`) từ chối đúng dữ liệu cũ trước bước kiểm sources. Bỏ kiểm `kitGeometry` sẽ vẫn còn nguồn catalogue cũ và vi phạm ABI.

Hợp đồng `docs/gfx/AO1_ABI.md:82` yêu cầu băm closure thật, và `:99` yêu cầu validator gắn với nguồn/config/hình học hiện tại. Vì vậy cần rebake dữ liệu, giữ nguyên validator và test. Bằng chứng so sánh đầy đủ: `/work/evidence/CIFIX9/identity-before.json`.

## Sửa gì

- `js/gfx/kits/ao_sample_data.js:2`: sinh lại bằng CLI hiện có, không sửa tay. Cập nhật `kitGeometry`, `sources`, ba `lookupKey` và `payloadSha256` từ nguồn hiện tại.
- `KNOWLEDGE.md:2345` và `:13485`: thêm nhật ký §10 và bẫy rebake trong mục AO1a.
- `docs/CIFIX9_REPORT.md:1`: báo cáo này.

| Dữ liệu | Trước → sau |
|---|---|
| kitGeometry | `4706ca8d06dd54e6a71f3dd4c1f0c819ac4f3dccf22be00f42416ed8e2d56ce0` → `ea51f52089745acdec10052a0f54d51a2e21cdb212b9a52ff1c9b054f6c4fb98` |
| payloadSha256 | `d46a461ee9b50a536810a410eea98021f59a28a54e2f10222bd86bef256b8674` → `84971797d9b10fafa918d00ad73766c5d20f21279322ffa9f162bf376358e122` |
| Hình học, receivers, sampleInputs, config | Giữ nguyên; ba mô-đun T3/closed, 256 tia, chart32, atlas-r8 |
| Atlas | Giữ nguyên 73.984 byte, SHA-256 `ca42869d436310354e9d3f3988f88ef9d2fe8a808fb68d14836eebfc7b0346b8` |
| Mô-đun JS | Giữ nguyên 153.920 byte; không thêm import hay kết nối AO vào game |

Đối chiếu cấu trúc sâu và byte (`rebake-diff.json`) xác nhận chỉ các trường nêu trên đổi. Cùng validator/nguồn hiện tại vẫn từ chối bản cũ với `Stale AO kitGeometry`, chấp nhận bản mới và trả catalogue frozen. Giữ toàn bộ ý định X0eS2F: alias paver/cement, đá `VISUAL_CHECK_FAIL`, gate ron và rãnh bị loại. Không đổi asset, ASSETS_SHA, catalogue, residency, tools/ai; không push/deploy.

## Lệnh và kết quả

Chạy từ gốc repo; số lượng dưới đây là test con, không phải số tệp. Không cài phụ thuộc, không chạy toàn bộ suite.

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_ao1a_bake.test.mjs
node tools/gfx/bake_kit_ao.mjs --sample-three --workers 1 --out js/gfx/kits/ao_sample_data.js --check
node tools/gfx/bake_kit_ao.mjs --sample-three --workers 1 --out js/gfx/kits/ao_sample_data.js
node tools/gfx/bake_kit_ao.mjs --sample-three --workers 4 --out js/gfx/kits/ao_sample_data.js --check
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_x0es2_exclusions.test.mjs tests/gfx_x0es2f_grid.test.mjs
node /work/attach/primer/test_select.mjs --files js/gfx/kits/ao_sample_data.js --run
node /work/attach/primer/test_select.mjs --base 69745a9113983f79fb9057dabef1239a5311126c --run
```

| Kiểm tra | Trước (đạt / hỏng / skip) | Sau (đạt / hỏng / skip) |
|---|---:|---:|
| Lệnh CI chính xác, AO1a | 6 / 1 / 0 | **7 / 0 / 0** |
| X0eS2F exclusions + grout/publication | 3 / 0 / 0 | **3 / 0 / 0** |
| Test selector phụ thuộc | 444 / 2 / 8 (44 tệp) | **468 / 1 / 8** (46 tệp) |

Baker `--check` trước sửa thoát 1 (`AO output is stale`); rebake workers1 thoát 0; `--check` workers4 thoát 0, khớp toàn bộ byte với bản workers1. Không dùng thời gian đo trong hộp để kết luận hiệu năng.

Selector trước sửa: `TEST_SELECT pass=444 fail=2 files=44 ms=383118 skip=8`. Hai tệp hỏng là AO1a được giao và `tests/gfx_xb2a_provides.test.mjs` (assert biên import `ao_geometry.js -> dialects.js`). XB2a đã hỏng khi working tree còn sạch; không sửa ngoài phạm vi.

Selector sau sửa: `TEST_SELECT pass=468 fail=1 files=46 ms=404993 skip=8`. Lỗi duy nhất còn lại là XB2a giống bản nền; **không có lỗi mới**. Hai tệp được chọn thêm vì đọc KNOWLEDGE là `tests/e9_xq_labels.test.mjs` và `tests/solo_public.test.mjs` (23 test đều đạt); 44 tệp cũ tương ứng 445 đạt / 1 hỏng / 8 skip. Selector dùng import/file-read/directory-scan để chọn phụ thuộc, không chạy toàn bộ 1.225 tệp.

Tám skip nền giữ nguyên: CITYX chưa có path kit (1), R0_OV chưa cấp (1), thiếu G23_D3 (1), thiếu ASSETS_SHA cho các phép kiểm release (4), thiếu hai Git storage commit cho REL1 (1). Nhật ký ghi đủ từng lý do; skip không tính là đạt.

**Test đổi: không có.** Không đổi assertion, kỳ vọng, ngưỡng hay nhánh skip. Test cũ đã là bằng chứng fail trước / pass sau, nên không cần ngoại lệ đổi kỳ vọng và không thêm test trùng lặp.

## Bằng chứng và nghiệm thu

`/work/evidence/CIFIX9/` lưu dần `before.txt`, `identity-before.json`, bản AO cũ nén `ao-sample-before.json.gz`, `check-before.txt`, `rebake.txt`, `rebake-diff.json`, `after.txt`, `check-after.txt`, `publication-guards-{before,after}.txt`, `selected-{before,after}.txt`, kế hoạch selector và tiến độ.

Nghiệm thu cuối sau commit bằng `node /work/attach/primer/accept_check.mjs --tag CIFIX9 --out /work/evidence/CIFIX9/accept-check.json`; log tại `accept-check.txt`, kết quả máy đọc tại `accept-check.json`. Checker chạy lại bộ phụ thuộc, đối chiếu lỗi nền, kiểm báo cáo và working tree. Số liệu test trước/sau ở trên là các lần chạy độc lập đã hoàn tất trước commit.

STATUS: GO
