# EXP-INT — ghép mở rộng thành phố

Ngày 25/10/2026. Nhánh tích hợp **`d-expand`**, xuất phát từ `tonghop` tại `4d8a618e`.
Giữ riêng trước demo: không gộp ngược `tonghop`, không push/phát hành, không đổi
`ASSETS_SHA`. Không mở Chrome, trình duyệt hay GPU; không tạo tác tử con.

## Các gói đã gộp

| Nguồn | Đầu nhánh nguồn | Merge trong d-expand |
|---|---|---|
| d-exp-data | 9ec088f2 | 9a588783 |
| d-exp-engine | 7b99dc58 | be38dfcc |
| d-exp-facade | 19c5629f | 59778172 |
| d-exp-lm | 41b7afe0 | d5eb046a |

Cả bốn merge sạch, không có xung đột văn bản. Giữ các test và cập nhật KNOWLEDGE
của từng gói. Commit EXP-INT bổ sung dây nối, kiểm tích hợp và KNOWLEDGE §10.

## Dây nối đã hoàn thành

- `?tiles=1` bật engine và ba landmark mở rộng. Mặc định tắt cả hai; trước khi nối,
  registry LM của nhánh nguồn vẫn bật các landmark này trên URL mặc định.
- Worker nhận TIER và danh sách LM đang bật; chọn mặt tiền theo loại nhà, tạo buffer
  UV/module atlas, cắt chúng cùng hình học qua seam, transfer và tính chi phí byte.
  Vật liệu Lambert riêng tham chiếu atlas RGB của `fabricMaterial()`; cập nhật map
  khi atlas hoàn tất/thay lại và dỡ ô không dispose texture dùng chung. Đây là shader
  lấy ô atlas cho expansion, không phải toàn bộ shader kính/ánh sáng đêm của fabric lõi.
- TIER0 dùng recipe nhẹ TIER1. TIER2/3 dựng slab ban công lõm trong footprint khi
  còn ngân sách. Footprint phức tạp giảm chia tường để giữ ngân sách định nghĩa.
  Mái giữ phép tam giác hóa có lỗ của engine; chưa dùng đủ chi tiết recipe mái.
- Loại shell/collider nhà ô có tâm trong footprint mall/hai tháp đang bật, tránh
  chồng nhà mặc định lên LM. Collider LM vẫn do LMPROC sở hữu.
- Kiểm thêm seed ở Worker để không tạo cây/props trong hành lang lòng đường.
- Sửa lỗi tương thích dữ liệu: 27 ô nguồn có cạnh nhà thật dưới 10 cm từng khiến
  selector từ chối cả ô. Stable mode giữ cạnh nhỏ hữu hạn, không sửa footprint nguồn.
- `stable:true` giữ biến thể theo bản thân lô, không đổi khi hàng xóm nạp/dỡ.
  Chế độ này có thể có lô kề trùng style; không tuyên bố chống lặp tuyệt đối.

## Bộ dữ liệu thật và cách phục vụ

Nguồn bất biến: `C:/Users/Admin/hp-world-work/exp/out/detail-v1`.
Bộ tích hợp: **`C:/Users/Admin/hp-world-work/exp/out/detail-int-v1`**:
735 ô, **20.307.887 B** payload; 99.104 nhà, 3.295 way đường duy nhất.
Bbox có cả lõi, không coi 735 ô đều là khu mới.

`tools/tiles/integrate_data.mjs` kiểm hash nguồn, chọn cạnh gần đường mặt đất từ
bộ đường toàn cục trong phạm vi tìm 100 m, ghi `frontEdge/street/frontSource` đồng nhất
vào mọi bản ghi seam. Không có ứng viên thì dùng cạnh 0. Sinh lại index/hash/manifest,
ghi SHA-256 index nguồn và giữ LICENSE. Không ghi đè thư mục đích đã tồn tại.
Nguồn OSM/Overture ODbL và ESA WorldCover CC BY 4.0 giữ nguyên; không thêm ảnh/logo.

```powershell
node tools/tiles/integrate_data.mjs C:/Users/Admin/hp-world-work/exp/out/detail-v1 C:/Users/Admin/hp-world-work/exp/out/detail-int-v1
node tools/tiles/integration_check.mjs C:/Users/Admin/hp-world-work/exp/out/detail-int-v1 C:/Users/Admin/hp-world-work/exp/out/integration-final-check.json
# Chỉ khi tới lượt kiểm trình duyệt sau bước kiểm cuối:
node tools/tiles/serve.mjs C:/Users/Admin/hp-world-work/exp/out/detail-int-v1 10420
```

Lệnh sinh đã chạy; khi tái lập chọn thư mục đích mới. Server chỉ bind loopback,
mount `/tiles/index.json`, manifest/LICENSE và `/assets_tiles/*.bin` từ bộ dữ liệu
ngoài Git; phục vụ ứng dụng từ worktree, chặn dotfiles/thư mục riêng. Server không
mở trình duyệt. Chưa đưa tile lên assets-storage hay đặt URL production.

## Kiểm Node

Kết quả cuối Pages/wave7 sau sửa đóng gói: **79 đạt, 1 skip có sẵn, 0 lỗi**
(thiếu audit trong sparse checkout). Chạy `HPW_NO_DEPLOY=1`; không phát hành.

- **42/42 test đạt**: DATA, ENGINE, FACADE, LM, runtime/Worker, HLOD, kiểm mới về
  seam UV, biến thể ổn định, cạnh nhỏ, seed trên nhựa, shell LM, cờ mặc định và server local.
- `integration_check.mjs` kiểm hash/decode/schema mọi ô, bản ghi seam, footprint/seed
  với toàn bộ lòng đường và nhà; dựng dữ liệu thật qua đủ bốn TIER.
- Hai hành trình liên tục theo đoạn OSM: từ nút gần lõi ra Nguyễn Văn Linh, rồi
  sang Lê Hồng Phong. **520 mẫu cách tối đa 40 m**, mọi mẫu có mặt đường trong
  roadnet của ô đang resident. Sau đó quét tâm **mọi ô** theo hàng zíc zắc;
  quét catalogue này là kiểm cư trú, không giả làm một tuyến đi bộ trên đường.
- **2.919** điểm đối chiếu cùng ID way khớp dữ liệu đường lõi trong sai số ≤1 m.
  Tất cả điểm đường mặt đất có tên hai hành lang thuộc thành phần OSM nối lõi
  khi tính cả các way cầu; hành trình mặt đất chỉ dùng phần engine đang hỗ trợ.

| TIER | Ô tối đa | Byte ước tính tối đa | Tam giác tối đa | Nạp / dỡ |
|---|---:|---:|---:|---:|
| 0 | 4 | 6.013.472 | 29.716 | 1.626 / 1.626 |
| 1 | 9 | 12.567.516 | 61.984 | 2.302 / 2.302 |
| 2 | 16 | 24.127.180 | 136.878 | 3.036 / 3.036 |
| 3 | 25 | 36.030.160 | 205.895 | 4.279 / 4.279 |

Mọi bước nằm trong ba ngân sách TIER của engine. Sau dispose: **0 ô / 0 B /
0 tam giác / 0 lỗi**, cả bốn registry rỗng. Số byte là buffer + reserve dữ liệu JS,
không phải heap/VRAM đo thực; bảng chỉ tính tile, không tính lõi/HLOD/LM/renderer.

`lm_check.mjs --both`: 6 lần dựng CPU đạt, không đỉnh xa/hình suy biến; tổng ba LM
3.705 tam giác ở TIER1 và 11.735 ở TIER3. `waterbfs.mjs`: đủ năm đích tới được.
Kiểm cú pháp các module thay đổi và `git diff --check` đạt.
Kiểm HTTP Node với server thật trên cổng loopback tạm: catalogue 735 ô, tile đầu
khớp bytes/SHA-256 và LICENSE ODbL; server đã đóng. Không dùng trình duyệt.
Bằng chứng ngoài Git: `exp/out/integration-final-check.json`, `integration-final-check.log`,
`integration-tests-final.txt`, `integration-lm-check.txt`, `integration-http-check.json`,
`integration-pages-wave7.txt` và `integration-pages-wave7-final.txt`.

## Giới hạn còn lại và những lần kiểm thất bại đã xử lý

Lần đầu nối facade, test fixture thiếu ID và số buffer/material cũ không còn đúng;
đã cấp ID theo vị trí khi thiếu và cập nhật assertion cho buffer facade có thật.
Quét nguồn tìm được 27 ô có cạnh dưới 10 cm; đã sửa tương thích và quét lại đủ ô.
Hành trình ngắn nhất ban đầu chọn cầu Tôn Đức Thắng `osm:way:203720474`, layer 1;
kiểm mặt đường thất bại đúng vì engine bỏ mesh cầu chưa biết cao độ. Hành trình
cuối dùng đồ thị mặt đất, giữ riêng chứng cứ kết nối OSM có cầu. Không bịa mặt cầu.
Có 51 bản ghi điểm Nguyễn Văn Linh và 62 điểm Lê Hồng Phong thuộc các phần cần
cầu để nối tới lõi trong đồ thị mặt đất hiện tại; chưa chứng nhận đi qua các phần đó.

Ba LM vẫn là tài nguyên tĩnh dựng một lần bằng kit lõi khi bật cờ, chưa thuộc
vòng nạp/dỡ tile. Chưa chứng nhận tổng bộ nhớ hoặc tránh mọi chồng lấn HLOD ở xa.
Traffic/NPC mới có registry dữ liệu; mô phỏng lõi chưa sinh tác tử ngoài vùng cũ.
Vỉa/nút giao còn strip, chưa union/trim hoàn chỉnh; water/landuse/labels chưa có
renderer chi tiết riêng; props/cây còn kit hộp sơ bộ. Handoff HLOD chưa crossfade.
Không nới biên server/xe cưỡi. Các giới hạn nguồn cao độ/chiều cao từ báo cáo DATA/LM
vẫn áp dụng. Bộ kiểm Node không thay thế nghiệm thu hình ảnh, shader hay hiệu năng.

## Kế hoạch trình duyệt — để sau bước kiểm cuối, chưa chạy

1. Khi máy được phép dùng GPU, lấy khóa qua `tools/qa/gpulock.mjs`; dùng server
   loopback trên 10420 và bộ `detail-int-v1`. Không mở đồng thời với các bước kiểm khác.
2. Chụp đối chứng URL không cờ và `?tiles=1`, cả lite/full; ghi `__hp.tier` và GPU.
   Không cờ phải giữ lõi/HLOD cũ, không request index/bin và không dựng ba LM mở rộng.
3. Theo các ô/hành trình trong JSON chứng cứ; đi bộ/chạy từ lõi qua vòng 1.600 m,
   Nguyễn Văn Linh, mall (x≈0,z≈2830), Lê Hồng Phong, hai tháp (x≈2875,z≈1350),
   vòng xuyến (1444,−441). Kiểm hai phía seam, quay lại sau unload, courtyard,
   collider/chân, nhà không nhân đôi, props không trên nhựa. Không đi vào nhánh cầu
   chưa hỗ trợ rồi ghi nó thành pass.
4. Kiểm mặt tiền ở tầm người, xa/gần, ngày/đêm/mưa và trên cao; shader atlas, UV,
   kính/ánh sáng, bóng, HLOD/LM chồng lấn và popping. Chụp vị trí cố định từng TIER.
5. Giả mạng chậm, 404, checksum sai, browser thiếu Brotli; xác nhận giữ HLOD/lõi,
   không vượt qua ô chưa nạp, retry hữu hạn. Kiểm pagehide/BFCache và quay lại.
6. Đo frame p50/p95, calls/tris, heap và VRAM theo nhiều vòng nạp/dỡ; tách baseline
   lõi, HLOD, LM cố định và tile. Chạy diag/tour theo quy ước khi được phép; xem ảnh
   bằng mắt. Chỉ sau nghiệm thu riêng mới xem xét gộp về nhánh demo và đóng gói asset.

Bổ sung kiểm đóng gói: lượt Pages/wave7 đầu 76 đạt, 3 trượt, 1 skip. Ba lỗi cùng
nguồn: resource audit không thấy `tiles/index.json` do payload nằm ngoài Git.
Đã thêm catalogue rỗng `{}` có chủ ý và allowlist đúng tệp, giữ nguyên assertion
kiểm import. Server local ghi đè URL đó bằng catalogue thật. Không mount thì không tải tile chi tiết; ba LM thủ tục vẫn theo cờ tiles.
Không coi placeholder là dữ liệu thật.
