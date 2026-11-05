# XB10aFU — thiếu mã nguồn XB10a trong snapshot được cấp

Ngày kiểm tra: 2026-11-05 UTC. Công việc chưa thực hiện được F1–F3: snapshot trong hộp không chứa XB10a đã merge như tiền đề giao việc. Không dựng lại API/CLI hoặc schema bằng suy đoán từ runbook.

## Nguồn và commit thực tế

- Đọc `/work/attach/primer/PROJECT_PRIMER.md` trước mọi kiểm tra repo. Primer tự ghi nguồn `noibo` tại `65db57b33b75530bcdcc99b025c5d8d422e62c26`; commit đó không có trong hộp.
- `git rev-parse HEAD` tại đầu lượt: **`afde52d202f0821b80dbf8121354f505670415b4`**, commit gốc duy nhất, subject `base`, nhánh `main`. Working tree ban đầu sạch; không có remote hay ref `noibo`.
- Commit `4d896cdb` nêu trong finding F3 cũng không có. Không suy diễn commit của `noibo` tại dispatch từ commit gốc do hộp tạo, primer hay báo cáo cũ.
- Không chạy probe với `--base`/`--final`: mô-đun `runProbe` vắng mặt. Vì vậy không có `summary.json`, `comparison.json`, count window hoặc cặp ảnh mới; không gán commit giả cho các phép đo chưa thực hiện.
- Gói `/work/attach/XB10a-in` có 9 tệp được manifest kiểm thành công (hợp đồng, phạm vi, ngữ cảnh, runbook và script kiểm); không chứa mã XB10a, patch, test, fixture hay ảnh/JSON của lần probe cũ. `git fsck --full --no-reflogs --unreachable` kết thúc 0, không có object không tới được để phục hồi.

Các đầu vào sau đều không tồn tại trên đĩa và trong cây Git:

| Đường dẫn | Hệ quả |
| --- | --- |
| `tools/qa/gfx/xb10_probe.mjs` | Không thể sửa settle gate, self-parity, nhãn control, texture diagnostics hay provenance của probe. |
| `tools/qa/gfx/xb10_bundle.mjs` | Không thể xác nhận/giữ nguyên `validateBundle`, `validateGateB` và tương thích schema. |
| `tools/qa/gfx/xb10_perf_golden.mjs` | Không thể xác nhận hợp đồng/CLI và tích hợp count window hiện hữu. |
| `docs/gfx/XB10_QA.md` | Không có tài liệu XB10a để cập nhật F2 trên nền đã merge. |
| `tests/gfx_xb10a_*.test.mjs`, `tests/fixtures/gfx_xb10a/` | Không có test/fixture XB10a để sửa hoặc chạy hồi quy. |
| `docs/XB10a_REPORT.md` | Không thể kiểm đối chiếu bản báo cáo gốc về commit `4d896cdb`. |

## Các finding còn mở

| Finding | Kết quả lượt này |
| --- | --- |
| F1 | **BLOCKED**. Chưa tái hiện hai boot cùng cây, chưa xác định nguyên nhân hai góc T3, chưa có control cho 24 góc T1+T3. Các số 438/436 pixel và atlas lệch 1 là thông tin giao việc, không phải số đo mới của lượt này. Chưa có gate/label hay unit test mới; không công nhận exact RGBA hoặc deltaE 0. |
| F2 | **BLOCKED**. Không có count window/texture object hoặc catalog để đọc UUID, kích thước hay source label. Không đoán tên, byte hay coi unknown là 0/PASS. |
| F3 | **BLOCKED trong probe**. Báo cáo này và bằng chứng ghi đúng commit snapshot nhận được; chưa thể thêm `git rev-parse` vào `summary.json` khi probe không tồn tại. |

## Kiểm tra đã chạy

Lệnh nghiệm thu nguyên văn:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb10a_*.test.mjs tests/gfx_golden*.test.mjs tests/gfx_gallery.test.mjs tests/gfx_perf_gate*.test.mjs tests/gfx_budget*.test.mjs
```

Node `v24.21.0`: exit 0, **35 đạt, 0 trượt, 0 bỏ qua**, chỉ 6 tệp hiện hữu. Glob `tests/gfx_xb10a_*.test.mjs` không khớp tệp nào và không gây exit lỗi. Vì vậy kết quả xanh này **không đủ nghiệm thu XB10aFU**. Không thay test hay nới assertion để đạt số xanh.

`check.mjs inputs`: PASS, 9 tệp. `check.mjs requires`: PASS, 19 điều kiện nền. `check.mjs provides`: exit 1, cả 6 điều kiện XB10a thất bại, gồm ba export yêu cầu, tài liệu bundle, tích hợp `flags-a` và ngày đã sửa của XB10a. Đây là bằng chứng snapshot trước XB10a; không sửa những đường dẫn ngoài phạm vi follow-up để vượt preflight.

`git diff --check`: đạt. Kiểm phạm vi chỉ cho phép báo cáo này và đúng một mục `## XB10aFU` nối cuối `KNOWLEDGE.md`; toàn bộ byte cũ của KNOWLEDGE được giữ nguyên. Không thay runtime, dependency, asset hoặc các tệp cấu hình bị cấm.

## Bằng chứng và bàn giao

Bằng chứng thường tại `/work/evidence/xb10afu/`: `initial-git.txt`, `initial-status.txt`, `source-inventory.json` (trạng thái từng tệp/commit và hash các attachment), `git-unreachable.log`, `acceptance-exact.tap`, `acceptance-coverage.json`, `attachment-inputs.log`, `attachment-requires.log`, `attachment-provides.log`, `requires.json`, `provides.json`, `preflight.json`, `scope-check.json`, `diff-check.log`, `final-git.txt`.

Cần cấp lại snapshot có XB10a đã merge, giữ nguyên các mô-đun/test/fixture/tài liệu gốc nêu trên và danh tính commit nguồn tại dispatch. Sau đó mới có thể thực hiện ba sửa đổi và chạy self-parity. Không chạy Chromium hoặc đoán kết quả trên một probe thay thế. Lượt này không đưa ra kết luận GPU timing, màu hoặc Gate B.

STATUS: NO-GO
