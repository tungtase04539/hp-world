# CIFIX56 — NX154 vòng 2: đã xanh trên base được ghim

`tests/v2/nx154_front_catalog.test.mjs` **đã xanh trên `be5f896f9ee5cf00964420a546dec443cf0b267e`**. Cây làm việc sạch khi bắt đầu, nhánh `mac/CIFIX56`; Node `v24.22.2`, macOS arm64. Chạy đúng lệnh CI trước mọi sửa đổi: **18 đạt / 0 hỏng / 0 skip / 0 hủy**, exit **0**, thời gian **4299,894583 ms**. Theo mục 1 của nhiệm vụ, không sửa mã hoặc test đã xanh.

Bằng chứng của lượt này nằm tại `/Users/macstudio/hp-world-work/jobs-out/CIFIX56/` (E). Chỉ dùng SHA base được ghim ở trên; không dùng ref noibo cục bộ làm base/diff target. Không chạy cả suite.

## Tư liệu và nguyên nhân

Đã đọc `CLAUDE.md`, các mục kiểm thử/nhật ký liên quan trong `KNOWLEDGE.md`, `docs/CIFIX38_REPORT.md`, và các tư liệu nhiệm vụ: `orig_spec.md`, `failures.txt`, `ids.txt`, `culprit_log.txt`, phần production/test trong `culprit.diff`, cùng `logs/tests_v2_nx154_front_catalog.test.mjs.log` dưới MAC_ATTACH `CIFIX56-in/`.

NYFc TASK 1 yêu cầu đọc `shop_world.json` qua cache promise hiện có rồi dùng collection trả về từ `composeShopWorldTables`, giữ input thô bất biến. TASK 2 yêu cầu đường bình thường content → solo → registry có **120 core fronts + 150 sạp**, không reset tài khoản; TASK 3/4 giữ replay, wallet/receipt, lỗi cache, timeout/abort và disposal. Patch production của NYFc trong `culprit.diff` chỉ thêm import composer, marker `shop-world/1`, fetch overlay và compose trước validation/freezing. Các bước đó vẫn có tại `js/v2/integration/ports.js:5`, `:14`, `:66`–`:67`.

Hai vấn đề đã được sửa trước base hiện tại:

- Save cũ không nhập lô mới: commit `f05a5eaa7628a27cbed7e39dd58336e4b05bd898` đã thêm reconciliation ở `js/v2/solo/shop4.js:21`–`:28`. Nó thêm lô còn thiếu, giữ ownership/runtime/retired rows; không reset store/wallet.
- Fixture phụ thuộc Git lịch sử: commit CIFIX38 `48204c56129869514a3b31e3a888a81fd91327d8` đã thay loader lịch sử bằng raw shops ghim SHA-256 `c296bf01ec43ca6c7bd176e88e9c6555775ab8c88d5663b74d0e9642f307c9f6`. Hiện `tests/v2/fixtures/pre_overlay_shop_catalog.mjs:8`–`:21` xác nhận input và 150 sạp qua cache thật; `tests/v2/nx154_front_catalog.test.mjs:339` dùng fixture này. Không lặp lại bản sửa CIFIX38.

Log CI đính kèm của CIFIX56 là **1 đạt / 1 hỏng / 0 skip**: ca đầu đạt rồi process nhận **SIGKILL** khoảng **10,96 s**, không có assertion nghiệp vụ thất bại được in ra. CIFIX38 đã ghi rõ không chứng minh được nguyên nhân tín hiệu này. Lượt Mac hiện tại đi hết cả authority/PGlite và saved-state, không gặp SIGKILL. Không có bằng chứng để kết luận OOM, timeout hay một thay đổi cụ thể đã chữa SIGKILL; kết quả xanh trên Mac không giải thích ngược lần hỏng trong container Linux.

## Thay đổi và giới hạn regression

- `docs/CIFIX56_REPORT.md:1`: kết quả tái hiện, đối chiếu NYFc/CIFIX38, kiểm thử và giới hạn bằng chứng.
- `KNOWLEDGE.md`, đầu mục 10: ghi kết quả đã xanh và phân biệt SIGKILL lịch sử với hai lỗi đã sửa.
- Không đổi mã chạy, fixture, dữ liệu, asset/ASSETS_SHA, tools/ai hoặc bất kỳ test nào. Không đổi kỳ vọng/ngưỡng, không thêm skip/TODO. Ngoại lệ “test sai” không được dùng; không có giá trị kỳ vọng cũ → mới.

Yêu cầu chung “regression mới hỏng trên base” không có lỗi đang tái hiện để áp dụng sau nhánh **đã xanh ⇒ không đụng** của mục 1. Không thêm test giả đỏ, không gây lỗi vào base rồi gọi đó là base-red. Các test hiện hữu đã kiểm đúng hành vi được giao; không tuyên bố có regression mới fails-on-base.

## Kiểm thử

Mọi lệnh chạy từ gốc worktree, có timeout bên ngoài; stdout/stderr giữ trong E.

| Lệnh | Trước mọi thay đổi (đạt/hỏng/skip) | Sau công việc | Bằng chứng |
| --- | --- | --- | --- |
| `timeout 180s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx154_front_catalog.test.mjs` | **18/0/0**, exit 0, 0 hủy | **18/0/0**, exit 0, 0 hủy; thêm `OUT=E NX154_EVIDENCE_TAG=final` chỉ để ghi JSON | `before.tap`, `final.tap`, `final.exit` |
| `timeout 180s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nyfcfu_saved_state.test.mjs` | **6/0/0**, exit 0, 0 hủy | Mã/test giữ nguyên | `saved-state.tap` |

NX154 kiểm đủ catalog 270 hàng, full ID/field parity với server, real-road claims, offer sinh bởi queue thật, accept/replay/reload giữ ví và receipt, input/result bất biến, cached failure, timeout/abort và các cổng lifecycle. Lượt cuối mất **4534,670791 ms**. `final-evidence.json` ghi save từ 150 → 270 hàng catalog, đủ 120 mặt tiền available, 271 hàng saved state gồm xe đẩy runtime; sạp và xe đẩy đã sở hữu giữ nguyên, wallet/receipts/replays đều không đổi, claim mặt tiền thành công. `verification-summary.json` giữ số thô và các checks.

Sáu ca NYFcFU kiểm save trước overlay, unknown fields, reload byte-idempotent, lô đã gỡ, saved metadata thắng catalog, command trước polling và rollback khi từ chối. Các ca này đều đạt trên base được giao; không chạy lại vì chỉ bổ sung tài liệu, mã/test không thay đổi.

## Selector và đối chứng base/env

Chạy đúng primer được chỉ định, với base SHA ghim và deadline hữu hạn:

```sh
timeout 180s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base be5f896f9ee5cf00964420a546dec443cf0b267e --json --no-cache
TMPDIR=/Users/macstudio/hp-world-work/jobs-out/CIFIX56/tmp timeout 1800s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base be5f896f9ee5cf00964420a546dec443cf0b267e --run --no-cache --test-timeout 120000
```

Chọn **27/1573 tệp, full=false**, do đúng hai tệp tài liệu thay đổi; không chạy full suite. Selector exit **1**, hoàn tất cả bốn nhóm. Literal trong `selector-run.log`, `TEST_SELECT.txt`:

```text
TEST_SELECT pass=467 fail=5 files=27 ms=540376 skip=1
```

Tệp NX154 được chạy riêng theo lệnh bắt buộc ở trên; selector không chọn nó vì không sửa mã/test. Một skip thuộc bộ chọn có sẵn, không thuộc NX154/NYFcFU và không được thêm bởi việc này.

Đối chứng đúng bốn tệp đỏ, không mở rộng suite: `timeout 1200s python3 /Users/macstudio/hp-world-work/jobs-out/CIFIX56/run_base_comparisons.py` tạm phục hồi `KNOWLEDGE.md` từ **chính base ghim**, cất báo cáo mới vào E, xác nhận `git status --porcelain` và diff so với base đều rỗng, rồi chạy từng tệp. `finally` phục hồi đúng byte hai tài liệu candidate; `base-comparisons.json` ghi `restored=true` và các hash. Không chuyển nhánh, dựng tổ tiên hoặc dùng noibo cục bộ.

Các lệnh con, từ gốc worktree:

```sh
timeout 600s node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=120000 --test-reporter=tap tests/v2/g16a_ingestion.test.mjs
timeout 600s node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=120000 --test-reporter=tap tests/v2/nx46_so_release_metadata.test.mjs
timeout 150s python3 /Users/macstudio/hp-world-work/jobs-out/CIFIX56/run_i1e_owned.py base
timeout 600s node --test --test-timeout=120000 --test-reporter=tap tests/pages/build_pages.test.mjs
```

File JSON giữ argv đầy đủ. Helper I1e chạy nguyên `node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=120000 --test-reporter=tap tests/v2/i1e_activation.test.mjs`, không hook/mock/sửa module. Sau khi lỗi `/proc` đã được ghi và assertion cuối đã kết thúc, helper chỉ dọn fixture tách rời của chính lượt chạy để runner thoát, giữ nguyên lỗi và exit 1. Lượt selector và candidate riêng cũng đã dọn đúng hai PID fixture sau lỗi; trước từng signal đều kiểm tra ancestry, start time và cwd trong worktree/E. Bằng chứng: `owned-processes.jsonl`, `cleanup.jsonl`, `i1e-base.json`; không dùng kill theo tên, port hoặc SHA.

| Tệp | Candidate (đạt/hỏng/skip) | Base sạch (đạt/hỏng/skip) | Phân loại và bằng chứng |
| --- | --- | --- | --- |
| `tests/v2/g16a_ingestion.test.mjs` | **2/1/0**, exit 1 | **2/1/0**, exit 1 | **base/env**: cùng assertion `content/v2/so16/art.json`, expected true / actual false; `g16a-{candidate,base}.tap` |
| `tests/v2/nx46_so_release_metadata.test.mjs` | **6/1/0**, exit 1 | **6/1/0**, exit 1 | **base/env**: cùng `current output: content/v2/so16/art.json`, expected true / actual false; `nx46-{candidate,base}.tap` |
| `tests/v2/i1e_activation.test.mjs` | **10/1/0**, exit 1 | **10/1/0**, exit 1 | **base/env**: cùng ca detached grandchild, `uncaughtException`, `ENOENT: ... scandir '/proc'`; `i1e-{candidate,base}.tap` |
| `tests/pages/build_pages.test.mjs` | **32/2/0** trong selector | **32/2/0**, exit 1 | **base/env**: cùng hai ca kế hoạch HEAD và dry-run với stub; cùng 1547 source-context findings, dry-run expected exit 2 / actual 1; `selector-run.log`, `pages-base.tap`, `pages-comparison.json` |

`failure-comparison.json` xác nhận ba tệp v2 trùng totals, tên, location, failureType, error/code và expected/actual khi có. `pages-comparison.json` đối chiếu đủ trạng thái 34 ca của tệp Pages trong nhóm selector với base và toàn bộ tập source-context findings. Không khẳng định timestamp, PID hoặc số dòng cảnh báo async giống byte. Các lỗi này có sẵn trên base, không sửa trong CIFIX56; lỗi SIGKILL lịch sử của NX154 không được gán nhãn base/env từ những đối chứng khác này.

## Phạm vi và bàn giao

`unchanged-code.json` đối chiếu byte và SHA-256 với base cho 12 tệp: hai test catalog/save, fixture chung, ports/solo/shop adapter, composer, raw shops/overlay và ba module authority. Tất cả giống base. Chỉ commit `KNOWLEDGE.md` và báo cáo này; `git diff --check` đạt. Hai bản báo cáo `docs/CIFIX56_REPORT.md` và `E/CIFIX56_REPORT.md` có cùng nội dung, dòng cuối đúng trạng thái bên dưới.

Không cài phụ thuộc, tải mạng, tạo tác tử con, sửa asset/ASSETS_SHA hoặc tools/ai, push, deploy hay restart server. Các kiểm tra Pages dùng dry-run/stub có sẵn, không dùng tài khoản Cloudflare. GO cho nhánh **đã xanh trên base hiện tại** của nhiệm vụ; không tuyên bố đã sửa hoặc xác minh nguyên nhân SIGKILL Linux, không chứng nhận đồ họa/perf. CI Linux sau merge vẫn là nơi kiểm lại tín hiệu lịch sử đó.

STATUS: GO
