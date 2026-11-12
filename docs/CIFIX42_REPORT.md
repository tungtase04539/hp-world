# CIFIX42 — sửa hồi quy phép đo safety_filter của NX191

Base hiện tại: `681c601b12eac9b5613708b7a6bcdeb9e7369fe9`, checkout sạch trước khi sửa. Môi trường Linux hp-box, Node `v24.21.0`. Đọc primer trước; đối chiếu `CLAUDE.md`, phần liên quan của `KNOWLEDGE.md`, đặc tả NX191 và diff/log CI đính kèm. Không truy tìm hoặc dựng lịch sử noibo bị thiếu.

Đúng lệnh CI trên base **chưa xanh**: 8 test, **7 đạt / 1 hỏng / 0 skip**, exit 1, `p99 1.011 ms`. Sau sửa: **8 đạt / 0 hỏng / 0 skip**, exit 0. Năm lượt xác nhận cố định tiếp theo đều 8/0/0.

## Nguyên nhân gốc

`/work/attach/CIFIX42-in/culprit.diff:181–194` cho thấy NX191 thay `performance.now()` bằng `process.threadCpuUsage()` cho từng lời gọi `analyzeChat`, rồi vẫn lấy p99 của các chênh lệch rất ngắn. NX191 không đổi mã bộ lọc. Log CI đính kèm ghi p50 = 0, p99 = 1.005 ms; `before.tap` tái hiện p50 = 0, p99 = 1.011 ms. Đây không phải thiếu dependency hoặc thay đổi verdict.

Đơn vị microsecond của API không bảo đảm độ phân giải microsecond. Probe độc lập, 3.000 busy-spin có mục tiêu 100 µs, ghi từng mẫu trong `/work/evidence/CIFIX42/cpu-clock-isolated.json`:

| Đồng hồ | Mẫu bằng 0 | p50 CPU | p99 CPU | Mean CPU | p99 wall |
| --- | ---: | ---: | ---: | ---: | ---: |
| `threadCpuUsage` | 2666/3000 | 0 µs | 1005 µs | 105.329 µs | 135.974 µs |
| `cpuUsage` | 0/3000 | 104 µs | 157 µs | 116.091 µs | 134.311 µs |

Trên host này, bộ đếm CPU thread dồn công việc của nhiều lời gọi vào mẫu nhảy khoảng 1 ms. Vì vậy p99 dưới 1 ms trên từng chênh lệch đó không đo đúng điều kiện cần kiểm. Đổi detector để né tick sẽ không sửa được phép đo. Không thay đổi mã chạy production, verdict hay lexicon để giải quyết lỗi của đồng hồ test.

Thử chỉ đổi sang `process.cpuUsage()` vẫn hỏng: 7/1/0, p99 2.134 ms (`process-clock-trial.tap`). Đồng hồ này có độ phân giải tốt hơn nhưng tính cả CPU compiler/GC nền. Vì vậy bản cuối dùng thêm phương pháp lô cố định đã được NX191 duyệt, thay vì coi một lần đổi API là đủ.

## Ngoại lệ sửa test sai — yêu cầu, cũ → mới và chứng minh

Chỉ sửa ca `speed: < 1 ms per message (p99), deterministic` trong `server/test/safety_filter.test.js`. Căn cứ trực tiếp `/work/attach/CIFIX42-in/orig_spec.md:27–29`:

> Keep every limit and assertion meaning; never raise a limit, add retries-until-green or skip.
>
> safety_filter: measure per-message CPU time (process.threadCpuUsage or the steady_performance helper) or best-of-k batches; keep p99 < 1 ms and mean < 0.3 ms; print raw percentile samples.

Điều 3 của CIFIX42 cho phép sửa chính test sai khi có chứng minh. Đo thread dưới tick là phần sai đã tái hiện bằng probe; **best-of-k batches** là lựa chọn phương pháp được duyệt rõ trong đặc tả, không phải ngưỡng tự nới.

| Thành phần của ca speed | Cũ → mới | Vì sao đúng |
| --- | --- | --- |
| Đồng hồ từng câu | `threadCpuUsage` → `cpuUsage` | Loại tick giả dưới ms trên host kiểm; vẫn tính CPU thật và loại thời gian bị scheduler cho chờ. CPU compiler/GC nền cũng được tính. |
| Đánh giá | p99/mean gộp 7.700 mẫu → chọn p99 nhỏ nhất trong đúng **5** lô đầy đủ; kiểm p99 và mean trên **cùng lô** | Đúng lựa chọn best-of-k trong TASK 2. Không trộn hai lô thuận lợi cho hai assertion, không chạy thêm khi hỏng. |
| Dữ liệu | 5 × 1.500 câu corpus + 200 junk sau cùng → 5 × (1.500 corpus + 40 junk) | Vẫn 7.700 lời gọi được đo, cùng tỷ lệ corpus/junk trong từng lô, cùng chuỗi junk 140 ký tự. Không giảm mẫu, không lấy trung bình nhiều câu để che câu chậm. |
| Ngưỡng | p99 < **1** → **1 ms**; mean < **0.3** → **0.3 ms** | Hai assertion giữ nguyên văn. Hook CPU kéo dài vẫn hỏng tại p99. |
| Chức năng | Các kiểm corpus, API, detector, nickname, lists và determinism → giữ nguyên | Toàn bộ 8 test vẫn chạy; không thêm skip/todo/điều kiện môi trường. Corpus trước/sau đều 830/832 câu thường qua, 657/668 câu xấu bị bắt. |

Phân phối gộp vẫn được in để kiểm tra: trong `after.tap`, p99 gộp **1.973 ms**, còn lô được chọn có p99 **0.851 ms**, mean **0.146822 ms**. Báo cáo không coi phân phối gộp đó là đã dưới 1 ms; kết quả đạt theo đúng lựa chọn best-of-5, thể hiện rõ bằng `selectedRep`. Phương pháp này kiểm CPU ở một lô ổn định, không hứa mọi đợt GC/biên dịch hoặc mọi tải đều dưới ngưỡng.

## Thay đổi tệp:dòng

- `server/test/safety_filter.test.js:28`: giải thích lỗi độ phân giải và phương pháp NX191; 5 lô được khai báo cố định một lần.
- `server/test/safety_filter.test.js:42`: đo CPU tiến trình từng câu, phân đều 200 junk vào 5 lô; lưu percentile và wall time từng lô.
- `server/test/safety_filter.test.js:55`: chọn lô p99 nhỏ nhất, in mọi percentile, chỉ số lô chọn và phân phối gộp; hai assertion cùng lô tại dòng 58–59, determinism tại dòng 60.
- `KNOWLEDGE.md:1` và mục §10: ghi nguyên nhân, bẫy độ phân giải CPU và kết quả hồi quy trong cùng commit.

## Lệnh và kết quả kiểm tra

Chạy từ gốc repo, giữ mã thoát qua `set -o pipefail` khi ghi log bằng `tee`. Chỉ chạy tệp safety_filter bị ảnh hưởng; không chạy toàn bộ suite hoặc các tệp khác của NX191.

```sh
cd server && node --test --test-concurrency=1 test/safety_filter.test.js
```

| Lần chạy | Đạt | Hỏng | Skip | Exit | Bằng chứng trong `/work/evidence/CIFIX42/` |
| --- | ---: | ---: | ---: | ---: | --- |
| Base, nguyên lệnh CI | 7 | 1 | 0 | 1 | `before.tap`, p99 1.011 ms |
| Thử CPU tiến trình, chưa best-of-k, preload ngoài repo | 7 | 1 | 0 | 1 | `process-clock-trial.tap`, p99 2.134 ms |
| Bản cuối, nguyên lệnh CI | 8 | 0 | 0 | 0 | `after.tap`, p99 chọn 0.851 ms |
| Bản cuối, đúng 5 lượt nguyên lệnh CI | 40 | 0 | 0 | 0 mỗi lượt | `repeat-1.tap` … `repeat-5.tap`, `validation.json` |
| Bản cuối, scheduler stall thật | 8 | 0 | 0 | 0 | `stall-control.tap`, p99 chọn 0.981 ms |
| Bản cuối, CPU kéo dài thật — **đối chứng phải hỏng** | 7 | 1 | 0 | 1 dự kiến | `cpu-control.tap`, p99 chọn 2.542 ms |

Năm lượt xác nhận đã được ấn định trước bởi `node /work/evidence/CIFIX42/validate.mjs`, chạy tuần tự và kiểm đủ năm kết quả, không dừng khi xanh. p99 chọn: **0.918 / 0.681 / 0.765 / 0.771 / 0.647 ms**; mean tương ứng **0.137938 / 0.125380 / 0.123234 / 0.145635 / 0.112479 ms**. Mỗi lượt đều có 5 × 1.540 = 7.700 mẫu.

Dùng nguyên hook có sẵn của NX191, không chỉnh hook hoặc giá trị thời gian:

```sh
cd server && NX191_SCHEDULE=safety-stall NX191_EVENTS=/work/evidence/CIFIX42/stall-control-events.jsonl node --import ../tests/fixtures/nx87/nx191_instrument.mjs --test --test-concurrency=1 test/safety_filter.test.js
cd server && NX191_SCHEDULE=safety-cpu NX191_EVENTS=/work/evidence/CIFIX42/cpu-control-events.jsonl node --import ../tests/fixtures/nx87/nx191_instrument.mjs --test --test-concurrency=1 test/safety_filter.test.js
```

Hook xác nhận **7.700** lời gọi ở mỗi đối chứng. Scheduler: **193** lần `Atomics.wait(..., 5)` thật, không thêm CPU, vẫn xanh. CPU: yêu cầu ít nhất 1,1 ms CPU vào **mọi** lời gọi, tổng CPU thêm đo bởi hook **13.716,711 ms**, vẫn hỏng ở assertion p99; mean lô chọn **2.006610 ms** cũng vượt ngưỡng 0,3 ms. Đây là exit 1 có chủ đích để chứng minh gate còn bắt chậm kéo dài, không phải lỗi chưa sửa.

Các probe/thử phương pháp ngoài repo cũng được giữ nguyên: `cpu-clock-probe.json`, `clock-comparison.json`, `batch-clock-trial.mjs`/`.json`, `process-clock-preload.mjs`. Chúng giúp xác định nguyên nhân, không thay mã hay clock trong lần chạy CI nguyên lệnh. `cpu-clock-probe.json` thử hai API xen kẽ; kết luận độ phân giải dùng probe **tách riêng** `cpu-clock-isolated.json` để tránh việc đọc API này ảnh hưởng trạng thái kế toán của API kia.

Selector chỉ được dùng để xem danh sách:

```sh
node /work/attach/primer/test_select.mjs --base 681c601b12eac9b5613708b7a6bcdeb9e7369fe9 --json --no-cache
```

`selection.json`: `full=false`, 34/1.450 tệp được chọn bảo thủ, gồm các scanner/build/bot ngoài khu vực sửa. Theo CIFIX42 §4, không chạy tập mở rộng này; không có dòng `TEST_SELECT pass=…` và không nhận các tệp đó đã đạt. Kiểm nghiệm thu cấu trúc sau commit dùng lệnh dưới, kết quả ở `acceptance.json`/`.log`; `--no-tests` giữ đúng phạm vi test đã kiểm ở trên. CI noibo chịu trách nhiệm toàn bộ suite sau gộp.

```sh
node /work/attach/primer/accept_check.mjs --tag CIFIX42 --no-tests --out /work/evidence/CIFIX42/acceptance.json
```

`git diff --check` đạt. Không cài dependency, sửa asset/ASSETS_SHA, tools/ai, tệp chỉ dẫn, symlink, push hoặc deploy. Mọi bằng chứng ngoài repo nằm trong `/work/evidence/CIFIX42/`. Giới hạn còn lại: chưa chạy trong CI noibo nhiều tệp đồng thời; không suy bảo đảm hiệu năng trên mọi máy từ các lượt riêng trong hộp.

STATUS: GO
