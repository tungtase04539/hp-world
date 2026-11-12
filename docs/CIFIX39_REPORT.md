# CIFIX39 — tái hiện riêng hồi quy XB5b8 vòng 2

`tests/gfx_xb5b8_contract.test.mjs` **đã xanh trên 06d5350083330975643d62ed0937a6182a74bb84**: chạy đúng lệnh CI trên base hiện tại, Node v24.21.0, đạt 26, hỏng 0, skip 0, TODO 0, exit 0. Theo mục 1 của nhiệm vụ, giữ nguyên mã chạy và test đã xanh. Không tuyên bố đã sửa được nguyên nhân SIGKILL lịch sử.

## Phân biệt với CIFIX28 và giới hạn chẩn đoán

Đã đọc `docs/CIFIX28_REPORT.md` trước khi tái hiện. Báo cáo đó xử lý một tình huống khác: CI cũ thất bại tại pin SHA toàn tệp `context.js`; base CIFIX28 đã có pin XB5bSLFU phù hợp. **Log CIFIX39 không có lỗi SHA**: subtest provenance đã đạt, tiếp theo subtest đủ tám pass/năm profile cũng đạt. Sau đó Node báo hàng lỗi bao ngoài của tệp với `signal: SIGKILL`, không có assertion component hay stack planner thất bại. CI ghi 4 đạt/1 hỏng vì tiến trình bị dừng trước khi đăng ký kết quả các ca còn lại; không phải chỉ có năm ca trong tệp.

Ca tiếp theo trong nguồn hiện tại là so main/cell/1–2–4 worker (`tests/gfx_xb5b8_contract.test.mjs:105`). Ca này đạt ở lần chạy CIFIX39, 10896,667 ms, giữ cả hai hash:

- Canonical stream: `b3a926a51a17e37f0b8b44480fa9740a49714aa6c20835440299b129f67eafb6`.
- Global seq: `0305da99892900d9c5160696275c09eb2f8a7e0bf2961c531503556a7468fb92`.

TAP lịch sử không ghi subtest đang thực hiện lúc nhận tín hiệu, bên gửi SIGKILL, cgroup memory events hay kernel OOM log. Vì vậy chưa xác định được nguyên nhân gốc của SIGKILL; không quy kết OOM, worker, timeout, chập chờn hoặc môi trường từ tín hiệu này. Bisect trong attachment là căn cứ merge liên quan, không phải bằng chứng cơ chế kill. Không dựng lại tổ tiên hoặc truy tìm lịch sử noibo trong Git của hộp.

Đối chiếu `culprit.diff:304`, `:438`, `:1222`, `:1497` cho thấy XB5bSL chuyển canonical/finalizer/placement sang iterator dùng chung và thêm checkpoint/copy/freeze. Đặc tả gốc, mục “Hard rules”, yêu cầu sync/async dùng cùng iterator, giữ byte plan/passCounts/stats/seq/callback và giữ admission 300 ms. Đây là ý định cần bảo toàn, không phải bằng chứng rằng pin hoặc kỳ vọng byte của test sai. Nguồn hiện tại vẫn có các API đó; lần chạy giữ nguyên pin context `80c7c44f…`, fixture dispatch `9d8ce706…`, đối chiếu pass 1/2 đủ T3/T2/T2M/T1/T0 và worker assertions. Không sửa pin hay lấy output hiện tại làm kỳ vọng mới.

Số liệu bộ nhớ của **lượt chạy riêng hiện tại**: cgroup limit 6979321856 B, peak sau chạy 2080673792 B; `oom`, `oom_kill`, `oom_group_kill`, `max` đều 0 trước/sau. `ru_maxrss` của child là 875088 KiB. Đây chỉ là bằng chứng lượt này không có cgroup OOM, không giải thích lần kill của CI và không chứng nhận hiệu năng GPU.

## Thay đổi và kiểm chứng

Chỉ thêm `docs/CIFIX39_REPORT.md:1` và ghi bẫy SIGKILL/provenance ở `KNOWLEDGE.md:2381`. Không đổi mã chạy, test, fixture, asset/ASSETS_SHA hoặc tools/ai. Không thêm test vì không có thay đổi hành vi; không áp dụng ngoại lệ đổi kỳ vọng của mục 3.

Lệnh chạy từ gốc repo, không thêm cờ heap, override, timeout hay điều kiện skip:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb5b8_contract.test.mjs
```

| Mốc | Đạt | Hỏng | Skip | TODO | Exit |
|---|---:|---:|---:|---:|---:|
| CI đính kèm, tip c1d0898 | 4 | 1 (hàng bao ngoài SIGKILL) | 0 | 0 | 1 |
| Trước thay đổi CIFIX39, base 06d5350 | 26 | 0 | 0 | 0 | 0 |
| Sau lập tài liệu, nguồn/test/fixture không đổi | 26 | 0 | 0 | 0 | 0 |

Hàng cuối dùng cùng lần chạy trên nguồn bất biến, không phải một lần chạy lặp. Thời gian TAP 60593,452 ms, wall 60,674 s. Không sửa khu vực runtime nên không mở rộng sang các suite street khác hoặc chạy cả bộ; hậu kiểm primer chỉ dùng tập test phụ thuộc các tài liệu thay đổi.

Bằng chứng ngoài repo tại `/work/evidence/cifix39/`: `baseline.json`, `before.tap`, `before-result.json`, `source-before.json`, `source-parity.json`; bản sao nguyên log CI cùng `input-failures.txt`, `input-ids.txt`, `input-orig_spec.md`, `input-culprit_log.txt` và trích diff `culprit-slicing.diff`. Hash toàn bộ `js/gfx/street/` cùng test/fixture được đối chiếu trước/sau để kiểm không thay đổi.

Hậu kiểm trên commit `66c6239`, cây sạch:

```sh
node /work/attach/primer/accept_check.mjs --tag CIFIX39 --out /work/evidence/cifix39/accept-check.json
```

Exit 0, `ACCEPT_SUMMARY ok=1 status=GO fails=-`. Checker chạy selector mặc định trên đúng hai tệp tài liệu thay đổi, chọn 24/1421 tệp, `full=false`; footer nguyên văn:

```text
TEST_SELECT pass=401 fail=5 files=24 ms=613768 skip=11
```

Năm failure nằm trong `tests/qa/nx153_telemetry.test.mjs`; checker chạy lại chính tệp đó trên base `06d5350` và cũng nhận fail. Phân loại theo **tệp**: new=0, preexisting=1, unknown=0; không khẳng định đã đối chiếu từng tên assertion. Không sửa lỗi này ngoài phạm vi. 11 skip thuộc tập selector, tách biệt 0 skip của test CI được giao. `accept-check.json`, `accept-check.log` và `selector-tail.log` giữ số liệu/kết luận này; `selection.json` giữ lý do chọn từng tệp.

Sau khi bổ sung đoạn hậu kiểm, commit tiếp rồi chạy `node /work/attach/primer/accept_check.mjs --tag CIFIX39 --no-tests --out /work/evidence/cifix39/final-check.json` để kiểm cấu trúc và trạng thái commit cuối. Lượt `--no-tests` chỉ là kiểm tra tĩnh; bằng chứng hậu kiểm mặc định có chạy test ở trên được giữ riêng. Không lặp selector vì chỉ bổ sung kết quả kiểm, tập đường dẫn và toàn bộ mã/test/fixture giữ nguyên. `git diff 06d5350 HEAD --check` đạt; `source-parity.json` xác nhận SHA không đổi.

STATUS: GO
