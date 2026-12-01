# CIFIX32 — kiểm lại REL1/REL2 sau CIFIX17

Base: `fd5529951c2b56c0fe1771a95383f2b1f6d6b814`, cây sạch lúc bắt đầu; Node `v24.21.0`. Đã đọc primer trước, rồi `CLAUDE.md`, phần liên quan của `KNOWLEDGE.md`, `docs/CIFIX17_REPORT.md`, đặc tả NXKc và tư liệu CI được giao. Bằng chứng mới nằm tại `/work/evidence/cifix32/`.

**Cả hai tệp đã xanh trên fd552995.** REL1: 4 đạt / 0 hỏng / 1 ENV skip; REL2: 18 đạt / 0 hỏng / 0 skip. Hai lệnh chạy riêng, nối tiếp, không thay cờ Node, timeout, kỳ vọng hoặc điều kiện môi trường. Theo mục 1 của nhiệm vụ, giữ nguyên mã chạy và test đã xanh. Đây là xác nhận trên base hiện tại, không nhận đã sửa nguyên nhân SIGKILL lịch sử.

## Nguyên nhân và đối chiếu với CIFIX17

`/work/attach/CIFIX32-in/failures.txt` và hai raw log chỉ có lỗi tiến trình bao ngoài `signal: SIGKILL`: mỗi tệp 0 đạt / 1 hỏng / 0 skip, REL1 khoảng 132 giây, REL2 khoảng 39 giây. Không có assertion bên trong, stack hoặc số đo bộ nhớ lịch sử để xác định nguyên nhân gốc. Không suy OOM hoặc lỗi logic dịch vụ chỉ từ SIGKILL/bisect; không dựng lại tổ tiên noibo.

Đối chiếu trực tiếp toàn bộ bốn tệp trong `culprit.diff` với cây hiện tại, thay vì chỉ dựa vào kết luận của CIFIX17:

| Tệp của NXKc | Git blob hiện tại, khớp blob mới trong diff |
| --- | --- |
| `js/v2/services_ui.js` | `2c64f0914e808e8cd42a692a88bc6115071a8145` |
| `tests/v2/nx57_service_refresh_races.test.mjs` | `707945909fa685486dbf0f99daca72fde7f5c43e` |
| `tests/v2/fixtures/nx57/support.mjs` | `a3258ae6d615899a859ae7db93d9c12e7bfe7664` |
| `docs/NX57_REPORT.md` | `c19c5905dc4a5d5d991e5d9d826099c111494bc9` |

`identity-before.json` lưu thêm SHA-256 của hai tệp CI và `tools/build_pages.mjs`. Kết quả xanh không đến từ hoàn nguyên NXKc. Ý định NXKc vẫn nguyên: read cũ không ghi đè action mới, retry giữ nguyên body/requestId, receipt collect kết thúc mutation và lỗi follow-up chỉ retry read.

Trong lượt REL2 này, sampler `/proc` bắt đầu sau khi test đã chạy, lấy 88 mẫu; RSS lớn nhất quan sát của tiến trình test con là 1.558.924 KiB. `memory.events` cuối vẫn có `max=0`, `oom=0`, `oom_kill=0`; giới hạn cgroup hiện tại là 6.979.321.856 byte. Mẫu thưa và bắt đầu muộn không chặn trên transient peak; số cgroup gồm cả agent/tmpfs và `memory.peak` là tích lũy. Đây chỉ là bằng chứng lần chạy hiện tại không ghi nhận OOM cgroup, không chứng minh môi trường/tài nguyên CI lịch sử tương đương hoặc giải thích SIGKILL của CI. Raw mẫu được gzip trong `before-rel2-resources.jsonl.gz`, số tổng hợp ở `resource-summary.json`.

Base đã có `readCatalogBlobs` của NX106 tại `tools/build_pages.mjs:649`, spool Git trước khi giữ payload catalog. CIFIX17 và NX106 đã ghi nhận việc đó; không sửa lại, không nhận đây là bản vá CIFIX32 và không coi đó là nguyên nhân lịch sử đã được chứng minh. Không gắn inspector vào lượt tái hiện mới.

REL1 bỏ qua đúng ca `REL1 real HEAD release paths each get one Cache-Control even while content refuses release`: ENV gate có sẵn thiếu Git audio storage commit `c3e24bd19b5f79b30cd3c4ba2dbe13dafdd778ea`. Không coi ca này đã đạt. REL2 thực sự chạy ca `REL2 R7: the real planBuild text path strips fixture references from the release`, đạt sau 171.392,599 ms; toàn tệp hoàn tất trong 178.497,251 ms. Dòng Git `fatal: Needed a single revision` được giữ nguyên trong log, không làm tệp thất bại. Các kết quả này không chứng nhận đủ asset cho release.

## Thay đổi và kiểm thử

Chỉ thêm `docs/CIFIX32_REPORT.md:1`. Không đổi test nào; không áp dụng ngoại lệ sửa kỳ vọng ở mục 3, không thêm test/skip/TODO. Không có nguyên nhân hoặc bẫy mới đã chứng minh để bổ sung `KNOWLEDGE.md`. Không đổi runtime, asset/ASSETS_SHA hay `tools/ai`; không push/deploy.

Từ gốc repo, đúng lệnh CI:

```sh
node --test --test-concurrency=1 tests/pages/rel1_headers.test.mjs
node --test --test-concurrency=1 tests/pages/rel2_release_blockers.test.mjs
```

| Tệp | Trước thay đổi, đạt/hỏng/skip | Sau lập báo cáo, nguồn chạy/test không đổi | Exit |
| --- | --- | --- | --- |
| `tests/pages/rel1_headers.test.mjs` | 4 / 0 / 1 | 4 / 0 / 1 | 0 |
| `tests/pages/rel2_release_blockers.test.mjs` | 18 / 0 / 0 | 18 / 0 / 0 | 0 |

Cột sau dùng kết quả lần chạy riêng trên cùng mã không đổi, không tuyên bố đã chạy lặp hai lệnh CI. `source-parity.json` xác nhận SHA-256 của cả bảy tệp được ghi nhận (bốn tệp NXKc, hai test CI, builder) không đổi sau commit báo cáo. Log nguyên vẹn và exit: `before-rel1.tap`, `before-rel1.exit`, `before-rel2.tap`, `before-rel2.exit`. Không sửa khu vực dịch vụ nên không chạy test dịch vụ; không chạy toàn bộ suite.

## Hậu kiểm

Trên commit báo cáo `5507210`, chạy kiểm mặc định của primer sau khi hai lượt CI riêng đã kết thúc:

```sh
node /work/attach/primer/accept_check.mjs --tag CIFIX32 --out /work/evidence/cifix32/accept-check.json
```

Exit 0, `ACCEPT_SUMMARY ok=1 status=GO fails=-`; cây sạch, 0 test thêm skip/TODO. Checker gọi `node /work/attach/primer/test_select.mjs --base fd5529951c2b56c0fe1771a95383f2b1f6d6b814 --run`, chỉ chọn 20/1.412 tệp phụ thuộc báo cáo (`full=no`). Footer nguyên văn:

```text
TEST_SELECT pass=280 fail=5 files=20 ms=537303 skip=11
```

REL2 có chạy lại trong nhóm Pages của selector và không thuộc danh sách tệp hỏng. Năm failure thuộc `tests/qa/nx153_telemetry.test.mjs`; checker tự chạy lại chính tệp đó trên base `fd552995` và cũng hỏng. Phân loại theo tệp: new=0, preexisting=1, unknown=0; không tuyên bố đã đối chiếu từng tên assertion. Không sửa lỗi ngoài phạm vi. 11 skip là của lượt selector, tách biệt ENV skip REL1 đã nêu. `accept-check.json` giữ số đếm, phân loại, đuôi output và footer; `accept-check.log`/`.exit` giữ kết quả kiểm chốt.

Cảnh báo `report_only_go` đã được soát: mục 1 nhiệm vụ yêu cầu không đụng tệp đã xanh, và cả hai tệp đã xanh trên base hiện tại; không có bản vá runtime cần thực hiện. Sau bổ sung kết quả hậu kiểm vào báo cáo, commit tiếp rồi chạy `node /work/attach/primer/accept_check.mjs --tag CIFIX32 --no-tests --out /work/evidence/cifix32/final-check.json` để kiểm trạng thái commit/cấu trúc cuối. Lượt tĩnh này không thay thế lượt kiểm mặc định có chạy test ở trên. `git diff fd5529951c2b56c0fe1771a95383f2b1f6d6b814 HEAD --check` đạt; bằng chứng còn có `progress.md`, `identity-before.json`, `source-parity.json`, hai log CI lịch sử và tư liệu NXKc nguyên bản.

STATUS: GO
