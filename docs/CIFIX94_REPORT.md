# CIFIX94 — hợp đồng đầu vào NQOCQ3 và hồi quy census

- Base ghim: `c005dfef368b74114ed5f1624a7996a3b0209784`; nhánh làm việc: `mac/CIFIX94`.
- Môi trường: macOS arm64, Node được cấp sẵn; bằng chứng: `/Users/macstudio/hp-world-work/jobs-out/CIFIX94` (E).
- Đã đọc `CLAUDE.md`, các mục E10/CIFIX84 trong `KNOWLEDGE.md`, cùng `orig_spec.md`, `failures.txt`, `culprit.diff` qua MAC_ATTACH.

## Nguyên nhân gốc

Merge NQOCQ3 `0f63fe2` thêm nhánh `NQOCQ3_TEST_BASE` trong `tests/nqo/nqocq3_quality.test.mjs`: khi có SHA tường minh, test đọc `git show <SHA>:tools/char/nqocq2/preview.html`. Nhánh không khai báo hợp đồng môi trường qua `tests/helpers/env_gate.mjs`, nên E10 báo `pinned Git input`. Bốn tệp còn lại gọi lại census E10 thật, vì thế cùng hỏng dây chuyền.

Đặc tả gốc A3 yêu cầu “CI offline”, “Plain+register,zero own skips” và “missing-module/timeout/skip is not quality red”. Bản sửa giữ đường mặc định dùng preview hiện tại, fallback ENOENT về NQOCQ2 và nhánh Git lịch sử bắt buộc khi được yêu cầu; không biến đầu vào thiếu thành skip hay quality-red.

Base hiện tại còn một finding độc lập được thêm sau merge thủ phạm: `tests/gfx_gfx2fixa_draw.test.mjs: host path`, từ fallback Chrome Windows ở commit `497908017`. Đã đối chứng census sau riêng sửa NQOCQ3: chỉ còn finding GFX này. Bản sửa tối thiểu khai báo `pathHas` và đòi executable tồn tại; giữ nguyên lựa chọn đường dẫn, GPU lease, backend và mọi assertion draw/pixel/LOD. Phần bổ sung này chỉ nhằm đóng cùng năm census đang hỏng.

## Thay đổi

- `tests/nqo/nqocq3_preview_input.mjs:4,8`: helper Node-only import tĩnh `gitHas`; kiểm định dạng SHA và sự tồn tại của blob; `git show` có timeout 30 giây; không skip ở cả strict=0/1.
- `tests/nqo/nqocq3_quality.test.mjs:15`: import động helper sau register và gọi nó thay cho mã đọc đầu vào nội tuyến. Mọi assertion chất lượng giữ nguyên.
- `tests/gfx_gfx2fixa_draw.test.mjs:2,28`: import tĩnh helper Node-only `pathHas` và thêm kiểm tra executable trước launch; không sửa assertion hiện có.
- `tests/cifix94_nqocq3_input_contract.test.mjs:75,95,105`: census thật và read overlays bắt mất khai báo NQOCQ3/GFX, bắt pin ngoài mới, chạy đủ chín ca chất lượng plain/preload, kiểm input Git sai/thiếu strict=0/1 và giữ lỗi chất lượng gốc khi đọc preview lịch sử hợp lệ.
- `KNOWLEDGE.md:1`: bài học hợp đồng Git tường minh và bảo toàn kiểm tra census.
- `docs/CIFIX94_REPORT.md:1`: báo cáo và bản sao cùng nội dung trong E.

## Test oracles updated

Không đổi kỳ vọng, ngưỡng, skip, todo, rule hay allow-list nào. Năm test được CI chỉ định giữ nguyên byte. Hai test hiện có thay mã chuẩn bị đầu vào; assertion chất lượng/draw cũ giữ nguyên, riêng GFX thêm một assertion về executable. Bằng chứng so byte với base và SHA-256 phần assertion: `E/unchanged-assertions.json`.

## Incidental

Không có sửa fixture census/count/registry ngoài phạm vi.

## Tái hiện trên base

Mỗi tệp chạy riêng từ gốc worktree bằng đúng lệnh CI, được bọc timeout 600 giây và ghi log ở `E/before/`:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/cifix73_hermetic_fixtures.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/cifix84_nqoc_env_gate.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/e10_hermetic_census.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nx20_hermetic_inputs.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nx225_hermetic_census.test.mjs
```

| Tệp | Trước: đạt/hỏng/skip | Sau: đạt/hỏng/skip |
| --- | --- | --- |
| cifix73_hermetic_fixtures | 3/1/0 | 4/0/0 |
| cifix84_nqoc_env_gate | 1/1/0 | 2/0/0 |
| e10_hermetic_census | 2/1/0 | 3/0/0 |
| nx20_hermetic_inputs | 23/3/0 | 24/2/0 (hai fail base/env) |
| nx225_hermetic_census | 3/2/0 | 5/0/0 |

Cả năm tệp đều đỏ trên base ghim; không có tệp thuộc nhánh “đã xanh”. NX20 còn lỗi G5b deep-equal sai bit cuối số thực arm64, đã có trước bản sửa; không đổi oracle để che lỗi môi trường.

## Regression mới và selector

Regression census mới (cả bản cuối, chạy lại trong checkout base sạch ở `E/base`) đã đỏ trên base đúng assertion `NQOCQ3 must declare its optional historical Git input` (0/1/0), không phải loader/module setup. Lệnh và log: `node --test --test-concurrency=1 --test-name-pattern='^CIFIX94 real E10' tests/cifix94_nqocq3_input_contract.test.mjs`, `E/before/new-regression.tap` và `E/before/final-regression-on-base.tap`.

Kết quả trực tiếp: regression mới 3/0/0 ở cả plain/preload; NQOCQ3 quality 9/0/0 ở cả plain/preload. Các child trong regression xác nhận sáu lượt input Git tường minh đều kết thúc exit=1 bởi assertion đúng nguyên nhân, không skip/todo hay module/setup error.

```sh
node --test --test-concurrency=1 tests/cifix94_nqocq3_input_contract.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/cifix94_nqocq3_input_contract.test.mjs
node --test --test-concurrency=1 tests/nqo/nqocq3_quality.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nqo/nqocq3_quality.test.mjs
```

Các lệnh trên có timeout 180 giây; log `E/after/new-regression-{plain,preload}.tap`, `E/after/nqocq3-quality-{plain,preload}.tap`. Selector chạy đúng primer được chỉ định, timeout **5400 giây** cho cả `--json` và `--run`:

```sh
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base c005dfef368b74114ed5f1624a7996a3b0209784 --json
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base c005dfef368b74114ed5f1624a7996a3b0209784 --run --concurrency 1
```

```text
TEST_SELECT_INFO base=c005dfef368b74114ed5f1624a7996a3b0209784 changed=6 selected=66/1826 full=no graph_ms=725 parsed=5262 reparsed=0
TEST_SELECT pass=966 fail=13 files=65 ms=1053494 skip=18
```

Exit=1; 11 lỗi base/env và hai lỗi Pages base/inherited đều đã đối chứng; không có lỗi mới. `full=false`, không chạy full suite, không cần `SELECTOR_FULL_SKIPPED`. `E/selection-final.json` lưu toàn bộ 66 tệp/lý do; JSON chẩn đoán đầu `E/selection.json` được lấy trong lúc test đang tạo hai reporter scratch nên chọn thừa; đã lấy lại sau cleanup, không dùng file-list mask; `E/test-select.log` lưu lượt chạy. Selector cách ly `tests/fix2fu_watchdog.test.mjs` bằng `TEST_SELECT_DARWIN_SKIP` vì fixture `/proc` có thể để con detached sống trên Mac (WDMAC); 65 tệp thực chạy. 18 skip thuộc test cũ, không skip nào từ regression CIFIX94 hay hai test đã sửa.

Đã chạy nguyên các browser test có trong selection ở chế độ headless. Đặc biệt GFX2FIXa đạt ca GPU/draw/LOD hiện có (4339 ms), vẫn dùng `gpulock` và backend do môi trường Mac cung cấp. Chỉ ghi kết quả regression, không nhận chứng nhận perf hay chất lượng asset. Các log chẩn đoán sau riêng sửa NQOCQ3 giữ ở `E/after-nqocq3-only/`.

## Đối chứng base/env của selector

| Tệp chọn bị hỏng trên Mac | Base: đạt/hỏng/skip | Nguyên nhân trùng candidate/base |
| --- | --- | --- |
| tests/nx86_mackit_negative_fixture.test.mjs | 2/4/0 | Darwin không có symbol libc `prctl` |
| tests/v2/i1e_activation.test.mjs | 10/1/0 | `ENOENT` khi census tiến trình đọc `/proc` |
| tests/v2/nx07_migration_scope.test.mjs | 1/2/0 | NX75 supervisor yêu cầu Linux `/proc`/subreaper |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 2/4/0 | Cùng lỗi giữ startup và ba lỗi supervisor Linux |
| tests/pages/build_pages.test.mjs | 32/2/0 | base/inherited: cùng vector 37 source-context refusals ở kế hoạch release và dry-run |

Đối chiếu cả 13 lỗi theo đúng tệp, tên test và lỗi chính ở `E/base-env-comparison.json`; log nguyên bản trong `E/base-env/`. Bốn tệp process/supervisor chạy riêng bằng `node --import ./tests/net/register.mjs --test --test-concurrency=1 <file>` trong checkout base ghim, timeout 600 giây. Pages chạy plain bằng `node --test --test-concurrency=1 tests/pages/build_pages.test.mjs`, timeout 900 giây; cùng 37 dòng refusal, đúng thứ tự, trong cả hai assertion được lưu ở JSON đối chứng. Hai lỗi Pages là lỗi source có sẵn, **không** gọi là base/env; không sửa protected text gate hay assertion ngoài nhiệm vụ để che chúng. Ca dry-run dùng `tests/pages/stub_wrangler.mjs`, không đăng nhập hoặc deploy thật. Checkout base chỉ nối symlink đến hai `node_modules` được cấp sẵn (QA/server), không cài hay tải gì. Lượt NX07 đầu tiên thiếu symlink server được giữ ở `nx07_migration_scope.missing-supplied-server-modules.tap`; đối chứng cuối dùng cùng dependency như worktree chính và không còn lỗi setup đó.

I1e có lỗi `/proc` làm fixture giữ child và grandchild sau khi test đã đỏ. Chỉ dừng bốn PID fixture của đúng hai lượt đã tự khởi chạy: candidate 8880/8844, base 22943/22925. Trước mỗi SIGTERM đã kiểm lại chuỗi PPID về PID shell lệnh gốc qua file log E riêng, cùng cwd nằm trong worktree hoặc `E/base`; không signal nhóm, tên tiến trình, port hay PID job khác. `E/owned-cleanup.json` ghi phép kiểm trước từng signal; kiểm sau xác nhận các PID/owner của hai lượt I1e đã hết. Không thay code/skip test vì lỗi môi trường này.

## Phạm vi và bàn giao

Không đổi asset/ASSETS_SHA, runtime game, tools/ai, census hay text-gate. Không cài dependency, tải mạng, push, deploy hoặc restart server. Toàn bộ sáu tệp mã/test/tài liệu được commit trên `mac/CIFIX94`; SHA nằm ở `E/COMMIT.txt`. Đã kiểm `git diff --check` và so byte các assertion cũ; không có thay đổi ngoài sáu tệp đã liệt kê. Báo cáo repo và `E/CIFIX94_REPORT.md` có cùng nội dung. Checkout base tạm được dọn sau các lượt đối chứng; không còn fixture I1e của job chạy nền.

Kết luận cho deliverable CIFIX94: hai finding E10 đã đóng; 38/40 test trong năm tệp đích đạt, hai fail còn lại là G5b child + parent đã có trên Mac base (sai bit cuối khoảng 2e-16, ví dụ -0.7253087079993067 so với fixture -0.7253087079993069). Ba ca regression mới, chín ca NQOCQ3 và một ca GFX đã sửa đều đạt, zero own skips. Không nhận toàn bộ selector là xanh; CI noibo trên Linux vẫn chạy full sau merge theo quy trình chủ dự án.

STATUS: GO
