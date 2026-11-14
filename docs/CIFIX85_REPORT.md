# CIFIX85 — live pin sau NQOD1

Base ghim duy nhất: `5e6e37ad7fe1576c4db716109e83690b486382d6`; nhánh `mac/CIFIX85`; native macOS arm64, Node `v24.22.2`. E = `/Users/macstudio/hp-world-work/jobs-out/CIFIX85`. Đã đọc CLAUDE.md, các mục KNOWLEDGE.md liên quan và tư liệu CI/NQOD1 qua MAC_ATTACH. Không dùng ref noibo cục bộ.

## Nguyên nhân và bằng chứng ngoại lệ cập nhật kỳ vọng

Đúng lệnh CI trên base ghim cho `tests/doson_cifix80_live_pins.test.mjs` còn đỏ: **2 đạt / 1 hỏng / 0 bỏ qua**, exit 1. Assertion `live main.js pin` thực tế `575f379f…`, kỳ vọng `0d89a380…`, trùng attachment. Không có test đích đã xanh để bỏ qua.

Đây là fixture byte hiện hành lỗi thời. NQOD1 TASK 3 trong `orig_spec.md` yêu cầu: “`_nqOverride = nqEnabled(location.search) && s.on ? nqCostumeKey(s.look, appearance.gender) : null`” và “`preloadN1({ …, costume: _preloadWardrobe, override: _nqOverride })`”. Việc này bắt buộc đổi main; hoàn nguyên runtime sẽ làm mất preload được đặc tả. Quy tắc RG2FFUFU tại KNOWLEDGE.md §8e yêu cầu job sửa main/world cập nhật `live_pins.json`; `boot_hashes.json` là bằng chứng M1c lịch sử phải giữ nguyên.

| Kỳ vọng dùng chung của RG2FFUFU và CIFIX80 | Cũ → mới | Chứng minh |
| --- | --- | --- |
| `tests/fixtures/doson_m1c/live_pins.json`, `js/main.js` | `0d89a380685bd4da3ca1d333914ad2279738a2bd03bdb5774578da1b186105ec` → `575f379fdaf6efcde5d97e0e3a2eb17c360b1b321594ce234905114053e20d44` | Pin cũ khớp chính xác `0b3b312^1:js/main.js`. NQOD1 chỉ đổi ba dòng theo TASK 3, tạo hash `5acf55e750081e1a1d00db4e2eacbf607be10cfa6e28c434801fb63b5d63dad2`; LINHSEATFU `fd2f4cebd716` sau đó chỉ đổi một dòng ground của applyPose sang footSurfaceY như docs/LINHSEATFU_REPORT.md:11, tạo đúng hash hiện tại. |

`E/source-review.mjs` tái dựng **toàn bộ byte** main hiện tại từ parent NQOD1 bằng đúng ba replacement của NQOD1 và một replacement LINHSEATFU. Acorn đi qua AST đầy đủ: chỉ thêm static import `./shared/nq_looks.js` và `./nq/flag.js`, hai module này không có import/fetch; toàn bộ import động/fetch và các dòng Đồ Sơn giữ nguyên. World nguyên byte từ parent NQOD1 và vẫn khớp pin `722b5e810be769c4f34f8c3b12db77dc3aa0d3f2444451359e0a4f8b8ae6e4c0`. Không có cạnh doson.js/doson_loader.js. Evidence: `source-review.json`, `source-review.log`, `main-since-old-pin.diff`.

Không sửa assertion, ngưỡng, skip, tên ca hoặc nguồn của test hiện có. Chỉ sửa một giá trị fixture hiện hành đã chứng minh; năm historical pin M1c giữ nguyên. Runtime, asset/ASSETS_SHA, tools/ai và công cụ text không đổi.

## Thay đổi

- `tests/fixtures/doson_m1c/live_pins.json:2`: cập nhật một hash main như bảng trên; world giữ nguyên.
- `tests/doson_cifix85_nq_boot.test.mjs:1`: regression mới tự nạp register ở câu lệnh đầu, import động sau đó. Chạy nguyên callback guard live và block preload thật, kiểm 32 tổ hợp giới × tier × cờ/storage, kể cả wardrobe hỏng. Ba đối chứng trong bộ nhớ đã khớp hash vẫn phải từ chối mất override, bỏ cờ NQ hoặc bỏ saved.on.
- `KNOWLEDGE.md:1`: ghi bẫy pin sau NQOD1/LINHSEATFU và cách kiểm trước cập nhật.
- `docs/CIFIX85_REPORT.md:1`: báo cáo này; bản E/CIFIX85_REPORT.md có cùng nội dung.

Incidental: không có.

## Kiểm thử

Mọi lệnh có timeout; mọi lượt test_select có timeout ít nhất 5.400 giây. Chỉ chạy test bị ảnh hưởng, không chạy full suite. Số liệu theo thứ tự đạt/hỏng/bỏ qua.

| Lệnh | Trước | Sau | Log trong E |
| --- | --- | --- | --- |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/doson_cifix80_live_pins.test.mjs` | 2/1/0, exit 1 | **3/0/0, exit 0** | before-live-pins.tap; after-live-pins.log |
| `node --test tests/doson_cifix85_nq_boot.test.mjs` | 1/1/0, exit 1 | **2/0/0, exit 0** | before-new-plain.log; after-new-plain.log |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/doson_cifix85_nq_boot.test.mjs` | 1/1/0, exit 1 | **2/0/0, exit 0** | before-new-preload.log; after-new-preload.log |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/doson_rg2ffufu_boot.test.mjs tests/doson_flagoff.test.mjs tests/doson_cifix69_flagoff.test.mjs tests/net/nqod1_costume.test.mjs` | 18/1/0, exit 1; chỉ guard pin hỏng | **19/0/0, exit 0** | before-focused.log; after-focused.log |

Regression mới được viết/chạy trên base ghim trước khi sửa fixture. Cả plain/preload đỏ đúng `ERR_ASSERTION live main.js pin`, cùng actual/expected của CI; không lấy SyntaxError/loader/timeout làm bằng chứng. Đối chứng mutation xanh ngay trên base.

## Selector và kiểm tra cuối

CLI theo base ghim: `timeout 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 5e6e37ad7fe1576c4db716109e83690b486382d6 --json` (E/selection.json, selection.stderr):

```text
TEST_SELECT_INFO base=5e6e37ad7fe1576c4db716109e83690b486382d6 changed=4 selected=1785/1785 full="tests/fixtures/doson_m1c/live_pins.json được 61 test dùng (> 40)"
SELECTOR_FULL_SKIPPED: fixture dùng chung vượt giới hạn 40; task cấm full suite.
```

Không chạy CLI `--run` trên tập FULL. Theo ngoại lệ SELECTOR FULL, E/select-scoped.mjs dùng nguyên API `detectChanged`, `buildGraph`, `reach`, `modesOf`, `stemOf`, `stemHits` của primer để lấy lựa chọn từng tệp sửa, cộng tám regression khu vực đã ghi trong E/scoped-selection.json. Per-file counts: KNOWLEDGE 42, report 39, regression mới 54, live fixture 61. Hợp là **71 tệp**; Darwin quarantine bỏ đúng `tests/fix2fu_watchdog.test.mjs`, còn **70 tệp thực chạy**. Dòng `TEST_SELECT_DARWIN_SKIP` được giữ nguyên trong log và là base/env theo quy định host.

Lượt thay FULL: `timeout 5500s python3 /Users/macstudio/hp-world-work/jobs-out/CIFIX85/run-selector.py candidate-selector`. Launcher gọi `node E/scoped-selector.mjs --base 5e6e37ad7fe1576c4db716109e83690b486382d6 --run`, dùng nguyên `runTests`, serial/fixed-port policy và semaphore Mac của primer, deadline 5.400 giây. Không thay luật dependency hoặc executor. Một query CLI `--files-from E/scoped-tests.txt --json` mở rộng thành 112 tệp do lan tiếp từ test được chọn; không chạy tập đó, chỉ chạy đúng hợp per-file 71 tệp ở trên.

Lượt ứng viên nhận slot sau **1.133.755 ms** (18 phút 53,755 giây); chờ slot được giữ nguyên theo quy định, không phải lỗi. Hoàn tất exit 1:

```text
TEST_SELECT pass=929 fail=16 files=70 ms=773775 skip=15
```

Trường `skip=15` của reporter gồm **14 skip và một TODO có sẵn**: hai ca thiếu opt-in R0_OV/R0_ATTACH, tám ca thiếu Python+Pillow, bốn ca NQOC thiếu fixture gltfpack. Không thêm skip/TODO trong test mới; tất cả assertion và điều kiện skip hiện có giữ nguyên. E9 real-font atlas đã chạy **headless** theo lựa chọn và đạt; không dùng kết quả này làm chứng nhận GPU/perf.

Đối chứng: E/tree-state.py lưu đúng bốn tệp ứng viên cùng SHA-256, khôi phục worktree sạch đúng base ghim rồi chạy **chỉ bảy tệp đỏ** bằng `timeout 5500s python3 /Users/macstudio/hp-world-work/jobs-out/CIFIX85/run-selector.py base-selector`. E/base-tree-proof.json chứng minh HEAD/base và trạng thái sạch, không đổi nhánh. Cùng executor, dependencies, chính sách semaphore và deadline; TMPDIR của từng lượt nằm riêng trong E để giữ fixture trong vùng sở hữu. Base nhận slot sau 1 ms, hoàn tất exit 1:

```text
TEST_SELECT pass=63 fail=16 files=7 ms=304805
```

Hai dòng tổng kết khác phạm vi, không so tổng pass. **Cả 16 lỗi trùng tên ca/vị trí và nội dung lỗi trên base**. Mười hai phần chi tiết trùng nguyên byte; ba lỗi NX86 chỉ khác đuôi callback đóng child của Node (stdout EOF so với onexit), một lỗi TSPORT chỉ khác timestamp/PID/wait_ms/held_ms. E/base-comparison.json lưu đầy đủ hai phía và phép so; chỉ chuẩn hóa đúng các metadata này, giữ nguyên mọi frame của repo, Python traceback, lỗi và payload assertion/kỳ vọng.

| Tệp | Số lỗi ứng viên/base | Phân loại và lý do |
| --- | ---: | --- |
| tests/e10_hermetic_census.test.mjs | 1/1 | base/env: cùng finding `tests/nqo/nqoc_build.test.mjs: box default path`, ngoài phần sửa. |
| tests/nx86_mackit_negative_fixture.test.mjs | 4/4 | base/env: Python ctypes không tìm thấy Linux prctl trên Darwin. |
| tests/v2/i1e_activation.test.mjs | 1/1 | base/env: cùng ENOENT scandir `/proc`. |
| tests/v2/nx07_migration_scope.test.mjs | 2/2 | base/env: supervisor yêu cầu Linux /proc/prctl, từ chối platform darwin. |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4/4 | base/env: cùng admission Linux và assertion startup boundary sau từ chối đó. |
| tests/pages/build_pages.test.mjs | 2/2 | base/env: cùng danh sách source-context refusals và dry-run build bị từ chối; dùng stub_wrangler, không đọc tài khoản hay phát hành. |
| tests/tools/tsport_test_select.test.mjs | 2/2 | base/env: path job/cwd/TMPDIR được suy ra là CIFIX85 thay vì job=- hoặc CRIT1 của fixture, cùng regex failure và null slot. |

I1e để lại hai fixture timer sau khi đã báo ca hỏng ở mỗi lượt. Chỉ dừng **bốn PID thuộc hai lượt này**, con trước cha; nhận diện bằng file descriptor `child.log` trong TMPDIR riêng, rồi kiểm lại PID identity, ancestry tới launcher/shell của phiên và cwd trong worktree trước từng SIGTERM. Không chọn hoặc signal theo tên, command line, port hay base SHA. E/candidate-selector-processes.jsonl, base-selector-processes.jsonl và process-completion.json ghi đầy đủ xác minh; mọi descendant đã quan sát đều thoát. Ca lỗi được giữ nguyên, không skip hoặc sửa test để giải phóng runner.

Khôi phục ứng viên bằng đúng byte/hash (E/candidate-restored.json). Sau khi đưa regression mới vào index để census nhìn thấy nó, chạy `timeout 600s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/e10_hermetic_census.test.mjs`: **2 đạt / 1 lỗi base / 0 skip / 0 TODO**; nguyên phần lỗi khớp byte với base, không thêm finding từ tệp mới (E/post-stage-census.log, post-stage-census-comparison.json).

## Kiểm tra cuối

E/test-results.json kiểm số liệu trước/sau và hai dòng TEST_SELECT. E/validation.json kiểm đúng bốn tệp sửa, một entry fixture đổi, register ở câu lệnh đầu, nguyên byte runtime/test cũ/historical pins/asset pin, git diff --check và hai bản báo cáo giống nhau. E/self_review.md ghi kiểm tra yêu cầu cuối; E/commit.json ghi commit cục bộ trên mac/CIFIX85.

Không incidental, child agent, cài gói, fetch mạng, đọc bí mật, push/deploy/release hoặc restart máy chủ. Các gate mới chỉ dùng Node; browser headless hiện có chạy theo selector như đã ghi. Mọi lỗi thuộc phần sửa đã hết; 16 lỗi ngoài phần sửa đều khớp base, laptop CI sẽ chạy lại trên Linux theo quy định host.

STATUS: GO
