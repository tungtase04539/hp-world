# HENFILM4 · Sạp cá Chợ Sắt

📍 **Chợ Sắt, vỉa hè phố Quang Trung, Hải Phòng. Từ quầy bán cá, đi về phía tây khoảng 6 m là gặp sạp cá nục trong phim.**

Cảnh 2 dài 4,6 giây. Cô bán cá ngồi trên ghế đỏ sau sạp, hé miệng định rao, khựng lại rồi nhìn về phía sông Tam Bạc. Cô khép miệng và vuốt tay qua con cá trong thau. Người chơi có thể đến đúng sạp này trong bản thành phố `fix/FISHSTALL1`.

## Vị trí trong thành phố

| Sạp, theo thứ tự từ quầy bán cá đi về phía tây | Tâm bàn X | Tâm bàn Z | Khoảng cách đến quầy |
| --- | ---: | ---: | ---: |
| Cá nục bạc, mẹt cá hồng, ô xanh lục · sạp trong phim | −1115,60 | 276,62 | 5,64 m |
| Cá hồng, mẹt cá nục, ô đỏ đất | −1119,00 | 276,58 | 9,02 m |
| Tôm trong thau, cua trên mẹt, ô xanh lam | −1122,40 | 276,55 | 12,42 m |

Quầy bán cá của `life2` ở `(−1110, 277,25)`, bán kính tương tác 4 m. Ba bàn nằm trên vỉa hè lát gạch cao độ 2,25 m. Mỗi bàn rộng 1,32 × 0,82 m, mặt bàn cao 0,62 m. Có thau nhôm, mẹt tre, vảy cá vẽ trên canvas, cân mặt số, thùng xốp có đá, ghế và ô. Sạp giữa có thêm xô nước. Thành phố dựng tất cả bằng hình học thủ tục. Vai bán hàng trong phim dùng mẫu nữ `coba` của trò chơi.

Collider bao lấy mép bàn, thùng đá, ghế và xô. Kiểm tra trực tiếp trong game xác nhận cả ba tâm bàn đều chặn người chơi, năm điểm từ quầy ra phía lòng đường đều đi được. Ở cả TIER 1 và TIER 3, nhấn **E** ngay điểm bán cũ vẫn mở bảng mua bán. Cả tâm và bốn góc vùng đặt của mỗi sạp đều có mã mặt vỉa hè 0,25.

## Ảnh và chi phí dựng hình

`stall_preview.jpg` có ba cận cảnh buổi sáng. Hàng dưới chụp cả dãy lúc 08 giờ 15, lúc 20 giờ 24 và lúc 08 giờ 15 ở TIER 1. Máy toàn cảnh đặt ở `(−1112,70, 3,826, 281,60)`, cao đúng 1,70 m so với mặt đường tại chỗ đứng. Khoảng cách ngang từ máy cận đến tâm bàn là 2 m.

Đo bằng Chromium headless dưới khóa GPU, canvas 1080 × 700, DPR 1, cùng hạt ngẫu nhiên, góc nhìn và giờ trong game. `__hp.gpu` trả về `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. Đọc tầng thực từ `__hp.tier`. Mỗi số FPS dùng thời gian thực của 96 lần vẽ cảnh game. Số lệnh vẽ của cả phố là trung vị trong cùng lượt.

| Tầng | FPS trước → sau | Lệnh vẽ cả phố trước → sau | Cùng một khung, ẩn → hiện ba sạp | Tam giác của ba sạp |
| --- | ---: | ---: | ---: | ---: |
| TIER 3 | 14,30 → 14,23 | 136 → 142 | 140 → 143 **(+3)** | 12.342 |
| TIER 1 | 16,62 → 15,54 | 150 → 153 | 147 → 150 **(+3)** | 5.866 |

Giao thông và người đi đường làm số lệnh vẽ cả phố dao động. Phép đo ẩn/hiện thực hiện hai lần vẽ liên tiếp trong cùng bước mô phỏng. Ba lệnh tương ứng với ba nhóm vật liệu của cả dãy. Khi đo thêm trong cùng phiên, xen kẽ bốn đoạn 32 khung, FPS ẩn/hiện lần lượt là 16,36/15,76 ở TIER 3 và 13,81/15,14 ở TIER 1.

## Diễn xuất và dựng phim

Lịch `promo/hen/ep1b/timeline.json` đặt cảnh 2 trong khoảng [5,6 s, 10,2 s). Máy quay buổi sáng lấy nét vào vai `vendor` và thau trên sạp đầu. Hướng nhìn cuối nhắm tới một điểm nước trên sông Tam Bạc ở `(−1500, 400)`. Động tác dùng raycast vào bề mặt cá của thành phố và đo khoảng hở đến các đỉnh da bàn tay sau khi giải xương.

| Khung, tính từ 0 trên bản phim | Trên hình |
| --- | --- |
| 168–202 | Cô ngồi sau bàn. Miệng bắt đầu mở ở khung 172, mở hết ở 185. Tay dừng bên má. |
| 203–232 | Nhìn về phía sông đúng một lần, giữ hướng từ 224. Miệng bắt đầu khép ở 226. |
| 233–262 | Hạ bàn tay xuống thau. Miệng đã khép ở 238. |
| 263–305 | Chạm cá, vuốt 9,45 cm rồi giữ. Trong cả 43 khung, sai số tiếp xúc lớn nhất là 0,44 mm. |

Bộ kiểm góc của HENFILM3 đạt **PASS** trên cả 138 khung. Biên độ đầu so với hông và ngực đều 71,55°, đầu trong thế giới 78,99°, hông 7,45°. Cả bốn phép đo đều có **0 lần đổi chiều**. Điểm thấp nhất của vành thau ở 61,75% chiều cao khung, bàn tay ở 49,72%. Phần diễn xuất, bàn tay và cá đều ở phía trên dải phụ đề 30% dưới cùng. `beat2_strip.jpg` lấy trực tiếp từ bản giao ở các khung 168, 189, 212, 234, 268 và 305.

## Kiểm tra bản giao

Hai bản MP4 đều dài **3.615 khung, 120,500 giây**, H.264 CRF 15, 1080 × 1920, 30 fps, yuv420p. Cả 20 thông số mã hóa x264 trong bản giao đều ghi CRF 15,0. Mỗi khung dài 512 tick ở timebase 1/15360. Đoạn trước và sau cảnh mới được chép nguyên gói hình từ HENFILM3. So SHA-256 của gói H.264 xác nhận 3.477 gói trùng. So độc lập ảnh YUV giải mã từ đầu đến cuối hai bản phim xác nhận chỉ 138 khung 168–305 thay đổi. Khung cuối đen hoàn toàn.

Bản nghe thử dùng chính `mix.wav`, ALAC stereo 48 kHz, bắt đầu cùng hình. Giải mã và đối chiếu toàn bộ 5.784.000 mẫu trên mỗi kênh đến hết hình cho cùng SHA-256 `d5d372a77534f357ed3a2687aa7dc84015cede8b035cea0f708485056c8d2f01`.

| Tệp trong `~/hp-world-work/jobs-out/HENFILM4/` | SHA-256 |
| --- | --- |
| `hen_tap1A_picture_1080x1920.mp4` | `108e3b6636bd8943af25f7fd28ce227952166b2b18e98a8a3fb9941db2d68cc9` |
| `hen_tap1A_picture_1080x1920_preview_with_audio.mp4` | `83f1fa00cc3b3778588c6e310d1792af5e5c09586a3a3bbc6e0e48c331840dab` |
| `stall_preview.jpg` · 2172 × 1026 | `bddc0f11a5ff0cee3967ecd4c53d36c3c8098f7f65afbb723cb27b57c58b1100` |
| `beat2_strip.jpg` · 2180 × 640 | `3128dc38788422c14bb46f909e1c41f6c3f525dd55df7a6a1f116046592f6a32` |

## Nguồn và cách tái lập

Nhánh sản phẩm `fix/FISHSTALL1` ở `5bc7978262fac09cc699c4265117488cb55000cc` dựa trên `hotfix/rel2-live` tại `d8714e2ea`. Nhánh phim ghép sản phẩm vào HENFILM3 `dfc0701e4` tại merge `16f9505b2`. Dấu vân tay tệp nguồn HENFILM3 MP4 là `1521408f11bd55dd418bd8bd5bef4934049f8a5a8b68b4cf23033ba75d92dff3`.

Các lệnh sau chạy trong worktree. Bộ dựng tạo gói thử cục bộ ở `E/live`. Hai lượt Chromium mở nối tiếp, mỗi lượt giữ một khóa GPU.

```sh
qa_tmp=$(mktemp -d "$HOME/hp-world-work/tmp/HENFILM4.XXXXXXXX") || exit 1
export TMPDIR="$qa_tmp" HPW_NO_DEPLOY=1 HPW_MAC_GPU_SLOTS=1
node tools/build_pages.mjs --commit 5bc7978262fac09cc699c4265117488cb55000cc --out E/live
node mac-kit/mac_gpulock.mjs run --timeout-sec 600 -- node tools/promo/hen/stall_preview.mjs
node mac-kit/mac_gpulock.mjs run --timeout-sec 600 -- node tools/promo/hen/shoot.mjs --mode master --only 2 --out E/market-master
node tools/promo/hen/splice_market.mjs E/market-master
rmdir "$qa_tmp"
```

## Hồi quy

Chạy tuần tự **44 tệp, 397/397 ca đạt**. Tệp mới `tests/fish_stalls.test.mjs` đạt cả hai ca khi chạy thêm bằng `node --test` thuần, ngoài lượt có `--import ./tests/net/register.mjs`.

- 20 tệp đầu kiểm hình học, collider, lối vào quầy, culling và cache phố, mặt đường, provenance, NPCLOOK1, lịch dựng và góc quay của phim Hến. Kết quả 128/128.
- 12 tệp của lượt hồi quy dưới khóa GPU đạt 193/193. Các fixture E9, NQFIX3, G17b, NX276, NXJDF, G3a, G9, XB2c, NX134 và NXJc mở Chromium headless. Hai tệp NX125/NX142 chạy theo lệnh Node của bộ chọn.
- 12 tệp về camera, đồng hồ phim, mã hóa, cầm nắm, đường phố, cầu và đội tàu cảng đạt 76/76.

`test_select` khớp 733 tệp ở phần sản phẩm và 91 ở phần phim, tổng cộng 748 tệp phân biệt. Nhiều kết quả đến từ mẫu quét toàn bộ `js/` hoặc trùng tên tệp `session.mjs`. Phạm vi chạy theo yêu cầu của job gồm các phép thử sản phẩm, phim và các fixture trình duyệt kể trên. Hai lượt chọn đều trả về `full=false`.

## Incidental

Danh mục đầu vào cache dựng phố nhận chín dòng trong `js/gfx/street_qa/plans.js`. Ba dòng là ba module sạp cá mới. Sáu dòng là các phụ thuộc tĩnh đã có trong base của cùng danh mục gồm bảng tên tàu, bốn module đội tàu cảng và `js/sharp.js`. Bài kiểm truy theo import từ thế giới thực nhận đủ 216 nguồn. Các tệp được bảo vệ cùng `js/mapdata.js` khớp từng byte với bản live. `js/main.js` có 1.798 dòng. Sản phẩm nối đúng một dòng §8e vào `KNOWLEDGE.md`.
