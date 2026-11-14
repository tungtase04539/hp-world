# CIFIX93 — khôi phục ngân sách LM sau NHAKEN2F

Base ghim và HEAD ban đầu: `0f63fe2dec947361933f46599895f34776109081`; nhánh riêng `mac/CIFIX93`. Tư liệu đầu vào: MAC_ATTACH/CIFIX93-in. Bằng chứng: `/Users/macstudio/hp-world-work/jobs-out/CIFIX93` (E).

## Nguyên nhân gốc

Đúng lệnh CI trên base ghim vẫn hỏng 0 đạt / 2 hỏng / 0 skip. Merge `ba67c3e6856d` (NHAKEN2F) thêm Nhà Kèn 1.742/1.262 tam giác vào inventory T3/T1, nhưng raw total 298.513/129.978 không chứa hai cây phượng đã cài qua hook. Cộng 2.112/1.124 tam giác cây thành 300.625/131.102, vượt trần thật 300.000/130.000 đúng 625/1.102. `culprit.diff`, đặc tả task 3 và `docs/NHAKEN2F_REPORT.md` đều xác nhận vấn đề này; không phải lỗi môi trường hay test chập chờn.

## Sửa mã chạy

- `js/lm/lathe_profile.js:4`: gộp đoạn profile nông, giữ đầu/cuối cùng bán kính/cao độ nhỏ nhất và lớn nhất. Dung sai 0,03/0,05 m theo chi tiết A11 (`js/lm/ga.js:41`); số cạnh quanh trục, placement, vật liệu và nắp không đổi.
- `js/lm/nhnn.js:193`, `js/lm/nhahat.js:76`: áp dụng tại hai wrapper lathe hiện có. Đây là giảm buffer thật để vừa trần chung theo yêu cầu sửa runtime của CIFIX93; không phân bổ lại trần module hay sáng chế credit/luật sổ. Toàn bộ Nhà Kèn và các module khác không đổi. `KNOWLEDGE.md:14324` ghi nguyên nhân, cách đo tổng có cây và bẫy snapshot raw. Chọn giảm profile nông ở hai module này để giữ nguyên kiến trúc Nhà Kèn: headroom T1 trước thêm Nhà Kèn chỉ có 160 tam giác, nhỏ hơn riêng Nhà Kèn 1.262 tam giác; không dùng credit 1.008 tam giác của pavilion world cũ.

| Số đo thực | T3 trước → sau | T1 trước → sau |
|---|---:|---:|
| NHNN | 15.813 → 14.533 | 11.737 → 10.937 |
| Nhà hát (kể cả băng rôn) | 11.162 → 10.490 | 7.006 → 6.670 |
| Raw toàn inventory | 298.513 → 296.561 | 129.978 → 128.842 |
| Hai cây phượng | 2.112 → 2.112 | 1.124 → 1.124 |
| Tổng all-opt-in | 300.625 → 298.673 | 131.102 → 129.966 |
| Dư trần sau sửa | 1.327 | 34 |

Profile NHNN lệch tối đa 0,0233831004 m; Nhà hát 0,0272802838 m, đều dưới 3 cm ở cả hai tier. Regression cô lập lathe rồi so toàn bộ buffer geometry/normal/color/UV/index còn lại, metadata, kế hoạch va chạm/cây với hai Git blob base và yêu cầu khớp nguyên vẹn. Mỗi primitive lathe vẫn tồn tại, min/max của profile và tessellation quanh trục giữ nguyên; khoản tiết kiệm khớp buffer thực và inventory NX142. Face census cả hai module và Nhà Kèn ở T1/T3 hoàn tất: mọi tam giác aligned, không mặt suy biến/opposed/invalid. Probe Node bổ sung (timeout 300 s, E/profile-decision-margins.json) ghi đủ 154/118 phép so sánh profile T3/T1: quyết định gần ngưỡng nhất còn cách 0,00259781/0,02271972 m, không có ca sát ngưỡng dưới 1e-8 m. Không dùng GPU cho gate mới, không tuyên bố chứng nhận ảnh/render hay hoàn tất các gate thẩm mỹ còn đỏ của NHAKEN2F.

## Test oracles updated

- `tests/nx142_lm_budget.test.mjs:90`: snapshot raw tổng `298513/129978 → 296561/128842`, đúng tổng buffer đã giảm 1.952/1.136 tam giác. Căn cứ: CIFIX93 task 2 yêu cầu sửa mã chạy để test cũ xanh, và đặc tả NHAKEN2F task 3: “REAL, do not relax caps”, “LM_TOTAL_BUDGETS must stay {3:300000,1:130000}”. Snapshot đo hình học cũ phải đổi theo giảm hình học thật; giữ snapshot cũ sẽ buộc khôi phục chi phí gây vượt trần. Bằng chứng đo độc lập: E/before-lm.json, E/after-lm.json và regression so Git blob. Chỉ đổi hai hằng số tại một assertion; không đổi/xóa/skip/nới bất kỳ trần, per-module row, flame ceiling, matrix, activation hay phép kiểm delta nào.

## Kiểm thử và bằng chứng trước/sau

- CI, timeout 300 s: `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nx142_lm_budget.test.mjs`: trước **0/2/0**, sau **2/0/0** (đạt/hỏng/skip). E/before-nx142.log, E/after-nx142.log.
- Regression mới `tests/lm/cifix93_profile_budget.test.mjs:19`, timeout 300 s: `node --test tests/lm/cifix93_profile_budget.test.mjs` và cùng lệnh thêm `--import ./tests/net/register.mjs`: runtime base ghim **0/2/0** mỗi mode, đúng `300625 > 300000` và `131102 > 130000`; sau sửa **2/0/0** mỗi mode. Bản cuối được chạy trên detached base sạch đủ 23.019 tệp tại E/base-control, chỉ chép hai tệp test mới rồi xóa đúng hai bản chép đó; E/base-final-controls.json, E/base-regression-final-{plain,preload}.log. `tests/lm/cifix93_baseline.mjs:9` khai báo Git input bằng env_gate, không skip khi thiếu blob; tệp test tự nạp register ở statement đầu và chỉ import repo động sau đó.
- `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/e8_nhnn_rail.test.mjs tests/a11_lm_budget.test.mjs`: trước **36/0/0**.
- `node --test --test-concurrency=1 tests/nhaken2_geometry.test.mjs tests/nhaken2_integration.test.mjs tests/nhaken2_world_traversal.test.mjs`: trước **20/0/0**; kiểm cả bốn tier, hook, cache/worker, hai lối đi world thật. Sau sửa chạy gộp cả năm tệp của hai dòng trên với `--import ./tests/net/register.mjs --test --test-concurrency=1`: **56/0/0**, E/after-focused.log; timeout 600 s.
- `node tools/lm_check.mjs --json E/after-lm.json`: cả hai tier đạt, mọi module nằm trong trần và call limit; raw tổng đối chiếu trong bảng trên. Trước sửa checker cũng xanh, cho thấy cần giữ regression có cộng cây.

Lệnh selector bắt buộc (timeout 5.400 s): `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 0f63fe2dec947361933f46599895f34776109081 --run`. Dòng thực tế:

```text
TEST_SELECT_INFO base=0f63fe2dec947361933f46599895f34776109081 changed=7 selected=681/1816 full=no graph_ms=535 parsed=5236 reparsed=0
```

`SELECTOR_TIMEOUT`: exit 124 sau 90 phút, trong đó chờ suất 551.616 ms. Không có dòng aggregate `TEST_SELECT pass=...`; không coi lượt này là toàn bộ xanh. Selector hoàn tất bốn nhóm dưới, chạy 224/241 tệp server rồi bị ngắt ở `test/tour_content.test.js`; 17 tệp server cuối được chạy tiếp riêng bằng plain Node, cùng cwd `server` và concurrency=1 như selector. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` do watchdog đọc `/proc` trên Darwin, được tool đánh dấu base/env; laptop CI chạy lại Linux. Không chạy full suite; `full=no`, không áp dụng SELECTOR_FULL_SKIPPED.

Trong lúc chờ, tách Git input thành helper theo hợp đồng E10; lần `--json` sau xác nhận cùng đúng 681 tệp, không thêm/bớt, mọi nguồn test đã chốt trước bắt đầu chạy. E/selection.json, E/selection-final.json và E/source-freeze.json giữ bằng chứng.

Đối chứng `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/a10_lm_night.test.mjs tests/e10_hermetic_census.test.mjs` trên detached base: cùng hai lỗi đang thấy ở candidate (snapshot float helper A10 arm64; E10 báo đúng `tests/nqo/nqocq3_quality.test.mjs: pinned Git input`). E/base-a10-e10.log giữ nguyên assertion và giá trị; không sửa hai test này. Chúng là base/env, không phải lỗi CIFIX93.

## Đối chứng lỗi selector trên base/env

Chỉ chạy lại đúng tệp/tên đang hỏng trên detached base ghim, không chạy full suite. Nhóm root/net của selector: **1.709 đạt / 12 hỏng / 5 skip / 1 TODO**; cả 12 lỗi đã có đối chứng base:

| Tệp / số ca | Lỗi candidate = base | Bằng chứng E |
|---|---|---|
| `a10_lm_night` / 1 | Hash buffer helper trên ARM, night off | `base-a10-e10.log` |
| `e10_hermetic_census` / 1 | `tests/nqo/nqocq3_quality.test.mjs: pinned Git input`; tệp CIFIX93 không bị báo | `base-a10-e10.log` |
| `gfx_xb2c_health_world_t1`, `...t3` / 2 | HTTP 404 `assets/horizon/land.png`; mọi deadline đạt; payload lỗi sau chuẩn hóa cổng giống hệt | `base-world-cache.log`, `world-cache-comparison.json` |
| `gfx_xb5bsl_slices` / 1 | Tape 206.449 byte, hash thực `c665cb47...` khác pin `8344fb6b...` | `base-root-controls.log` |
| `ltstadext_integration` / 2 | `hook_probe.mjs:84`: `7 !== 4` ở T1/T3 default | `base-root-controls.log` |
| `nx86_mackit_negative_fixture` / 4 | `prctl` không có trên Darwin | `base-root-controls.log` |
| `world1_ridge_dragons` / 1 | Buffer Chùa Dư Hàng `170ccab5...` khác pin `c9644952...` | `base-root-controls.log` |

Lệnh đối chứng root (timeout 900 s): `node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-name-pattern='LTSTADEXT T[13] default|XB5bSLFU|NX86|solid ridge' tests/ltstadext_integration.test.mjs tests/gfx_xb5bsl_slices.test.mjs tests/nx86_mackit_negative_fixture.test.mjs tests/world1_ridge_dragons.test.mjs`: **7/8/0**, đủ tám lỗi cuối bảng. Hai tệp world-cache chạy đúng `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb2c_health_world_t1.test.mjs tests/gfx_xb2c_health_world_t3.test.mjs` (timeout 1.800 s): base **0/2/0**. Các test trình duyệt hiện hữu được selector chạy headless theo host rule; không dùng chúng làm tuyên bố chất lượng/perf GPU của bản sửa.

Đối chứng V2 bổ sung: `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/fixtures/nxjc/rendered.test.mjs` (timeout 900 s) trên base **0/2/0**, cùng `GPU lock timeout ... apple-gpu.lock (3 slots busy)`; không giành khóa hay dừng job khác. `node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-name-pattern='I1e smoke timeout cleans' tests/v2/i1e_activation.test.mjs` trên base **0/1/0**, cùng `ENOENT scandir /proc`; E/base-nxjc.log, E/base-i1e.log. Fixture I1e để lại interval parent/grandchild sau khi test đã hỏng; chỉ SIGTERM đúng PID con của phiên này, con trước cha, sau khi xác minh birth time, ancestry về shell phiên và cwd thuộc worktree/E. E/selector-i1e-cleanup.json và E/base-i1e-cleanup.json ghi kiểm tra trước signal; không sửa hay skip assertion để tháo kẹt.

Đối chứng `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx07_migration_scope.test.mjs` (timeout 360 s): base **1/2/0**; đúng hai lỗi `NX75 supervisor requires Linux ... unsupported platform: darwin`, phần mutation vẫn đạt. E/base-nx07.log.

Nhóm V2 selector hoàn tất **2.704 đạt / 17 hỏng / 2 skip**. Đối chứng cuối nhóm: `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx75_migration_fixture_lifetime.test.mjs tests/v2/nx76_phone_fixture_ownership.test.mjs` (timeout 480 s), E/base-nx75-nx76.log. Kết quả base **2/12/0**. Bốn ca NX75 cùng lỗi supervisor Darwin (ca đầu chờ startup 35 s rồi thất bại); tám ca NX76 cùng hook startup không tìm thấy `/opt/box/game-shot.mjs`. Không sửa các fixture/hook này.

Nhóm Pages/wave7/mapdata: **269/3/0**. Base chạy lại riêng hai tên hỏng của `tests/pages/build_pages.test.mjs` bằng `--test-name-pattern='kế hoạch dựng từ HEAD: không lỗi|deploy_pages: giữ cổng cấm phát hành'` (timeout 600 s): **0/2/0**, E/base-pages-build.log. Base chạy riêng `tests/pages/glb_parts.test.mjs` bằng `--test-name-pattern='kế hoạch dựng từ HEAD: bản gốc OVERSIZE'` (timeout 480 s): **0/1/0**, E/base-pages-parts.log. Cả hai lệnh dùng `node --import ./tests/net/register.mjs --test --test-concurrency=1`. Ba payload lỗi khớp base: finding source-context cũ và thiếu ship edge `docs/gfx/sampler_budget.json`; ca dry-run chỉ gọi `tests/pages/stub_wrangler.mjs`, không gọi Cloudflare/real wrangler hay deploy. Không sửa bất kỳ công cụ source-text/build nào.

Nhóm other: **1.047/0/15**, gồm hai regression CIFIX93 đều đạt. E/failure-comparison.json đối chiếu 32 lỗi root/V2/Pages và ba lỗi server tái hiện ở lượt kiểm soát cuối theo tên test và payload lỗi đã chuẩn hóa đường dẫn/cổng/timestamp: **35 base/env, 0 chưa phân loại**. Đối chứng payload world-cache riêng còn so nguyên các mảng lỗi; không lấy việc trùng tên làm bằng chứng duy nhất.

Đối chứng server: `node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-name-pattern='I1a durable reopen across VN midnight' server/test/i1a_economy.test.js` và cùng tiền tố với `--test-name-pattern='I1e rejected options and startup timeout' server/test/i1e_internal.test.js` (mỗi lệnh timeout 180 s): base **0/1/0** mỗi tệp, đúng lỗi thiếu `/work` và `/proc/self/task/PID/children`. `node --import ./tests/net/register.mjs --test --test-concurrency=1 server/test/nx140_gateway_seq_fuzz.test.js` (timeout 600 s): base **0/3/0**, hai assertion replay `false !== true` và `child-rss-ceiling` ở resource baseline. E/base-server-{i1a,i1e,nx140}.log; E/base-control-index.json tổng hợp từng ca.

Lượt kiểm soát candidate cuối (cwd `server`, timeout 150 s): `node --test --test-concurrency=1 --test-name-pattern='I1a durable reopen|I1e rejected options|NX140' test/i1a_economy.test.js test/i1e_internal.test.js test/nx140_gateway_seq_fuzz.test.js`: **2/3/0**, exit 1, E/candidate-server-controls.log. Hai lỗi I1a/I1e và ca resource-baseline NX140 khớp payload base; hai ca NX140 sync/async từng đỏ trong selector và base nay đạt khi chạy riêng. Không sửa các test này hay quy kết kết quả repeat đó cho runtime LM.

Lượt tiếp phần server (cwd `server`): `timeout 180s node --test --test-concurrency=1 test/tour_content.test.js test/tour_engine.test.js test/tour_stamps.test.js test/trade_switch.test.js test/trust_config.test.js test/trust_ladder.test.js test/tutorial3_world.test.js test/ui3_theme.test.js test/v2_features.test.js test/v2_g0b_hooks.test.js test/v2_g0d_furniture_kind.test.js test/voice_gateway.test.js test/workers.test.js test/world_v2_bench.test.js test/world_v2_buy.test.js test/world_v2_http.test.js test/world_v2_scheduler.test.js`. Exit **124**; E/selector-server-continuation.log. Summary phát ra khi dừng: `ℹ tests 56; ℹ pass 50; ℹ fail 0; ℹ cancelled 6; ℹ skipped 0; ℹ todo 0; ℹ duration_ms 179814.450125`. Các file còn lại bị ngắt/hủy với “Promise resolution is still pending but the event loop has already resolved”; đây là kết quả lượt bị giới hạn thời gian, chưa phải đối chứng base đầy đủ. Không tuyên bố selector đã chạy xong hay tất cả ca chọn lọc đã đạt. Gate giao phẩm (NX142, 56 ca liên quan, regression plain/preload và fails-on-base) đã hoàn tất; GO áp dụng cho bản sửa này, còn CI Linux cần hoàn tất kiểm tra chọn lọc/toàn bộ sau merge.

Kiểm tra cuối: `git diff --check` đạt; E/source-audit.json xác nhận source chạy test không đổi và các file Nhà Kèn/registry/kit/world/mapdata/assets/text-build bảo vệ giống base. Hai PID còn được monitor selector ghi nhận đã không còn trong `ps` tại kiểm tra cuối (E/process-final-audit.json); không signal bổ sung. Detached base sạch được giữ trong E làm bằng chứng. Không có dòng TEST_SELECT aggregate cuối do timeout.

## Incidental

Chưa có. Không sửa asset/ASSETS_SHA, mapdata, tools/ai, công cụ text/build hay test khác.

## Giới hạn và thao tác host

T1 còn 34 tam giác dự phòng: module tương lai phải kiểm lại tổng all-opt-in có cây; trần cứng không đổi. Cải tiến này chỉ xử lý hồi quy ngân sách, không đổi kết luận các gate ảnh/calls/đêm của NHAKEN2F. Không push/deploy/release, cài dependency, fetch mạng, sudo, đọc credential/auth home, dùng child agent, chiếm cổng cố định hay signal tiến trình khác.

STATUS: GO
