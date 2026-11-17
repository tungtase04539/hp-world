# NQGATE1 — cổng THPT Ngô Quyền theo duyệt của chủ nhà 17/11

Ngày 17/11/2026. Nhánh `mac/NQGATE1`. Base duy nhất: `d5d3464759205afd2d73020cf5d58c1bb8a2a3fa`; không dùng ref noibo cục bộ. Không push, deploy hoặc release; ảnh tham chiếu chỉ nằm trong evidence nội bộ.

## Kết quả thực hiện

- Dựng lại bốn cánh: hai cánh to và hai cánh bé đối xứng, dùng hai mẫu riêng. Sắt `#24272b`, đồng cổ có bóng/tia sáng nhẹ, đỉnh cung và đầu mác hoa bách hợp. Cuộn C, lá acanthus, khiên/tim giữa cánh to, nửa nguyệt cánh bé, hoa thị, cổ tua, đốt đôi, nụ và bông rủ được tự vẽ bằng đường canvas; không đọc hoặc chép pixel ảnh vào game.
- T0/1: mỗi cánh một quad, họa tiết và dáng cung vẽ trên nền sắt kín. T2: alpha openwork và khung/song có chiều dày thật. T3: thêm mác gấp nổi, hoa thị, cổ tua, đốt đôi, nụ và tay nắm; các nhánh fleur nhỏ vẫn ở atlas. Hình học gộp vào `flat|core`, không thêm material/call.
- Cả bốn cánh mở vào sân 65° theo quyết định 2. Bản lề cổng bé bắc ở trụ bên băng rôn, cổng nam đối xứng. Collider là vành mỏng xoay cùng bản lề/kích thước cánh; route đi bộ dùng planner capsule hiện có để vòng qua đầu cánh.
- Biển chính: nền kem, hai viền xanh cổ vịt; dòng trên và địa chỉ xanh cổ vịt, `NGÔ QUYỀN` đỏ mận serif. Ba khóa JSON mới đi qua `contentTable → contentText → drawUiText`; chỉ số nhà 2, không số điện thoại. Không thêm đường nạp texture biển.
- Bổ sung đá khóa, gờ trắng dưới biển, hai đai trắng ở chân trụ; đổi vòm cổng bé thành vòm cung thấp. Giữ vải `Tri ân 20/11` của game, không sao chép hình tượng hoặc chữ `79 năm` trong ảnh.

## Đối chiếu kích thước và cao độ

| Hạng mục | Khảo sát/ảnh mới | Thực hiện và lý do |
|---|---|---|
| Rộng một cánh to | 2,13 m, sai số thước ảnh ±8% | 2,06 m để vừa lòng cổng 4,20 m đã fit; lệch −3,3%, trong sai số |
| Đỉnh song cánh to | 2,35 m ở bản lề → 2,74 m ở giữa | Giữ profile một cung; 14 song, 15 mác, 7 hoa thị/cánh; mác 0,18 m |
| Cánh bé | 1,61 m; 1,96 → 2,12 m | Mẫu cung đối xứng riêng; 10 song, 11 mác, 5 hoa thị, 3 bông rủ |
| Đỉnh vòm chính | GATE_SURVEY ≈3,55 m, ±10% | Giữ 3,50 m, chân cung 2,80 m theo fit N031 |
| Biển chính | Đáy ≈3,91 m, cao ≈0,74 m, ±10% | Giữ 4,20–4,93 m theo bố cục đã có; không tuyên bố năm điểm N031 đo độc lập cao độ biển |
| Vòm bé | Đỉnh ≈2,75 m; vồng ≈0,24 m | Trước: đỉnh 3,05/vồng 0,85/chân 2,20 m; sau: 2,75/0,24/2,51 m |

Chạy lại đúng bộ fit pinhole có ràng buộc với năm điểm N031 (`tools/qa/nqgate/heights.mjs`): crown 3,50 m cho RMS **14,970232 px / 1,033856%** bề ngang ảnh; crown 3,55 m cho **14,819144 px / 1,023422%**. Lợi ích 0,151088 px, tức 0,010434 điểm phần trăm, chưa đủ cơ sở di chuyển khối đã fit. Sai khác 5 cm cũng nằm trong sai số khảo sát mới. Vì giữ cao độ biển/vòm chính, đá khóa giữa kéo từ 3,45 đến 4,20 m (0,75 m), dài hơn ước lượng khảo sát 0,42 m; đây là đánh đổi được ghi rõ, không phải số đo mới. Chi tiết fit và từng điểm: `E/height_fit.json`.

## Atlas và ánh sáng

Hai đảo dùng vùng cửa gỗ bỏ trống ở trang cuối của atlas `sign_thptnq`, tọa độ canvas chia W: to `[.02,2.025,.205,.815]`, bé `[.235,2.025,.175,.815]`. T0/1 vẫn 512×1536; T2/3 vẫn 1024×3072. Các đảo `DETAIL_CELLS` trang giữa và rào phố giữ chỗ cũ.

Material atlas vẫn được công tắc ngày/đêm dùng chung cho biển/cửa sổ. Cánh không phát sáng nhờ toàn bộ đảo cánh **và gutter** được tô đen trong emissiveMap sau lượt vẽ ánh cửa sổ. Sắt/đồng hình học dùng material `flat` có emissive bằng 0. Không đặt emissiveIntensity của material dùng chung bằng 0 cả đêm vì sẽ tắt biển; regression kiểm cả mask và material hình học. Có ảnh đêm cổng to/bé để đối chứng.

## Ngân sách trước/sau

Số đếm hình học campus thực tế, tất cả đều 6 draw call:

| TIER | Base | Sau | Tăng | Trần |
|---|---:|---:|---:|---:|
| 0 | 8.686 | 8.797 | 111 | 9.000 |
| 1 | 8.740 | 8.851 | 111 | 9.000 |
| 2 | 19.054 | 20.133 | 1.079 | 25.000 |
| 3 | 19.390 | 23.621 | 4.231 | 25.000 |

Một cánh to/bé: T0/1 **2/2** tris; T2 **227/195**; T3 **1.135/863**. T3 kiểm số triangle thực theo từng feature: song 14×8 / 10×8; mác 15×8 / 11×8; hoa thị 7×12 / 5×12; cổ tua 14×8 / 10×8; đốt đôi 14×32 / 10×32; nụ 7×12 / 5×12. Tổng LM cộng flame đã xếp hàng: T1 **141.260/142.000**, T3 **323.346/340.000**. Không nâng trần toàn cục hoặc trần campus. Geometry audit không có đỉnh/normal lỗi, mặt suy biến, mặt trùng hoặc vượt lô; 11 route layout hiện có đạt.

## Kiểm thử và evidence

- Regression mới `tests/nq/nqgate1.test.mjs`: câu lệnh đầu tự nạp `../net/register.mjs`; mọi import repo sau đó là dynamic. Node thường và `--import ./tests/net/register.mjs` đều đạt **4/4 TIER**, mỗi TIER có 8 kiểm tra con. Kiểm geometry thật, hướng mở/card/collider 65°, profile riêng, mặt đá khóa nhìn ra phố, UV/atlas, emission, nội dung biển, ngân sách và capsule clearance.
- Cùng byte regression mới trên cây base ghim: cả plain/preload đều exit 1, **4/4 TIER đỏ**, do base chưa có mẫu cánh/tier geometry, góc 65°, đá khóa, hai đảo atlas và biển ba dòng. Không dùng lỗi import làm chứng cứ fails-on-base. Logs `E/logs/nqgate1_{plain,preload,base_plain,base_preload}.log`.
- Các pin campus/budget được cập nhật có chủ đích: lượt riêng **10/10 đạt**, `E/logs/pins.log`. Selector phát hiện thêm hash prefix biển cũ trong `nqcampus_followup`; đã cập nhật theo quyết định #3, chạy riêng cả plain/preload đều **2/2 TIER đạt**, mỗi TIER 4 ca con (`E/logs/followup_{plain,preload}.log`). Gate text-rule cho bốn JS production và JSON đều `errors=[]`; `ci_brand_grep.mjs` exit 0, **0 hits / 77 allowed / 0 stale**. ESM-check **15/15 JS/MJS đạt** bằng `node --input-type=module --check < file`; `git diff --check` đạt.
- Lối bắc/nam/giữa có clearance lần lượt **0,486127 / 0,457688 / 1,002076 m**, đều ≥0,45 m. Kiểm input thật qua `setJoystick`/physics: G1_0 **40/40**, G1_1 **43/43**, giữa **3/3** waypoint, không teleport sau spawn đầu route. `E/gate_routes.json`, `E/gate_walk.json`.
- Ảnh và thử đi bộ chạy headless qua `gpulock`, GPU **ANGLE Metal Renderer: Apple M5 Ultra**, không SwiftShader/D3D11; TIER thực khớp ép T1/T3. Manifest `E/native.json` ghi GPU, camera, kích thước và page/shader/HTTP errors; mọi lượt thành công đều 0 lỗi. Không suy ra kết luận FPS/perf từ bộ ảnh này.
- `E/owner/`: `B2_street.jpg`, `B3_big.jpg`, `B3_small_n.jpg` đặt **TRƯỚC base ghim | SAU | ẢNH CHỦ NHÀ** cạnh nhau; ba sheet kiểm thêm T1, viewport phone 390×844, đêm và cận hoa văn cách mặt cánh 1,50 m. Đã mở xem sáu sheet. Phone là mô phỏng viewport trên Mac, không phải thử thiết bị thật. Có 16 frame gốc trong `E/frames/`, `E/atlas.png` và `tom_tat.txt` 8 dòng. Pixel ảnh chủ nhà chỉ ở ô tham chiếu evidence nội bộ, không vào nội dung phát hành.

Lệnh tái lập chính (đều có timeout):

```sh
timeout 240s node --test tests/nq/nqgate1.test.mjs
timeout 240s node --import ./tests/net/register.mjs --test tests/nq/nqgate1.test.mjs
TEST_TARGET_ROOT="$PWD/E/base" timeout 240s node --test tests/nq/nqgate1.test.mjs
TEST_TARGET_ROOT="$PWD/E/base" timeout 240s node --import ./tests/net/register.mjs --test tests/nq/nqgate1.test.mjs
timeout 60s node tools/qa/nqgate/heights.mjs E/height_fit.json
MAC_ATTACH_DIR=/Users/macstudio/hp-world-work/macq/jobs/NQGATE1/incoming/inputs HPW_NO_DEPLOY=1 timeout 5400s node tools/qa/gpulock.mjs run -- node tools/qa/nqgate/owner.mjs --out E --base E/base
HPW_NO_DEPLOY=1 timeout 5400s node tools/qa/gpulock.mjs run -- node tools/qa/nqgate/owner.mjs --out E --base E/base --walk-only
HPW_NO_DEPLOY=1 timeout 9000s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d5d3464759205afd2d73020cf5d58c1bb8a2a3fa --run
```

## Test selector

Đã hoàn tất lượt chọn hồi quy, không chạy full suite. Lượt đầu:

```text
TEST_SELECT_INFO base=d5d3464759205afd2d73020cf5d58c1bb8a2a3fa changed=14 selected=782/1991 full=no graph_ms=874 parsed=5669 reparsed=0
```

Chờ suất Mac 164.473 ms rồi chạy. Browser test sẵn có do selector chọn chạy headless theo danh sách; các gate/regression mới là Node. Lượt chính exit 1, giữ nguyên kết quả thô:

```text
TEST_SELECT pass=8581 fail=36 files=781 ms=5332119 skip=27
```

Trong 36 failure event: **30 base/env** ở 14 tệp được đối chứng bên dưới; **2** do hash biển cũ trong `nqcampus_followup` đã sửa và chạy lại đạt; **2** do parent/child NX265 timeout đã chạy lại 64/64 đạt; **2** là điều kiện nguồn đã commit của NX112, đã kiểm lại sau commit và đạt 6/6. Không gọi lượt thô là xanh. `E/selector_classification.json`, `E/logs/test_select.log`.

Sau khi thêm KNOWLEDGE/report/công cụ đo cao độ, kiểm lại lựa chọn cuối:

```text
TEST_SELECT_INFO base=d5d3464759205afd2d73020cf5d58c1bb8a2a3fa changed=18 selected=785/1991 full=no graph_ms=755 parsed=5670 reparsed=1
```

Ba tệp tăng thêm là `tests/e9_xq_labels.test.mjs`, `tests/gfx_gbrhffu_handoff.test.mjs`, `tests/solo_public.test.mjs`. Đã chạy bổ sung chính xác ba tệp qua gpulock với `node --import ./tests/net/register.mjs --test --test-concurrency=1 ...`: **24/24 đạt, 0 skip**, gồm ca real-font headless. `E/selection_final.json`, `E/logs/selector_supplement.log`. Không có quyết định FULL, không chạy full suite.

Tổng lựa chọn cuối 785 tệp: 781 tệp lượt chính + 3 tệp bổ sung đã chạy + 1 Darwin skip của selector. Không bỏ tệp tăng thêm sau khi chốt danh sách thay đổi.

Trong nhóm other, một child `schema mismatch` của `tests/qa/nx265_d13_evidence.test.mjs` chạm timeout nội bộ 20 s, làm đỏ cả parent. Chạy lại nguyên tệp, đúng chế độ Node thường của selector: **64/64 đạt, 0 skip, 3,833 s**, `E/logs/nx265_rerun.log`. Không sửa test, reporter hoặc fixture này; ghi nhận timeout trong lượt chung và kết quả chạy lại, không gộp vào lỗi tính năng cổng.

Hai ca `server/test/nx112_u18_cohort.test.js` từ chối `worktree sources must equal the tracked Git blobs` (`29 !== 0`) vì `content/lm/thptnq_signs.json` đang staged khi lượt chính chạy. Giữ nguyên kiểm nguồn và mọi assertion; chạy lại nguyên tệp sau commit, cùng nội dung production đã kiểm bằng Metal: **6/6 đạt, 0 skip, 90,058 s**, `E/logs/nx112_after_commit.log`. Không sửa test hoặc cơ chế identity.

Kế hoạch đóng gói chỉ đọc trên cùng commit: **4.542 tệp, `errors=[]`**, có painter và JSON biển cổng, không chứa `E/`. `E/plan_candidate.json` lưu commit và SHA256 của cả năm tệp production/content; log `E/logs/plan_candidate.log`. Sau hai kiểm tra cuối chỉ chốt nội dung báo cáo, không đổi production. Không xuất bản hoặc triển khai bản dựng.

Base/env đã xác minh: `tests/a10_lm_night.test.mjs`, assertion “all existing geometry helpers retain base counts AND vertex data with night options off”, cũng đỏ trên base Mac. Snapshot helper actual trước/sau giống byte, SHA256 `c20b3153436ef105937c0ecb4f5392dbbe9a02be8e81d07089d5c34574c4d8eb`; `kit.js` không thay đổi. Giữ nguyên hash oracle ngoài nhiệm vụ; logs `E/logs/base_a10.log`, hai snapshot `E/a10_{base,after}_snapshot.json`. Selector tự ghi `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` vì watchdog dùng `/proc`; đây là base/env, laptop CI chạy lại Linux.

Các lỗi base/env khác được chạy lại trên mã/fixture đúng base ghim, không chỉnh oracle ngoài tính năng cổng:

| Tệp | Đối chứng base và sau | Evidence |
|---|---|---|
| `tests/gfx_xb2c_health_world_t1.test.mjs`, `tests/gfx_xb2c_health_world_t3.test.mjs` | Đều 404 ảnh horizon, T1 `/assets_lite/horizon/land.png`, T3 `/assets/horizon/land.png`; danh sách lỗi giống nhau sau khi bỏ origin cổng ephemeral, 6 HTTP lỗi mỗi TIER; không page/resource failure khác | `E/health_base_compare.json`, `E/base_health/world/{T1,T3}/health.json`, `E/logs/base_health_t{1,3}.log` |
| `tests/gfx_xb5bsl_slices.test.mjs:113` | Cùng 206.449 byte; base và sau cùng actual SHA256 `c665cb47c205572930d387a320c5e9a9a064ec6ffb96184ceaf8b66763c229cf`, pin mong `8344fb6b45b96faf6addf70ac0c416ae0d37608c49e689a7a3df4b51681c8c5d` | `E/logs/{base,after}_xb5bsl.log` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | Cả bốn ca consumer/supervisor đều cùng `AttributeError: dlsym(RTLD_DEFAULT, prctl): symbol not found` trên Darwin; lỗi trước khi spawn fixture | `E/logs/{base,after}_nx86.log` |
| `tests/world1_ridge_dragons.test.mjs:56` | Hash hình học Chùa Dư Hàng trên base cũng actual `170ccab5…`, khác pin `c9644952…`; mã chùa/kit không đổi | `E/logs/base_world1.log` và lỗi gốc selector |
| `tests/v2/i1e_activation.test.mjs:153` | Base và sau cùng `ENOENT scandir /proc` trong `i1_boot_smoke.mjs:285`; fixture Linux không tự thu hồi sau lỗi trên Darwin | `E/logs/base_i1.log`, `E/i1_base_sources.json`, các audit cleanup bên dưới |
| `tests/v2/nx07_migration_scope.test.mjs` | Hai target cùng bị từ chối trước khi khởi chạy: `NX75 supervisor requires Linux with readable /proc, prctl(PR_SET_CHILD_SUBREAPER), and Python 3 ... unsupported platform: darwin` | `E/logs/base_nx07.log` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | Base và sau cùng bốn lỗi: chờ startup 35 s không tới được vì supervisor từ chối Darwin; ba ca còn lại cùng lỗi yêu cầu Linux ở trên. Hai ca độc lập nền tảng vẫn đạt | `E/logs/base_nx75_nx76.log`, `E/nx75_nx76_base_sources.json` |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | Tám ca base và sau cùng lỗi hook khởi tạo session: không có `/opt/box/game-shot.mjs`; chưa khởi tạo được browser fixture | `E/logs/base_nx76.log`, `E/nx76_dependency_sources.json` (656 nguồn trong import closure đúng byte base) |
| `tests/pages/build_pages.test.mjs:263` | Lượt selector kiểm HEAD khi HEAD đúng base ghim. `planBuild.errors=[]` đã qua; đến pin ảnh CDE thì git base và disk đều 10.650 byte, SHA256 `588b1b86…`, còn provenance base đòi 42.648 byte. Ảnh và provenance không đổi | `E/build_asset_base_compare.json`, lỗi gốc selector |
| `server/test/i1a_economy.test.js:51` | Base và sau cùng `ENOENT mkdtemp '/work/i1a-restart-XXXXXX'`; fixture dùng đường dẫn Linux, thất bại trước khi mở DB | `E/logs/base_i1a.log`, `E/i1a_base_sources.json` |
| `server/test/i1e_internal.test.js:31` | Base và sau cùng `ENOENT open '/proc/self/task/<pid>/children'`; thất bại trước lượt khởi chạy fixture timeout | `E/logs/base_i1e_server.log`, `E/i1e_server_base_sources.json` |
| `server/test/nx140_gateway_seq_fuzz.test.js:18`, `:33`, `:44` | Base Mac cũng đỏ cả ba ca: replay của hai ca lỗi cố ý có `verified=false`; lượt đầy đủ trả `child-rss-ceiling`, `caseName=resource-baseline`. Giữ nguyên giới hạn 1 GiB và mọi assertion | `E/logs/base_nx140.log`, `E/nx140_base_summary.json`, `E/nx140_base_sources.json` |

Base health dùng JS/content/lib đã archive từ commit ghim, helper/test nguyên byte base; chỉ tài nguyên trang và asset không đổi được chia sẻ trong chính worktree. Một lần chờ GPU bị timeout đã thử lại thành công và không dùng lượt chờ đó làm bằng chứng tính năng. Không dọn khóa hoặc tiến trình của job khác. Các browser regression hiện hữu dùng backend của chính chúng; chỉ bộ owner Metal nêu trên là bằng chứng GPU của deliverable.

Fixture I1 trong selector và đối chứng base đã được dừng có kiểm soát sau lỗi `/proc`: mỗi lượt chỉ SIGTERM hai tiến trình con do chính lượt đó tạo, sau khi xác minh ancestry đến controller của job, thời điểm khởi chạy và cwd trong worktree (base ở `E/base`). `E/i1_fixture_cleanup.json`, `E/i1_base_cleanup.json` ghi từng xác minh; các PID của đối chứng đã kết thúc (`E/i1_base_exit_audit.json`). Bộ giám sát đối chứng chạm hạn 18 s sau khi assertion `/proc` đã đỏ và fixture đã dừng; ghi nhận riêng điều này, không coi timeout là bằng chứng lỗi cổng.

## Test oracles updated

Các thay đổi tối thiểu dưới đây theo năm quyết định chủ nhà đã “Duyệt” 17/11; không xóa test hoặc nới trần:

| File:dòng sau sửa | Trước → sau | Quyết định |
|---|---|---|
| `tests/nqcampus4af_review.test.mjs:26` | Chỉ `leavesOpen=true` → giữ `true`, thêm `openDeg=65` | #2: mở 65° thay tư thế 90° cũ; test cũ không có literal 90 để thay |
| `tests/nqcampus4b_depth.test.mjs:109` | Fill lá `#263c33` → `#24272b` | #1: sắt đen theo ảnh |
| `tests/nqcampus4c_detail.test.mjs:119` | Tổng T1/T3 `8740/19390` → `8851/23621`; delta `725/4115` → `836/8346` | #1/#4: lá và masonry thật; giữ caps |
| `tests/nqcampus4c_detail.test.mjs:134` | Mọi key bảng chữ phải được vẽ ở trang giữa → chỉ key thuộc `DETAIL_CELLS` | #3: ba key biển cổng ở trang trên, có regression độc lập kiểm đủ nội dung |
| `tests/nqcampus_followup.test.mjs:54` | SHA256 prefix `88bef887a6f75781653e6cef6b7383657932066aab99106ff5736962941c2ba2` → `46db8aa8c9720865685bbe80c5082604d1777d1ad22a3a227aa67a237905d25b` | #3: prefix gọi painter UiText ba dòng mới thay biển hai dòng; giữ nguyên bảo vệ clipping, emission và artwork còn lại |
| `tests/nq/nqflagfix.test.mjs:56` | Census T1/T3 `8740/19390` → `8851/23621` | #1/#4; assertion vải giữ nguyên |
| `tests/lm/nhaken2g_caps.test.mjs:25` | Tổng T3/T1 `319115/141149` → `323346/141260` | #1/#4; cap `340000/142000` giữ nguyên |
| `tests/nx142_lm_budget.test.mjs:116` | `NQCAMPUS4_DELTA {3:4424,1:952}` → `{3:8655,1:1063}` | #1/#4; delta tính đúng +4231/+111, các hạng/trần khác giữ nguyên |

## Ngoài WRITE_SET (cần thiết)

- `content/lm/thptnq_signs.json:3`: thêm đúng ba key bilingual cho biển chính vào bảng đã đăng ký/đóng gói; cần để tuân thủ TEXT_RULE, không đưa chuỗi thô vào sink.
- `tools/qa/nqcampus/routes.mjs:39`: thay đoạn thẳng cũ bằng planner capsule sẵn có giữa anchor cổng và điểm trong sân; cần cho tư thế 65° đã duyệt, không thay đích hoặc bộ kiểm clearance.
- `tests/nx142_lm_budget.test.mjs:116`: chỉ cập nhật census delta campus đang pin tổng hình học cũ, theo quyền cập nhật oracle 14/11 và quyết định chủ nhà #1/#4; chi tiết trước/sau ở bảng trên.

## Incidental

Chưa có sửa census/registry phát sinh ngoài các oracle có chủ đích đã liệt kê. Evidence `E/` được git-ignore và không commit. Kết quả bàn giao sao chép sang `/Users/macstudio/hp-world-work/jobs-out/NQGATE1`, không kèm cây base hoặc profile Chrome tạm.

STATUS: GO
