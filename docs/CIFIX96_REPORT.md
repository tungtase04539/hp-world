# CIFIX96 — sửa hợp đồng renderer của regression GFX2FIXa

Test CI nay chạy đủ bốn cấu hình draw thật trên SwiftShader; mode native giữ lease và assertion GPU cũ. Regression mới đỏ trên base và xanh cả plain/preload; không đổi runtime hay 19 assertion draw. GO cho phần sửa CI này.

Base ghim: `5cf861e26e867b739cb9bf3262e35b17c4c931e2`; nhánh `mac/CIFIX96`. Chứng cứ `E=/Users/macstudio/hp-world-work/jobs-out/CIFIX96`. Đã đọc CLAUDE.md, KNOWLEDGE.md liên quan CIFIX95/X0d/XB6 và tài liệu gfx XB6/XB4H/render_core, cùng đặc tả gốc, failures, ids và diff qua MAC_ATTACH. Không dùng ref noibo cục bộ.

## Nguyên nhân gốc

Merge `543575c` thêm test draw với GPU lease và assertion cấm SwiftShader/llvmpipe/software vô điều kiện. Attachment CI hp-box ghi renderer SwiftShader và lỗi duy nhất `native GPU required`; assertion này đứng trước toàn bộ assertion về GL, sampler và canopy. Runtime GFX2FIXa sửa đúng cơ chế sampler: `leaf_light.js` dùng `gfx4b_shadow()` khi có packed RGBA shadow, giữ `getShadow()` cho native shadow. Không có bằng chứng hồi quy runtime cần sửa.

Đối chứng trên base, browser thật với backend software tường minh: 0 đạt / 1 hỏng / 0 skip đúng tại `native GPU required`, renderer `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver)`. Preload `E/base-software-preload.mjs` chỉ thay launcher/lease bằng CPU SwiftShader, không thay byte test, probe hay runtime. Đây là chẩn đoán cùng cơ chế CI trên Mac, không phải lượt chạy container Linux.

Đúng lệnh CI **đã xanh trên `5cf861e26e867b739cb9bf3262e35b17c4c931e2` khi chạy trên Mac/native**: 1/0/0, 395,435 giây gồm chờ lease (`base-native.tap`). Đây là khác biệt backend, chưa phải có người sửa lỗi CI: target base vẫn có assertion cấm SwiftShader, còn runtime và browser probe trùng byte merge thủ phạm. Không sửa runtime đang xanh; chỉ sửa hợp đồng môi trường sai của test theo ngoại lệ mục 3.

## Sửa đổi

- `tests/gfx_gfx2fixa_draw.test.mjs:14,18,32`: CI mặc định chọn SwiftShader tường minh; `GFX2FIXA_NATIVE=1` chạy nguyên bốn ca qua GPU lease và launcher native cũ. Dòng 41–45 kiểm identity không rỗng và khớp backend; mỗi ca ghi backend + renderer trong diagnostic và JSON evidence. Không tự fallback.
- `tests/gfx_cifix96_draw_backend.test.mjs:1,16,96`: regression mới tự nạp register đầu tệp, chạy callback/assertion gốc với browser/lease boundary giả; kiểm Linux/Mac, executable, bốn ca và fixture thật qua listener port0, cleanup, native từ chối software, backend sai và launch failure. Dòng 145 có bốn đối chứng lỗi GL/canopy/restore/LOD, chứng minh CI vẫn thực thi assertion cũ. Listener HTTP thật chỉ được gắn observer để kiểm cleanup cả khi launch lỗi; không giả server.
- `KNOWLEDGE.md:1`: ghi nguyên nhân, hợp đồng CI/native và giới hạn chứng minh.

## Test oracles updated

Căn cứ ngoại lệ ở CIFIX96 mục 3: được sửa chính test sai khi chứng minh bằng yêu cầu. CIFIX96 mô tả CI chạy trong **“container hp-box:3 … --network none”**; KNOWLEDGE, X0dFU item5: **“Hộp không /dev/dri/NVIDIA”**. Tài liệu `docs/gfx/render_core.md` cho phép **“a software adapter can exercise a requested tier without concealing its real GPU string”**. Đặc tả GFX2FIXa yêu cầu native cho đối chứng hình ảnh/timing và ghi **“New tests must fail … not missing imports, timeout or skip”**; đưa yêu cầu có GPU vào mọi lượt CI đã chặn các assertion chức năng trên chính môi trường bắt buộc. Giữ yêu cầu native bằng mode tường minh chạy cùng bốn ca, cùng probe và toàn bộ assertion. Software không chứng nhận GPU/look/perf hay Gate B.

Mọi thay đổi oracle chỉ ở `tests/gfx_gfx2fixa_draw.test.mjs`:

- Cũ dòng 16/29 → mới dòng 18/32–33: luôn lease + launcher GPU → chọn backend CI software hoặc native opt-in. Native vẫn lease, đúng GPU args cũ, không fallback.
- Cũ dòng 38 → mới dòng 42–45: `doesNotMatch(result.gpu,/swiftshader|llvmpipe|software/i,'native GPU required')` vô điều kiện → giữ nguyên assertion đó khi native; CI phải `match(/swiftshader/i)`, và cả hai đều đòi identity không rỗng. Không chấp nhận renderer bất kỳ.
- Bổ sung nhãn backend trong diagnostic/evidence. Không đổi một giá trị số học, record, ngưỡng pixel, sampler cap, coverage, shader key, LOD hoặc context-restore expectation nào; không xóa/skip test.

## Kiểm tra trước/sau

Số liệu là đạt/hỏng/skip. Mọi lệnh dài có `timeout`; selector có deadline ít nhất 90 phút.

| Kiểm tra | Trước | Sau | Chứng cứ |
|---|---:|---:|---|
| CI Linux đính kèm | 0/1/0 | CI sau merge chạy lại | `failures.txt` MAC_ATTACH |
| Đúng lệnh CI trên Mac, browser thật | native 1/0/0 | software 1/0/0 | `base-native.tap`, `final-software.tap` |
| Browser thật, base + SwiftShader | 0/1/0 | 1/0/0 | `base-software.tap`, `final-software.tap` |
| Native opt-in, browser thật | — | 1/0/0 | `final-native.tap`, Apple Metal |
| Regression mới plain Node | 4/12/0 | 16/0/0 | `regression-final-base-red-plain.tap`, `regression-green-plain.tap` |
| Regression mới preload | 4/12/0 | 16/0/0 | `regression-final-base-red-preload.tap`, `regression-green-preload.tap` |
| Regression + bốn tệp GFX2FIXaFU/FUFU liên quan, preload | — | 21/0/0 | `focused-preload.tap` |

```sh
timeout 1800s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_gfx2fixa_draw.test.mjs
timeout 300s node --import "$E/base-software-preload.mjs" --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_gfx2fixa_draw.test.mjs
timeout 180s node --test --test-concurrency=1 tests/gfx_cifix96_draw_backend.test.mjs
timeout 180s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_cifix96_draw_backend.test.mjs
GFX2FIXA_NATIVE=1 timeout 1800s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_gfx2fixa_draw.test.mjs
timeout 300s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_cifix96_draw_backend.test.mjs tests/gfx_gfx2fixafufu_restore.test.mjs tests/gfx_gfx2fixafufu_shadows.test.mjs tests/gfx_gfx2fixafu_restore.test.mjs tests/gfx_gfx2fixafu_batch.test.mjs
```

Lượt software cuối dùng deadline 600 giây, evidence `GFX2FIXA_EVIDENCE=$E/final-software`; native dùng `$E/final-native`. Đối chứng đỏ cuối chạy chính regression cuối trên detached worktree `E/base` tại base ghim, chỉ overlay test mới, cả plain/preload đều 4/12/0; lỗi hai ca CI là **`native GPU required`**, không missing import/setup/timeout/skip. `base-regression-proof.json` ghi SHA-256 regression, target blob `9659697ae502e0dd082b136bd9975dd296f45e1b` và kết quả. Đã gỡ overlay thuộc việc để base trở lại sạch trước replay lỗi selector; dependency chỉ liên kết bản có sẵn, không cài/tải.

`source-parity.json`: 10/10 nguồn kiểm tra trùng SHA-256 base (năm runtime GFX2FIXa, draw_probe, assets pin, gpulock và register/loader); toàn bộ đuôi 19 assertion draw từ `records.length` đến cleanup trùng byte base. `draw-metrics.json` ghi kết quả thật, GL error rỗng ở mọi ca:

| Cấu hình | Native base → sau | Software sau | Sau context restore |
|---|---:|---:|---|
| T3 packed | 2.256 → 2.256 canopy pixel | 2.256 | bằng chính coverage trước restore |
| T2 packed | 2.256 → 2.256 | 2.256 | bằng chính coverage trước restore |
| T3 native-shadow | 2.256 → 2.256 | 2.256 | bằng chính coverage trước restore |
| T1 packed | 1.838 → 1.838 | 1.847 | bằng chính coverage trước restore |

Không so pixel giữa hai backend thành oracle chất lượng hình ảnh. `native` trong tên evidence `regression-T3-native.json` là đường native-shadow của ca không packed; `backend` ghi mode kiểm, `gpu`/diagnostic ghi identity renderer thật và assertion bắt buộc chúng khớp nhau.

## Selector

`selection.json`/`selection.stderr`: base đúng SHA ghim, bốn tệp đổi, chọn 79/1.861 tệp, `full=no`. Đã chạy đúng lệnh dưới với deadline 90 phút, concurrency 1; các ca browser được thực thi chạy headless.

```sh
timeout 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 5cf861e26e867b739cb9bf3262e35b17c4c931e2 --run --concurrency 1
```

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` do watchdog Linux đọc `/proc`, được primer phân loại base/env và CI Linux chạy lại; không thêm skip trong việc. Primer đã chờ 1.200.004 ms rồi tự chạy theo cơ chế `TEST_SELECT_WAIT_OVERFLOW`; không dừng/chạy lại hoặc thay giới hạn slot. 78 tệp được thực thi; không chạy full suite. Dòng thô, exit 1:

```text
TEST_SELECT pass=1071 fail=32 files=78 ms=1396118 skip=18
```

Cả 32 lỗi trong chín tệp đều được tái hiện trên base: 11 base/env và 21 base/inherited. Không có lỗi ở deliverable mới/sửa; giữ nguyên kết quả đỏ và các skip/TODO sẵn có (18 skip, một TODO), không nới oracle để làm xanh selector. `baseline-comparison.json` ghép đủ 32 assertion theo tên và lỗi thực tế; 30/31 block spec có message trùng sau chuẩn hóa đường dẫn/stack/timing, block còn lại cùng lỗi thiếu blob Git lịch sử, và I1e TAP cùng lỗi `/proc`. `selection-complete.json` kiểm lại graph sạch sau test, giữ nguyên bốn tệp đổi và đúng 79 test đã chọn; không thiếu mục nào.

## Đối chứng lỗi nền

Base control `E/base` là detached worktree nguyên vẹn tại đúng SHA ghim, status sạch sau khi gỡ overlay regression; chỉ liên kết dependency có sẵn. Các lỗi root/V2 được selector báo đều khớp lỗi base trên Mac:

| Tệp | Đối chứng base | Phân loại và chứng cứ |
|---|---|---|
| `tests/nx86_mackit_negative_fixture.test.mjs` | 2/4/0, cùng `AttributeError: dlsym(RTLD_DEFAULT, prctl): symbol not found` ở cả bốn ca | base/env; `base-nx86.tap` |
| `tests/v2/i1e_activation.test.mjs:153` | Ca đích 0/1/0, cùng `ENOENT: … scandir '/proc'`, cùng `processRows`/`Timeout.collect` | base/env; `base-i1e.tap`, `base-i1e-control.log` |
| `tests/v2/nx07_migration_scope.test.mjs:12,17`, `tests/v2/nx75_migration_fixture_lifetime.test.mjs:32,88,107,207` | 3/6/0, cùng supervisor yêu cầu Linux `/proc` + `prctl`; ca chờ startup đỏ cùng `real migration 220 startup must be held` | base/env; `base-v2-migrations.tap` |
| `tests/pages/build_pages.test.mjs:175,449` | Hai ca lọc 0/2/0; cùng bốn finding `facade_atlas.js` (giữ occurrence 1207:26 trùng) và status 1 thay vì 2 | base/inherited; `base-pages.tap` |
| `tests/pages/rgclean3b_slice.test.mjs:122,314` | Hai ca lọc 0/2/0; cùng census 4 thay vì 33 và `git show c189e81…:tests/lm/cifix93_baseline.mjs` không có blob lịch sử | base/inherited; `base-rgclean3b.tap` |
| `tests/pages/rgclean3c_slice.test.mjs` | Ca census lọc 0/1/0; cùng 4 thay vì snapshot 36 | base/inherited; `base-rgclean3c.tap` |
| `tests/pages/rgclean3n_slice.test.mjs:283` | Ca catalogue lọc 0/1/0; cùng 390 thay vì 391 | base/inherited; `base-rgclean3n.tap` |
| `tests/lm/nx142_wave3_register.test.mjs:596` | Cả tệp 9/15/0; cùng `flagsProbe:235`, registry có thêm `hoanbien` so với danh sách OLD; đủ 15 tên ca khớp | base/inherited; `base-nx142.tap` |

Lệnh replay: `timeout 300s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nx86_mackit_negative_fixture.test.mjs`; `timeout 600s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx07_migration_scope.test.mjs tests/v2/nx75_migration_fixture_lifetime.test.mjs`. I1e chạy `timeout 120s python3 E/base_i1e_control.py`, gọi đúng ca đích qua Node 24, preload register, `--test-name-pattern 'I1e smoke timeout cleans a real detached grandchild before returning'`; toàn bộ argv có trong `base-i1e-ownership.json`.

Replay pages: `timeout 900s node --test --test-name-pattern 'kế hoạch dựng từ HEAD: không lỗi|deploy_pages: giữ cổng' tests/pages/build_pages.test.mjs`; `timeout 600s node --test --test-name-pattern 'whole shipped family|protection pins' tests/pages/rgclean3b_slice.test.mjs`; `timeout 600s node --test --test-name-pattern 'whole shipped family' tests/pages/rgclean3c_slice.test.mjs`. Ca deploy chỉ dùng wrangler stub và dry-run của test, không đăng nhập hay phát hành thật. Không sửa scanner/census/pin để làm xanh các lỗi nền.

Hai đối chứng cuối: `timeout 600s node --test --test-name-pattern 'complete independent authored catalogue' tests/pages/rgclean3n_slice.test.mjs`; `timeout 300s node --test tests/lm/nx142_wave3_register.test.mjs`.

I1e báo lỗi rồi còn giữ fixture hai cấp. Đã xác minh PID/start identity/ancestry tới launcher session `timeout` PID 12825 và cwd worktree trước từng SIGTERM chỉ tới fixture 68956/68955; không signal test runner hay process job khác. Sau khi fixture thoát, selector tự chạy tiếp. Đối chứng base dùng Popen của controller session làm nguồn ownership và dọn riêng 91261/91250, cwd `E/base`, test exit 1 với lỗi `/proc` đã nêu. Bằng chứng `selector-ownership-start.json`, `selector-i1e-cleanup.json`, `base-i1e-ownership.json`, `cleanup-status.json` xác nhận cả bốn generation đã thoát. Không kill theo tên/command/port/SHA, không đụng temp hay lock của job khác.

## Incidental và phạm vi

Không có incidental. Runtime, fixture browser, asset/ASSETS_SHA, tools/ai, loader và scanner đều giữ nguyên. Không push/deploy/release, restart server, child agent, tải/cài phụ thuộc hay truy cập credential/auth home.

`git diff --check` sạch; đúng bốn tệp: hai test, KNOWLEDGE và báo cáo. Các check trực tiếp và graph cuối đã hoàn tất, không còn tiến trình fixture của lượt việc cần dọn. Commit dùng hooks rỗng riêng trong E và tắt GPG cho lệnh commit, không đọc/chạy hook bên ngoài phạm vi.

Phạm vi GO của việc là sửa test CI. Các allocation/whole-scene OFF parity và Gate B còn mở trong báo cáo GFX2FIXa gốc giữ nguyên; không phát hành provide `GFX2FIXa_FIX: PASS`. Rollback: revert commit CIFIX96 trên nhánh nhận merge; không có dữ liệu/asset cần di trú.

STATUS: GO
