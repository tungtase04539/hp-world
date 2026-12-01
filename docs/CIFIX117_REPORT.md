# CIFIX117 — hồi quy sau HOTFIXEDGES

- Base ghim: `8918d13a78b72236dfc75e01c774a026a4e5dd3e`; nhánh `mac/CIFIX117`.
- Môi trường: macOS arm64, Node 24 đã cấp sẵn. E = `/Users/macstudio/hp-world-work/jobs-out/CIFIX117`.
- Đã đọc `CLAUDE.md`, các mục liên quan trong `KNOWLEDGE.md`, cùng `ids.txt`, `failures.txt`, `culprit.diff`, `culprit_log.txt` qua MAC_ATTACH. Không dùng local noibo làm diff target.

## Nguyên nhân gốc và quyết định đã duyệt

HOTFIXEDGES gộp cả sửa AO lẫn commit phát hành `1995c3693357c4a0be49280f285cede645695caf`. Chính commit phát hành ghi:

> Phát hành 1 (15/11): bật NQ_DEFAULT + SCHOOLS_DEFAULT; schoolpack validate coi legacy.flag là dữ kiện lịch sử

Commit này đổi đúng `NQ_DEFAULT: false → true`, `SCHOOLS_DEFAULT: false → true`, giữ `NQ_SYNC_DEFAULT=false`. Merge owner `bd485478aace7511b493b2ae8fb0da98e70067bd` ghi:

> merge(HOTFIXEDGES): gộp lại sau khi đã duyệt (máy chậm/hết hạn khoá) into noibo

Đây là bằng chứng thay đổi mặc định có chủ đích và đã duyệt theo ngoại lệ ở mục 3 của task. Không tìm thấy đặc tả HOTFIXEDGES riêng trong checkout/attachment; không suy diễn yêu cầu từ candidate. Bản chép commit/patch: `E/release-defaults-decision.txt`, `E/approved-merge.txt`.

Ba nguồn lỗi:

1. Fixture full-world CENTRALSTRIP dùng query trống nên sau release tự bật trường học. Cây ngoài parcel đổi (7298 → 7243), updater 18 → 19; snapshot vẫn đo thế giới OFF. CIFIX105 gọi lại cùng fixture/oracle nên hỏng theo.
2. CIFIX85 và RGCLEAN3h vẫn kỳ vọng NQ/schools OFF; RGCLEAN3m so toàn byte flag hiện tại với dispatch trước phát hành. Các kỳ vọng đó mâu thuẫn với commit đã duyệt.
3. RGCLEAN3h giữ biến top-level `legacyConfigured` suốt lượt kiểm, khiến parser graph legacy và current cùng sống. Mac tái hiện RSS đỉnh 4.061.921.280 byte. CI chỉ ghi SIGKILL, chưa đủ chứng minh OOM; gate heap mới tái hiện độc lập việc giữ graph làm hết heap.

## Sửa gì

- `tools/qa/centralstrip/world_fixture.mjs:9`: đặt rõ nq/sync/schools/v2 OFF trước import world; `URLSearchParams.set` loại duplicate, giữ query không liên quan. Giữ nguyên snapshot, mọi ngưỡng cây/cost, collider, traffic và updater.
- `tests/doson_cifix85_nq_boot.test.mjs:28`: save on/hs với query trống chọn `nq_hs` theo mặc định phát hành.
- `tests/pages/rgclean3h_slice.test.mjs:118`: chỉ trả chuỗi diagnostic từ lượt legacy, cho phép GC thu hồi graph trước lượt current; không bớt nguồn quét hay diagnostic. Dòng 187 kiểm đúng bốn mặc định phát hành.
- `tests/pages/rgclean3m_slice.test.mjs:247`: so byte live NQ/schools với blob release đã duyệt, V2 vẫn so dispatch. Hai commit fixture OFF/ON tiếp tục dựng từ dispatch `74344630`, giữ bốn multiset lỗi đóng băng và `ASSETS_SHA` cũ.
- `tests/cifix117_release_defaults.test.mjs:1`: regression tự nạp register, replay các oracle thật, kiểm kill switch/flag rollback, wiring boot, SC07/source-byte drift và chạy đủ bảy ca campus với heap 1536 MiB. Mock chỉ ở biên dựng world đắt tiền của ca kiểm context; hai test integration hiện có vẫn dựng world thật T1/T3.
- `KNOWLEDGE.md:1`: ghi nguyên nhân và bẫy mặc định phát hành/parser graph.

Không sửa mã game, AO, mặc định phát hành hay asset để chữa oracle. `E/unchanged-sources.json` chứng minh 11 tệp giữ nguyên byte, gồm `js/post.js`, hai flag runtime, world, validator schoolpack, baseline CENTRALSTRIP, hai test integration không đổi và ba công cụ text được task bảo vệ.

## Test oracles updated

| Tệp:dòng hiện tại | Trước → sau | Bằng chứng và coverage giữ lại |
| --- | --- | --- |
| `tests/doson_cifix85_nq_boot.test.mjs:28` | Query trống + save on/hs: override `null` → `nq_hs` | `1995c369` bật NQ mặc định; runtime boot đã gọi `nqEnabled(location.search)`. Giữ cả 32 tổ hợp giới/tier/save/query, explicit OFF, save OFF/none, wardrobe hỏng và ba mutation wiring. |
| `tests/pages/rgclean3h_slice.test.mjs:187` | `NQ_DEFAULT=false`, `SCHOOLS_DEFAULT=false` → cả hai `true` | Đúng hai dòng release `1995c369`, được merge `bd485478` duyệt. `NQ_SYNC_DEFAULT` và `V2_DEFAULT` vẫn `false`; giữ đủ năm hash/thứ tự block SC07 và toàn bộ assertion text/parity/multiset. |
| `tests/pages/rgclean3m_slice.test.mjs:251` | Toàn byte live NQ/schools bằng dispatch OFF → bằng blob release ON `1995c369` | So byte toàn tệp với commit owner độc lập, không lấy candidate làm expected. V2 vẫn ghim dispatch OFF; input committed OFF và fixture release ON vẫn lấy từ dispatch, không đổi bốn multiset, duplicate hay pin asset. |

Chuẩn bị context CENTRALSTRIP đổi từ OFF ngầm sang OFF tường minh tại helper; không sửa assertion trong `tests/centralstrip_integration.test.mjs` hoặc `tests/lm/cifix105_oracles.test.mjs`. Sửa lifetime graph không đổi oracle. AST audit `E/assertion-audit.json` đếm assertion trước/sau lần lượt 9/9, 40/40, 63/63; chỉ ba call-site pin/preparation trong bảng trên đổi biểu thức. Không xoá/skip test, nới ngưỡng hay thêm bỏ qua.

## Tái hiện và kết quả sau sửa

Mỗi tệp chạy riêng từ gốc worktree bằng đúng lệnh CI dưới đây, bọc `timeout --foreground 900s`; log `E/before-<tên>.log`, `E/after-<tên>.log`.

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/centralstrip_integration.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/doson_cifix85_nq_boot.test.mjs
node --test --test-concurrency=1 tests/lm/cifix105_oracles.test.mjs
node --test --test-concurrency=1 tests/pages/rgclean3h_slice.test.mjs
node --test --test-concurrency=1 tests/pages/rgclean3m_slice.test.mjs
```

| Tệp | Base đạt/hỏng/skip | Sau sửa đạt/hỏng/skip |
| --- | --- | --- |
| centralstrip_integration | 0/2/0 | 2/0/0 |
| doson_cifix85_nq_boot | 1/1/0 | 2/0/0 |
| lm/cifix105_oracles | 4/2/0 | 6/0/0 |
| pages/rgclean3h_slice | 6/1/0 | 7/0/0 |
| pages/rgclean3m_slice | 6/4/0 | 10/0/0 |
| Tổng | 17/10/0 | 27/0/0 |

Không có tệp “đã xanh trên base”. RGCLEAN3h trên Mac chạy xong và lộ pin OFF; SIGKILL của Linux không tái hiện với heap mặc định. RGCLEAN3m sau sửa chạy đủ bốn plan trong khoảng 180 giây; base dừng sớm ở pin, không phải so sánh thời gian cùng lượng việc.

## Regression mới và bộ nhớ

```sh
node --test --test-concurrency=1 tests/cifix117_release_defaults.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/cifix117_release_defaults.test.mjs
node --max-old-space-size=1536 --test --test-concurrency=1 tests/pages/rgclean3h_slice.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/e10_hermetic_census.test.mjs
```

Bản regression cuối chạy lại trên đúng bốn source của base ghim (khôi phục candidate nguyên byte trong `finally`) ở cả plain/preload: **1 đạt / 5 hỏng / 0 skip**. Bốn lỗi đúng context/boot/pin; lỗi thứ năm là campus child hết heap (`FATAL ERROR ... heap out of memory`, SIGABRT), không phải lỗi loader. Log `E/final-regression-on-base-{plain,preload}.log`; script đối chứng `E/prove_final_on_base.py`.

Sau sửa: **6/0/0** ở cả plain/preload, log `E/final-regression-after-{plain,preload}.log` (timeout 180 giây mỗi lệnh). E10 sau stage tệp mới: **3/0/0**, không thêm allow-list hay sửa census. Tổng hợp: `E/test-matrix.json`.

Đo `/usr/bin/time -l` với cùng lệnh CI RGCLEAN3h: RSS đỉnh **4.061.921.280 → 3.354.509.312 byte**; cả hai lượt giữ đủ bảy ca. Sau sửa với heap 1536 MiB: **7/0/0**, RSS **2.125.086.720 byte**. Các log `E/{before,after}-rgclean3h-resources.log`, `E/after-rgclean3h-heap1536.log`. Heap gate mới giữ status=0, đúng 7 tests/7 pass và zero fail/cancelled/skip/todo; không dùng giới hạn này để bỏ qua ca.

## Selector

```sh
RGCLEAN3M_E=/Users/macstudio/hp-world-work/jobs-out/CIFIX117 timeout --foreground 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 8918d13a78b72236dfc75e01c774a026a4e5dd3e --run --concurrency 1 --test-timeout 900000
```

Primer chọn **95/1901**, `full=no`; một `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` do `/proc`/detached watchdog, base/env theo task và do laptop CI kiểm trên Linux. Chạy 94 tệp còn lại tuần tự, không chạy full suite. `RGCLEAN3M_E` chỉ đặt nơi tạo fixture tạm vào E. Log `E/selector-run.log`, exit 1, kết quả nguyên văn:

```text
TEST_SELECT pass=1166 fail=15 files=94 ms=1362178 skip=18
```

Đã đối chiếu cả bảy tệp hỏng trên **worktree sạch hoàn toàn tại base ghim**. Script lưu riêng candidate, bỏ mọi sửa đổi và hai tệp mới khỏi cây/index, xác nhận `git status --porcelain` rỗng, chạy từng tệp rồi khôi phục nguyên byte trong `finally`. Lệnh đối chứng (timeout ngoài 2700 giây, mỗi child có timeout riêng):

```sh
timeout --foreground 2700s python3 /Users/macstudio/hp-world-work/jobs-out/CIFIX117/verify_selector_base.py tests/nx86_mackit_negative_fixture.test.mjs tests/pages/build_pages.test.mjs tests/pages/cifix112_registered_school_oracles.test.mjs tests/pages/rgclean3b_slice.test.mjs tests/v2/i1e_activation.test.mjs tests/v2/nx07_migration_scope.test.mjs tests/v2/nx75_migration_fixture_lifetime.test.mjs
```

Các lệnh Node con dùng `--test --test-concurrency=1 --test-reporter=spec`; root/v2 thêm `--import ./tests/net/register.mjs`, ba tệp pages chạy plain. Lệnh đầy đủ và log riêng nằm trong `E/base-env-results.json`.

| Tệp | Base sạch đạt/hỏng/skip | Lỗi trùng selector | Phân loại |
| --- | --- | --- | --- |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 2/4/0 | Supervisor gọi `prctl`, macOS không có symbol | base/env Linux |
| `tests/pages/build_pages.test.mjs` | 33/1/0 | `assets/art/cde/D_portrait_man_ga.webp`: 10650 byte, expected 42648 | Asset/pin có sẵn trên base; không kết luận do macOS |
| `tests/pages/cifix112_registered_school_oracles.test.mjs` | 2/2/0 | Hai child vấp pin `tools/pages_manifest.json` | Pin có sẵn trên base |
| `tests/pages/rgclean3b_slice.test.mjs` | 10/1/0 | Cùng pin manifest | Pin có sẵn trên base |
| `tests/v2/i1e_activation.test.mjs` | 10/1/0 | `ENOENT ... scandir '/proc'` | base/env Linux |
| `tests/v2/nx07_migration_scope.test.mjs` | 1/2/0 | Supervisor yêu cầu Linux `/proc`/`prctl`, từ chối darwin | base/env Linux |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 2/4/0 | Cùng supervisor; ca đầu không thể tới startup rồi timeout 35 giây | base/env Linux |

Pin manifest ở cả base và selector: actual `1b0d9adf11075aceca64ca7e0124aad4ffe39d6ac762f79c1b24aa2a4da1d4ea`, expected `3a7f4dbfc1d03d4af6ccfcaf70e0b7944fa4be2b9ec03e454fc0be1068a7f260`. Đối chiếu tự động xác nhận đúng **15 tên ca hỏng và dấu vết nguyên nhân** trùng nhau (`E/base-env-comparison.json`). Có 11 lỗi môi trường Linux và 4 lỗi asset/pin đã tồn tại; không sửa các tệp ngoài CIFIX117 để che kết quả selector. Chứng cứ base sạch: `E/base-env-clean-status.txt`; cả bảy candidate được khôi phục đúng hash: `E/base-env-candidate-restoration.json`.

I1e gọi `/proc` rồi để lại fixture detached làm runner chưa thoát. Ở cả selector và đối chứng base, chỉ dọn đúng hai PID con do lệnh của phiên này sinh ra, sau khi kiểm lại chuỗi tổ tiên tới timeout riêng và cwd trong worktree. Không tìm/kill theo tên, port hoặc nhóm. Test vẫn được ghi hỏng; không đổi assertion/skip. Bằng chứng PID/cwd và tín hiệu: `E/i1e-owned-process-observation.json`, `E/i1e-owned-cleanup.json`, `E/base-i1e-process-observation.json`, `E/base-env-owned-cleanup.json`.

Theo REGRESSION SCOPE, test browser có sẵn `tests/e9_xq_labels.test.mjs` do selector chọn đã chạy headless và đạt, gồm raster phông thật qua `act1f_browser.mjs`. Đây là kiểm chức năng, không phải chứng nhận GPU/perf. Hai nhánh GPU tùy chọn của NX125/NX142 không được gọi. Các gate mới của CIFIX117 đều Node-only; không mở browser riêng.

## Incidental

Không có sửa census/count/registry ngoài phạm vi. Giữ CRLF sẵn có của RGCLEAN3h; kiểm whitespace bằng `git -c core.whitespace=cr-at-eol diff --check`.

STATUS: GO
