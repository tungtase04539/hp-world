# CIFIX109 — hồi quy THCSNQ2 trên noibo

Base dispatch: `eb1f3e8ab271a7dc715b9a6ddbfd86baead456d6`. Nhánh: `mac/CIFIX109`.
Máy native macOS arm64, Node 24; E: `/Users/macstudio/hp-world-work/jobs-out/CIFIX109`.
Đã đọc `CLAUDE.md`, KNOWLEDGE §5b/§8 và các ghi chú CIFIX102–104, `docs/schools/KNOWLEDGE_SCHOOLS.md`, cùng toàn bộ đặc tả/log/diff THCSNQ2 được cấp qua MAC_ATTACH.

## Kết quả và nguyên nhân gốc

Đã chạy riêng cả mười tệp bằng đúng lệnh CI trên base ghim, trước khi sửa các test cũ: **81 đạt / 3 hỏng / 0 skip, 84 ca, 7/10 tệp xanh**. Bảy tệp đã xanh trên `eb1f3e8ab271` được giữ nguyên. Sau sửa, cả mười tệp đạt **84/0/0**. Ba lỗi còn lại ở base là oracle/harness không theo kịp thay đổi có chủ đích của THCSNQ2; không cần đổi mã chạy, hình học, canvas, font hay ngân sách của sản phẩm.

- M2L5 ghim toàn bộ `registry.js` trước THCSNQ2. Merge thủ phạm chỉ đổi đúng hàng ngân sách THCS được đặc tả cho phép; danh sách kích hoạt, tổng ngân sách và mã index không đổi.
- REL1 dùng `esbuild.buildSync({bundle:true})` mà không khai định dạng, nên esbuild chọn IIFE và từ chối top-level await tại `js/lm/thcsnq_materials.js:27`. Đây là phép dựng sai định dạng cho các module ESM. Sản phẩm dùng module worker (`js/lm/idle_build.js:167`); bộ kiểm tham chiếu phát hành cũng khai `format:'esm'` tại `tools/build_pages.mjs:479`. Việc chờ font trước khi atlas được vẽ cần được giữ.
- RGCLEAN3hF tách riêng hàm `build` từ caller THCS hiện tại rồi chạy trong VM chỉ có `buildSchool`. THCSNQ2 đã chủ đích thay caller generic bằng kiến trúc hai cổng và các helper riêng: VM thiếu `G1`, gây `ReferenceError`. Đây là test parity của `school_kit`, nên đầu vào THCS phải là caller tại dispatch của RGCLEAN3hF. Đầu vào Trần Phú vẫn lấy từ nguồn hiện tại. Các log SIGKILL lịch sử không chứng minh OOM và không tái hiện trong lần chạy này.

## Test oracles updated

1. `tests/lm/m2l5_ben_nghieng.test.mjs:15`: hash registry `6c06fc23b640dfadd9ec041f66851972165d7e784d7a13b8965705ef0c6201d6` → `ec15ffa008819221a184ba0025cc94fd40196f0534c6f79f6661ed249e60a68e`.
   - Quyết định owner, `orig_spec.md:24`: “Registry: thcsnq budget row ONLY, activation/global caps unchanged.” Dòng 49: “ONLY row becomes {3:2048,1:768,calls:6}”.
   - Giá trị ngân sách cũ T3/T1/calls `114/114/5` → `2048/768/6`. `git diff cf6d549^1 cf6d549 -- js/lm/registry.js` chứng minh chỉ đúng một hàng này đổi. SHA-256 được tính từ blob owner `cf6d549`, không lấy candidate làm expected; blob tại base dispatch giống hệt. Bằng chứng: `E/owner-registry-proof.json`.
   - Giữ nguyên pin index, toàn bộ ba danh sách kích hoạt đóng băng, kiểm không đăng ký/import Bến Nghiêng và mọi assertion hình học/collision/content khác.

2. `tests/rel1_worker_imports.test.mjs:21`: định dạng dựng oracle ngầm định IIFE → ESM tường minh; không đổi bất kỳ kỳ vọng import/offset nào.
   - `orig_spec.md:48` yêu cầu “Keep build(k)/default {build,suppress}” và parity worker/cache/fallback. Dòng 45 yêu cầu atlas có cache và không thêm font ngoài. Mã owner dùng ESM và chờ ba subset Be Vietnam Pro đã có trước khi module sẵn sàng; báo cáo THCSNQ2 hiện hành cũng xác nhận thứ tự nạp font tại dòng 146.
   - Cùng nguồn `thcsnq_materials.js`, IIFE đỏ ở top-level await; ESM xanh và chứa đủ JSON/UiText trong metafile. `E/esm-proof.log` ghi hai chế độ và cạnh import source/release thực tế. Không có yêu cầu sản phẩm hỗ trợ IIFE; giữ barrier tránh vẽ/cache font dự phòng.
   - Toàn bộ closure đăng ký, cạnh synthetic glob, static imports, JSON imports và offset thay thế vẫn được so sánh trên cả mã nguồn và mã phát hành.

3. `tests/pages/rgclean3h_slice.test.mjs:188`, `:228`, `:251`, `:292`: đầu vào VM lấy hàm build THCS mới → nguyên nguồn caller THCS tại dispatch được đóng băng, truyền riêng cho child và kiểm SHA-256 trước khi dùng.
   - Quyết định owner, `orig_spec.md:30`: “REPLACE generic gate/facade, no second compound”; đồng thời `school_kit.js` thuộc RGCLEAN2 và phải giữ độc lập. Ép builder mới trở về wrapper generic để làm xanh oracle sẽ trái ý định này.
   - Caller cũ gọi `buildSchool(k, options)` với bốn cánh; caller mới dùng `G1`, `schoolMaterials`, `buildTeachingWings` và các helper hai cổng. Giữ đầy đủ caller cũ cho đúng test generic-kit: SHA-256 `e2cf1a88e3e04d371bf07ee2712e0e301df4b7a4061df4dfd39db2c2074bb87a`, giống cả blob dispatch RGCLEAN3hF `200088bcfcd95df085bf83dc6fbbaa597782e38d` và `cf6d549^1`. Bằng chứng: `E/owner-school-caller-proof.json`.
   - Không đổi kỳ vọng payload: vẫn đủ **12 tổ hợp hai trường × hai ngôn ngữ × ba dạng subtitle ở mỗi tier 1/3**, so nguyên paint/style/buffer/mesh/metadata/cache/RNG giữa legacy và candidate; giữ kiểm UiText, export/default, năm block SC07, census, raw-expression negative controls và caller Trần Phú hiện tại. Mọi fixture drift bị chặn bằng hash cố định.

## Regression mới và đối chứng đỏ/xanh

`tests/lm/cifix109_thcsnq_compat.test.mjs:1` tự nạp register ở statement đầu, rồi mới import động repo. Bốn ca:

- Chạy hash guard M2L5 thật; từ chối rollback hoặc tăng thêm budget THCS, đổi tổng, đổi opt-in và drift cả registry/index.
- Chạy callback closure REL1 thật với esbuild/scanner/release transformer thật; từ chối mất cạnh JSON hoặc UiText, sai offset và cạnh JSON khác đi sau minify.
- Chạy callback parity RGCLEAN3hF thật với bốn child Node; giữ đủ 12 ca/tier và từ chối sửa caller đóng băng.
- Dựng/import module vật liệu THCS thật dưới ESM, giả lập ba font local có promise điều khiển: module chưa lộ painter khi chỉ hai subset hoàn tất, chỉ sẵn sàng khi cả ba đã được thêm vào FontFaceSet. Không truy cập mạng/browser/GPU.

Giữ nguyên regression hoàn chỉnh, trước sửa oracle: plain và preload đều **1 đạt / 3 hỏng / 0 skip**, lỗi đúng hash registry, IIFE và thiếu G1; không phải lỗi setup/import. Sau sửa: cả hai chế độ đều **4 đạt / 0 hỏng / 0 skip**. Log: `E/regression-base-complete-{plain,preload}.log`, `E/regression-final-{plain,preload}.log`.

## Lệnh và kết quả trước/sau

Kiểm whitespace: `git -c core.whitespace=cr-at-eol diff --check` đạt; giữ CRLF vốn có của test RGCLEAN3hF (cấu hình kiểm chỉ nhận diện CRLF, không sửa Git config).

Mỗi lệnh chạy từ worktree, ghi riêng `E/{before,after}-<stem>.log`; child được giới hạn 900 giây bằng `E/run.py`. Wrapper chỉ được dọn hậu duệ của chính nó sau khi kiểm ancestry/cwd thuộc worktree hoặc E; không có timeout/kill trong hai lượt mười tệp CI hoặc regression mới. Cleanup fixture I1e của selector/base được ghi riêng bên dưới.

| Tệp | Base: đạt/hỏng/skip | Sau sửa: đạt/hỏng/skip | Ghi chú |
|---|---:|---:|---|
| `tests/i18n/nx131_js_scan.test.mjs` | 13/0/0 | 13/0/0 | đã xanh trên `eb1f3e8ab271`, giữ nguyên |
| `tests/lm/m2l5_ben_nghieng.test.mjs` | 5/1/0 | 6/0/0 | pin ngân sách THCS |
| `tests/pages/czp2_release_refs.test.mjs` | 4/0/0 | 4/0/0 | đã xanh trên `eb1f3e8ab271`, giữ nguyên |
| `tests/pages/rg2_release_policy.test.mjs` | 14/0/0 | 14/0/0 | đã xanh trên `eb1f3e8ab271`, giữ nguyên |
| `tests/pages/rg4b_renames.test.mjs` | 7/0/0 | 7/0/0 | đã xanh trên `eb1f3e8ab271`, giữ nguyên |
| `tests/pages/rgclean3e_slice.test.mjs` | 10/0/0 | 10/0/0 | đã xanh trên `eb1f3e8ab271`, không có SIGKILL |
| `tests/pages/rgclean3h_slice.test.mjs` | 6/1/0 | 7/0/0 | caller generic cố định |
| `tests/pages/rgclean3i_slice.test.mjs` | 9/0/0 | 9/0/0 | đã xanh trên `eb1f3e8ab271`, giữ nguyên |
| `tests/pages/rgclean3l_slice.test.mjs` | 9/0/0 | 9/0/0 | đã xanh trên `eb1f3e8ab271`, không có SIGKILL |
| `tests/rel1_worker_imports.test.mjs` | 4/1/0 | 5/0/0 | dựng oracle ESM |
| **Tổng 10 tệp** | **81/3/0** | **84/0/0** | **84 ca** |

Hai lượt dùng chính xác các lệnh:

```sh
node --test --test-concurrency=1 tests/i18n/nx131_js_scan.test.mjs
node --test --test-concurrency=1 tests/lm/m2l5_ben_nghieng.test.mjs
node --test --test-concurrency=1 tests/pages/czp2_release_refs.test.mjs
node --test --test-concurrency=1 tests/pages/rg2_release_policy.test.mjs
node --test --test-concurrency=1 tests/pages/rg4b_renames.test.mjs
node --test --test-concurrency=1 tests/pages/rgclean3e_slice.test.mjs
node --test --test-concurrency=1 tests/pages/rgclean3h_slice.test.mjs
node --test --test-concurrency=1 tests/pages/rgclean3i_slice.test.mjs
node --test --test-concurrency=1 tests/pages/rgclean3l_slice.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/rel1_worker_imports.test.mjs
```

Regression mới, mỗi lệnh có timeout 180 giây, đã chạy cả trước/sau sửa:

```sh
node --test --test-concurrency=1 tests/lm/cifix109_thcsnq_compat.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/lm/cifix109_thcsnq_compat.test.mjs
```

## Test selector

Chỉ chạy các test bị ảnh hưởng; không chạy toàn bộ suite. Preview và run đều giới hạn ít nhất 90 phút, cho phép chờ Mac-wide test slot.

```sh
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base eb1f3e8ab271a7dc715b9a6ddbfd86baead456d6 --json
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base eb1f3e8ab271a7dc715b9a6ddbfd86baead456d6 --run
```

Preview sạch sau khi toàn bộ test riêng đã cleanup: **82/1883 tệp, full=false**, đúng sáu đường dẫn sửa; hai preview cho cùng danh sách. `E/selection.json` lưu toàn bộ tệp và lý do chọn. Run nhận slot sau `TEST_SELECT_WAIT 310989 slot=4/6`, giới hạn 5700 giây (95 phút); thời gian xếp hàng không phải lỗi. Run kết thúc exit 1, không timeout; chạy 81 tệp sau một Darwin quarantine. Dòng tổng hợp nguyên văn:

```text
TEST_SELECT pass=1075 fail=34 files=81 ms=665751 skip=18
```

34 lỗi được đối chiếu bên dưới: 11 base/env, 21 có sẵn trên base và hai lượt đếm do một subtest timeout cùng parent của NX265. Không sửa hoặc skip bất kỳ test nào trong nhóm này.

Browser được selector chọn: `tests/e9_xq_labels.test.mjs` đã chạy ca real-font atlas headless và đạt (2463,712 ms trong `E/selector-run.log`); launcher `tools/qa/act1f_browser.mjs:38` mặc định headless. Đây là kiểm chức năng font; không dùng làm chứng nhận GPU/perf. NX125/NX142 chạy các ca Node theo lệnh selector, không bật chế độ QA `--gpu`.

Đã ghi `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs`: watchdog đọc `/proc`, không có trên macOS; selector xác định đây là **base/env**, laptop CI chạy lại trên Linux.

## Đối chiếu lỗi của selector

Bản base độc lập trong `E/base` dùng HEAD detached đúng SHA dispatch, Git/index riêng và chỉ đọc object database dùng chung; node_modules/asset không đổi được liên kết từ worktree. Không fetch mạng hay đổi branch/ref chung (`E/base-export.json`). Chỉ chạy lại các tệp selector thực sự báo lỗi, với cùng chế độ preload. Mọi lệnh có timeout qua `E/run.py`; bảy lệnh sau giới hạn 600 giây mỗi tệp:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nx86_mackit_negative_fixture.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1e_activation.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx07_migration_scope.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx75_migration_fixture_lifetime.test.mjs
node --test --test-concurrency=1 tests/pages/build_pages.test.mjs
node --test --test-concurrency=1 tests/pages/cifix102_school_metadata.test.mjs
node --test --test-concurrency=1 tests/pages/cifix99_rgclean3g_oracle.test.mjs
node --test --test-concurrency=1 tests/pages/rgclean3b_slice.test.mjs
node --test --test-concurrency=1 tests/pages/rgclean3c_slice.test.mjs
node --test --test-concurrency=1 tests/lm/nx142_wave3_register.test.mjs
node --test --test-concurrency=1 tests/qa/nx265_d13_evidence.test.mjs
```

- NX86: base **2 đạt / 4 hỏng / 0 skip**, cùng bốn lỗi `AttributeError: dlsym(RTLD_DEFAULT, prctl): symbol not found` như candidate; `E/base-nx86.log`.
- I1e: base **10/1/0**, cùng lỗi `ENOENT ... scandir '/proc'` ở ca timeout grandchild; `E/base-i1e.log`.
- NX07: base **1/2/0**, cùng lỗi `NX75 supervisor requires Linux ... unsupported platform: darwin`; `E/base-nx07.log`.
- NX75: base **2/4/0**, cùng ba lỗi supervisor Linux và một assertion chờ startup migration 220 không thể khởi động; `E/base-nx75.log`.

Cả **11 ca lỗi trong bốn tệp** này được xác nhận cùng tên ca/cùng chữ ký lỗi trên base và candidate; nguồn các test byte-identical (`E/env-comparison.json`). Đây là **base/env**, giữ nguyên để laptop CI chạy lại trên Linux.

I1e để sống một child và một grandchild ở cả lượt selector lẫn base sau khi census `/proc` ném lỗi. Chỉ dọn đúng hai cây fixture do phiên này sinh, leaf trước parent; trước **mỗi** SIGTERM đều kiểm PID/start time, ancestry còn đi tới wrapper của phiên này, wrapper còn giữ log riêng và cwd thuộc worktree hoặc `E/base`. Không chọn PID bằng tên/port/SHA, không signal worker/selector hoặc tiến trình job khác. Chứng cứ: `E/selector-process-observation.json`, `E/selector-fixture-cleanup.json`, `E/base-i1e.process.json`, `E/base-i1e-fixture-cleanup.json`. Lỗi test vẫn được giữ trong tổng selector, không skip hay sửa assertion.

Các lỗi khác có sẵn trên base ghim, cùng tên ca/cùng assertion và cùng giá trị thực tế; không gán nhãn lỗi môi trường khi chưa có bằng chứng:

| Tệp | Base: đạt/hỏng/skip | Lỗi giống selector | Log base |
|---|---:|---|---|
| `tests/pages/build_pages.test.mjs` | 33/1/0 | dòng 212: `js/net/session.js`, `false` → expected `true` | `E/base-build-pages.log` |
| `tests/pages/cifix102_school_metadata.test.mjs` | 2/1/0 | negative control dòng 30: `0 !== 1` | `E/base-cifix102.log` |
| `tests/pages/cifix99_rgclean3g_oracle.test.mjs` | 3/1/0 | dòng 48: thiếu surviving diagnostics | `E/base-cifix99.log` |
| `tests/pages/rgclean3b_slice.test.mjs` | 9/2/0 | census `0 !== 33`; manifest SHA `f4d6f321…` khác pin `3a7f4dbf…` | `E/base-rgclean3b.log` |
| `tests/pages/rgclean3c_slice.test.mjs` | 5/1/0 | census dòng 248: `0 !== 4` | `E/base-rgclean3c.log` |
| `tests/lm/nx142_wave3_register.test.mjs` | 9/15/0 | đủ 15 flag cases đều thiếu `hoanbien` ở danh sách expected dòng 236 | `E/base-nx142.log` |

NX265: selector có một subtest `nonnumeric triangles` hỏng do `spawnSync ... ETIMEDOUT` sau 20 giây và parent bị tính hỏng theo, tổng hai ca. Chạy riêng toàn tệp trên base đạt **64/0/0** (3,294 giây); chạy lại cùng lệnh trên candidate đạt **64/0/0** (3,305 giây). Timeout không tái hiện; chưa xác định nguyên nhân. Nguồn test/reporter không đổi, không tăng timeout hay sửa assertion. Log: `E/base-nx265.log`, `E/rerun-nx265.log`.

`E/selector-failure-comparison.json` đối chiếu tự động đủ **32 lỗi giống base** trong mười tệp theo tên ca/chữ ký lỗi/giá trị thực tế; xác nhận nguồn test của cả mười tệp và NX265 giống từng byte với blob base. 21 lỗi ở bảng trên là lỗi kế thừa trên base; 11 lỗi Darwin là base/env. Giữ nguyên tổng selector thô **1075/34/18**; lượt chạy lại NX265 không thay thế hoặc làm mất hai lỗi đã ghi.

Đánh giá **GO cho phạm vi CIFIX109**: mười tệp yêu cầu đạt 84/84, regression mới đạt 4/4 ở cả plain/preload và đã chứng minh đỏ trên base. Các sửa oracle có quyết định owner làm căn cứ; không phát sinh lỗi mới trong mã/test được giao. Bộ selector vẫn đỏ với các lỗi nền và timeout nêu rõ ở trên; chưa có chứng nhận toàn repo xanh.

## Phạm vi, incidental và commit

- Đổi ba test cũ nêu trên, thêm một regression, cập nhật bài học ở `KNOWLEDGE.md:1` và báo cáo này. Mã chạy, asset/ASSETS_SHA, tools/ai và các checker được bảo vệ không đổi. `E/scope-check.json` xác nhận đúng sáu đường dẫn và 15 tệp liên quan/protected byte-identical với base (bao gồm cả bảy test đã xanh).
- Incidental: không có.
- Không push/deploy/release, không cài phụ thuộc hoặc tải tài nguyên ngoài, không dùng child agent, không đọc credentials/auth homes, không đụng tiến trình job khác.
- Commit trên nhánh riêng sau khi kiểm thử hoàn tất; SHA và manifest cuối ghi riêng trong `E/commit.json` để báo cáo không tự tham chiếu hash commit chứa nó.

STATUS: GO
