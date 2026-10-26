# EXP-NEXT — 26/10/2026

Nhánh riêng **d-expand2**, base **d-expand / 71160db6**. Không gộp vào tonghop,
không push/deploy, không đổi ASSETS_SHA, không tạo tác tử con.
Đã đọc CLAUDE/KNOWLEDGE và báo cáo DATA/ENGINE/INT/LIFE/FACADE cùng TILE_CONTRACT;
các báo cáo thiếu trong checkout được đọc ở `C:/Users/Admin/hp-world-work/phaseD/exp`.

## Đã làm

| Gói | Commit | Kết quả |
|---|---|---|
| LIFE | `6610ef15` | Nhận gói lập quần thể/registry CPU của d-exp-life, giữ các test và báo cáo gốc. |
| TTTM | `6eb960ea` | Cửa kính/khung cửa thủ tục, vị trí cửa suy từ đúng cạnh footprint và sảnh. Nối vào INTERIOR mall hiện hữu, solo-only và chỉ cho vào khi tile resident. |
| Traffic | `cff6b96f` | Đường resident nối vào **một** mô phỏng D16 hiện hữu; dedup ID, giữ cầu lõi, loại cầu/tunnel mới chưa xác minh; dùng lại instance buffers/material/cap theo TIER. Xe và người đi bộ không ở ô đã dỡ. |
| Codec | `e1f2651b` | HPDT v1 codec 2 gzip lossless, giữ codec 1 Brotli. Sinh catalogue/hash/manifest mới từ dữ liệu nguồn bất biến. |
| Vỉa hè | `290bc70b` | Cắt mặt vỉa và bó vỉa bằng polygon khỏi lòng đường cắt ngang; truy vấn mặt đường ưu tiên nhựa hơn vỉa chồng. |
| Hiển thị/chân | `a2155f1e` | Bảo toàn shell landmark mở rộng qua bước trim lõi 1600m; người đi bộ bám cao độ vỉa tile. |
| HLOD | `7a0398f9` | Handoff cả nền HLOD theo ô resident, tránh nền HLOD che mặt nhựa. Dỡ tile phục hồi fallback. |
| QA | commit chứa báo cáo này | Tour vùng mới, phục vụ asset local từ Git SHA ghim, hồi quy HLOD và bằng chứng dưới đây. |

Mỗi gói có KNOWLEDGE §10. TTTM chỉ dùng chữ chung và palette xám/kính trung tính;
không thêm tên/logo/nhận diện thương hiệu. Không thêm ảnh hoặc asset bên thứ ba.
Không sửa tay `js/mapdata.js`; dữ liệu nặng vẫn sinh bằng pipeline `tools/tiles/`.

## Dữ liệu và tái lập

Nguồn giữ nguyên: `C:/Users/Admin/hp-world-work/exp/out/detail-int-v1`.
Bộ dùng để kiểm: **`C:/Users/Admin/hp-world-work/exp/out/detail-next-gzip-v2`**:
735 ô, **20.831.153 B**, 99.104 nhà và 3.295 way đường duy nhất như nguồn.
Không coi toàn bộ 735 ô là diện tích mới, vì bbox gồm cả lõi.
Giữ LICENSE OSM/Overture ODbL và ESA WorldCover CC BY 4.0, SHA index nguồn
`54f820726473b8c5c85ebf2747512f1e10bfbef2480a992138e9a3f222730ae7`.

```powershell
node tools/tiles/transcode.mjs C:/Users/Admin/hp-world-work/exp/out/detail-int-v1 NEW_OUTPUT
node tools/tiles/integration_check.mjs NEW_OUTPUT REPORT.json
node tools/tiles/serve.mjs NEW_OUTPUT 10761 6fc748d06e09e28d3bfd5fd3ca66cc2aaec644ae
$env:HPW_QA_EXTRA='&tiles=1'
node tools/diag.mjs --port 10761 --quality lite
node tools/tour.mjs --exp --port 10761 --quality lite --out EVIDENCE
# TIER2: thêm &qaTier=2 và quality full; TIER3: quality full.
```

Server chỉ bind loopback. SHA tham số cuối phục vụ GLB/ảnh/HLOD từ cây Git bất biến
khi sparse checkout thiếu asset; không tải mạng hoặc ghi đè checkout.
`openGame` của diag/tour tự giữ gpulock và đóng Chrome/nhả khóa trong finally.
Hai server kiểm trên 10760/10761 đã tắt; Chrome do lượt này mở đều đã đóng.

## Kiểm chứng

- **87/87** test DATA/ENGINE/Worker/FACADE/LM/LIFE/traffic rules/NPC policy/clearance,
  gồm gzip trên môi trường giả không có Brotli và vỉa cắt ngang chính xác.
- **12/12** test mô phỏng traffic resident, traffic review và INTERIOR; xác nhận
  nạp/dỡ không đổi mesh hoặc dispose geometry dùng chung.
- **13/13** hồi quy HLOD, gồm uniform mask nền resident và phục hồi sau unload.
- Pages + wave7: **79 đạt / 1 bỏ qua sẵn có / 0 lỗi** sau khi cài esbuild.
  Pages chạy với `HPW_NO_DEPLOY=1`; không phát hành.
- Cú pháp **27 module** thay đổi đạt; `git diff --check` đạt.
- `waterbfs.mjs`: cả 5 đích tới được. `diag.mjs` lite và full: **đạt, 0 lỗi JS**.
- Tour cuối trên **TIER1/2/3**: mỗi TIER 5 điểm NVL, mall, cửa mall, LHP, hai tháp;
  0 lỗi JS, 0 lỗi tile, mọi bất biến traffic đạt theo ngưỡng diag. Vào mall rồi
  ra đúng vị trí ngoài phố; sau dispose 0 tile/byte/tam giác và 4 registry rỗng.
- Kiểm toàn catalogue thực: **735 ô + 520 mẫu tuyến mặt đất mỗi TIER**, 0 lỗi,
  số nạp = dỡ. Đây là hành trình CPU theo đường OSM; tour browser là các điểm
  prefetch + teleport có ghi rõ, không giả làm một hành trình đi bộ liên tục.

| TIER | Ô tối đa | Byte tile tối đa | Tam giác tile tối đa | Nạp = dỡ |
|---|---:|---:|---:|---:|
| 0 | 4 | 6.038.456 | 29.901 | 1.626 |
| 1 | 9 | 12.730.252 | 62.427 | 2.302 |
| 2 | 16 | 24.238.060 | 138.418 | 3.036 |
| 3 | 25 | 36.312.372 | 207.832 | 4.279 |

Mọi giá trị tile trong ngân sách. Byte là buffer/reserve của engine, không phải VRAM.
Shell LM vẫn tĩnh và nằm ngoài ngân sách này; không tuyên bố đã đo toàn bộ bộ nhớ.

## Hiệu năng browser và ảnh

`__hp.gpu` cả ba lượt: **ANGLE AMD Radeon(TM) 890M Graphics, D3D11**.
`__hp.tier` lần lượt 1/2/3. GPU được khóa; cùng máy vẫn có các việc CPU/GPU khác.
Mỗi điểm chờ 5 giây rồi lấy 90 khoảng RAF; đây là smoke, chưa là benchmark ổn định.

| TIER | Ô resident | p50 NVL / LHP (ms) | p95 NVL / LHP (ms) | Tác tử vùng mới qua 5 điểm |
|---|---:|---:|---:|---:|
| 1 | 9 | 18,4 / 24,2 | 28,5 / 43,2 | 61–221 |
| 2 | 16 | 20,2 / 25,6 | 35,6 / 55,9 | 141–473 |
| 3 | 25 | 27,8 / 35,6 | 103,4 / 72,0 | 202–492 |

**Chưa nghiệm thu mục tiêu frame-time**, đặc biệt p95 TIER3 trên iGPU.
Không đổi ngưỡng/chất lượng để làm đẹp số. `renderer.info.render` trong JSON chỉ
là pass gần nhất (composer có thể reset); không dùng các số calls đó làm tổng draw calls.

Ảnh cuối đã xem trực tiếp ở TIER1 và TIER3: nhựa/vỉa xuất hiện, có xe/người,
mall và tháp không bị cắt, biển cửa mall chỉ có chữ chung, nội thất mở được.
Nhà/mặt đất/cây vẫn lặp và sơ bộ, ảnh chưa đạt mức mỹ thuật lõi.
Mỗi thư mục còn có `exp-browser.json` đầy đủ TIER/GPU/cost/bất biến/dispose:

- `C:/Users/Admin/hp-world-work/exp/out/next-accepted-tier1/`
- `C:/Users/Admin/hp-world-work/exp/out/next-accepted-tier2/`
- `C:/Users/Admin/hp-world-work/exp/out/next-accepted-tier3/`

![Nguyễn Văn Linh](C:/Users/Admin/hp-world-work/exp/out/next-accepted-tier3/tour-exp-nvl.png)
![Cửa TTTM](C:/Users/Admin/hp-world-work/exp/out/next-accepted-tier3/tour-exp-mall_entrance.png)
![Lê Hồng Phong](C:/Users/Admin/hp-world-work/exp/out/next-accepted-tier3/tour-exp-lhp.png)
![Nội thất](C:/Users/Admin/hp-world-work/exp/out/next-accepted-tier3/tour-exp-interior.png)

Log khác ngoài Git: `exp/out/next-{tests,runtime-tests,hlod-tests,lm,integration}.log`,
`next-integration.json`, `next-diag-{lite,full}.log`, `next-pages-final.log`,
`next-wave7-final.log`.

## Lần kiểm ban đầu trượt và cách sửa

1. Chrome không có Brotli DecompressionStream → thêm gzip lossless + test tương thích.
2. Transcode v1 giữ byte totals manifest cũ → sửa generator, sinh **v2** mới;
   validation đầy đủ đạt, không nới assertion, nguồn cũ giữ nguyên.
3. Sparse checkout thiếu flowerbed/horizon và MIME avif/gz → server QA đọc asset
   từ đúng SHA đã ghim, thêm MIME, chạy lại; diag/tour cuối không lỗi JS.
4. Ảnh đầu không có shell mall dù builder CPU đạt → giữ LM qua core trim.
5. Ảnh có xe nhưng nhựa bị che → mask nền HLOD cùng tile, chụp lại đủ ba TIER.
6. Pages lần đầu thiếu esbuild → `npm ci --ignore-scripts --prefix tools/qa`, chạy lại.
7. Lượt wave7 dùng nhầm DOM giả của loader net làm atlas lỗi getImageData → chạy
   đúng lệnh `node --test tests/wave7_*.test.mjs` của suite, 42 đạt/1 skip/0 lỗi;
   không sửa atlas hoặc assertion.

## Còn lại theo thứ tự ưu tiên

1. Tối ưu p95 và đo lại khi máy rảnh; đo tổng calls/heap/VRAM, nhiều vòng unload,
   đủ TIER/GPU và baseline lõi/HLOD/LM. Chưa kiểm GPU TIER0.
2. Giữ trạng thái xe khi graph đổi: hiện rebuild tối đa 1/s và respawn bong bóng,
   có thể pop. Chưa nối consumer N4 có lịch/vai/LOD; người dân runtime hiện là
   pedestrians hiện hữu. EXP-LIFE mới nhập là planner CPU, không giả là N4 đã nối.
3. Union góc vỉa/nút hoàn chỉnh, vạch kẻ, arms/stop-lines có thẩm quyền cho đèn;
   kit cây/props thật thay hộp. Water/landuse/labels chi tiết vẫn chưa có renderer riêng.
4. LM theo ownership tile thay cho tài nguyên tĩnh; chống pop/crossfade HLOD,
   seam ở tầm người, đêm/mưa, mạng chậm/lỗi và BFCache; browser traversal liên tục.
5. Bổ sung nguồn chiều cao/bề rộng/chỗ trống footprint: phần lớn nhà vẫn cao suy đoán;
   không bịa cầu hoặc nâng trần server/xe cưỡi. Online chưa được mở rộng.
6. Đóng gói tile + LICENSE lên assets-storage và cấu hình URL production chỉ khi
   có nhiệm vụ phát hành riêng. Nhánh này tiếp tục tách khỏi bản phát hành hôm nay.
