# CIFIX130 — kiểm tra lại hồi quy thời gian lát AI

Base ghim: `134c5f737c3701e2cfba56fd866f409baf3be1c5`; nhánh: `mac/CIFIX130`.
Evidence (E): `/Users/macstudio/hp-world-work/jobs-out/CIFIX130`.
Máy: macOS arm64, Node v24.22.2 của Mac lane; không cài gói hoặc fetch.

Kết luận hiện tại: lỗi CI Linux chưa được tái hiện hoặc sửa. Hai lượt đúng lệnh trên Mac đều đạt 11/11; không dùng kết quả đó để tuyên bố CIFIX130 đã sửa hồi quy vòng 2.

## Tái hiện và giới hạn kết luận

Đã đọc `CLAUDE.md`, phần ENTRY1/CIFIX123 và AI J13b/E9b trong `KNOWLEDGE.md`, `docs/CIFIX123_REPORT.md`, đặc tả ENTRY1, `failures.txt`, `ids.txt`, `culprit.diff`, `culprit_log.txt` qua MAC_ATTACH.

Đúng lệnh CI chạy trước mọi thay đổi tracked khi HEAD là base ghim:

```text
timeout 900s env TMPDIR=/Users/macstudio/hp-world-work/tmp/CIFIX130 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/j13b_ai.test.mjs
```

Kết quả: **đã xanh trên 134c5f737c3701e2cfba56fd866f409baf3be1c5**: 11 pass / 0 fail / 0 skip / 0 cancelled / 0 TODO; 9.149,484 ms. Ca thời gian đạt ở attempt 0, 20 search, 232 slice, wall p95 3,002125 ms / max 3,056042 ms. Log nguyên văn: `E/before_j13b_ai.log`; số liệu: `E/evidence_summary.json`.

Log Linux đính kèm là 10 pass / 1 fail / 0 skip, lỗi duy nhất `20 L3 middlegame searches: slice p95 <=8ms and max <=16ms`: ba max lần lượt 34,912103 / 27,030630 / 31,929976 ms. Không coi lỗi này là chập chờn hoặc base/env chỉ vì Mac xanh. CIFIX123 cũng đã ghi Mac xanh 11/11, nhưng CI Linux vòng 2 vẫn đỏ; lượt hiện tại chưa chứng minh lỗi đó đã được sửa.

## Điều tra nguyên nhân

Đặc tả ENTRY1 §1 yêu cầu `ENTRY_V2_DEFAULT=false`, opt-in build và giữ flow legacy; §4/5 thay đổi entry/boot/audio/appearance. `culprit.diff` không thay đổi engine, luật, test AI hoặc loader.

Đối chiếu Git trước merge `bd85b535^1`, tại `bd85b535`, base ghim và worktree: cả bảy tệp sau đều cùng SHA-256 ở bốn phía:

- `js/act3d/chess-ai.js`
- `js/shared/chess_rules.js`
- `tests/j13b_ai.test.mjs`
- `tests/fixtures/j13b_positions.mjs`
- `tests/fixtures/nx107/cpu-clock.mjs`
- `tests/net/register.mjs`
- `tests/net/loader.mjs`

Chi tiết hash và script tái lập: `E/evidence_summary.json`, `E/capture_evidence.py`. Engine chỉ import luật thuần; luật không có import. Hai fixture và helper thống kê không nạp entry. Các diff Git của bảy tệp qua merge, và engine/test từ merge tới base, đều rỗng.

`js/act3d/chess-ai.js:111` đặt ngân sách slice mặc định 3 ms; `:239`–`:246` dùng đồng hồ wall và ghi thời gian slice thật. Log CI chỉ có duration, chưa có trace phân biệt đoạn generator, GC, CPU quota hay OS dừng luồng. Bằng chứng hiện có không xác định được nguyên nhân gốc hoặc một hunk ENTRY1 gây lỗi này. Không thay đổi engine dựa trên suy đoán.

Đã phân tích đủ raw log, không chỉ `failures.txt`: cả ba attempt Linux đều hoàn tất 20 search ở depth 4, mỗi attempt 434.794 node; tương ứng 17 / 12 / 12 slice vượt 16 ms. So với lượt Mac trước sửa, cả 60 hàng đều khớp index/FEN/depth/nodes/move/timeCap/nodeCap/failed/cancelled. Vị trí outlier thay đổi giữa các attempt. `E/ci_metrics_summary.json` giữ mọi outlier; `E/ci_mac_search_comparison.json` ghi đủ 60 phép đối chiếu. Đây là bằng chứng search không mất workload; chưa phải bằng chứng về nguyên nhân wall spike.

Hai probe chỉ đọc `timeout 30s docker image inspect hp-box:3 --format '{{.Id}} {{.Os}} {{.Architecture}}'` và cùng lệnh với `node:24` đều trả `No such image`. Không fetch image hay khởi động container/server. Chưa có replay trong đúng môi trường CI Linux của attachment.

## Thay đổi và kiểm thử

- `KNOWLEDGE.md:1`: ghi bẫy Mac xanh không chứng minh đã sửa lỗi Linux và kết quả đối chiếu hash.
- `docs/CIFIX130_REPORT.md:1`: ghi bằng chứng cùng giới hạn của việc tái hiện.

Theo mục 1 của task, giữ nguyên test đã xanh. Không đổi runtime, test cũ, clock, số attempt, kỳ vọng hoặc ngưỡng. Không có sửa mã để nhận kết quả trước/sau thành RED→GREEN. Chưa có regression mới fails-on-base: base hiện tại chạy xanh và chưa có lỗi runtime được tái hiện để làm oracle mới. Đây là yêu cầu chưa hoàn tất, không gọi một fault injection hoặc một test vốn xanh là fails-on-base.

| Gate | Trước | Sau kiểm tra | Log |
| --- | --- | --- | --- |
| Đúng lệnh CI `tests/j13b_ai.test.mjs` | 11/0/0 | 11/0/0 | `before_j13b_ai.log`, `after_j13b_ai.log` |
| `tests/e9_ai_timing.test.mjs` + `tests/fixtures/nx107/cpu-clock.test.mjs`, plain | không sửa source | 6/0/0 | `area_plain.log` |
| Cùng hai tệp, preload register | không sửa source | 6/0/0 | `area_preload.log` |

Các ô đếm là pass/fail/skip, đều 0 cancelled và 0 TODO. Lượt CI sau đạt attempt 0, 237 slice, p95 3,002334 / max 3,016583 ms, tổng 8.986,248 ms; engine/test cùng byte với trước. Không cộng hai lượt Mac thành một lần RED→GREEN.

Lệnh test đã chạy ngoài selector:

```text
timeout 900s env TMPDIR=/Users/macstudio/hp-world-work/tmp/CIFIX130 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/j13b_ai.test.mjs
timeout 300s env TMPDIR=/Users/macstudio/hp-world-work/tmp/CIFIX130 node --test --test-concurrency=1 tests/e9_ai_timing.test.mjs tests/fixtures/nx107/cpu-clock.test.mjs
timeout 300s env TMPDIR=/Users/macstudio/hp-world-work/tmp/CIFIX130 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/e9_ai_timing.test.mjs tests/fixtures/nx107/cpu-clock.test.mjs
```

Lệnh thứ nhất chạy hai lần, trước và sau phần ghi nhận; mỗi lần exit 0. Hai lệnh còn lại exit 0, kiểm scheduler giữ deadline/node cap/cancellation và helper giữ mọi sample, từ chối sample rỗng/NaN, không lấy CPU toàn process thay CPU thread. Không thêm browser gate riêng.

## Selector

```text
timeout 6600s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 134c5f737c3701e2cfba56fd866f409baf3be1c5 --run --test-timeout 600000
TEST_SELECT_INFO base=134c5f737c3701e2cfba56fd866f409baf3be1c5 changed=2 selected=66/2023 full=no graph_ms=681 parsed=5725 reparsed=0
TEST_SELECT_WAIT 2 slot=3/6
TEST_SELECT pass=873 fail=41 files=65 ms=496826 skip=8
```

Exit 1, đã hoàn tất. Không chạy full suite. Chọn 66 tệp, chạy 65 sau quarantine Darwin nguyên trạng của `tests/fix2fu_watchdog.test.mjs`; dòng `TEST_SELECT_DARWIN_SKIP` là base/env theo lane, CI Linux chạy lại. Script `E/run_selector.py` lưu nguyên stdout/stderr ở `E/test_select.log`, metadata ở `E/selector_result.json`; timeout ngoài 6.900 giây, timeout selector 6.600 giây, không dừng vì chờ slot.

| Nhóm | Pass | Fail | Skip |
| --- | ---: | ---: | ---: |
| root + net | 129 | 0 | 1 |
| v2 | 110 | 40 | 0 |
| pages + wave7 + mapdata | 237 | 1 | 0 |
| other | 369 | 0 | 7 |
| server | 28 | 0 | 0 |
| Tổng | 873 | 41 | 8 |

Tất cả 0 cancelled / 0 TODO. Selector chạy browser regression có sẵn `tests/e9_xq_labels.test.mjs` ở chế độ headless, kiểm font raster và đạt. Không thêm browser gate, đổi skip hay tuyên bố GPU thật.

**Đủ 41 lỗi có đối chứng base/env**, không phải lý do riêng cho NO-GO của deliverable. Tạo checkout detached riêng `E/base-134c5f737`, xác nhận HEAD đúng base ghim, không commit ở đó, chỉ liên kết dependency có sẵn. Lệnh đối chứng chạy tuần tự theo từng nhóm từ checkout base, cùng TMPDIR và guard dọn child như selector:

```text
timeout 1800s node --test --test-concurrency=1 tests/v2/g3a_isolation.test.mjs tests/v2/g3c_isolation.test.mjs tests/v2/g4d_isolation.test.mjs tests/v2/i1e_activation.test.mjs
timeout 1500s node --test --test-concurrency=1 tests/v2/nx21_port_isolation.test.mjs
timeout 600s node --test --test-concurrency=1 '--test-name-pattern=^kế hoạch dựng từ HEAD: không lỗi' tests/pages/build_pages.test.mjs
```

| Tệp lỗi trong selector | Fail | Đối chứng và nguyên nhân hiện có |
| --- | ---: | --- |
| `tests/v2/g3a_isolation.test.mjs` | 2 | `base_v2.log` + `base_nx21.log`: cùng `NX21_UNKNOWN_EDGE` ở dynamic import `js/lm/index.js @9343`; một lượt được import bởi NX21 |
| `tests/v2/g3c_isolation.test.mjs` | 2 | như G3a, cùng witness và vị trí |
| `tests/v2/g4d_isolation.test.mjs` | 1 | `base_v2.log`: cùng danh sách 25 food-module incoming edges trong actual, expected `[]` |
| `tests/v2/i1e_activation.test.mjs` | 1 | `base_v2.log`: cùng `ENOENT scandir '/proc'` |
| `tests/v2/nx21_port_isolation.test.mjs` | 34 | `base_nx21.log`: consumer/mutation bị witness unknown-edge che; source export cùng thiếu `tools/js/mapdata.js`; proof matrix cùng thiếu hàng `no-git-source-export`; gồm một lỗi parent của các subtest |
| `tests/pages/build_pages.test.mjs` | 1 | `base_build_pages.log`: cùng assertion tại dòng 263, `D_portrait_man_ga.webp` actual 10.650 byte, expected 42.648 byte |

Ba lượt base lần lượt 17 pass / 4 fail, 11 pass / 36 fail và 0 pass / 1 fail; đều 0 skip/cancel/TODO. `E/selector_summary.json` ghi từng tệp:dòng, title và primary error. `E/summarize_selector.py` đối chiếu khớp 40 signature leaf; kiểm riêng parent NX21 có mặt ở cả hai log và tổng fail 41 ở cả hai phía. Không đổi test hoặc source của các khu vực đó.

Fixture I1e có thể thoát ở lỗi `/proc` trước khi dọn hai child detached trên Mac. `E/owned_child_guard.cjs` chỉ ghi PID tại chính lần spawn, và ở `uncaughtExceptionMonitor` dọn từ lá lên trước khi cha thoát. Trước mỗi signal kiểm live ancestry đến supervisor riêng, PID/start time và cwd trong worktree/E; không bắt lỗi, sửa assertion hoặc đổi exit code. Hai lượt selector/base vẫn đỏ đúng `/proc`. `E/owned_cleanup.jsonl` giữ audit trước signal của bốn PID đã tự tạo và cả hai receipt `remaining:[]`; không signal tiến trình của job khác.

Gate bổ sung `timeout 120s node tools/ci_brand_grep.mjs` exit 0: 0 hits / 77 allowed / 0 stale, content 0 hits / 64 files. `git diff --check` đạt.

Lệnh `timeout 6600s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 134c5f737c3701e2cfba56fd866f409baf3be1c5 --json` sau khi chốt nội dung xác nhận cùng hai tệp đổi và đúng tập 66 tệp đã chạy (`E/final_selection.json`). `E/final_audit.json` xác nhận không còn PID đã ghi nhận tại spawn, đủ 41 lỗi đối chứng và hai bản báo cáo giống nhau. Đã xóa đúng checkout base và thư mục temp riêng dưới `/Users/macstudio/hp-world-work/tmp/CIFIX130`; log và hash còn trong E.

## Test oracles updated

Không có.

## Incidental

Không có. Không đổi asset/ASSETS_SHA, `tools/ai`, checker hoặc manifest. Không full suite, push, deploy, release, network fetch hay child agent. Không đo hoặc tuyên bố hiệu năng GPU.

STATUS: NO-GO: chưa xác định và sửa lỗi wall-slice CI Linux; chưa có regression mới fails-on-base
