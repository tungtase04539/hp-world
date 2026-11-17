# ECONGRP1 — giảm thưởng tiền nhóm theo Q8(B)

BASE ghim: `62515e60264292eb2f25796343ee10461f41ef8f`. Nhánh bàn giao: `mac/ECONGRP1`.
Quyết định: BACKLOG_1711 Q8, chủ dự án duyệt phương án B ngày 17/11 lúc 10:09; đối chiếu `docs/B1PRE_REPORT.md` và `docs/v2/B1PRE_REPORT.md` trên BASE.

## Kết quả

`content/v2/economy.json` đổi đúng `groupMoney` từ `[0,0,0.1,0.15,0.2]` thành `[0,0,0.08,0.10,0.12]`. Giữ nguyên `groupMoneyBonus`/`shiftPay` và chỉ số `min(4,n)`; validator hiện tại nhận bảng mới nên không cần sửa. NPC không được tính, tài khoản/thiết bị trùng và người chưa xác thực vẫn không tăng thưởng.

**Mâu thuẫn trong đặc tả:** bảng được duyệt cùng chỉ số hiện tại cho 1/2/3/4/5/6 người thật mức 0/8/10/12/12/12%. Do đó cặp đôi giảm 10→8%; không thể đồng thời giữ bảng, giữ chỉ số và xác nhận “cặp đôi không đổi”. Bàn giao ưu tiên đúng quyết định Q8(B) và chỉ số đã đo bởi B1PRE; không tuyên bố cặp đôi không đổi. Solo giữ nguyên toàn bộ kết quả mô phỏng.

Giữ nguyên mọi trường kinh tế ngoài `groupMoney`, gồm `livingPerHour`, lương nền, XP, `softCapFactor`, `decay`, trần ngày và AFK. B1PRE đã xác định soft-cap ×0.5 và decay ×0.7/×0.4 nằm cứng trong `jobWage`; nhiệm vụ này chỉ ghi nhận, không tái cấu trúc.

Không có lời giải thích UI VI/EN trong `content/v2/**` hoặc các UI hiện tại công bố mức thưởng tiền nhóm cũ; vì vậy không thêm chuỗi UI mới. Dòng hợp đồng kỹ thuật công bố mức cũ được cập nhật cho đúng bảng mới.

## Đo lại gate c bằng phương pháp B1PRE

Chạy nguyên `runGroupScenarios(loadSimTables(), {seed:20261105})`: clone bảng, điền mọi slot `groupMoney` bằng `groupMoney[min(4,n)]`, đối chứng `shiftPay` trực tiếp rồi chạy `runSim` không sửa. BASE đọc economy bằng `git show` SHA ghim; mọi nguồn công cụ/luật và sáu bảng còn lại được kiểm byte bằng BASE. Toàn bộ năm kết quả BASE khớp bản B1PRE lưu; không chạy CLI `--write` làm đổi tài liệu lịch sử.

Mỗi nhóm gồm 6 hồ sơ × 2 ladder × 120 ngày; quality=1, modifiers=0. Bảng ghi tỷ lệ living/active thấp nhất chưa làm tròn; gate c gốc kiểm 15–25% trên tỷ lệ làm tròn.

| Người thật | Thưởng cũ → mới | Tỷ lệ thấp nhất BASE → mới | Gate c BASE → mới |
|---|---|---|---|
| 1 | 0 → 0% | 17.1322 → 17.1322% | PASS → PASS |
| 2 | 10 → 8% | 15.5754 → 15.8623% | PASS → PASS |
| 3 | 15 → 10% | 14.8975 → 15.5754% | FAIL → PASS |
| 4 | 20 → 12% | 14.2779 → 15.2965% | FAIL → PASS |
| 5 | 20 → 12% | 14.2779 → 15.2965% | FAIL → PASS |

Cả 60 cặp hồ sơ/ladder sau sửa có tỷ lệ chưa làm tròn trong 15–25%; các gate b/d đều PASS cho mọi nhóm. Các gate a/a2/e vẫn là mục tiêu solo, chỉ tham khảo khi tăng thưởng nhóm như phân loại B1PRE. Đây là mô hình CPU, không phải phép đo thu nhập người chơi live hay MAX-STACK.

Tái hiện: `timeout --foreground 180s node E/measure_gate_c.mjs`. Kết quả, hash nguồn, phép đối chứng clone và từng tỷ lệ: `E/gate-c.json`; tóm tắt: `E/gate-c-summary.json`.

## Kiểm thử

- Hồi quy mới `tests/v2/econgrp1_group_money.test.mjs`: 10 ca, gồm nhóm 1..6, NPC fill, dedupe, người chưa xác thực, lương có modifier, solo/XP và gate c. Cùng byte test chạy trước sửa khi tracked tree đúng BASE: **2 đạt/8 hỏng/0 skip** cả plain và preload; lỗi là giá trị thưởng cũ, không phải lỗi import.
- Sau sửa, 7 tệp hồi quy gồm tệp mới và danh sách B1PRE (`econ_targets`, `nxzcap_daily_room`, `i1f_cap`, `s1_followup`, `nx113_b1_report`, `b1pre_sim`): **54 đạt/0 hỏng/0 skip** cả plain và preload.
- ESM syntax check đúng dạng `node --input-type=module --check < file` đạt cho mọi tệp JS/MJS thay đổi; `git diff --check` đạt.
- Sáu tệp hồi quy kinh tế có sẵn đạt **44/44** trên bản sao BASE ghim (preload), khẳng định các oracle tiền cũ đúng ở BASE; log `E/regression-baseline-existing.tap`. Cùng byte test mới được chép sang BASE, hash hai bên khớp trong `E/base-regression-receipt.json`, vẫn đỏ 8 ca cả plain/preload.
- `server/test/jobs4_groups.test.js`: bản gốc trên BASE và oracle mới trên final đều **6/6**, không skip. Giữ nguyên kiểm ledger/replay, NPC, thiết bị trùng, điều kiện tham gia và cap/decay. Log `E/jobs4-groups-base-original.tap`, `E/jobs4-groups-final.tap`.
- Môi trường: macOS arm64, Node v24.22.2. Kế hoạch cuối chọn **771/1981 tệp, full=no**; lượt chính đã chọn 769 tệp trước khi cập nhật oracle server. Hai tệp mới được chọn thêm (`tests/ci/ciflaky_guard.test.mjs`, `tests/gfx_xd7_approval.test.mjs`) và oracle server được chạy bổ sung bằng chính `runTests`/`planRuns` của selector, giữ khóa suất test toàn Mac. Không chạy full suite.
- Lượt bổ sung chờ suất 122524 ms rồi đạt nguyên văn: `TEST_SELECT pass=27 fail=0 files=3 ms=2585`, không skip (`E/test-select-incremental.log`).
- Lượt chính hoàn tất nguyên văn: **`TEST_SELECT pass=8707 fail=99 files=768 ms=3556882 skip=28`** (`E/test-select.log`). Trong 99 fail: **96 trùng BASE** (92 chẩn đoán lá + 4 ca cha NX48), **1 oracle tiền cũ đã sửa**, **2 ca NX112 yêu cầu nguồn đã commit**. Không tuyên bố lượt chính xanh.
- Nguyên tệp NX112 chạy lại sau commit mã đạt **6/6**, nguyên văn `TEST_SELECT pass=6 fail=0 files=1 ms=84570`, không skip (`E/test-select-postcommit.log`). Nguồn production và HEAD không đổi trong lượt đo; receipt ở `E/postcommit-source-receipt.json`. Sau đó chỉ bổ sung báo cáo vào commit bàn giao, byte production giữ nguyên.
- `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs`: quarantine WDMAC do watchdog đọc `/proc` và có thể rò child trên macOS; base/env, laptop CI chạy lại trên Linux. Sau lượt bổ sung đã bao phủ 770 tệp duy nhất của kế hoạch cuối, còn 1 tệp quarantine; 28 ca skip của lượt chính thuộc test có sẵn. Test mới và hồi quy kinh tế bắt buộc không skip.

Lệnh hồi quy (đặt `--import ./tests/net/register.mjs` trước `--test` cho lượt preload):

```sh
timeout --foreground 300s node --test --test-concurrency=1 tests/v2/econgrp1_group_money.test.mjs tests/v2/econ_targets.test.mjs tests/v2/nxzcap_daily_room.test.mjs tests/v2/i1f_cap.test.mjs tests/v2/s1_followup.test.mjs tests/v2/nx113_b1_report.test.mjs tests/v2/b1pre_sim.test.mjs
HPW_NO_DEPLOY=1 TMPDIR="$PWD/E/scratch" timeout --foreground 95m node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 62515e60264292eb2f25796343ee10461f41ef8f --run
HPW_NO_DEPLOY=1 TMPDIR=/Users/macstudio/hp-world-work/jobs-out/ECONGRP1/scratch timeout --foreground 95m node E/run_selector_incremental.mjs
HPW_NO_DEPLOY=1 TMPDIR=/Users/macstudio/hp-world-work/jobs-out/ECONGRP1/scratch timeout --foreground 95m node E/run_selector_postcommit.mjs
```

## Đối chiếu lỗi selector với BASE

Bản sao BASE độc lập ở `/Users/macstudio/hp-world-work/jobs-out/ECONGRP1/base`, HEAD đúng SHA ghim; dùng cùng dependency qua symlink từ worktree. Chỉ chép thêm byte test mới để chứng minh đỏ; `audit/` đọc qua symlink sau khi xác nhận không đổi so với BASE. Không commit vào bản sao BASE.

Lượt selector đầu đặt TMPDIR trong `E/scratch`; các fixture yêu cầu đầu ra nằm ngoài repo vì thế bị từ chối cả ở BASE lẫn candidate. Các lượt bổ sung dùng scratch riêng ngoài repo tại `jobs-out/ECONGRP1/scratch`. Không sửa production hoặc nới oracle để giải quyết khác biệt môi trường này.

| Tệp lỗi | Phân loại đã kiểm trên BASE | Bằng chứng / chạy bổ sung |
|---|---|---|
| `tests/e10_hermetic_census.test.mjs` | Có sẵn: ACTGEAR2/rods thiếu khai báo input Git; cùng danh sách ungated | `base-root-reds.tap` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | base/env, 4 ca: macOS không có `prctl` | `base-root-reds.tap` |
| `tests/ring_b_sw.test.mjs` | base/env: scratch trong repo kích hoạt `external, disjoint output required` | `base-ring-red.tap`; scratch ngoài repo: BASE và final đều **8/8** |
| `tests/v2/i1e_activation.test.mjs` | base/env, cùng 7 lỗi: đầu ra trong repo và `/proc` không tồn tại | `base-i1e-reds.tap`; scratch ngoài repo: **10 đạt/1 lỗi `/proc`**, không tuyên bố cả tệp PASS |
| `tests/v2/nx07_migration_scope.test.mjs` | base/env, 2 ca cần Linux subreaper `/proc`/`prctl` | `base-v2-more-reds.tap` |
| `tests/v2/nx162_boundary_audit.test.mjs` | base/env: child audit từ chối đầu ra trong repo | `base-v2-more-reds.tap`; chạy cùng NX48 bằng scratch ngoài repo: **56/56** |
| `tests/v2/nx48_asset_manifest.test.mjs` | base/env: `i1_output_must_be_outside_repo`, cùng 39 chẩn đoán lá (43 fail khi tính 4 ca cha) | `base-v2-fixture-reds.tap`; cùng NX162 bằng scratch ngoài repo: **56/56** |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | base/env, 4 ca cần Linux subreaper | `base-v2-fixture-reds.tap` |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | base/env, 8 ca thiếu `/opt/box/game-shot.mjs` | `base-v2-fixture-reds.tap` |
| `tests/pages/build_pages.test.mjs`, `cifix111_rgclean3c_integration`, `rgclean3b/c/d/e/n_slice` (7 tệp) | Có sẵn, 9 ca: cùng ba finding `js/nq/vase/overlay.js:52/54/55` | `base-pages-reds.tap`: 77 đạt/9 hỏng; không sửa checker hoặc mã NQ |
| `tests/qa/nx163_icon_closure.test.mjs` | base/env: đầu ra trong repo, `Output must be separate from source and artifact` | `base-other-reds.tap` |
| `tests/tools/tsport_test_select.test.mjs` | base/env, 2 ca: fixture trong đường dẫn job ECONGRP1 nhưng regex cũ ghim `job=-` | `base-other-reds.tap`; cùng nhãn job sau chuẩn hóa PID/timing |
| `server/test/i1a_economy.test.js` | base/env: fixture ghim `/work/i1a-restart-XXXXXX`, không có trên Mac | `base-server-economy-reds.tap`: 6 đạt/1 hỏng |
| `server/test/i1e_internal.test.js` | base/env: `/proc/self/task/<PID>/children` không có trên Mac | `base-server-internal-reds.tap`: 6 đạt/1 hỏng |
| `server/test/nx110_ownership.test.js`, `nx110_transport.test.js` | base/env: scratch trong repo bị từ chối bằng `nx110_options` | `base-server-nx110-reds.tap`: 2 đạt/9 hỏng; không sửa luật hoặc oracle NX110 |
| `server/test/nx140_gateway_seq_fuzz.test.js` | base/env: cùng lỗi `minimizedReplay.verified` tại dòng 18 và `child-rss-ceiling/resource-baseline` tại dòng 44 trên arm64 | `base-server-nx140-reds.tap`: 0 đạt/3 hỏng; cả 2 ca đỏ ở final trùng BASE; BASE còn đỏ thêm ca asynchronous mà lượt chính đạt |

Lỗi oracle cũ của `server/test/jobs4_groups.test.js` trong lượt selector đầu thuộc thay đổi ECONGRP1, **không** phân loại base/env. Đã sửa đúng bảng được duyệt và chạy lại toàn tệp đạt 6/6; bản test gốc trên BASE cũng đạt 6/6.

`E/selector-base-comparison.json` đối chiếu tên ca và hash thông báo lỗi sau khi chuẩn hóa root repo, tên thư mục tạm, timestamp, PID trong `/proc` và PID/thời gian chờ/giữ của log semaphore. Toàn bộ 92 chẩn đoán lá trong bảng trùng BASE, ở 23 tệp; bốn ca cha NX48 cùng đỏ do các ca con tương ứng. Không coi các lỗi này là hồi quy ECONGRP1. Oracle nhóm đã sửa và hai ca NX112 được ghi loại riêng, không gán base/env.

Hai ca `server/test/nx112_u18_cohort.test.js` đỏ ở lượt chính vì assertion `worktree sources must equal the tracked Git blobs` (`24 !== 0`, đường dẫn `content/v2/economy.json` còn chưa commit). Nguyên tệp trên BASE sạch đạt **6/6**, `TEST_SELECT pass=6 fail=0 files=1 ms=84747`, không skip (`E/base-server-nx112.tap`); sau commit mã cũng **6/6** như trên. Không sửa production hoặc oracle NX112 để bỏ kiểm tra hash. `E/selector-summary.json` không còn ca cần đối chiếu hoặc lỗi riêng ECONGRP1 chưa xử lý.

I1e còn rò fixture Node `setInterval` sau lỗi Linux. Đã dọn đúng các PID **3679, 3678, 9638, 9636** của lượt selector/BASE và **64759, 64757** của lượt bổ sung. Trước mỗi signal đã kiểm ancestry về shell của chính lượt test và cwd trong worktree/jobs-out ECONGRP1. Chỉ gửi SIGTERM tới các fixture con đã xác minh, không signal runner hay dùng ca I1e bị can thiệp làm bằng chứng PASS. Receipt ancestry/cwd ở `owned-process-diagnostic.json`, `owned-worker-diagnostic.json`, `owned-fixture-cleanup.json`, `supplement-owned-processes.json`, `supplement-owned-cleanup.json`.

## Test oracles updated

Quyết định cho mọi thay đổi dưới đây: owner Q8(B), bảng `[0,0,.08,.10,.12]` và giữ `min(4,n)` theo B1PRE; không bỏ test hoặc nới kiểm tra của tính năng khác.

| File:dòng | Trước → sau | Lý do |
|---|---|---|
| `tests/v2/econ_targets.test.mjs:27` | hệ số nhóm 4 người `1.2` → `1.12` | Thưởng vẫn nằm ngoài modifier cap. |
| `tests/v2/econ_targets.test.mjs:29` | n=1..6 `0/10/15/20/20/20%` → `0/8/10/12/12/12%` | Ghim bảng mới, giữ mapping. |
| `tests/v2/econ_targets.test.mjs:30` | 3 thiết bị sau dedupe `.15` → `.10` | Giữ nguyên kiểm NPC/unverified/missing-self. |
| `tests/v2/nxzcap_daily_room.test.mjs:30` | nhóm 2: `41800/20900` → `41040/20520`; nhóm 3: `43700/21850` → `41800/20900`; nhóm 4: `45600/22800` → `42560/21280` | Cập nhật đúng tiền full/soft; solo `38000/19000`, cờ cap, XP, replay và tính nguyên tử giữ nguyên. |
| `server/test/jobs4_groups.test.js:64`, `:68` | tên ca `0/10/15/20/20` → `0/8/10/12/12`; oracle n=1..5 `[0,0,.1,.15,.2,.2]` → `[0,0,.08,.1,.12,.12]` | Cập nhật duy nhất tiền nhóm, giữ mọi assertion settlement/NPC/replay/XP/cap/decay. |
| `tests/v2/b1pre_sim.test.mjs:14` | bảng live → bảng lịch sử `[0,0,.1,.15,.2]` | B1PRE là báo cáo pre-tuning bất biến; giữ toàn bộ oracle 560 ca, XP, proposal và hai tài liệu gốc. |
| `tests/v2/b1pre_sim.test.mjs:85` | toàn kết quả ghim cả hash economy live → chỉ thay receipt hash economy trong kỳ vọng bằng hash tệp live được kiểm độc lập; mọi số đo lịch sử vẫn so chính xác | Không viết lại báo cáo B1PRE thành kết quả sau tuning. |
| `tests/v2/b1pre_sim.test.mjs:145` | hash economy live → hash JSON của bảng lịch sử được dựng từ economy live với đúng bảng thưởng cũ | Vẫn kiểm prefix gốc `d4f3c8c9ce69bf29`, bắt mọi thay đổi trường kinh tế khác; bốn pin còn lại giữ nguyên. |

## Ngoài WRITE_SET (cần thiết)

- `docs/v2/CONTRACTS.md:31`: cập nhật duy nhất mapping tiền nhóm `1→0,2→.10,3→.15,4+→.20` thành `1→0,2→.08,3→.10,4+→.12`, dẫn quyết định Q8(B). Cần thiết để hợp đồng kỹ thuật hiện hành không tiếp tục công bố bảng cũ; giữ mọi mô tả xác thực/dedupe/API.

## Incidental

Không có thay đổi incidental.

## Bằng chứng và giới hạn

`E/owner/gate-c.html` là trang báo cáo tiếng Việt mở offline; `E/owner/tom_tat.txt` có 8 dòng. Phạm vi ECONGRP1 là GPU=0 nên gói owner trình bày số đo CPU, không đưa ảnh gameplay hoặc tuyên bố GPU thật. Hồi quy trình duyệt có sẵn do selector chọn được giữ theo selector/headless; `tests/v2/g9_phone.test.mjs` chạy ca Fleet Chromium thật và đạt. Không dùng nó làm phép đo GPU của nhiệm vụ này.

Log BASE/plain/preload, log hồi quy final, log selector, báo cáo và gói owner được giữ ở `E/` và sao sang `/Users/macstudio/hp-world-work/jobs-out/ECONGRP1/`. Không commit `E/`; không push, deploy, restart dịch vụ hay release; không dùng tác tử con.

STATUS: GO
