# CIFIX28 — xác nhận hồi quy đã được sửa trên base hiện tại

Kết quả: `tests/gfx_xb5b8_contract.test.mjs` **đã xanh trên e4489cbf27946e625cb919a65c7b3cf82f9e75e2**. Chạy nguyên lệnh CI từ gốc repo, Node v24.21.0: 26 đạt, 0 hỏng, 0 skip/TODO, exit 0. Theo mục 1 của nhiệm vụ, không sửa mã chạy hoặc test đã xanh.

Nguyên nhân lịch sử là pin SHA-256 toàn tệp `context.js` trong subtest `dispatch provenance and the actual post-XB5b9 pass1/2 bytes survive every profile`. `failures.txt` ghi actual `2447afa9…` khác expected `66026399…`, thất bại trước khi tới các so sánh plan. `culprit.diff:304` cho thấy XB5bSL chuyển canonical preparation và finalizer sang iterator/checkpoint, giữ API sync bằng `drain`. Đây là thay đổi nguồn có chủ đích; chỉ riêng lỗi pin này không chứng minh byte plan thay đổi.

Đặc tả gốc `/work/attach/CIFIX28-in/orig_spec.md:30` yêu cầu “Plans, passCounts, stats, seq, RNG draws, callback order, rejection reasons stay byte-identical”; dòng 32 yêu cầu giữ export/signature “as a sync drain of a new iterator variant”; mục 3 nêu rõ chuyển canonical/createDressingState/finalizer trong `context.js`. Vì vậy SHA nguồn có thể đổi, còn kỳ vọng byte plan phải được giữ.

Base hiện tại đã chứa bản xử lý tiếp XB5bSLFU: `docs/XB5bSLFU_REPORT.md:91` ghi nhiệm vụ đó cho phép cập nhật riêng pin context và hai dòng comment; byte pin pass 1/2 và các assertion còn nguyên. Các giá trị phân biệt như sau:

| Mốc | SHA-256 toàn tệp context.js |
|---|---|
| Pin cũ gây lỗi CI | `660263995b6fc5401123822568ac5244fd297553542f1860328b601e009ee300` |
| Nguồn XB5bSL theo log CI và culprit.diff | `2447afa93b765e3658d51b4298227622a31b9cc16a33d0b61520fb5216f7f52f` |
| Nguồn và pin đã có trên base CIFIX28, sau XB5bSLFU | `80c7c44f44763dd4dae1446b367012146b1275bf88033f3528581d0ffa9c9d71` |

Đối chiếu hiện tại: `tests/gfx_xb5b8_contract.test.mjs:59` ghim đúng SHA nguồn đang chạy; dòng 71 vẫn ghim fixture dispatch độc lập `9d8ce706b1e23aa5cd31d609a8b3ebd747c9eafb5ef35cc7a612e795073cdaf7`; dòng 75 và 83 vẫn deepEqual legacy items/wires/colliders trên T3/T2/T2M/T1/T0 với input tổng hợp và tape đường thật, giữ số strand 93/87/71/48/36. Toàn bộ subtest này đạt trong lượt tái hiện. Không lấy output hiện tại làm kỳ vọng mới.

Lệnh đã chạy, đúng như nhiệm vụ:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb5b8_contract.test.mjs
```

| Mốc kiểm chứng | Đạt | Hỏng | Skip | TODO | Exit |
|---|---:|---:|---:|---:|---:|
| CI cũ tại 4085b61, theo attachments; chỉ 4 test được đăng ký | 3 | 1 | 0 | 0 | 1 |
| Trước thay đổi CIFIX28, trên e4489cb; đủ 26 test hiện tại | 26 | 0 | 0 | 0 | 0 |
| Sau lập báo cáo/ghi chú, mã chạy và test nguyên SHA | 26 | 0 | 0 | 0 | 0 |

Hàng cuối dùng cùng lần chạy trên nguồn không đổi, không phải tuyên bố đã chạy lặp. Ngoài tệp CI được giao, hậu kiểm của primer chỉ chọn các test phụ thuộc tài liệu thay đổi; không chạy cả bộ. Số 4 và 26 là hai phiên bản file khác nhau; không coi chênh lệch số test là số test được sửa trong việc này.

Thay đổi trong CIFIX28: chỉ thêm `docs/CIFIX28_REPORT.md:1` và ghi kết quả tái hiện ở `KNOWLEDGE.md:2366`. Không đổi test nào; không cần áp dụng ngoại lệ đổi kỳ vọng của mục 3. Không sửa runtime, asset/ASSETS_SHA hoặc tools/ai; không dựng lại tổ tiên, push hay deploy.

Bằng chứng tại `/work/evidence/cifix28/`: `baseline.json` ghi base/Node/lệnh/SHA nguồn; `before.tap` là log nguyên lần chạy, thời lượng 54892.099431 ms; `result.json` ghi exit và số đếm; `source-parity.json` kiểm nguồn/test/fixture trước và sau; `historical-failure.txt`, `orig_spec.md`, `context-culprit.diff` lưu căn cứ lịch sử. Lượt này chỉ xác nhận hồi quy test được giao đã hết trên base hiện tại.

Hậu kiểm trên commit `8034edd`: `git diff e4489cb HEAD --check` đạt; cây sạch, chỉ hai tệp tài liệu đổi. Lệnh `node /work/attach/primer/accept_check.mjs --tag CIFIX28 --out /work/evidence/cifix28/accept-check.json` exit 0, `ACCEPT_SUMMARY ok=1 status=GO fails=-`. Selector chỉ chọn 23/1404 tệp phụ thuộc tài liệu, `full=false`, với footer nguyên văn:

```text
TEST_SELECT pass=314 fail=5 files=23 ms=559472 skip=11
```

Năm failure thuộc `tests/qa/nx153_telemetry.test.mjs`; checker chạy lại chính tệp đó trên base e4489cb và cũng nhận fail. Phân loại của checker theo **tệp**: new=0, preexisting=1, unknown=0; không tuyên bố đã đối chiếu từng tên assertion. Không sửa lỗi ngoài phạm vi này. 11 skip thuộc lượt selector, tách biệt 0 skip của tệp CI được giao. `accept-check.json` giữ kết quả/phân loại; `accept-check.log` giữ kết luận; `selector-tail.log` giữ footer và đuôi lỗi.

Sau khi bổ sung kết quả hậu kiểm vào báo cáo, commit tiếp và chạy `node /work/attach/primer/accept_check.mjs --tag CIFIX28 --no-tests --out /work/evidence/cifix28/final-check.json` để kiểm cấu trúc/commit cuối. Lượt này không lặp selector đã hoàn tất; nguồn chạy/test/fixture vẫn nguyên SHA và hai đường dẫn thay đổi giữ nguyên. Bằng chứng hậu kiểm có chạy test ở trên được giữ riêng, không thay bằng lượt `--no-tests`.

STATUS: GO
