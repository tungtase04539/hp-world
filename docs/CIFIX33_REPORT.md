# CIFIX33 — kiểm lại hồi quy I1e sau CIFIX19

`tests/v2/i1e_proof.test.mjs` **đã xanh trên `249a789b7317254cbc10ff3923f5c24cd7a79412`**: 3 đạt, 0 hỏng, 0 skip, exit 0, hoàn tất sau 368,28 giây. Cây sạch khi bắt đầu; HEAD giữ nguyên suốt lượt test. Theo mục 1 của nhiệm vụ, không sửa mã chạy hoặc test đã xanh. Thay đổi duy nhất là báo cáo này.

Đã đọc primer trước tiên, sau đó CLAUDE.md, KNOWLEDGE.md liên quan, `docs/CIFIX19_REPORT.md`, đặc tả NXLd, `culprit.diff` và toàn bộ log CI được đính kèm. Không tìm merge thủ phạm hoặc dựng lại tổ tiên noibo.

## Nguyên nhân và giới hạn kết luận

CI đính kèm ghi lỗi cấp tệp sau 30.105,66 ms: `exitCode: null`, `signal: SIGKILL`, `ERR_TEST_FAILURE`; không có assertion hoặc stack xác định lỗi logic. CIFIX19 trước đó cũng chỉ ghi nhận một lượt chạy riêng xanh, không có bản vá runtime. Lượt CIFIX33 chạy lại nguyên lệnh trên base hiện tại, không dùng lọc tên test, đổi timeout, giới hạn bộ nhớ hay override module.

Không tái hiện được SIGKILL và chưa xác định được nguyên nhân gốc của lần CI bị kill. Không quy tín hiệu này cho OOM, thuật toán navigation hoặc planner khi thiếu bằng chứng. Các bộ đếm cgroup `oom`/`oom_kill` đều bằng 0 trước và sau; trần container là 6.979.321.856 byte. Sampler ngoài tiến trình test lấy mẫu mỗi 3 giây, bắt đầu sau khi test đã chạy, quan sát cgroup cao nhất 2.946.183.168 byte; số này gồm agent/tmpfs, có thể bỏ lỡ đỉnh và không chứng minh điều kiện tài nguyên của CI lịch sử.

Đối chiếu trực tiếp với blob mới trong diff NXLd cho thấy ba tệp runtime hiện tại vẫn nguyên bản thay đổi đã duyệt:

| Tệp | Git blob hiện tại; khớp prefix trong culprit.diff |
| --- | --- |
| `js/shared/shop4_room.js` | `665a699e13320686aa296710b2de2336d87fdde3` |
| `server/src/game/interiors.js` | `6d863f2b4c2dfb9ab92b11280f94fb3bb0b178e2` |
| `js/shared/interior.js` | `11ac6a19208b256a47c94b456876de020d6ca5b1` |

Đặc tả NXLd yêu cầu đồ thị phòng dùng chung, authority dùng cấp của holder và kiểm ghế dưới khóa phòng; `v2InteriorPlaces` thêm `lotKind`/`kitMaxLevel`. Các thay đổi này được giữ nguyên. `content/v2/jobs_food_look.json:25` vẫn giữ `roomSourceHash` mới `1a6bc3f31f765f17ffb8bc061217f29578c726a70312de0f6f6bd3f704bd76ac`. Cách đọc catalog của NX106 trong `tools/build_pages.mjs` đã có sẵn trên base; không nhận nó là bản sửa CIFIX33 hoặc nguyên nhân đã được chứng minh của SIGKILL.

Không có bản vá runtime để liệt kê tệp:dòng; báo cáo thêm tại `docs/CIFIX33_REPORT.md:1`. Không bổ sung KNOWLEDGE.md vì chưa chứng minh được nguyên nhân/bẫy mới; các lưu ý về HEAD ổn định, Git blob đã commit và SIGKILL đã có trong sổ tay. Kết quả xanh này xác nhận điều kiện tại mục 1, không tuyên bố đã sửa nguyên nhân CI hoặc chứng nhận build phát hành.

## Kiểm thử trước/sau

Chạy từ gốc repo bằng đúng lệnh được giao:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1e_proof.test.mjs
```

| Lần kiểm | Đạt/hỏng/skip | Exit |
| --- | --- | --- |
| CI lịch sử đính kèm, đếm lỗi cấp tệp | 0/1/0 | 1; child SIGKILL |
| Trước thay đổi, base hiện tại; cả 3 test con | 3/0/0 | 0 |
| Bàn giao; cùng mã và kết quả đã kiểm | 3/0/0 | 0 |

Hai hàng hiện tại dùng cùng một lượt chạy hoàn tất; không có lần đo sau bản vá runtime. Cancelled 0, todo 0. Cả kiểm đồ thị/guard, 192 fixture shop tắt v2 và tính xác định/định danh refusal của public planner đều đạt. Hai dòng `fatal: Needed a single revision` khi planner kiểm storage pin vắng được giữ trong log; test vẫn đạt và cơ chế refusal không thay đổi.

Không thêm/sửa test, kỳ vọng, hash fixture, ngưỡng, skip hoặc điều kiện bỏ qua; không có giá trị cũ → mới cần biện minh. Hash SHA-256 của test và các nguồn trọng tâm được kiểm trước/sau, tất cả giữ nguyên. Ngoài lệnh CI, kiểm chốt mặc định chạy các bộ quét có phụ thuộc vào danh mục `docs/` như mô tả dưới đây; không chạy cả bộ.

## Bằng chứng và nghiệm thu

Bằng chứng ở `/work/evidence/cifix33/`: `before-i1e_proof.tap` (reporter spec mặc định của Node), `before-i1e_proof.exit`, `result.json`, `base-sha.txt`, `baseline-hashes.json`, `source-after.sha256.json`, `inputs.sha256.json`, `nxld-preservation.json`, `memory-before.json`, `memory-after.json`, `resource-samples.jsonl`, `sample_resources.py` và `progress.md`.

Kiểm chốt sau commit `f67ed6faa9896cde7ae8ab4d16169137a8e146aa` bằng chế độ mặc định, kết quả lưu ở `acceptance.json`, `acceptance.log`, `acceptance.exit`:

```sh
node /work/attach/primer/accept_check.mjs --tag CIFIX33 --spec /in/task.md --report docs/CIFIX33_REPORT.md --out /work/evidence/cifix33/acceptance.json
```

Lệnh này gọi `node /work/attach/primer/test_select.mjs --base 249a789b7317254cbc10ff3923f5c24cd7a79412 --run`. Selector chọn 20/1.412 tệp (`full=no`) do các bộ quét danh mục đọc `docs/`; danh sách và từng lý do ở `selection.json`. Dòng tổng nguyên văn được giữ trong `acceptance.json` và `selector-summary.txt`:

```text
TEST_SELECT pass=280 fail=5 files=20 ms=535044 skip=11
```

Selector exit 1, 11 skip có sẵn được giữ nguyên; cả 5 lỗi nằm trong `tests/qa/nx153_telemetry.test.mjs`. Kiểm chốt tự chạy lại tệp này trên snapshot base và xác nhận cũng hỏng, phân loại **ở cấp tệp**: 0 mới, 1 kế thừa, 0 chưa rõ. Kết quả này không phải đối chiếu từng tên assertion. Không sửa test hoặc mã QA này ngoài phạm vi CIFIX33. Kiểm chốt cuối cùng exit 0: `ACCEPT_SUMMARY ok=1 status=GO fails=-`; chỉ cảnh báo báo cáo đơn thuần (đúng mục 1 nhiệm vụ) và tệp lỗi có sẵn.

Sau commit bổ sung số liệu báo cáo, chốt tĩnh bằng lệnh sau; bằng chứng test là lượt mặc định đã hoàn tất ở trên:

```sh
node /work/attach/primer/accept_check.mjs --tag CIFIX33 --spec /in/task.md --report docs/CIFIX33_REPORT.md --no-tests --out /work/evidence/cifix33/acceptance-final.json
```

Không đổi asset/ASSETS_SHA, tools/ai, phụ thuộc, cấu hình hoặc symlink; không push/deploy.

STATUS: GO
