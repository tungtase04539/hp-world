# CIFIX4 — hồi quy đã xanh trên base hiện tại

Ngày kiểm: 2026-11-08. Base hộp: `ff29c3ae0e4e8f2255cd8860e069dfe346a88d18`; cây làm việc sạch trước khi chạy test.

`tests/gfx_xb3r_selection.test.mjs` **đã xanh trên ff29c3ae0e4e8f2255cd8860e069dfe346a88d18**: chạy đúng lệnh CI, 8 đạt / 0 hỏng / 0 skip, exit 0. Áp dụng mục 1 của nhiệm vụ: giữ nguyên tệp test, mã chạy và manifest đã đúng. Lượt này chỉ ghi nhận kết quả và kiến thức tích hợp.

## Nguyên nhân và bằng chứng

Trong nhật ký CI được giao tại `20e2a5b`, assertion `tests/gfx_xb3r_selection.test.mjs:136` phát hiện pin SHA-256 của `js/gfx/budget.js` không khớp byte nguồn:

| Nguồn hash | CI tại 20e2a5b | Base hiện tại |
| --- | --- | --- |
| `material_residency.json`, mục `js/gfx/budget.js` | `8d66cddb6c54faa1eef59f1e1d2142c36dd75a846bcdaac2c86a566f5e7035ed` | `7ed942afa76e05c83262ee9407024132ead22a5681489f86690989aee12d4461` |
| Hash byte của `js/gfx/budget.js` | `7ed942afa76e05c83262ee9407024132ead22a5681489f86690989aee12d4461` | `7ed942afa76e05c83262ee9407024132ead22a5681489f86690989aee12d4461` |

`culprit.diff` thêm guard tại `tests/gfx_xb3r_selection.test.mjs:128`, cập nhật các pin kit trong manifest, nhưng không sửa `js/gfx/budget.js` hay pin budget. Guard mới làm lộ manifest không đồng bộ với cây tích hợp; đây là lỗi provenance của dữ liệu sinh. Đặc tả XB2cH mục 4, `/work/attach/CIFIX4-in/orig_spec.md:14`, yêu cầu “regenerate content/gfx/material_residency.json with its generator”. Assertion exact phù hợp yêu cầu này; không có căn cứ nới test hoặc đổi budget để khớp pin cũ.

Ở base hiện tại, pin tại `content/gfx/material_residency.json:15202` đã khớp đúng byte budget. Kiểm độc lập ghi nhận 77 mục nguồn, trong đó **76/76 nguồn cục bộ khớp**, 0 thiếu và 0 lệch. Mục còn lại là input bên ngoài `XB1/types_core.json.gz`, được test hiện hữu giao cho generator `--check`; lượt này không xác nhận input đó hay tái sinh toàn bộ residency. `selection=used`, `residencyOption=reduced` vẫn giữ nguyên.

Các cơ chế hiện hữu cũng yêu cầu đồng bộ nguồn: `tools/gfx/material_budget.mjs:161` từ chối tái dùng kết quả nếu nguồn cục bộ đổi; `:176` ghim budget; `:265` chỉ dung sai SHA container gzip XB1. Bẫy cần tránh là coi kiểm hash cục bộ xanh tương đương xác nhận lại mọi phép đo/gate XB2cH.

Lịch sử noibo không có trong hộp nên báo cáo hộp không nêu được commit khôi phục pin. Reviewer đối chiếu trên repo chính: commit đó là `9e3551c0` ("fix(XB2cH): cập nhật pin js/gfx/budget.js trong material_residency.json"), tổ tiên của base `ff29c3ae`, chỉ đổi một dòng của `content/gfx/material_residency.json`. (Base hộp ghi ban đầu là `6f8004fc…` là hash nội bộ của hộp, không có trong repo; đã thay bằng `ff29c3ae`.)

## Thay đổi

- `KNOWLEDGE.md:2345`: thêm ghi chú CIFIX4 về pin stale, kết quả 76/76 và yêu cầu tái sinh manifest trên cây tích hợp cuối.
- `docs/CIFIX4_REPORT.md:1`: báo cáo tái hiện, đối chiếu nguyên nhân và bằng chứng.

Không sửa test nào: giữ nguyên kỳ vọng, ngưỡng, skip/TODO và ngoại lệ input XB1 đã có. SHA-256 của tệp test trước kiểm là `0a2eb5da46f48d6ae4471969e5f86982c23beee9708414d7dcf657d47154e732`. Không có bản sửa runtime cần áp dụng vì tệp được giao đã xanh ngay lần chạy đầu. Các gate hình ảnh/GPU còn mở của XB2cH không thuộc kết luận CIFIX4.

## Kiểm thử

Lệnh tái hiện, từ gốc repo, trước và sau thay đổi tài liệu:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb3r_selection.test.mjs
```

| Lần kiểm | Tổng | Đạt | Hỏng | Skip | TODO | Exit |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| CI lịch sử 20e2a5b, từ failures.txt | 8 | 7 | 1 | 0 | 0 | 1 |
| Base hiện tại, trước thay đổi | 8 | 8 | 0 | 0 | 0 | 0 |
| Sau thay đổi tài liệu | 8 | 8 | 0 | 0 | 0 | 0 |

Sau lần chạy cuối, kiểm SHA xác nhận tệp test, manifest và budget vẫn khớp byte trước kiểm (`unchanged-files.json`).

Lệnh selector:

```sh
node /work/attach/primer/test_select.mjs --base ff29c3ae0e4e8f2255cd8860e069dfe346a88d18 --json
node /work/attach/primer/test_select.mjs --base ff29c3ae0e4e8f2255cd8860e069dfe346a88d18 --run
```

Chọn 11/1.189 tệp qua phụ thuộc `KNOWLEDGE.md`, không chọn FULL. Kết quả exit 0: **`TEST_SELECT pass=123 fail=0 files=11 ms=148944 skip=5`**; tổng 128 test, 0 TODO. Năm skip đã có: một ca `ring_prep_final_data` cần `R0_OV`, ba ca `build_pages` cần object `ASSETS_SHA`, và một ca REL1 cần hai Git storage object game/audio. Không bỏ qua assertion CIFIX4 hay thay điều kiện môi trường. Log giữ đầy đủ thông báo thiếu Git revision từ các probe trong test; không có test hỏng.

Chỉ chạy tệp được giao và test do thay đổi tài liệu ảnh hưởng; không chạy toàn bộ suite, không cài phụ thuộc hay chạy game vì mã chạy không đổi. Nghiệm thu bắt buộc sau commit dùng lệnh dưới; kết quả máy và log được lưu cùng bằng chứng:

```sh
node /work/attach/primer/accept_check.mjs --tag CIFIX4 --out /work/evidence/CIFIX4/accept-check.json
```

Bằng chứng lưu dần tại `/work/evidence/CIFIX4/`: log trước/sau, `source-audit.json` chứa từng pin/hash thực và hash đầu vào, `unchanged-files.json`, `selection-plan.json`, `test-select.log`, `accept-check.log/json`, cùng bản sao `ci-failures.txt`, `culprit.diff`, `orig_spec.md`.

STATUS: GO
