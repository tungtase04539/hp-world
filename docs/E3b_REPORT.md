# E3b — dữ liệu công trình, 2026-11-05

Phạm vi giữ: #8, B, A và 10/16 ứng viên của D. C đã thử rồi revert.
Bắt đầu 11:47 UTC; ngừng việc mới muộn nhất 14:02 UTC. Phần kiểm runtime/suite/ảnh được cập nhật bên dưới.
Base thực tế trong hộp là `2db3ee0` (`base`, nhánh `main`), không có ref `noibo`
hay lịch sử trước snapshot. Mọi đối chiếu phạm vi dùng commit đó; không suy diễn
E3 đã vào từ tên hàng đợi. Không sửa tệp E3, CITYX hay renderer công trình.

## Base và tái lập

Đầu vào `/work/attach/osm/` được chép vào `tools/` (gitignored). Bộ test toàn bộ
chạy trên bản riêng `/work/base-ro`, chưa sửa. Hai lượt chuỗi năm bước chạy trước
mọi sửa bộ sinh, bốn SHA-256 trùng nhau. Bản tái sinh cho so sánh dữ liệu/ảnh ở
`/work/base-regen`; bản test toàn bộ vẫn là snapshot ban đầu.

| Output | SHA-256 base tái sinh |
| --- | --- |
| audit/facade_fp.json | 58ddc3f9ea321d51af1c114dc04db129432394ce8a3266c16a698e4d04dd2314 |
| js/buildings_real.js | 7d54add742265ef92011e3805777806a088884aa99ca30e9ea24d3a0be7f131a |
| js/herokit_data.js | f74648f0753c4f3b95a124f04546130823b244e38f134cac86dabb90cff0cd2a |
| js/view_evidence.js | 723ba8aae2b2ee2ef7f8c84a6f01b4764b8c798e9e83fe2f28963d7bdc69fa04 |

44.032 nhà trước/sau, không thêm/xoá, chỉ hai nhà đổi thuộc tính; không đổi hình
học, `RB_PARCELS` hay `RB_HERO_CARRY`. Các hash khớp cả probe host được cung cấp.

| Tâm diện tích (m) | Drift | Nguyên nhân có sẵn trên base |
| --- | --- | --- |
| −609,5; −290,4 | Tầng 2 → 1, trường tầng vân tay | J5 pano_533: collectFP sửa một tầng; FP_PIN_V2 chỉ tăng trọng số tầng; bước 11 applyFP |
| −519,4; −902,2 | Palette tường 16 → 8, các trường vân tay | J5 pano_331: trọng số quan sát h090 tăng lên 3; mapFacadeFP/applyFP |

Số đo gốc: `e3b/base_{committed,regen}.json.gz`, `base_drift.json.gz`,
`base_proof.json.gz`, `base_dump*.json.gz`, `chain_base_{1,2}.txt` trong evidence.
`tools/qa/e3b/rb_table.mjs` ghép theo tâm diện tích làm tròn 0,1 m, so thêm hash
đỉnh, cạnh, edgeCover và toàn bộ vân tay; không dùng RB index làm danh tính.

Thống kê chưa được ghi lại trong file sinh cũ cũng dịch ở các bước kiểm mặt
nước/lấp lõi: gap_veto_water 1171 → 1177, gap_veto_pano 301 → 298,
gap_veto_noev 2393 → 2390, open_cores 219 → 218. Chúng không tạo thêm drift
hình học. Không có dump của lượt tạo file cũ hay lịch sử để quy về commit cũ;
không gán các dịch chuyển này cho E3 khi không có bằng chứng đó.

Commit base riêng: `b1892b4`.

## Test tái hiện trước sửa

`tests/e3b_buildings.test.mjs` được commit trước mọi sửa dữ liệu. TAP trên base
tái sinh ở `e3b/tests/e3b-base.tap`: 5 test, 0 pass, 5 fail.

```text
not ok 1 - E3b #8: ba footprint bệnh viện giữ nền, đúng tầng chủ dự án và mái bằng
  1019670903: 2 tầng, cần 15–18
not ok 2 - E3b A: toàn bộ hero keep có số phận, không còn mất không giải thích
  2 !== 0: bank (499.3,-266.8), office (582.4,-235.9)
not ok 3 - E3b B: cổng pano_153 khớp tường, mở đủ bề rộng và world dùng helper
  chưa có helper mở khe tường mỏ neo
not ok 4 - E3b C: dãy lô nhỏ Trần Phú ở mặt phố, thân khách sạn còn phía sau
  footprint 8804.400521 m² chạm dải mặt tiền
not ok 5 - E3b D: footprint Hoàng Diệu được giữ, lỗ vùng giải toả ôm cả nhà cộng 1,5 m
  chưa có vùng giải toả dùng chung
```

Sửa cách đo trong gợi ý: tâm diện tích OSM 1019670902 là (−944,632; 523,379);
(−949,303; 528,654) là trung bình đỉnh. Test ghép theo tâm diện tích, cùng công
thức bộ sinh. OSM 737465374 có tâm diện tích (689,452; −230,584).

## Nhật ký mảnh

| Mảnh | Commit | Giữ / revert | Số đo từ output |
| --- | --- | --- | --- |
| Base tái sinh | b1892b4 | Giữ | 2 thay đổi thuộc tính J5, 0 hình học |
| Test tái hiện | 9138149 | Giữ | 5/5 fail trên base; TAP lưu trước sửa |
| #8 bệnh viện | c7ac2de | Giữ | 3 footprint, tầng 16/7/10 |
| B cổng | 9d353b9 | Giữ | Cổng loại 4 snap; mở tường, giữ collider |
| D thử 13 nhà | 1d2e192 | Revert e22a2b3 | view_evidence đổi 8 byte; c4f47ac2 lệch tâm 2,024967 m > 2 |
| D giữ 10 nhà | ceb8877 | Giữ; runtime 10/10 sống | +10 RB, không đổi view_evidence |
| C carve Trần Phú | 350f4ef | Revert 68514d0 | 14 lô có ảnh, thân 6 tầng; keepGone 2→3, mất cổng loại 1 |
| D giữ ID nội thất | 912b159 | Giữ | 71 nội thất và 4.785 entry CITYX giống base |
| A hero keep | a26eefb | Giữ | retired 2, unexplained 0; không đổi RB |
| QA | 4dd0ccf, c53e934, 33bda5a, 56e392a, 19c1e9b | Giữ | Chuỗi, bảng, rays, scope, một phiên chụp nhiều góc, đo runtime |

Các patch đầy đủ và commit revert nằm ở `evidence/pieces/`; không squash/amend/rebase.
Đính chính mô tả commit thử/revert C: **view_evidence thực tế không đổi**.
Lý do loại đo được là keep thứ ba mất và cổng thường bị xoá; câu dự đoán về
đổi che khuất trong message commit thử là sai, đã đính chính ở 19c1e9b.

## #8 — bệnh viện

Override OSM theo quyết định chủ dự án ngày 2026-11-04, áp cuối sau applyFP,
kiosk và mọi luật tầng. Nhận diện UUID Overture từ hình học OSM; không sao chép
thẻ name/brand. Bảo toàn geometry, palette và style gốc; xoá thuộc tính cửa hàng
bị tia xa gán nhầm, mái flat-parapet. Không sửa anchor_bvqt của fabric=proc.

| OSM way | Diện tích OSM / RB (m²) | Tầng trước → sau | Mái trước → sau | Style giữ |
| --- | --- | --- | --- | --- |
| 1019670902 | 1072.484 / 1069.830 | 4 → 7 | flat-parapet → flat-parapet | 6 → 6 |
| 1019670903 | 2043.484 / 2035.717 | 2 → 16 | flat-parapet → flat-parapet | 6 → 6 |
| 1019670904 | 434.816 / 435.105 | 4 → 4 | hip-tile → hip-tile | 6 → 6 |
| 1019670905 | 741.203 / 741.190 | 5 → 10 | flat-parapet → flat-parapet | 3 → 3 |

**Giới hạn runtime phát hiện ở T3:** 1019670903 và 1019670902 sống ở 16/7 tầng;
1019670905 có 10 tầng trong RB nhưng dead=1 do claim overlap 32,4723% > 20%.
Khối 10 tầng chưa hiện đúng trong game; giữ riêng việc giải quyết claim. Không sửa
ngoài hai vùng world được phép để né guard.

1019670904 có nền RB thật trên base này và giữ nguyên 4 tầng/mái ngói; không tự
nâng khối chưa có quyết định. Uint8 chứa được các tầng mới, luật tallObs 6–45
không tác động override cuối. Dấu helipad vẫn mở, thuộc renderer ngoài phạm vi.

## B — cổng pano_153

Offset trước 0.104694120 m → sau 0.004694797 m; sai số còn lại do lượng tử cổng 0,01 m. Góc sau lệch 0.000772°.

Cổng `[576.97,-461.03,-3.1379,7,4,0,1,1]`; tâm theo chiều dài tường s=76.961131 m. Khe thực [72.441131, 81.481131] m (w/2+1,02 mỗi phía), bao luôn trụ cổng rộng 1 m và dư 2 cm tránh cap trùng mặt.

`cbWallPieces` dùng cùng cổng RB; namespace import thiếu export thì không mở
khe. Wall/plinth/cap dùng pieces, trụ đầu cuối lùi vào tường để sát trụ cổng.
Collider và FEATURED_CLEAR vẫn theo polyline đầy đủ; cánh cổng đóng như trước.
Test thuần Node kiểm helper và source world; chứng cứ mesh thật ở phần runtime.

## D — quyết định từng footprint Hoàng Diệu

`missing.mjs` được chạy lại trên cây base tái sinh; `candidate_support.mjs`
dùng cùng 5 tia/cửa sổ near-mid, rồi đối chiếu ghi chú pano_016–019. Một quan
sát đủ điều kiện cần ít nhất 2 tia chạm footprint nguồn. Chỉ phục hồi nếu có
≥1 near hoặc ≥2 mid với style nhà được chỉ định. Tầng là trung vị trọng số
floorsSure: chắc=1, chưa chắc=0,35, kẹp 1–4; bảng dưới ghi số trước khi kẹp.

| UUID (8 ký tự đầu; UUID đầy đủ ở fixture) | Near / mid | Trung vị → tầng giữ | Quyết định / qua bước |
| --- | --- | --- | --- |
| b154c40a | 2 / 7 | 2 → 2 | Giữ; qua dedup, clip_road, photo veto, kiosk; runtime xem dưới |
| ebeef31a | 2 / 1 | 1 → 1 | Giữ; qua dedup, clip_road, photo veto, kiosk; runtime xem dưới |
| 504611d2 | 0 / 1 | 5 → — | Không giữ: chỉ 1 mid |
| 3d3238c2 | 4 / 2 | 1 → 1 | Giữ; qua dedup, clip_road, photo veto, kiosk; runtime xem dưới |
| 92f64862 | 0 / 6 | 3 → 3 | Giữ; qua dedup, clip_road, photo veto, kiosk; runtime xem dưới |
| 3fb39c35 | 3 / 9 | 3 → 3 | Giữ; qua dedup, clip_road, photo veto, kiosk; runtime xem dưới |
| 336f12fd | 0 / 2 | 1 → 1 | Giữ; qua dedup, clip_road, photo veto, kiosk; runtime xem dưới |
| 4b26e8e6 | 0 / 2 | 1 → 1 | Giữ; qua dedup, clip_road, photo veto, kiosk; runtime xem dưới |
| a37bcd1b | 0 / 5 | 4 → 4 | Giữ; qua dedup, clip_road, photo veto, kiosk; runtime xem dưới |
| c4f47ac2 | 0 / 2 | 4 → — | Không giữ: clip_road; thử sát kerb đổi view_evidence |
| 50cf7d58 | 0 / 3 | 4 → — | Không giữ: clip_road; thử sát kerb đổi view_evidence |
| 4072fe1a | 0 / 1 | 5 → — | Không giữ: chỉ 1 mid |
| 629175d6 | 0 / 2 | 5 → 4 | Giữ; qua dedup, clip_road, photo veto, kiosk; runtime xem dưới |
| 79c395a0 | 0 / 2 | 3 → 3 | Giữ; qua dedup, clip_road, photo veto, kiosk; runtime xem dưới |
| 8f1252b0 | 0 / 2 | 4 → — | Không giữ: clip_road; thử sát kerb đổi view_evidence |
| cd296670 | 0 / 0 | — → — | Không giữ: ngoài HD, pano_071 không có hỗ trợ 016–019 |

Hai nhà 4 tầng có lý do riêng: a37bcd1b có quan sát construction 4 tầng chắc
(pano_018 h090); 629175d6 có 5 tầng chắc pano_019 h045 thắng quan sát 3 tầng
chưa chắc, nên kẹp xuống 4 theo phạm vi được giao. Hai nhà 1 tầng 336f12fd và
4b26e8e6 có hai mid chắc cùng 1 tầng. Danh sách từng oi/heading/sure ở
`hd_support.json`, `hd_decisions.json`, fixture và `measurements.json`.

c4f47ac2 và 50cf7d58 nằm sát mép vùng nên không bị drop_cleared theo tâm,
nhưng clip_road với facadeLine 10,14 m của way 37859432 xoá chúng. Lượt thử
13 nhà dùng ngoại lệ sát kerb; cả chúng và 8f1252b0 riêng lẻ làm đổi phép che
của gen_view_evidence. Không sửa generator dùng chung, không ghim output cũ;
revert lượt 13 nhà rồi chỉ giữ 10 nhà có output ảnh byte-identical.
cd296670 thuộc pano_071, ngoài Hoàng Diệu; missing đọc thêm pano_534 nhưng
không có hỗ trợ 016–019, và kế hoạch wave 7 gọi lô này là trống.

`hdzone.js` là nguồn duy nhất của trục/vùng; HD_KEEP chỉ khoét từng footprint
lượng tử chính xác cộng 1,5 m. Giữ vùng cũ cho veto nhà sinh/nguồn ngoài danh
sách để không lấp bãi. Nhà giữ không bị nới/snap thành khối mới. Trace từng
bước ở `hd_survival.json` và `chain_hd10.txt`; không phải bỏ toàn bộ luật dedup
hay photo veto. Đá vụn, tường dở và khối showroom kiểm toàn footprint xoay;
các hệ cây/props khác dùng lưới footprint sống sẵn có. Kiểm lưới 2 m xác nhận
vùng không đổi ngoài các lỗ. Bãi phía sau giữ mở.

## C — lượt carve đã bỏ

A3d không có row trong split dump: widthM vân tay gộp=60 m ⇒ ngưỡng cạnh 120 m;
cạnh dài nhất 103,381 m không đạt, nên thoát ở best<=0 trước rec.skip. Miễn trừ
OSM có tên/hero nằm ở bước sau; không mở miễn trừ đó cho khối khác.

Thử carve đúng OSM 737465374 theo tên/geometry Phố Trần Phú (way 620759667),
sâu 15 m sau facadeLine. Dùng planRowCuts/splitPolyAtCuts; ánh xạ lại từng lô,
không dùng RB index/ROADS_DT index. Kết quả lượng tử từ metadata:

- 16 dải, bề rộng kế hoạch 5.819871 m; 14 lô có ảnh, 2 dải không có tia được để sân.
- Thân còn 7866.470 m², 6 tầng (không dưới OSM 5), fingerprint hotel_tower cho RS.HOTEL; test C đạt trong lượt thử.
- Tầng 14 lô có ảnh: 3, 3, 3, 3, 4, 4, 3, 3, 3, 3, 3, 3, 4, 4.

| Quan sát tháp thực sự hit thân | Độ sâu | Tầng | Sure | Trọng số |
| --- | --- | --- | --- | --- |
| pano_230 h090, oi 14651 | near | 9 | 0 | 0.385148 |
| pano_230 h135, oi 14652 | mid | 6 | 0 | 0.242983 |
| pano_230 h135, oi 14653 | mid | 6 | 0 | 0.235275 |

Far 11/9 trong các ghi chú được xét nhưng không hit thân sau phép carve này;
không dùng chúng để tự nâng tháp. Tia cao được cho nhìn qua riêng dải thấp mới,
giữ các footprint lân cận làm vật chắn. Lô mới có vân tay riêng, nhưng nhiều lô
cùng nhận một quan sát rộng: hạn chế chất lượng cần rà ảnh thật trên host.

Lượt thử làm keep khách sạn `[6895,-2306,6,…]` mất đối sánh tâm (keepGone 3),
dù thân thật còn. Đồng thời xoá một tường và cổng loại 1 tại (651,26;−263,68).
Contract carry hiện chỉ dành store; không đổi renderer/gen_herokit ngoài danh
sách retired, không giả carry khách sạn thành store và không retired nhà còn
bằng chứng. Vì vậy revert. `view_evidence` vẫn nguyên hash; scope trượt vì
cổng thường. C hiện là TODO có số đo, không tuyên bố frontage đã sửa.

## A — số phận hero keep

| Fate | Số dòng |
| --- | --- |
| replaced by photo | 102 |
| kept | 293 |
| duplicate building | 13 |
| carried | 19 |
| retired | 2 |
| park pavilion | 0 |
| unexplained | 0 |

Tổng 429. Đây là phân loại độc lập theo từng dòng, không phải HERO_META.kept=81
(chỉ nhánh fallback). HERO_META: keepGone=2, keepRetired=2,
keepUnexplained=0; tests/wave7_data chỉ đổi đúng assertion <=5 thành ==2.

| Tâm / chương trình | Nguyên nhân đo được và quyết định |
| --- | --- |
| (499.3, -266.8) / bank | E3b 2026-11-05: syn_in_20997802 bị PHOTO_VETO_HAND tại pano_338_h000 (dump: area 57 m²). Ảnh mô tả nút giao thoáng/cây và ki-ốt 1 tầng, không khối ngân hàng 4 tầng tại tâm keep; không có footprint thật chứa điểm này. |
| (582.4, -235.9) / office | E3b 2026-11-05: không footprint Overture chứa điểm; footprint gần nhất cách 14,5 m. Điểm cách mép công viên OSM 242184456 5,252 m, bước 8b rawParkDist < 6 không cho nhà SINH. Pano_195 h045/h090 thấy tháp xa qua dải cây; không có sightline_195 trong đầu vào, không phục hồi văn phòng tại tâm cũ. |

Không có lịch sử trước snapshot để xác nhận commit lịch sử làm office biến
mất. Phân biệt rõ: đo được không có nền nguồn tại điểm, park margin chặn nhà
sinh, và ảnh chỉ thấy tháp xa; **không** gán nguyên nhân cho sightline pano_195
vốn không có trong đầu vào. Không sửa audit/herokit_keep_v1.json. Sau B/D và
C đã revert, không có keep thứ ba mất.

## Giữ ID nội thất khi thêm nhà

Lượt suite trước chỉnh thứ tự phát hiện lỗi mới `reviewed experiences use real
activity anchors on reachable land`: `shop-opera` / `mall-central` dùng rb-20832 /
rb-4191, trong khi thêm đa giác HD làm dịch thứ tự RB01 (đa giác trước chữ nhật).
Commit `912b159` đưa các nhà mới xuống đuôi từng mục và chuyển bốn chữ nhật cũ
**trong vùng HD** xuống cuối để bù phần đa giác. Không sửa content, renderer,
seed, footprint hay thuộc tính. `identity.mjs` xác nhận toàn bộ 71 mục nội thất
trùng JSON, hai nguồn khám phá khớp vị trí; 4.785 entry vùng CITYX trùng cả thứ
tự và dữ liệu, SHA-256 `f21a34eaa04343e4328ad6241786d3e328f040606abd2e1f0aa489b2507e25f4`.

Test discover chạy lại đạt; bộ suite toàn bộ chạy lại trên thành phần đã sửa.
`order_only.json` xác nhận bảng từng nhà trước/sau sửa thứ tự bằng nhau hoàn
toàn. Ảnh T1 đã chụp trước chỉnh thứ tự này (cùng geometry/seed/thuộc tính);
T3 ngày/đêm và diag cuối chạy sau chỉnh thứ tự. Không gọi ảnh T1 là xác nhận
ID nội thất; phần đó có test và runtime T3 riêng.

## Phạm vi và chuỗi cuối

44,032 → 44,042 RB: thêm 10, xoá 0, đổi 3 nhà cũ. Tất cả 13 thay đổi trong vùng mục tiêu; ngoài vùng 0 (trần 220). Không có RNG cascade. Ngoài r1550: 0; CITYX r>1600: 0.

RB_PARCELS chỉ đổi một cổng kind4; walls và version giữ nguyên. audit/facade_fp.json và js/view_evidence.js byte-identical. world.js thêm 21 dòng, xoá 25 so với 2db3ee0, trong hai vùng được phép. Không sửa các hunk E15 hay tệp bảo vệ.

Hai lượt chuỗi cuối cho hash giống nhau (`determinism_final.json`):

| Output | SHA-256 cuối |
| --- | --- |
| audit/facade_fp.json | 58ddc3f9ea321d51af1c114dc04db129432394ce8a3266c16a698e4d04dd2314 |
| js/buildings_real.js | ca8a037e13bc03c28fced594c7fc5060ba576ddeea934fb2075d7252931f5770 |
| js/herokit_data.js | 6daf400c421e0705bfd064a6cb5f91e8e387cf74b8fa985565f825fc48e5675d |
| js/view_evidence.js | 723ba8aae2b2ee2ef7f8c84a6f01b4764b8c798e9e83fe2f28963d7bdc69fa04 |

`RB_B64` sha256 mới cho E6: `bafd1586771a7ce672c917e1f64fe6214c2975f011da2bafd96c6ebc033a1749`. Không sửa payload/manifest CITYX.

## Kiểm tra, runtime và ảnh

| Kiểm tra | Base | Final |
| --- | --- | --- |
| check_herokit | 718/718 | 718/718, rbHash 5dc41163 |
| waterbfs | 5/5 | 5/5 (map/water không đổi) |
| E3b riêng | 0 pass, 5 fail | 4 pass, 0 fail, 1 TODO C đã revert |
| Toàn suite | 1590 test, 1555 pass, 19 fail, 13 skip, 3 TODO | 1595 test, 1558 pass, 20 fail, 13 skip, 4 TODO |
| diag | Mọi thực thể OK, 0 lỗi JS | Mọi thực thể OK, 0 lỗi JS, exit 0 |

TAP riêng cuối là `tests/e3b-final.tap`, whole suite là `tests_base.txt` và
`tests_final.txt`. Không sửa, bỏ qua hay ghim lại test hiện có. Lượt whole
trước sửa ID nằm ở `tests_final_pre_order.txt`: lỗi discover mới đã được sửa
và đạt ở whole cuối, đúng như kiểm riêng `tests/order-fix.tap`.

**Không gọi whole suite là xanh.** So trực tiếp hai log đầu: 19 tên lỗi kế
thừa và một tên thêm `200 legal self-play plies per level from varied legal
positions`. Lỗi thêm là assertion thời gian `r.elapsedMs <= r.timeCap + 16`,
không phải nước cờ sai. Chạy lại nguyên test, nguyên lệnh trên cây base chưa
sửa cũng trượt đúng assertion (0 pass/1 fail); trên final chạy lại đạt
(1 pass/0 fail). Mã AI, luật cờ và test byte-identical với base. Vì vậy đây là
bất ổn thời gian đã tái hiện trên base; không có lỗi mới được xác nhận do E3b.
Bằng chứng giữ riêng `tests/chess-{base,final}-recheck.tap`,
`chess_recheck.json`; không sửa hoặc thay thế các log whole ban đầu.

Các tên lỗi kế thừa của whole suite:

- `20 L3 middlegame searches: slice p95 <=8ms and max <=16ms`
- `first page code transfer delta stays under 10 KiB and art references have provenance`
- `full/N1_Nam: design, bytes, masks, normals, size, deterministic export and 5 animation times`
- `full/N1_Nu: design, bytes, masks, normals, size, deterministic export and 5 animation times`
- `lite/N1_Nam: design, bytes, masks, normals, size, deterministic export and 5 animation times`
- `lite/N1_Nu: design, bytes, masks, normals, size, deterministic export and 5 animation times`
- `rendered guest reminder waits for its trigger and respects snooze`
- `resize uses premultiplied alpha and dilation does not grow cutout coverage`
- `rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice`
- `save reminder waits behind cinematic and dismisses normally after ride without intercept deadlock`
- `tests/a12_n2_split.test.mjs`
- `tests/a13_2d.test.mjs`
- `tests/a16a_facade.test.mjs`
- `tests/a4_cde_art.test.mjs`
- `tests/act1_chess_look.test.mjs`
- `tests/gfx_xb1_gate.test.mjs`
- `tests/ld_queue_frontage.test.mjs`
- `tests/ld_queue_server.test.mjs`
- `tests/ui3_brand.test.mjs`

Nhóm này gồm phụ thuộc/asset không được gửi vào hộp, đường Chrome Windows
trong test cũ, giới hạn bộ nhớ và kiểm thời gian; chi tiết lỗi nguyên văn vẫn
ở log. J5 331 và J5 533 hiện qua assertion sau sinh lại nhưng giữ TODO;
J5 355 vẫn trượt assertion fence, giữ TODO như base. Test liên quan chạy đúng
net/register đạt 24 pass/0 fail/3 TODO; lần gọi đầu thiếu register báo thiếu
package three được giữ log, không cài gói.

Runtime dùng `window.__hp.world.rbData.dead` và `world.fabric.at` trong cùng
phiên chụp; `diag_probe.mjs` chạy nguyên nội dung tools/diag.mjs, chỉ đọc thêm
RB/claim trước khi đóng cùng Chromium, không sửa diag gốc. Kết quả:

- T1, T3 ngày và T3 đêm: đủ 10/10 nhà HD, dead=0, fabricAt trỏ đúng nhà;
  không có instance hd_rubble giao footprint+lề 1,5 m.
- Tường cb_wall_dbp: base có 9 box và xuyên khe; final có 10 piece/box,
  không box nào chạm khoảng mở. Helpers và mesh thật cùng xác nhận khe.
- 1019670903 sống 16 tầng, 1019670902 sống 7 tầng. 1019670905 lưu 10 tầng
  nhưng dead=1, fabricAt=-1: tổng claim overlap 0,3247232472 > 0,2.
  Riêng hull cell civic kế cận đã phủ 84/271 mẫu = 30,9963%, đủ gây veto;
  tâm không nằm trong claim nên chỉ nhìn claimAt(tâm) sẽ bỏ sót nguyên nhân.
  Không tuyên bố khối 10 tầng hiện đúng. Giữ sửa tầng dữ liệu; phần claim
  cần việc riêng vì world chỉ cho sửa vùng HD/cbWallRun. Không đổi hình học
  hospital để lách claim. Raw: `diag_runtime.json`, `hospital_cell_overlap.json`.

Ảnh: đúng một game-shot smoke base, sau đó 6 boot của shots.mjs. Mỗi cây:
T1 ngày 11 góc, T3 ngày 11 góc, T3 đêm 4 góc; tổng 26 base + 26 final.
Tất cả teleports tương ứng bằng nhau. Danh sách đầy đủ và frame check trong
`base-t1/`, `base-t3/`, `base-night/`, `final-t1/`, `final-t3/`, `final-night/`
(shots.json mỗi thư mục). T1 base không ghi vị trí camera sau hội tụ, nên chỉ
khẳng định cùng teleport/đợi; camera collision có thể ảnh hưởng góc phố sát nhà.

| Spot | T1 ngày | T3 ngày | T3 đêm |
| --- | --- | --- | --- |
| hospital | base/final | base/final | base/final |
| gate | base/final | base/final | — |
| tranphu-h180, tranphu-h225, tranphu-top | base/final | base/final | base/final |
| hd-016-h000, hd-017-h045, hd-019-h000, hd-top | base/final | base/final | — |
| hero-bank, hero-office | base/final | base/final | — |

`quality/e3b/` có 26 PNG ghép trái base/phải final và 10 crop nearest-neighbour
200%; `crops.json` ghi từng rectangle, scale và teleport. Crop bệnh viện gồm
cả tháp; crop cổng gồm hai mép khe. Không xuất ảnh Street View hay satellite.
Mọi lượt không có pageerror. T1 không request hỏng. T3 có asset full split,
horizon/audio thiếu trên cả hai cây (hộp chỉ cấp lite); các đường audio phát
sinh khác nhau giữa lượt đều được đối chiếu vắng ở cả base và final, không
phải asset mới của E3b. Không lấy exit 1 do thiếu full asset làm bằng chứng
chất lượng full đã đạt, không đo/kết luận FPS hay thời gian khung.

## Tự phê bình và còn mở

- Chưa sửa frontage Trần Phú; C đã revert do hai contract kể trên.
- Ba ứng viên có ảnh sát đường còn mở vì bất biến view_evidence; hai ứng viên
  chỉ một mid và cd296670 không đủ căn cứ để phục hồi.
- Helipad marking chưa làm; renderer ngoài phạm vi.
- Claim chồng footprint 1019670905: tầng 10 đúng trong RB nhưng chưa được dựng;
  cần xử lý ở khu vực runtime/claim ngoài phạm vi E3b được phép.
- Ảnh T1/T3 cho thấy bệnh viện nổi cao và có nhịp cửa sổ/parapet, nhưng mặt đứng
  vẫn dùng mô-đun lặp khá đều, màu/shadow tối và chưa thể hiện chi tiết riêng từng
  cánh bệnh viện. Khe cổng sạch ở phần thấy được; cây và overlay che một phần xà.
  Dãy Hoàng Diệu mỏng, mái/cao độ khác nhau và sân sau còn mở; pano_016 h000
  hiện bị hai nhà sát máy che mạnh, cần host kiểm camera và ảnh thật. Chưa thể
  kết luận flicker từ ảnh tĩnh CPU. Một số thời điểm mây/bóng khác dù cùng timefreeze,
  nên không quy toàn bộ chênh sáng giữa ảnh cho dữ liệu nhà.
- Hộp chỉ có asset lite; T3 giữ tier renderer nhưng harness ánh xạ những GLB
  lite có sẵn, còn các full split/horizon/audio thiếu. Không kết luận FPS hay
  thời gian khung từ SwiftShader. Ảnh 640×360 có overlay nhắc hướng dẫn kế thừa.
- Một lần điều phối cuối khởi động diag sớm trong khi generator đang kết thúc;
  đã kiểm tiến trình và dừng điều phối tiếp cho tới khi chuỗi xong. Hash cuối
  xác nhận trùng; không lấy bất kỳ thời gian chạy nào làm bằng chứng hiệu năng.
- Claude re-records `tools/qa/cityx_flagoff_expected.json` on the host at merge if WORLD1 has pinned it (core buildings changed).
- host still runs `tools/tour.mjs` and real-GPU shots at the hospital, pano_153, Hoàng Diệu pano_016–019 and Trần Phú pano_230/231.

STATUS: PARTIAL: giữ dữ liệu bệnh viện 16/7/10, B, A và 10 nhà D; còn runtime khối 10 tầng, C và ba ứng viên HD đủ ảnh bị loại; test thời gian cờ bất ổn đã tái hiện trên base.
