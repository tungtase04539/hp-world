# CIFIX52 — NX176 vòng 2: đã xanh trên base hiện tại

`server/test/nx176_jobs_limits.test.js` **đã xanh trên `486028f68a057098c2014bc49f1488284ba06794`**. Cây làm việc sạch khi bắt đầu; chạy đúng lệnh CI trước mọi sửa đổi được **53 đạt / 0 hỏng / 0 skip / 0 hủy**, exit **0**. Theo mục 1 của CIFIX52, giữ nguyên toàn bộ mã chạy và test; chỉ bổ sung báo cáo và kiến thức đã kiểm chứng.

## Đối chiếu nguyên nhân và tư liệu

Đã đọc primer trước mọi lệnh khác, `CLAUDE.md`, phần liên quan trong `KNOWLEDGE.md`, `docs/CIFIX47_REPORT.md`, cùng `orig_spec.md`, `culprit.diff`, `failures.txt`, `ids.txt` và log được cấp trong `/work/attach/CIFIX52-in/`. Không truy tìm merge hay dựng lại tổ tiên noibo.

NX176 TASK 1–3 yêu cầu limiter riêng từng app, khóa theo account sau identity, HTTP 429 `rate_limited` trước engine/tác dụng phụ, và chặn account cảng không đủ điều kiện. Diff được cấp thêm các guard trong sáu module jobs3/jobs4/quest3/port/service/tour cùng bộ test 37 route rows. Các yêu cầu đó vẫn được kiểm tra bởi test hiện tại.

CIFIX47 xác định lỗi oracle thời gian: snapshot/PGlite chậm cho token bucket refill trong burst; đã sửa đồng hồ trong trace của harness và thêm kiểm tra biên refill. Bản sửa đó có sẵn tại `server/test/nx176_jobs_limits.test.js:193`, `:229`, `:253`, `:321` trên base hiện tại; CIFIX52 không lặp lại hoặc thay đổi cách sửa này.

Lỗi CI **của vòng CIFIX52** khác về biểu hiện: log đính kèm có **20 đạt / 1 hỏng / 0 skip**, kết thúc bằng `signal: SIGKILL` khoảng **38,7 s**, sau khi các subtest đã hoàn tất đều đạt. Không có assertion limiter bị hỏng trong phần log ấy. Nguyên nhân tiến trình bị kill **chưa được chứng minh**; riêng SIGKILL không đủ kết luận OOM, timeout hay lỗi runtime. Lượt tái hiện trên base được giao hoàn tất sau **63.548,293053 ms**, không gặp SIGKILL. Không quy kết một thay đổi cụ thể đã chữa SIGKILL hoặc tuyên bố nguyên nhân lịch sử đã được giải quyết.

Do tệp đã xanh, nhánh xử lý mục 1 áp dụng; không có hồi quy runtime đang tái hiện để sửa ở bước 2. Kết luận này chỉ xác nhận kết quả trên base/hộp hiện tại, không phủ nhận lần CI hỏng được cấp.

## Thay đổi và test

- `docs/CIFIX52_REPORT.md:1`: ghi SHA, kết quả tái hiện, đối chiếu CIFIX47/NX176 và giới hạn kết luận.
- `KNOWLEDGE.md:1`, `:2436` (mục 10): ghi kết quả đã xanh và phân biệt log SIGKILL với lỗi oracle cũ.
- **Không đổi, thêm, xóa, skip, nới ngưỡng hoặc đổi kỳ vọng bất kỳ test nào. Không đổi mã chạy.** Ngoại lệ sửa test sai không được sử dụng; không có giá trị kỳ vọng cũ → mới cần biện minh.

SHA-256 và đối chiếu byte với base cho tệp test, sáu module runtime NX176 và `ratelimit.js` nằm ở `/work/evidence/CIFIX52/unchanged-code.json`; tất cả giống base.

| Lệnh từ gốc repo | Trước sửa | Sau công việc |
| --- | --- | --- |
| `cd server && node --test --test-concurrency=1 test/nx176_jobs_limits.test.js` | Exit 0; **53/0/0** đạt/hỏng/skip, 0 hủy | Cùng kết quả áp dụng: mã/test giữ nguyên từng byte; không gọi một lượt chạy mới là “sau sửa” khi không có sửa mã |

Lượt chạy đầy đủ của tệp được giao xác minh **37/37 route rows**, **854 request burst**, **72 HTTP 429 `rate_limited`**, **37/37 biên refill**, **0 SQL mutation / 0 bus event** ở các refusal được ghi log. Cả sáu ca U18 quá hạn, kiểm tra eligibility/cap/ban và luồng người lớn tạo/tham gia/bắt đầu ca cảng đều đạt. Không chạy toàn bộ suite; không có khu vực mã thay đổi cần test lân cận.

Bằng chứng lưu dần tại `/work/evidence/CIFIX52/`: `before.log`, `before.exit`, `baseline-summary.json`, `before-routes.json`, `unchanged-code.json`, `progress.md`. Nhật ký giữ nguyên kết quả gốc; không coi những ca chưa chạy trong CI bị kill là ca đạt.

## Nghiệm thu và phạm vi

Sau commit `7991e46`, đã chạy:

```sh
node /work/attach/primer/accept_check.mjs --tag CIFIX52 --out /work/evidence/CIFIX52/acceptance.json
```

Checker exit **0**, `ACCEPT_SUMMARY ok=1 status=GO fails=-`, `todo_skip=0`, `uncommitted=0`. Selector chỉ chạy **25/1498 tệp, full=false**, được chọn bởi thay đổi KNOWLEDGE/báo cáo; không chạy full suite. Literal kết quả:

```text
TEST_SELECT pass=423 fail=7 files=25 ms=671983 skip=11
```

Selector exit **1** do 7 failures trong ba tệp; checker chạy lại từng tệp trên base và xác nhận cả ba **đều hỏng trên base**, `new=[]`, `unknown=[]`, chỉ cảnh báo `tests_preexisting`:

- `tests/qa/nx153_telemetry.test.mjs`.
- `tests/v2/g16a_ingestion.test.mjs`.
- `tests/v2/nx46_so_release_metadata.test.mjs`.

Không sửa ba tệp ngoài phạm vi này. Kết quả tệp NX176 được giao vẫn **53/0/0**, không skip; các số 423/7/11 là kiểm tra bổ sung của selector, không thay thế kết quả NX176. Dữ liệu máy và phân loại base ở `acceptance.json`, output checker ở `acceptance.log`, literal selector ở `TEST_SELECT.txt` trong thư mục bằng chứng.

Commit tiếp theo chỉ ghi kết quả nghiệm thu vào báo cáo; không đổi tập mã/test đã kiểm. Kiểm tra cuối sau commit dùng cùng checker với `--no-tests --out /work/evidence/CIFIX52/acceptance-final.json`, giữ nguyên bằng chứng lượt kiểm đầy đủ ở trên thay vì chạy lại cùng bộ test vì bổ sung văn bản kết quả.

Chỉ đổi KNOWLEDGE và báo cáo. Không cài dependency, tạo tác tử con, sửa asset/ASSETS_SHA, tools/ai, tệp bị cấm, push hoặc deploy.

STATUS: GO
