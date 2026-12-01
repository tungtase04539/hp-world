# CIFIX69 — khôi phục guard flag-off Đồ Sơn sau SC07R

Base ghim: `2c1d0ef11a86459125499f9d3d0bd9e04ff93685`; nhánh `mac/CIFIX69`; máy native Darwin arm64. E = `/Users/macstudio/hp-world-work/jobs-out/CIFIX69`. Không dùng ref noibo cục bộ. Đã đọc CLAUDE.md, KNOWLEDGE.md phần kiểm thử/fixture, đặc tả SC07R và toàn bộ tư liệu lỗi được cấp, cùng docs/M1c_REPORT.md, docs/SC07R_REPORT.md và hợp đồng Đồ Sơn.

## Nguyên nhân gốc và ngoại lệ sửa test sai

Đúng lệnh CI trên base hiện tại tái hiện **1 đạt / 1 hỏng / 0 skip**, exit 1. Test đầu so hash nguyên byte của năm tệp boot hiện tại với snapshot M1c. Nó dừng ở main.js: kỳ vọng `c70b78ad7e3afaa4993c4cb0007ffc30f72cc29ab3c2b34a805bbaac21f07618`, thực tế base hiện tại `1f5deea099df622cf8e1993fffffdd42accfbf55b1ae4f77bab0d6ad1911c9bf`. Log CI đính kèm ở e2dc82e có `483beb30354a7c15bb09de105fe494263c5215648fd505619b291fe74d354c48`; khác biệt có thật giữa hai revision, không phải chập chờn.

Ngoại lệ sửa đúng **một test**: `M1c flag-off leaves boot bytes and the module import boundary intact`. Bằng chứng yêu cầu và giá trị cũ → mới:

- Đặc tả gốc SC07R TASK 2 bắt buộc: “ONE block” giữa dấu `SCHOOLS2011:begin legacy` và `SCHOOLS2011:end`, “Inside `if (SCHOOLS_ON) { … }`”, “OFF ⇒ zero work”. A4 bắt buộc `0 removed lines`, toàn bộ dòng thêm nằm trong marker legacy. Do đó world.js phải đổi byte nhưng tính năng trường OFF vẫn không làm việc mới.
- `culprit.diff` và Git độc lập khớp: bf2da30 thêm đúng **100 dòng**, không xóa dòng nào trong world.js. Xóa duy nhất block legacy này khỏi blob bf2da30 cho kết quả bằng byte blob parent thứ nhất. Đây là thay đổi trường học được đặc tả yêu cầu; hoàn tác runtime để giữ hash M1c sẽ khôi phục cổng/collider cũ chắn trường.
- docs/M1c_REPORT.md, A4 ghi “diff sáu tệp boot từ BASE exit 0”; phần đầu ghi “Mã chỉ được nối khi caller chủ động import và gọi với `?doson=1`; hook main chờ R1h”. Đây là hợp đồng **delta của M1c**, không phải lệnh cấm thay đổi boot bởi mọi việc sau đó. `git diff 1b03aa7^1 1b03aa7 --` năm tệp snapshot rỗng; cả hai phía merge M1c khớp cả năm hash gốc.
- Sau SC07R, LTSTADa chủ đích thêm `world.decks?.pushOutBelow(p,r)` vào resolveAll (docs/LTSTADa_REPORT.md, phần decks); V2FIX1 chỉ quảng bá CAPS.V2 khi `v2Online(gameCtx)` (docs/V2FIX1_REPORT.md, census). `post-m1c-main.diff` chứng minh đúng hai dòng này đổi; main.js không tham chiếu module Đồ Sơn. Không sửa chúng để ép hash lịch sử.

| Tệp | Hash snapshot M1c (= parent và merge M1c) | Hash sau đúng merge SC07R |
|---|---|---|
| js/mapdata.js | d46ee4661d6eda89176df0f5f1d8015a1a04d9375938c6fe9b23c0d9d61d9fe0 | giữ nguyên |
| index.html | bb78bfb89abf40fd7e57ed11d0ad38bedf9aee230f663aec112b4da6c907b599 | giữ nguyên |
| js/main.js | c70b78ad7e3afaa4993c4cb0007ffc30f72cc29ab3c2b34a805bbaac21f07618 | giữ nguyên |
| js/world.js | acba4d989889d9467b4ad68ef359272bda9c4f544617ecb8948be28c4b42b04a | 731cd86e6a2347e1edd0597c778ac1d25a18530cdadea5334680aea81bb2d7f9 |
| js/traffic.js | ed9f3721d72cc9392c623c6d5ca54a4331a43435fb9df9cd8c4cc9a6e59ffcb0 | giữ nguyên |

Kỳ vọng sửa: **năm hash giữ nguyên**, áp cho parent thứ nhất và merge M1c bất biến `1b03aa732954b515303fb628df0e794620528f0a`; biên import áp cho toàn bộ JS **hiện tại** và index.html. Thay đổi số byte do các tính năng độc lập được chấp nhận, mọi tham chiếu vào `doson.js`/`doson_loader.js` ngoài chính hai module vẫn bị từ chối. Không repin theo HEAD, không bỏ hash, không skip hoặc nới ngưỡng. Test Pages thứ hai giữ nguyên từng byte. Đây là sửa oracle sai theo ngoại lệ của nhiệm vụ, không sửa runtime SC07R.

E/source-audit.json lưu toàn bộ hash tại M1c parent/merge, thủ phạm, e2dc82e và base dispatch. E/source-audit.mjs tái lập kiểm chứng bằng Git với timeout, không mạng. E/sc07r-world.diff, E/m1c-boot.diff (rỗng), E/post-m1c-main.diff và E/boot-change-merges.txt giữ nguồn đối chiếu. Audit còn xác nhận guard base giống byte guard ở thủ phạm và fixture hash chưa đổi từ M1c.

## Thay đổi

- `tests/doson_flagoff.test.mjs:13`: giữ hash fixture, kiểm cả hai phía merge M1c; timeout Git 30 giây và maxBuffer 8 MiB cho blob world.js. Khai báo đầu vào qua `gitHas` từ env_gate, assert lịch sử bắt buộc; thiếu object gây lỗi, không fetch/fallback/skip. `phaseD/noibo_ci.mjs:423`–429 tạo repo CI bằng alternates tới Git objects mount read-only rồi checkout revision, nên CI có các object này sẵn; chỉ đọc mã CI, không chạy script vận hành.
- `tests/doson_flagoff.test.mjs:24`: quét biên import hiện tại, thêm index.html để tiếp tục bắt script HTML nạp runtime. Giữ nguyên kiểm tồn tại hai module, whitelist hai module, cấm Three/DOM/setInterval và phép chọn Pages.
- `tests/doson_cifix69_flagoff.test.mjs:1`: tự nạp register ở statement đầu, chạy nguyên thân guard hiện có qua fixture tách lịch sử/working. Bốn test: chấp nhận thay đổi trường/boot độc lập; bắt sửa byte ở cả hai revision × năm tệp và từ chối thiếu lịch sử; bắt 22 tham chiếu trực tiếp/dynamic/script ở năm tệp boot và bridge; bắt bốn lỗi loader Three/document/window/setInterval. Kiểm loại assertion để lỗi hash không được giả làm thành công của kiểm biên import. Tổng 37 đối chứng âm, không process con hay browser trong test mới.
- `KNOWLEDGE.md:1`: ghi nguyên nhân và bẫy scope của snapshot byte.

Không đổi runtime, asset, ASSETS_SHA, content, công cụ AI, bộ quét chữ hay build_pages. Không cài gói, tải mạng, push/deploy/restart, không agent con. Incidental: chưa có.

## Kiểm thử trước/sau

Mọi lệnh chạy tại gốc worktree; lệnh dài có timeout. Test selector luôn dùng timeout ít nhất 90 phút; không chạy full suite.

| Lệnh (sau tiền tố timeout) | Trước sửa đạt/hỏng/skip | Sau sửa đạt/hỏng/skip | Log tại E |
|---|---|---|---|
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/doson_flagoff.test.mjs` | 1/1/0 | 2/0/0 | before-doson_flagoff.tap, after-doson_flagoff.log |
| `node --test --test-concurrency=1 tests/doson_flagoff.test.mjs` | không chạy lại | 2/0/0 | after-doson_flagoff-plain.log |
| `node --test --test-concurrency=1 tests/doson_cifix69_flagoff.test.mjs` | 1/3/0 | 4/0/0 | base-new-regression-plain.log, after-new-regression-plain.log |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/doson_cifix69_flagoff.test.mjs` | 1/3/0 | 4/0/0 | base-new-regression-preload.log, after-new-regression-preload.log |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/doson_loader.test.mjs tests/doson_runtime.test.mjs tests/schools/sc07_integration.test.mjs tests/schools/sc07r_legacy.test.mjs` | 37/2/0 | 37/2/0 | before-area-regressions.log, after-area-regressions.log |

Regression mới được chạy trước khi sửa guard, khi mọi tệp tracked vẫn bằng base ghim. Sau khi thêm khai báo env_gate, bản regression cuối được chép nguyên byte sang checkout detached ở E/base (chỉ thêm test mới, không sửa guard/production base): vẫn 1/3/0 cả plain/preload, log `base-final-regression-{plain,preload}.log`. Ca đầu đỏ bằng assertion khi thêm SC07R vào world.js (không phải import/SyntaxError/timeout/skip). Hai ca còn lại chỉ ra thiếu kiểm hai phía lịch sử và việc lỗi hash che kiểm biên import. Không gọi đối chứng lịch sử là fails-on-base: đây là đỏ trên đúng base dispatch.

Hai lỗi trường học trước/sau sửa là `SC07 flag-off source identity and zero new text or brand findings` và `SC07R filters lightboxes by world centre and keeps text scans empty`: cùng actual `2216e6f14ae18ad4ebbe7f0016f40d49daa4a24c68061a878e4f0a82202f4151`, expected `1a81bb4f0d192907bd4b42dc3ed4e050682534f2e8abc58d91447191f36f9f9a`. Đây là hash nền kế thừa, ngoài test đích; không sửa hai test đó. Các kiểm runtime trường ON/OFF, collider, KEEP/REMOVE, root động và dải FC đều đạt cả trước và sau. Riêng 18 ca loader/runtime Đồ Sơn đạt 18/0/0 ở cả hai lượt.

## Selector, lỗi nền và kết quả cuối

Lệnh bắt buộc đã chạy, exit 1 (lỗi nền bên dưới):

```sh
timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 2c1d0ef11a86459125499f9d3d0bd9e04ff93685 --run
```

```text
TEST_SELECT_INFO base=2c1d0ef11a86459125499f9d3d0bd9e04ff93685 changed=4 selected=57/1738 full=no graph_ms=573 parsed=5064 reparsed=0
TEST_SELECT pass=783 fail=55 files=56 ms=947039 skip=10
```

E/test-select.log giữ nguyên stdout/stderr. Có chờ suất 210519 ms (`TEST_SELECT_WAIT`), timeout đủ 90 phút; không coi chờ là lỗi. Một tệp được primer cách ly: `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` do /proc/cleanup trên Darwin, base/env, CI Linux chạy lại. 56 tệp thực chạy, 10 subtest skip có sẵn; test đích và test mới không skip. Không chạy full suite, không cần SELECTOR_FULL_SKIPPED. E/selection.json và E/final-selection.json đều chọn cùng 57 tệp, full=false. Giữ các test do selector chọn, kể cả đường kiểm QA hiện có; không tự thêm browser/GPU gate hoặc kết luận GPU.

Lượt selector thấy khai báo lịch sử M1c mới chưa qua census E10. Đã sửa tại test đích bằng import/use `gitHas` và assertion bắt buộc, không sửa E10 hay thêm allowance/skip. Tái kiểm cuối `timeout 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/doson_flagoff.test.mjs tests/doson_cifix69_flagoff.test.mjs tests/e10_hermetic_census.test.mjs` đạt **8/1/0**: sáu ca của deliverable đạt, E10 chỉ còn đúng hai entry `tests/pages/txp2c_modules.test.mjs` và `tests/tools/test_select_core.test.mjs` như BASE. E/final-target-census.log và E/base-e10.log chứng minh payload đó giống nhau. Plain target + regression đạt **6/0/0** ở E/final-plain.log. Các lượt riêng trong bảng trước/sau đã được chạy lại trên mã cuối.

Đối chứng BASE detached đúng SHA ghim, dùng dependency có sẵn qua symlink, không cài/thay dependency hay fetch. Chỉ chạy lại **12 tệp đã đỏ trong selector**, không chạy lại cả selector/full suite:

- `timeout 5400 node E/launch-base-selected.mjs`: wrapper ghi PID sở hữu rồi gọi `node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap --test-timeout=180000` với đúng 10 tệp trong E/base-failure-inputs.txt, cwd E/base. **35/52/0**, exit 1; E/base-selected.log và E/base-selected-process.json giữ lệnh đầy đủ. Timeout từng tệp không kích hoạt; lỗi I1e được dọn như bên dưới.
- `timeout 1200 node --test --test-concurrency=2 --test-reporter=tap tests/pages/build_pages.test.mjs tests/pages/rg4e_ui_text.test.mjs`, cwd E/base: **43/3/0**, exit 1; E/base-pages.log. Các test Pages chỉ dùng kế hoạch dựng/dry-run với fixture/stub, không phát hành hay gọi Wrangler thật.
- Một preflight `--files-from` trên BASE đề xuất 64 tệp; không chạy lựa chọn mở rộng đó. Đối chứng dùng danh sách lỗi tường minh ở hai lệnh trên.

| Tệp / nhóm | Bản ghi lỗi selector | Kết quả BASE |
|---|---:|---|
| e10_hermetic_census | 1 | Hai entry cũ thiếu contract; payload cuối khớp BASE |
| net/nx79_road_scope_lifetime | 1 | Cùng inventory actual 14 / expected 42 |
| nx86_mackit_negative_fixture | 4 | Cùng lỗi Python prctl không có trên Darwin |
| v2/g3a_isolation, v2/g3c_isolation | 4 | Cùng NX21_UNKNOWN_EDGE tại lm/index.js, import động tới port/crane.js; gồm lượt consumer lồng |
| v2/g4d_isolation | 1 | Cùng danh sách incoming food edges |
| v2/i1e_activation | 1 | Cùng ENOENT scandir /proc |
| v2/nx07_migration_scope | 2 | Cùng supervisor đòi Linux /proc và prctl |
| v2/nx21_port_isolation | 34 | 33 bản ghi lỗi khớp; parent cùng 30 subtests failed |
| v2/nx75_migration_fixture_lifetime | 4 | Cùng lỗi startup/supervisor Darwin |
| pages/build_pages | 2 | Cùng refusal kế hoạch phát hành/dry-run |
| pages/rg4e_ui_text | 1 | Cùng residual oracle giữ hai chữ RG2 đã hết finding |

E/compare-base.mjs và E/base-comparison.json đối chiếu **54/54** bản ghi có vị trí/tên theo thông báo lỗi trước stack, giữ diff assertion/giá trị; chỉ chuẩn hóa root, hậu tố scratch, thời gian và dòng trống. Parent NX21 khớp số 30 ca con, thành đủ **55** counter lỗi. TAP còn in lặp hai diagnostic G3a/G3c; không coi đó là lỗi mới. Lỗi E10 của lượt selector trung gian được lưu riêng, dùng kết quả E10 tái kiểm thật sau sửa contract để đối chiếu cuối; không che hay sửa log thô. Đây là lỗi base/inherited (các lỗi /proc/prctl là base/env), không thuộc deliverable. Hai lỗi hash trường học ở lượt hồi quy riêng cũng giữ nguyên trước/sau như bảng trên.

I1e lỗi /proc trước khi thu hồi hai process chạy timer, giữ Node test sống. Đã SIGTERM chính xác hai PID fixture ở lượt HEAD và hai PID fixture ở BASE, theo thứ tự con trước cha. Trước mỗi signal đều kiểm birth time, ancestry tới shell/wrapper sở hữu và cwd nằm trong worktree/E. E/owned-signals.jsonl giữ cả bước verified và sent; không signal theo tên/port/nhánh hoặc đụng process của job khác. Checkout BASE được dọn sau khi các test kết thúc; log giữ nguyên.

E/validation.json xác nhận regression cuối đỏ trên BASE, xanh plain/preload trên bản sửa, fixture hash/runtime và thân test Pages giữ nguyên, cùng hai lỗi trường học kế thừa. `git diff --check` đạt. Incidental: không có; đúng bốn tệp của deliverable, không chỉnh census hay assertion khác. Mã cuối được commit trên mac/CIFIX69; SHA ở E/commit.json. docs/CIFIX69_REPORT.md và E/CIFIX69_REPORT.md có cùng byte, dòng cuối như dưới.

STATUS: GO
