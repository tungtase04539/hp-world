# CIFIX57 — kiểm tra NX256 trên Mac arm64

Base ghim: `04f5a2edfb7c179face33a9d4c338b34b130400e`; nhánh được giao: `mac/CIFIX57`. Cây làm việc sạch khi bắt đầu. Bằng chứng: `/Users/macstudio/hp-world-work/jobs-out/CIFIX57/`.

`server/test/nx256_http_abort.test.js` **đã xanh trên `04f5a2edfb7c179face33a9d4c338b34b130400e`**: đúng lệnh CI đạt **38/0/0** (đạt/hỏng/skip), exit 0, trước mọi sửa đổi. Theo mục 1 của CIFIX57, giữ nguyên mã chạy, fixture và toàn bộ test đã xanh.

## Nguyên nhân và giới hạn kết luận

Đã đọc `CLAUDE.md`, phần KNOWLEDGE liên quan, đặc tả NX256, failures/ids/culprit_log, phần adapter/test trong culprit.diff và log gốc được cấp qua MAC_ATTACH. Log Linux CI có **29/9/0**, exit 1: ca loader tại `server/test/nx256_http_abort.test.js:573` và tám ca loopback uWS đều nhận `loadUws() === null`; tám ca dừng ở admission tại `:514`, trước khi tạo transport. Cả 21 ca adapter xác định và tám ca loopback ws đạt. Vì vậy lỗi quan sát được là thiếu native admission, không phải assertion abort/body bị hỏng.

Diff thủ phạm thêm lifecycle HTTP và bộ test nhưng không thay loader `server/src/net/transport.js:39`, dependency hoặc lock. Ba tệp adapter/test/fixture hiện tại khớp từng byte với merge `0646045b08d2b1d0b4c630bc6d3ffdfd1426c5bc`; không có bằng chứng ai đã sửa mã NX256 sau merge. Sự khác biệt Linux/Mac phải được ghi rõ, không gọi kết quả xanh trên Mac là đã chữa Linux CI.

Đặc tả NX256 TASK 4 yêu cầu chạy ws và native uWS thật, không native skip/fallback; A0 bắt buộc `loadUws()` khác null. Trên Mac được giao, Node v24.22.2/darwin/arm64, ABI 137, dependency 20.71.0 nạp thật `uws_darwin_arm64_137.node`; native App và cache identity hợp lệ (`native.json`). Các ghi chép CIFIX35/43/44 đã xác định artifact Linux ABI137 cần GLIBC_2.38 trong hp-box glibc 2.36.

Kiểm tra trực tiếp bảng version/symbol ELF của binary Linux trong dependency được cấp cho Mac tìm thấy ba symbol `__isoc23_strtoull`, `__isoc23_strtol`, `__isoc23_strtoul` cần `libc.so.6 / GLIBC_2.38`. SHA-256 là `f351ea7c11b26012c91673947ada450ebe5ded104c0fcc3f0844d76f4997546c`, khớp artifact đã chẩn đoán ở CIFIX43 (`linux-elf.json`). Đây là đầu mối cụ thể, **không phải chẩn đoán đã xác minh lại cho lượt CI NX256**: log đính kèm không in `loadUws.error` hoặc hash binary Linux, và không có runner Linux được cấp trong công việc này. Không thực thi ELF Linux trên Mac.

Đối chứng Node riêng chỉ chặn lần nạp native dependency, vẫn cho fixture giả dùng cache của nó, tái tạo đúng **29/9/0** và chín tên lỗi của log CI (`blocked-native.log`). Nó chứng minh hình dạng lỗi khi native thiếu; không chứng minh nguyên nhân lịch sử hoặc một bản sửa. Bản thử chặn quá rộng ban đầu cũng chặn dependency giả, cho 23/15/0; giữ riêng ở `blocked-native-overbroad.log`, không dùng làm đối chứng CI.

Không có bản sửa runtime hợp lệ đã được chứng minh cần thiết trên base/Mac. Không đổi transport sang ws/auto, không skip native, không đổi dependency, ngưỡng hoặc kỳ vọng để giả kết quả xanh. Yêu cầu chung thêm ca mới fails-on-base không có lỗi đang tái hiện để áp dụng sau nhánh **đã xanh ⇒ không đụng** của mục 1. Không thêm lỗi ngoài phạm vi hoặc test giả đỏ; không gọi fault injection là hồi quy lịch sử hay ca red/green của bản sửa. GO chỉ cho nhánh đã xanh trên base/Mac, không tuyên bố đã chữa Linux CI.

## Kiểm thử

Mọi lệnh dài có timeout; chạy trong worktree được giao, dùng cổng loopback 0. Không chạy full suite.

| Lệnh | Exit | Đạt/hỏng/skip | Bằng chứng |
| --- | --- | --- | --- |
| `cd server && node --test --test-concurrency=1 test/nx256_http_abort.test.js` trước sửa | 0 | 38/0/0, 0 hủy/TODO | `base-ci.tap` |
| Cùng đúng lệnh CI sau công việc | 0 | 38/0/0, 0 hủy/TODO | `final-ci.tap` |
| `node E/native-probe.mjs` | 0 | Native App thật, cùng cache identity | `native.json` |
| `node --require E/block-uws.cjs --test --test-concurrency=1 server/test/nx256_http_abort.test.js` | 1, chủ ý | 29/9/0, 0 hủy/TODO | `blocked-native.log` |
| `node E/inspect-linux-elf.mjs` | 0 | Ba symbol versioned GLIBC_2.38; không chạy binary | `linux-elf.json` |

`E` trong lệnh là thư mục bằng chứng nêu đầu báo cáo. Lệnh CI được bọc bằng `timeout 360s`; native/ELF probe có timeout 30s. `identity-proof.json` đối chiếu SHA-256 với base cho adapter, test, fixture, router, package và lock; ba tệp NX256 đầu tiên còn được đối chiếu với merge thủ phạm. Tất cả khớp byte.

## Selector và đối chứng base/env

```sh
timeout 180s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 04f5a2edfb7c179face33a9d4c338b34b130400e --json --no-cache
TMPDIR=E/tmp timeout 1800s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 04f5a2edfb7c179face33a9d4c338b34b130400e --run --no-cache
```

Kế hoạch chọn **31/1616 tệp, full=false**, do đúng hai tệp tài liệu đổi; NX256 chạy riêng vì không có mã/test NX256 đổi. `TMPDIR` riêng giữ reporter và fixture tạm trong E. Ca E9 font thật được selector chọn đã chạy Chromium headless và đạt; không có đo GPU/perf. Các test Pages hiện có dùng dry-run/stub, không phát hành thật.

Selector exit **1**, hoàn tất cả bốn nhóm. Literal trong `test-select.log` và `TEST_SELECT.txt`:

```text
TEST_SELECT pass=522 fail=7 files=31 ms=801550 skip=1
```

Một skip có sẵn là `attached inputs and recorded CSV hash, when explicitly enabled` vì `R0_OV not set`; không thuộc NX256. Bốn nhóm lần lượt có 112/3/1, 136/2/0, 50/2/0 và 224/0/0 (đạt/hỏng/skip). Không có ca hỏng trong nhóm other; `script_hygiene` có 0 unallowed/stale findings.

Đối chứng dùng checkout detached của đúng base ghim tại `E/base`, cùng dependency cài sẵn qua symlink, `TMPDIR=E/tmp`. Chỉ chạy các ca đỏ được selector chọn; không dùng ref noibo hoặc đổi mã/test. Các lệnh dưới được bọc bởi `E/run-owned.mjs` với deadline và dọn descendants thuộc lượt chạy:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/fix2fu_watchdog.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-name-pattern '^I1e smoke timeout cleans a real detached grandchild before returning$' tests/v2/i1e_activation.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-name-pattern '^NX48 SHA-256 object-format repositories use their Git blob algorithm$' tests/v2/nx48_asset_manifest.test.mjs
node --test --test-name-pattern '^(kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD|deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản)$' tests/pages/build_pages.test.mjs
```

| Tệp selector đỏ | Đối chứng trên base ghim | Phân loại / bằng chứng |
| --- | --- | --- |
| `tests/fix2fu_watchdog.test.mjs` | Cùng ba tên ca, cùng `ENOENT: scandir '/proc'`; fixture tiếp tục chạy sau lỗi nên helper dừng ở deadline 6s, exit 124 | **base/env**; `base-watchdog-confirm.log`, `.json` |
| `tests/v2/i1e_activation.test.mjs` | Ca detached-grandchild chọn riêng: 0/1/0, cùng `ENOENT: scandir '/proc'` | **base/env**; `base-i1e-confirm.log` |
| `tests/v2/nx48_asset_manifest.test.mjs` | Ca SHA-256 chọn riêng: 0/1/0, exit 1; cùng `i1_manifest_pin_invalid`, actual false / expected true | **base/env**; `base-nx48.log`, `.json` |
| `tests/pages/build_pages.test.mjs` | Hai ca chọn riêng: 0/2/0, exit 1; cùng 1.948 source-context findings theo đúng thứ tự; dry-run actual exit 1 / expected 2 | **base/env**; `base-pages.log`, `.json`, `selected-base-comparison.json` |

Watchdog và I1e của selector được dọn fixture sau khi lỗi `/proc` đã được ghi; không biến timeout/cleanup thành pass. PID, start identity, cwd và bằng chứng ownership được lưu trong `process-cleanup.jsonl`, `process-observed.json` và các tệp `base-*.observed.json`/`.cleanup.json`/`.recovery.json`. Các lần phát triển helper gặp race khi process đã thoát/zombie được giữ lại; đối chứng dựa vào lỗi test thực, không vào lỗi helper. Lượt base watchdog còn có lỗi cấp tệp do bị dừng ở deadline; không đếm nó thành ca hành vi mới. Prototype đầu chưa lưu đầy đủ chain của các fixture đã reparent; giới hạn bằng chứng đó được ghi rõ trong cleanup journal. `process-observer-result.json` xác nhận selector không còn descendant sống. Những lỗi base/env này không phải lý do NO-GO cho bàn giao tài liệu.

`selected-base-comparison.json` kiểm từng tên và loại lỗi của cả bảy ca, so toàn bộ 1.948 findings của kế hoạch và dry-run với base, cùng actual/expected của NX48 và Pages. `verification-summary.json` xác nhận 38/0/0 trước/sau, fault injection khớp chín tên CI và phạm vi chỉ có hai tệp tài liệu. Không sửa những test hoặc lỗi có sẵn ngoài phạm vi này.

## Thay đổi và phạm vi

- `docs/CIFIX57_REPORT.md:1`: ghi kết quả tái hiện, phân loại lỗi admission và giới hạn nghiệm thu.
- `KNOWLEDGE.md:1`: bổ sung bài học phân biệt native admission trên Mac với Linux CI.
- Không đổi mã chạy, fixture hay test nào; không sử dụng ngoại lệ sửa test sai. Không có kỳ vọng cũ → mới.
- Không có incidental edit. Không sửa asset/ASSETS_SHA, tools/ai, package/lock/config/CI; không cài gói, fetch mạng, tạo tác tử con, push hoặc deploy.

`git diff --check` đạt. Hai bản `docs/CIFIX57_REPORT.md` và `E/CIFIX57_REPORT.md` giống byte; chỉ bàn giao KNOWLEDGE và báo cáo trên nhánh được giao. Checkout base tạm và hai symlink dependency tự tạo đã được dọn sau khi kiểm không còn process giữ cwd trong đó (`base-cleanup.json`, `base-remove.log`). Không có mã chạy hoặc test mới cần nghiệm thu red/green. Trạng thái dưới đây áp dụng cho nhánh **đã xanh trên base hiện tại**; native admission của Linux CI vẫn cần chạy lại trên runner Linux với dependency tương thích.

STATUS: GO
