# CIFIX80 — cập nhật live pin sau OPSQFUF

Base ghim: `2b652887a1181cf116d774191edc51c94ac9986f`; nhánh `mac/CIFIX80`; native Darwin arm64, Node `v24.22.2`. E = `/Users/macstudio/hp-world-work/jobs-out/CIFIX80`. Tư liệu CI và đặc tả OPSQFUF đọc từ MAC_ATTACH; đã đọc CLAUDE.md và các phần KNOWLEDGE.md liên quan. Không dùng ref noibo cục bộ.

## Nguyên nhân và bằng chứng cho ngoại lệ sửa kỳ vọng

Đúng lệnh CI trên base vẫn đỏ: **0 đạt / 1 hỏng / 0 bỏ qua**, exit 1. Attachment dừng ở world (`55d688e6…` thực tế, `d338469d…` kỳ vọng); base dispatch đã có thêm LINHSEAT/LTSTADbFUF nên dừng sớm hơn ở main (`0d89a380…` thực tế, `1f5deea0…` kỳ vọng). Không có tệp đích nào đã xanh để bỏ qua.

Đây là fixture hiện hành lỗi thời, không phải lỗi runtime cần hoàn nguyên. RG2FFUFU đã tách hai hợp đồng ở commit `7d11ee64480ca6ba135d7eef890b60ff547d1a76`: `boot_hashes.json` chứng minh M1c lịch sử; `live_pins.json` ghim byte main/world hiện tại. KNOWLEDGE.md §8e ghi rõ: “job nào sửa `js/main.js`/`js/world.js` thì repin ở đó”. Test đích vẫn kiểm SHA-256 toàn tệp và cấm module edge Đồ Sơn.

| Kỳ vọng của cùng test `doson_rg2ffufu_boot` | Cũ → mới | Vì sao đúng |
| --- | --- | --- |
| `js/world.js` | `d338469d26de084a7e9c6d47c980b684299f977219b7e65a4e0c72609ed23a17` → `55d688e6961a690a6c8747a8f5b439e3a909a96af22beaa7c4a94f2f3141ec3f` | Đặc tả OPSQFUF, Finding 1 yêu cầu “paint a 512 px canvas, joints ~6 px wide”; Finding 2 yêu cầu giảm hình học; Finding 3 sửa thân cột tối. Cả hai hunk world là chính diff merge `6171f639625080b385f8bda98ab802dc93c88a83`, không có thay đổi world sau đó trên base ghim. |
| `js/main.js` | `1f5deea099df622cf8e1993fffffdd42accfbf55b1ae4f77bab0d6ad1911c9bf` → `0d89a380685bd4da3ca1d333914ad2279738a2bd03bdb5774578da1b186105ec` | Năm hunk chỉ đến từ hai merge đã có trên dispatch: LINHSEAT `fb9d6384e` truyền `seatFromPose`/thêm QA ghế, LTSTADbFUF `d37cee6b4` giới hạn camera dưới mái W. Ý định được ghi tại docs/LINHSEAT_REPORT.md §Đã triển khai và docs/LTSTADbFU_REPORT.md §Camera rule and scope. Đây là cập nhật pin hiện hành, không nghiệm thu lại các ngưỡng hình ảnh còn NO-GO của hai việc đó. |

Khôi phục nguồn tại `05e95fb72216` cho ra chính xác cả hai hash cũ, không đoán nguồn. Đã duyệt đủ **2 hunk world + 5 hunk main**. Parser Acorn tích hợp Node xác nhận world giữ nguyên 59 static import, 5 dynamic import, 1 fetch; main chỉ thêm static `./ui/bench.js` và bốn dynamic import phục vụ QA ghế, giữ nguyên hai fetch. Mọi dòng liên quan Đồ Sơn và toàn bộ block legacy Đồ Sơn giữ nguyên; cả main/world không chứa `doson.js` hoặc `doson_loader.js`.

Bằng chứng máy kiểm: E/source_review.mjs, source_review.json, source_review.log, world.js-since-live-pin.diff, main.js-since-live-pin.diff. Script kiểm nguyên byte world bằng merge thủ phạm, kiểm chuỗi nguồn main trước/sau đúng hai merge và parse toàn bộ import/fetch. Runtime vẫn nguyên byte của base.

## Thay đổi

- `tests/fixtures/doson_m1c/live_pins.json:2`: cập nhật đúng hai giá trị SHA-256 như bảng trên.
- `tests/doson_cifix80_live_pins.test.mjs:1`: regression tự nạp register đầu tệp, import động sau đó; chạy callback assertion của test cũ với fixture thật. Đối chứng trong bộ nhớ bắt byte đổi, pin thiếu/sai/lịch sử cho cả hai tệp và bốn dạng import Đồ Sơn tĩnh/động ở world dù đã repin hash.
- `KNOWLEDGE.md:1`: ghi bẫy live pin sau thay đổi độc lập và cách giữ riêng hash lịch sử.
- `docs/CIFIX80_REPORT.md:1`: báo cáo này; bản E/CIFIX80_REPORT.md có cùng nội dung.

Không sửa một dòng assertion, ngưỡng, skip hay tên ca nào của test hiện có. Năm historical pin M1c và toàn bộ runtime/asset/ASSETS_SHA/tools/ai giữ nguyên. Incidental: không có.

## Kiểm tra

Số liệu là đạt/hỏng/bỏ qua. Mỗi lệnh chạy có timeout; selector có deadline ít nhất 5.400 giây. Không chạy toàn bộ suite.

| Lệnh | Trước | Sau | Log trong E |
| --- | --- | --- | --- |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/doson_rg2ffufu_boot.test.mjs` | 0/1/0, exit 1 | **1/0/0, exit 0** | before_doson_rg2ffufu_boot.log; after_doson_rg2ffufu_boot.log |
| `node --test tests/doson_cifix80_live_pins.test.mjs` | 2/1/0, exit 1 | **3/0/0, exit 0** | before_new_regression_plain.log; after_new_regression_plain.log |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/doson_cifix80_live_pins.test.mjs` | 2/1/0, exit 1 | **3/0/0, exit 0** | before_new_regression_preload.log; after_new_regression_preload.log |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/doson_flagoff.test.mjs tests/doson_cifix69_flagoff.test.mjs tests/doson_cifix79_pin_domains.test.mjs tests/doson_loader.test.mjs tests/doson_runtime.test.mjs tests/opsq_square_ground.test.mjs tests/foot_surface.test.mjs tests/gfx_gbfxc_rng.test.mjs tests/nx142_lm_budget.test.mjs` | 64/0/0, exit 0 | **64/0/0, exit 0** | before_focused.log; after_focused.log |

Regression mới đỏ thật trên checkout base ghim, trước khi sửa fixture: đúng `ERR_ASSERTION`, `live main.js pin`, actual/expected giống lỗi CI đang hiện trên dispatch; không phải lỗi loader hay thiếu dependency. Hai negative-control case đã xanh ngay trên base. Các pin tính trong bộ nhớ chỉ dùng để đi tới đối chứng âm, ca chấp nhận luôn đọc JSON thật.

## Selector và đối chứng base

CLI bắt buộc đã được kiểm tra bằng `timeout 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 2b652887a1181cf116d774191edc51c94ac9986f --json` (E/selection.json, selection.stderr):

```text
TEST_SELECT_INFO base=2b652887a1181cf116d774191edc51c94ac9986f changed=4 selected=1763/1763 full="tests/fixtures/doson_m1c/live_pins.json được 59 test dùng (> 40)"
SELECTOR_FULL_SKIPPED: fixture dùng chung vượt giới hạn 40; task cấm full suite.
```

Theo ngoại lệ SELECTOR FULL của task, không chạy lượt CLI `--run` sẽ ép toàn bộ 1.763 tệp. Thay bằng hợp lựa chọn theo từng tệp sửa từ chính API attachment `reach`, `modesOf`, `stemOf`, `stemHits`, cộng 11 tệp regression khu vực đã liệt kê. Không đổi selector hoặc luật dependency. Hợp là 71 tệp; Darwin quarantine bỏ đúng `tests/fix2fu_watchdog.test.mjs` vì fixture `/proc` có thể để lại vòng lặp trên Mac, còn **70 tệp thực chạy**. Per-file counts: KNOWLEDGE 41, report 38, regression mới 53, live fixture 59. E/scoped-selection.json lưu từng tập và hợp đầy đủ.

Lệnh thay lượt FULL: `timeout 5500s python3 /Users/macstudio/hp-world-work/jobs-out/CIFIX80/run_selector.py`. Launcher gọi `node E/scoped_selector.mjs --base 2b652887a1181cf116d774191edc51c94ac9986f --run`, dùng nguyên `runTests`, serial/fixed-port policy, semaphore Mac và deadline 5.400 giây. Lượt ứng viên hoàn tất, exit 1:

```text
TEST_SELECT pass=905 fail=15 files=70 ms=797792 skip=10
```

Mười skip có sẵn: hai ca thiếu opt-in R0_OV/R0_ATTACH và tám ca thiếu Python+Pillow; không thêm skip. E9 real-font atlas đã chạy **headless** theo test được chọn và đạt; không bật CLI GPU riêng của NX125/NX142 và không dùng lượt hồi quy này làm bằng chứng GPU/perf. Test phát hành hiện có dùng Wrangler stub cục bộ, không phát hành thật.

Đối chứng: lưu bốn tệp ứng viên kèm hash vào E/candidate-backup, khôi phục worktree sạch đúng base ghim, rồi chạy **chỉ sáu tệp đỏ** bằng `timeout 5500s python3 /Users/macstudio/hp-world-work/jobs-out/CIFIX80/run_selector.py --label base-selector --script failed_base_selector.mjs`. Dùng cùng executor/policy/semaphore/deadline, cùng dependencies đã cài, không đổi nhánh. E/base-tree-proof.json chứng minh HEAD/base và trạng thái sạch. Lượt base hoàn tất, exit 1:

Lượt base nhận slot sau 972931 ms; chờ slot được giữ nguyên theo TEST SLOT RULE, không phải lỗi hoặc lý do NO-GO.

```text
TEST_SELECT pass=61 fail=15 files=6 ms=490197
```

Tổng pass của hai dòng khác phạm vi (70 tệp và sáu tệp đối chứng). **Cả 15 ca lỗi trùng tên/vị trí và thông báo trên base**: 14 thông báo trùng nguyên văn; 1 còn lại trùng sau chuẩn hóa timestamp, PID, wait_ms/held_ms. Không chuẩn hóa giá trị assertion, threshold, đường dẫn nguồn hoặc loại lỗi. E/base-comparison.json lưu toàn bộ từng thông báo và phép so.

| Tệp | Số ca hỏng ở ứng viên và base | Phân loại |
| --- | ---: | --- |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | base/env: Darwin thiếu symbol prctl |
| tests/v2/i1e_activation.test.mjs | 1 | base/env: scandir /proc không tồn tại |
| tests/v2/nx07_migration_scope.test.mjs | 2 | base/env: supervisor chỉ nhận Linux |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | base/env: admission Linux và startup không được giữ |
| tests/pages/build_pages.test.mjs | 2 | base/env: cùng danh sách source-context refusals có sẵn |
| tests/tools/tsport_test_select.test.mjs | 2 | base/env: test đòi job=- nhưng worktree có job=CIFIX80 |

Lỗi I1e để lại hai timer fixture ở mỗi lượt do census `/proc` ném lỗi. Chỉ dừng bốn PID của chính hai lượt này, con trước cha, sau khi kiểm lại thời điểm khởi chạy, cây cha tới launcher phiên này và cwd chính xác trong worktree. E/owned-signals.jsonl ghi từng phép xác minh và SIGTERM; không signal tiến trình của job khác. E/candidate-process-cleanup.json và base-process-cleanup.json xác nhận không còn descendant đã quan sát của hai lượt.

Khôi phục bốn tệp ứng viên bằng đúng byte/hash đã lưu (E/candidate-restored.json), không checkout hoặc commit lên nhánh khác. Theo MAC TEST RULE, 15 lỗi base/env và quarantine không làm deliverable NO-GO; Linux CI sẽ chạy lại sau merge.

## Kiểm tra cuối

`git diff --check` đạt; đúng bốn tệp thay đổi như mục Thay đổi, không incidental. E/validation.json kiểm nguyên byte runtime, test đích, historical fixture và asset pin so với base; kiểm register đầu tệp, live hash thật và hai bản report bằng nhau. E/self_review.md ghi kết quả kiểm cuối; E/commit.json lưu commit cục bộ trên `mac/CIFIX80`.

Không child agent, cài gói, fetch mạng, đọc bí mật, push/deploy/release hay restart máy chủ. Các gate mới chỉ chạy Node; browser headless cũ chạy theo selector như ghi trên. Không chứng nhận GPU/perf hoặc nghiệm thu lại các tính năng visual khác.

Ghi chú review (merge): WLAKERF2F cũng đổi `js/world.js` (chỉ thêm import động terrain/water, không có cạnh Đồ Sơn) nên pin world được ghim lại trên cây đã gộp: 722b5e81…; pin `js/main.js` giữ nguyên.

STATUS: GO
