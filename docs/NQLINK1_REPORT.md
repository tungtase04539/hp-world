# NQLINK1 — hành lang hai tầng nối D7/J1 với D6

Base: `32ef7417e4f04e4e05337fb98557b674cb937056` (hotfix live line). Branch: `mac/NQLINK1`. Runtime được đóng gói và kiểm trên GPU: `eadc3dae4`. Không rebase vào noibo; không push, deploy, release hay chạm production.

## Kết quả và hướng nhìn

Từ sân nhìn về tòa đồng hồ D6 ở phía tây: **trái = D8/J2 (nam), phải = D7/J1 (bắc)**. Đồ thị movement production trước sửa tái hiện đúng lời chủ: trái sang D6 được, phải bị chặn. Sau sửa, mỗi tầng có một mạng hành lang đi hai chiều, nối nhau qua S2/S8/S9. D6 tầng trệt là vỏ phòng đóng, đường công cộng chạy theo mặt sân/sân khấu có sẵn, không xuyên phòng.

Đối chiếu các ảnh riêng N037/N043/N098/N111/N116, liên kết ảnh PC20–PC24, plan v2b, owner facts và APPROACH_NQCAMPUS4 qua MAC_ATTACH: giữ hiên nối vòng theo các đa giác khảo sát; mở vòm cuối D7 và nối phần sàn thiếu, không dựng cầu tách rời. Chênh cao vào D6 được giải bằng sáu bậc ở cả J1 và J2, phù hợp ghi nhận PC22. Ảnh tham chiếu riêng không chép vào repo/gói chứng cứ.

## Đồ thị trước / sau

`tools/qa/nqlink/graph.mjs` gọi `prepare`/`followMovementRoute` của collision audit, dùng nguyên hàm movement lấy từ `js/main.js`, resolver/collider production và `surfaceY`. Không dùng teleport để đi một cạnh, không thay luật bước/va chạm/drop guard. Mỗi cạnh chạy cả hai chiều với bán kính player thực; rescue phải bằng 0.

102 nút, 105 cạnh hai chiều: đủ 13 bay của D7 và D8 trên mỗi tầng; 9 bay D6 (trệt là mặt sân); góc/landing J1/J2; mỗi S2/S8/S9 có 8 điểm bottom, flight, landing, top và cạnh nối vào hiên. Hai cạnh vòng qua sân được đánh dấu riêng để không nhầm mạng đi vòng với hành lang thông.

| Phạm vi | Base T1/T3 | Sau T1/T3 |
|---|---:|---:|
| Hành lang trực tiếp tầng trệt | 2 cụm (15 + 27 nút) | 1 cụm (42 nút) |
| Tầng trệt kể cả đi vòng qua sân | 1 | 1 |
| Hành lang tầng 2 | 2 cụm (15 + 27 nút) | 1 cụm (42 nút) |
| Toàn mạng kể cả cầu thang/sân | 1 (phải xuống sân để vòng) | 1 |
| Cạnh hỏng / 105, chạy hai chiều | 2 | 0 |
| Rescue | 0 | 0 |

Cụm tách trên mỗi tầng trước sửa: D7 + S2 + S8; cụm còn lại D8 + S9 + J2 + D6 + J1. Không mô tả base là hoàn toàn cô lập: người chơi có thể xuống sân rồi lên thang khác.

| Nút nối | Trước | Sau / nguyên nhân xử lý |
|---|---|---|
| D7 ↔ J1, trệt | Bị `wall` chặn hai chiều | Mở vòm đúng hiên; đi được hai chiều |
| D7 ↔ J1, tầng 2 | Bị `wall`; sau khi chỉ mở tường còn khe support khoảng 0,12–0,16 m khiến drop guard giữ người | Mở vòm + lấp đúng phần sàn thiếu; hình học và support đồng nhất |
| J1 ↔ D6, tầng 2 | Đi được khi đã tới J1 nhưng bỏ qua đợt bậc, nhảy cao 0,95 m | Sáu bậc đúng hướng; mỗi bậc cao 0,15833 m, thực sự bước qua đủ sáu cao độ |
| D8 ↔ J2, hai tầng | Đi được | Giữ lối và lan can sẵn có |
| J2 ↔ D6, tầng 2 | Đi được nhưng bỏ qua đợt bậc cũ | Sáu bậc tương đương đầu J1, đúng hai mép sàn |
| J1/J2 ↔ mặt sân D6, trệt | Đi được | Giữ đường qua hiên ra mặt sân; không mở phòng |
| S2/S8/S9 bottom/flight/landing/top ↔ hiên | Tất cả đi được | Tất cả giữ xanh; cả ba thang tới được mọi bay sau sửa |

D1 không có hiên trên. Loggia phố D4 có mặt sàn hình học nhưng đã bị đóng có chủ ý, không có thang nối; giữ quyết định NQCOLLIDE3 tại KNOWLEDGE.md (census D4/loggia không có đường ra, không standable). Nó không được khai báo là hành lang công cộng trong mạng trên. Việc mở D4 là NOT DONE, cần quyết định truy cập riêng, không âm thầm mở vỏ nhà đóng.

Chứng cứ máy đọc: `graph-before.json`, `graph-before-tier1.json`, `graph-after.json`, `graph-after-tier1.json` trong jobs-out/NQLINK1/evidence. Các hash hàm movement/resolver/circles/solids trước và sau giống nhau.

## Hình học, collision và camera

- `js/lm/thptnq_campus.js`: hai lỗ vòm segment ở cuối tây D7, theo bề rộng hiên 1,60 m (y=0 và 4,05 m; cao 3 m, rise 0,20 m). `passage:true` tránh nhầm thành cửa phòng phải đóng. Hình học lỗ và dải collider dùng chung biên; giữ jamb ngoài 0,60 m bằng một `playerSolid` riêng vì nó nhỏ hơn ngưỡng lọc tường dài.
- Hai mảnh sàn cắt đúng phần chưa được J1 đỡ, trên cao độ thế giới 6,13 m, cùng vật liệu hiên; không phủ tấm coplanar lên sàn hiện hữu. Soffit ngắn tại góc được bổ sung trên cả hai tầng. Bổ sung bốn mặt quay vào hiên cho parapet J1/J2 dùng vật liệu FrontSide (hai bay mỗi connector): không còn biến mất khi đứng bên trong. Giữ mép, mặt ngoài và cột hiện hữu; không cắt lan can phòng/bờ ngoài để tạo lối giả.
- Hai đợt A3 quay theo cạnh thật D6, rộng 1,60 m, sâu 1,80 m, sáu bậc từ 6,13 tới 7,08 m. Không còn đặt dưới slab cao và bỏ qua treads. Collision giữ biên sàn; không sửa drop-guard trong `js/footprints.js`.
- Lấy lại cao độ đúng một điểm rescue bằng production `surfaceY`: XZ (-270,45; 268,55), y=6,13 → 7,08. Giữ 597 điểm và toàn bộ XZ, không sửa thuật toán rescue. `safe-height-diff.json` lưu trước/sau.
- J1 bổ sung camera volume theo bao soffit dốc đang vẽ, thay vì chỉ dựa vào eave danh nghĩa. Không đổi mái, `js/main.js` hay hàm camera. HFF thêm 256 pose hai đầu tầng 2: base 14 pose che cả đầu/ngực, sau 0. Cơ chế NQCAM2 tự ẩn nhân vật khi camera sát tường vẫn giữ: phép kiểm 64 pose pitch 0,34 cho cùng 8 pose tự ẩn trên base và branch; đây không phải bằng chứng nhân vật luôn hiện ở mọi góc camera. Các strip đi bộ chứng minh góc camera theo sau thực tế.

Không đổi plan, footprints, css, nội dung phòng, cửa sổ/cửa phòng, boundary, protocol/server hay các file hash-pinned. `js/main.js` vẫn 1798 dòng và byte-identical với base. Các phần thêm đánh dấu NQLINK1; KNOWLEDGE chỉ append. Sai số/giới hạn: kiểm camera là sightline hình học tới đầu/ngực, không phải chứng minh hiển thị avatar ở mọi yaw/pitch có chế độ fade sát tường.

## Ngân sách theo tier

| Tier | Tam giác base → sau | Delta | Draw calls base → sau |
|---|---:|---:|---:|
| 0 | 8793 → 8844 | +51 | 6 → 6 |
| 1 | 8847 → 8898 | +51 | 6 → 6 |
| 2 | 20097 → 20220 | +123 | 6 → 6 |
| 3 | 23585 → 23708 | +123 | 6 → 6 |

T1 vẫn dưới cap 8900. Geometry audit mọi tier: invalid/bad normals/degenerate/duplicates/outside = 0. Terraces 87→89, solids 186→187, playerSolids 203→204, circle colliders 8→8. Đã ghi delta vào `/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/LINK_NOTE.txt`. Không re-pin shared campus totals.

## Kiểm thử

`tests/nqlink1_walk_graph.test.mjs` tự load register ở câu lệnh đầu, chạy cả plain và `--import ./tests/net/register.mjs`, spawn hai tier 1/3. Base đỏ 5/6 assertions mỗi tier (network, junction, treads, support, mặt trong parapet); sau xanh 6/6 mỗi tier. Assertion jamb giữ được hành vi tường cũ, tránh mở rộng quá lỗ vòm. HFF thêm assertion mới đỏ trên base và xanh branch ở cả hai chế độ; không xóa hay yếu hóa assertion cũ.

14 tệp named/direct reference được chạy từng tệp một, plain và preload. `evidence/named-complete/results.json` và log đầy đủ lưu kết quả. Xanh cả hai chế độ: gatesign1_name_board, hff_nq_camera, nqcampus_geometry, nqcollide2_proof, nqcollide3_certificate/runtime, nqcollide6_stairs, nqcollide7_natural_stairs/package, nqcollide8_edge_slide/paired_proof, nqlink1_walk_graph, nqtribute1_mounts. HFF cũng xanh riêng tier 1. Các file JS/MJS đổi qua `node --input-type=module --check < file`; `git diff --check` sạch.

Ngoại lệ shared được spec cho phép: nqcampus4c_detail ghim 8847/23585 nên đỏ với 8898/23708; base xanh. Không sửa nqcampus4c_detail, nx142_lm_budget, nhaken2g_caps, flaggame hay nqflagfix để re-pin; integrator xử lý tổng sau khi gộp sibling jobs.

### Selector

Host yêu cầu selector --run nhưng spec cấm lượt 53 phút/toàn suite và yêu cầu named + tests tham chiếu file đổi. Đã lấy kế hoạch unrestricted --json (696/2204; không chạy nó), rồi chạy selector trên danh sách 14 tệp được task yêu cầu, với dependency expansion và timeout 5400 giây:

```sh
timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs \
  --base 32ef7417e4f04e4e05337fb98557b674cb937056 \
  --files-from E/direct-tests.txt --concurrency 1 --run
```

`TEST_SELECT_INFO base=files changed=14 selected=92/2205 full=no graph_ms=610 parsed=6028 reparsed=0`; slot wait 2 giây, slot 4/6. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là base/env được host quarantine, không chạy watchdog /proc trên Mac. Đây không phải FULL; không ghi SELECTOR_FULL_SKIPPED sai nghĩa.

```text
TEST_SELECT pass=1075 fail=17 files=91 ms=1426212 skip=18
```

Selector chạy 91 tệp sau quarantine, 23 phút 46 giây, không full suite. 17 failures = 2 shared-total assertions + 15 inherited/base-env assertions ở 7 tệp. Selector đã chạy trước bổ sung mặt trong parapet; sau thay đổi cuối, toàn bộ 14 named/direct-reference suites và regression mới được chạy lại từng tệp cả hai chế độ. Selector chạy các nhóm đã chọn; không bỏ test vì hạn chế Node của gate mới. Chứng cứ browser riêng bên dưới chạy headless trên GPU Metal.

### Base/env phân loại

Mọi red ngoài shared totals được chạy lại trên đúng pinned base trong snapshot/worktree kiểm chứng riêng; không sửa các test ngoài phạm vi:

| Test | Red branch = pinned base | Phân loại |
|---|---|---|
| nx86_mackit_negative_fixture | 4 fail / 2 pass; cần Linux prctl | base/env |
| v2/nx07_migration_scope | 2 fail / 1 pass; fixture owner cần /proc/prctl | base/env |
| v2/nx75_migration_fixture_lifetime | 4 fail / 2 pass; Linux process fixture/startup hold | base/env |
| pages/build_pages | 1 fail / 33 pass; D_portrait_man_ga.webp 10650 bytes so với 42648 | inherited base |
| pages/cifix112_registered_school_oracles | 2 fail / 2 pass; child RGCLEAN3dFU protected-sign oracle 0 thay vì 1 | inherited base |
| pages/rgclean3b_slice | 1 fail / 10 pass; “exactly one reviewed sign include”, 0 thay vì 1 | inherited base |
| nqo/nqoc_build | 1 fail / 27 pass / 4 skip; `remoteSoleMatrices is not defined` trong runtime_motion | inherited base |

Logs `base-nx86.log`, `base-nx07.log`, `base-nx75.log`, `base-build-pages.log`, `base-cifix112.log`, `base-rgclean3b.log`, `base-nqoc.log`. Các lỗi inherited sign/assets/character không do NQLINK1, cũng không được gọi nhầm là lỗi hình học mới.

## Test oracles updated

Không có assertion cũ nào được đổi. Chỉ thêm assertions NQLINK1; không đổi pin dữ liệu campus dùng chung.

## Chứng cứ GPU / gói phát hành

Lệnh đúng dry-run, với `HPW_NO_DEPLOY=1` và wrangler giả `/usr/bin/false`:

```sh
HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false node tools/deploy_pages.mjs \
  --project phocang --commit HEAD --dry-run --out E/dist
```

Dựng 4641 tệp, 1374,2 MB, commit `eadc3dae4ced328233adf901731a262394fb9162`. Exit 2 của wrapper do kiểm đăng nhập chạy `/usr/bin/false` là cố ý; log xác nhận gói dựng xong và chỉ in argv dry-run. Không gọi wrangler thật, không đọc auth home hay deploy. Pinned base cũng có gói riêng E/dist-base.

Lệnh capture final PC:

```sh
node tools/qa/gpulock.mjs run -- node tools/qa/nqlink/native.mjs \
  --dist E/dist --tier 3 \
  --out /Users/macstudio/hp-world-work/jobs-out/LINK_SHARED/NQLINK1-complete-pc
```

Phone dùng `--tier 1` và hậu tố `-phone`. Cặp base dùng `--base 32ef7417e4f04e4e05337fb98557b674cb937056 --dist E/dist-base --junctions-only`. Cặp tầng trệt thêm `--junctions-only --junction-floor 0` và hậu tố `-ground`. Mỗi lệnh capture có timeout bao ngoài 900 hoặc 1800 giây; các lượt GPU chạy tuần tự.

Native Chromium / ANGLE Metal Renderer: Apple M5 Ultra. PC tier 3: 1280×720, DPR 1. Phone qaTier=1: 932×430, DPR 2, mobile/touch context (mô phỏng phone trên GPU Mac, không nhận là thiết bị vật lý). Mọi lượt qua `node tools/qa/gpulock.mjs run -- node tools/qa/nqlink/native.mjs ...`, từng browser một; cổng HTTP cấp phát 0/ephemeral và chỉ phục vụ localhost.

| Gói / tier | Hai junction tầng 2 | Loop trệt xuôi / ngược | Loop tầng 2 xuôi / ngược | Junction trệt | Page / HTTP errors | Rescue |
|---|---|---|---|---|---|---|
| Base T3/T1 | Phải BLOCKED 1/4; trái PASS 4/4 | Source baseline đều dừng tại D7 | Source baseline đều dừng tại D7 | Phải BLOCKED; trái PASS | 0 / 0 | 0 |
| Final T3 | Cả hai PASS 4/4 | 14/14, 14/14 | 24/24, 24/24 | Cả hai PASS 6/6 | 0 / 0 | 0 |
| Final T1 | Cả hai PASS 4/4 | 14/14, 14/14 | 24/24, 24/24 | Cả hai PASS 6/6 | 0 / 0 | 0 |

Loop tầng 2: lên S9 → hết D8 → J2 → D6 → J1 → hết D7 → xuống S8; chiều ngược lên S8 và xuống S9. Loop trệt đi từ chân S9 qua hết hai dãy/mặt sân D6 tới chân S8 và ngược lại. `keyboardRoute` giữ KeyW thật, quay bằng listener pointer production; chỉ đặt vị trí đầu mỗi route, không teleport giữa waypoint. Đồ thị Node còn bao phủ S2. Tất cả 17 runtime seams của mỗi gói khớp source commit và byte release được serve.

8 capture receipts hoàn chỉnh; 16 strip × 12 = 192 PNG gốc, 64 still ngày/đêm. `evidence/capture-summary.json` tổng hợp route, GPU và manifest; HTML dùng chính PNG/receipt, không ảnh tổng hợp bằng AI. Các lượt source preview và gói c926795 trung gian giữ riêng, không thay bằng chứng final eadc3da.

Ảnh và receipt tại `/Users/macstudio/hp-world-work/jobs-out/LINK_SHARED/`; gallery `index.html` ghép mỗi strip 12 PNG gốc ở cả hai tầng, cả hai junction, base/after, PC T3 và phone qaTier=1; kèm ảnh 10:00/22:00 từ sân và từ hành lang cho mỗi đầu. Thư mục tầng 2/loop: `NQLINK1-packaged-base-{pc,phone}` và `NQLINK1-complete-{pc,phone}`; tầng trệt có hậu tố `-ground`. Receipt chứa manifest 17 runtime seams, hash campus, renderer, trace từng frame, kết quả waypoint/rescue và lỗi trang/HTTP.

Dòng LINK_NOTE đầu tiên và cặp `NQLINK1-before`/`NQLINK1-after` đã có trong 25 phút đầu (job bắt đầu 14:43:36 UTC; capture đầu 14:50:16 UTC (6 phút 40 giây)). Đây là preview source; chứng cứ cuối dùng gói dist của pinned base và runtime eadc3da. Lượt phone xếp hàng đồng thời đầu tiên hết hạn chờ GPU child lease; chạy lại tuần tự, không gỡ khóa hay đụng process của job khác.

## NOT DONE / dành cho integrator

- NQFINAL: hoàn thiện trần/vỏ/đầu cột/capital và cách thể hiện mái trong toàn các dãy. Job này hoàn tất lỗ nối, seam sàn, soffit góc và bậc/collision; không nhận là đã sửa mọi mặt dưới mái của shell cũ. J1 vốn có mái thấp (quyết định NQCOLLIDE3 giữ headroom cosmetic); camera envelope được bổ sung nhưng hình mái giữ nguyên.
- D4 loggia phố đóng theo NQCOLLIDE3; D1 không có hiên trên. Không mở phòng chưa trang bị; NQROOMS1 giữ quyền đóng cửa phòng.
- NQFENCE1/boundary và WALLGAME/stairwall không sửa. HFF S9 cũ giữ xanh.
- Không re-pin tổng shared, không thực hiện full suite hoặc lượt selector 696 test; noibo CI/Linux kiểm lại sau gộp theo quy định host.

## Incidental

Không sửa fixture/census ngoài WRITE_SET. Thay đổi docs báo cáo là đầu ra task yêu cầu. Các thư mục bằng chứng E/ không commit.

Lúc chốt, `core.bare` trong repo dùng chung chuyển thành true. Git được chạy với `--git-dir=/Users/macstudio/hp-world/.git/worktrees/NQLINK1 --work-tree=/Users/macstudio/hp-world-work/macq/wt/NQLINK1 -c core.bare=false` chỉ cho từng lệnh. Đã kiểm lại branch `mac/NQLINK1`; không sửa config chung. Thư mục tạm của job đã được dọn hết.

## Commit và bàn giao

- `478ce2a40`: nối hai tầng D7–J1–D6, audit/test/camera.
- `3ba966ec3`: cao độ safe point và manifest gói.
- `fc2b56452`: phân biệt đường vòng sân, loop đi hết hai dãy.
- `c926795a4`: jamb va chạm đúng lỗ vòm.
- `eadc3dae4`: mặt trong parapet J1/J2, regression ray có backface culling và gallery (runtime cuối).
- `a9bd0e437`: chốt công cụ hash gói base (buffer 16 MiB) và gallery; không đổi runtime.

- `764db4e38`: bổ sung capture/gallery tầng trệt trên hai tier; không đổi runtime.

Báo cáo này được lưu giống nhau ở `docs/NQLINK1_REPORT.md`, `E/NQLINK1_REPORT.md` và `/Users/macstudio/hp-world-work/jobs-out/NQLINK1/NQLINK1_REPORT.md`.

STATUS: GO
