# CIFIX25 — NX20 nhận nhầm regex giờ của NX117 là đầu vào host

Snapshot bắt đầu: `204c6fbc4ff3834d9b9aeb1a89b39dd82a0c00c6`, cây sạch, Node `v24.21.0`. Tái hiện trên snapshot hiện tại bằng đúng lệnh CI; NX20 **25 đạt / 1 hỏng / 0 skip**, exit 1, cùng assertion `no new E10 misses` và cùng đường dẫn NX117 như nhật ký CI. Không có tệp được giao nào đã xanh trước khi sửa. Nguồn xác định thay đổi NXXe là `/work/attach/CIFIX25-in/culprit.diff` và `orig_spec.md`; không tìm hoặc dựng lại tổ tiên noibo.

## Nguyên nhân gốc và bản sửa

NXXe thêm assertion ở dòng 152 của `tests/v2/nx117_talk_lifecycle.test.mjs`:

```js
assert.match(news.querySelector('p').textContent,/^\d\d:\d\d$/);
```

Census E10 đọc source thô, không phân tích cú pháp JavaScript. Rule host-path tại `tests/e10_hermetic_census.test.mjs:12` nhận `[A-Za-z]:` tiếp theo là backslash hoặc slash. Vì vậy chữ `d`, dấu `:` và backslash kế tiếp trong regex trên tạo hit `d:\`, dù assertion chỉ đọc chuỗi đồng hồ trong DOM và không đọc đường dẫn host nào. `source-hits-before.json` lưu đúng dòng và đoạn khớp này.

NX20 gọi census thật rồi yêu cầu không có miss mới tại `tests/nx20_hermetic_inputs.test.mjs:46`. NXXe đưa thêm NX117 vào danh sách miss, làm NX20 trượt. Sau sửa, danh sách chỉ còn `tests/npc5/nk1b.test.mjs: host path`, vốn có trên snapshot ban đầu và đã được NX20 liệt kê trong `BASE_MISSING` tại dòng 18. Lỗi nền này giữ nguyên, ngoài phạm vi CIFIX25.

Bản sửa ở `tests/v2/nx117_talk_lifecycle.test.mjs:152`: viết rõ digit ASCII bằng `/^[0-9]{2}:[0-9]{2}$/` và chú thích nguyên nhân. Đây là sửa biểu diễn regex của test gây hồi quy, giữ toàn bộ assertion và tập chuỗi được nhận; không có lỗi runtime NPC được bằng chứng chỉ ra để sửa. Thêm bài học vào `KNOWLEDGE.md:2360` và phần E10 tại `KNOWLEDGE.md:11538` trong cùng commit.

## Test nào đổi, bằng chứng giữ đúng hợp đồng

Chỉ đổi cách viết regex của test `NX117 same-NPC Next keeps the cached news row and a lower level clears it`. Mọi kỳ vọng cũ, lời gọi `assert.match`, kiểm identity của hàng tin, số hàng và hạ cấp quan hệ đều giữ nguyên. NX20, E10, allowlist và env gate giữ nguyên byte.

Đối chiếu toàn tệp xác nhận **113 assertion trước → 113 assertion sau**, chỉ có thay đổi regex tương đương và một dòng chú thích (`assertion-preservation.json`). SHA-256 của NX20, E10, `js/npc80/index.js`, `talk_ui.js`, `street_news.js` đều trùng snapshot gốc (`unchanged-contracts.json`).

Đặc tả gốc NXXe A2 cho phép “Optional localized start clock uses shared game time, not a real-hour approximation”; A3 yêu cầu “Insert/update/remove ONE news text row while open. Cache occurrence/day/level/text, retain Next/Gift/Close nodes and current keyboard focus”; A4 yêu cầu “unchanged frames retain controls/focus”. Viết lại regex không thay đổi đồng hồ, vòng đời hàng tin hay các kiểm tra này. Tính năng tin phố vẫn theo scheduler G15 và mức Quen từ 60 điểm.

Giá trị cũ → mới: **không có giá trị kỳ vọng nào đổi**. Trong JavaScript, không có flags, `\d` và `[0-9]` cùng nhận đúng mười chữ số ASCII; hai digit liên tiếp tương đương `{2}`. Anchor `^`, `$` và dấu `:` giữ nguyên. Đây không phải đổi test để hợp thức hóa hành vi mới hoặc nới ngưỡng.

Đối chứng ngoài repo bằng `node /work/evidence/cifix25/hhmm_equivalence.mjs`: **337.752 phép so sánh / 0 khác biệt**, exit 0. Gồm đủ 10.000 chuỗi hai-digit/hai-digit (kể cả `99:99`, đúng như regex cũ), mọi code unit BMP tại từng vị trí trong `12:34`, chuỗi sai độ dài, prefix/suffix, khoảng trắng, dấu kết dòng và Unicode. Chứng minh ngôn ngữ regex ở trên bao phủ cả các chuỗi ngoài mẫu đối chứng. Script và kết quả có trong `hhmm_equivalence.mjs`, `hhmm-equivalence.json`.

## Lệnh và kết quả

Chạy từ gốc repo. Bản gốc và bản sửa dùng cùng môi trường, cùng preload và assertion; nhật ký đầy đủ lưu trong `/work/evidence/cifix25/`.

| Lệnh | Trước: đạt / hỏng / skip (exit) | Sau: đạt / hỏng / skip (exit) | Nhật ký |
|---|---|---|---|
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nx20_hermetic_inputs.test.mjs` | 25 / 1 / 0 (1) | **26 / 0 / 0 (0)** | `before-nx20.tap`, `after-nx20.tap` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx117_rules.test.mjs tests/v2/nx117_street_news.test.mjs tests/v2/nx117_talk_lifecycle.test.mjs` | 77 / 0 / 0 (0) | **77 / 0 / 0 (0)** | `before-nx117.tap`, `after-nx117.tap` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/e10_hermetic_census.test.mjs` | 2 / 1 / 0 (1); miss NK1b + NX117 | 2 / 1 / 0 (1); chỉ còn miss NK1b có sẵn | `before-e10.tap`, `after-e10.tap` |

77 test NX117 bao gồm real caller `npc80/index.js`, frame bus thật, các mức 59/60/cao hơn, ngày kế tiếp, sync NaN, tài khoản cũ, listener/focus và tiêu đề text an toàn. Source hit NX117 giảm từ 1 xuống 0, lưu `source-hits-before.json`, `source-hits-after.json`.

Lệnh selector:

```sh
node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --json --no-cache
timeout 1200s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run
```

Selector chọn **34/1.398 tệp, full=no**. JSON ở `selection.json`; lượt chạy exit 1, toàn bộ log ở `selected.txt`, tóm tắt tên lỗi/skip ở `selected-summary.txt`. Dòng kết quả nguyên văn:

```text
TEST_SELECT pass=385 fail=6 files=34 ms=628247 skip=20
```

Cả sáu ca hỏng đều có sẵn trên dispatch root `204c6fb`: một E10/NK1b và năm NX153 do thiếu Git object lịch sử `63f855fcbf65622f42e717c4e9eb816a7bc91f84`. Dựng worktree tạm đúng snapshot đầu lượt để chạy lại **chỉ hai tệp hỏng**, không dựng tổ tiên noibo và không bổ sung object lịch sử. Lệnh E10 như bảng trên, kết quả 2 đạt / 1 hỏng / 0 skip (exit 1). Lệnh `node --test --test-concurrency=1 tests/qa/nx153_telemetry.test.mjs` đạt 12 / hỏng 5 / skip 0 (exit 1). Log `baseline-e10.tap`, `baseline-nx153.tap`; `failure-comparison.json` đối chiếu đúng sáu tên và xác nhận **0 lỗi mới**. Worktree tạm đã gỡ.

20 skip của selector có sẵn: R0_OV/R0_ATTACH không đặt (2), thiếu storage Git của Pages/REL1 (4), thiếu python+Pillow (8), ca native macOS không chạy trên Linux (6). NX20 và NX117 đều 0 skip. Không chạy toàn bộ suite; NX20 được chạy thêm trực tiếp theo yêu cầu vì selector không chọn nó. Không cài gói hay đổi lịch sử để chữa lỗi môi trường.

`git diff --check` đạt; scan brand của tệp test đổi có 0 hit (`brands.json`). Phạm vi commit mã `3948c1c`: một regex + chú thích, hai bài học trong KNOWLEDGE và báo cáo này; không thay runtime game, asset/pin, dependency hay tools/ai. Bằng chứng hash đầu vào ở `input-sha256.txt`; hash log/đối chứng ở `checks-manifest.json`.

Nghiệm thu đầy đủ sau commit bằng `node /work/attach/primer/accept_check.mjs --tag CIFIX25 --out /work/evidence/cifix25/accept.json` đạt exit 0: **`ACCEPT_SUMMARY ok=1 status=GO fails=-`**, `new=0`, `preexisting=2`, `todo_skip=0`, `uncommitted=0`. Công cụ chạy lại 34 tệp (385 đạt / 6 hỏng có sẵn) và tự xác minh hai tệp hỏng trên base; chỉ cảnh báo `tests_preexisting`. Nhật ký/kết quả ở `accept.txt`, `accept.json`. Commit cuối chỉ ghi kết quả này vào báo cáo; kiểm tĩnh sau commit bằng `node /work/attach/primer/accept_check.mjs --tag CIFIX25 --no-tests --out /work/evidence/cifix25/accept-final.json`, không lặp lại lượt test đã xác minh. Kết luận GO áp dụng hồi quy CIFIX25; các lỗi nền đã được chứng minh, giữ nguyên ngoài phạm vi.

STATUS: GO
