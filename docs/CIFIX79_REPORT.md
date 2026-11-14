# CIFIX79 — xác minh bản sửa Đồ Sơn đã có và giữ riêng hai bộ pin

Base ghim: `d156b2031efdfe7d00693f38be6599e83f59fa9c`; nhánh `mac/CIFIX79`; native Darwin arm64. E = `/Users/macstudio/hp-world-work/jobs-out/CIFIX79`. Không dùng ref noibo cục bộ. Đã đọc CLAUDE.md, KNOWLEDGE.md phần kiểm thử/fixture, docs/CIFIX69_REPORT.md, M1c/RG2FFUFU và tư liệu SC07R qua MAC_ATTACH.

## Kết quả tái hiện và nguyên nhân

**`tests/doson_flagoff.test.mjs` đã xanh trên `d156b2031efdfe7d00693f38be6599e83f59fa9c`: 2 đạt / 0 hỏng / 0 skip**, đúng lệnh CI, trước mọi chỉnh sửa. Theo TASK 1, giữ nguyên từng byte test đích, mọi fixture hiện có và runtime. Không lặp lại sửa guard của CIFIX69.

Hai giai đoạn khác nhau được xác minh bằng Git và attachment:

1. SC07R TASK 2 yêu cầu một block legacy có guard `if (SCHOOLS_ON)` và “OFF ⇒ zero work”; A4 yêu cầu không xóa dòng. Merge thủ phạm `bf2da3056` thêm đúng 100 dòng vào world.js. Bỏ duy nhất block này khôi phục đúng byte world.js của parent thứ nhất. Do đó hash toàn world hiện tại không thể tiếp tục là oracle byte bất biến M1c; không hoàn tác gỡ cổng/collider trường để ép hash.
2. CIFIX69 chuyển guard sang cả parent và merge M1c bất biến `1b03aa732954b515303fb628df0e794620528f0a`. Tuy nhiên fixture sau đó chứa pin main hiện hành: historical actual `c70b78ad7e3afaa4993c4cb0007ffc30f72cc29ab3c2b34a805bbaac21f07618`, expected live `1f5deea099df622cf8e1993fffffdd42accfbf55b1ae4f77bab0d6ad1911c9bf`, đúng lỗi vòng 2 trong attachment. Guard ở CI `87e5130` giống từng byte guard ở dispatch; chỉ fixture main khác.

Commit có sẵn **`7d11ee64480ca6ba135d7eef890b60ff547d1a76`** (`RG2FFUFU`) đã khôi phục historical main/world về `c70b78…` / `acba4d…`, tách live main/world `1f5dee…` / `d33846…` sang `live_pins.json`. Năm historical hash hiện tại bằng nguyên byte fixture được thêm ở merge M1c; cả hai phía merge M1c khớp năm hash này. Đây là lý do CI attachment còn đỏ nhưng base dispatch đã xanh.

E/source-audit.json lưu SHA đầy đủ và hash năm tệp tại M1c, parent, thủ phạm, CI good/bad, trước/sau pin split và dispatch. E/audit-sources.mjs tái lập kiểm chứng bằng Git cục bộ, có timeout; E/sc07r-world.diff, E/pin-split.diff, E/post-split-world.diff giữ diff nguồn. Không fetch.

## Thay đổi của CIFIX79

- `tests/doson_cifix79_pin_domains.test.mjs:1`: tự nạp register ở statement đầu; mọi import sau là dynamic, chạy plain/preload. Trích nguyên callback guard hiện có, dùng Git blob và fixture JSON thật. CIFIX69 chỉ dùng JSON tổng hợp nên không phát hiện một lần repin JSON thật về sau.
- `tests/doson_cifix79_pin_domains.test.mjs:32`: kiểm guard chấp nhận năm historical pin thật và chỉ đọc `boot_hashes.json`.
- `tests/doson_cifix79_pin_domains.test.mjs:36`: hai đối chứng âm chép riêng từng live pin main/world vào đầu vào trong bộ nhớ. Cả hai phải bị từ chối bằng `ERR_ASSERTION`, `strictEqual`, đúng tên tệp; sau đó guard vẫn đạt với fixture thật. Không sửa tệp trong test, không browser/process fixture hay mạng.
- `KNOWLEDGE.md:14217`: ghi bẫy hai bộ pin và giới hạn fixture tổng hợp.

Không sửa/xóa/skip/nới ngưỡng hoặc đổi kỳ vọng của bất kỳ test hiện có. Không có ngoại lệ sửa test sai cần áp dụng trong job này. Không sửa runtime, asset/ASSETS_SHA, content, tools/ai, bộ quét chữ hoặc build_pages. Incidental: không có.

## Regression đỏ và giới hạn fails-on-base

Yêu cầu “new fails-on-base regression” không thể gọi là đạt trên dispatch vì lỗi đích đã được sửa trước khi job bắt đầu. Không tạo lỗi giả hoặc đổi test đang xanh để làm đỏ base.

Thay vào đó E/replay-ci-fixture.mjs đọc nguyên byte `87e5130:tests/fixtures/doson_m1c/boot_hashes.json` qua Git rồi thay duy nhất đầu vào readFileSync trong tiến trình kiểm chứng. Mọi file trên đĩa giữ nguyên. Guard CI và dispatch đã được chứng minh giống byte. Replay test đích đạt/hỏng/skip **1/1/0**, cùng assertion main, actual/expected đầy đủ như attachment. Regression mới trên cùng đầu vào lịch sử đạt/hỏng/skip **0/2/0**; assertion đầu tái hiện chính lỗi hash, không SyntaxError/timeout/skip. Đây là **historical-input replay**, không phải đỏ trên checkout dispatch.

## Kiểm thử trước/sau

Mọi lệnh chạy từ gốc worktree với timeout; không chạy full suite. Kết quả là đạt/hỏng/skip.

| Lệnh sau tiền tố timeout | Trước / đối chứng | Sau / hiện tại | Log tại E |
|---|---|---|---|
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/doson_flagoff.test.mjs` | 2/0/0, dispatch sạch | 2/0/0 trong lượt focused | before-doson-flagoff.tap, after-doson-focused.tap |
| `node --test --test-concurrency=1 tests/doson_cifix79_pin_domains.test.mjs` | 0/2/0, fixture CI lịch sử | 2/0/0 | ci-fixture-new-regression-red.tap, new-regression-plain.tap |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/doson_flagoff.test.mjs tests/doson_cifix69_flagoff.test.mjs tests/doson_cifix79_pin_domains.test.mjs tests/doson_loader.test.mjs tests/doson_runtime.test.mjs` | test đích + 22 ca khu vực đã đạt trước sửa | 26/0/0 | before-doson-flagoff.tap, before-doson-area.tap, after-doson-focused.tap |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/doson_cifix69_flagoff.test.mjs tests/doson_rg2ffufu_boot.test.mjs tests/doson_loader.test.mjs tests/doson_runtime.test.mjs` | 22/1/0 | 22/1/0 | before-doson-area.tap, after-doson-area.tap |

Replay thêm `--import E/replay-ci-fixture.mjs` vào các lệnh target/regression tương ứng; tất cả lệnh trực tiếp có timeout 300 giây. Lệnh audit timeout 180 giây.

Lỗi khu vực đã có trên dispatch: `doson_rg2ffufu_boot` giữ live world pin `d338469d26de084a7e9c6d47c980b684299f977219b7e65a4e0c72609ed23a17`, trong khi world hiện tại là `55d688e6961a690a6c8747a8f5b439e3a909a96af22beaa7c4a94f2f3141ec3f`. E/post-split-world.diff chỉ ra thay đổi OPSQFUF sau pin split. Đây là lỗi inherited độc lập; giữ nguyên live pin và test ngoài lỗi CI được giao.

## Selector và kết quả cuối

Lệnh bắt buộc đã hoàn tất, exit 1 do 14 lỗi nền; không timeout, không chạy full suite:

```sh
timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d156b2031efdfe7d00693f38be6599e83f59fa9c --run
```

```text
TEST_SELECT_INFO base=d156b2031efdfe7d00693f38be6599e83f59fa9c changed=3 selected=57/1755 full=no graph_ms=686 parsed=5089 reparsed=0
TEST_SELECT pass=824 fail=14 files=56 ms=530963 skip=10
```

E/test-select.log giữ stdout/stderr nguyên bản. Selector chọn 57 tệp, chạy 56; `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là cách ly Darwin có sẵn vì /proc, base/env, CI Linux chạy lại. Mười subtest skip có sẵn, không có skip trong test đích/regression mới. `full=no`, không cần SELECTOR_FULL_SKIPPED. Không sửa hay bỏ tệp nào trong lựa chọn. Lượt đối chứng base có `TEST_SELECT_WAIT 210618 slot=3/6`; chờ suất không được coi là lỗi.

Chỉ đối chứng sáu tệp đỏ, tại detached E/base đúng SHA ghim, dùng dependency có sẵn qua symlink, không cài/thay dependency:

| Tệp | Số lỗi selector | Lỗi nền cần đối chứng |
|---|---:|---|
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | Python prctl không có trên Darwin |
| tests/v2/i1e_activation.test.mjs | 1 | ENOENT scandir /proc |
| tests/v2/nx07_migration_scope.test.mjs | 2 | Supervisor đòi Linux /proc/prctl |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | Startup barrier và supervisor Darwin |
| tests/pages/build_pages.test.mjs | 2 | Cùng refusal của release plan và dry-run fixture |
| tests/pages/rg4e_ui_text.test.mjs | 1 | Cùng oracle residual giữ hai chữ RG2 đã hết finding |

Các lệnh đối chứng (E như khai báo ở đầu báo cáo, cwd E/base):

```sh
timeout 5400 node "$E/run-base-failures.mjs" "$E/base-failures-initial.json" initial
timeout 5400 node "$E/run-base-failures.mjs" "$E/base-failures-nxseven.json" nxseven
timeout 5400 node "$E/run-base-failures.mjs" "$E/base-failures-pages.json" pages
```

Wrapper dùng chính `runTests`/cách chia nhóm của primer, giữ slot Mac, ghi PID/command vào E/base-*-process.json và thêm timeout từng tệp 180000 ms (không kích hoạt). Lượt đầu bốn tệp có 14/12/0 vì thiếu symlink server/node_modules làm ca NX07 negative phát sinh thêm ERR_MODULE_NOT_FOUND pglite. Sau khi gắn đúng dependency cài sẵn của worktree, chỉ chạy lại NX07: 1/2/0, ca negative xanh; giữ nguyên log ban đầu, không coi lỗi setup đó là lỗi selector. Base Pages đạt/hỏng/skip **43/3/0**.

E/compare-base-failures.mjs và E/base-comparison.json xác nhận **14/14** bản ghi lỗi selector có cùng tệp, vị trí, tên ca và toàn bộ thông báo/error/assertion trước Node stack với BASE. Chỉ chuẩn hóa root checkout, thời lượng trên tên ca và whitespace cuối; giữ nguyên diff assertion, giá trị và số. Dùng lượt NX07 sau khi khôi phục dependency làm đối chứng chính thức; log setup ban đầu vẫn được giữ. Các lỗi /proc/prctl là base/env; ba lỗi Pages và live world pin là inherited, ngoài deliverable. Không sửa test/scanner để che chúng.

I1e lỗi /proc rồi giữ hai timer process sống. Đã dọn chính xác cặp child/parent của lượt selector và lượt BASE, con trước cha; mỗi signal đều kiểm lại birth, ancestry đang sống tới launcher sở hữu và cwd trong worktree/E. E/owned-signals.jsonl giữ đầy đủ proof trước signal và bản ghi SIGTERM. Không signal theo tên/port/base SHA hay chạm process job khác. Mọi log thô được giữ.

Chỉ ba tệp thay đổi của CIFIX79 như trên. Test đích và mọi test/fixture hiện có giữ nguyên; không có incidental. `git diff --check` đạt; E/validation.json và E/self_review.md ghi kiểm tra cuối, selection-final.json giữ cùng 57 tệp/full=false sau hoàn thiện báo cáo. Checkout BASE được gỡ sau khi xác nhận không còn process dùng cwd đó. Không push/deploy/restart, cài gói, fetch mạng, đọc bí mật, agent con hoặc claim GPU. Commit cục bộ trên mac/CIFIX79, SHA lưu ở E/commit.json; báo cáo repo và E/CIFIX79_REPORT.md có cùng byte.

STATUS: GO
