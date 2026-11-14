# CIFIX95 — probe GLSL GFX2FIXb chạy được trong CI

Sửa hợp đồng khởi động của test CI để chạy shader thật bằng SwiftShader; giữ nguyên toàn bộ assertion số học/tài nguyên và đường nghiệm thu native. Không sửa toán sương/mây đã được GFX2FIXb thay có chủ đích.

Base ghim: `cbf39e900582c63458ea491374e6159381e5a371`; nhánh `mac/CIFIX95`. Chứng cứ `E=/Users/macstudio/hp-world-work/jobs-out/CIFIX95`. Đã đọc CLAUDE.md, KNOWLEDGE.md liên quan XB4a/XB4d/X0d và đặc tả gốc qua MAC_ATTACH. Không dùng ref noibo cục bộ.

## Nguyên nhân và đối chứng môi trường

Merge `c189e81` thêm helper luôn xin GPU lease, dùng `--enable-gpu` nhưng không chọn software WebGL, rồi cấm mọi renderer phần mềm. Module `tests/fixtures/gfx2fixb/probe.js:8` tạo WebGLRenderer trước khi công bố `globalThis.gfx2fixb`. Khi hardware WebGL không khả dụng, module không khởi tạo xong và hook chỉ báo timeout 120 giây. Attachment `failures.txt` cùng log Linux ghi 0 đạt / 7 hỏng / 0 skip tại helper:43; log đó không xuất pageerror bên trong browser, nên không xác định được lỗi driver cụ thể. Cơ chế backend không phù hợp được đối chứng bằng browser thật với SwiftShader: fixture khởi tạo được ngay, rồi helper base từ chối chính renderer này (`diagnose-probe-software.log`). Vì vậy chỉ thêm cờ launcher vẫn chưa đủ: helper và oracle còn bắt native. Chẩn đoán là hợp đồng môi trường của test; Mac không chạy lại container Linux trong việc này.

Đúng lệnh CI **đã xanh trên `cbf39e900582c63458ea491374e6159381e5a371` khi chạy trên Mac/native**: 7/0/0 sau 1.032,790 giây, phần lớn chờ GPU (`before-gpu.log`). Đây là khác môi trường, không phải có người sửa hồi quy Linux: blob helper `4161cc924…` và test `f4257fb6d…` vẫn trùng nguyên merge thủ phạm (`culprit-base-parity.json`). Không thay shader hay kỳ vọng toán học đang xanh trên Mac. Regression orchestration Linux vẫn đỏ trên chính helper base.

## Sửa đổi

- `tests/fixtures/gfx2fixb/native.mjs:10,14,30,31,47`: thêm lựa chọn tường minh `native:false`, dùng SwiftShader và không xin GPU lease cho phép kiểm chức năng. Giữ CHROME_PATH/executable hệ thống cũ, gồm `/usr/bin/chromium` của CI; không cần tải browser Playwright. Kiểm identity không rỗng, đúng backend, trả nhãn backend thật. Mặc định native giữ lease, visit callback, executable và cấm software; không tự fallback.
- `tests/gfx_gfx2fixb_gpu.test.mjs:6,11`: mặc định CI software; `GFX2FIXB_NATIVE=1` chạy lại **cả bảy ca** với hardware và assertion native cũ. Mỗi lượt ghi backend/renderer, không skip nhánh native hay ca số học nào.
- `tests/gfx_cifix95_probe.test.mjs:1,66,84`: regression tự nạp register đầu tệp. Chạy listener/orchestration thật, giả duy nhất browser/lease: kiểm Linux/Mac, system executable, gọi production probe, listener port0/cleanup, default native, từ chối software/identity thiếu/backend sai và nhả lease khi launch lỗi.
- `KNOWLEDGE.md:1`: ghi bẫy timeout che lỗi tạo renderer và cách phân biệt CI chức năng với nghiệm thu GPU.

Năm runtime GFX2FIXb, ba fixture shader/inventory và hai test CPU cũ đều trùng byte base (`source-parity.json`, 10/10). Không đổi asset, ASSETS_SHA, generated data, flags, tier, ngân sách hay giới hạn số học.

## Test oracles updated

Căn cứ: CIFIX95 mục 3 cho phép sửa chính test sai khi có bằng chứng; CI bắt buộc chạy trong **“container hp-box:3 … --network none”**. KNOWLEDGE.md, mục X0dFU item5, ghi **“Hộp không /dev/dri/NVIDIA”**; mục XB4d ghi **“SwiftShader chỉ chứng minh composition/toán học, không màu/look/60fps”**. Sai ở test là áp điều kiện có GPU native lên mọi lần chạy CI chức năng. GFX2FIXb Work 4 yêu cầu **“GPU regression compiles/renders the real shaders at T3/T1”**; Work 1/5 còn yêu cầu Metal/native cho capture/timing. Giữ yêu cầu GPU bằng mode native riêng chạy nguyên bảy assertion; default CI được kiểm trên software có nhãn rõ ràng. Đây là sửa hợp đồng khởi động/renderer của test, không có giá trị số học cũ nào được thay. Kết quả SwiftShader không chứng nhận GPU/look/perf hay Gate B.

Mọi thay đổi oracle nằm trong duy nhất `tests/gfx_gfx2fixb_gpu.test.mjs`:

- Dòng cũ 9 → mới 6,11: `nativeProbe()` → `nativeProbe({native})`; default false cho CI, opt-in `GFX2FIXB_NATIVE=1` cho hardware. Cả hai mode đều thực sự chạy bảy ca, cùng fixture và dữ liệu.
- Dòng cũ 23 → mới 25: tên ca “on a native renderer” → “on the requested renderer”.
- Dòng cũ 24 → mới 26,27: cấm software vô điều kiện → đòi nhãn backend khớp mode, **giữ nguyên** `doesNotMatch(/swiftshader|llvmpipe|software/i)` khi native, và đòi `/swiftshader/i` khi CI software. Không chấp nhận renderer tùy ý.

Mọi reference integration, phép so màu/alpha, minification/variance/motion, finite output, GL/page error, float color, vertex fog, decoded reload/context restore và năm profile/ngân sách giữ nguyên. Không xóa, skip, nới ngưỡng hay đổi giá trị kỳ vọng số học.

## Kiểm tra trước/sau

Mọi lệnh dài dùng `dl N …` = `python3 "$E/bounded_run.py" N …`; timeout chỉ signal descendant đã xác minh thuộc session và cwd của việc. Số liệu là đạt/hỏng/skip.

| Kiểm tra | Trước | Sau | Chứng cứ |
|---|---:|---:|---|
| CI Linux đính kèm | 0/7/0 | chưa chạy Linux trên Mac | `failures.txt`, log MAC_ATTACH |
| Đúng lệnh CI trên Mac | native 7/0/0 | software 7/0/0 | `before-gpu.log`, `after-gpu.log` |
| Native opt-in, giữ toàn bộ oracle | — | 7/0/0 | `final-native-gpu.log`, Metal |
| Regression mới plain Node | 3/5/0 | 8/0/0 | `regression-final-base-red.log`, focused final |
| Regression mới preload | 3/5/0 | 8/0/0 | `regression-final-base-red-preload.log`, focused final |
| Ba test GFX2FIXb + regression mới, plain | — | 20/0/0 | `focused-final-plain.log` |
| Cùng bốn tệp, preload | — | 20/0/0 | `focused-system-chrome.log` |

Các lệnh chính, cwd worktree:

```sh
dl 1800 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_gfx2fixb_gpu.test.mjs
dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_cifix95_probe.test.mjs tests/gfx_gfx2fixb_gpu.test.mjs tests/gfx_gfx2fixb_geometry.test.mjs tests/gfx_gfx2fixb_fog_binding.test.mjs
dl 600 node --test --test-concurrency=1 tests/gfx_cifix95_probe.test.mjs tests/gfx_gfx2fixb_gpu.test.mjs tests/gfx_gfx2fixb_geometry.test.mjs tests/gfx_gfx2fixb_fog_binding.test.mjs
GFX2FIXB_NATIVE=1 dl 1800 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_gfx2fixb_gpu.test.mjs
```

Đối chứng đỏ cuối tại `E/base-regression`: helper, HTML và register/loader lấy nguyên byte Git base, chỉ overlay regression cuối; `dl 180 node --test tests/gfx_cifix95_probe.test.mjs` và cùng lệnh thêm `--import ./tests/net/register.mjs --test-concurrency=1` đều 3/5/0. Hai ca CI đỏ đúng lỗi **“Native GPU required: … SwiftShader …”**; không import/setup/skip/timeout. Các lần dựng mock ban đầu có lỗi API status/version đã sửa trước đối chứng này, không tính làm witness. Chẩn đoán đầu tiên chờ GPU quá deadline 90 giây do hook mock chưa chặn resolve; lưu riêng `diagnose-probe.log`, không tính là red sản phẩm.

## Selector

`SELECTOR_FULL_SKIPPED`: metadata `--base cbf39e900582c63458ea491374e6159381e5a371 --json` yêu cầu FULL vì helper được 67 test dùng (>40). Không chạy 1.838 tệp của FULL. Dùng API primer lấy reach/name cho từng tệp đổi: KNOWLEDGE 52, report 49, helper 68, regression mới 64, test đích 64; union cùng ba regression GFX2FIXb là 75 tệp. Manifest hỗ trợ chính thức chọn 121 tệp/full=no, giữ nguyên mọi mục trước escalation (`per-file-selection.json`, `impacted-tests.txt`). `base=files` là hành vi chính thức khi dùng --files-from; SHA base vẫn được giữ trong manifest và lệnh. Kiểm graph sau khi chốt mã/báo cáo vẫn chọn đúng 121 tệp, manifest trùng byte và không thiếu test (`selector-coverage-final.json`).

```sh
dl 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base cbf39e900582c63458ea491374e6159381e5a371 --files-from "$E/impacted-tests.txt" --run --concurrency 1
```

Chờ slot 44.136 ms. Test browser được chọn chạy headless; không bỏ vì hạn chế browser của gate riêng. Không có dòng TEST_SELECT_DARWIN_SKIP trong lượt này. Dòng thô, exit 1:

```text
TEST_SELECT pass=1456 fail=20 files=121 ms=1809812 skip=20
```

Selector exit 1: 1.456 đạt / 20 hỏng / 20 skip theo reporter, thuộc 121 tệp. Cả 20 lỗi nằm trong 10 tệp đã đối chứng bên dưới: 14 lỗi ở sáu tệp base/env và sáu lỗi ở bốn tệp base/inherited; không có tệp hỏng mới. Giữ kết quả đỏ thô, không sửa hoặc bỏ qua test nền để làm xanh selector. Các test CIFIX95/GFX2FIXb đều đạt.

## Đối chứng lỗi nền

Cwd `E/base` là detached worktree nguyên vẹn tại đúng SHA ghim, liên kết dependency cài sẵn; không install/download. Các lượt sau chỉ chạy tệp/ca đã hỏng trong selector:

| Tệp | Bằng chứng base | Phân loại |
|---|---|---|
| `tests/net/nx77_traffic_fixture_isolation.test.mjs:108` | Một trong bốn lượt full-file/reporter thật đỏ cùng `cleanup.owned.length=1` dù IPC báo ba process; candidate đỏ 2/4. Năm cặp ca cô lập đều xanh ở cả hai cây; mọi kết quả được giữ. | base/env, race lấy mẫu ps Darwin; `nx77-exact-replays.json`, `nx188-sampling.json` |
| `tests/nx20_hermetic_inputs.test.mjs:145` | Cùng G5b chênh khoảng 2e-16 (`-.7253087079993067` so với `-.7253087079993069`); lượt base cùng NX77 30/2/0, gồm subtest và parent. | base/env arm64; `base-nx77-nx20.log` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 2/4/0, cùng thiếu symbol Linux `prctl`. | base/env; `base-nx86.log` |
| `tests/v2/i1e_activation.test.mjs:153` | Ca đích 0/1/0, cùng `ENOENT … scandir '/proc'`. | base/env; `base-i1e-second.log` |
| `tests/v2/nx07_migration_scope.test.mjs`, `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | Cùng hai lỗi target và bốn lỗi supervisor/lifetime; tổng 3/6/0. | base/env Darwin không có /proc/prctl; `base-v2-migrations.log` |
| `tests/pages/build_pages.test.mjs:178,472` | Cùng 28 finding source-context (giữ cả entry facade trùng) và exit 1 thay vì 2; 0/2/0 cho hai ca lọc. | base/inherited; `base-pages.log` |
| `tests/pages/rgclean3c_slice.test.mjs:203` | Cùng 28 thay vì snapshot 36; 5/1/0. | base/inherited; `base-rgclean3c.log` |
| `tests/pages/rgclean3g_slice.test.mjs` | Cùng multiset 28 thay vì snapshot 36, không mất facade duplicate; 5/1/0. | base/inherited; `base-rgclean3g.log` |
| `tests/lm/nhaken2g_caps.test.mjs:25` | 0/2/0; T3 296978 thay vì 298930, T1 128834 thay vì 129970, trùng candidate. | base/inherited, pin tổng geometry cũ; `base-nhaken2g.log` |

Lệnh replay: `dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/net/nx77_traffic_fixture_isolation.test.mjs tests/nx20_hermetic_inputs.test.mjs`; `dl 300 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nx86_mackit_negative_fixture.test.mjs`; `dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx07_migration_scope.test.mjs tests/v2/nx75_migration_fixture_lifetime.test.mjs`; `dl 900 node --test --test-name-pattern 'kế hoạch dựng từ HEAD: không lỗi|deploy_pages: giữ cổng' tests/pages/build_pages.test.mjs`; `dl 300 node --test tests/pages/rgclean3c_slice.test.mjs`; `dl 300 node --test tests/pages/rgclean3g_slice.test.mjs`; `dl 180 node --test tests/lm/nhaken2g_caps.test.mjs`. I1e chạy đúng ca bằng `dl 180 python3 E/base-i1e-control.py`; NX188 replay bốn cặp dùng nguyên `runArgs`/reporter của primer, cùng concurrency 1. `baseline-diagnostic-comparisons.json` xác nhận cả hai multiset diagnostic 28 entry trùng base, giữ entry facade trùng. Test deploy chỉ dùng wrangler stub của test, không đăng nhập hay phát hành thật.

I1e để lại timer sau lỗi /proc: dọn đúng PID 42038/42037 của selector khi kiểm lại start identity, ancestry tới shell session và cwd worktree (`selector-process-i1e-start.json`, `selector-i1e-cleanup.json`). Harness replay đầu chờ error chưa flush nên hết deadline; đã sửa harness, giữ log lỗi đó, dọn riêng 58188/58184 theo identity/ancestry tới launcher 58153 đã được Popen của session ghi nhận, cwd E/base (`base-i1e-owner.json`, `base-i1e-cleanup-verified.json`). Lượt replay sửa lại hoàn tất, dọn 37624/37593 khi harness còn sống và xuất exit test 1 (`base-i1e-second-control.log`). Không signal theo tên/port/SHA hay chạm process job khác. Kiểm cuối các PID này đã thoát; không thay code I1e ngoài phạm vi.

## Incidental

Không có sửa census/count/registry/pin ngoài phạm vi. Chỉ năm tệp trong diff: helper, test đích, regression mới, KNOWLEDGE và báo cáo. Không sửa scanner để làm xanh finding, tools/ai, asset, bộ full suite hay test lỗi nền. `git diff --check` sạch. Không push/deploy/release, restart server, child agent, tải/cài phụ thuộc hay truy cập auth home/credential. Native chỉ chứng minh assertion shader trên Metal; không thêm tuyên bố performance/visual acceptance. Linux thật sẽ được CI sau merge kiểm lại.

STATUS: GO
