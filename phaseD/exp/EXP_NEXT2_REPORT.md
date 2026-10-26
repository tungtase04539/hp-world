# EXP-NEXT2 — 26/10/2026

Nhánh riêng **d-expand3**, base d-expand2 `570f4120`. Không gộp vào bản phát hành,
không push/deploy, không đổi ASSETS_SHA, không tạo tác tử con.
Đã đọc CLAUDE/KNOWLEDGE, EXP_NEXT và DATA/ENGINE/INT/LIFE/FACADE/TILE_CONTRACT;
DATA/FACADE/CONTRACT thiếu trong checkout được đọc tại thư mục chung
`C:/Users/Admin/hp-world-work/phaseD/exp`.

## Đã làm trong lượt này

- **`d9455e2e` — liên tục giao thông:** đổi tập ô resident không còn xoá toàn bộ
  quần thể và giả thành teleport. Ánh xạ cạnh theo hình học có hướng, cao độ,
  bề rộng/vỉa và quy tắc làn; giữ nguyên đối tượng, vị trí, vận tốc và remap cạnh
  trước/sau khi chúng còn nguyên. Cạnh đổi/chia nhỏ, khóa trùng không rõ quyền,
  ô mất hoặc tác tử đang giữ reservation nút/băng đường được thu hồi an toàn.
  Dùng cùng D16, cùng mesh/instance buffers; không tăng trần tác tử.
- **`850c6602` — phép đo và TIER0:** cho phép ép TIER0 trên localhost có `qa=1`.
  Tour ghi calls/tam giác qua toàn bộ các pass trong từng khoảng RAF, khôi phục
  `renderer.info.autoReset` trong finally; thêm heap JS khi Chrome hỗ trợ.
  Không suy số geometry/texture hay heap thành VRAM.
- Gói QA chứa báo cáo này bổ sung hồi quy cạnh trước/sau đổi chỉ số và thay
  luật một chiều: giữ cạnh nguyên, loại tác tử có tuyến cũ không còn hợp lệ.

Mỗi gói cập nhật KNOWLEDGE §10. Dữ liệu đường/nhà/vỉa, shell TTTM trung tính
và cửa nối INTERIOR kế thừa d-expand2, được kiểm lại. Không thêm nguồn địa lý,
không sửa tay mapdata và không bịa chiều cao/cầu; vẫn dùng dữ liệu sinh bằng tools.
Không thêm tên/logo/màu nhận diện thương hiệu, ảnh hay asset bên thứ ba.

## Kiểm chứng

- **109/109 test đạt**, không skip: 38 NEXT/LIFE/FACADE/LM/traffic rules,
  30 engine/Worker/sidewalk/HLOD, 25 DATA/NPC policy/clearance,
  11 runtime traffic/review, 3 INTERIOR, 2 QA TIER.
- `waterbfs.mjs`: cả 5 đích tới được.
- `diag.mjs` lite **TIER0** và full **TIER3**: đạt, **0 lỗi JS**;
  các bất biến traffic được kiểm đều bằng 0 tại thời điểm diag.
- Tour thực TIER0 và TIER3: mỗi lượt 5 điểm NVL, mall, cửa mall, LHP, hai tháp;
  mọi kiểm traffic đạt, có tác tử vùng mới, vào/ra đúng INTERIOR mall.
  **0 lỗi JS, 0 lỗi tile**; dispose: 0 ô / 0 byte / 0 tam giác,
  cả 4 registry rỗng. Đây là prefetch + teleport, chưa phải hành trình liên tục.
- Cú pháp module thay đổi và `git diff --check` đạt.
- Kiểm tích hợp CPU toàn bộ **735 ô + 520 mẫu tuyến OSM mỗi TIER**, 2.919 điểm
  khớp đường lõi trong sai số 1 m; đủ bốn TIER, không lỗi, nạp = dỡ.

| TIER | Ô tối đa | Byte tile tối đa | Tam giác tile tối đa | Nạp = dỡ |
|---|---:|---:|---:|---:|
| 0 | 4 | 6.038.456 | 29.901 | 1.626 |
| 1 | 9 | 12.730.252 | 62.427 | 2.302 |
| 2 | 16 | 24.238.060 | 138.418 | 3.036 |
| 3 | 25 | 36.312.372 | 207.832 | 4.279 |

Mọi giá trị trong budget engine; byte là buffer/reserve, chưa bao gồm toàn bộ
renderer/lõi/HLOD/LM. Sau dispose mọi TIER đều 0 ô/byte/tam giác/lỗi.
Bằng chứng: `exp/out/next2-integration.json` và `next2-integration.log`.

Nguồn kiểm không đổi: `C:/Users/Admin/hp-world-work/exp/out/detail-next-gzip-v2`,
735 ô, 99.104 nhà và 3.295 way duy nhất. Giữ LICENSE OSM/Overture ODbL,
ESA WorldCover CC BY 4.0. Không coi toàn bộ bbox là phần diện tích mới.

## Hiệu năng và ảnh

`__hp.gpu`: **ANGLE NVIDIA GeForce RTX 4060 Laptop GPU, D3D11**.
`__hp.tier` đúng **0 / 3**. iGPU đang có lượt QA khác giữ gpulock nên lượt này
dùng khóa dGPU riêng, không giành khóa/đóng Chrome của việc khác.
TIER0 trên RTX kiểm cấu hình/ngân sách; không đại diện GPU yếu/phần mềm.
Mỗi điểm chờ 5 giây rồi lấy 90 khoảng RAF, máy còn chạy việc khác.

| TIER | NVL p50 / p95 ms | LHP p50 / p95 ms | Calls NVL / LHP | Tác tử mới qua 5 điểm |
|---|---|---|---|---|
| 0 | 16,5 / 26,1 | 17,9 / 23,5 | 394–417 / 375–398 | 64–221 |
| 3 | 19,0 / 46,8 | 30,7 / 57,8 | 793–819 / 781–806 | 202–493 |

Calls là tổng các pass trong khoảng RAF, bao gồm bóng/post và các render khác;
tam giác tối đa TIER3 NVL/LHP khoảng 3,08/2,75 triệu lượt vẽ.
Chưa tách baseline lõi/HLOD/LM và chưa đo VRAM. Không so các số này với số
last-pass của EXP_NEXT như một benchmark trước/sau.
Heap TIER0 qua các điểm khoảng 437–524 MB, chưa ép GC hoặc đo nhiều vòng;
không kết luận rò bộ nhớ từ chuỗi này. **Chưa nghiệm thu mục tiêu frame-time.**

Đã xem trực tiếp ảnh NVL/LHP/cửa TTTM TIER0 và LHP TIER3: có nhựa/vỉa,
xe/người, biển chỉ ghi tên chung. Nhà cao gần như đồng đều, cây vẫn hình hộp,
nền đất và facade lặp; chất lượng mỹ thuật vẫn chưa ngang lõi.

- `C:/Users/Admin/hp-world-work/exp/out/next2-tier0/`
- `C:/Users/Admin/hp-world-work/exp/out/next2-tier3/`

Mỗi thư mục có `exp-browser.json`, 5 ảnh ngoại thất và ảnh nội thất.

![NVL TIER0](C:/Users/Admin/hp-world-work/exp/out/next2-tier0/tour-exp-nvl.png)
![Cửa TTTM](C:/Users/Admin/hp-world-work/exp/out/next2-tier0/tour-exp-mall_entrance.png)
![LHP TIER3](C:/Users/Admin/hp-world-work/exp/out/next2-tier3/tour-exp-lhp.png)

Log ngoài Git: `exp/out/next2-{tests,engine-tests,data-tests,traffic-tests,interior-tests}.log`,
`next2-diag-tier0-final.log`, `next2-diag-full.log`, `next2-tour-tier{0,3}.log`.

## Tái lập

```powershell
node tools/tiles/serve.mjs C:/Users/Admin/hp-world-work/exp/out/detail-next-gzip-v2 11200 6fc748d06e09e28d3bfd5fd3ca66cc2aaec644ae
$env:HPW_GPU='dgpu'
$env:HPW_QA_EXTRA='&tiles=1&qaTier=0'
node tools/diag.mjs --port 11200 --quality lite
node tools/tour.mjs --exp --port 11200 --quality lite --out NEW_EVIDENCE
# TIER3: qaTier=3 và quality full. openGame tự giữ/nhả gpulock và đóng Chrome.
node tools/waterbfs.mjs
```

Lượt diag đầu trước sửa cờ thực tế là TIER1 dù yêu cầu qaTier=0; chỉ log cuối
`next2-diag-tier0-final.log` và tour có tier=0 mới là bằng chứng TIER0.
Fixture traffic đầu thiếu footSurfaceY đã sửa fixture và chạy lại; không nới assertion.
Server cổng 11200 và toàn bộ Chrome của lượt này đã đóng, không còn việc kiểm nền
của lượt này. Không đóng tiến trình hoặc xóa gpulock của công việc khác.

## Còn lại theo thứ tự ưu tiên

1. Tối ưu calls/p95 với baseline đầy đủ; benchmark ổn định đủ TIER/GPU, nhiều vòng
   unload, heap sau GC và VRAM. Không giảm chất lượng/ngưỡng để làm đẹp số.
2. Chuyển tác tử khi cạnh bị chia/thay hình học và lúc đang qua nút; hiện các
   trường hợp đó còn respawn. Nối consumer N4 có lịch/vai/LOD; pedestrians hiện
   hữu vẫn là cư dân runtime, EXP-LIFE chưa trở thành consumer N4.
3. Kit cây/props thật; union góc vỉa/nút, vạch kẻ và arms/stop-line có thẩm quyền.
   Water/landuse/labels chi tiết vẫn chưa có renderer riêng.
4. LM theo ownership tile và tính đủ ngân sách; crossfade HLOD, seam tầm người,
   đêm/mưa, mạng chậm/lỗi, BFCache và hành trình browser liên tục.
5. Bổ sung nguồn chiều cao/bề rộng/footprint có chứng cứ. Không bịa cầu mới,
   không nới biên server/xe cưỡi. Online vẫn giới hạn lõi.
6. Đóng gói tile/LICENSE và cấu hình production chỉ trong nhiệm vụ phát hành riêng.
   Nhánh này tiếp tục tách khỏi bản phát hành hôm nay.
