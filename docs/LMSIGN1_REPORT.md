# LMSIGN1 — Biển địa danh toàn thành phố

Base: `57cb59fe3c602c21d1eb1fe8c75a18487340520d`. Branch: `mac/LMSIGN1`. Code commit: `b926d8dfc6d6`. Đêm 18–19/11/2026.

## Kết quả

Đã giao 29 biển đọc được cho toàn bộ 23 địa danh trong registry live, gồm cả 5 địa danh opt-in đang dựng bằng nhánh legacy, cộng các địa điểm có tên ngoài registry. Bao gồm hai cung văn hóa legacy. Không đổi feature flag CVH2; không sửa campus NQ, world.js, props.js, kit.js hoặc lm/index.js.

Một quy tắc đặt biển theo trục cửa/cổng; dùng chung một atlas và một InstancedMesh. E trong 6 m, nhãn tay “Đọc biển”, tap trực tiếp trong 12 m; drag, long-press và multitouch không mở thẻ. Reader vi/en có modal blocking, Esc, focus nút đóng ≥44 px, thân cuộn và theme UI3. Có seam độc lập cho LMSIGN2.

## Nhà hát lớn — số đo cụ thể

| Đại lượng | Trước | Sau |
|---|---:|---:|
| Vị trí X/Z (m) | 40.00, 54.00 | 2.33, 28.68 |
| Khoảng cách tới cửa chính | 49.09 m | 4.10 m |
| Lệch ngang trục cửa | 39.61 m | 2.00 m |
| Sai hướng mặt biển | 125.76° | 0.00° |
| Sai góc vị trí so với trục tiếp cận | 53.80° | 29.19° |
| Mặt nền | Lòng đường, vùng qua đường | Mép sân trước, qua hết bậc thang |
| Cao độ chân biển sau sửa | — | Y=2.045 m; sai số nền 0.000 m |

Cửa chính: X/Z=0.322/25.100. Biển cũ không chỉ là 3 mesh đơn: hook A10 đã thay nó bằng bảng hai chân gộp với cờ quảng trường. Đã gỡ đúng 124 tam giác bảng, giữ nguyên toàn bộ index của cờ. Ảnh [vị trí cũ trước](/Users/macstudio/hp-world-work/jobs-out/LMSIGN1/before-t3-12-opera.png) và [lòng đường sau khi gỡ](/Users/macstudio/hp-world-work/jobs-out/LMSIGN1/after-opera-old-road-t3-12.png) chứng minh không để sót bảng thứ hai.

## Audit và quy tắc bố trí

[Thư viện ảnh trước/sau](/Users/macstudio/hp-world-work/jobs-out/LMSIGN1/evidence-index.html) cho phép đổi PC ngày/đêm và phone. [audit.json](/Users/macstudio/hp-world-work/jobs-out/LMSIGN1/audit.json) chứa từng vị trí, anchor, khoảng cách, góc, mép vỉa, solid, nước, bậc, crossing, cao độ và ảnh. [sign-builder-inventory.txt](/Users/macstudio/hp-world-work/jobs-out/LMSIGN1/sign-builder-inventory.txt) ghi nguồn builder/label đã rà soát. Có 27 bản ghi discovery cũ; 23 trong bán kính live. Bốn địa điểm ngoài PLAY_RADIUS (Cầu Bính, Đồ Sơn, Hòn Dấu, Cát Bà) được ghi rõ và giữ nguyên. Các chữ tên gắn vào mặt tiền, cổng và bia bệ tượng được giữ; bảng thông tin rời được thay.

Quy tắc thử từ gần ra xa trên trục tiếp cận, lệch ngang 1–2,5 m; loại mặt đường, nước, crossing, bậc, solid, cây/đèn/ghế và điểm cách mép đường <0,6 m. Dừng khi cả dải tiếp cận gặp nước. Lấy cao độ roadnet/footSurfaceY và mặt mesh thật. Cột chỉ đẩy người đi bộ; không chèn collider vào tuyến xe/NPC.

Ngoại lệ có chú thích trong module mới, không chứa tọa độ biển nắn tay:

- Nhà thờ: dùng cạnh khu đất hướng phố vì hành lang trước cửa tháp bị các lô nhà legacy chặn. Cửa kiến trúc không đổi.
- THCS Ngô Quyền, THCS Trần Phú, Chùa Dư Hàng: sân cổng lát nền do landuse vẽ; dải ngoại lệ chỉ sâu 4 m, ngang ±2,5 m.
- Hai cung văn hóa legacy: mép sân trước trồng cỏ ngay cửa/cổng công cộng, cùng giới hạn 4 m/±2,5 m. Không coi cả bãi cỏ là sân hợp lệ, không đưa biển tới vỉa hè xa 90–112 m hoặc qua hồ.
- Chợ, hồ và cầu dùng cổng công trường, mép lối dạo hoặc đầu đường dẫn bộ hành hiện có. Cổng trường opt-in ưu tiên cổng đang mở.

Tất cả 29 biển: inside-solid=false; mặt biển lệch <30°; chân bám nền; không nằm trên đường/nước/bậc/crossing. Phân loại thực: {'sidewalk': 16, 'pavedForecourt': 11, 'landscapedForecourtEdge': 2}. Trường `onSidewalkOrForecourt=true` thể hiện điều kiện “sidewalk OR forecourt” trong spec; không đổi tên sân/cỏ thành sidewalk trong số đo roadnet.

| Địa điểm | Cách anchor (m) | Lệch ngang (m) | Nền |
|---|---:|---:|---|
| Nhà hát lớn Hải Phòng | 4.10 | 2.00 | Sân lát |
| Quán hoa | 2.15 | 2.00 | Sân lát |
| Tượng đài Nữ tướng Lê Chân | 2.83 | 2.00 | Vỉa hè |
| Hồ Tam Bạc | 2.83 | 2.00 | Sân lát |
| Chợ Sắt | 2.33 | 2.00 | Vỉa hè |
| Nhà thờ chính tòa Hải Phòng | 19.30 | 2.00 | Vỉa hè |
| Bưu điện trung tâm | 2.33 | 2.00 | Sân lát |
| Bảo tàng Hải Phòng | 2.15 | 2.00 | Vỉa hè |
| Ga Hải Phòng | 4.72 | 2.50 | Vỉa hè |
| Cầu Hoàng Văn Thụ | 2.15 | 2.00 | Vỉa hè |
| Cảng Hải Phòng | 13.43 | 2.50 | Vỉa hè |
| Trường THPT Ngô Quyền | 4.83 | 2.00 | Vỉa hè |
| Trường THCS Ngô Quyền | 2.15 | 2.00 | Sân lát |
| Trường THCS Trần Phú | 2.15 | 2.00 | Sân lát |
| Đền Nghè | 8.63 | 2.00 | Vỉa hè |
| Đình Hàng Kênh | 2.56 | 2.00 | Sân lát |
| Chùa Dư Hàng | 2.66 | 2.00 | Sân lát |
| Đền Tam Kỳ | 3.30 | 2.00 | Sân lát |
| Ngân hàng Nhà nước | 2.15 | 2.00 | Vỉa hè |
| UBND thành phố Hải Phòng | 11.77 | 2.00 | Vỉa hè |
| Rạp Tháng Tám | 2.56 | 2.00 | Vỉa hè |
| Nhà Kèn | 2.15 | 2.00 | Sân lát |
| Bệnh viện Hữu nghị Việt Tiệp | 4.83 | 2.00 | Vỉa hè |
| Hồ An Biên | 2.15 | 2.00 | Vỉa hè |
| Trung tâm Triển lãm và Mỹ thuật | 2.44 | 2.00 | Sân lát |
| Sân vận động Lạch Tray | 2.15 | 2.00 | Vỉa hè |
| Cung Văn hóa Lao động Hữu nghị Việt Tiệp | 2.33 | 2.00 | Mép sân cỏ |
| Cung Văn hóa Thanh niên | 2.62 | 2.50 | Mép sân cỏ |
| Quầy dụng cụ | 2.15 | 2.00 | Vỉa hè |

## Bằng chứng GPU và reader

Chrome headless dùng ANGLE Metal trên Apple M5 Ultra, qua gpulock; không dùng SwiftShader. HTTP fixture bind cổng 0, server=off. Baseline phục hồi main.js/index.html từ SHA ghim; các anchor thêm vào builder chỉ là metadata và có test phục hồi từng byte gốc. Ảnh trước nhìn biển cũ; ảnh sau nhìn từ trục tiếp cận cửa.

| Chế độ | Trước | Sau |
|---|---|---|
| PC TIER 3, ngày | [Tất cả địa điểm](/Users/macstudio/hp-world-work/jobs-out/LMSIGN1/before-contact-t3-12-all.png) | [Tất cả địa điểm](/Users/macstudio/hp-world-work/jobs-out/LMSIGN1/after-contact-t3-12-all.png) |
| PC TIER 3, đêm | [Tất cả địa điểm](/Users/macstudio/hp-world-work/jobs-out/LMSIGN1/before-contact-t3-21-all.png) | [Tất cả địa điểm](/Users/macstudio/hp-world-work/jobs-out/LMSIGN1/after-contact-t3-21-all.png) |
| Phone qaTier=1, ngày | [Tất cả địa điểm](/Users/macstudio/hp-world-work/jobs-out/LMSIGN1/before-contact-t1-12-all.png) | [Tất cả địa điểm](/Users/macstudio/hp-world-work/jobs-out/LMSIGN1/after-contact-t1-12-all.png) |

Có thêm contact sheet 12 địa điểm bắt buộc và ảnh riêng của mỗi địa điểm ở cả ba chế độ. Reader: [1280x720 vi](/Users/macstudio/hp-world-work/jobs-out/LMSIGN1/after-card-1280x720-vi.png), [1280x720 en](/Users/macstudio/hp-world-work/jobs-out/LMSIGN1/after-card-1280x720-en.png), [430x932 vi](/Users/macstudio/hp-world-work/jobs-out/LMSIGN1/after-card-430x932-vi.png), [430x932 en](/Users/macstudio/hp-world-work/jobs-out/LMSIGN1/after-card-430x932-en.png), [932x430 vi](/Users/macstudio/hp-world-work/jobs-out/LMSIGN1/after-card-932x430-vi.png), [932x430 en](/Users/macstudio/hp-world-work/jobs-out/LMSIGN1/after-card-932x430-en.png).

Ảnh bổ sung [Ga Hải Phòng ở khoảng đọc 4 m](/Users/macstudio/hp-world-work/jobs-out/LMSIGN1/closeup-t3-12-station.png) cho thấy mặt biển sau tán cây ở tiền cảnh của ảnh toàn cảnh. Vị trí biển không đổi.

19 kiểm tra tương tác GPU qua: drag, tap ngoài 12 m, tap thật trên biển, E, tay cảm ứng + nhãn ngắn, chặn chuyển động khi modal mở, Esc, focus BUTTON và bố cục 6 thẻ vi/en. Không mở bàn phím. 0 page errors trong các lượt trước/sau. Các HTTP 404 của asset thiếu trên máy này được giữ trong log, không che lỗi (xem base/env).

## Ngân sách

| TIER | Calls P95 trước → sau (toàn scene) | Tam giác P95 trước → sau | Texture MiB trước → sau | Texture bytes thêm | Batch biển mới |
|---|---:|---:|---:|---:|---|
| 3 | 607 → 608 | 3,814,665 → 3,823,605 | 683.412 → 687.412 | 4,194,304 | 1 call / 754 tris |
| 1 | 488 → 487 | 1,204,792 → 1,206,409 | 225.668 → 226.137 | 491,520 | 1 call / 754 tris |

TIER 1 atlas 384×320 RGBA, 491.520 bytes (0,46875 MiB), không mipmap: dưới cả 500.000 bytes và 0,5 MiB. TIER 3 atlas 1024×1024. Toàn bộ biển luôn là đúng 1 draw call. Scene P95 có dao động xe/NPC; số byte atlas và chi phí batch biển là phép đo chính xác. Bộ đếm texture có một texture cũ chưa biết kích thước ở cả hai phía; delta atlas không bị ảnh hưởng. Gỡ 200 tam giác bảng đã gộp (Nhà hát 124, Nhà Kèn 36, Lê Chân 40) và các mesh discovery cũ trong bán kính live.

## Nội dung và seam LMSIGN2

33 thẻ vi/en, tối đa 90 từ/ngôn ngữ; 17 thẻ có 3 fact công khai đã đối chiếu hai nguồn độc lập. Mỗi fact có URL riêng trong content/places/info.sources.json. Nguồn Ga Hải Phòng: [Đường sắt Việt Nam](https://vr.com.vn/dam-dai-dat-nuoc/tap-2-chuyen-tau-lich-su--ga-hai-phong.html) và [phóng sự độc lập VnExpress](https://vnexpress.net/nha-ga-hon-120-tuoi-o-hai-phong-4656671.html); bỏ số đo tuyến vì hai nguồn khác nhau. Chỉ content/places/info.json vào client; [bằng chứng chọn file manifest](/Users/macstudio/hp-world-work/jobs-out/LMSIGN1/manifest-shipping.json). Tất cả câu tự viết, không lời bài hát, quảng cáo hoặc tên doanh nghiệp mới.

Không đưa niên đại mở cửa Nhà hát vào thẻ vì nguồn không thống nhất; dùng mốc xếp hạng di tích 2015 được cả hai nguồn xác nhận. Nguồn và lý do bỏ chi tiết nằm trong info.sources.json. Các mục “Trong game” chỉ trỏ tới sân đá cầu, công trường/quầy dụng cụ và hoạt động tri ân/chụp ảnh/trống NQ có mã thực tế.

Các địa điểm xác nhận được ít hơn hai fact, giữ thẻ ngắn (tên + mô tả mô hình, thêm hoạt động game nếu có):

- Cầu Bính.
- Cảng Hải Phòng.
- Bãi biển Đồ Sơn.
- Hải đăng Hòn Dấu.
- Cát Bà & Vịnh Lan Hạ.
- Trường THPT Ngô Quyền.
- Trường THCS Ngô Quyền.
- Trường THCS Trần Phú.
- Ngân hàng Nhà nước.
- UBND thành phố Hải Phòng.
- Rạp Tháng Tám.
- Bệnh viện Hữu nghị Việt Tiệp.
- Hồ An Biên.
- Trung tâm Triển lãm và Mỹ thuật.
- Cung Văn hóa Thanh niên.
- Quầy dụng cụ.

`drawPlaceSignFace(ctx,{w,h,title,subtitle,kindIcon,lang,night,tier})` và `PLACE_SIGN_GEOMETRY` trong js/lm/place_sign_face.js là seam LMSIGN2. Canvas thuần, deterministic, title/subtitle là UiText, không DOM lookup/SVG. Mặt men xanh đậm, khung/chữ kem, tiêu đề tự xuống dòng, dấu chạm; night glow dùng signMats hiện có. Tọa độ/interaction không nằm trong file look.

## Kiểm thử

Chạy từng file trực tiếp, cả plain `node --test` và `--import ./tests/net/register.mjs`. Sáu test mới tự đăng ký loader ở đầu file. [Đối chứng base](/Users/macstudio/hp-world-work/jobs-out/LMSIGN1/new-regression-results.json): 38 case xanh mỗi chế độ (76 lượt); cả 38 case đều đỏ trên base ở cả hai chế độ (12/12 file đối chứng đỏ, không skip case mới). Có kiểm tra geometry thật của 14 builder, quy tắc/clearance, water barrier, forecourt, 3 bảng gộp, atlas, nội dung/nguồn/manifest, modal và tap-vs-drag.

Test tham chiếu trực tiếp + touch gates: 265/265 file, 530 lượt file/mode; 484 pass, 46 đỏ đều được so base. [Kết quả chi tiết và chữ ký lỗi](/Users/macstudio/hp-world-work/jobs-out/LMSIGN1/regression-summary.json).

Các gate bắt buộc hf1811_repin_provenance, streetbake2_sources, nx131_js_scan, hfm_soft_focus và manifest/touch liên quan đã chạy. Module mới được cài từ main.js sau build, không mở rộng static closure của world.js; streetbake2_sources xác nhận danh sách source hiện tại đủ. repo_hygiene_evidence cũng xanh ở cả hai chế độ; E/ không được Git theo dõi. ESM stdin syntax check tất cả 30 JS/MJS thay đổi qua; JSON parse qua; main.js đúng 1798 dòng.

Đã chạy selector với timeout 90 phút, giữ cơ chế test slot và Darwin quarantine. Theo chỉ dẫn sau cùng cấm selector rộng 53 phút/full suite, lượt --run được giới hạn 4 regression ban đầu; các file đổi được phủ thêm bằng danh sách tham chiếu trực tiếp. Preview tự động rộng chọn 973/2112 (full=no), không chạy. Không chạy full suite.

```text
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 57cb59fe3c602c21d1eb1fe8c75a18487340520d --files tests/lmsign1_placement.test.mjs,tests/lmsign1_content.test.mjs,tests/lmsign1_interaction.test.mjs,tests/lmsign1_face.test.mjs --run
TEST_SELECT pass=1004 fail=17 files=79 ms=534248 skip=18
```

Selector đã chạy trước khi sửa các oracle manifest; các lỗi liên quan đã rerun xanh. TEST_SELECT_DARWIN_SKIP: tests/fix2fu_watchdog.test.mjs (/proc), base/env. Không có quyết định FULL nên SELECTOR_FULL_SKIPPED không áp dụng. [test-select-run.log](/Users/macstudio/hp-world-work/jobs-out/LMSIGN1/test-select-run.log).

## Base/env và chẩn đoán

Tất cả lỗi còn lại có cùng chữ ký trên SHA base, không sửa ngoài phạm vi. Một số test cũ plain thiếu loader three; chế độ preload của chúng xanh. Chi tiết từng file/mode nằm trong regression-summary.json, gồm các nhóm: missing three/browser globals ở plain; E10 bốn input NQ cũ chưa khai báo contract; NQOC remoteSoleMatrices; Linux /proc/prctl fixtures; các pin/scene-budget lịch sử đã đỏ trên base.

| File | Chế độ | Đối chứng |
|---|---|---|
| tests/a10_lm_night.test.mjs | plain | base/env — all existing geometry helpers retain base counts AND vertex data with night options off |
| tests/a10_lm_night.test.mjs | register | base/env — all existing geometry helpers retain base counts AND vertex data with night options off |
| tests/a11_lm_budget.test.mjs | plain | base/env — Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'three' imported from &lt;repo&gt;/js/lm/index.js |
| tests/a18_labels.test.mjs | plain | base/env — Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'three' imported from &lt;repo&gt;/js/character.js |
| tests/e10_hermetic_census.test.mjs | plain | base/env — E10 every pinned Git, host or box input declares its environment contract |
| tests/e10_hermetic_census.test.mjs | register | base/env — E10 every pinned Git, host or box input declares its environment contract |
| tests/entry1_name_layout.test.mjs | plain | base/env — ENTRYFIX1FUFU phone busy Play, name errors and captcha states fit in VI/EN |
| tests/entry1_name_layout.test.mjs | register | base/env — ENTRYFIX1FUFU phone busy Play, name errors and captcha states fit in VI/EN |
| tests/gfx_gbfxa_late.test.mjs | plain | base/env — Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'three' imported from &lt;repo&gt;/js/gfx/warmup.js |
| tests/gfx_x0dfu_off.test.mjs | plain | base/env — Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'three' imported from &lt;repo&gt;/js/gfx/xb4_install.js |
| tests/gfx_xb10ardy_street.test.mjs | plain | base/env — Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'three' imported from &lt;repo&gt;/js/gfx/warmup.js |
| tests/gfx_xb2c_runtime.test.mjs | plain | base/env — an ON session remains ON and excludes a phase-1 dead building |
| tests/gfx_xb5b8_contract.test.mjs | plain | base/env — Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'three' imported from &lt;repo&gt;/tests/gfx_xb5b8_contract.test.mjs |
| tests/horizon_city.test.mjs | plain | base/env — Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'three' imported from &lt;repo&gt;/js/horizon_silhouette.js |
| tests/lm/cifix105_oracles.test.mjs | plain | base/env — CIFIX105 T1: real strip oracle accepts approved data and rejects damage |
| tests/lm/cifix105_oracles.test.mjs | register | base/env — CIFIX105 T1: real strip oracle accepts approved data and rejects damage |
| tests/net/emote_anim.test.mjs | plain | base/env — character: playEmote/tickEmote/emoteId/stopEmote trên bộ xương thật (11 xương) |
| tests/net/gamehooks.test.mjs | plain | base/env — js/dot1.js: initDot1Early/initDot1 gọi được với ctx giả (khung), không ném |
| tests/net/preship_fix-input.test.mjs | plain | base/env — ReferenceError: window is not defined |
| tests/net/story3_schedule.test.mjs | plain | base/env — Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'three' imported from &lt;repo&gt;/js/ui/tour_tea.js |
| tests/net/touchmath.test.mjs | plain | base/env — js/ui/touch.js: early()/init() không ném khi DOM tối thiểu (node) |
| tests/net/ui3_touch.test.mjs | plain | base/env — ReferenceError: window is not defined |
| tests/net/vehicles_feel.test.mjs | plain | base/env — Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'three' imported from &lt;repo&gt;/tests/net/vehicles_feel.test.mjs |
| tests/nqo/nqoc_build.test.mjs | plain | base/env — NQOCFU runs the real production sole/fade functions on CPU skinning |
| tests/nqo/nqoc_build.test.mjs | register | base/env — NQOCFU runs the real production sole/fade functions on CPU skinning |
| tests/nx86_mackit_negative_fixture.test.mjs | plain | base/env — NX86 actual original consumer passes inside a three-slot outer environment |
| tests/nx86_mackit_negative_fixture.test.mjs | register | base/env — NX86 actual original consumer passes inside a three-slot outer environment |
| tests/pages/build_pages.test.mjs | plain | base/env — kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD |
| tests/pages/build_pages.test.mjs | register | base/env — kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD |
| tests/v2/g15c_runtime.test.mjs | plain | base/env — G15c importing world modules has no DOM, fetch, timer or interaction effects |
| tests/v2/g4b_isolation.test.mjs | plain | base/env — Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'three' imported from &lt;repo&gt;/js/jobs4/food/presentation.js |
| tests/v2/g4c_isolation.test.mjs | plain | base/env — G4c isolation: both plugins and mounts exist and import with no registration, timer or listener |
| tests/v2/g4f_isolation.test.mjs | plain | base/env — Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'three' imported from &lt;repo&gt;/js/jobs4/food/tra_da.js |
| tests/v2/g5b_integration.test.mjs | plain | base/env — Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'three' imported from &lt;repo&gt;/tests/v2/g5b_integration.test.mjs |
| tests/v2/g5b_integration.test.mjs | register | base/env — G5b flag off: actual current constants, geometry attributes, templates, callbacks, transforms and rides deep-equal legacy fixture |
| tests/v2/g5d_acceptance.test.mjs | plain | base/env — G5d route.js regression: rejects non-permutation and directed no-path; stable ties never cross a gap |
| tests/v2/g5f_isolation.test.mjs | plain | base/env — Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'three' imported from &lt;repo&gt;/js/v2/vehicle_kit_transit.js |
| tests/v2/i1e_activation.test.mjs | plain | base/env — I1e smoke timeout cleans a real detached grandchild before returning |
| tests/v2/i1e_activation.test.mjs | register | base/env — I1e smoke timeout cleans a real detached grandchild before returning |
| tests/v2/nx07_migration_scope.test.mjs | plain | base/env — NX07 migration scope: migration 220 target accepts current catch-up |
| tests/v2/nx07_migration_scope.test.mjs | register | base/env — NX07 migration scope: migration 220 target accepts current catch-up |
| tests/v2/nx25_transport_ports.test.mjs | plain | base/env — Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'three' imported from &lt;repo&gt;/tests/v2/nx25_transport_ports.test.mjs |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | plain | base/env — NX75 lifetime: actual NX07 target cancellation drains startup before the next target |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | register | base/env — NX75 lifetime: actual NX07 target cancellation drains startup before the next target |
| tests/world1_ridge_dragons.test.mjs | plain | base/env — Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'three' imported from &lt;repo&gt;/js/lm/kit.js |
| tests/world1_ridge_dragons.test.mjs | register | base/env — solid ridge stays visible along its axis, inside the ridge, and within both tier budgets |

build_pages.test.mjs: cùng assertion assets/art/cde/D_portrait_man_ga.webp, 10650 != 42648 trên branch/base ở cả hai chế độ. File dài có lượt chạm cap 240 s; đã chạy riêng chính test kế hoạch HEAD để lấy đối chứng hoàn chỉnh, không sửa build tool/asset pin. [build-plan-comparison.json](/Users/macstudio/hp-world-work/jobs-out/LMSIGN1/build-plan-comparison.json).

I1e activation có một fixture Linux dùng /proc để thu hồi tiến trình con: case báo ENOENT khi đọc /proc rồi giữ fixture mở trên Mac ở cả branch/base. Harness chỉ dọn cây PID do chính lượt test tạo, kiểm lại chuỗi cha và cwd trong worktree trước từng signal. Bản base được gọi bằng đường dẫn module tuyệt đối. Checkout đối chứng được chuyển vào E/base (vẫn ignored) để cwd của cả các fixture con nằm trong worktree khi dọn; không sửa source base. Mười case còn lại đều xanh trên branch/base trong cả hai chế độ; [i1e-remainder-results.json](/Users/macstudio/hp-world-work/jobs-out/LMSIGN1/i1e-remainder-results.json). Không sửa test gốc. [Nhật ký quyền sở hữu fixture](/Users/macstudio/hp-world-work/jobs-out/LMSIGN1/owned-fixture-cleanup.json).

`tools/diag.mjs`: gameplay/traffic invariants đều sạch (wrongSide/offRoad/wrongWay/walkInBuilding/walkOnRoad/overlap/outside/parkHit/underwater=0). Exit 1 chỉ vì 7 console HTTP 404 của cùng bộ asset thiếu, lặp y hệt trên base; không có pageerror. [diag-base-comparison.json](/Users/macstudio/hp-world-work/jobs-out/LMSIGN1/diag-base-comparison.json). `tools/waterbfs.mjs`: cả 5 đích tới được. [waterbfs.log](/Users/macstudio/hp-world-work/jobs-out/LMSIGN1/waterbfs.log).

## Test oracles updated

Quyền sửa: MAC HOST RULES “TEST ORACLES OUTSIDE WRITE_SET”, cùng quyết định LMSIGN1 Part B bắt buộc entrance anchors và Part C/WRITE_SET bắt buộc content table được phát hành. Không bỏ test hay nới assertion khác.

| File:line | Trước → sau | Quyết định/provenance |
|---|---|---|
| tests/lm/cifix93_profile_budget.test.mjs:69 | expectedInfo nhahat/nhnn không có entrance → thêm đúng object entrance | Part B; các info/triangle/collider còn lại giữ nguyên |
| tests/opsq_square_ground.test.mjs:108 | hash toàn bộ quanhoa.js → gỡ đúng một literal anchor đã assert tồn tại trước khi so hash cũ | Part B; test lmsign1_anchors phục hồi byte toàn builder |
| tests/pages/rgclean3b_slice.test.mjs:334 | normalize các include cũ → thêm đúng literal info.json tại đúng anchor | Part C; không whitelist glob rộng, mọi byte khác vẫn pin |
| tests/pages/rgclean3d_slice.test.mjs:224 | tương tự guard 3b → đúng một include mới | Part C; giữ mutation controls |
| tests/pages/entry_manifest_replay.mjs:11 | expected include array chưa có info.json → một row đúng reason/position trước guide_128 | Part C; CIFIX127 vẫn bác thiếu/nhân đôi/di chuyển/đổi reason |

## Incidental và phạm vi

Không có sửa census incidental. Không re-pin file implementation bị khóa. KNOWLEDGE.md chỉ thêm nội dung sau byte cuối của base; main.js chỉ thêm import/cài registry/lọc interaction cũ ở 3 dòng có marker LMSIGN1. js/ui/touch.js không đổi vì API short-label NQA34 đã đủ. Không sửa camera/movement. Không thêm icon/image từ nguồn ngoài.

Không triển khai map-sheet reuse tùy chọn hoặc biển cửa phụ tùy chọn. Look cuối cùng từ Claude Design thuộc LMSIGN2; default look và seam đã giao. NOT DONE: định vị lại bốn biển discovery ngoài PLAY_RADIUS (Cầu Bính, Đồ Sơn, Hòn Dấu, Cát Bà). Chúng không có mô hình/cổng tiếp cận trong phạm vi dựng địa danh của live build này để kiểm chứng quy tắc đặt biển; giữ nguyên biển cũ, có ghi trong audit. Toàn bộ 29 biển trong phạm vi live đã hoàn chỉnh. Không push/deploy/release; không động production; không child agent. Evidence trong E/ bị ignore và không commit. Đã dọn checkout đối chứng và TMPDIR riêng; [Các PID fixture đã thoát](/Users/macstudio/hp-world-work/jobs-out/LMSIGN1/owned-process-final-status.json).

Các bản báo cáo docs/LMSIGN1_REPORT.md, E/LMSIGN1_REPORT.md và jobs-out/LMSIGN1/LMSIGN1_REPORT.md có cùng nội dung.

STATUS: GO
