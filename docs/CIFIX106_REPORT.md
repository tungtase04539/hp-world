# CIFIX106 — hồi quy CI GFX2FIXbR

Base ghim `eb1f3e8ab271a7dc715b9a6ddbfd86baead456d6`, nhánh `mac/CIFIX106`, evidence `E=/Users/macstudio/hp-world-work/jobs-out/CIFIX106`. Đã đọc CLAUDE.md, KNOWLEDGE.md liên quan, orig_spec.md, failures.txt và culprit.diff qua MAC_ATTACH. Không dùng ref noibo cục bộ.

## Nguyên nhân gốc

1. `tests/gfx_gfx2fixb_fallback.test.mjs` và `tests/gfx_gfx2fixb_regional.test.mjs` gọi `nativeProbe({visit})`, bỏ sót lựa chọn CI `native:false` đã được CIFIX95 bổ sung. Default native xin GPU lease và yêu cầu renderer phần cứng. CI hp-box không có GPU; module tạo WebGLRenderer trước khi công bố `gfx2fixb`, nên lỗi khởi tạo có thể bị che thành waitForFunction timeout 120 giây, đúng dạng lỗi failures.txt (0/8 và 0/1). Attachment không ghi pageerror gốc, nên không khẳng định lỗi driver cụ thể. Đối chứng browser thật bằng `E/diagnose-native-on-software.mjs` tạo được context SwiftShader rồi helper cũ từ chối `Native GPU required: … SwiftShader …` trước khi visit; chỉ thêm launcher software mà giữ caller native cũng chưa đủ. Diagnostic này giả duy nhất boundary lease/launcher để chọn software, không có claim GPU.
2. `tests/gfx_nx289_cloud_decode_atomic.test.mjs:155` ghim hash fallback trước GFX2FIXbR. Item 1 và art-director addendum của orig_spec yêu cầu sửa morphology: “soft cloud shapes with no isolated sub-10px bright dots”. Diff của owner đổi FBM từ period 64, trọng số octave cuối cao, sang envelope period 8, trọng số giảm một nửa và warp tuần hoàn. Mảng mixed/authored và pair mip chứa gap fallback vì thế phải đổi. Giữ hash cũ sẽ buộc khôi phục chính speckle mà owner phải loại bỏ.

Đúng ba lệnh CI đã được chạy trước sửa trên base ghim. Fallback **đã xanh trên eb1f3e8ab271a7dc715b9a6ddbfd86baead456d6 trong môi trường Mac/native** (8/0/0); regional cũng **đã xanh trên cùng SHA trong Mac/native** (1/0/0). Đây chưa phải hai lỗi Linux đã được sửa: SHA-256 hai test còn trùng nguyên merge thủ phạm, lần lượt `44fc549d336873cd5e420a8498b167d11c9be499c3a34297639bf1e0e4b44152` và `27d1fe8d485760e4229916cffc19d725486663a2afad43857eb8b8d01b1adf67`. Regression caller CI trên base vẫn đỏ vì `options.native` là undefined. Chỉ hợp đồng khởi động CI được sửa; các phép đo đang xanh trên Mac giữ nguyên.

## Sửa đổi

- `tests/gfx_gfx2fixb_fallback.test.mjs:6`: dùng `GFX2FIXB_NATIVE=1` cho nghiệm thu native; mặc định yêu cầu SwiftShader tường minh, ghi backend/renderer thật và kiểm backend. Giữ cả tám ca, cùng production fixture, viewport, DPR, seed, zero-fleck và mass tối thiểu 10 px.
- `tests/gfx_gfx2fixb_regional.test.mjs:6`: cùng cơ chế, giữ T3/T1, datum 1.1 m, sai số datum .005, integral .00002 và 40.000 midpoint samples.
- `tests/gfx_nx289_cloud_decode_atomic.test.mjs:155`: cập nhật đúng một hash mảng và tám hash mip chứa fallback từ nguồn owner bất biến. Không đổi assertion style, decoded bytes/samples, ordering, ownership, atomic refusal, threshold hay mip cuối.
- `tests/gfx_cifix106_regression.test.mjs:1`: 13 ca Node; tự nạp register trước import repo. Thực thi callback/assertion thật của ba test đích qua boundary browser giả; kiểm CI/native opt-in và negative controls cho fleck, mass, datum, integral, authored byte, fallback byte, pair mip và seed. Không dùng mock làm bằng chứng shader/GPU.
- `KNOWLEDGE.md:1`: lưu nguyên nhân và cách đối chiếu pin với thay đổi có chủ đích.

Không sửa runtime vì hai lỗi là lựa chọn backend của test, còn lỗi còn lại là oracle ghim hành vi owner được yêu cầu thay. Shader, asset, ASSETS_SHA, dữ liệu sinh, flags, profile, budget và source-text tools giữ nguyên. Default của helper native và đường capture dùng gpulock giữ nguyên. Không thay trạng thái Provides/NO-GO lịch sử của GFX2FIXbR.

## Test oracles updated

Căn cứ ngoại lệ mục 3 của CIFIX106: được sửa test sai nếu chứng minh yêu cầu/giá trị cũ → mới. Hai caller áp GPU native vô điều kiện lên CI container; CIFIX95 đã tách functional GLSL/software khỏi native capture, và `docs/CIFIX95_REPORT.md` ghi rõ hợp đồng này. Orig_spec GFX2FIXbR yêu cầu “Real-GPU frames only” cho nghiệm thu hình/perf; mode native vẫn chạy nguyên các assertion qua lease, không tự fallback. Software chỉ kiểm chức năng, không cấp nghiệm thu hình/GPU/Gate B.

| File:dòng | Trước → sau | Bằng chứng |
|---|---|---|
| tests/gfx_gfx2fixb_fallback.test.mjs:10 | native mặc định vô điều kiện → `{native}` với CI false, opt-in true | Regression caller đỏ trên base; helper CIFIX95 giữ yêu cầu identity/backend. Tám oracle hình học/pixel không đổi. |
| tests/gfx_gfx2fixb_regional.test.mjs:9 | cùng thay đổi caller | Cùng lỗi timeout Linux trong attachment; integral/datum giữ nguyên. |
| tests/gfx_nx289_cloud_decode_atomic.test.mjs:157 | hash mảng mixed cũ → mới, bảng dưới | Orig_spec item 1/art-director và chính blob merge owner dec8293, không lấy candidate làm expected. |
| tests/gfx_nx289_cloud_decode_atomic.test.mjs:164 | mip pair 0–7 cũ → mới, bảng dưới | Pair hiện tại là overcast/cold; cold là gap fallback đã đổi envelope. Mip 8 không đổi. |

`E/owner-oracle.mjs` dựng riêng ba module sky_data/tod/clouds từ Git blob của `dec8293^1`, `dec8293` và base ghim, chạy cùng đầu vào seed 19/subset clear+overcast 4×4, rồi ghi `E/owner-oracle.json`. Parent tạo đúng mọi pin cũ; owner tạo đúng mọi pin mới; base hiện tại khớp owner. SKY_DATA bất biến (`f1e87bc44fbe3aa477c42a8c8823cf12ce4e420ec7feea706700b6298b534d4a`). Style tuples, năm mẫu raw authored overcast và mip cuối trùng cả ba phía.

| Pin | Cũ (dec8293^1) | Mới (dec8293) |
|---|---|---|
| mixed array | `4b9cd3729332c070e3c27657fc580d64e776f9d09fde2116e79daf47c8ec513b` | `c1107c1c2b1715123e8a87d4b2544d7ef455820bfac8171153bda5a464d6063e` |
| pair mip 0 | `b0623c2b10cab4bea8f74785d6811036467589f205d9cd5d9f3511d9748e6392` | `a51ea9ba2f49e42276404aa02405ea200a61cbb7f092f1c71fdfb58496e8d4fb` |
| pair mip 1 | `0260aacad03835c247a041ab2f7a3eb30cc9bd0c32f9a0e579e31dbe74856bae` | `dc58b75257b3bd43118796461aa768ec0b75c5361269c194bec8e2c45d1f2430` |
| pair mip 2 | `bf02e01b91b16eb3d609340ce8f6b54d828a6fc228563187637b7fc2b99f1b40` | `119025ad646b0e50b7e3c7f016ef9cea386cea6372a6641c14ab8daf766c74f7` |
| pair mip 3 | `edb891932b0587cd7782299ba6fe428aa95e4dff5d3d809ebd075affe04c5b64` | `755366eeeaf2142fd791d36310620bf383d9a895f99f033a1ee951bbbb1b087b` |
| pair mip 4 | `e4e3862e18ff0846453539c965ebde570360ef7d4842e02a811123bcc5e2672c` | `8e66f6addd6cbe36ca7a2def91b761cd92332b4cffb375def1773f7ab41d27fe` |
| pair mip 5 | `608585101c78443d32e4bd2aea1387ace614248bfa49777223db6a5db7fe4928` | `e60d2cd3b5c8a3d7f38261c995590de0eddd6a3feefdde84a675bddf9fbb9c69` |
| pair mip 6 | `e15dd91ed49f521f6d3ee9dcc45732f7579a0430ec19f4575fec8b0c11555bae` | `f437c8d644c1dd851d4b2ca7554ca38886507e4b34528b4ce3214547a78f4324` |
| pair mip 7 | `c83494041beed26df0e4c30e44aea1cc750adde435f6ec0e97b1d4cf49355d5f` | `8dc12a883e3098ca10749e2299433d1a156d6a4015cf9b928d9754bd6719bb6f` |

## Kiểm thử trước/sau

Mọi số dưới là đạt/hỏng/skip. `dl N LOG command…` là `python3 E/deadline.py N E/LOG command…`; wrapper ghi argv/cwd/deadline/exit trong LOG.json, chỉ signal descendant đã xác minh ancestry/start/cwd trong worktree hoặc E nếu hết hạn.

| Kiểm tra | Trước | Sau | Evidence |
|---|---:|---:|---|
| Fallback, đúng lệnh CI trên Mac | native 8/0/0 | software 8/0/0 | before-fallback.log, after-fallback.log |
| Regional, đúng lệnh CI trên Mac | native 1/0/0 | software 1/0/0 | before-regional.log, after-regional.log |
| NX289, đúng lệnh CI | 13/1/0 | 14/0/0 | before-nx289.log, after-nx289.log |
| Regression mới, plain | 8/5/0 | 13/0/0 | final-base-red-plain.log, regression-after-plain.log |
| Regression mới, preload | 8/5/0 | 13/0/0 trong focused | final-base-red-preload.log, focused-preload.log |
| Bảy tệp focused, plain | — | 44/0/0 | focused-plain.log |
| Cùng bảy tệp, preload | — | 44/0/0 | focused-preload.log |
| Fallback + regional, native opt-in qua gpulock | — | 9/0/0 | after-native.log; Chromium/Metal Apple M5 Ultra |

Ba lệnh đích được chạy riêng trước và sau, giữ nguyên argv CI:

```sh
dl 1800 before-fallback.log node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_gfx2fixb_fallback.test.mjs
dl 1800 before-regional.log node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_gfx2fixb_regional.test.mjs
dl 300 before-nx289.log node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_nx289_cloud_decode_atomic.test.mjs
dl 600 after-fallback.log node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_gfx2fixb_fallback.test.mjs
dl 600 after-regional.log node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_gfx2fixb_regional.test.mjs
dl 300 after-nx289.log node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_nx289_cloud_decode_atomic.test.mjs
```

Regression mới chạy trên ba tệp đích nguyên byte base trước khi sửa, cả plain và preload: năm lỗi đều là assertion contract/hash, không setup/import/timeout/skip. Đối chứng cuối trên detached worktree E/base tại SHA ghim, chỉ overlay regression cuối, tái hiện cùng 8/5/0 ở cả hai mode. Không dựng mock shader để nhận pass thực tế; ba tệp đích sau sửa chạy production GLSL thật trong Chromium/software và production CPU decode. Linux hp-box thật không chạy trên Mac này; CI sau merge kiểm lại.

Focused gồm regression mới, fallback, regional, gfx_gfx2fixb_gpu, gfx_gfx2fixb_geometry, gfx_gfx2fixb_fog_binding và gfx_cifix95_probe. Chạy `dl 600 focused-plain.log node --test --test-concurrency=1 <bảy tệp>` và cùng argv thêm `--import ./tests/net/register.mjs` cho preload. Native chạy `GFX2FIXB_NATIVE=1 dl 1800 after-native.log node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_gfx2fixb_fallback.test.mjs tests/gfx_gfx2fixb_regional.test.mjs`. Không đo perf hoặc tuyên bố nghiệm thu hình từ các lượt này.

Lệnh regression mới: `dl 180 regression-after-plain.log node --test tests/gfx_cifix106_regression.test.mjs`; đối chứng E/base dùng cùng lệnh với log final-base-red-plain.log, và `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_cifix106_regression.test.mjs` cho final-base-red-preload.log. Input test cuối giống byte ở hai cây. `dl 180 owner-oracle.log node E/owner-oracle.mjs` dựng oracle owner; `dl 180 diagnose-native-on-software.log node E/diagnose-native-on-software.mjs` kiểm native-default với browser software thật.

## Selector

Metadata chọn 82/1883 tệp, `full=no`, sáu tệp đổi. Không chạy full suite. Cả lệnh metadata và --run đều có deadline 5400 giây:

```sh
dl 5400 selector-plan.log node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base eb1f3e8ab271a7dc715b9a6ddbfd86baead456d6 --json
dl 5400 test-select.log node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base eb1f3e8ab271a7dc715b9a6ddbfd86baead456d6 --run --concurrency 1 --test-timeout 300000
```

Chờ slot 188619 ms; 81 tệp chạy sau một Darwin quarantine. Dòng tổng kết thô, exit 1:

```text
TEST_SELECT pass=1093 fail=33 files=81 ms=1179013 skip=18
```

Toàn bộ 33 lỗi trong 11 tệp đã đối chứng trên base: 11 base/env macOS và 22 base/inherited. Các test đích và regression CIFIX106 đều đạt trong selector; không có lỗi deliverable mới. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là base/env: watchdog dùng /proc, laptop CI chạy lại trên Linux; không tự skip thêm tệp nào. Các browser test được chọn chạy headless theo launcher; deploy_pages chỉ dùng stub/guard test, không deploy thật. E10 sau khi stage regression mới đạt 3/0/0 (`dl 180 final-e10.log node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/e10_hermetic_census.test.mjs`).

## Đối chứng lỗi nền

Cwd E/base là detached worktree sạch tại đúng base ghim; chỉ liên kết dependency cài sẵn, không install hoặc download. Overlay regression được gỡ sau đối chứng đỏ. `E/compare-selector-base.py` tạo `E/base-env-comparison.json`, kiểm đủ 33 tên ca và đủ 11 tệp lỗi trong footer. So nguyên error/code/actual/expected/operator; NX142 so đầy đủ hai mảng actual/expected, G1 so ReferenceError và exit status. Chỉ chuẩn hóa prefix checkout, không chuẩn hóa giá trị assertion; Node internal transport stack và PID con là metadata của process, không dùng để so assertion. Tất cả 11 tệp test lỗi trùng byte base.

| Tệp:line | Base và candidate | Evidence |
|---|---|---|
| tests/nx86_mackit_negative_fixture.test.mjs:8,34 | Bốn lỗi `dlsym(RTLD_DEFAULT, prctl): symbol not found`; base 2/4/0 | base-nx86.log |
| tests/v2/i1e_activation.test.mjs:153 | Cùng `ENOENT … scandir '/proc'`; ca cô lập base 0/1/0 | base-i1e.log |
| tests/v2/nx07_migration_scope.test.mjs:12,17 | Hai target thiếu supervisor Linux | base-migrations.log |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs:32,88,107,207 | Ba lỗi supervisor Linux, một hệ quả không nhận startup signal 220; gộp NX07/NX75 base 3/6/0 | base-migrations.log |
| tests/pages/build_pages.test.mjs:175 (assertion :212) | Cùng assertion `js/net/session.js`, false thay vì true; ca cô lập base 0/1/0 | base-pages-plan.log |
| tests/pages/cifix102_school_metadata.test.mjs:21 | Cùng mutation không tạo diagnostic, `0 !== 1` | base-pages-oracles.log |
| tests/pages/cifix99_rgclean3g_oracle.test.mjs:47 | Cùng assumption còn diagnostic/duplicate facade, actual false; hai ca oracle base 0/2/0 | base-pages-oracles.log |
| tests/pages/rgclean3b_slice.test.mjs:122,314 | Cùng `0 !== 33` và pin tools/pages_manifest.json: actual f4d6f321… so với expected 3a7f4dbf… | base-pages-bh.log |
| tests/pages/rgclean3c_slice.test.mjs:245 | Cùng `0 !== 4`; base 0/1/0 | base-rgclean3c.log |
| tests/pages/rgclean3h_slice.test.mjs:267 | Cùng child VM `ReferenceError: G1 is not defined`; gộp b/h base 0/3/0 | base-pages-bh.log |
| tests/lm/nx142_wave3_register.test.mjs:597 (child assertion :236) | Cùng 15 ca registry activation: actual có thêm hoanbien, expected không có; cả hai mảng trùng từng phần tử giữa base/candidate; base 9/15/0 | base-nx142.log |

Lệnh: `dl 300 base-nx86.log node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nx86_mackit_negative_fixture.test.mjs`; `dl 600 base-migrations.log node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx07_migration_scope.test.mjs tests/v2/nx75_migration_fixture_lifetime.test.mjs`; `dl 180 base-i1e-control.log python3 E/base-i1e-control.py`. Lệnh Node nguyên bản của I1e được lưu trong base-i1e-result.json, lọc đúng ca lỗi bằng --test-name-pattern, reporter TAP.

Các replay Pages chỉ chạy đúng ca selector đã báo đỏ: `dl 900 base-pages-plan.log node --test --test-name-pattern '^kế hoạch dựng từ HEAD: không lỗi' tests/pages/build_pages.test.mjs`; `dl 600 base-pages-oracles.log node --test --test-concurrency=1 --test-name-pattern 'release gate still rejects|current-tree diagnostics pass' tests/pages/cifix102_school_metadata.test.mjs tests/pages/cifix99_rgclean3g_oracle.test.mjs`; `dl 600 base-rgclean3c.log node --test --test-name-pattern 'whole shipped family clears' tests/pages/rgclean3c_slice.test.mjs`; `dl 600 base-pages-bh.log node --test --test-concurrency=1 --test-name-pattern 'whole shipped family equals|protection pins|real paint, buffers, geometry' tests/pages/rgclean3b_slice.test.mjs tests/pages/rgclean3h_slice.test.mjs`. Bảy lỗi Pages là base/inherited, không quy chúng thành hồi quy GFX hoặc sửa test trường học/manifest ngoài phạm vi.

NX142 chạy đúng chế độ plain của selector: `dl 300 base-nx142.log node --test --test-concurrency=1 tests/lm/nx142_wave3_register.test.mjs`. 15 lỗi registry là base/inherited; không sửa registry trường học/landmark trong việc GFX.

I1e để lại fixture sau lỗi /proc. Selector đã phát lỗi và toàn bộ assertion I1e tiếp theo trước cleanup; chỉ dọn subtree fixture 11585→11584, không dừng worker hoặc selector. Đối chứng base dọn 44056→44054 sau khi TAP phát đúng lỗi. Mọi signal kiểm lại start identity, ancestry tới launcher của phiên và cwd trong worktree/E ngay trước khi gửi; `selector-i1e-ownership.json`, `selector-i1e-cleanup.json`, `base-i1e-cleanup.json` giữ bằng chứng. Không chọn process theo tên/port/SHA. Bốn PID này đã thoát; lỗi giữ nguyên trong kết quả, không tính thành pass.

## Incidental

Không có sửa census/registry/count ngoài phạm vi. Không child agents, push, deploy, release, restart dịch vụ, cài/tải dependency hoặc truy cập credential/auth home. Git core.worktree được ghim trong config.worktree riêng để tránh binding chung của host thay đổi; không sửa config chung hoặc nhánh khác.

STATUS: GO
