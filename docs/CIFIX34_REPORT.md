# CIFIX34 — kiểm lại hồi quy I1d sau CIFIX20

`tests/v2/i1d_swap.test.mjs` **đã xanh trên d5f8cb9b8f354d584e9e83e9a73b7e60f8606ff3**, base noibo hiện tại được giao: 12 đạt, 0 hỏng, 0 skip, exit 0. Theo mục 1 của CIFIX34, không sửa mã chạy hoặc test đã xanh. Đây là kết quả kiểm lại trên snapshot mới, không phải tuyên bố đã sửa nguyên nhân lịch sử.

Đã đọc primer trước các thao tác khác, luật repo/phần kiến thức liên quan, `docs/CIFIX20_REPORT.md`, đặc tả NXOe và tư liệu CIFIX34. Không tìm merge thủ phạm hoặc dựng lại tổ tiên; chỉ đối chiếu nguồn hiện tại với diff đính kèm.

## Nguyên nhân và giới hạn kết luận

Log CIFIX34 ghi 9 assertion component đạt rồi tiến trình con của tệp nhận `SIGKILL`. Tổng 10 test/9 đạt/1 hỏng bao gồm hàng hỏng bao ngoài của tệp; không có assertion component hỏng, cũng chưa có kết quả service/till/cups. Log không chỉ ra bên gửi tín hiệu, không có bộ đếm OOM hay số đo bộ nhớ. Vì vậy chưa thể chứng minh nguyên nhân gốc thuộc một dòng NXOe hoặc kết luận OOM. Không biến chẩn đoán này thành thay đổi kỳ vọng hoặc cơ chế bỏ qua test.

Đối chiếu cụ thể bổ sung so với CIFIX20:

- Blob Git tính từ **toàn bộ** `js/v2/world_objects.js` hiện tại là `80f2d8dca18935ebf2ed82194e64ed33bfb72ff6`, khớp blob sau sửa `80f2d8dca` trong `culprit.diff`. Test hiện tại xanh khi mã NXOe vẫn nguyên vẹn; không phải vì đã hoàn nguyên tệp này. Bằng chứng: `runtime-comparison.json`.
- NXOe chỉ đổi serial đăng ký fuel và vòng đời lệnh trong `registerFuelTank`/`createObjectActions`: `js/v2/world_objects.js:10`–`:16`, `:164`, `:167`, `:172`, `:176`. Kiểm dispose/provider/serial trước invoke vẫn có; kết quả authority đã invoke vẫn được trả về. Không có thay đổi giá, DTO hoặc render trong diff sản xuất đó.
- Nguồn test hiện tại có cleanup fixture rõ ràng: `tests/v2/i1d_swap.test.mjs:13` dọn view trước solo fixture; `:31`–`:47` chờ dọn view và authority cho từng ca service/till/cups. `tools/qa/i1d_server.mjs:14` đăng ký cleanup trước setup; `tests/v2/fixtures/g17b_server.mjs:12` đăng ký `db.close`; `tests/v2/fixtures/nx76/nx76_resources.mjs:10`–`:11` await mọi disposer theo thứ tự ngược và giữ lỗi. Đây là quan sát nguồn hiện tại, không đủ chứng minh cleanup đã giải quyết SIGKILL lịch sử; không sửa lại cơ chế này.
- Lần chạy hiện tại dùng Node `v24.21.0`, cgroup `memory.max=6979321856`. Trước và sau lần tái hiện, `memory.events` đều có `max=0`, `oom=0`, `oom_kill=0`, `oom_group_kill=0`. Chỉ xác nhận lượt hiện tại không có sự kiện này; không suy ngược môi trường CI cũ. Xem `baseline.json`, `after-reproduction-memory.json`.

Chưa xác định được thay đổi trung gian hoặc nguyên nhân lịch sử; áp dụng đúng nhánh “đã xanh” của yêu cầu hiện tại. Đối chiếu blob và cgroup bổ sung bằng chứng cho snapshot hiện tại, không thay thế chứng minh nguyên nhân SIGKILL.

## Kiểm thử trước/sau

Chạy nguyên văn từ `/work/repo`, không thêm override môi trường, skip, ngưỡng hoặc flag Node:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1d_swap.test.mjs
```

| Mốc | Đạt | Hỏng | Skip | Exit | Bằng chứng |
|---|---:|---:|---:|---:|---|
| CI 650d829, đầu vào lịch sử | 9 | 1 | 0 | 1 | `/work/attach/CIFIX34-in/failures.txt`, `logs/tests_v2_i1d_swap.test.mjs.log`; SIGKILL |
| Trước thay đổi, base d5f8cb9 | 12 | 0 | 0 | 0 | `/work/evidence/CIFIX34/before-i1d_swap.tap`, `before-i1d_swap.exit` |
| Sau thay đổi tài liệu, cùng mã chạy/test | 12 | 0 | 0 | 0 | `/work/evidence/CIFIX34/after-i1d_swap.tap`, `after-i1d_swap.exit` |

Cả hai lượt hiện tại hoàn thành đủ 9 phone component và service/till/cups, không cancelled/TODO. Tệp `.tap` giữ nguyên stdout/stderr của đúng lệnh CI; Node trong hộp chọn reporter mặc định dạng spec. Không coi 3 ca cuối là test mới so với CI: lượt CI bị giết trước khi chúng ghi kết quả.

Chỉ chạy tệp được giao; không sửa mã nên không có khu vực runtime mới cần mở rộng test. Kế hoạch `node /work/attach/primer/test_select.mjs --base d5f8cb9b8f354d584e9e83e9a73b7e60f8606ff3 --json --no-cache` cho `full=false`, chọn 23/1414 tệp qua các cạnh quét tài liệu/KNOWLEDGE. Không chạy các scanner ngoài phạm vi hoặc cả bộ vì mục 4 giới hạn phạm vi. Kế hoạch nằm ở `/work/evidence/CIFIX34/test-select-plan.json`, `test-select-plan.log`; không có dòng `TEST_SELECT pass=…` và không coi kế hoạch là kết quả test.

## Thay đổi và bàn giao

- `docs/CIFIX34_REPORT.md:1`: kết quả kiểm lại, đối chiếu blob NXOe, giới hạn SIGKILL và bằng chứng trước/sau.
- `KNOWLEDGE.md:2372`, mục 10: ghi bẫy phân biệt hàng lỗi bao ngoài do SIGKILL với assertion component, cùng kết quả hiện tại khi blob NXOe vẫn nguyên vẹn.
- Không đổi test nào: kỳ vọng, assertions, vòng chờ, fixtures, skip và ngưỡng giữ nguyên. Không áp dụng ngoại lệ mục 3; không có giá trị cũ → mới cần biện minh.

Bằng chứng ngoài repo được ghi dần tại `/work/evidence/CIFIX34/`: SHA base, Node/cgroup, hash đầu vào và nguồn, `analysis.json`, đối chiếu blob, log/mã thoát từng lần chạy, kiểm toàn vẹn và kiểm nghiệm thu. Kiểm sau commit:

```sh
node /work/attach/primer/accept_check.mjs --tag CIFIX34 --no-tests --out /work/evidence/CIFIX34/accept-check.json
```

`--no-tests` giữ phạm vi test của mục 4; hai lượt kiểm tệp CI có log riêng ở bảng trên. Kết quả cấu trúc nằm trong `accept-check.log`, `accept-check.json`, không dùng exit của checker thay bằng chứng test. Không sửa asset/ASSETS_SHA, tools/ai, dependency hoặc cấu hình; không push/deploy.

STATUS: GO
