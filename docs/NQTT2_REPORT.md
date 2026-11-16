# NQTT2 — Bình hoa tri ân cả trường

Bản mã tính năng: `11d5f038cf7aac2024ee7b206ae02b0fe28c62de`; pin hồi quy cập nhật tới `1fc2d2d4f`, nhánh `mac/NQTT2`. BASE ghim: `5e0a5302f2735328ba269df72c8c4bc7554b2af2`. Không dùng ref noibo cục bộ. Không push, deploy, restart, đổi runtime/env hay ASSETS_SHA; không cài dependency, tải mạng hoặc dùng tác tử con.

## Kết quả và quyết định áp dụng

- API hoa chỉ trả tổng ngày/khóa; bearer → limiter tài khoản → gateActor. Session active phải trong campus hoặc dải mép 10 m; server quyết ngày VN. Khoa dùng `js/shared/school_year.js` cho student/alumni, gồm 2025–2028 và 1990–1993; từ chối 2030–2033.
- R8/R9 thắng quy tắc cũ: một bông/account/ngày VN, kể cả đổi thầy/khóa. Migration **250_nq_flowers.sql** theo X1/R3; bảng chống trùng chỉ giữ account/ngày, bảng tổng ẩn danh tách riêng. Transaction chống retry/concurrency; erase xóa chống trùng và giữ tổng. Có kiểm migration không trùng phiên bản, RLS và REVOKE PUBLIC.
- Client board/wall sync mặc định ON; identity có cờ riêng OFF theo R6. Vase đăng ký JSON vi/en tại module; số chỉ đi qua uiFormat. Queue ≤8, dedup ngày:thầy, bỏ ngày cũ/400/403; pull 60 giây trong trường, disabled nghỉ 10 phút. Offline/opt-out giữ chalk op log nền, không có chip/request. Với server disabled, một GET thăm dò nhận enabled:false rồi nghỉ 10 phút, đúng nhánh pull được yêu cầu; không tạo chip hay POST trong thời gian đó. Hiệu ứng thủ tục, reduced motion chỉ chữ, confetti T0/T1/T2/T3 = 60/120/200/300.
- R14: chỉ ăn mừng mốc cao nhất mới vượt, ghi các mốc thấp đã xong im lặng. Hội trường chưa có bục MC → hiện số bằng chip trên màn hình; bục + bình hoa 3D chờ duyệt B1→B3.
- R7 lấy phương án ĐẦU: server board/look/flowers giữ mặc định false, không tự bật ở một hotfix. O7 ghi đủ bốn runtime env ON chỉ khi chủ nói “phát hành”; NQ_ID vẫn false. Không cần sửa các boot off cũ vì default server không đổi.

## Công tắc release 2

| Cờ | Mặc định sau job | Bật theo lệnh phát hành / kill switch |
|---|---|---|
| NQ_SYNC_DEFAULT | true | `?nq2011sync=0` tắt board/wall/flowers phía client |
| NQ_ID_SYNC_DEFAULT | false | `?nq2011id=1` opt-in rõ ràng, vẫn cần general sync; mặc định không nạp sync/report UI |
| NQ_BOARD_ENABLED | false | Chủ đặt `=true`; `=false` + restart theo lệnh chủ để tắt |
| NQ_LOOK_ENABLED | false | Như trên |
| NQ_FLOWERS_ENABLED | false | Như trên |
| NQ_CLASSPHOTO_ENABLED | do NQTT3 sở hữu | Kiểm `=true` cùng batch, không phát hành từng phần |
| NQ_ID_ENABLED | false, giữ nguyên | Không bật trong release này |

Runbook: `docs/multiplayer/MAC_SERVER.md` O7 có đủ `NQ_BOARD_ENABLED=true`, `NQ_LOOK_ENABLED=true`, `NQ_FLOWERS_ENABLED=true`, `NQ_CLASSPHOTO_ENABLED=true`, smoke từng env và GET enabled:true sau lệnh chủ. `.env.example` chủ động ghi false.

## Kiểm thử và đối chứng BASE

`E` = `/Users/macstudio/hp-world-work/jobs-out/NQTT2`.

- Fails-on-base: `E/base-red.log`, 16 ca đỏ (14 server + hai ca đầu client): endpoint 404, config thiếu flowers, chưa có migration/module và sync còn false. Đây là trạng thái BASE trước triển khai, không lấy một lỗi môi trường làm đối chứng tính năng.
- Server mới: **14 đạt / 0 lỗi**, `E/server-flowers-final.log`; kiểm HTTP/WS thật, auth/off/HEAD/400/403, biên campus 9 m/11 m, hai thầy/khóa, concurrency, ngày VN, cache 5 giây, 429, response không tên/account, erase, migration và image import walk.
- Client mới: **16 đạt / 0 lỗi** cả plain và preload (`E/client-plain-final.log`, `E/client-preload-final.log`); register là câu đầu, mọi repo import động. Kiểm ready thật với loader board chậm + storage đã có; factory không gọi callback trong TDZ, sau ready refresh đúng một lần khi tổng đổi, default không request id/mount report UI.

| Hồi quy | HEAD | Đối chiếu / bằng chứng |
|---|---|---|
| `tests/nq/*.test.mjs` + `tests/net/nq*.test.mjs`, plain | 719 đạt, 1 lỗi, 10 skip | Lỗi cũ net/nqod1_standin thiếu package three, tái hiện trên BASE; `nq-plain-verified.log`, `base-net-nq-plain.log` |
| Cùng danh sách, `--import ./tests/net/register.mjs` | 719 đạt, 0 lỗi, 14 skip | `nq-preload-verified.log` |
| `tests/nq*.test.mjs` | 24 đạt, 0 lỗi | `nq-root-plain.log` |
| Server standard + R17 (9 file) | 137 đạt, 0 lỗi, 2 skip | `server-regression.log`, 139 ca; flowers cuối chạy lại 14/0 sau thêm kiểm mép campus |
| `tests/net/nqod1_costume.test.mjs` plain | 12/0 | `costume-plain.log`; preload nằm trong net-nq-preload 12 đạt/4 skip |
| CIFIX117 + hai oracle RGCLEAN3h/m | 23 đạt, 0 lỗi | `default-pins-final.log` |
| Schoolpack NQ drift plain / preload | 6/0 mỗi chế độ | `schoolpack-pin-plain.log`, `schoolpack-pin-preload.log`; giữ fixture lịch sử OFF, chỉ đổi bảng live |
| RGCLEAN3b/d toàn file + CIFIX104/112/116 + dFU | 41 đạt, 0 lỗi | `pages-bd-final.log` 22/0 và `pages-pins-focused.log` 19/0; chạy lại sau sửa pin release 2 |
| i18n content/js `--ci` | exit 0 | 411 content, 167 finding đã biết; 9036 finding JS không tăng ratchet; `i18n-content.log`, `i18n-js.log` |
| TXP1 + brand + hai regex nq05 | Đạt | Ba file vase checkContent/releaseText errors=[]; `brand.log` exit 0, content 0 hit |
| planBuild default / phocang trên commit mã | errors=[] / errors=[] | `plan-build-final.log`, mỗi plan 4466 tệp, không xuất bản |
| waterbfs | exit 0 | `waterbfs.log` |
| diag native Metal | Cùng 7 asset 404 như BASE; bất biến sạch | `diag-native.log`, `base-diag-native.log`; loopback cổng 0, chặn egress, TIER 3 |
| srvmac image-check | Không chạy được Docker image | `image-check.log`: Docker daemon socket vắng; không khởi động daemon. Kiểm COPY/whitelist và toàn chuỗi import API đạt |
| Selector (693/1920 file, không full) | 7569 đạt, 36 lỗi thô, 43 skip | 28 base/env + 8 pin cũ đã sửa/chạy lại đạt; không lỗi mới; `test-select.log`, `selector-summary.json` |

Trên Mac này `node --test tests/nq/` bị preload xử lý thành directory import, nên dùng mở rộng tương đương `tests/nq/*.test.mjs`. Có thử `--test-force-exit`: hai test NQNAME cũ bị Node hủy vì top-level await, cũng hủy y hệt trên BASE (`base-nqname-force.log`). Kết quả chấp nhận ở bảng là lượt không force, đủ toàn bộ ca. Test mới đã dời toàn bộ import động trước đăng ký test và đạt cả hai chế độ.

## Selector

Lệnh gốc theo BASE cho FULL vì fixture adapters dùng chung. **SELECTOR_FULL_SKIPPED**: spec cấm full suite; không chạy 1920 file. `selector-plan.json` giữ quyết định gốc. `select-affected.mjs` dùng dependency reach/modes/stem của selector để hợp các test của từng file, không mở rộng FULL, rồi thêm toàn bộ danh sách hồi quy bắt buộc: 656 file seed, selector mở thành 693. Chi tiết `per-file-selection.json`, `selected-tests.txt`, `selector-scoped-plan.json`.

Lệnh chạy (timeout 7200 giây, hơn yêu cầu 90 phút):

```sh
timeout 7200 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 5e0a5302f2735328ba269df72c8c4bc7554b2af2 --files-from /Users/macstudio/hp-world-work/jobs-out/NQTT2/selected-tests.txt --concurrency 1 --test-timeout 600000 --run
```

CLI ưu tiên files-from nên dòng INFO ghi base=files; kế hoạch gốc và phép tính danh sách vẫn đối chiếu đúng BASE ghim. Đã chờ suất Mac-wide theo TEST_SELECT_WAIT; không coi thời gian chờ là lỗi. Browser test cũ được chọn vẫn chạy headless: `tests/tour_overlay_policy.test.mjs` đã đạt (HTML/CSS, WebGL/GPU tắt theo chính fixture). `tests/lm/nx125_schools.test.mjs` và `nx142_wave3_register.test.mjs` có nhánh CLI --gpu riêng; selector gọi chế độ Node mặc định, không kích nhánh đó. Danh sách launch source: `selected-browser-candidates.json`. GPU bằng chứng riêng của job chỉ từ diag/package dưới gpulock, native Metal.

Dòng cuối nguyên văn (exit 1 vì các lỗi đã phân loại):

```text
TEST_SELECT pass=7569 fail=36 files=693 ms=5778383 skip=43
```

13 file báo lỗi: 11 file base/env (28 assertion) và hai file pin cũ (8 assertion) đã sửa/chạy lại xanh. `selector-failed-so-far.json` đã cập nhật theo toàn bộ dòng TEST_SELECT_FAILED; `selector-classification.json` bao phủ đủ 13/13, không có file chưa phân loại. Lượt selector hoàn tất trước timeout 7200 giây.

Các lỗi selector đã phân loại (log chi tiết: `selector-classification.json`):

| File / nhóm | Kết luận | Bằng chứng |
|---|---|---|
| `tests/nx20_hermetic_inputs.test.mjs`, `tests/v2/g5b_integration.test.mjs` | base/env: sai khác bit cuối float arm64, −0.7253087079993067 so với fixture −0.7253087079993069 | `base-nx20.log`, `base-g5b.log` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | base/env: thiếu Linux prctl | `base-nx86.log` |
| `tests/v2/i1e_activation.test.mjs` | base/env: smoke cleanup đọc /proc không có trên macOS | `base-i1e.log` |
| `tests/v2/nx07_migration_scope.test.mjs`, `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | base/env: supervisor cần Linux /proc/prctl | `base-v2-fixtures.log` |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | base/env: thiếu /opt/box/game-shot.mjs | `base-v2-fixtures.log` |
| `server/test/i1a_economy.test.js:51`, `server/test/i1e_internal.test.js:31` | base/env: fixture cần /work và /proc; HEAD/BASE cùng hai lỗi ENOENT | `head-server-i1-fixtures.log`, `base-server-i1-fixtures.log` |
| `server/test/nx140_gateway_seq_fuzz.test.js:18,33,44` | base/env: hai negative case cùng verified=false; ca seeded cùng child-rss-ceiling/resource-baseline trên arm64, HEAD và BASE trùng kết quả | `head-server-nx140.log`, `base-server-nx140.log`, `head-server-nx140-seeded.log`, `base-server-nx140-seeded.log` |
| `tests/pages/build_pages.test.mjs:263` | base/env: ledger ảnh D_portrait_man_ga.webp đã lệch, 10650 bytes so với 42648, HEAD và BASE lỗi y hệt | `pages-build-focus.log`, `base-pages-build-focus.log`; không sửa asset/ledger |
| `tests/pages/cifix112_registered_school_oracles.test.mjs`, `tests/pages/cifix116_cultural_sign_manifest.test.mjs` | 8 lỗi pin sync cũ ở đầu lượt selector, đã sửa theo owner/R6 và chạy lại: 19/0; b/d toàn file thêm 22/0 | `pages-pin-red.log`, `pages-pins-focused.log`, `pages-bd-final.log`; b/d và dFU cũng qua ở cuối nhóm pages của chính selector |

I1e để lại helper sống sau lỗi /proc trên cả HEAD/BASE. Đã dọn đúng bốn PID con của lượt này, không dừng runner; mỗi PID kiểm lại start/command, cwd trong worktree/E và chuỗi tổ tiên về timeout do session này tạo. Bằng chứng `owned-i1e-processes.json`, `fixture-cleanup.json`; selector tiếp tục và hoàn tất nhóm v2. Không tác động tiến trình job khác.

Nhóm selector `other` (125 tệp): **1771 đạt / 0 lỗi / 25 skip**, gồm toàn bộ NQ và cả 16 ca client mới trên code cuối. Các pin bổ sung đã nằm trong danh sách selector từ đầu qua dependency của flag.js; còn có lượt targeted sau khi sửa. Nhóm server (318 file): **3223 đạt / 5 lỗi base/env / 7 skip**, gồm 14/0 ca flowers mới, NQ15, outfit, route census (coverageErrors=0/newGaps=0) và actor gate (newGaps=0). Root/net 899/6, root serial 4/0, v2 1235/16, pages 437/9; các lỗi đều nằm trong bảng phân loại. Tổng lỗi của deliverable sau các lượt sửa pin và kiểm lại: **0**.

## Test oracles updated

Căn cứ: owner 16/11 bật nq2011sync release 2; orchestrator 17/11 R6 tách identity OFF; quy tắc “TEST ORACLES OUTSIDE WRITE_SET” ngày 14/11 cho phép sửa tối thiểu assertion ghim chính hành vi cũ. Không bỏ test hay thay assertion của tính năng khác. `E/changed-pins.diff` lưu trước/sau đầy đủ.

| File:line hiện tại | Trước → sau | Căn cứ |
|---|---|---|
| tests/cifix117_release_defaults.test.mjs:30 | tuple sync false → true | Owner sync ON |
| tests/cifix117_release_defaults.test.mjs:33 | nqSyncEnabled('') false → true | Như trên |
| tests/cifix117_release_defaults.test.mjs:95 | mutation pin NQ_SYNC_DEFAULT false → true | Như trên, vẫn bắt rollback |
| tests/cifix117_release_defaults.test.mjs:127 | regex nguồn false → true | Như trên |
| tests/nq/nq13_integration.test.mjs:110 | NQ_SYNC_DEFAULT false → true | Owner sync ON |
| tests/nq/nq13_integration.test.mjs:111 | OFF table: explicit nq2011=1 giờ sync true, opt-out giữ false | Như trên |
| tests/nq/nq13_integration.test.mjs:112 | ON table: mặc định và nq2011=1 sync true | Như trên |
| tests/nq/nq13_integration.test.mjs:181 | loader chỉ explicit sync=1 → mặc định nq2011=1 cũng nạp | Như trên |
| tests/nq/nqnamenet.test.mjs:64 | ca off thêm nq2011sync=0 | Giữ ca off khi default đổi |
| tests/nq/nqnamenet.test.mjs:93 | ca id on thêm nq2011id=1 | R6 identity riêng |
| tests/nq/nqsyncoff.test.mjs:164 | tên ca default local → default sync | Owner sync ON |
| tests/nq/nqsyncoff.test.mjs:168–170 | assertLocalOnly → loader=1, hai POST, có sync storage | Như trên |
| tests/nq/nqsyncoff.test.mjs:174 | real-loader default local → default sync | Như trên |
| tests/nq/nqsyncoff.test.mjs:178–179 | assertLocalOnly → hai POST và có sync storage | Như trên |
| tests/nq/nqsyncoff.test.mjs:199–203 | thêm ca boot opt-out cho cả loader thật/giả | Giữ kill switch |
| tests/nq/nqsyncoff.test.mjs:205–209 | flag/table OFF → ON, opt-out giữ local | Owner sync ON |
| tests/nq/nqsyncoff.test.mjs:226, :228 | tên ca và regex nguồn OFF → ON | Như trên |
| tests/pages/rgclean3h_slice.test.mjs:187 (ngoài write set gốc) | đúng một pin NQ_SYNC_DEFAULT false → true | Owner sync ON; các FIVE frozen SC07 blocks giữ nguyên |
| tests/pages/rgclean3m_slice.test.mjs:251–256 (ngoài write set gốc) | approved bytes cũ → bytes đã duyệt true sync + false identity + nqIdSyncEnabled; fixture release dùng bytes đó | Owner sync ON + R6; vẫn exact-byte, các flag khác giữ pin |
| tests/pages/rgclean3m_slice.test.mjs:261 | regex fixture release false → true | Owner sync ON |
| tests/pages/rgclean3b_slice.test.mjs:350–356 (ngoài write set gốc) | so bytes NQ lịch sử sync OFF → exact bytes sync ON + identity OFF; giữ nguyên mọi pin khác | Owner sync ON + R6 |
| tests/pages/rgclean3d_slice.test.mjs:228–235 (ngoài write set gốc) | hash NQ lịch sử → exact bytes sync ON + identity OFF; baseline/checker/manifest không đổi | Owner sync ON + R6 |
| tests/pages/cifix116_cultural_sign_manifest.test.mjs:116–117 (ngoài write set gốc) | mutation sync false→true đảo thành true→false; thêm mutation identity false→true bị từ chối | Owner sync ON + R6 |
| tests/schoolpack/sp_nq_drift.test.mjs:29–31 (ngoài write set gốc) | pin NQ_SYNC_DEFAULT false → true và OFF/ON table live theo sync ON; dữ kiện legacy syncDefault=false giữ nguyên | Owner sync ON |

Không sửa nq14_tour/nq15_sync/cifix68 hoặc server off boots vì không cần thay oracle sau R7. Các oracle không thuộc write set gốc chỉ đổi đúng pin default/NQ identity đã được duyệt, có red/green evidence `pages-pin-red.log` → `pages-pins-focused.log`, `schoolpack-pin-red.log` → hai log green. Toàn file b/d đã chạy lại, 22/0; b/d và dFU cũng qua ở phần sau của chính selector.

## Phạm vi, anchor và khác biệt so với spec ban đầu

- X1/R3 dùng số migration 250 cố định. R1 không đọc teachers.json lúc server boot: bốn id hard-code có test parity; Dockerfile COPY site.js và whitelist đúng hunk chung NQTT3. R2 dùng school_year thay wall parser để khóa học sinh không bị loại.
- R7 giữ server false; `.env.example` ghi rõ false, O7 bật đủ bốn env khi phát hành. R8 giới hạn một bông/account/ngày và campus+10m; không thêm cap IP tùy chọn. R9 tách dedup/tổng, thêm erase đúng anchor sau passport_stamps.
- R6 index chỉ đổi import và điều kiện gating id. R13 giữ đúng ba hunk install nhưng statement tạo vase thêm optional `ready:()=>ready`; vase chờ ready ở startup bất đồng bộ. Chỉ setTimeout(0) là chưa đủ với board loader chậm, nên test thật kiểm dependency này. Cả đọc storage và injected now đều hoãn tới sau ready, kể cả queue có sẵn.
- main.js chỉ một import/một FEATURES row sau nqId; install import sau flowers, statement sau createFlowers, refresh chỉ thêm vase.yardHeader(). net.js chỉ thêm một method sau nqBoardApi. Không sửa room/yard/teacher/blackboard/contract/glue content hoặc nguồn sibling.
- Route rows ở đúng anchor đã chỉ định; actor_gate_history không cần row mới vì là lịch sử đã ghim, census và actor gate đều đạt. Không thay công cụ text để né finding. `write-set-audit.json` xác nhận không có đường dẫn bất ngờ; mọi oracle ngoài write set được liệt kê riêng ở trên.
- Freeze tính năng và commit chính ở T+39; siết lifecycle R13 thêm kiểm queue/clock sau ready ở T+56. Các commit sau chỉ sửa pin sync cũ mà selector/phép quét đã chỉ ra. Hoàn tất package sớm hơn checkpoint T+160; bỏ B1 tương lai tùy chọn. Chờ selector và viết báo cáo, không thêm feature.

## Incidental

Chưa có chỉnh sửa census/count ngoài write set; hai route flower là thay đổi được giao rõ. Các thư mục scratch do test tạo tự được test thu hồi; không commit artifact hoặc xóa tệp của job khác.

## Gói chủ dự án

Duy nhất `E/owner/`: chín JPEG bắt buộc, `tom_tat.txt` tám dòng, và `index.html` để xem có chú thích Việt. PC 1280×720, phone 390×844, ngày/đêm; `owner-shots.json` xác nhận hall entry thực + chip, không page error hoặc egress. `__hp.tier=3`, `__hp.gpu=ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)` cả hai viewport; lease qua tools/qa/gpulock.mjs, không software renderer.

Ảnh dùng fake transport chỉ trả tổng và QA inject; shipped source không bị sửa. HTTP fixture chọn nhánh indoor actor thủ tục có sẵn vì checkout offline thiếu N1, controller chỉ thêm ghi lỗi trong phản hồi phục vụ ảnh. Ảnh sân gắn nhãn khung UiText phóng to do font header của bảng BASE rất nhỏ; không đổi blackboard.js bị cấm. Hoa bay được kích từ nút nhận/tặng thật trong hộp thoại nq_t04; giữ frame tại 180/900 ms và chỉ kéo dài timer xóa để chụp. Đây là minh họa giao diện, không tuyên bố đã phát hành hay kiểm server production. Còn cần owner duyệt cỡ chữ header trên bảng BASE trong việc riêng.

STATUS: GO
