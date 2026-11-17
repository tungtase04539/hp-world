# CIFIX122 — sửa hợp đồng đầu vào Git của ACTGEAR2

Base dispatch: `aaf1e4182d3a1972cdac279ffc6feb238c4797bf`; nhánh riêng `mac/CIFIX122`. Nguồn đối chiếu: `orig_spec.md`, `culprit.diff`, `failures.txt`, `ids.txt`, `culprit_log.txt` trong MAC_ATTACH. Evidence: `/Users/macstudio/hp-world-work/jobs-out/CIFIX122` (E).

## Nguyên nhân gốc và phạm vi sửa

Merge `ec3cf4affbf05ece67a052cf1dc2d4ed6929ba0b` thêm hai reader Git không khai báo hợp đồng E10: `tests/actgear2.test.mjs` đọc source lịch sử khi đặt `ACTGEAR2_SOURCE_REF`; `tests/actgear2_rods.test.mjs` luôn đọc painter tre tại `811ae2d423b0199280664dc7951da234d2abab72`. Cả hai khớp rule `pinned Git input`, không có import hợp đồng `helpers/env_gate.mjs`. E10 trả hai finding; năm test còn lại chạy census thật nên hỏng dây chuyền. Sáu lệnh CI đều vẫn đỏ tại base dispatch, không có tệp nào trong sáu tệp đã được sửa xanh trước job này.

Đây là lỗi phần đọc đầu vào khi chạy test, không phải lỗi hình cần/diều hay HUD. Không sửa mã game để vô hiệu hoá ý định ACTGEAR2. Sửa phần chạy reader; giữ nguyên mọi assertion cũ, rule/census/allowlist, pin tre, timeout `git show` 10 giây, asset và ASSETS_SHA.

- `tests/helpers/actgear2_source.mjs:4`: helper Node import tĩnh `gitHas`; tại dòng 11 kiểm blob trước lượt `git show` có cwd gốc repo. Thiếu input phải assertion failure rõ ràng ở cả strict=0/1, không skip hay fallback về worktree. Primary mặc định vẫn chỉ đọc worktree; override chỉ có hiệu lực khi caller yêu cầu; reader tre vẫn dùng đúng pin cũ.
- `tests/actgear2.test.mjs:4`: import động helper sau register, thay đúng reader source.
- `tests/actgear2_rods.test.mjs:5`: import động helper sau register, thay đúng reader tre tại dòng 16 trong callback; so painter, topology, budget và disposal giữ nguyên.
- `tests/cifix122_actgear2_inputs.test.mjs:1`: regression mới, tự nạp register ở câu đầu; chạy được plain và preload. Dùng E10 thật, bỏ khai báo hợp đồng/chèn pin mới bằng read overlay, kiểm đủ bảy assertion ACTGEAR2, override hợp lệ, thiếu override, thiếu pin tre, strict=0/1 và hai cách khởi chạy. Child chặn Git chỉ trong process của test; không sửa fixture hay source đang được kiểm.
- `KNOWLEDGE.md:20`: ghi nguyên nhân, bẫy nhận diện đường import của E10 và fixture TSPORT khi scratch chứa job ID.

## Test oracles updated

Không có. Hai test ACTGEAR2 chỉ đổi plumbing đọc input; không đổi giá trị kỳ vọng, assertion, ngưỡng, tên test, số ca, skip/todo. Sáu tệp lỗi CI không sửa byte nào. Đặc tả ACTGEAR2, Rules yêu cầu giữ painter tre và Task 2 yêu cầu “default look byte-identical to BASE”; pin painter vẫn là `811ae2d423b0199280664dc7951da234d2abab72`. Base dispatch dùng để diff/selector vẫn là `aaf1e4182d3a1972cdac279ffc6feb238c4797bf`.

## Tái hiện và kiểm tra tập trung

Từ gốc worktree, chạy riêng đúng sáu lệnh dưới; mỗi child có timeout 240 giây, log riêng trong `E/before/` và `E/after/`. `TMPDIR=E/tmp` cô lập scratch do test tạo, vẫn giữ preload tương thích Mac do host cung cấp.

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/cifix73_hermetic_fixtures.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/cifix84_nqoc_env_gate.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/cifix94_nqocq3_input_contract.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/e10_hermetic_census.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nx20_hermetic_inputs.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nx225_hermetic_census.test.mjs
```

| Tệp | Trước đạt/hỏng/skip | Sau đạt/hỏng/skip |
|---|---:|---:|
| cifix73_hermetic_fixtures | 3/1/0 | 4/0/0 |
| cifix84_nqoc_env_gate | 1/1/0 | 2/0/0 |
| cifix94_nqocq3_input_contract | 2/1/0 | 3/0/0 |
| e10_hermetic_census | 2/1/0 | 3/0/0 |
| nx20_hermetic_inputs | 23/3/0 | 24/2/0 (hai lỗi base/env) |
| nx225_hermetic_census | 3/2/0 | 5/0/0 |

Tổng sáu tệp: 43 ca, trước 34 đạt / 9 hỏng / 0 skip; sau 41 đạt / 2 hỏng / 0 skip. Bảy lỗi assertion do hợp đồng ACTGEAR2 đã hết, census NX20 trả `E10 actual missing: []`. Không có cancel/todo.

NX20 trên base còn lỗi G5b arm64: toạ độ snapshot khác khoảng `2e-16` (ví dụ `-0.7253087079993067` so với `-0.7253087079993069`); Node tính cả subtest `g5b` và parent thành hai lỗi. Đây là `base/env`, độc lập với finding ACTGEAR2 và đã được KNOWLEDGE/CIFIX84 ghi nhận. Giữ nguyên oracle; laptop CI chạy lại Linux.

Kiểm hai tệp reader bằng cùng dạng lệnh CI: `tests/actgear2.test.mjs` trước → sau 3/0/0 → 3/0/0; `tests/actgear2_rods.test.mjs` 4/0/0 → 4/0/0. `E/unchanged_oracles.json` chứng minh SHA-256 của cả sáu tệp CI khớp byte base và toàn bộ dòng assertion của hai tệp reader giữ nguyên thứ tự/byte (10 + 16 dòng).

Regression mới dùng hai lệnh:

```sh
node --test --test-concurrency=1 tests/cifix122_actgear2_inputs.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/cifix122_actgear2_inputs.test.mjs
```

Mỗi lệnh trên candidate đạt 4/0/0, không skip/cancel/todo. Đối chứng fails-on-base với đúng byte regression CUỐI CÙNG: tạm đưa riêng hai reader về byte `git show aaf1e418:<file>`, chạy cả hai lệnh rồi khôi phục candidate trong `finally` và kiểm byte; không đổi Git index, rule, source game hay assertion. Helper mới không được hai reader base import nên không thuộc scope census trong control. Mỗi chế độ đỏ 1 đạt / 3 hỏng / 0 skip; assertion census chỉ đúng hai finding ACTGEAR2, các lỗi còn lại chứng minh thiếu kiểm đầu vào tường minh. Log: `E/base-regression/cifix122_{plain,preloaded}.log`; script tái lập: `E/verify_base_and_focused.py`. Log candidate cuối: `E/after/cifix122_{plain,preloaded}.log`.

## Regression selector

Chỉ chạy tập bị ảnh hưởng, không chạy full suite. Tất cả lệnh `test_select` có timeout 5400 giây. Preflight `--base aaf1e4182d3a1972cdac279ffc6feb238c4797bf --json` trả:

```text
TEST_SELECT_INFO base=aaf1e4182d3a1972cdac279ffc6feb238c4797bf changed=6 selected=1980/1980 full="tests/helpers/actgear2_source.mjs được 79 test dùng (> 40)" graph_ms=1543 parsed=5642 reparsed=5642
SELECTOR_FULL_SKIPPED tests/helpers/actgear2_source.mjs được 79 test dùng (> 40); task forbids full suite; exact per-file union=84
```

Áp dụng ngoại lệ SELECTOR FULL của owner: dùng chính `reach`, `modesOf`, `stemOf`, `stemHits` của primer để lấy union theo từng tệp đã đổi; kiểm union có đúng `selectedBeforeFull=84`. Bỏ riêng helper gây FULL khỏi danh sách input CLI vì hai caller đã đổi bao phủ đủ 79 dependency của nó; `selectTests` trên năm tệp còn lại trả đúng bằng union 84, được kiểm equality trước khi chạy. Không sửa selector, không bỏ test thuộc union. Bằng chứng: `E/selector_affected.mjs`, `E/test-select-per-file.json`, `E/affected-files.txt`, `E/test-select-fallback-plan.log`.

Lệnh selector thực chạy:

```sh
TMPDIR=/Users/macstudio/hp-world-work/jobs-out/CIFIX122/tmp timeout 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base aaf1e4182d3a1972cdac279ffc6feb238c4797bf --run --files-from /Users/macstudio/hp-world-work/jobs-out/CIFIX122/test-select-fallback-changed.txt
```

Kết quả thực, exit 1 vì các lỗi có sẵn ở base được đối chứng bên dưới:

```text
TEST_SELECT_INFO base=files changed=5 selected=84/1980 full=no graph_ms=1607 parsed=5642 reparsed=5642
TEST_SELECT pass=1088 fail=21 files=83 ms=827723 skip=18
```

84 tệp thuộc union, 83 tệp thực chạy sau một quarantine Mac. 21 lỗi thuộc 11 tệp, không có lỗi mới của deliverable; toàn bộ 21 lỗi đã lặp trên byte dispatch với cùng nguyên nhân. 18 skip là hành vi sẵn có của các test được selector chọn; không thêm/sửa điều kiện skip. `E/test-select.log` giữ nguyên output đầy đủ. Các test NX125/NX142 chạy chế độ Node mặc định do selector chọn; không bật nhánh `--gpu`, không có chứng nhận hình ảnh/GPU mới. Không chặn regression nào vì có mã browser tùy chọn.

Mac tự quarantine `tests/fix2fu_watchdog.test.mjs` qua `TEST_SELECT_DARWIN_SKIP`: watchdog Linux đọc `/proc`; ghi base/env, laptop CI chạy Linux. Selector nhận slot sau `TEST_SELECT_WAIT 2 slot=3/6`.

`tests/nx86_mackit_negative_fixture.test.mjs`: bốn ca supervisor lỗi `AttributeError: dlsym(RTLD_DEFAULT, prctl): symbol not found`. Đã xuất đúng test + toàn bộ fixture NX86 từ base vào `E/base-env/nx86-dispatch`, so hash từng file với candidate (đều không đổi), chạy `node --test --test-concurrency=1 '--test-name-pattern=^NX86 (actual original|supervisor)' tests/nx86_mackit_negative_fixture.test.mjs`: 0 đạt / 4 hỏng / 0 skip, đúng bốn lỗi `prctl`. Chỉ pool tests không liên quan bị lọc khỏi lượt đối chứng, lượt selector vẫn chạy cả tệp. Log/manifest: `E/base-env/nx86-dispatch.{log,json}`.

Fixture I1e đọc `/proc` đã để lại hai child khiến nhóm v2 không thoát sau assertion failure. Trước khi SIGTERM đúng PID 49935 và 49927, kiểm lại toàn bộ ancestry qua root timeout của chính selector PID 25663 đến process phiên này 89505, cwd đều trong worktree; stdout parent nằm trong `E/tmp/i1e-smoke-child-test-*/child.log`. Chỉ dừng hai fixture đã xác minh; selector tiếp tục chạy và giữ nguyên kết quả assertion hỏng. Audit: `E/selector-process-audit.json`, `E/selector-owned-fixture-cleanup.json`.

Đối chứng thêm trên dispatch bằng `E/base-env/use_dispatch.mjs`: loader chỉ nạp byte module từ `git show aaf1e418:<file>` (mỗi Git read timeout 10 giây), read overlay trả input dispatch cho ba tệp tracked đã sửa, giữ preload tương thích Mac. Ba lượt đối chứng host đầu ghi 61 lượt nạp/52 module repo, tất cả byte candidate cũng khớp base (`E/base-env/core-dispatch-module-audit.ndjson`); không có bootstrap/module-missing failure. Không sửa worktree trong đối chứng. `E/base-env/run_dispatch_controls.py` chạy:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 '--test-name-pattern=^I1e smoke timeout' tests/v2/i1e_activation.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 '--test-name-pattern=^NX07 migration scope: (migration 220 target|G9r migration 240 target)' tests/v2/nx07_migration_scope.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 '--test-name-pattern=^NX75 lifetime:' tests/v2/nx75_migration_fixture_lifetime.test.mjs
```

Với preload dispatch trên, lần lượt 0/1/0, 0/2/0, 2/4/0 đạt/hỏng/skip: I1e cùng `ENOENT ... scandir '/proc'`; NX07 cùng `unsupported platform: darwin`; NX75 cùng lỗi nền tảng, ca chờ startup không nhận event rồi hết 35 giây như selector. Các tệp và helper này không đổi trong deliverable. I1e control cũng được dọn đúng hai child sau khi kiểm ancestry tới PID `Popen` do script tự tạo và cwd thuộc worktree/E; audit riêng `E/base-env/dispatch-cleanup.json`. Kết quả/lệnh chính xác và log: `E/base-env/dispatch-controls.json`, `E/base-env/{i1e,nx07,nx75}-dispatch.log`, `E/base-env/dispatch-module-audit.ndjson`. Đây là base/env; không dùng để kết luận NO-GO cho bản sửa ACTGEAR2.

Sáu tệp Pages dưới đây được đối chứng bằng cùng loader dispatch, lệnh `node --test --test-concurrency=1 --test-name-pattern=<pattern> <file>`; script `E/base-env/run_page_controls.py` đặt timeout 240 giây/tệp. Pattern chỉ lọc lượt đối chứng, lượt selector đã chạy nguyên tệp.

| Tệp dưới tests/pages/ | Pattern | Base đạt/hỏng/skip |
|---|---|---:|
| build_pages.test.mjs | `^(kế hoạch dựng từ HEAD\|deploy_pages:)` | 2/2/0 |
| cifix111_rgclean3c_integration.test.mjs | `^CIFIX111 real whole-shipped` | 0/1/0 |
| rgclean3b_slice.test.mjs | `^RGCLEAN3b whole shipped family` | 0/1/0 |
| rgclean3c_slice.test.mjs | `^RGCLEAN3c whole shipped family` | 0/1/0 |
| rgclean3e_slice.test.mjs | `^RGCLEAN3e entire dispatch multiset` | 0/1/0 |
| rgclean3n_slice.test.mjs | `^RGCLEAN3n WHOLE shipped` | 0/2/0 |

Cả tám lỗi Pages lặp trên base: đúng ba finding `js/nq/vase/overlay.js:52:20`, `:54:41`, `:55:41` (`source-context: UI text sink: source text`). Build plan có ba lỗi này; CLI dry-run dùng `stub_wrangler` dừng ở lỗi plan, nhận 1 thay cho 2; các census vẫn phát hiện chúng. Source overlay này khớp byte base, SHA-256 `7fba017f076fa82227a4f63e657bae5f568f121c3f9b0012cf3c7b33d6a7f352`; tập finding candidate/base bằng nhau. Đây là lỗi source đã tồn tại ở base, được ghi base/env theo MAC TEST RULE, không gán nguyên nhân cho macOS. Không sửa source ngoài phạm vi hoặc checker để làm xanh. Không chạy deploy hay đăng nhập tài khoản thật; CLI test chỉ dry-run/stub. Bằng chứng: `E/base-env/page-controls.json`, `E/base-env/*-dispatch.log`, `E/base-env/source-findings.json`.

`tests/tools/tsport_test_select.test.mjs`: đối chứng `node --test --test-concurrency=1 '--test-name-pattern=^F2:' tests/tools/tsport_test_select.test.mjs` với loader dispatch và cùng `TMPDIR=E/tmp` đạt/hỏng/skip 1/2/0. Hai lỗi giống selector: fixture chờ `job=-` nhưng đường `jobs-out/CIFIX122` được `jobIdOf` nhận thành `job=CIFIX122`; fixture CRIT1 lồng sâu vẫn nhận prefix CIFIX122 nên lease thứ hai là null. Đây là base/env theo đường scratch, không phải thay đổi semaphore của job này. Không sửa selector/fixture/oracle. Log/lệnh: `E/base-env/tsport-dispatch.{log,json}`.

Tổng đối chứng: NX86 4 + I1e 1 + NX07 2 + NX75 4 + Pages 8 + TSPORT 2 = đúng 21 lỗi selector. Không có lỗi nào còn chưa đối chứng.

## Incidental

Không có.

## Trạng thái

GO cho deliverable CIFIX122: hợp đồng Git ACTGEAR2 được khai báo và thực thi; tất cả assertion cũ được giữ, regression mới đỏ trên base/xanh trên candidate cả plain/preload. Chỉ còn lỗi đã tái hiện ở base. `git diff --check` và kiểm phạm vi sạch; không có thay đổi asset/ASSETS_SHA, package, tools/ai hay checker. Không chạy full suite, push/deploy/release, child agent, cài gói hay tải mạng; không đọc credentials, không dừng tiến trình của job khác.

STATUS: GO
