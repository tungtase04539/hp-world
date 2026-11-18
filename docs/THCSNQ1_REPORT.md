# THCSNQ1 — Hai cổng THCS Ngô Quyền

Base: `57cb59fe3c602c21d1eb1fe8c75a18487340520d`. Nhánh: `mac/THCSNQ1`. Chỉ commit local; không push, deploy, restart hay truy cập production.

## Kết quả và giới hạn bắt buộc

Đã đưa hai cổng ra mặt phố trong đường dựng live mặc định, mở lối đi tới sân, nối hàng rào và dùng kiến trúc procedural theo ảnh. Các kiểm thử mới xanh ở TIER 1/TIER 3, cả plain và preload, và có đối chứng đỏ trên base.

**NOT DONE: chứng nhận vị trí thực địa từ GPS.** Cả bốn JPEG được cấp đều có EXIF máy ảnh nhưng không có GPS IFD `0x8825` hoặc tọa độ XMP GPS. Vị trí bàn giao là suy ra từ miệng lô OSM và bố cục ảnh, không phải tọa độ GPS đo được. Vì yêu cầu “đúng vị trí thật” chưa có dữ liệu để xác nhận, trạng thái cuối là NO-GO cho việc xác nhận định vị tuyệt đối; không lấy lỗi môi trường của bộ test làm lý do này.

[Đối chiếu ảnh/game](/Users/macstudio/hp-world-work/jobs-out/THCSNQ1/THCSNQ1_SHEET.html) · [Cổng A](/Users/macstudio/hp-world-work/jobs-out/THCSNQ1/sheet-A.png) · [Cổng B](/Users/macstudio/hp-world-work/jobs-out/THCSNQ1/sheet-B.png) · [Mặt bằng có chú thích HTML](/Users/macstudio/hp-world-work/jobs-out/THCSNQ1/alignment.png).

## Đường dựng live và phạm vi sửa

- Base mặc định T1/T3 dựng `world.js:schoolCompound`; `js/lm/thcsnq.js` nằm trong `LM_OPT_IN`. Sửa riêng module opt-in không đổi cổng mà người chơi live thấy.
- Thêm sáu dòng hook/claim có dấu THCSNQ1 trong `js/world.js`, cùng một thay đổi đối số tree-fit. Đây là ngoại lệ “landmark hook missing” được task cho phép. Hook dùng `js/schools/thcsnq_install.js`, không dựng trùng khi THCS đã được opt-in; `lmproc=off` giữ đường dựng cũ.
- `js/schools/thcsnq_frontage.js` dùng đường và cơ chế claim hiện có để giữ chỗ sân trước trước khi dựng fabric. Diện tích override 3606,528 m², so với polygon cũ 2982,350 m²; phần bổ sung 624,178 m². Sáu footprint sinh sai trong lối vào bị loại khỏi cảnh và collision, không sửa dữ liệu OSM.
- `js/schools/thcsnq_wings.js` giữ ba dãy sau của THCSNQ2 (edge 3/4/9), bỏ duy nhất dãy edge 12 chắn sân trước và sửa chiều mặt mái bị quay xuống.
- `js/main.js` vẫn đúng 1798 dòng. Registry, school kit chung, THPT Ngô Quyền, các trường khác, mapdata, roadnet và xsection không đổi. Không chạy process_osm; diff mapdata = 0.

Provenance: SHA-256 world cuối = `12ff0eb4f64c78f1fb5b6e203e24fc5facc223d000451d77ff76d30852f03eea`. Hoàn nguyên chính xác sáu dòng thêm và đối số tree-fit trả về SHA base `00bb1b32caca3760e2c439be86a67c85d4ae88a470230c63ac2c9c69dd3e3fa0`. Test mới kiểm cả trường hợp mutation; các pin lịch sử không được thay hàng loạt.

Pin của `js/lm/thcsnq.js` cũng có provenance: `tests/thcsnq1_pin_delta.json` lưu sáu khối thay đổi để soát. Hoàn nguyên đúng các khối đó khôi phục SHA base `6ec89ab56bce5488f1b31c79a6ed8002d739f56fc1fdffc26bd0ab6acd30ebdb`; SHA cuối là `00b4684c3eba74eb446153df0e4a478ddfbb66fd5b628e5a52f4ce84793d0cd0`. Test từ chối khối bị lặp và mọi byte thêm ngoài delta.

## Vị trí: OSM/ảnh, chưa có GPS thực địa

Nguồn ảnh: MAC_ATTACH 20261114_133913/133916/133927/133955.jpg. [EXIF audit và hash ảnh](/Users/macstudio/hp-world-work/jobs-out/THCSNQ1/exif.json), trình đọc `read-exif.mjs`. Ảnh 133916 thấy hai cổng cạnh nhau trên cùng mặt phố; vì vậy không dựng chúng trên hai đường khác nhau chỉ theo mô tả tóm tắt.

Mốc chiếu dự án: lon₀ = 106,68182; lat₀ = 20,85750; x = (lon − lon₀) × 111320 × cos(lat₀), z = (lat₀ − lat) × 110574. Đường Nguyễn Đức Cảnh, way 37859884, đoạn (-1007,367) → (-205,205), rộng 11,2 m, vỉa hè 4,5 m; mép sau vỉa hè cách tim đường 10,1 m.

| Cổng/đường dựng | x (m) | z (m) | Lùi sau mép sau vỉa hè |
| --- | ---: | ---: | ---: |
| Cổng duy nhất của live base | -351,707941 | 285,675333 | 39,931 m |
| A của opt-in base | -366,885098 | 288,822378 | 40,010 m |
| B của opt-in base | -351,707941 | 285,675333 | 39,931 m |
| A sau sửa | -347,811192 | 244,559217 | 0,400 m |
| B sau sửa | -332,618049 | 241,490278 | 0,400 m |

Yaw = -2,9422795505484602 rad; vector hướng ra phố = (-0,1979960792; -0,9802028120). B được chiếu từ trung điểm miệng lô OSM; A cách B 15,5 m dọc phố theo khoảng cách tương đối trong ảnh. Trụ chính sâu 0,8 m áp vào đường mép; chân đế/gờ và mái có phần nhô nhỏ vào phía vỉa hè, không cắt mặt đường.

Phép chiếu ngược từ vị trí **trong game**, không phải EXIF: A ≈ (20,8552883 N; 106,6784765 E), B ≈ (20,8553160 N; 106,6786225 E). [placement.json](/Users/macstudio/hp-world-work/jobs-out/THCSNQ1/placement.json) chứa số đầy đủ và polygon override.

## Hình thức, lối đi và ánh sáng

A có bốn trụ đá tối, biển nền sáng/chữ đỏ, hai cửa phụ kín, hai lá chính gập vào sân, mái cong xanh và bốn cờ đỏ tĩnh. Khe chính nhỏ nhất 4,76 m. B có dầm kem dài, trụ vàng có chân đế/gờ và lá thép thu gọn; giữ trụ giữa chia lối phụ thấy trong ảnh. Không dựng lại cổng trang trí kỷ niệm tạm thời.

Kích thước ước lượng theo tỷ lệ ảnh, không phải đo thực địa: A rộng 11,4 m, trụ chính cao 5,45 m/trụ phụ 3,6 m, biển 7,6 × 0,92 m; mái cong rộng 5 m, sâu 9 m, độ vồng 0,8 m. B có gờ dầm rộng 10,6 m, trụ cao 4,9 m, khẩu độ danh nghĩa 5,3 m và 2,6 m trước phần nhô chân đế/lá cửa.

Tên trường dùng atlas canvas và UiText/content table hiện có, có dấu tiếng Việt; không dùng SVG text, ảnh chụp làm texture, model tải xuống hoặc Meshy. LOD T1 giảm phân đoạn vòm/mái và dùng relief dạng quad. Không thêm texture, updater hay đèn động. Atlas tự sáng được loại khỏi lớp night_glow thứ hai; các khối còn lại dùng school options strength 0,5 / floor 0,4.

Các kiểm tra dùng tam giác/index thật, normal của mặt biển, các vòng collision thật và các mối nối hàng rào. Hai tuyến đi từ phố vào sân được quét 834 điểm/tier với capsule bán kính 0,35 m; cả Node full-world và browser đều không bị đẩy lệch. Cửa phụ kín và các lá thu gọn vẫn là vật cản.

Hai cây vỉa hè từng tự đổi dáng tán khi footprint sai bị dọn. Private tree-fit view giữ tham chiếu tỉa tán cũ chỉ cho hai gốc đó; lưới footprint/flags/collision thật không được khôi phục. Toàn bộ 8497 bản ghi cây, kể cả thứ tự và các trường hình dáng, khớp base ở cả hai tier. Buffer vạch kẻ đường, 83 tín hiệu và dữ liệu crossing cũng khớp base.

## Ngân sách và trường khác

| Đường dựng | TIER 1: tam giác / lượt vẽ | TIER 3: tam giác / lượt vẽ |
| --- | ---: | ---: |
| Live base thực tế | 188 / 7 | 188 / 7 |
| THCSNQ2 opt-in base | 768 / 5 | 1072 / 5 |
| THCSNQ1 live sau sửa | 754 / 5 | 1058 / 5 |
| Trần school kit | 768 / 6 | 2048 / 6 |

Số live được thu từ mesh/index trong scene trước freezeStatic, không chỉ metadata builder. THCS Trần Phú giữ nguyên cả bảy mesh: bytes thuộc tính/index, matrix và thông số vật liệu ở T1/T3. CIFIX109 và RGCLEAN3h kiểm matrix generic T1/T3 × VI/EN và các cấu hình trường còn lại; đều xanh ở hai chế độ. Các producer trường khác được khóa SHA trong test provenance.

Census Node của toàn scene còn giảm 9.734 tam giác ở T1, 9.482 ở T3 và giảm hai lượt vẽ tiềm năng mỗi tier nhờ dọn footprint sai; số updater vẫn 18. Đây là tổng scene, không phải lượt vẽ của một frame theo camera. `whole-scene-cost.json` ghi số trước/sau; assertion tổng scene của CENTRALSTRIP đã đỏ trên base và không bị nới.

## Chứng cứ GPU và đường/nước

- 32 ảnh trước/sau: A, B, vị trí cổng cũ, top-down × T1/T3 × 10:00/19:30. Tên `base-T{1,3}-{A,B,old,top}-{day,night}.png` và `accepted-...`.
- Chrome headless, **ANGLE Metal / Apple M5 Ultra**, chạy qua gpulock. PC 1440×1080; phone QA 430×932, touch/mobile context, qaTier=1, DPR 1. Đây là mô phỏng điện thoại trên GPU Mac, không phải đo trên thiết bị điện thoại thật.
- Máy ảnh trước/sau giống nhau trong từng tier. `cameras.json` và `*-capture.json` lưu góc máy, lens, GPU, mesh và collision. 0 pageerror cho mọi lượt chụp và cho sheet HTML.
- Server QA cục bộ chèn observer chỉ để ghi mesh trước freezeStatic vào response main; không sửa file `js/main.js`, không đổi hình học hay giao diện. Mọi request ngoài localhost bị chặn trong phiên chụp.
- Mỗi lượt capture có 9 console errors / 14 HTTP errors do tài nguyên nguồn thiếu (gồm assets/lechan.glb); sau chuẩn hóa cổng localhost, danh sách khớp base. Không tuyên bố console hoàn toàn sạch.
- `tools/diag.mjs` đã chạy T1/T3 trên base và bản cuối: các bất biến giao thông/địa hình đều 0, `__hp.diag()=[]`, không pageerror. Exit 1 chỉ do console 404 cũng có trên base. Log `diag-base-T*.log`, `diag-accepted-T*.log`.
- `tools/waterbfs.mjs`: cả năm đích đều tới được; output base/sau giống nhau, exit 0. `waterbfs.log`, `waterbfs-base.log`, `water_debug.png`.
- [Tóm tắt đo trực tiếp](/Users/macstudio/hp-world-work/jobs-out/THCSNQ1/proof-summary.json), [sheet HTML](/Users/macstudio/hp-world-work/jobs-out/THCSNQ1/THCSNQ1_SHEET.html).

## Kiểm thử

Ba file mới: `tests/thcsnq1_frontage.test.mjs`, `tests/thcsnq1_world.test.mjs`, `tests/thcsnq1_provenance.test.mjs`. Cả ba chạy xanh trên branch, đỏ trên nguồn base ở cả plain và preload. Đối chứng base thực sự dựng module/world cũ, không phải lỗi import thiếu file. Frontage có sáu kiểm tra/tier; full-world kiểm lối vào và bảo toàn cây/đường; provenance kiểm exact diff và producer không đổi. Log được ghi trong `new-final-results.json`, `world-final-results.json`, `pin-final-results.json`.

Lệnh chuẩn: `node --test <file>` và `node --import ./tests/net/register.mjs --test <file>`, từng file riêng. Test có Three tự nạp register ở statement đầu. ESM check bằng `node --input-type=module --check < file` xanh cho mọi JS/MJS thay đổi. KNOWLEDGE giữ nguyên toàn bộ byte prefix của base và chỉ thêm nội dung cuối.

Đã chạy lệnh primer bắt buộc với pinned base, `--run --concurrency 1`, timeout 5.400 giây và TMPDIR riêng. Lệnh đầu hoàn tất bốn nhóm (root/net, v2, pages, other), rồi hết hạn 90 phút trong nhóm server, exit 124. Log gốc được giữ nguyên; không tạo dòng tổng kết giả cho lượt bị ngắt.

```text
TEST_SELECT_INFO base=57cb59fe3c602c21d1eb1fe8c75a18487340520d changed=10 selected=910/2114 full=no graph_ms=2024 parsed=5866 reparsed=5866
TEST_SELECT_WAIT 2 slot=3/6
```

Trước khi hết hạn, đã lưu thứ tự 256 file server và PID/cwd thuộc phiên này. 105 file trước mốc đã kết thúc; chạy tiếp chính file đang chạy và 150 file sau đó, bảo thủ lặp lại mọi tiến triển sau snapshot. `resume-selector.mjs` gọi hàm `runTests` nguyên bản của primer, cùng chính sách slot/quarantine/exclusive và timeout 90 phút. Không mở rộng thành full suite. Dòng tổng kết thật của lượt chạy tiếp 151 file:

```text
TEST_SELECT pass=1587 fail=5 files=151 ms=1590719 skip=3
```

Kế hoạch cuối: **918/2115 file, full=no**. Tám file phát sinh thêm so với kế hoạch đầu đã chạy riêng cả plain/preload: `tests/gfx_bench.test.mjs`, `tests/gfx_gbrhffu_handoff.test.mjs`, `tests/gfx_xb3rfu_guards.test.mjs`, `tests/gfx_xb6_identity.test.mjs`, `tests/hf1811_repin_provenance.test.mjs`, `tests/pages/cifix103_rgclean3j_oracle.test.mjs`, `tests/shuttle/a_manifest.test.mjs`, `tests/thcsnq1_world.test.mjs`. Tổng cộng 917 file được chọn đã được thực thi; một file `tests/fix2fu_watchdog.test.mjs` được primer in `TEST_SELECT_DARWIN_SKIP` vì fixture `/proc` trên macOS, phân loại base/env và CI Linux chạy lại. Các lỗi ở lượt đầu đã được kiểm lại sau sửa hoặc đối chiếu base như bảng dưới. `selector-coverage.json` lưu phạm vi, nhóm đã hoàn tất, suffix chạy tiếp và bằng chứng tám file bổ sung.

Đã chạy riêng 125 file tham chiếu trực tiếp/ưu tiên, mỗi file plain rồi preload (250 lượt). Sau kiểm tra bổ sung và chạy lại các oracle đã sửa, bảng kết quả cuối của nhóm này gồm 137 file × hai chế độ: 246 lượt xanh, 28 lượt base/env, không còn lỗi riêng của branch chưa được xử lý. [regression-final.json](/Users/macstudio/hp-world-work/jobs-out/THCSNQ1/regression-final.json) ghi từng file/chế độ và log có hiệu lực; log lượt đầu vẫn được giữ để truy vết.

Hai file server đọc trực tiếp `js/world.js` cũng đủ hai chế độ: `nx151_shop_world` xanh (plain trong selector, preload chạy riêng); `shared_constants_drift` đỏ giống base. Các kết quả được ghi trong `direct-server-results.json` và bảng tổng hợp. Đối chứng base hoàn tất trước commit mã.

Các lỗi riêng của lần chạy đầu (SC07/SC07R, registry streetbake2, pin RGCLEAN3j, số đo NX142 và hai cây vỉa hè) đã được sửa và kiểm tra lại từng file ở cả hai chế độ. Riêng `build_pages` vượt timeout tạm 240 s được chạy lại đủ bốn lượt branch/base × plain/preload với timeout 600 s; mỗi lượt hoàn tất trong 255–270 s, cùng lỗi pin WebP trên base. Không dùng timeout ngắn đó làm kết luận hồi quy.

Các lỗi đã được đối chiếu riêng trên commit base, cùng máy và cùng chế độ, được giữ nguyên dưới nhãn **base/env**:

| Nhóm/file | Kết quả đối chứng |
| --- | --- |
| `a10_lm_night`, `cvhflag1_runtime`, `world1_ridge_dragons`, `pages/nx300_static_pin` | Pin nguồn/hình học lịch sử đã sai trên base; cùng assertion và cùng giá trị sai. |
| `centralstrip_integration` | Base cũng đỏ ở assertion “whole actual scene triangles”, T1 và T3. Lỗi cây của lần chạy đầu đã được sửa; kiểm tra cây cuối và 8.497 bản ghi đều khớp base. |
| `lm/cifix105_oracles` | Replay assertion tổng scene của CENTRALSTRIP cũng đỏ trên base; không đổi assertion/cap này. |
| `e3b_buildings`, `gfx_xb2c_health_world_t1`, `gfx_xb2c_health_world_t3` | Thiếu audit `herokit_keep_v1.json` hoặc timeout renderer trong fixture có sẵn; tái hiện trên base. |
| `e10_hermetic_census`, `gfx_xb5bsl_slices` | Cùng bốn input NQ có sẵn chưa gated; cùng SHA dispatch tape không khớp pin lịch sử. |
| `pages/build_pages` | Cùng pin `assets/art/cde/D_portrait_man_ga.webp`: 10.650 byte thực tế, assertion cũ đòi 42.648. Kế hoạch `phocang` trên pinned base vẫn có 0 lỗi. |
| `nq/nqoe_cert`, `nqo/nqoc_build` | Cùng pin GLB nữ NQ sai và cùng lỗi `remoteSoleMatrices is not defined` trên base; không sửa NQ/character. |
| `server/test/i1a_economy`, `server/test/i1e_internal`, `server/test/m4_settle` | Đối chiếu riêng đúng subtest đỏ ở cả plain/preload trên branch và nguồn server trích từ pinned base: thiếu `/work`, thiếu `/proc`, và cùng assertion thưởng `12000 ≠ 10000`. `classify-server-results.json` lưu 12 lượt; không sửa server. |
| `server/test/nx140_gateway_seq_fuzz` | Replay `verified=false` và lỗi fuzz `child-rss-ceiling` đều tái hiện trên base; có dao động xanh/đỏ giữa các lượt. Đối chiếu cả file ở plain/preload trong `classify-nx140-full-results.json`, giữ nguyên toàn bộ fixture và các ngưỡng. |
| `server/test/shared_constants_drift` | Regex tìm literal `export const BUILD_RADIUS = <số>` không khớp nguồn base cũng như branch; cùng assertion `actual=null`, `expected=true`. Không đổi BUILD_RADIUS hay constants server. |
| `nx86_mackit_negative_fixture`, `v2/i1e_activation`, `v2/nx07_migration_scope`, `v2/nx75_migration_fixture_lifetime`, `v2/nx76_phone_fixture_ownership` | Fixture cần `/proc`, `prctl` hoặc `/opt/box/game-shot.mjs`; lỗi/macOS timeout tái hiện trên base. |

Các file có sẵn chỉ đỏ ở chế độ plain do thiếu loader `three`, và xanh khi preload: `lean_hud_pc_tablet`, `gfx_xb2c_runtime`, `coach_world`, `a11_lm_budget`, `v2/i1c_world`, `v2/nx27_shop_geometry`, `v2/g16b_content`, `v2/nx26_photo_host`, `v2/nx34b_vehicle_templates`, `v2/g15c_runtime`, `gfx_bench`, `gfx_xb6_identity` (đều là `tests/<tên>.test.mjs`). Từng lỗi plain này cũng tái hiện trên base. Ba file mới của THCSNQ1 tự hoạt động trong cả hai chế độ.

Không chạy full suite. Những browser test có sẵn được selector chọn đã chạy headless; hai bài health-world dùng SwiftShader theo fixture gốc được ghi là kiểm thử phần mềm, không dùng làm bằng chứng GPU thật. Các lỗi /proc/prctl và tài nguyên thiếu được đối chiếu với base. Riêng fixture I1e để lại interval child sau khi đã báo lỗi trên macOS: chỉ dọn các PID của chính phiên này sau khi ghi và kiểm tra đầy đủ chuỗi cha cùng cwd trong worktree/jobs-out; giữ nguyên kết quả đỏ. Các audit PID nằm trong evidence.

## Test oracles updated

Quyết định được viện dẫn: task 1–2 yêu cầu đường live và cổng trên phố có lối vào; task 3 yêu cầu cờ/kiến trúc theo ảnh; task 5 cho phép bỏ khối chắn sân trước. Host rule “TEST ORACLES OUTSIDE WRITE_SET” cho phép sửa tối thiểu assertion khóa đúng hành vi cũ bị thay.

- `tools/qa/thcsnq2.mjs:11`, `:13`: anchor A/yaw ở trong lô → anchor A/yaw mặt phố; 4 wing → 3 wing. `:187`, `:202`, `:203`: route ngắn cũ → route từ phố vào sân; điểm kiểm cửa chính đóng → cửa phụ vẫn đóng và mối nối rào mới. `:258`, `:301`: 4 lá đóng → 2 đóng + 2 mở; 0 cờ → 4. Các kiểm tra màu, font, buffer, geometry lỗi và negative controls khác giữ nguyên.
- `tests/lm/nx125_schools.test.mjs:170`, `:180`, `:184`, `:192`, `:196`: containment tam giác/đỉnh/route THCS trên polygon cũ → override cửa/sân trước; mọi trường khác vẫn dùng polygon cũ. `:203`, `:204`: 4 mái/0 cờ → 3 mái/4 cờ riêng THCS; không nới clearance/cap.
- `tests/lm/thcsnq2_integration.test.mjs:111`: yaw decor so với biến SURVEY → khóa giá trị decor cũ -2,937136, vì SURVEY giờ là cổng ngoài phố. Anchor decor và kiểm độ rộng giữ nguyên.
- `tests/nx142_lm_budget.test.mjs:13`, `:16`: số đo THCS 1072/768 → 1058/754; delta so với cùng base 108 tam giác 964/660 → 950/646. Không tăng bất kỳ cap nào.
- `tests/lm/nhaken2g_caps.test.mjs:25`: tổng inventory T3/T1 314190/134036 → 314176/134022, đúng mức THCS giảm 14 tam giác mỗi tier theo task 3/5. Mọi kiểm tra Nhà Kèn, cây, HVT và cap 340000/142000 giữ nguyên. CIFIX108 replay cùng 13 negative controls vẫn xanh ở hai chế độ; không sửa file CIFIX108.
- `tests/pages/rgclean3j_slice.test.mjs:86`, `:87`: pin THCS `6ec89ab…` → `00b4684…`, có provenance sáu khối như trên; mọi pin trường khác và assertion nguồn/text giữ nguyên. RGCLEAN3j, CIFIX103 replay và HF1811 đều xanh ở cả hai chế độ.
- `tests/cvhflag1_oracles.mjs:5`, `:48`: trước pin lịch sử, hoàn nguyên thêm đúng hook THCSNQ1 bằng `tests/thcsnq1_oracles.mjs`. Các mutation ngoài THCS vẫn tới assertion cũ; lỗi có sẵn của base không bị che.
- `tests/schools/sc07_integration.test.mjs:42`, `:43` và `tests/schools/sc07r_legacy.test.mjs:12`, `:13`: nguồn world nguyên bản → nguồn được hoàn nguyên đúng phần THCSNQ1 trước các assertion SC07. Toàn bộ khối SCHOOLS2011 và logic assertion SC07 giữ nguyên; provenance mới chứng minh phép hoàn nguyên trả về full SHA của base.

## Incidental

`js/gfx/street_qa/plans.js:333`: thêm đúng một registry row cho `js/schools/thcsnq_frontage.js`, vì world có thêm static import. Test streetbake2 báo thiếu dependency trên branch và xanh trên base trước sửa; sau thêm row xanh ở hai chế độ. Không đổi logic assertion hay planner. Tổng incidental: 1 dòng.

## NOT DONE / việc tiếp theo

- **GPS → game từ ảnh gốc: NOT DONE.** Ảnh cấp cho job không có tọa độ. Cần tọa độ hai cổng hoặc ảnh gốc còn GPS để xác nhận/hiệu chỉnh khoảng cách dọc phố. Không gán tọa độ suy ra nhãn “GPS đo được”.
- Bố trí chi tiết toàn bộ phòng học/sân, biển phụ và kiến trúc quanh trường cần khảo sát riêng; chỉ sửa phần cần để nhìn qua cổng có sân và dãy lớp hợp lý.
- Không đưa ảnh, biển quảng cáo, số điện thoại hay tên cửa hàng từ ảnh vào game. E/evidence không được commit.

Kiểm tra cuối: 19 file JS/MJS qua ESM syntax check; `git -c core.whitespace=cr-at-eol diff --check` xanh, giữ CRLF vốn có; main vẫn 1798 dòng; KNOWLEDGE giữ nguyên byte prefix của base. `final-code-checks.json` khóa SHA toàn bộ mã thay đổi và kiểm phạm vi 21 file code/test/knowledge trước khi thêm báo cáo. Không có file E/evidence được track. Báo cáo tại `docs/THCSNQ1_REPORT.md`, `E/THCSNQ1_REPORT.md` và thư mục jobs-out có cùng nội dung.


Commit mã đã kiểm tra: `2636544ccaad0f32cadfc075a2a3e045d6e8fb1f` trên nhánh `mac/THCSNQ1`. `planBuild` cho target `phocang` trên chính commit này có 0 lỗi; world, THCS và cả ba module mới đều có trong kế hoạch và được đường runtime tham chiếu. `release-plan-committed.json` lưu kết quả. Chỉ lập kế hoạch/đọc nguồn, không dựng bundle, publish hay deploy. Báo cáo được chốt bằng commit tài liệu tiếp theo; mã không đổi sau commit đã kiểm tra.

STATUS: NO-GO: thiếu GPS trong cả bốn ảnh đầu vào; chưa xác nhận được vị trí thực địa tuyệt đối của hai cổng.
