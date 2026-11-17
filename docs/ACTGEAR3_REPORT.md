# ACTGEAR3 — Quầy tạm Chợ Sắt và B2 chín sạp nội đô

Ngày 17/11/2026. Nhánh `mac/ACTGEAR3`; base duy nhất `aaf1e4182d3a1972cdac279ffc6feb238c4797bf`. Commit mã chính: `db786d7b2` — “Dựng quầy tạm Chợ Sắt và khối B2 cho chín sạp đồ câu”; commit fixture/capture cuối: `b6451a1f8` — “Đồng bộ fixture điểm mua mới và chốt ảnh duyệt B2”; commit kiểm kê/pin LM: `fa01a5dad` — “Bổ sung kiểm kê vật liệu và pin import cho quầy tạm”; snapshot nguồn Sổ cập nhật trong `b02eb9b4e`.

## Kết quả

Quầy tạm được đăng ký LM mặc định, bên cổng công trường Chợ Sắt. Điểm mua thật, Chỉ đường, đến nơi/mở cửa hàng và xác nhận mua phía solo/server dùng MARKET mới `(-1110; 277,25)`, bán kính 4 m. Điểm vô hình cũ `(-1056; 210)` không còn mua được đồ. Phím E mở được cửa hàng ngay trước quầy trong phiên mặc định trên điện thoại. Bán cá giữ bán kính 60 m hiện hữu, tâm chuyển theo MARKET mới.

S1–S9 dùng kit B2 chung với kiosk: mái sọc xanh/kem, khung gỗ, mặt quầy và giá treo. Mỗi sạp 2,4 × 1,6 × 2,4 m; tâm và hướng B1 giữ nguyên, sai lệch 0,00 m (giới hạn đặc tả ±0,5 m). `GEAR_STALLS_LIVE=false` giữ nguyên; chín sạp chỉ có trong chế độ xem trước localhost hiện hữu.

## Vị trí, cổng và lối đi

Đã đối chiếu các tệp MAC_ATTACH: đặc tả ACTGEAR1, DESIGN, XEM_TRUOC, B1_mat_bang.jpg và B3_cho_sat_T3.jpg. Khảo sát geometry thật của base: `lm_market` có hàng rào liên tục, chưa có lỗ cổng. Vỉa phía đông Nguyễn Thái Học quá hẹp. Chọn khoảng sân vỉa phía nam, đường Quang Trung; mép rào khảo sát từ `(-1122,4304; 274,5396)` tới `(-1089,4839; 274,8658)` (`E/survey.json`).

Kiosk có tâm `(-1110; 275,8)`, hướng +Z ra phố, 3 × 2 × 2,6 m. Footprint đặc là hình chữ nhật x∈[-1111,5; -1108,5], z∈[274,8; 276,8]. Cổng thi công đóng rộng 5 m, tâm `(-1103; 274,93)`, được thể hiện trên hàng rào sẵn có; không khoét lối vào công trường. Kiosk cách cạnh hành lang cổng 3 m; từ mép footprint tới bó vỉa tối thiểu 3,07 m, vượt yêu cầu lối đi 1,5 m. Chín mẫu trên lối trước cổng đều `isFree=true`; năm mẫu bên trong quầy đều được bộ giải va chạm thật đẩy ra ngoài.

Cần câu, diều và ba cụm cầu được dựng bằng geometry thủ tục. T0/T1 của kiosk chỉ một hộp và biển; cổng là khối riêng. Biển “Đồ câu · Diều · Cầu” và “QUẦY TẠM · CHỢ SẮT” lấy từ JSON qua `contentTable → contentText → drawUiText`; không thương hiệu. Biển và dải mái dùng vật liệu đêm theo `facadeMats` hiện hữu.

## B2 và khoảng hở S1–S9

Tọa độ mét, góc radian. Số đo góc footprint tới nước/bó vỉa và envelope đồ vật từ bộ khảo sát Node thật; collider trong game được kiểm độc lập (`E/massing-clearance.json`, `E/runtime-clearance.json`). Nền thưa tại S3/S4/S7 là dữ liệu đô thị hiện hữu; giữ đúng B1.

| Sạp | Tâm (x; z) | Hướng | Nước (m) | Bó vỉa (m) | Lối path (m) | Envelope đồ vật (m) |
|---|---|---:|---:|---:|---:|---:|
| S1 | -614; -14 | 0,1544 | 2,72 | 4,01 | 96,11 | 1,52 |
| S2 | 30; 95 | 1,8744 | ≥40 | 14,01 | 106,70 | 12,06 |
| S3 | 982,5; -1217,5 | -2,7808 | 16,21 | 231,57 | 5,49 | 224,20 |
| S4 | -1081,3; -1134,9 | -1,8285 | 5,32 | 239,03 | 22,23 | 236,48 |
| S5 | 1532,3; -102,2 | -1,8158 | 11,09 | 4,70 | 49,94 | 2,27 |
| S6 | 223,4; 1259 | -0,0997 | 8,43 | 37,99 | 14,85 | 35,16 |
| S7 | -98; -1554 | 1,5765 | ≥40 | 23,93 | 296,53 | 21,39 |
| S8 | 678; -528 | -1,6735 | ≥40 | 10,07 | 107,60 | 8,39 |
| S9 | -1304,3; -440,2 | -1,5467 | 9,14 | 7,02 | 9,86 | 4,37 |

Collider game gần nhất cách footprint ít nhất 1,94 m (S2); S1 là 2,65 m. Không có collider trong bán kính khảo sát 12 m ở S3/S4/S7. Kiểm toàn bộ đường/path và envelope trees/benches/props; không dời tâm để né kiểm.

## Ngân sách đo và ghim

`E/lm-budgets.json`, `E/logs/lm-budgets.log`, `tests/actgear3.test.mjs`, A11/NX142 và ledger NHAKEN2G đo builder thật, không tăng trần toàn cục.

| Hạng mục | T3 | T1 | Draw call |
|---|---:|---:|---:|
| Kiosk + cổng thực đo | 506 | 52 | 4 |
| Registry hard pin | 532 | 55 | 4 |
| THPT Ngô Quyền hiện hữu | 19390 | 8740 | 6 |
| Trần campus | 25000 | 9000 | 6 |
| Tổng LM tất cả opt-in | 318565 | 140639 | theo từng module |
| LM + flame đã cài qua hook | 319621 | 141201 | — |
| Trần LM không đổi | 340000 | 142000 | — |

Kiosk T2 bằng T3 và T0 bằng T1, được kiểm riêng ở đủ bốn tier. T1 còn 799 tam giác sau flame; HVT tiếp tục tính riêng theo hợp đồng hiện hữu. Chín sạp preview vẫn dùng ba batch instanced; các gate geometry/dispose ACTGEAR1/FU đạt, không thêm đèn động cho từng sạp.

## Kiểm thử và đối chứng base

- `tests/actgear3.test.mjs`: 5/5 đạt bằng `node --test tests/actgear3.test.mjs` và bằng `node --import ./tests/net/register.mjs --test tests/actgear3.test.mjs`. Câu đầu tự nạp register; import repo động sau đó. Kiểm MARKET/radius/E, route/arrival thật, B1/B2, khoảng hở/footprint và builder cả bốn tier/ngân sách/UiText/đèn đêm.
- Cùng byte test (SHA-256 `47bc79080ddd4e12639e22d55109e772647a03bb68a61580a0db50e7334b5dca`) chạy trong `E/base`, checkout detached đúng base đã ghim: đỏ 5/5 ở cả plain và preload. Lỗi là assertion hành vi/geometry mới chưa tồn tại, không phải lỗi import/syntax. Log `E/logs/base-red-{plain,preload}.tap`.
- Fixture MARKET cũ: base đạt 12/12 server và 17/17 dữ liệu; candidate trước cập nhật fixture đỏ 5 ca server (`market_required`) và 1 ca MARKET pin. Chỉ chuyển điểm đứng/giá trị pin: sau sửa đạt 12/12 server, 22/22 UI/dữ liệu; DS còn đạt 17/17 với preload. Log `market-fixtures-*.tap`.
- Guard M2L5: base 6/6; candidate trước sửa 5/6, đỏ đúng hash registry có kiosk mới. Pin registry/index và ba danh sách active được cập nhật riêng cho kiosk; không đổi kiểm Bến Nghiêng off, ngân sách, mutation drift hoặc các landmark khác. Sau cập nhật: plain M2L5 6/6; preload M2L5 + replay CIFIX109 10/10. Log `m2l5-*.tap`.
- Bộ gate mục tiêu: 80/80 đạt (`E/logs/targeted-final.tap`), gồm ACTGEAR3, ACTGEAR1/catalogue/shops/FU, A11, NX142 và NHAKEN2G.
- Kiểm kê XB9: base 2/2, candidate ban đầu 1/2 do thiếu module trong catalogue; thêm đúng ba hàng metadata cho kiosk, chạy lại đạt 2/2 (`E/logs/xb9-kiosk-final.tap`).
- Pin đồ thị import: base LTSTADa 6/6, candidate cũ 5/6; pin byte cũ làm hai import LM rơi về unknown. Đối chiếu AST với base xác nhận mọi biểu thức import động giữ nguyên; thêm đúng đích kiosk, cập nhật hai SHA. Graph cuối 0 unknown/0 missing, đủ bốn finite exception, off isolation giữ nguyên. Guard Nhà Kèn: base 14/14, candidate cũ 13/14 do hàng/import kiosk mới; chỉ loại đúng phần thêm trước kiểm byte upstream. Sau sửa, LTSTADa + Nhà Kèn + I1c + RGCLEAN3aFU đạt 28/28 cả plain và preload (`E/logs/finite-kiosk-final-*.tap`).
- Snapshot Sổ: `CIFIX55` base 1/1, candidate trước sửa 0/1 do SHA `js/shared/life2.js` cũ; cập nhật đúng một repoAnchor trong `content/v2/so16/art.json:7381`, sau sửa 1/1 ở plain và preload (`E/logs/so-provenance-*.tap`).
- ESM syntax: 22 tệp JS/mjs thay đổi đều qua `node --input-type=module --check < file`; capture kiểm lại sau góc ảnh cuối. `git diff --check` đạt.
- UiText/releaseText/checkContent: không lỗi trong các nguồn và JSON mới/thay đổi; brand-grep 0 hits, 77 allowed, 0 stale. `waterbfs` 5/5 vị trí reachable. Log trong `E/logs/`.

### Selector bắt buộc

Lệnh có timeout 10800 giây:

```sh
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base aaf1e4182d3a1972cdac279ffc6feb238c4797bf --run
```

```text
TEST_SELECT pass=9711 fail=56 files=895 ms=5216773 skip=28
```

Lượt chính kết thúc mã 1 vì 56 ca kiểm thử đỏ ban đầu, thuộc 35 tệp. Đối chiếu cuối: 29 tệp base/env; một tệp NX265 transient đã chạy lại toàn bộ xanh; NX140 có hai lỗi trùng base và một ca transient chạy lại xanh; bốn tệp pin/catalogue/provenance của candidate đã sửa và chạy lại xanh. Không còn lỗi candidate chưa xử lý. Không gọi dòng selector ban đầu là toàn xanh.

Chọn ban đầu 896/1980 tệp, `full=no`; trừ một Darwin quarantine còn 895 tệp chạy. Sau fixture và catalogue/pin cuối chọn 909/1980, `full=false`; 13 tệp bổ sung được chạy theo cùng group plan của primer: `TEST_SELECT pass=132 fail=0 files=13 ms=32465` (`E/logs/selector-delta.log`). Diff selection sau pin import không thêm tệp. Snapshot Sổ thêm 14 tệp được chọn, tổng 923/1980, `full=false`; kết quả lượt bổ sung: `TEST_SELECT pass=186 fail=0 files=14 ms=10013` (`E/logs/selector-delta-snapshot.log`). Sau khi stage báo cáo, selector chốt 27 tệp thay đổi, chọn 923/1980, `full=no`; không thêm test so với hợp của lượt chính và hai lượt bổ sung. Đối chiếu ở `E/selection-final.json`. Hợp phạm vi cuối: 922 tệp đã chạy + một Darwin quarantine, 0 tệp thiếu; `E/selection-coverage.json` nối từng tệp đỏ với bằng chứng và lượt chạy lại. `skip=28` là số subtest skip của lượt chính, tách biệt với Darwin quarantine trước khi chạy.

Không chạy full suite. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs`: base/env do `/proc` không có trên macOS; laptop CI chạy lại Linux. Chờ suất `TEST_SELECT_WAIT_QUEUED` là bình thường theo quy tắc host.

Các đỏ được phân loại bằng đúng pinned base trên Mac; log thô và chữ ký so sánh trong `E/selector-base-classification.json`:

| Tệp đỏ | Phân loại và đối chứng |
|---|---|
| `tests/a10_lm_night.test.mjs` | base/env: cùng actual/expected hash roseWindow/spire; log `selector-reds-1-{candidate,base}.tap`. |
| `tests/act_style_b_hobby.test.mjs` | base/env: cùng assertion CSS hex/token trên CSS không đổi; cùng batch 1. |
| `tests/e10_hermetic_census.test.mjs` | base/env: các tệp ACTGEAR2 sẵn có thiếu khai báo pinned Git trong census; cùng failure block batch 2. |
| `tests/entry1_release.test.mjs` | base/env: cùng chênh manifest authentication có trước job; cùng batch 2. |
| `tests/gfx_xb5bsl_slices.test.mjs` | base/env: tape 206449 byte cùng hash actual `c665cb47…`, expected `8344fb6…`; batch 3. |
| `tests/gfx_xb2c_health_world_t1.test.mjs` | base/env: cùng 404 duy nhất không optional ở `/assets_lite/horizon/land.png`; các phase/page/resource không lỗi. |
| `tests/gfx_xb2c_health_world_t3.test.mjs` | base/env: cùng 404 `/assets/horizon/land.png`; cùng trạng thái các phase. |
| `tests/nx86_mackit_negative_fixture.test.mjs` | base/env: 2/6 ở cả hai; bốn traceback Python cùng `prctl: symbol not found`, dừng trước spawn. Loại riêng Node event-delivery stack khi so lý do. Batch 5. |
| `tests/world1_ridge_dragons.test.mjs` | base/env: cùng hash Chùa Dư Hàng actual `170ccab5…`, expected `c9644952…`; failure block batch 6 trùng sau chuẩn hóa path/thời gian. |
| `tests/v2/i1e_activation.test.mjs` | base/env: cùng ENOENT `scandir /proc` ở bộ thu tiến trình Linux, failure block batch 7 trùng sau chuẩn hóa path/thời gian. |
| `tests/v2/nx07_migration_scope.test.mjs` | base/env: hai ca NX75 supervisor cùng từ chối `unsupported platform: darwin`, cần Linux `/proc`/prctl; batch 8 trùng. |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | base/env: bốn failure block giống base, do supervisor Linux từ chối host; batch 9. |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | base/env: tám ca cùng thiếu `/opt/box/game-shot.mjs`; batch 9 giống base sau chuẩn hóa riêng timestamp và ID thư mục fixture. |
| `tests/pages/build_pages.test.mjs` | base/env: cùng ba finding `js/nq/vase/overlay.js:52:20,54:41,55:41` đã có trên base; failure block batch 10 trùng hoàn toàn sau chuẩn hóa. |
| `tests/pages/glb_parts.test.mjs` | base/env: cùng ba finding `js/nq/vase/overlay.js:52:20,54:41,55:41` đã có trên base; failure block batch 10 trùng hoàn toàn sau chuẩn hóa. |
| `tests/pages/cifix111_rgclean3c_integration.test.mjs` | base/env: cùng ba finding `js/nq/vase/overlay.js:52:20,54:41,55:41` đã có trên base; failure block batch 10 trùng hoàn toàn sau chuẩn hóa. |
| `tests/pages/rgclean3b_slice.test.mjs` | base/env: cùng ba finding `js/nq/vase/overlay.js:52:20,54:41,55:41` đã có trên base; failure block batch 10 trùng hoàn toàn sau chuẩn hóa. |
| `tests/pages/rgclean3c_slice.test.mjs` | base/env: cùng ba finding `js/nq/vase/overlay.js:52:20,54:41,55:41` đã có trên base; failure block batch 10 trùng hoàn toàn sau chuẩn hóa. |
| `tests/pages/rgclean3d_slice.test.mjs` | base/env: cùng ba finding `js/nq/vase/overlay.js:52:20,54:41,55:41` đã có trên base; failure block batch 10 trùng hoàn toàn sau chuẩn hóa. |
| `tests/pages/rgclean3e_slice.test.mjs` | base/env: cùng ba finding `js/nq/vase/overlay.js:52:20,54:41,55:41` đã có trên base; failure block batch 10 trùng hoàn toàn sau chuẩn hóa. |
| `tests/pages/rgclean3n_slice.test.mjs` | base/env: cả hai site phocang/haiphong3d có cùng row NQ vase cũ; batch 11 trùng. |
| `tests/nq/nq13_integration.test.mjs` | base/env: cùng ba finding NQ vase, batch 12 trùng. |
| `tests/nq/nqclass2.test.mjs` | base/env: cùng ba finding NQ vase ở plan ảnh; batch 13 trùng. |
| `tests/nq/nqdanhnhan1.test.mjs` | base/env: cùng ba finding NQ vase ở plan chân dung; batch 13 trùng. |
| `tests/nq/nqtt1_timeline.test.mjs` | base/env: cùng assertion dispose: head còn 1 child thay vì 0; batch 13 trùng. |
| `tests/nq/nqtt2_vase.test.mjs` | base/env: cùng ba finding chữ NQ vase; batch 13 trùng. |
| `tests/nq/nqtt3_classphoto.test.mjs` | base/env: cùng ba assertion dock/countdown/NPC staging; batch 13 trùng. |
| `tests/qa/nx265_d13_evidence.test.mjs` | transient/rerun-green: child bị `spawnSync ETIMEDOUT` ở giới hạn 20.000 ms trong selector; chạy lại toàn tệp 64/64 trên candidate và 64/64 trên base, gồm subtest reversed quantiles. Không gọi lỗi này là base/env trùng. |
| `server/test/i1a_economy.test.js` | base/env: cùng ENOENT `mkdtemp /work/i1a-restart-XXXXXX`; batch 15 trùng. |
| `server/test/i1e_internal.test.js` | base/env: cùng ENOENT `/proc/self/task/<SELF_PID>/children`, dừng trước startup fixture; batch 16 trùng sau chuẩn hóa PID riêng. |
| `server/test/nx140_gateway_seq_fuzz.test.js` | Hai lỗi base/env trùng: `minimizedReplay.verified=false` ở ca async và `child-rss-ceiling / resource-baseline` ở ca seeded. Cả candidate/base chạy lại 1/3; ca synchronous đỏ trong selector nhưng xanh trên cả hai khi chạy lại, phân loại riêng transient/rerun-green. Batch 17; `E/nx140-base-comparison.json`. |

Nhóm pages có cùng ba lỗi UiText của NQ vase ở base, không thuộc nguồn kiosk. Ca login dùng `stub_wrangler`/dry-run; build bị ba finding đó từ chối nên trả 1 thay vì 2, giống base. Không truy cập tài khoản hoặc phát hành. Không sửa các checker hay nguồn NQ.

Hai health browser được chạy headless đúng selector, rồi chạy base dưới gpulock; so tập đường dẫn/status/thông báo lỗi thật, không so thời gian/cổng/số request lặp. `E/world-health-base-comparison.json` lưu đầy đủ phần lý do chuẩn hóa. Các bài browser có sẵn khác cũng được chạy khi selector chọn; chúng không thay thế chứng nhận GPU Metal của gói owner.

Bài I1e cũ báo lỗi rồi để fixture nền sống. Sau khi giữ lỗi của selector và hai lượt đối chứng, chỉ gửi SIGTERM tới sáu PID cụ thể trong ba cây exec của phiên này; trước từng signal kiểm lại start time, quan hệ cha–con tới exec gốc và cwd bên trong worktree. Tất cả đã thoát; không signal tiến trình job khác, không đổi test/harness. Bằng chứng `E/i1e-owned-fixture-cleanup.json`.

NX265 là timeout nhất thời trong lượt selector, không phải assertion quantile sai: cả candidate/base chạy lại nguyên tệp đều 64/64, ba nguồn test/probe/report trùng byte với base. Không tăng timeout hay sửa test; log `selector-reds-14-{candidate,base}.tap`.

NX140: hai failure block còn đỏ giống base sau chuẩn hóa path/thời gian và chỉ ID thư mục evidence tạm riêng; giữ nguyên mọi giá trị lỗi, runtime và child status. Hai nguồn test/helper trùng byte base. Ca synchronous chạy lại xanh ở cả hai; không gọi cả tệp là xanh hoặc mọi lỗi của tệp là base/env. Không sửa giới hạn hay nguồn NX140.

Các đỏ thuộc candidate đã sửa và có lượt chạy lại xanh: XB9 mapping, LTSTADa finite imports, protected-byte Nhà Kèn và CIFIX55 Sổ provenance. Không nới assertion tính năng khác. Danh sách 35 tệp đỏ cuối khớp hoàn toàn hồ sơ phân loại; không có tệp đỏ chưa đối chứng.


## Gói owner và GPU

Capture bằng `timeout 2400s env TMPDIR="$PWD/E/tmp" node tools/qa/gpulock.mjs run -- node tools/qa/actgear3_capture.mjs E/owner`. Chromium headless thật, renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`; seed 314159, mắt 1,7 m, T3 desktop 1280×720 và T1 phone 390×844 DPR3. Server loopback dùng cổng ephemeral, tài nguyên ghim sẵn; 0 request ngoài, 0 lỗi console/HTTP, 17 frame game, 20 JPEG tổng cộng (`frames.json`, `E/visual-self-check.json`). Chữ chú thích tiếng Việt bằng HTML/canvas; không SVG text.

- `owner/B2_9_sap.jpg`: 3×3 ảnh mắt phố T3 ngày S1–S9, thêm T3 đêm và điện thoại T1.
- `owner/B1_B2_chong_mat_bang.jpg`: chín bản đồ riêng, tâm B1, mái B2 và mũi tên hướng, mỗi ô rộng 30 m.
- `owner/B2_quay_tam_khoi.jpg`: cùng geometry thật với vật liệu phẳng để đọc khối.
- `owner/B3_quay_tam_{ngay,dem,cong,dien_thoai,mua_hang}.jpg`, `owner/B3_bien_can_canh.jpg`: ngày/đêm/cổng/phone/shop và biển cận cảnh. Ảnh cận biển đặt người chơi sang bên để đọc trọn hai dòng; ảnh phố giữ người để so tỷ lệ.
- `owner/tom_tat.txt`: 7 dòng tiếng Việt, có câu hỏi B3 về màu/mái/quầy/biển và chi tiết riêng cho chín sạp. Việc duyệt chi tiết B3 tiếp theo không bật cờ S1–S9 trong job này.

Bản bàn giao ở `/Users/macstudio/hp-world-work/jobs-out/ACTGEAR3/`; bản evidence làm việc ở `E/`. Không commit E.

## Test oracles updated

Căn cứ: quyết định owner 17/11 08:04 “Duyệt hết”, ACTGEAR3 A yêu cầu kiosk LIVE mặc định và chuyển MARKET; ACTGEAR3 C yêu cầu tests/pin ngân sách. Chỉ cập nhật các pin trực tiếp xung đột với thay đổi bắt buộc; giữ các assertion khác.

| Tệp:dòng (bản cuối) | Trước → sau | Lý do |
|---|---|---|
| `tests/actgear1.test.mjs:16` | SHA MARKET `543fc8c9…` → `f6ef89d3…` | MARKET chuyển điểm/radius; GEAR/FISH/KITE_FIELDS giữ nguyên hash. |
| `tests/a11_lm_budget.test.mjs:17` | danh sách LM chưa có kiosk → thêm `gear_kiosk` | Builder LIVE bắt buộc được audit. |
| `tests/a11_lm_budget.test.mjs:19` | centroid site chỉ hoanbien/cvhkhu → thêm kiosk | Footprint mới dùng fallback site hiện hữu. |
| `tests/lm/nx142_wave3_register.test.mjs:237` | registry chưa có kiosk → thêm kiosk | Đăng ký mặc định theo A. |
| `tests/lm/nx142_wave3_register.test.mjs:244` | active default chưa có kiosk → thêm kiosk | Giữ nguyên năm opt-in NX142 và mọi cờ. |
| `tests/nx142_lm_budget.test.mjs:100` | chưa có pin kiosk → đo chính xác 506/52 tris, 4 calls, cap 532/55 | Phân bổ mới theo A/C. (Đã thay bằng 616/88 + cap 650/92 sau đợt chỉnh mỹ thuật của review.) |
| `tests/nx142_lm_budget.test.mjs:126` | subtotal cũ → trừ riêng kiosk trước đối chiếu | Giữ nguyên subtotal upstream. |
| `tests/nx142_lm_budget.test.mjs:127` | tổng cũ → cộng chính xác kiosk | Giữ trần LM và phần flame. |
| `tests/lm/nhaken2g_caps.test.mjs:25` | tổng 319115/141149 → 319621/141201 | Cộng đúng 506/52, vẫn dưới cap cũ. |
| `tests/ds/life2.test.mjs:50` | MARKET (-1056; 210), chưa có radius → (-1110; 277,25), r=4 | A bắt buộc điểm mua mới; giữ kiểm đối tượng chính xác. |
| `server/test/life2.test.js:11` | tọa độ đứng mua cũ → `{...MARKET,age:0,mode:0}` | Fixture mua tại quầy mới; assertion replay/ledger giữ nguyên. |
| `server/test/life2.test.js:26` | tọa độ đứng bán cũ → `{...MARKET,age:0,mode:0}` | Tâm bán cá theo MARKET mới. |
| `server/test/life2.test.js:38` | account a ở điểm cũ → MARKET | Giữ assertion diều chia sẻ/stamp riêng. |
| `server/test/life2.test.js:53` | vị trí mua diều cũ → MARKET | Giữ assertion gió/đêm/mưa. |
| `server/test/life2_http.test.js:47` | `place(A,-1056,210)` → `place(A,MARKET.x,MARKET.z)` | Giữ HTTP 200 khi mua đúng quầy. |
| `server/test/life2_http.test.js:56` | `place(B,-1056,210)` → `place(B,MARKET.x,MARKET.z)` | Giữ HTTP 409 insufficient_funds và mua mồi sau nạp tiền. |
| `server/test/jobs4_service_flag.test.js:95` | vị trí bán cũ → MARKET | Giữ kiểm cap bán cá thật qua cờ service. |
| `tests/lm/m2l5_ben_nghieng.test.mjs:15` | SHA registry `c571ef62…` → `c435d620…` | Diff chỉ thêm hàng module/cap kiosk theo A/C. |
| `tests/lm/m2l5_ben_nghieng.test.mjs:16` | SHA index `8867e913…` → `6b15df7d…` | Diff chỉ thêm import/target footprint kiosk. |
| `tests/lm/m2l5_ben_nghieng.test.mjs:18` | ba danh sách default/all/dummy chưa có kiosk → thêm `gear_kiosk` đúng thứ tự | Giữ Bến Nghiêng off và exhibition dummy đúng vị trí. |
| `tests/nhaken2_integration.test.mjs:38` | danh sách bỏ hàng LM mới chưa có kiosk → thêm `gear_kiosk` | Cho hàng/cap kiosk bắt buộc tồn tại, kiểm byte mọi dòng upstream còn nguyên. |
| `tests/nhaken2_integration.test.mjs:42` | chưa bỏ import/target kiosk → bỏ chính xác import `GEAR_KIOSK, gearFootprint` và target `gear_kiosk` | Giữ kiểm hook/identity/legacy/mutation Nhà Kèn và mọi nguồn khác. |
| `tools/qa/i1_offgraph.mjs:33` | SHA index `8867e913…` → `6b15df7d…` | Pin nguồn đã review AST, không đổi parser/guard/unknown. |
| `tools/qa/i1_offgraph.mjs:34` | SHA registry `c571ef62…` → `c435d620…` | Cùng inventory kiosk mới theo A/C. |
| `tools/qa/i1_offgraph.mjs:38` | đích hữu hạn LM chưa có kiosk → thêm `js/lm/gear_kiosk.js` | Khớp chính xác LM_MODULES; mọi đích cũ giữ nguyên. |

## Ngoài WRITE_SET (cần thiết)

- `server/test/{life2,life2_http,jobs4_service_flag}.test.js`: các fixture trực tiếp ghim điểm mua/bán cũ; dùng ngoại lệ “Test oracles outside WRITE_SET” của orchestrator 14/11, căn cứ A/C và owner 17/11. Chỉ dùng MARKET mới, không đổi assertion tính năng khác.
- `content/v2/so16/art.json:7381`: một SHA repoAnchor của `js/shared/life2.js` đổi từ `637ea2b8…` sang `c4305610…`, phản ánh MARKET/radius mới; mọi hàng nội dung/provenance khác giữ nguyên.
- `content/gfx/lm_materials.json:5,179,180`: ba hàng metadata module/bucket cho kiosk mới; gate XB9 bắt buộc mọi builder được kiểm kê. Body thủ tục giữ màu vertex, copy giữ biển gốc; không đổi shader hoặc catalogue landmark khác.
- `content/v2/ui/gear_kiosk.json`: copy biển generic, cần JSON/UiText theo TEXT_RULE; manifest đã bao phủ `content/v2/**/*.json` nên không sửa công cụ text/build.
- `js/life2.js`: cho quầy MARKET mặc định xuất hiện trong tương tác E/touch; trước đây chỉ vòng preview sạp có prompt. Giữ quy tắc preview solo và dùng radius chung.
- `js/shared/life2.js:77` nằm ngoài phạm vi hẹp “MARKET only”: bỏ radius 60 ghi đè trong `gearShops` để `atGearShop`, server và nav/arrival thực sự nhận radius 4 m mới. Đây là consumer bắt buộc trong A.

## Incidental

Tổng bốn dòng dữ liệu ngoài WRITE_SET: ba dòng kiểm kê `content/gfx/lm_materials.json` phát sinh vì module/bucket mới và một dòng SHA snapshot Sổ `content/v2/so16/art.json` phát sinh vì MARKET đổi. Không sửa assertion hoặc nội dung khác (xem lý do ở trên). Các registry/ledger pin còn lại thuộc WRITE_SET và trực tiếp phục vụ kiosk mới.

## Giới hạn và bàn giao

Quầy đang phục vụ bên ngoài công trường; cổng mới thể hiện đóng và giữ collision của rào legacy. S1–S9 đang ở vòng khối B2 theo yêu cầu, chưa phát hành. Ảnh điện thoại là Chromium viewport/touch/T1 trên Metal, chưa phải kiểm trên thiết bị iPhone vật lý. Không push, deploy hoặc release.

Bàn giao GO cho phạm vi ACTGEAR3: quầy tạm LIVE, MARKET/điều hướng/mua hàng đã chuyển; B2 đủ S1–S9 và giữ cờ tắt; regression mới xanh hai chế độ và đỏ trên base; ảnh owner Metal đủ. Các lỗi có sẵn và transient của selector được giữ nguyên trong log, phân loại ở trên; laptop CI tiếp tục kiểm trên Linux.

STATUS: GO
