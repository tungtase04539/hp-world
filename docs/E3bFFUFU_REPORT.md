# E3bFFUFU — polish Trần Phú (2026-11-06)

Base thực tế: `10c7260` (snapshot noibo được giao, đã có E3bFFU). Phạm vi
đĩa (690, −245), r=110 m; sửa `js/citygen.js` và `js/streetlife.js`.
Bằng chứng, script và log: `/work/evidence/e3bffufu/`; ảnh trong
`/work/evidence/shots/e3bffufu-*/`. Không gọi tác tử con, cài gói hay push.

## Kết quả

- Bụi tiền cảnh pano_231 ở **(685,066895; −318,209747)** là instance
  `props_green` không chậu. Chuyển sang chậu đất nung, giữ vị trí, tán,
  kích thước và cao độ chân **2,25 m** theo mặt vỉa hè. Quy tắc chỉ áp cho
  bụi không chậu trong 16 m quanh camera pano_231, ngoài claim công viên;
  không sửa scatter, FEATURED_CLEAR hay claim cb9. Runtime xác nhận đúng
  một instance đổi loại chậu, các instance gần đó giữ nguyên.
- Lô bỏ hotel hero (tâm 658,27; −256,68; RB 10458 của snapshot này) dùng
  bộ cửa cuốn FG3, giữ chế độ không biển. Đối chiếu tia nhìn còn xác định
  mảng trơn rõ nhất giữa cửa kính và cửa cuốn xanh thuộc **cạnh 0 lô 15**
  (RB 10449), hướng đông nam. Tách riêng phần trệt đến 3,9 m thành cửa
  cuốn; các tầng trên dùng nguyên vật liệu/UV/kiểu cạnh. Cùng cách vá chỉ
  áp cho mặt hông trơn hướng Trần Phú của lô bỏ hero và thân hotel theo
  khóa carry OSM, khi mặt đó chưa có sảnh/cửa. Không thêm store hero.
- Biển tầng trệt trong đĩa cùng bật theo hệ số đêm của `daynight.js`.
  Pixel biển chọn đèn bật trước mặt nạ cửa cuốn hiện có; kính/nội thất
  vẫn dùng lựa chọn đèn phòng. Vì vậy `ĐIỆN MÁY`, `GIÀY DÉP`, `VÀNG BẠC`
  cùng quy tắc, không phụ thuộc hạt giống từng ô cửa. Phạm vi tính bằng
  tọa độ thế giới từng fragment, không theo tile. Giữ trần tự sáng hiện
  có và phần kim loại cửa cuốn tối; ban ngày hệ số phát sáng đêm bằng 0.
  Không thêm chữ hay thương hiệu.

Kiểm lại màu bằng geometry OSM đính kèm và vân tay/quan sát gốc, không sinh
lại dữ liệu: lô 14 = RB 10448, 4 tầng, **#e5e4df**; lô 15 = RB 10449,
5 tầng, **#e8dfce**. Quan sát hỗ trợ là oi 14642/14648 (xám kem/trắng,
pano_230 h045/h090) và oi 14639 (kem, h000). Giữ màu hiện có; không có ảnh
gốc đính kèm để xác nhận sắc độ tuyệt đối. Chi tiết: `colour-review.json`.

## Hợp đồng giữ và kiểm thử

`audit/herokit_keep_v1.json`, `js/view_evidence.js`, `audit/facade_fp.json`,
`js/buildings_real.js`, `js/herokit_data.js`, `js/world.js` và `js/props.js`
giữ nguyên SHA-256 so base. Vì vậy cb9, carry, tầng, footprint và dữ liệu
focus của E3bFFU được giữ. Không chạy generator lên các tệp bảo vệ.

| Kiểm tra | Kết quả |
| --- | --- |
| `node --test tests/e3b_buildings.test.mjs tests/wave7_data.test.mjs` | 18/18, không skip/TODO |
| Hai bộ trên + wave7_green, wave7_signs, nightfix, world1_mall_night | 40/40 |
| `node tools/check_herokit.mjs` | 721/721 |
| Keep fates | 429 có số phận; 2 retired; 0 unexplained |
| `keepGone` / `keepRetired` | 2 / 2 |
| Focus 8 hero trong đĩa, sai số lớn nhất | 0,036871 m, đạt ≤1 m |
| Runtime: 636 claim / 249 cell giữ / 44.056 cờ dead | Toàn bộ giống base |
| Dãy carve còn sống | 14/14 lô |
| `node tools/waterbfs.mjs` | 5/5 bến tới được |
| Cú pháp JS, `git diff --check` | PASS |

Lệnh bộ liên quan:

```sh
node --import ./tests/net/register.mjs --test tests/e3b_buildings.test.mjs tests/wave7_data.test.mjs tests/wave7_green.test.mjs tests/wave7_signs.test.mjs tests/nightfix.test.mjs tests/world1_mall_night.test.mjs
node tools/qa/e3b/keep_fates.mjs . /work/evidence/e3bffufu/keep-fates.json
node /work/evidence/e3bffufu/verify.mjs
```

## Ảnh và bằng chứng runtime

Dùng `/opt/box/game-shot.mjs` trước, rồi wrapper từ chính công cụ đó để
khóa camera chính xác, ẩn UI và đọc geometry/claim. Chromium 156,
SwiftShader, TIER 1, asset lite, 800×450; một Chrome mỗi lúc. Camera
**(685,4; 4,2; −323,9), h180, FOV 60°**. Ảnh chốt đặt thời tiết quang
bằng API QA; không thay thời tiết của game.

```sh
node /work/evidence/e3bffufu/shoot.mjs --name e3bffufu-review --path '/index.html?quality=lite&assetsrc=pages&aq=0&labels=0&weather=clear' --time 10 --teleport '685.4,-323.9,-3.141592653589793,0,0.1' --shots 2 --every-s 25 --w 800 --h 450 --hud off --title-shot off --settle-s 20 --frames 0
```

Ảnh chốt: `e3bffufu-review/01.png` = **10:00**, `02.png` = **21:00**;
`summary.json`, `runtime.json.gz`, `sources.json` đi kèm. Base chạy nguyên
module đã lưu trong `e3bffufu/base/`, ảnh ở `e3bffufu-base-verified/`.
`verification.json` đối chiếu claim, cell, cờ dead, chậu, focus và hash.

Đã xem trực tiếp cả hai ảnh: chậu có chân trên vỉa hè, mảng trơn của lô 15
thành cửa cuốn, dãy biển sáng nhất quán lúc 21:00; phần kim loại cửa cuốn
vẫn tối. Game-shot PASS, **0 pageerror, 0 console error, 0 request JS/GLB
lỗi và 0 GLB lỗi ở lần tải cuối**. `__hp.diag()` rỗng ở cả base và candidate.

Lưu cả lần đầu helper đọc BufferAttribute đã giải phóng (array=null),
test nightfix đầu tiên vấp assertion chuỗi khai báo `lit`, và các ảnh
nháp trước khi sửa đúng hướng cạnh lô 15. Helper đã thêm guard, khai báo
shader giữ dạng cũ, test không sửa; log thất bại giữ trong evidence.

Ảnh CPU chỉ kiểm chức năng/hình ảnh. Không chạy diag/tour qua launcher
GPU Windows trong hộp; wrapper ghi `__hp.diag()` cùng runtime. Không có
số đo hay kết luận GPU/perf.

STATUS: GO — ba điểm polish trong phạm vi Trần Phú đã kiểm và chụp lại.
