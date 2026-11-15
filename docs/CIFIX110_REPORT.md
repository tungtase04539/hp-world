# CIFIX110 — hồi quy bloom GFX2FIXc trong CI

Base ghim `eb1f3e8ab271a7dc715b9a6ddbfd86baead456d6`; nhánh `mac/CIFIX110`.
Chứng cứ: `/Users/macstudio/hp-world-work/jobs-out/CIFIX110` (E).
Node v24.22.2; Google Chrome 157.0.8103.51; Mac Apple Silicon arm64.
Đã đọc CLAUDE.md, KNOWLEDGE.md liên quan X0d/XB4H/GSAMP/CIFIX95/CIFIX96,
các hợp đồng render/light/QA và toàn bộ tư liệu được chỉ định qua MAC_ATTACH.

## Nguyên nhân gốc

Merge `3429b3f` thêm helper `tests/fixtures/gfx2fixc/native.mjs` luôn xin
GPU lease và cấm renderer phần mềm ngay trước `gfx2fixc.run()`. CI hp-box:3
dùng SwiftShader, nên cả năm ca hỏng trong before hook, chưa chạy assertion bloom.
Attachment ghi 0 đạt / 5 hỏng / 0 skip, lỗi `Native GPU required`.

Đúng lệnh CI **đã xanh trên `eb1f3e8` khi chạy Mac/native**: 5/0/0
(`base-exact.tap`). Đây không phải có người sửa Linux: helper blob
`3ff24e2e2a025c2ffa19d6283f89a927900dda18` và test blob
`77f17becfbf2673b76c25f029a14d7623f341de2` trùng nguyên merge thủ phạm
(`culprit-base-blobs.txt`). Ép browser thật trên cùng base dùng SwiftShader
tái hiện đúng 0/5/0 và cùng lỗi native (`base-explicit-software-last.tap`).
Wrapper E đặt cờ software sau argv để thắng cờ Metal của launcher Mac;
lần chẩn đoán đầu đặt cờ trước argv vẫn dùng native và đạt, được giữ nguyên.

Sau khi chọn backend CI đúng, ca zero-strength phát hiện thêm lỗi fixture:
copy cùng kích thước bằng `texture2D(source,v)` với UV nội suy làm footprint
edge tăng tổng RGB `0.0002574920654296875` trên SwiftShader. Đối chứng stage
(`copy-diagnostic.json`, `diagnose-copy.mjs`) ghi max sai lệch copy
`0.0000019073486328125`, cả actual/reference có cùng mức tăng trước bloom;
`postAdded=referencePostAdded=0`. Dark frame vẫn bằng 0. Không phải bloom tạo
năng lượng: phép đo cũ đã gồm sai số copy trước cả hai nhánh.
Reproducer sau sửa dùng helper đã chọn software nhưng phục vụ fixture/runtime
nguyên byte từ `E/base`: `timeout 600 node "$E/replay-copy-diagnostic.mjs"`.
`copy-replay.json` lặp lại đúng các giá trị trên, 0 browser/GL error; không
phụ thuộc vào trạng thái tạm thời của fixture trước khi chỉnh sửa.

## Sửa đổi

- `tests/fixtures/gfx2fixc/native.mjs:9,10,21,29,34`: thêm `native:false` tường minh cho
  SwiftShader, không xin hardware lease; giữ mặc định native/lease/cấm software
  cho capture. Kiểm identity không rỗng, đúng backend; trả nhãn backend thật.
- `tests/gfx_gfx2fixc_bloom.test.mjs:5,7,8,9`: CI gọi `nativeProbe({native:false})`;
  `GFX2FIXC_NATIVE=1` chạy cùng năm ca bằng hardware. Hook ghi backend/renderer.
- `tests/fixtures/gfx2fixc/probe.js:17,19`: copy control cùng kích thước dùng
  `texelFetch(source,ivec2(gl_FragCoord.xy),0)` để giữ chính xác footprint.
- `tests/gfx_cifix110_probe.test.mjs:1,15,100,142,150`: 15 regression chạy listener/orchestration
  thật qua biên browser/lease giả; kiểm Linux/Mac, port0/cleanup, native không
  fallback, hook CI/native và đối chứng sai energy/GL qua assertion gốc.
- `KNOWLEDGE.md:1`: ghi hai nguyên nhân và cách tách kiểm chức năng khỏi GPU gate.

Giữ nguyên runtime `js/gfx/index.js`, công thức `3*s*s*sum(mips)` đã được
GFX2FIXc khôi phục, shader/threshold/blur/exposure/strength và mọi ngưỡng test.
Không thay asset, ASSETS_SHA, budget, profile, flags hay generated data.
`source-parity.json` kiểm byte/hash runtime index, post, vendor bloom và probe HTML;
toàn bộ thân năm test cũ có cùng SHA-256
`ffc9cc66929a6cde477b5761de338d3fd583aaa63de3c1f4eb17d504e2b2eb02` với base.

## Test oracles updated

Căn cứ CIFIX110 mục 3 cho phép sửa chính test sai khi có bằng chứng; môi trường
CI được quy định là **“container hp-box:3 … --network none”**. Hợp đồng
`docs/gfx/render_core.md` cho phép QA software exercise profile với renderer
thật được ghi rõ; KNOWLEDGE X0dFU item5 ghi **“Hộp không /dev/dri/NVIDIA”**.
GFX2FIXc Work 3 yêu cầu **“physically bounded input and a known source
footprint … exposure applied once, finite linear output”**, còn Work 1/4/5
đòi native/Metal cho nghiệm thu hình ảnh và GPU. Giữ native capture mặc định
và mode native chạy cùng năm ca; CI software chỉ chứng minh chức năng.

- `tests/gfx_gfx2fixc_bloom.test.mjs:6` cũ → dòng mới 5,7,8,9: `nativeProbe()` →
  `nativeProbe({native})`, mặc định false, opt-in `GFX2FIXC_NATIVE=1`.
  Không đổi thân của bất kỳ năm test hay assertion/ngưỡng/giá trị kỳ vọng nào.
- `tests/fixtures/gfx2fixc/native.mjs:27` cũ → dòng mới 29,30,31,32: cấm software mọi lần
  → giữ cấm software khi native, đòi SwiftShader khi CI và từ chối identity rỗng.
- `tests/fixtures/gfx2fixc/probe.js:17` cũ → dòng mới 17,18,19: UV/bilinear resampling
  → exact texel theo pixel đích. Sai số đầu vào ở strength=0 chuyển
  `0.0002574920654296875` → `0`; kỳ vọng added/expectedAdded vẫn chính xác `0`.
  Chỉ sửa bước chuẩn bị control, không đổi source footprint, bộ lọc bloom hoặc
  đối chứng r160. Raw stage witness chứng minh sai số xuất hiện trước bloom.

## Kiểm tra trước/sau

Mọi lệnh dài có `timeout`; không chạy cả bộ. Số liệu đạt/hỏng/skip.

| Kiểm tra | Trước | Sau | Chứng cứ |
|---|---:|---:|---|
| CI Linux đính kèm | 0/5/0 | CI Linux chạy lại sau merge | MAC_ATTACH failures.txt |
| Đúng lệnh CI trên Mac | native 5/0/0 | software 5/0/0 | base-exact.tap; final-ci-exact.tap |
| Base ép SwiftShader, browser thật | 0/5/0 | software 5/0/0 | base-explicit-software-last.tap |
| Regression mới plain | 4/11/0 | 15/0/0 | base-regression-plain.tap; final-focused-plain.tap |
| Regression mới preload | 4/11/0 | 15/0/0 | base-regression-preload.tap; final-focused-preload.texel.tap |
| Hai tệp tập trung preload | — | 20/0/0 | final-focused-preload.texel.tap |
| Hai tệp tập trung plain | — | 20/0/0 | final-focused-plain.tap |
| Native opt-in, cùng năm ca | — | 5/0/0 | final-native.tap; Apple M5 Ultra/ANGLE Metal, gpulock |
| E10 sau khi stage regression để Git census thấy tệp mới | — | 3/0/0 | final-tracked-e10.tap |
| Chỉ sửa backend, chưa sửa copy | — | 19/1/0 | final-focused-preload.tap |

Regression đỏ được chạy trước sửa trên base ghim, chỉ overlay tệp mới;
hai ca Linux/Mac hỏng đúng `Native GPU required`, không thiếu import/setup,
timeout hoặc skip. Test tự nạp register đầu tệp trước mọi import repo.

Lệnh chính từ worktree:

```sh
timeout 1800 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_gfx2fixc_bloom.test.mjs
CHROME_PATH="$E/chrome-swiftshader.sh" timeout 1800 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_gfx2fixc_bloom.test.mjs
timeout 180 node --test tests/gfx_cifix110_probe.test.mjs
timeout 180 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_cifix110_probe.test.mjs
timeout 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_cifix110_probe.test.mjs tests/gfx_gfx2fixc_bloom.test.mjs
timeout 600 node --test --test-concurrency=1 tests/gfx_cifix110_probe.test.mjs tests/gfx_gfx2fixc_bloom.test.mjs
GFX2FIXC_NATIVE=1 timeout 1800 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_gfx2fixc_bloom.test.mjs
```

## Selector

`SELECTOR_FULL_SKIPPED`: selection gốc `--base eb1f3e8ab271a7dc715b9a6ddbfd86baead456d6 --json --no-cache`
yêu cầu FULL vì helper được 77 test dùng (>40). Không chạy 1.883 tệp của FULL.
API primer lấy reach/name cho từng tệp đổi: KNOWLEDGE 62, report 59, helper 78,
fixture probe 85, regression mới 74, test bloom 75. Union đúng bằng
`selectedBeforeFull=92`; hai test yêu cầu đều có trong đó.
Manifest hỗ trợ chính thức mở rộng thành 140 tệp, full=no, không thiếu mục nào
(`selector-original.json`, `per-file-selection.json`, `selector-manifest.json`).

```sh
timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base eb1f3e8ab271a7dc715b9a6ddbfd86baead456d6 --files-from "$E/impacted-tests.txt" --run --concurrency 1
```

`base=files` là nhãn chính thức của primer khi dùng --files-from; SHA base vẫn
ghim trong lệnh và manifest. Lượt chạy hoàn tất exit 1, dòng thô trong
`selector-run.log`:

```text
TEST_SELECT pass=1629 fail=38 files=140 ms=2129044 skip=20
```

Nhóm server 93/0/0. Hai tệp CIFIX110/GFX2FIXc đều đạt; không có lỗi mới ở phần
bloom. Đã chạy headless các test browser được chọn. Giữ nguyên 20 skip của các
test hiện hữu; không thêm skip. Không có dòng TEST_SELECT_DARWIN_SKIP.
38 lỗi thuộc 14 tệp đều đã tái hiện trên đúng base ghim: 14 base/env và
24 base/inherited; không lỗi mới. `base-failure-ledger.json` giữ đối chiếu đầy đủ.
Slot ghi `TEST_SELECT_WAIT 2 slot=5/6`; không bỏ lượt chạy vì chờ slot.
`selector-coverage-final.json` xác nhận 92/92 impacted được bao phủ, selection
hiện tại vẫn đúng 140 tệp, manifest SHA-256
`afd58540a7757089d7a6f5fde6e7b14a3ac0ce327e7d3263bdfe953dc7133fe7`.

## Đối chứng lỗi nền

Checkout detached nguyên vẹn `E/base` tại SHA ghim, worktree config riêng,
chỉ liên kết dependency cài sẵn; không install/download.

- `tests/nx20_hermetic_inputs.test.mjs`: ca G5b sai khác float ARM64 khoảng
  2e-16 giống selector. Replay cùng NX77 là 30/2/0 (gồm subtest và parent),
  `base-nx77-nx20.tap`; phân loại base/env.
- `tests/net/nx77_traffic_fixture_isolation.test.mjs:108`: NX188 lấy mẫu
  `cleanup.owned` ngắn hạn, thiếu ba process. Replay full-file đầu đạt; bốn
  replay ca chính xác trên base cho 0/1/0 rồi 1/0/0 ×3, lỗi đầu giống
  selector (`base-nx188-1.tap` đến `base-nx188-4.tap`); base/env, sampling race.
- `tests/nx86_mackit_negative_fixture.test.mjs`: cùng bốn lỗi `prctl` không có
  trên Darwin, base 2/4/0 (`base-nx86.tap`); base/env.
- `tests/v2/i1e_activation.test.mjs:153`: ca timeout hỏng cùng `ENOENT /proc`,
  base 0/1/0 (`base-i1e.tap`, `base-i1e-control.log`); base/env.
- `tests/v2/nx07_migration_scope.test.mjs` và
  `tests/v2/nx75_migration_fixture_lifetime.test.mjs`: cùng hai lỗi target và
  bốn lỗi supervisor/lifetime do Linux `/proc`/`prctl`, base tổng 3/6/0
  (`base-v2-migrations.tap`); base/env.
- `tests/pages/cifix102_school_metadata.test.mjs:30`: đối chứng metadata
  mong một finding nhưng nhận 0, base 2/1/0 (`base-cifix102.tap`);
  base/inherited, không liên quan bloom.
- `tests/pages/cifix99_rgclean3g_oracle.test.mjs:48`: yêu cầu diagnostic còn
  tồn tại trong khi cây base đã sạch; base 3/1/0 (`base-cifix99.tap`);
  base/inherited.
- `tests/pages/rgclean3h_slice.test.mjs:269`: extractor của đối chứng paint
  gọi builder thiếu lexical `G1`, cùng `ReferenceError: G1 is not defined`;
  replay đúng ca base 0/1/0 (`base-rgclean3h.tap`); base/inherited.
- `tests/lm/nhaken2g_caps.test.mjs:19`: cả T3/T1 đều nhận một queued flame
  tree thay vì hai, cùng `1 !== 2`; base/inherited.
- `tests/lm/nx142_wave3_register.test.mjs:236`: cả 15 mode registry gặp
  `hoanbien` mới ngoài danh sách legacy cũ; base/inherited. Replay hai tệp LM
  tổng 9/17/0 (`base-lm.tap`), cùng lỗi selector.
- `tests/pages/build_pages.test.mjs:212`: plan HEAD vẫn chứa
  `js/net/session.js`, cùng assertion cấm đường dẫn này; base/inherited.
- `tests/pages/rgclean3b_slice.test.mjs:128,317`: census `0 !== 33` và pin
  manifest thực tế `f4d6f321…` khác pin cũ `3a7f4dbf…`; base/inherited.
- `tests/pages/rgclean3c_slice.test.mjs:248`: census `0 !== 4` sau các lần dọn
  sibling; base/inherited. Replay đúng bốn ca ở ba tệp pages cuối tổng 0/4/0
  (`base-pages-final.tap`), cùng tên, assertion, số và hash với selector.

Lệnh replay từ `E/base`:

```sh
timeout 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/net/nx77_traffic_fixture_isolation.test.mjs tests/nx20_hermetic_inputs.test.mjs
timeout 90 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-name-pattern 'NX188 native process evidence' tests/net/nx77_traffic_fixture_isolation.test.mjs
timeout 300 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nx86_mackit_negative_fixture.test.mjs
timeout 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx07_migration_scope.test.mjs tests/v2/nx75_migration_fixture_lifetime.test.mjs
timeout 120 python3 "$E/replay-base-i1e.py"
timeout 300 node --test tests/pages/cifix102_school_metadata.test.mjs
timeout 300 node --test tests/pages/cifix99_rgclean3g_oracle.test.mjs
timeout 300 node --test --test-name-pattern 'RGCLEAN3hF T1/T3' tests/pages/rgclean3h_slice.test.mjs
timeout 600 node --test --test-concurrency=1 tests/lm/nhaken2g_caps.test.mjs tests/lm/nx142_wave3_register.test.mjs
timeout 900 node --test --test-concurrency=1 --test-name-pattern 'kế hoạch dựng từ HEAD: không lỗi|RGCLEAN3b whole shipped family|RGCLEAN3b protection pins|RGCLEAN3c whole shipped family' tests/pages/build_pages.test.mjs tests/pages/rgclean3b_slice.test.mjs tests/pages/rgclean3c_slice.test.mjs
```

I1e để fixture sống sau lỗi `/proc`. Chỉ dọn PID 2546 rồi 2541 của lượt selector
sau khi đối chiếu start identity, FD log fixture, ancestry tới shell session
72963 và cwd đúng worktree (`selector-processes.json`, `selector-i1e-cleanup.json`).
Replay base giữ launcher Popen sống, ghi chain tới chính child của launcher,
kiểm cwd E/base trước từng signal (`base-i1e-cleanup.json`). Test vẫn báo lỗi
thật; không skip/thay assertion hoặc dừng worker/selector. Không signal theo
tên, port, SHA hay chạm process job khác.

## Incidental

Không có thay đổi incidental. Không push/deploy/release, child agent,
cài/tải dependency, thay tools/ai, đọc auth home hoặc thông tin xác thực.
Kết quả SwiftShader không chứng nhận GPU/look/performance hay Gate B.
Chỉ sáu tệp trong diff; mọi test lỗi nền giữ nguyên byte với base. Kiểm
`git diff --check`/`git diff --cached --check` sạch; báo cáo E và docs trùng byte.

STATUS: GO
