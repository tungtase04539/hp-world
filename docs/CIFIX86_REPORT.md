# CIFIX86 — tách chứng minh snapshot boot khỏi thay đổi độc lập

Base duy nhất: `5e6e37ad7fe1576c4db716109e83690b486382d6`; nhánh `mac/CIFIX86`; native Darwin arm64, Node `v24.22.2`. E = `/Users/macstudio/hp-world-work/jobs-out/CIFIX86`. Đã đọc CLAUDE.md, KNOWLEDGE.md liên quan, docs/CIFIX80_REPORT.md và các input MAC_ATTACH. Không dùng ref noibo cục bộ.

## Nguyên nhân và bằng chứng ngoại lệ sửa test sai

Đúng lệnh CI trên base: **0 đạt / 1 hỏng / 0 skip**, exit 1, `live main.js pin`; actual `575f379fdaf6efcde5d97e0e3a2eb17c360b1b321594ce234905114053e20d44`, expected `0d89a380685bd4da3ca1d333914ad2279738a2bd03bdb5774578da1b186105ec`. Không có test đích đã xanh để bỏ qua.

CIFIX80 đã repin toàn tệp nhưng lần gộp tiếp theo lại làm pin main lỗi thời. Ba hunk main từ merge CIFIX80 `d353850399b1960e479313bff13804a882441d6b` tới base chỉ gồm NQOD1 (import, lựa chọn/preload trang phục có guard) và LINHSEATFU (applyPose dùng footSurfaceY). `docs/NQOD1_REPORT.md:39` ghi preload chỉ bật theo nqEnabled và saved on; `docs/LINHSEATFU_REPORT.md:11` yêu cầu đổi ground sang footSurfaceY. Hoàn nguyên các hunk này để giữ hash cũ sẽ phá thay đổi đã duyệt.

OPSQFUF không sửa main.js. Nó làm lệch snapshot world ban đầu; vòng 2 là cùng lỗi miền pin, nay lộ ở main sau các thay đổi độc lập. Không quy ba hunk main cho merge thủ phạm OPSQFUF.

Đặc tả OPSQFUF đính kèm, Finding 1 yêu cầu “paint a 512 px canvas, joints ~6 px wide”; Finding 2 yêu cầu giảm tam giác, Finding 3 sửa màu thân cột. Culprit chỉ có hai hunk world cho lát sân/đài phun. `docs/RG2FFUFU_REPORT.md`, F1, xác định điều kiện neutrality là không đổi import/loader/fetch/guard và legacy Đồ Sơn; đó là chứng minh của snapshot đã duyệt, không phải cấm mọi thay đổi boot về sau. CIFIX69 cũng đã tách chứng minh byte M1c lịch sử khỏi scan biên hiện tại.

E/source_review.mjs và source-review.json chứng minh nguyên byte block Đồ Sơn **2.957 byte**, SHA-256 `b2224306a725a4cadfc3e8ea59be03e4a8e03383e6558620a3f3db0b6a7845dd`, cùng hai dòng Đồ Sơn ngoài block giống nhau ở culprit^1, culprit, merge CIFIX80 và base. World hiện tại vẫn khớp pin `722b5e810be769c4f34f8c3b12db77dc3aa0d3f2444451359e0a4f8b8ae6e4c0`. Toàn bộ diff nguồn đã lưu ở E/culprit-world.diff và main.js-since-reviewed.diff.

| Test được sửa | Kỳ vọng cũ → mới | Bằng chứng và điều kiện vẫn được kiểm |
| --- | --- | --- |
| doson_rg2ffufu_boot | SHA toàn main/world hiện tại → SHA toàn hai blob tại merge CIFIX80 cố định, cộng bảo vệ phần Đồ Sơn hiện tại | Giữ đúng hai hash cũ, không repin. Snapshot khớp fixture thật; phần legacy và mọi dòng Đồ Sơn ngoài block phải giống nguyên byte. Cả main/world cấm doson.js và doson_loader.js; thiếu Git history phải fail. Các thay đổi OPSQFUF/NQOD1/LINHSEATFU độc lập được giữ nguyên. |
| CIFIX80 ca chấp nhận | Đọc fixture thật và đòi current toàn tệp → đọc cùng fixture thật, chạy guard theo snapshot review | Sửa duy nhất miền byte sai của oracle; không dùng hash tính từ đầu vào làm kỳ vọng. |
| CIFIX80 ca pin âm | Sửa byte live bất kỳ → sửa byte snapshot đã review | Giữ cả hai tệp và mọi đối chứng pin thiếu, sai, lẫn lịch sử; thay byte snapshot vẫn đỏ. Byte legacy live có đối chứng riêng ở CIFIX86. |
| CIFIX80 ca module edge | Hash live tính lại rồi chèn cạnh world → giữ snapshot cố định rồi chèn cùng bốn cạnh world | Vẫn từ chối cả hai module × import tĩnh/động tại đúng assertion biên. CIFIX86 thêm bốn cạnh main. |

Đây là ngoại lệ sửa test sai theo mục 3 của task; không sửa runtime để ép về snapshot cũ. Không thêm skip, nới ngưỡng, bỏ ca hoặc thay pin. Phạm vi snapshot là hữu hạn; các thay đổi độc lập ngoài phần Đồ Sơn tiếp tục do test tính năng tương ứng kiểm.

## Thay đổi

- `tests/doson_rg2ffufu_boot.test.mjs:9`: xác thực snapshot review bằng Git/SHA, scan cả hai nguồn live và so phần legacy fail-closed.
- `tests/doson_cifix80_live_pins.test.mjs:5`: giữ ba nhóm assertion, chuyển mutation byte sang miền snapshot đúng.
- `tests/fixtures/doson_m1c/boot_guard.mjs:1`: harness chạy callback CI thật với nguồn/fixture/Git blob thật và đầu vào cô lập; không viết runtime.
- `tests/doson_cifix86_boot_scope.test.mjs:1`: sáu ca regression; self-load register đầu tệp, import động sau đó.
- `KNOWLEDGE.md:1`: thay thế hướng dẫn repin lặp lại bằng miền chứng minh đúng, cập nhật lại hai hướng dẫn cũ và ghi bẫy census Mac.
- `docs/CIFIX86_REPORT.md:1`: báo cáo này; E/CIFIX86_REPORT.md và E/docs/CIFIX86_REPORT.md có cùng nội dung.

## Kiểm tra trước/sau

Mỗi lệnh có timeout; mọi test_select có timeout ít nhất 5.400 giây. Không chạy full suite. Số liệu là đạt/hỏng/skip.

| Lệnh | Trước | Sau |
| --- | --- | --- |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/doson_rg2ffufu_boot.test.mjs` | 0/1/0 | **1/0/0**, exit 0 |
| `node --test tests/doson_cifix86_boot_scope.test.mjs` | 0/6/0 | **6/0/0**, exit 0 |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/doson_cifix86_boot_scope.test.mjs` | 0/6/0 | **6/0/0**, exit 0 |
| Bộ khu vực bên dưới | 65/2/0 | **66/1/0**, một lỗi OPSQ kế thừa |

Bộ khu vực: `node --import ./tests/net/register.mjs --test --test-concurrency=1` với `tests/doson_cifix80_live_pins.test.mjs tests/doson_flagoff.test.mjs tests/doson_cifix69_flagoff.test.mjs tests/doson_cifix79_pin_domains.test.mjs tests/doson_loader.test.mjs tests/doson_runtime.test.mjs tests/opsq_square_ground.test.mjs tests/foot_surface.test.mjs tests/gfx_gbfxc_rng.test.mjs tests/nx142_lm_budget.test.mjs`.

Regression được kiểm đỏ trước sửa bằng E/replay_base.mjs, rồi kiểm lại đúng byte cuối trong lượt base sạch của E/replay_failures.mjs: **0/6/0** ở cả plain/preload, lỗi gốc main hash (không lỗi loader). E/base-new-proof.json ghi hash regression `92de7023e7649399b04b516efca34cc778ea9ffb58ea7aa5a0e9116da823a06d`, trackedDiff rỗng và phục hồi đúng byte candidate trong finally. Các log base_new_final_*.log là bằng chứng fails-on-base của đúng byte test cuối.

Ba tệp guard/CIFIX80/CIFIX86 cùng chạy plain đạt **10/0/0** (E/final_own_plain.log). CIFIX80 chuyển từ **2/1/0** trên base sang **3/0/0**; mọi đối chứng byte/pin tiếp tục bắt đúng nhánh lỗi. E/before_*.log và after_*.log lưu đầu ra đầy đủ. OPSQ kế thừa dừng ở `tests/opsq_square_ground.test.mjs:98`, cùng actual `4ebcc8314a8959c960e6ca6a6d1ff4178801e694feb6df700f0dcb8fc9fc2441` và expected `36d3cfb5970d109b770c9d8ae2e7b4d622acd247533e12130eaae768fd6b9c00` trước/sau; không sửa test hoặc fixture khu vực đó.

Chẩn đoán census: `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/e10_hermetic_census.test.mjs tests/cifix73_hermetic_fixtures.test.mjs` đạt/hỏng/skip **5/2/0**, hai lỗi cùng đầu vào NQOC không khai báo môi trường; sau đó được đối chứng riêng trên base bên dưới. Timeout 600s; E/census_followup.log.

## Selector, lỗi kế thừa và kiểm cuối

Preflight CLI `timeout 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 5e6e37ad7fe1576c4db716109e83690b486382d6 --json --no-cache` ghi:

```text
TEST_SELECT_INFO base=5e6e37ad7fe1576c4db716109e83690b486382d6 changed=6 selected=1785/1785 full="tests/fixtures/doson_m1c/boot_guard.mjs được 59 test dùng (> 40)"
SELECTOR_FULL_SKIPPED: helper được quét bởi hơn 40 test; task cấm full suite.
```

E/select_scope.mjs dùng đúng exports reach/modesOf/stemOf/stemHits của selector cho từng tệp đổi. Per-file counts: KNOWLEDGE 42, report 39, CIFIX80 54, CIFIX86 54, guard 56, helper 59. Hợp **65** tệp bằng chính selectedBeforeFull; thêm các regression khu vực thành **73**. Bỏ watchdog không sửa khỏi seeds tường minh để giữ Darwin quarantine, còn **72** seeds; CLI mở rộng thành **114** tệp. Manifest và coverage ở E/scoped-selection.json.

Lệnh chạy qua launcher có timeout 6.000 giây, TMPDIR riêng trong E:

```text
timeout 6000s python3 /Users/macstudio/hp-world-work/jobs-out/CIFIX86/run_selector.py
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 5e6e37ad7fe1576c4db716109e83690b486382d6 --files-from /Users/macstudio/hp-world-work/jobs-out/CIFIX86/scoped-files.txt --run --no-cache --test-timeout 300000
```

CLI ghi base=files vì --files-from, tập gốc được tính từ base ghim ở trên. Lượt queued đầu chưa chạy test đã được dừng riêng PID selector của phiên sau kiểm ancestry/cwd để bỏ watchdog khỏi seeds; E/selector-queued-cancel.json giữ kiểm tra. Lượt chính chờ **1.200.012 ms**, rồi tự chạy theo chính sách overflow của selector. Không lấy chờ slot làm lý do NO-GO.

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là quarantine host có sẵn, base/env, Linux CI chạy lại. Còn **113** tệp thực chạy, exit 1 (E/selector.log):

```text
TEST_SELECT pass=1334 fail=26 files=113 ms=1407847 skip=17
```

17 skip/TODO thuộc test hiện có; không thêm skip. E9 real-font atlas đã chạy **headless** theo selection và đạt; các gate của bản sửa chỉ dùng Node. Các ca deploy hiện có dùng fixture/stub cục bộ; không phát hành thật. Không nhận chứng nhận GPU/perf từ lượt này.

## Đối chứng 13 tệp đỏ

`timeout 6000s node /Users/macstudio/hp-world-work/jobs-out/CIFIX86/replay_failures.mjs` chạy đúng 13 tệp đỏ riêng lẻ trên candidate rồi base. Lấy slot sau 1 ms và giữ cùng slot cho cả hai cây. Mỗi tệp có timeout launcher 900s, giữ `--test-timeout=300000`; root/net/v2 có register, Pages chạy plain. Argv, TAP và JSON từng tệp ở E/replays/*-command.json, *.tap, *.json.

Script lưu/hash sáu tệp candidate, khôi phục index/worktree về đúng base và xác nhận `git status --porcelain` rỗng trước lượt base; cuối cùng phục hồi nguyên byte candidate trong finally. E/replay-results.json cũng chứng minh mọi tệp đỏ giữ nguyên byte so với base. Tổng candidate **112/26/0**, base đầu **113/25/0**; khác một ca NX188 có dao động, được kiểm riêng bên dưới.

| Tệp (dưới tests/) | Candidate P/F/S | Base đầu P/F/S | Phân loại |
| --- | --- | --- | --- |
| cifix73_hermetic_fixtures.test.mjs | 3/1/0 | 3/1/0 | base/inherited: cùng miss NQOC box default path |
| e10_hermetic_census.test.mjs | 2/1/0 | 2/1/0 | cùng miss tests/nqo/nqoc_build.test.mjs |
| net/nx77_traffic_fixture_isolation.test.mjs | 5/1/0 | 6/0/0 | base/env intermittent; đối chứng bổ sung bên dưới |
| nx20_hermetic_inputs.test.mjs | 23/3/0 | 23/3/0 | census NQOC và G5b số thực ARM, gồm ca cha/con |
| nx225_hermetic_census.test.mjs | 3/2/0 | 3/2/0 | cùng hai census E10/NX20 |
| nx86_mackit_negative_fixture.test.mjs | 2/4/0 | 2/4/0 | base/env: supervisor/prctl của Linux |
| opsq_square_ground.test.mjs | 12/1/0 | 12/1/0 | base/inherited: provenance nguồn capture cũ |
| pages/build_pages.test.mjs | 32/2/0 | 32/2/0 | base/inherited: cùng danh sách refusal plan/deploy |
| pages/cifix76_rg4a_oracles.test.mjs | 3/2/0 | 3/2/0 | cùng provenance OPSQ cũ |
| tools/tsport_test_select.test.mjs | 14/2/0 | 14/2/0 | base/env: fixture job/slot, job thực CIFIX86 |
| v2/i1e_activation.test.mjs | 10/1/0 | 10/1/0 | base/env: scandir /proc trên Darwin |
| v2/nx07_migration_scope.test.mjs | 1/2/0 | 1/2/0 | base/env: admission supervisor Linux |
| v2/nx75_migration_fixture_lifetime.test.mjs | 2/4/0 | 2/4/0 | base/env: cùng startup-held/admission Linux |

**25 ca khớp ngay:** 24 error signature nguyên văn; một ca TSPORT cần chuẩn hóa chỉ timestamp, pid=, wait_ms và held_ms trong log. Giữ nguyên job=CIFIX86, slot, regex, operator, giá trị hash và số thực; actual/expected khác ngoài các trường nhiễu đã nêu đều bị từ chối. E/failure-comparison.json giữ từng phép so.

**NX188:** E/nx77_trials.mjs chạy cố định năm lượt toàn tệp trên mỗi cây: cả candidate và base đều **5 × 6/0/0**, không bỏ lượt nào. Sau đó chạy cố định năm lượt cùng ca cô lập trên mỗi cây bằng `--test-name-pattern=^NX188 native process evidence includes ownership, RSS and explicit memory availability$`: candidate **2 xanh / 3 đỏ**, base sạch **1 xanh / 4 đỏ**, mỗi lượt đúng một ca, không skip. Các lệnh launcher:

```text
timeout 5400s node /Users/macstudio/hp-world-work/jobs-out/CIFIX86/nx77_trials.mjs
timeout 5400s node /Users/macstudio/hp-world-work/jobs-out/CIFIX86/nx77_trials.mjs --isolated
```

Lượt đầu thoát 1 vì assertion chẩn đoán đòi thấy lỗi base nhưng năm lượt toàn tệp đều xanh; giữ nguyên kết quả đó. Lượt cô lập thoát 0 sau đủ mười lượt. Cả bảy lần cô lập đỏ khớp ca selector/candidate ban đầu: `cleanup.owned.length=1 < 3`, actual=false, expected=true, cùng mã lỗi/vị trí; IPC đã báo cây ba tiến trình. Chỉ chuẩn hóa telemetry JSON không phải giá trị assertion: clock/PID/start/state/RSS đo được; giữ đúng số hàng owned=1 và ngưỡng 3. Assertion owned nằm trước assertion RSS, RSS của mọi ca đỏ đều dương. Mọi blob test/fixture/runtime ở đây giữ nguyên byte. Đây là lỗi lấy mẫu tiến trình có dao động trên Mac, được tái hiện thật ở base; không gọi lượt base đầu là đỏ. E/nx77-trials.json, nx77-isolated-trials.json và toàn bộ TAP/facts lưu cả xanh lẫn đỏ.

I1e để lại hai timer fixture sau lỗi /proc ở cả selector và mỗi lượt đối chứng. Chỉ thu hồi PID của chính phiên sau kiểm mới ancestry, start time và cwd trong worktree/E; trường hợp pid file đã bị test xóa dùng descriptor child.log trong scratch sở hữu để xác minh nguồn gốc. E/selector-manual-signals.jsonl, candidate-10-signals.jsonl và base-10-signals.jsonl ghi từng phép kiểm/signal. Selector và các launcher kết thúc không còn descendant sống; không signal tiến trình job khác.

Theo MAC TEST RULE, các lỗi base/inherited và base/env đã chứng minh ở trên không làm deliverable này NO-GO. CI Linux chạy lại sau merge. Không có lỗi ở test mới/thay đổi của CIFIX86.

## Kiểm cuối và commit

E/final-audit.json và self_review.md kiểm sáu tệp đúng phạm vi, runtime/asset/tool và hai fixture pin nguyên byte, hash regression đúng bản đỏ trên base, không skip mới, whitespace sạch và các bản report giống nhau. Không chạy thêm bộ test sau khi gate cần thiết đã đủ; chỉ kiểm tĩnh/phạm vi sau khi hoàn thiện tài liệu.

Commit cục bộ trên `mac/CIFIX86`; SHA cuối lưu ở E/commit.json. Các report repo/E giữ cùng byte và cùng dòng trạng thái cuối.

Incidental: không có. Không đổi production, asset/ASSETS_SHA, tools/ai hoặc công cụ text guard; không child agent, cài gói, fetch mạng, push, deploy, release hay restart máy chủ. Chỉ commit trên nhánh hiện tại.

STATUS: GO
