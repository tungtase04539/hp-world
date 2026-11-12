# CIFIX58 — NX257 đã xanh trên base Mac được ghim

`server/test/nx257_worker_lifecycle.test.js` **đã xanh trên `04f5a2edfb7c179face33a9d4c338b34b130400e`**: đúng lệnh CI trước mọi sửa đổi đạt **13/0/0** (đạt/hỏng/skip), exit **0**, không hủy/TODO. Theo mục 1 của nhiệm vụ, giữ nguyên mã và test đã xanh. Đây là kết quả trên Mac; không tuyên bố đã chữa lỗi nạp native trong container Linux.

Nhánh làm việc: `mac/CIFIX58`, cây ban đầu sạch, HEAD ban đầu bằng base ghim. Node `v24.22.2`, `darwin`, `arm64`, ABI `137`. Bằng chứng: `/Users/macstudio/hp-world-work/jobs-out/CIFIX58/` (E). Mọi base/diff target dùng SHA ghim; không dùng ref noibo cục bộ. Không chạy cả suite.

## Tư liệu, nguyên nhân và hợp đồng NX257

Đã đọc `CLAUDE.md`, phần kiểm thử/nhật ký native liên quan trong `KNOWLEDGE.md`, và toàn bộ đầu vào nhiệm vụ qua MAC_ATTACH: `orig_spec.md`, `failures.txt`, `ids.txt`, `culprit_log.txt`, phần worker và native smoke trong `culprit.diff`, cùng `logs/server_test_nx257_worker_lifecycle.test.js.log`.

Log CI được cấp có **12 đạt/1 hỏng/0 skip**, exit 1. Cả 12 ca tiêm lỗi vòng đời worker/HTTP đều đạt. Ca thứ 13 tạo child native; child exit 1 vì `assert.ok(loadUws(), 'native uWS is required')` tại `server/test/nx257_worker_lifecycle.test.js:60`. `createTransport({kind:'uws', workers:2})` ở dòng 61 chưa được gọi. Vì vậy log xác nhận lỗi admission native, chưa cho thấy lỗi startup/abort/join trong mã worker và cũng không phải abort 134.

`server/src/net/transport.js:39` nạp dependency bằng `require`, lưu lỗi gốc vào `loadUws.error` tại dòng 46 và trả null nếu nạp thất bại. NX257 không sửa loader, worker_main, package hoặc lock; merge chỉ sửa worker lifecycle và thêm test/fixture/báo cáo. Test mới bắt buộc native nên phơi bày việc runner CI không nạp được uWS, trong khi `server/test/workers.test.js:18` có cơ chế skip native cũ. Không đổi cơ chế nào trong CIFIX58.

`source-identities.json` đối chiếu tám tệp với **cả base ghim và merge thủ phạm `875a4614dcdd02d83df372ba2596a2e1011c1874`**: workers, worker_main, transport, test NX257, fixture fake_worker, test workers cũ, package và lock. Tất cả giống byte. Không có bằng chứng rằng ai đã sửa hồi quy này sau merge; cách diễn đạt chính xác là **đã xanh trên base này ở Mac**.

Đặc tả gốc NX257 TASK 4 yêu cầu smoke native hai worker thật, HTTP/PING/shutdown và exit 0; A0 yêu cầu `loadUws()` từ checkout trả non-null, không skip/fallback khi không nạp được. Assertion dòng 60 đúng với yêu cầu đó. Không có căn cứ dùng ngoại lệ “test sai”, thay native bằng fake/ws, bỏ smoke hay nới kỳ vọng.

`native-admission.json` xác nhận Mac hiện tại nạp uWS thật (`App` là function, không có loader error), lock SHA-256 `938a8ec2efccbbc4cf0b82a9e1dadc1761c43119f146d91567381a2ae770eb34`. Smoke trong lượt CI Mac xác nhận hai worker, HTTP, PING/PONG, cùng promise cho double-close, hai worker đã join, còn 0 worker và 0 MessagePort. Không dựa fake fixture để chứng minh native thành công.

Các báo cáo CIFIX35/43/44 trước đây ghi vấn đề binary Linux ABI137 cần GLIBC_2.38 trong hộp 2.36. Đó là một khả năng phù hợp với triệu chứng, **không phải chẩn đoán trực tiếp của lần NX257 này**: log đính kèm không in `loadUws.error`, và công việc hiện chạy trên Mac. Muốn xác định lỗi native Linux cụ thể cần lỗi loader gốc từ chính runner đó; không suy ra ABI/glibc hay tuyên bố đã sửa Linux chỉ từ Mac xanh.

## Thay đổi, test và giới hạn regression

- `KNOWLEDGE.md`, dòng đầu mục 10: kết quả đã xanh, nguồn không đổi và bẫy suy luận Mac/Linux.
- `docs/CIFIX58_REPORT.md:1`: đối chiếu nguyên nhân, hợp đồng, kết quả và giới hạn bàn giao.
- Không đổi runtime, test, fixture, dependency, package/lock, CI, assets/ASSETS_SHA hoặc tools/ai. Không thay kỳ vọng/ngưỡng, không thêm skip/TODO; không có giá trị kỳ vọng cũ → mới.

Yêu cầu regression mới fails-on-base không có lỗi đang tái hiện để áp dụng sau nhánh **đã xanh ⇒ không đụng** của mục 1. Không thêm test giả đỏ hoặc tiêm lỗi vào base rồi gọi đó là hồi quy có thật. Chỉ chạy test hiện hữu và chẩn đoán ngoài repo; không tuyên bố đã cung cấp regression mới fails-on-base.

Mọi lệnh có deadline hữu hạn. Lệnh chính chạy từ thư mục `server`, giống CI, chỉ thêm wrapper timeout bên ngoài:

```sh
timeout 240 node --test --test-concurrency=1 test/nx257_worker_lifecycle.test.js
timeout 240 node --test --test-concurrency=1 test/workers.test.js
```

| Kiểm tra | Trước sửa | Sau công việc | Bằng chứng |
| --- | --- | --- | --- |
| Đúng lệnh CI NX257 | 13/0/0, exit 0; 0 hủy/TODO | 13/0/0, exit 0; 0 hủy/TODO | `before-nx257.tap`, `after-nx257.tap` |
| Workers cũ, default native path | 7/0/0, exit 0; 0 hủy/TODO | Mã/test giữ nguyên | `related-workers.tap` |
| Native admission + danh tính nguồn | Native thật; 8/8 tệp giống base và merge | 8/8 tệp vẫn giống base và merge | `native-admission.json`, `source-identities.json` |

`main-test-summary.json` giữ số liệu hai lượt NX257, smoke child và 17 snapshot `remaining` mỗi lượt: tất cả live worker/descriptor/timer/HTTP state đều bằng 0. Lượt đầu mất 366,539417 ms; lượt cuối 440,721 ms. Workers cũ mất 10.544,885584 ms. Không cộng các lượt chạy thành số test độc lập.

## Selector và đối chứng base/env

Chạy primer được chỉ định, với base ghim, `--no-cache` và deadline hữu hạn:

```sh
timeout 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 04f5a2edfb7c179face33a9d4c338b34b130400e --json --no-cache
python3 E/run_owned.py --label selector-run --seconds 1800 -- node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 04f5a2edfb7c179face33a9d4c338b34b130400e --run --no-cache --test-timeout 120000
```

`E` trong các lệnh rút gọn là đường dẫn bằng chứng đầy đủ ở đầu báo cáo. Kế hoạch `test-select-plan.json` chọn **31/1.616 tệp**, đúng hai tệp tài liệu thay đổi, **full=false**. Lượt chạy hoàn tất cả bốn nhóm, selector/supervisor exit **1**, không hết deadline. Không bỏ tệp được chọn và không chạy full suite. Literal giữ trong `selector-run.log` và `TEST_SELECT.txt`:

```text
TEST_SELECT pass=522 fail=7 files=31 ms=753764 skip=1
```

Một skip có sẵn là `attached inputs and recorded CSV hash, when explicitly enabled` do `R0_OV not set`; không thuộc NX257. Ca E9 atlas phông thật được selector chọn đã chạy **headless** qua helper browser có sẵn và đạt; không coi đó là gate/perf/GPU của CIFIX58. Các kiểm tra Pages chỉ dùng dry-run/stub có sẵn, không thực hiện phát hành.

Đối chứng đúng bốn tệp đỏ, không mở rộng suite: `timeout 2700 python3 E/run_comparisons.py` chạy từng tệp ở candidate, sau đó cất hai tài liệu candidate vào E, phục hồi `KNOWLEDGE.md` từ base ghim và tạm gỡ chính báo cáo mới. Trước các lượt base, cả `git status --porcelain` và `git diff --name-only <base>` đều rỗng; HEAD vẫn là base ghim. `finally` phục hồi nguyên byte hai tài liệu candidate. `base-comparisons.json` ghi `restored=true`, argv, exit và thời gian từng lượt; không checkout nhánh khác hoặc dựng tổ tiên.

Các lệnh con từ gốc worktree, giống nhau giữa candidate và base, dưới supervisor riêng có hạn 90 s cho watchdog, 600 s cho Pages và 300 s cho mỗi tệp v2:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=120000 --test-reporter=tap tests/fix2fu_watchdog.test.mjs
node --test --test-concurrency=1 --test-timeout=120000 --test-reporter=tap tests/pages/build_pages.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=120000 --test-reporter=tap tests/v2/i1e_activation.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=120000 --test-reporter=tap tests/v2/nx48_asset_manifest.test.mjs
```

| Tệp | Candidate (đạt/hỏng/skip) | Base sạch (đạt/hỏng/skip) | Phân loại |
| --- | --- | --- | --- |
| `tests/fix2fu_watchdog.test.mjs` | 0/3/0 | 0/3/0 | **base/env** — Ba ca cùng `testCodeFailure` / `ENOENT: ... scandir '/proc'` tại watchdog Linux-only. |
| `tests/pages/build_pages.test.mjs` | 32/2/0 | 32/2/0 | **base/env** — Cùng tập lỗi source-context của kế hoạch HEAD và cùng dry-run expected 2 / actual 1; không gọi deploy thật. |
| `tests/v2/i1e_activation.test.mjs` | 10/1/0 | 10/1/0 | **base/env** — Cùng ca detached grandchild, `uncaughtException`, `ENOENT: ... scandir '/proc'`. |
| `tests/v2/nx48_asset_manifest.test.mjs` | 53/1/0 | 53/1/0 | **base/env** — Cùng ca Git SHA-256, `i1_manifest_pin_invalid`, expected true / actual false; lỗi đã có trên base. |

Tất cả tám lượt đối chứng exit **1**, không timeout/hủy/skip, không còn descendant được supervisor ghi nhận. `failure-comparison.json` xác nhận trùng totals, mọi tên/trạng thái test và toàn bộ trường lỗi chính (location/failureType/error/code/expected/actual/operator khi có); chỉ bỏ duration, stack và type khỏi so sánh. Toàn bộ bảy lỗi selector đều được đối chứng là có sẵn trên base. Nhãn **base/env** bao gồm lỗi môi trường Mac và lỗi đã có trên base; không quy chúng cho hai tệp tài liệu của CIFIX58.

Các helper `/proc` cũ còn giữ fixture hoặc interval sau khi đã báo lỗi. Không hook/mock/sửa helper hay assertion: supervisor ngoài repo chỉ dọn sau ca liên quan đã báo hỏng. Watchdog được giữ nguyên ba lỗi trước khi kết thúc tệp còn interval; I1e được giữ nguyên lỗi trước khi dọn grandchild rồi parent. Trước từng signal đều xác minh PID/start time, ancestry về supervisor do phiên này tạo và cwd trong worktree/E; không chọn PID bằng tên, port hoặc SHA. Các log `*-cleanup.jsonl` và `selector-run-manual-cleanup.jsonl` giữ bằng chứng. `selector-post-cleanup.json` xác nhận các PID đã dọn và PID `ps` thoáng qua trong snapshot cuối đều đã biến mất. Không signal tiến trình job khác.


## Phạm vi và bàn giao

Chỉ bàn giao hai tệp tài liệu nêu trên. Hai bản báo cáo trong repo và E có cùng byte và cùng dòng cuối. `final-scope.json`, `self_review.md` và `commit.json` giữ kiểm tra phạm vi, tự duyệt và commit. Không có chỉnh sửa Incidental. Không cài dependency, tải mạng, tạo tác tử con, push, deploy hoặc restart server. Không có thay đổi renderer/world nên không có gate đồ họa/GPU riêng; không tuyên bố perf/capacity hay đã sửa native Linux.

GO cho nhánh **đã xanh trên base hiện tại ở Mac** của mục 1. Không tuyên bố có bản vá runtime, regression mới fails-on-base hoặc đã khắc phục native Linux; CI Linux sau merge vẫn phải kiểm lại ca lịch sử đó.

STATUS: GO
