# CIFIX45 — kiểm lại hồi quy ngân sách NYAf

`tests/nx142_lm_budget.test.mjs` **đã xanh trên ffadd2e114cf252f46974630660a8b1ee08d8965** (snapshot cục bộ của hộp; base thật trong git là `d6477d5e2`) ngay lần chạy đầu bằng đúng lệnh CI: **2 đạt / 0 hỏng / 0 skip**, exit 0. Snapshot được cấp đã có bản NYAfFU. Theo mục 1 của nhiệm vụ, CIFIX45 không sửa mã chạy hoặc test đã xanh.

## Nguyên nhân lịch sử và bản sửa đã có

- Đặc tả NYAf gốc, TASK 7 (`/work/attach/CIFIX45-in/orig_spec.md`), yêu cầu tính cả cây từ `k.plant` ngoài `lm_check`, trần cộng dồn **2.112/1.124 tam giác T3/T1**, và **world delta <= 0**.
- `culprit.diff:253` cho thấy hook cài toàn bộ `p.plants` mà không giới hạn theo ngân sách hai trường. Test mới tại `culprit.diff:961` cộng số cây producer đề xuất. Mỗi trường đề xuất hai cây phượng: tổng bốn cây, **4.224/2.248**, gấp đôi trần. T3 khi ấy có delta **8.464 + 4.224 − 11.082 = +1.606**. Đây là vi phạm ngân sách thật của tích hợp NYAf, không phải lỗi môi trường hoặc import. `failures.txt` xác nhận cả hai ca đỏ đúng các assertion này; báo cáo lịch sử `docs/NX142_REPORT.md:55` cũng ghi nhận bốn cây và delta dương.
- Base hiện tại đã có `schoolPlan` tại `js/lm/index.js:262`: giữ vị trí phượng đầu tiên của mỗi trường và cập nhật metadata count/positions/triangles theo hàng đợi đã lọc. Hai nhánh worker và fallback đều áp dụng trước `installPlan` (`js/lm/index.js:316`, `:318`), nên cache hit cũng được giới hạn. Việc thực thi `veg.plant` đọc chính hàng đợi đó (`js/lm/index.js:286`). Bản sửa có sẵn được mô tả ở `docs/NX142_REPORT.md:122`; CIFIX45 không tìm hoặc dựng lại lịch sử tổ tiên để quy SHA cho lần sửa.
- Test hiện tại lấy hàng đợi thực sự từ hook (`tests/nx142_lm_budget.test.mjs:33`), yêu cầu đúng hai cây phượng exact/variant 0, và vẫn kiểm trần **2.112/1.124**, delta <= 0, ngân sách từng module, tổng 300.000/130.000, 96 hàng frustum cùng mặc định opt-out (`:85`, `:96`). Hai ca T3/T1 đạt chứng minh hàng đợi tích hợp hiện tại đáp ứng các giới hạn đó.

Các số 8.464/+1.606 phía trên mô tả merge thủ phạm, không dùng làm số đo geometry của snapshot hiện tại. Những gate GPU/I1 còn ghi NO-GO trong báo cáo NYAfFU là phạm vi nghiệm thu khác; kết quả CIFIX45 chỉ kết luận về tệp hồi quy được giao.

## Thay đổi của CIFIX45

- `docs/CIFIX45_REPORT.md:1`: lưu kết quả tái hiện, đối chiếu nguyên nhân và bản sửa sẵn có.
- `KNOWLEDGE.md:879`, `:2400`: bổ sung bẫy đếm cây producer khác hàng đợi đã cài ở mục địa danh và nhật ký §10, dẫn tới báo cáo này.
- **Không có test nào được đổi/thêm/xóa/skip; không đổi assertion hoặc ngưỡng.** Không áp dụng ngoại lệ sửa test sai. Các thay đổi test của NYAfFU đã nằm trong base, không phải patch CIFIX45.

## Kiểm thử và bằng chứng

Chạy tại `/work/repo`, Node v24.21.0, bằng nguyên lệnh được giao:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nx142_lm_budget.test.mjs
```

| Thời điểm | Đạt | Hỏng | Skip | Exit | Bằng chứng |
|---|---:|---:|---:|---:|---|
| CI lịch sử đính kèm | 0 | 2 | 0 | 1 | `/work/attach/CIFIX45-in/failures.txt` |
| Trước thay đổi CIFIX45, base `ffadd2e1` | 2 | 0 | 0 | 0 | `/work/evidence/CIFIX45/before.log` |
| Sau thay đổi tài liệu CIFIX45 | 2 | 0 | 0 | 0 | `/work/evidence/CIFIX45/after.log` |

Mỗi lượt hiện tại có đúng hai ca T3/T1, không cancelled/todo. Log giữ nguyên reporter của môi trường. `/work/evidence/CIFIX45/baseline.json` lưu SHA base, phiên bản Node, lệnh và SHA-256 nguồn/input; `verification.json` đối chiếu byte nguồn trước/sau. Không chạy cả bộ hoặc nghiệm thu GPU.

Preview `node /work/attach/primer/test_select.mjs --base ffadd2e114cf252f46974630660a8b1ee08d8965 --json` chọn **25/1455 tệp, full=no**, qua các bộ quét/consumer đọc tài liệu thay đổi; danh sách và lý do ở `/work/evidence/CIFIX45/selection.json`. Kiểm nghiệm thu sau commit: `node /work/attach/primer/accept_check.mjs --tag CIFIX45 --out /work/evidence/CIFIX45/accept.json`; lệnh này chạy nhóm phụ thuộc tài liệu đó, kết quả máy đọc lưu tại `accept.json` và log tại `accept.log`. Kết quả riêng không thay thế lượt chạy chính xác ở bảng trên.

Lượt nghiệm thu đầy đủ trên commit tài liệu `75336f8` **đạt**, exit 0: `ACCEPT_SUMMARY ok=1 status=GO fails=-`. Footer nguyên văn của nhóm được chọn:

```text
TEST_SELECT pass=425 fail=5 files=25 ms=717621 skip=11
```

Cả 5 ca hỏng nằm trong `tests/qa/nx153_telemetry.test.mjs`; công cụ tự chạy lại tệp đó trên base và xác nhận cũng hỏng (`classified.preexisting`), **0 tệp mới hỏng, 0 chưa phân loại**. Giữ nguyên tệp ngoài phạm vi. Sau khi bổ sung kết quả vào báo cáo, kiểm lại trạng thái/tài liệu bằng `node /work/attach/primer/accept_check.mjs --tag CIFIX45 --no-tests --out /work/evidence/CIFIX45/accept-final.json`; không lặp lại nhóm vừa đạt vì chỉ thêm đoạn kết quả này. Lượt đầy đủ có chạy test vẫn được giữ riêng ở `accept.json`, không thay bằng lượt `--no-tests`.

STATUS: GO
