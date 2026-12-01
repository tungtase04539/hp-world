# D13b — Toàn cảnh Hải Phòng / HLOD

Ngày 25/10/2026. Nhánh `d-horizon`, xuất phát từ `d-cull f1425a07`.
Không push, không phát hành. Bản sao báo cáo theo yêu cầu đặt tại
`C:/Users/Admin/hp-world-work/phaseD/HORIZON_REPORT.md`.

## Nội dung đã làm

Thêm nền địa lý toàn WORLD 54,9 × 31,6 km và vùng đệm 90 × 55 km: phủ đất,
nước, mái nhà và trục đường có tọa độ thật. Không kéo dài một đĩa nhà quanh Nhà hát.
Hình học chơi gần vẫn dùng các bộ dựng hiện có. Vùng chuyển bắt đầu ngoài bán kính
đi được 1.588 m, dùng hai mặt nạ dither bổ sung nhau trong dải 1.598–1.680 m.

475.132 footprint được nướng: 453.532 nhà ngoài lõi trong 839 ô 1 km và 21.600
nhà lõi trong proxy chỉ dùng khi camera cao trên 1.200 m. Khi đó đồ phố dưới pixel
được ẩn; nhà lõi được thay bằng khối nhà có footprint thật, không bị xóa thành đất
trống. 35 mesh cầu/cảng bị bộ cắt lõi loại trước đây được giữ, nướng vị trí/pháp
tuyến/màu vào một mesh xa. Bộ kiểm CPU xác nhận tọa độ và màu không đổi.

Ba mức biểu diễn: lõi chi tiết; khối nhà/đường gộp theo ô; thảm địa lý có mái nhà
và lớp cây dạng heightfield. Proxy lõi là mức bổ sung cho camera stress nhiều km.
Đổi từ đề xuất 3–4 vòng mesh riêng sang một nền thường trú và các ô gần giúp tránh
tăng call như thử nghiệm chia ô 192/256 m của D13. Các cờ culling thử nghiệm D13
vẫn tắt mặc định. `?hlod=0` là đối chứng.

TIER1 giữ tối đa 24 ô nhà; TIER2/3 giữ tối đa 64. Worker tải/giải nén và chuẩn bị
địa hình sau nút vào game. Hàng đợi một tác vụ; bỏ kết quả ô đã đi khỏi vùng cần,
dỡ geometry/material của ô cũ, retry có giới hạn. Mỗi ô hiện dần 0,9 giây. Cả TIER1
vẫn có nền chân trời. Không có yêu cầu tải toàn bộ kho ô khi vào game.

Camera người chơi tăng khoảng cách 36 → 640 m; cao nhất khoảng 610 m khi nhìn
gần thẳng xuống. Ở góc nhìn xiên có thể nhìn chân trời từ khoảng 150–220 m bằng
thao tác thường. Các góc QA xiên cao 300/600 m dùng API camera và được ghi riêng,
không mô tả là người chơi đứng ở khoảng cách 1.750 m. Đi bộ/xe/NPC/giới hạn vùng
chơi không đổi.

Near plane tăng theo độ cao, far 90 km khi nền xa sẵn sàng. Giữ depth tuyến tính
để không phá AO. Sương chỉ giảm thành phần không khí quang; thành phần mưa/mù ENV5
giữ nguyên, kể cả autoQuality near-view. Không đổi kiểu FogExp2. Đèn đêm xa là
emissive nhỏ theo footprint/ô mái, không tạo hàng nghìn light. Mặt nước được kéo
dài nhưng UV sóng vùng gần giữ theo hệ tọa độ cũ. Skirt ngoài vùng nguồn chìm dần
trong haze, không có mép plane hữu hạn nhìn rõ; skirt không phải dữ liệu địa lý mới.

## Dữ liệu, giấy phép và tái lập

- [Overture buildings](https://docs.overturemaps.org/guides/buildings/), release
  `2026-09-23.0`, ODbL. 475.435 bản ghi nguồn giao WORLD; bỏ footprint không hợp lệ,
  quá nhỏ hoặc không nằm trong biên. Chỉ mục STAC giảm truy vấn xuống một phân vùng
  Parquet. Cao độ lấy height/num_floors, thiếu thì suy theo loại; màu mái suy đoán.
- [ESA WorldCover 2021 v200](https://esa-worldcover.org/en/data-access), dữ liệu gốc
  10 m, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), nướng 20 m full /
  40 m lite. © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel
  data (2021) processed by ESA WorldCover consortium. Zanaga et al. (2022),
  [doi:10.5281/zenodo.7254221](https://doi.org/10.5281/zenodo.7254221).
- Đường: hai trích xuất OSM hiện hữu `osm_roads_region.json` và `osm_roads_dt.json`,
  © OpenStreetMap contributors, ODbL. Đường cầu xa thiếu cao độ được xấp xỉ; cầu
  Bính/HVT dựng chi tiết vẫn giữ hình học hiện hữu.

Không dùng hoặc phát hành ảnh vệ tinh thương mại. Raster phát hành là lớp phân
loại màu và mái/đường tự nướng. Có ghi công VI/EN, README và notice công khai
`content/horizon/LICENSE.txt`; manifest cung cấp cơ sở dữ liệu dẫn xuất dạng máy đọc
được, checksum và định dạng nhị phân. Bản đồ đối chiếu nội bộ dùng WorldCover + tim
sông/đường OSM độc lập: `phaseD/horizon-geography.jpg`.

Đối chiếu cho thấy sông Cấm, Lạch Tray, Tam Bạc, Bạch Đằng, cửa biển, Cát Hải và
tuyến Tân Vũ–Lạch Huyện khớp trên mặt bằng. Đình Vũ/Chùa Vẽ hiện bằng footprint
công nghiệp, đường và mép nước nguồn; không nhận là mô hình chi tiết từng bến/cần
cẩu mới. Đồi dùng hệ địa hình hiện hữu, không phải DEM khảo sát.

Nguồn thô bền tại `phaseD/horizon-source/`, không đặt trong thư mục tạm. Kho S3 có
chính sách lưu release hữu hạn; giữ bản Parquet/WorldCover đã trích để tái lập.

```sh
python tools/horizon_data.py --out C:/Users/Admin/hp-world-work/phaseD/horizon-source
python tools/horizon_cover.py --out C:/Users/Admin/hp-world-work/phaseD/horizon-source
python tools/horizon_build.py --source C:/Users/Admin/hp-world-work/phaseD/horizon-source
python tools/horizon_core.py --source C:/Users/Admin/hp-world-work/phaseD/horizon-source
python tools/horizon_palette.py
python tools/horizon_audit.py --out ../horizon-data-audit.json
python tools/horizon_store.py
node tools/check_assets.mjs
```

Asset nặng chỉ ở `assets-storage`; mã chỉ giữ catalog. Full **44.999.952 B**,
lite **33.467.618 B**, 1.684 tệp cả hai bản. Đây là dung lượng cả vùng, không phải
lần tải vào game. Texture GPU ước tính gồm mip: full 62,94 MiB, lite 15,74 MiB.
Ô lớn nhất thường 351 KB nén; proxy lõi riêng 1,91/1,49 MB và chỉ tải khi cần.
SHA tài nguyên cuối: `6fc748d06e09e28d3bfd5fd3ca66cc2aaec644ae`.

## Kiểm tra và số đo

Ma trận cuối: **4 cấu hình phần cứng × 18 góc = 72 cặp trước/sau**, cộng **12 chuỗi
zoom bằng wheel thực**, 3 hướng/cấu hình. Cả bộ **0 lỗi JS/HLOD**. Hash 10 tệp
nguồn/dữ liệu thống nhất giữa các lượt và khớp checkout. Camera cuối các chuỗi đạt
**611,55 m**. Đã xem tờ horizon/xiên/đêm, bản đồ đối chiếu và tour 27 ảnh.

Số thô/ảnh lớn tại `phaseD/horizon-results/`. Chỉ dùng lượt `ship` và bổ sung
`after-oblique`, `after-night`. Các lượt `after-probe*`, `after`, `final`, `accepted`
và `software-*` là thăm dò. Các thử lỗi không được tính vào kết quả.

| GPU / `__hp.tier` | Δcall lớn nhất | Tri lớn nhất A → B (triệu) | Trung vị p50 frame A → B (ms) | Trung vị heap A → B (MiB) |
|---|---:|---:|---:|---:|
| iGPU / 1 | +139 | 2,118 → 2,392 | 16,70 → 16,70 | 361,0 → 445,5 |
| iGPU / 3 | +153 | 3,443 → 3,859 | 17,25 → 16,65 | 450,0 → 626,3 |
| dGPU / 1 | +139 | 2,116 → 2,392 | 16,65 → 16,60 | 367,9 → 454,5 |
| dGPU / 3 | +153 | 3,441 → 3,858 | 16,75 → 16,65 | 721,8 → 609,1 |

GPU thật: **AMD Radeon 890M** và **NVIDIA RTX 4060 Laptop**, ANGLE D3D11; chuỗi
`__hp.gpu` đầy đủ trong JSON. Mốc hướng dẫn khoảng 150 call: TIER1 +139; TIER3
+153, cao hơn mốc 150 ba call (2%). Các góc xiên 150–600 m tăng tối đa **117 call
TIER1 / 43 call TIER3**; trần +153 thuộc camera stress 4.200 m.

Geometry nhà HLOD cao nhất **34,12 / 74,37 MiB** (lite/full), nền **1,71 / 6,71 MiB**,
texture có mip **15,74 / 62,94 MiB**. Chưa tính driver/RT/Worker và phần cầu/cảng
gộp. Lượt nhìn đầu nạp/giải nén **4,54 / 11,30 MB** tile gồm proxy lõi stress, cộng
PNG **3,32 / 3,67 MB**; bộ đếm có tính đọc lại từ cache, không phải lưu lượng đo ở dây.

Max p95 A/B: iGPU T1 **20,9/19,7 ms**, iGPU T3 **232,8/30,8 ms**, dGPU T1
**947,0/22,0 ms**, dGPU T3 **502,9/21,1 ms**. Các đỉnh A lớn thể hiện nhiễu máy
bận; không nhận là tăng tốc. 40 mẫu RAF/góc chưa là p95 ổn định dài hạn. C2 đo lại
yên máy; median quanh 16,6–17,3 ms không đủ chứng nhận hết mọi tình huống tải đầu.

Kiểm tra đã qua:

- Pages + wave7 + HLOD: **88 ca riêng biệt đã đạt**. Lượt đầu 87 pass, 1 skip do
  sparse thiếu `audit/facade_fp.json`; khôi phục đúng blob Git của metadata này,
  chạy lại module `wave7_data`: **10/10 pass, 0 skip**, gồm ca W7D-14 còn thiếu.
- Diag full/lite: **0 JS**, bất biến giao thông/nhân vật đạt; tour **27 ảnh, 0 JS**,
  đã xem contact. Waterbfs **5/5** (mô hình điều hướng hiện hữu).
- Giải nén/hình học/hash: **1.684/1.684**; `check_assets` đủ cả hai bản tại SHA ghim.
- Pages cục bộ: **2.422 tệp**, lớn nhất 24 MiB; hash HLOD/provenance đạt. Chạy thực
  bản đã gỡ chú thích, `assetsrc=pages`, full/lite: **0 JS**, nền và ô gzip nạp được.
  Đây là smoke CPU-only, không dùng làm số GPU.
- TIER1/Android near-view CPU-only: **51/51 ô fabric hiện**, clear-air density
  0,0012 giảm còn dưới 0,0001 khi lên cao; **0 JS/HLOD**. Kiểm đúng nhánh tiết kiệm
  chất lượng, không dùng số SwiftShader làm hiệu năng.

Tờ nhanh: `phaseD/horizon-quick-dgpu-full.jpg`; đủ 8 góc:
`horizon-horizon-{igpu|dgpu}-{lite|full}.jpg`; xiên/đêm: `horizon-oblique-*.jpg`;
tour: `horizon-tour-contact.jpg`; bản đồ: `horizon-geography.jpg`.
Số bền: [từng góc](horizon-measurements.csv), [tổng hợp](horizon-summary.json),
[kiểm dữ liệu](horizon-data-audit.json), [near-view điện thoại](horizon-mobile-regression.json).

Đối chứng `hlod=0` dùng cùng mức camera mới để so độ phủ; mức chơi cũ 36 m được ghi
riêng. Tám góc D13 giữ vị trí/góc nhìn, chụp ngày để so địa lý; thêm hai đêm nhìn
xuống và hai đêm nhìn chân trời. NPC/đồ động không phải đối tượng so pixel-identical.

Phép đo frame là khoảng cách RAF trong vòng game thật; call/triangle là main scene
pass tắt shadow khi đếm. Không gọi đó là GPU timer hoặc tổng call của hậu kỳ/bóng.
Heap là số Chrome API của trang; geometry/texture HLOD là ước tính buffer, không phải peak
VRAM WDDM, không bao gồm Worker/driver/RT. Không dùng số SwiftShader làm hiệu năng.

Máy có nhiều tác tử CPU và tác vụ GPU trên adapter còn lại. Mỗi adapter vẫn chỉ
có một Chrome phần cứng qua gpulock. Không suy ra FPS trên máy yên từ p95 lô này;
C2 cần đo lại yên máy. Các server QA dùng 9794–9799, tự tắt qua trap; Chrome đóng
trong finally. Không dùng cổng 9600–9699.

## Giới hạn còn lại

WorldCover là lớp phủ đất năm 2021; đất lấn biển/bến mới cần nguồn cập nhật trước
khi chứng nhận chi tiết hiện trạng 2026. Cao nhà, mái, rừng và cầu xa thiếu dữ liệu
là xấp xỉ có nguồn/heuristic, không phải đo đạc. Kiểm mặt bằng nguồn mở không thay
thế duyệt chi tiết từng cảng/công trình. Số hiệu năng cần C2 xác nhận trên máy yên.
