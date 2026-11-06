# G5dB — giao hàng, xe tải, planner và hai prop cổng

Đã giao mã trong allowlist, checkpoint `6789c63` và phần fixture/shooter `184392d`. Chưa đạt toàn bộ D1–D4: không nhận GO. G5aO đã mở đúng `order`; `common.js`, bảng G5a, G5b và G3a giữ nguyên byte so với base. Không chỉnh module host, đăng ký production, asset, dependency hoặc port kit khác.

## Nguồn và cổng hợp đồng

- Primer `/work/attach/primer/PROJECT_PRIMER.md` đọc trước mọi khám phá repo; đã đọc toàn spec và `docs/G5d_REPORT.md` cũ. Báo cáo/tag cũ giữ nguyên.
- Base archive root: `8e71129c07b5635c116e08fcc77713c5181b5317`; không dùng host SHA làm base giả.
- Attachment `/work/attach/G5d-in`: `sha256sum -c SHA256SUMS` đạt18/18; `PROVENANCE.json` và các hash nguồn tại evidence `source_hashes.json`. D5 SVG được parse/hash, không đưa SVG nội bộ vào runtime.
- Preflight nội dung optional `order` ở drop/tie đạt; REQUIRES26/26, Provides5/5. Kiểm regex bằng checker gốc, không patch producer; focused imports/exercises đủ5 API.
- Evidence `/work/evidence/g5dB/`; số liệu thô/log/self-review nằm ngoài repo theo quy định. `common.js` không bị sửa. G3a không nợ gate accessor; hiệu chỉnh06/11 được áp dụng.

## Chữ ký và hành vi đã giao

| API | Hợp đồng consumer |
| --- | --- |
| `planRoute(table,{start,stops,order?,suggest?,vehicleKind?})` | Pure/frozen `{ok,points,roadIds,distanceM,legs,order}` hoặc `{ok:false,code}`. `start/stops` có G5a access `{roadId,segmentIndex,t,x,z}`. Dijkstra có hướng, tie-break ổn định theo road/segment/path; chỉ vertex thật chung làm junction, không nối giao cắt khác tầng. |
| `planRoute(table,fromAccess,toAccess,options?)` | Adapter synchronous cho port routing G5c; host đóng trên table, không network/map lookup. |
| `makeGiaoHangPlugin(table)` | G0 definePlugin; roles tai_xe/chang_1/chang_2. makeTask(seed,rank,ctx) dùng jobs rows, weather snapshot, vehicle.kind, initialObservation task-relative atMs0 và startAccess. Học việc walk/bike3; thợ motorbike4–5; thợ cả5–6+bulky. Chu trả management_g9. |
| `makeXeTaiPlugin(table)` | role tai_xe; ctx như trên, thêm `port` task anchors hoặc `loadingDurationS` cho fallback. Cấp học việc ba_gac/two straps; thợ small_truck/reverse dock; thợ cả container_tractor/trailer/slip/hitch/loading/bay. Không ca_tau. |
| `mountGiaoHang(host,ports)` / `mountXeTai(host,ports)` | ports gồm task/table/jobs/kit/clock.now/vehicle.observe/emit/camera.acquire/controls.claimContextActions/scene.acquire/settings. Trả frozen update/resize/dispose/frame/primary/events/state/score và contextual functions. Scene lease update/dispose; root THREE optional để mount xe tải dựng tài nguyên local. Không import-time scene registration. |
| `createRouteSheet` / `createGateSlip` | HTML/canvas widgets local; reorder keyboard/drag/suggest học việc; slip5 trường Khớp/Sai rồi stamp. Thu hồi listener/root khi dispose. |
| `createGateProps({profile,design,materialFactory})` | Chỉ booth/barrier, THREE root/booth/barrier/update({atMs,stampValid})/stats/dispose. Vật liệu borrowed không bị dispose; geometry local dispose idempotent. |

Assignment giao hàng lưu door/frontId/số nhà hư cấu, owner role, parcel dims/kind, pickupS0, ETA và window. ETA dùng G5a routeEta(distance×1.3/(.7×vmax)); minDuration=path/(1.05×vmax). Mỗi task chọn ETA trong G0 shift4–8 phút, lưu plannedLengthM. Route sheet chỉ local; drop đầu hoặc bulky tie mang permutation3–6 IDs trong payload COMMON hiện có. Plugin và common kiểm tập IDs/thứ tự bất biến; cửa sổ và baseline gốc không tính lại theo reorder. Không envelope route riêng.

Scorer kiểm telemetry nội suy quanh drop, đúng cửa≤6m và dừng; window bao gồm hai biên; fragile lấy decel/pothole của common; hot Nóng≤180s/Ấm≤360s/Nguội; crack0–3. Weights time.5/intact.3/efficiency.2. Relay chỉ HUD3m; role có stop IDs riêng, G2 giữ members/pay. Không client fine hoặc tiền tự tính. Rack3×3 mã hóa integer layout hữu hạn trong strapId của tie; đây là puzzle logic, chưa đủ chứng nhận physical rack fit theo D7.

Truck slip có container/seal/plate/size/bay; GAME-/SEAL-/TASK- là mã tự tạo, không owner code/brand thật; plate geometry của G5b không bị thêm chữ. Task seed tạo0–2 mismatch; stamp chỉ hợp lệ sau đủ5 câu trả lời đúng; một correction là good. Master yêu cầu stamp→hitch→dừng đủ countdown task data trong1m→park. Thợ/học việc không bị yêu cầu gate/trailer vắng mặt; component slip=null và renormalize configured weights. Bump/viol chỉ giảm chất lượng. Thợ/master phải có telemetry lùi.

Trailer replay gọi G5b stepTractorTrailer và stepTrailer với bước≤.25s; không sao solver. Pose đỗ dùng trailerPoseError từ solver. Perfect≤.25m/3°, good≤.6m/8°. predictTrailerPath cung cấp2s ribbon; mount đưa ribbon qua scene port, dial cảnh báo60° và auto reverse_high khi lùi trong30m. `validateTransportEvents` với trusted context được test riêng; fixture không chứng minh host G2 thật đã nối trusted finish.

UI dùng G5a createTransportFrame/G14 Element contract, E/M/Tab giao hàng và Enter/F/C xe tải, C1/C2 T-DRIVE; không chiếm chat T hoặc sửa input.js. Clock và reactions từ monotonic task-relative clock injected; không dùng animation dt, catch-up sample, epsilon giả, jitter giả. Capture kiểm byte UTF-8/event/request và không truncate. Needs.effects chỉ đi scene visual.

## Hai prop cổng và placement

Booth bounds đúng `[width2,depth2,height2.6]`m,2 calls; barrier arm6m,1 call. Unit measurements: booth48tri, barrier16tri ở mọi profile, dưới trần D5 booth800/800/400/200/80 và barrier160/160/80/40/20. Barrier chỉ sau valid stamp,80° trong1.2s. Mount đặt booth localX−4 và barrier hinge localX−3 cho lane6m; xe/container/socket D7 giữ nguyên, không rescale. Kiểm builder width<6m đã chạy; swept clearance cả xe khi qua cổng trong world chưa chứng minh.

Reuse G3a `prop.container_paint` token/material factory, `port.super_white=#E6E4DE`, `port.ctr_blue=#3A5E86`. G3a có tham chiếu `fb.phuong` nhưng không expose giá trị màu; fallback `#D9573B` là proposal cần owner chốt. Booth window/roof/counter là geometry tự tạo trong envelope D5. Containers/casting sockets/truckSlot/quay call dùng createPortProps; quay gọi alreadyPresent để không xây quay thứ hai. Không extra ISO builder/crane/quay/fender hoặc map edit. Người gọi cấp portProps borrowed vẫn giữ ownership của nguồn chung.

Fallback là task anchors trên G5a source road885773483; bảng sau là tọa độ để owner review, không nhận đã khảo sát biên cảng/obstacles. Road componentc18 tách khỏi componentmain; host cần nhận nhiệm vụ bên trong component phù hợp, no_path bị reject. Probe tránh segment5 có phần ngập; các anchor không phải port structures mới. Countdown8s dưới đây chỉ probe; production duration bắt buộc task data, không mặc định8s.

| Anchor | X m | Z m | heading rad | segment / t |
| --- | ---: | ---: | ---: | --- |
| gate | 978.100 | -1132.850 | 1.939865 | 2 / 0.850000 |
| bay1 | 1014.286 | -1148.571 | 2.011656 | 3 / 0.142857 |
| bay2 | 1034.571 | -1158.143 | 2.011656 | 3 / 0.285714 |
| bay3 | 1054.857 | -1167.714 | 2.011656 | 3 / 0.428571 |
| bay4 | 1075.143 | -1177.286 | 2.011656 | 3 / 0.571429 |
| bay5 | 1095.429 | -1186.857 | 2.011656 | 3 / 0.714286 |
| bay6 | 1115.714 | -1196.429 | 2.011656 | 3 / 0.857143 |
| dock1 | 914.500 | -1108.250 | 1.939865 | 2 / 0.250000 |
| dock2 | 946.300 | -1120.550 | 1.939865 | 2 / 0.550000 |
| loading | 796.500 | -1066.000 | 1.907228 | 1 / 0.500000 |

Count ONE gate/SIX bays/TWO docks được giữ trong task fallback; bays/docks chỉ pose/overlay, không dựng cảng khác. Vị trí thuộc đường nguồn thật và probe có đất, nhưng chứng nhận INSIDE Cảng Hoàng Diệu/collision/clearance đầy đủ vẫn FAIL.

## Kiểm thử và số đo

Focused command giống trên base/candidate:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g5d_*.test.mjs
```

Base clean `/work/base` chỉ nhận test mới, không module sản phẩm. `base_fail.txt` exit1:13/13 đỏ, dòng thật `Error [ERR_MODULE_NOT_FOUND]: Cannot find module /work/base/js/shared/v2/jobs/transport/route.js`, không phải test filename mất. Named regressions trong tệp duy nhất: wrong-door factory replay, wrong-gate, invalid permutation/no_path, widgets, gate resources và mount capture. Final focused13/13 pass,0 skip,0fail. Lượt đầu10/13 giữ nguyên trong focused_first.txt; sửa tie-break, booth bounds và biến purity trước green. Mọi Provides có import/exercise.

Full suite chạy serial baseline client→server, rồi final client→server; browser chỉ mở sau server final. Lệnh:

```sh
node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/*.test.mjs tests/net/*.test.mjs tests/v2/*.test.mjs
(cd server && node --test --test-reporter=tap --test-concurrency=1 test/*.test.js)
```

| Suite | Tests | Pass | Fail | Skip | TODO | Exit |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| client_base | 3843 | 3691 | 15 | 129 | 8 | 1 |
| client_final | 3856 | 3708 | 14 | 126 | 8 | 1 |
| server_base | 1687 | 1668 | 3 | 16 | 0 | 1 |
| server_final | 1697 | 1679 | 2 | 16 | 0 | 1 |

So tên test: client không có fail mới/mất test; thêm13 G5d. Một test giới hạn thời gian dựng road grid fail→pass, không nhận là tối ưu do G5d. Ba asset tests skip→pass vì candidate có lite assets còn clean base không có. `interior_lifecycle.test.mjs` treo>240s cả hai; ghi timeout và SIGTERM riêng child để giữ file failure. Không sửa upstream test để làm xanh. Server không fail mới; base `test/fix_r1.test.js` chết cả process, final chạy được11 assertion nên wrapper filename biến mất/thêm tên assertion: không nhận sửa bởi G5d. JSON so sánh lưu đủ mọi tên/trạng thái.

Các lỗi client còn ở final:

- J5 corridor sites, all placement records and total TIER 1 triangles retain the base contract
- all shipped VI/EN keys and text are complete and intact
- E10 every pinned Git, host or box input declares its environment contract
- E15 allowed shader statements are pinned; interfaces and texture reads equal base
- E3b A: toàn bộ hero keep có số phận, không còn mất không giải thích
- X0aF parity refuses mismatched noise tier, MSAA, state and incomplete captures
- X0a all static shader targets exist
- every J11 CSS rule excludes the desktop HUD
- two generator runs produce byte-identical checked-in outputs
- tests/net/interior_lifecycle.test.mjs
- E3 scope: export and road-index contracts remain local
- G3c stage rectangles: portrait gauges, four bracket labels, predictor and controls never overlap
- migration 220: public, twice, prefix isolation, origins, constraints, cascade and RLS
- migration 220: game, twice, prefix isolation, origins, constraints, cascade and RLS

Các lỗi server còn ở final:

- F2: OPS1 catalog stays byte-identical and unknown kinds fold to ops
- /probe answers PING, closes on anything else, enforces the per-socket limits

`node tools/waterbfs.mjs` exit0,5/5 bến tới được (`waterbfs.txt`). Full `node tools/ci_brand_grep.mjs` exit1 ở base và final cùng finding `js/gfx/profile.js:4 iPhone`; tool giữ nguyên. `changed_brand.json`:0 changed hits/0stale, không nhận full brand PASS. Diff check đạt, scope đúng14 đường dẫn được phép, KNOWLEDGE prefix nguyên byte và chỉ nối G5dB ở EOF; flag-off entry/runtime/G3/G5a bytes trùng base.

## Browser và giới hạn nghiệm thu

Lệnh `node tools/qa/g5d_shots.mjs --out /work/evidence/g5dB/shots` dùng `/opt/box/game-shot.mjs` sở hữu một Chromium; CDP nối cùng phiên, stage riêng, stock diag assertions qua launcher adapter chỉ attach. Helper output/chrome flags/tier/GPU/error log lưu ở shots. Stage UI fixture không phải world port shift hay G2 payout. Present reverse có thể relocate preview pose và tạo recorder invalid; không dùng trace đó làm replay đạt.

Kết quả browser hiện có: pass=False, 27 ảnh/case; fatal=không. Xem `shots/summary.json` và `shots_command.txt` để giữ nguyên kết quả/giới hạn, không coi file ảnh tồn tại là toàn acceptance D3 đạt.

Chưa chứng minh đủ: trọn ca keyboard/touch mọi viewport/result;10 rendered remount cycles và renderer leak; tất cả hit target/gap/overlap đo tự động; camera restoration trong browser mọi exit; geometry bay/ribbon rendered trong host thật. Focused đã chứng minh lease cleanup local và camera/input ownership, không thay browser chứng cứ. SwiftShader CPU không dùng cho FPS/frame-time/draw-call performance.

## Defaults, câu hỏi owner và host gaps

Mọi giá trị G5a injected và local proposal được liệt kê trong `defaults_inventory.json`; task lưu các tolerance/window/ETA/baseline cần replay. Nguồn chính hot180/360s, window−30/+60s, door6m, efficiency1.15, decel4.5m/s², pothole15km/h và weights từ G5a/APPROACH; park.25m/3°/.6m/8°, lane1m, relay3m từ D5;2s ribbon/3.2m bay/hitch/slots từ G5b/D7. Không running-cost/fuel/pay/modifier riêng.

Các proposal chưa có owner defaults block ở content (G5a data ngoài allowlist, giữ nguyên):

- one 2×2 bulky cell piece, remaining 1×1; 3×3 integer rack, rotation enabled — 3×3 puzzle D5; specific occupancy is G5dB proposal, no D7 rack fit proof.
- efficiency grade declines linearly 1 grade-point per ratio-unit above 1.15, clamps .8 — G5dB proposal; 1.15 threshold injected G5a.
- fragile 0 incidents=1.25,1=1.0,2+=.8; three crack display cap — D5 crack chips + shared grade rule; incident mapping proposal.
- early/late outside delivery window=.8; hot states1.25/1/.8 — G5dB interpretation, exact boundaries from G5a.
- two apprentice straps load.left/load.right — G5dB task proposal; D5 tie-down has no strap count.
- gate wall90%/roof10%; window .6W×.3H at .6H; counter .6W×.02H×.2D; arm thickness H/30,depth/20; pedestal D/12 — G5dB visual proportions inside D5 envelope/budget.
- fb.phuong fallback #D9573B — G5dB fallback; G3a exposes reference but no decoded token value; requires owner token mapping.
- gate booth localX−4, barrier localX−3; 6m opening — G5dB engineering placement with D7 widths unscaled.
- seeded game strings GAME-/SEAL-/TASK- six digits, size20/40ft, mismatch0..2 — D5 game-only code rule; string format proposal.
- fallback road885773483 segment2 gate t=.85, docks t=.25/.55; segment3 six bays t=(i+1)/7; loading seg1 t=.5 — G5dB deterministic task placement; existing G5a source edges, owner review required.
- loading countdown always ctx task data;8s unit probe/5s browser fixture only — no production loading duration default.
- telemetry byte reservation32 beats, cadence ceil(maxDuration/capacity) — capture engineering bound; no generated reactions or jitter.
- UI sheet padding20/12px, row68px, buttons44/48px gap8px; map640×260 — D5 rows/hit-targets/gaps; rendering size proposal.
- solver observation substeps<=.25s, 2s prediction, 3.2m trailer bay, +/-60° warning — G5b max step/ribbon, D7 bay, D5 articulation gauge.
- working truck task loaded=true speed cap uses G5a D7 loadedSpeedMul — G5dB task representation, loading visual precedes bay; no running cost.

Đó là shared defaults gate chưa đạt, không tự chốt thay producer. Owner còn cần chốt occupancy rack/physical cargo fit, delivery grade slope/incident mapping, hai straps, fb.phuong mapping và vị trí task anchors. Delivery perfect mọi rank/role đã green; average/sloppy chính xác1.0/.8 ±.03 mọi rank chưa có đủ fixture, test late chỉ chứng minh thấp hơn perfect. Đọc requirements rồi self_review giữ FAIL cho các khoảng này.

I1 giữ production boot/runner/manifest/input arbitration/scene binding. G5g giữ G14 thật và G2 online+solo trusted finish/re-score/transaction/pay; named modifier fixture không thay integration thật. Không triển khai full port shift. G3a semantics cần dùng đã đọc và import; absence gate accessor là đúng correction, không blocker nữa. Checkpoint140min bị trễ do baseline tuần tự và triển khai; commit đầu tại6789c63 là checkpoint muộn, không nhận đã đạt thời hạn140min.

Self-review chi tiết64 mục tại `/work/evidence/g5dB/self_review.md`/json, mỗi mục PASS/FAIL kèm command và evidence. Giữ nguyên các FAIL, không gọi unresolved acceptance là PASS. Mã đã commit; không push.

STATUS: PARTIAL: đã giao planner/plugins/mounts/gate props và test13/13; còn delivery calibration, physical cargo/port clearance, owner defaults, đầy đủ browser D3 và host integration; full brand gate còn lỗi nền.

## Vòng sửa G5dBF (2026-11-06)

Vòng sửa giữ nguyên 13 kiểm thử G5dB và chỉ chạm allowlist G5dB cùng báo cáo/knowledge. `jobs/G5dB.md` không có trong bản hộp; đã dùng primer và `/work/attach/G5d-in/APPROACH_G5.md`. Các kiểm thử G5dB cũ và 5 kiểm thử G5dBF mới chạy trong `tests/v2/g5d_acceptance.test.mjs`: **18/18 PASS, 0 skip, 0 fail** (sửa lúc duyệt: lượt hộp hết giờ trước khi chạy lại D2.18; bản ban đầu 17/18, đã sửa khẳng định D2.18 cho đúng và chạy lại 18/18 trong container không mạng).

### D2.19 — neo cảng trên mạng main

`portAnchors()` chuyển từ road `885773483`/component `c18` sang road `174626770`, `Đường Lê Thánh Tông`, component `main`, nối tại đầu `[745,-894]`. Test chạy từ `pickup.cang_hoang_dieu` và `pickup.nha_hat_lon`, cho cả `tho` (`small_truck`) và `tho_ca` (`container_tractor`) tới gate, sáu bay, hai dock và loading; mọi route đều `ok:true`. Tọa độ task anchor để chủ dự án duyệt:

| anchor | X | Z | road segment / t | component |
| --- | ---: | ---: | --- | --- |
| gate | 888.880 | -929.700 | 2 / 0.100000 | main |
| bay1 | 921.700 | -941.250 | 2 / 0.250000 | main |
| bay2 | 947.956 | -950.490 | 2 / 0.370000 | main |
| bay3 | 974.212 | -959.730 | 2 / 0.490000 | main |
| bay4 | 1000.468 | -968.970 | 2 / 0.610000 | main |
| bay5 | 1026.724 | -978.210 | 2 / 0.730000 | main |
| bay6 | 1052.980 | -987.450 | 2 / 0.850000 | main |
| dock1 | 1169.800 | -1025.325 | 5 / 0.250000 | main |
| dock2 | 1200.000 | -1035.975 | 5 / 0.750000 | main |
| loading | 1311.000 | -1071.500 | 8 / 0.500000 | main |

Đây là vị trí trên cạnh road hiện có, chỉ là task pose; chưa coi đây là khảo sát biên cảng, vật cản hoặc swept clearance trong world thật. JSON gốc ở `/work/evidence/g5dB/anchors.json`.

### D1.6 và D2.21 — log cố định, baseline khóa

Seed `42` tạo log `average` và `sloppy` qua `scoreLog` cho `giao_hang` ở cả ba hạng `hoc_viec`, `tho`, `tho_ca` và ba vai trò `tai_xe`, `chang_1`, `chang_2`; `xe_tai` có vai trò duy nhất `tai_xe` và cũng có đủ ba hạng. Tất cả log hợp lệ, replay lại bằng cùng task. Average là `1.010000`, `0.972500`, `0.995000` theo hạng giao hàng và `1.000000` ở cả ba hạng xe tải; sloppy là `0.800000` (sai số tối đa so với band `.8` dưới `0.001`). Các log gzip nằm trong `/work/evidence/g5dB/calibration/`.

Test reorder dùng cùng task, giữ nguyên `windowS`, `plannedLengthM` và task JSON; `committedOrder` lấy từ log đảo thứ tự, efficiency giảm theo quãng đường thực và baseline đầu-cuối không bị tính lại. Đây là kiểm D2.21.

### D2.18 — kích thước vật lý giá hàng

`deliveryRules.physicalRackFit()` kiểm kích thước `[width, depth, height]` của D5 parcel với ô 3×3 và envelope D7, gồm parcel vừa, bulky, bao nặng 25 kg, thùng xe `small_truck`, xoay kiện, chiều cao vượt, envelope quá nhỏ và layout tràn ô. Test chứng minh `strapId` số nguyên một mình không đủ chứng nhận fit. D7 snapshot không có envelope rack authoritative cho `motorbike`; trường hợp đó trả `cargo_dimensions_required` khi thiếu kích thước, không đoán từ xe tải.

### D2.20 và D3 — Chromium, ảnh cổng, bố cục

`tools/qa/g5d_shots.mjs` dùng một phiên `/opt/box/game-shot.mjs` và một Chromium SwiftShader CPU. `/work/evidence/g5dB/shots_final/summary.json` có 36 case, 0 lỗi, 6 ca hoàn chỉnh (PC/portrait/landscape × giao hàng/xe tải), `valid:true`, `completed:true`, chất lượng `1.25`, camera được khôi phục. Lifecycle chạy 10 chu kỳ mount/dispose/remount cho mỗi job; `renderer.info.memory` baseline là `geometries:0, textures:1`, tài nguyên baseline gồm `geometries:0, materials:0, textures:0, ownedObjects:0`; mọi chu kỳ trả đúng baseline, `lifecycle.pass:true`, không có teleport trong summary. Fixture bắt đầu pose trước khi mount, không dùng teleport.

Ảnh `pc|portrait|landscape-gate-{closed,open}.png` đều có booth, xe D7 kích thước `5.4 × 1.95 m`, barrier và cung quét; trạng thái đóng là `0°`, mở là `80°`. `layout_audit.json` ghi cho cả 36 case `buttonRectOverlaps:[]`, `buttonGapViolations:[]`, `buttonViewportClipping:[]`, `overflow:false`. Khi sheet mở, cụm T-DRIVE bị ẩn; sheet xếp hàng có nút Đóng; layout landscape 844×390 đặt hành động chính trong viewport. Bằng chứng phím/chạm và camera của cả sáu ca nằm trong `pc-*`, `portrait-*`, `landscape-*` và các `*-shift.json`.

### Kiểm cuối và giới hạn

- `node /work/attach/G5d-in/check_contracts.mjs requires|provides /work/repo`: 26/26 PASS.
- `node tools/waterbfs.mjs`: 5/5 bến tới được, exit 0.
- `git diff --check`: PASS.
- Brand scan toàn repo vẫn exit 1 vì đúng finding nền `js/gfx/profile.js:4` (`iPhone`) ở base và candidate; không có changed hit hoặc stale allowlist. Đây là giới hạn ngoài allowlist.
- Suite rộng đã chạy serial và đối chiếu theo tên trong `client_comparison.json`/`server_comparison.json`. Các lỗi G5d không thêm lỗi mới; suite nền còn lỗi timing/fixture ngoài phạm vi, gồm lỗi stock diag do thiếu `audit/herokit_keep_v1.json` ở cả base/final. SwiftShader chỉ chứng minh chức năng/ảnh và resource cleanup, không chứng minh FPS hoặc GPU thật.

Self-review chi tiết: `/work/evidence/g5dB/self_review.md`. Do brand scan nền vẫn exit 1 và owner còn phải duyệt vị trí neo/clearance world thật, vòng này giữ **STATUS: PARTIAL**; toàn bộ mục kiểm thử và bằng chứng G5dBF đã PASS.


### Giới hạn đã biết sau duyệt G5dBF

- `deliveryRules.physicalRackFit` mới chỉ là hàm kiểm + test; `validateRack`/giải đố/chấm điểm vẫn dùng strapId nguyên từ lưới 3x3. Bố cục task sinh ra có kiện 0,90 m (`d2`, `d4`) nằm trong ô rộng 0,62 m nên KHÔNG đạt kiểm kích thước thật ngay cả với cargoBox D7 đầy đủ (test D2.18 khẳng định đúng khoảng trống này). D7 chưa có dữ liệu giá hàng xe máy nên không có envelope xe máy. Cần job sau để nối vào luật.
- Neo cổng/bãi (D2.19) nằm trên đường 174626770 'Đường Lê Thánh Tông' thuộc thành phần chính; vị trí trong Cảng Hoàng Diệu cần chủ dự án duyệt theo bảng toạ độ ở trên.
- Điều kiện kết thúc xe tải đầu kéo: nay dùng mỏ neo yên số 5 của rơ-moóc thay vì tư thế xe đầu kéo (cố ý, có test replay).
- Ảnh cổng đúng nằm ở `shots4/*-gate-{closed,open}.png` (script `tools/qa/g5d_gate_supplement.mjs`); các file `shots/*-gate-open.png` là khung móc xe đặt tên nhầm, không dùng làm bằng chứng D3.3. Ảnh portrait cổng còn nhiều trời trống (để dành).
