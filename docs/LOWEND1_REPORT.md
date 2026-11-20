# LOWEND1 · Chơi Phố Cảng trên máy yếu

Điện thoại giả lập chậm nhất có lúc đứng hình 4,4 giây. Khi đó trò chơi đang dò mặt đất để đặt biển địa danh.

1. Giới hạn vùng dò biển. Trên máy này, khung chậm nhất giảm từ 4,43 xuống 1,25 giây.
2. Thu nhỏ các tấm ảnh lớn trước khi đưa lên bộ xử lý hình ảnh. Bộ nhớ ảnh giảm từ 310 xuống 254 MiB.
3. Bớt điểm ảnh khi PC vẽ bằng phần mềm: từ 3,0 lên 4,2 hình/giây. Cần chủ duyệt độ nét.
4. Dùng lại dữ liệu khi dựng vỉa hè để bớt thời gian chờ lúc mở phố.
5. Chuẩn bị trước vật liệu sắp thấy để giảm khựng khi đi vào một khu mới.

Với cả ba nguyên mẫu, 5% khung chậm tương ứng 7,8 fps trên điện thoại ×6 và 0,8 fps khi PC vẽ bằng phần mềm. Ba thử nghiệm đều tắt mặc định. Máy yếu vẫn chưa đạt 30 hình/giây ổn định.

## Máy, bản dựng và cách đọc

Bản nền đóng gói từ `d225b3f9878d1a155593d5ed49581118279bbffa`. Bản có cờ đóng gói từ `4aa703d47e3e2520aae1da7170003b88628d54c6`. Hai lần dry-run dùng `HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false` và `gpulock`. Mỗi gói có 4.666 tệp, 1.374,6 MB theo bản kê của công cụ. Cả hai dùng cùng pin GLB. Mỗi lượt dùng Chromium mới, bộ nhớ đệm trống và máy chủ tĩnh loopback riêng trên cổng tự cấp. Thêm `server=off&assetsrc=pages`, chặn yêu cầu HTTP ra ngoài và service worker.

| Mã dùng trong mọi số đo | Khung CSS, DPR thiết bị, CPU | __hp.tier | __hp.gpu |
|---|---|---|---|
| P4 | 932×430 · 2 · ×4 Android | 1 | ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version) |
| P6 | 932×430 · 3 · ×6 Android | 1 | ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version) |
| SW | 1366×768 · 1 · CPU thường | 0 | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) |
| PC | 1366×768 · 1 · CPU thường, thiết lập iGPU hạng thấp | 1 | ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version) |

P4/P6/PC là Metal trên cùng máy Apple Silicon. P4/P6 bật giao diện cảm ứng, dùng UA di động và CDP CPU throttling. PC đo cấu hình TIER 1 trên GPU Apple. SW khởi động Chrome với `--use-angle=swiftshader` và tự nhận TIER 0. Bằng chứng hình ảnh GPU vật lý là các hàng Metal. Một phiên/lease, hạt giống như nhau, thời tiết tắt theo mặc định, giờ cảnh khóa 13:00 và 21:00, lễ khóa ở pha chào cờ 20/11. Chrome tự động hóa tắt bộ tự chỉnh chất lượng cũ như thiết kế. Chưa có mẫu điện thoại vật lý, nhiệt/pin 20 phút, Safari Jetsam hoặc mạng người chơi thật.

Mỗi ô chính là trung vị của ba lượt khởi động nguội. FPS giữa = 1.000/trung vị khoảng giữa hai lần game vẽ xong; p5 = 1.000/p95 khoảng khung, nearest rank. Đây là nhịp trình game gửi khung; không có bộ đếm present của màn hình. Mỗi lượt lấy 288 khoảng ở năm đoạn (48, 48, 48, 96, 48). Tính từng lượt rồi lấy trung vị, không gộp khung của các máy. Có 12 lượt gốc, 36 lượt từng cờ và 12 lượt cả ba. Bốn lượt thêm trên gói mới không truyền cờ làm đối chứng.

Mốc “VÀO PHỐ” dùng sự kiện `hp3d:boot-ready` ở nhánh QA một người của bản đóng gói; mốc “vẽ” là khung đầu sau `world-started`; mốc “đi” cần nhấn W thật và nhân vật dịch chuyển >6 cm sau khi chọn Khách. Điểm sinh tự nhiên (-233,2; 281,2), khảo sát có đủ trang trí buổi lễ. Hiên D7 và vế dưới D6 dùng joystick của game, có kiểm tra quãng đi và độ cao. Tuyến xe gắn nhân vật lên xe thật; để lặp lại đúng tải streaming, bài đo chính phát 96 vị trí trên 2.105,3 m đường có kiểm tra chiều đi từ gần Nhà hát tới Lạch Tray. Bài này nén quãng đi vào 96 khung; không dùng nó để suy ra thời gian đi xe ngoài thực tế. Đo đêm khi còn trên xe ở Lạch Tray. Chi tiết có tọa độ từng khung trong `run.json`.

Trong hai checkout đúng SHA, lệnh dựng là `HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false node tools/qa/gpulock.mjs run -- node tools/deploy_pages.mjs --project phocang --commit HEAD --dry-run --out E/dist`. Đầu ra ứng viên dùng E/candidate/dist. Phiên bản Chromium trong số đo là 157.0.8103.79.

## Số đo nền

| Máy | Nút / vẽ / đi (s từ mở trang) | Độ trễ phím được quan sát (ms) | FPS giữa / p5 | >50 / >100 ms trên 288 khung | Khung chậm nhất (s) | MiB sau khung đầu / cả lượt |
|---|---|---|---|---|---|---|
| P4 | 30.42 / 31.78 / 33.72 | 100 | 29.3 / 12.0 | 49 / 8 | 2.90 | 38.2 / 55.5 |
| P6 | 44.43 / 47.17 / 49.99 | 186 | 26.2 / 9.0 | 80 / 20 | 4.43 | 39.0 / 53.7 |
| SW | 32.12 / 50.44 / 57.41 | 886 | 3.0 / 0.7 | 254 / 254 | 4.18 | 35.8 / 61.2 |
| PC | 9.08 / 9.66 / 10.05 | 88 | 60.6 / 35.1 | 3 / 2 | 0.72 | 43.0 / 55.1 |

| Máy | Lệnh vẽ / tam giác (giữa) | Số texture / geometry ở đỉnh | Texture / geometry (MiB đỉnh) | JS heap MiB đỉnh | DPR vẽ |
|---|---|---|---|---|---|
| P4 | 295 / 1132078 | 355 / 1431 | 336.0 / 196.8 | 926.5 | 1.50 |
| P6 | 286 / 1120288 | 306 / 1210 | 310.5 / 187.4 | 884.3 | 1.50 |
| SW | 261 / 970424 | 331 / 1390 | 321.4 / 171.4 | 709.9 | 1.00 |
| PC | 346 / 1142386 | 351 / 1424 | 334.0 / 194.2 | 806.2 | 1.00 |

Byte mạng là dung lượng nội dung GET thành công mà máy chủ vừa phục vụ, kể cả worker. Loopback gửi dữ liệu chưa nén; số này không dự báo hóa đơn CDN. Bộ đếm `memdiag.meter` ghi byte texture và vertex/index buffer qua WebGL; kích thước ảnh khung mặc định, bộ đệm hệ điều hành và tổng RAM của GPU nằm ngoài phép đo. Lấy mẫu heap 250 ms và ở cuối khung, báo đỉnh quan sát được.

## CPU và khung bị khựng

| Máy | Khởi động · script / layout+style / GC (s) | Chơi · task / script / layout+style / GC (s) | Chơi · Three draw / stack shader (s) |
|---|---|---|---|
| P4 | 0.82 / 0.18 / 0.74 | 13.32 / 11.28 / 0.73 / 0.17 | 3.15 / 0.29 |
| P6 | 1.73 / 0.30 / 1.08 | 20.14 / 17.27 / 1.05 / 0.19 | 4.37 / 0.24 |
| SW | 11.59 / 0.04 / 0.26 | 26.76 / 23.64 / 0.35 / 0.27 | 21.29 / 20.77 |
| PC | 0.30 / 0.05 / 0.26 | 3.07 / 2.73 / 0.10 / 0.06 | 0.85 / 0.25 |

CDP Performance cung cấp TaskDuration, ScriptDuration và LayoutDuration + RecalcStyleDuration. Chúng không bao trọn việc đánh giá module dưới ScriptDuration. CPU profile đặt chu kỳ lấy mẫu mục tiêu 2 ms. Số script/layout khi mở dừng ở nút VÀO PHỐ, còn cửa sổ GC khởi động kết thúc ở khung đầu sau khi vào. Cột GC, Three draw và shader lấy từ stack, có thể chồng với script và nhau. Cửa sổ CPU chơi từ world tới hết chặng đêm, gồm bước chọn vai. Các số shader gồm thời gian main thread chờ driver ở lần đầu dùng chương trình. Không quy đổi thời gian này thành mili giây GPU thuần.

- **P4.** Một khung hiên D7 kéo dài 2.990 ms, trong đó 2.322 ms mẫu nằm dưới `worldProbe → groundAt`; GC trong khung 28 ms. Đặt biển xảy ra khi landmark cuối công bố, nên tùy lượt có thể rơi ở một chặng khác. Hai giai đoạn boot chậm nhất là hoàn thiện thế giới (7,88 s) và mặt đất (6,58 s).

- **P6.** Khung đêm 4.458 ms có 3.526 ms dò mặt đặt biển và 25 ms GC. Giai đoạn boot hoàn thiện thế giới 12,04 s, mặt đất 9,91 s. Raycast của Three đi qua nhiều tam giác dù đoạn tia chỉ dài 1,7 m. Phần dựng vỉa hè/loại lấn lòng đường, nhân vật nền, HUD và công bố dữ liệu đều hiện trong profile.

- **SW.** Trung vị 254/288 khoảng khung vượt 100 ms. Ở lượt 3, một khung đi xe kéo dài 7.247 ms; 6.855 ms mẫu nằm trong đường gọi shader/lần đầu dùng chương trình. Warmup có ngân sách 1,5 s nhưng một thao tác không ngắt quãng có thể giữ main thread lâu hơn; giai đoạn shader lúc mở có trung vị 16,61 s. SwiftShader là phép đo CPU phần mềm, tách riêng mọi kết luận về Metal.

- **PC.** Thiết lập iGPU trên Metal có p5 35,1 fps, nhưng khung 721 ms ở sân vẫn có 543 ms dò biển. Hạ chi tiết khắp thành phố ít liên quan đến lần đứng hình này.

| Máy | Road clearance / centralstrip / terrain khi mở (s CPU mẫu) | NPC-giao thông / HUD / streaming / GLB parse / GC lúc chơi (s CPU mẫu) |
|---|---|---|
| P4 | 3.93 / 2.61 / 2.34 | 1.53 / 0.95 / 0.28 / 0.17 / 0.17 |
| P6 | 6.07 / 4.02 / 3.60 | 2.21 / 1.17 / 0.48 / 0.21 / 0.19 |
| SW | 0.97 / 0.63 / 0.56 | 0.33 / 0.39 / 0.01 / 0.07 / 0.27 |
| PC | 0.94 / 0.61 / 0.49 | 0.29 / 0.14 / 0.04 / 0.03 / 0.06 |

Trong lượt gốc P6 số 1, máy chủ phục vụ 34.10 MiB từ assets_lite và 14.24 MiB từ js. N1_Nam.glb riêng lẻ 4,25 MiB. Cache máy chủ QA dùng no-store. Với ba lượt P6, stack âm thanh có trung vị 93 ms trong toàn cửa sổ chơi. Giao thức hiện có ô AOI 128 m, STATE khi di chuyển 15 Hz và khi đứng 2 Hz. Chế độ solo chưa đo được chi phí đồng bộ người chơi thật.

GLB parse là stack GLTFLoader/meshopt trên main thread. Meshopt đã có worker, atlas mặt phố cũng đã có worker. Mẫu ở đây không đo CPU trong worker. Không gán mọi gián đoạn lúc xe chạy cho giải mã GLB. Mở `long-frames.json` để thấy thời điểm, chặng, độ dài và phần stack thực sự nằm trong khung. Có thể nạp tệp `boot.cpuprofile.gz` hoặc `play.cpuprofile.gz` đã giải nén vào Chrome DevTools.

## 16 ý tưởng đã xếp hạng trước khi bật cờ

| Hạng | Việc cụ thể và căn cứ đo | Giả thuyết lợi ích | Thiệt hại có thể có | TIER | Công | Chủ duyệt trước khi bật? |
|---:|---|---|---|---|:---:|---|
| 1 | Khoanh vùng tam giác trước khi dò mặt đất để đặt biển địa danh. Stack groundAt mất 2.20 s P4 và 3.53 s P6 sau khi vào. | Bớt 1–3 s ở khung khựng đầu tiên | Biển sai độ cao nếu bỏ sót mặt sát mép. So tọa độ và toàn bộ biển. | 0–1 | M | Không, nếu tọa độ khớp |
| 2 | Áp trần atlas đã dùng trên iOS cho các máy yếu khác trước khi tải ảnh lên GPU. Đỉnh texture 310–336 MiB. | Bớt 35–100 MiB bộ nhớ ảnh | Mờ chữ hoặc vật liệu khi nhìn gần | 0–1 | S | Có, xem ảnh cổng và trường |
| 3 | Thử ngân sách điểm ảnh ở T0; ở T1 giới hạn cảnh ở độ phân giải CSS và bỏ MSAA trong cờ thử. SW có 254/288 khung trên 50 ms; P6 vẽ ở DPR 1.5. | SW bớt 10–100 ms/khung; P4/P6 bớt 0–8 ms nếu bị giới hạn ở bước tô điểm ảnh | Răng cưa, mất chi tiết xa; HUD tiếp tục theo độ phân giải màn hình | 0–1 | S | Có |
| 4 | Giảm tạo mảng và vector tạm khi chia mặt vỉa hè centralstrip; giữ nguyên thứ tự đỉnh và pháp tuyến. Riêng các hàm ẩn danh trong centralstrip tốn 2.57 s P6 lúc mở. | Bớt 0.4–1.8 s khi mở | Lệch mép lát nếu đổi phép tính | 0–1 | M | Không nếu hash hình khớp |
| 5 | Làm ấm theo tập vật liệu ở sân, rồi đưa biến thể xa vào hàng đợi KHR_parallel_shader_compile. SW hết ngân sách warmup; stack shader gặp cả sau lúc vào. | Mục tiêu bớt 100–800 ms ở khung mới lộ vật liệu; có thể chuyển chi phí sang lúc mở | Vật hiện muộn; thời gian chờ dài nếu làm ấm quá nhiều | 0–1 | M | Có nếu kéo dài màn chờ |
| 6 | Chia lượt công bố landmark và GLB theo thời gian thực còn lại trong khung; ưu tiên trường đang đứng. P6 stack streaming 643 ms trong lượt chơi. | Giảm 10–50 ms ở khung công bố | Xuất hiện trễ khi chạy xe | 0–1 | M | Có |
| 7 | Gộp các mesh nền cùng vật liệu và theo ô có thể cull độc lập. P6 hiên D7 có 504 lệnh vẽ, khoảng 1.27 triệu tam giác mỗi khung. | Mục tiêu bớt 40–100 lệnh, 1–5 ms CPU | Gộp quá rộng làm nhiều tam giác xa vẫn bị vẽ | 0–1 | L | Có nếu đổi hình |
| 8 | Giảm tần suất pose/AI của NPC và xe nền xa theo khoảng cách, giữ nội suy và mọi người chơi thật. P6 stack NPC/giao thông 2.55 s trong lượt. | Bớt 1–4 ms/khung ở đoạn đông | Người đi bộ xa kém mượt, xe rẽ bị giật | 0–1 | M | Có |
| 9 | Chỉ quét DOM chặn thông báo khi hàng đợi có việc; gom các lần đọc layout trước khi ghi. P6 stack HUD 1.40 s. | Bớt 0.5–3 ms/khung có HUD hoạt động | Thông báo thoại, hộp vai có thể mất ưu tiên | 0–1 | M | Không nếu thứ tự và bàn phím khớp |
| 10 | Cache dữ liệu hình học dùng lại giữa road clearance và terrain trong một lần dựng. P6 riêng anonymous road_clearance 1.90 s và indexedWaterSD 1.36 s. | Bớt 0.3–1.5 s khi mở | Cache quá lớn hoặc dùng nhầm tọa độ sát rìa | 0–1 | M | Không nếu hash khớp |
| 11 | Phân ngân sách giải mã GLB theo số byte đang chờ, dùng lại worker meshopt hiện có và hoãn upload mesh nền. P6 hình lên 187 MiB, heap trên 800 MiB. | Bớt 10–40 MiB đỉnh nhất thời; mục tiêu 5–25 ms/đợt upload | Chậm hiện NPC nền vừa tới | 0–1 | M | Có |
| 12 | Tách dữ liệu nhiệm vụ, danh bạ NPC và tài sản trang trí theo lần tương tác đầu tiên; giữ trước nội dung sân trường. Qua loopback tới khung đầu 36–43 MiB, npc_index riêng gần 2 MiB mỗi lần tải. | Bớt 2–6 MiB trước tương tác; khoảng 1.7–5 s trên đường 10 Mbit/s trước nén/cache | Lần mở bảng đầu có thể chậm | 0–1 | M | Có nếu nội dung hiện muộn |
| 13 | Thí điểm KTX2/Basis riêng atlas không viết chữ; so VRAM, decode và chất lượng với trần kích thước trước tiên. Bằng chứng là bộ đếm WebGL 310–336 MiB ảnh. | Mục tiêu thêm 15–50 MiB đối với phần chuyển đổi | Vân nén, hỗ trợ định dạng/chi phí worker | 0–1 | L | Có |
| 14 | Chỉ dựng mô hình phẳng thay công trình nền xa khi thử nghiệm giảm hình học cho thấy lợi ích; giữ gần, trường, địa danh và đèn đêm. P6 ride gần 0.99 triệu tam giác trung vị. | Mục tiêu bớt 0.15–0.35 triệu tam giác; 1–6 ms | Nhấp nháy chuyển LOD, thay đường chân trời | 0–1 | L | Có |
| 15 | Bộ điều khiển 30 fps thử từng bước riêng, bỏ qua khởi động/tab ẩn, trả độ nét khi CPU là giới hạn, đánh giá nhiệt qua lượt 20 phút. P6 p5 8.82 fps ngay cả khi p50 26. | Mục tiêu bớt 2–8 ms p95 ở chế độ bị giới hạn điểm ảnh; 0 khi nghẽn CPU | Dao động độ nét, hao pin nếu thử liên tục | 0–1 | M | Có |
| 16 | Tách giải mã âm thanh hiếm khỏi thao tác đầu, theo mẫu hồ sơ CPU âm thanh trước khi quyết. Mạng solo và cửa sổ ngắn chưa định lượng tải AOI hay nhiệt. | Ngân sách thử 0–20 ms lúc chạm; AOI chưa có ước lượng đáng tin | Âm báo vào muộn. Giữ AOI 128 m và người thật | 0–1 | S | Có nếu đổi âm/ngữ nghĩa |

Các dự báo trên dùng bốn lượt đầu đã kiểm tra di chuyển, đúng thời điểm ghi IDEAS_READY. Các bảng còn lại dùng toàn bộ lượt hợp lệ. Chi phí CPU lồng nhau và mức tiết kiệm dự kiến không cộng dồn. Bóng động và hậu kỳ vốn đã bị cắt ở các cấu hình này, nên dành ngân sách thử nghiệm cho các stack đã xuất hiện; giữ đèn phố đêm.

## Ba nguyên mẫu và kết quả

Chỉ TIER 0/1 nhận đúng một giá trị URL hợp lệ. `?smooth=signs` tạo các nhóm 128 tam giác cho tia dò biển tĩnh, giữ nguyên phép giao mặt của Three, nhóm vật liệu và biến đổi, rồi bỏ danh sách sau khi đặt biển. `?smooth=textures` dùng trần atlas sẵn có trên iOS cho các atlas được đăng ký: 1.024 px cho atlas chính và 512 px cho atlas phụ. `?smooth=pixels` thử DPR 0,625 ở SW và ngân sách DPR 1, không MSAA ở T1; lựa chọn `?sharp=` rõ ràng vẫn thắng. `?smooth=1` bật cả ba. Đây là phép thử điểm ảnh cố định; bộ điều khiển thích nghi là ý tưởng 15.

| Máy | Cờ | FPS giữa / p5 | >50 / >100 ms | Khung tệ nhất (s) | Ảnh MiB | Heap MiB | CPU dò biển (s) | Nút (s) |
|---|---|---|---|---|---|---|---|---|
| P4 | Gốc | 29.3 / 12.0 | 49 / 8 | 2.90 | 336.0 | 926.5 | 2.21 | 30.42 |
| P4 | Dò biển | 29.8 / 11.2 | 46 / 11 | 0.84 | 338.0 | 912.0 | 0.24 | 30.43 |
| P4 | Atlas | 29.6 / 12.3 | 53 / 9 | 2.94 | 266.3 | 1031.4 | 2.27 | 30.38 |
| P4 | Điểm ảnh | 29.7 / 11.9 | 49 / 10 | 2.84 | 335.3 | 1197.8 | 2.18 | 30.47 |
| P4 | Cả ba | 29.9 / 11.4 | 50 / 9 | 0.84 | 266.3 | 1124.5 | 0.23 | 30.44 |
| P6 | Gốc | 26.2 / 9.0 | 80 / 20 | 4.43 | 310.5 | 884.3 | 3.42 | 44.43 |
| P6 | Dò biển | 26.7 / 8.2 | 82 / 17 | 1.25 | 310.5 | 903.8 | 0.37 | 44.29 |
| P6 | Atlas | 26.5 / 8.7 | 84 / 24 | 4.36 | 253.9 | 1180.2 | 3.37 | 45.63 |
| P6 | Điểm ảnh | 26.9 / 8.9 | 84 / 19 | 4.40 | 322.6 | 1168.1 | 3.36 | 44.40 |
| P6 | Cả ba | 26.5 / 7.8 | 78 / 25 | 1.22 | 254.0 | 1126.0 | 0.39 | 45.71 |
| SW | Gốc | 3.0 / 0.7 | 254 / 254 | 4.18 | 321.4 | 709.9 | 0.53 | 32.12 |
| SW | Dò biển | 2.9 / 0.8 | 248 / 248 | 5.06 | 321.4 | 740.8 | 0.07 | 31.66 |
| SW | Atlas | 2.9 / 0.7 | 252 / 251 | 6.85 | 251.0 | 718.5 | 0.52 | 31.56 |
| SW | Điểm ảnh | 4.2 / 0.8 | 249 / 247 | 4.23 | 321.4 | 801.3 | 0.54 | 31.93 |
| SW | Cả ba | 4.1 / 0.8 | 248 / 247 | 4.13 | 249.7 | 741.0 | 0.06 | 31.36 |
| PC | Gốc | 60.6 / 35.1 | 3 / 2 | 0.72 | 334.0 | 806.2 | 0.56 | 9.08 |
| PC | Dò biển | 61.0 / 38.6 | 4 / 1 | 0.21 | 335.3 | 811.0 | 0.06 | 9.06 |
| PC | Atlas | 60.6 / 40.0 | 3 / 1 | 0.72 | 270.9 | 788.1 | 0.55 | 9.13 |
| PC | Điểm ảnh | 60.6 / 37.2 | 3 / 1 | 0.72 | 336.0 | 807.4 | 0.55 | 9.03 |
| PC | Cả ba | 60.4 / 39.2 | 3 / 1 | 0.21 | 268.9 | 821.0 | 0.07 | 9.09 |

## So sánh cùng chặng

| Máy | Chặng | Gốc FPS giữa / p5 | Cả ba FPS giữa / p5 | Gốc → cả ba (>100 ms) | Gốc → cả ba (lệnh vẽ giữa) |
|---|---|---|---|---|---|
| P4 | Sân lễ | 31.7 / 16.7 | 30.3 / 16.6 | 1 → 1 | 307 → 307 |
| P4 | Hiên D7 | 31.2 / 9.5 | 30.9 / 10.3 | 3 → 2 | 518 → 514 |
| P4 | D6 | 30.8 / 22.0 | 29.2 / 21.6 | 1 → 1 | 295 → 294 |
| P4 | Xe máy | 24.6 / 10.6 | 27.4 / 8.7 | 3 → 5 | 202 → 202 |
| P4 | Đêm | 30.5 / 19.8 | 30.3 / 18.7 | 0 → 0 | 129 → 129 |
| P6 | Sân lễ | 31.2 / 12.9 | 30.3 / 13.0 | 1 → 1 | 306 → 307 |
| P6 | Hiên D7 | 27.5 / 12.4 | 28.7 / 11.8 | 1 → 1 | 504 → 504 |
| P6 | D6 | 28.2 / 19.2 | 29.2 / 18.8 | 1 → 1 | 286 → 286 |
| P6 | Xe máy | 20.0 / 7.5 | 18.4 / 6.6 | 14 → 19 | 188 → 189 |
| P6 | Đêm | 28.9 / 6.7 | 29.7 / 6.6 | 3 → 3 | 129 → 130 |
| SW | Sân lễ | 3.1 / 0.8 | 4.2 / 1.1 | 44 → 41 | 290 → 290 |
| SW | Hiên D7 | 2.4 / 0.5 | 3.4 / 0.5 | 41 → 39 | 474 → 474 |
| SW | D6 | 2.8 / 2.3 | 4.0 / 3.3 | 48 → 48 | 262 → 262 |
| SW | Xe máy | 3.1 / 0.6 | 4.5 / 0.7 | 79 → 75 | 184 → 183 |
| SW | Đêm | 5.3 / 0.9 | 9.1 / 1.3 | 44 → 42 | 120 → 121 |
| PC | Sân lễ | 61.7 / 39.8 | 59.9 / 40.0 | 1 → 1 | 346 → 346 |
| PC | Hiên D7 | 59.3 / 41.3 | 60.6 / 42.4 | 1 → 0 | 522 → 522 |
| PC | D6 | 60.4 / 43.3 | 61.7 / 40.6 | 0 → 0 | 315 → 315 |
| PC | Xe máy | 62.7 / 27.9 | 59.7 / 35.7 | 0 → 0 | 410 → 420 |
| PC | Đêm | 61.0 / 41.7 | 60.2 / 41.5 | 0 → 0 | 110 → 110 |

Mỗi mức thử riêng cũng có đủ năm chặng, ba lần. `route-medians.csv` chứa toàn bộ ma trận; `routes.csv` giữ từng lượt, `runs.csv` giữ boot và số đo cả tuyến. Khung đầu của từng chặng giữ cả chi phí chuyển vị trí/camera. Thứ tự bốn cờ luân phiên giữa ba lượt; bản nền dựng trước nguyên mẫu. Khác biệt nhỏ trên máy dùng chung nên được kiểm tra lại trên thiết bị thật.

## Ảnh cùng góc và đối chứng

Bốn tờ tiếp xúc xếp cột gốc, dò biển, trần ảnh, điểm ảnh, cả ba. Mỗi tờ có sân lễ, hiên D7, cầu thang D6 và đêm Lạch Tray. Ảnh dùng để so nằm trong `<cờ>/<máy>/1/`, hoặc thư mục con `matched/` nếu phải khóa lại tiêu cự sau khi xuống xe; camera được đóng ở cùng ma trận thế giới và hình chiếu cho từng cặp, sau năm cửa sổ đo khung hình. Mốc cuối bộ nhớ heap và byte phục vụ của lượt 1 có bao gồm thời gian chụp ảnh. HUD và người qua lại có thể thay đổi theo thời gian. [P6](/Users/macstudio/hp-world-work/jobs-out/LOWEND1_SHARED/contact-phone6.jpg) · [P4](/Users/macstudio/hp-world-work/jobs-out/LOWEND1_SHARED/contact-phone4.jpg) · [PC](/Users/macstudio/hp-world-work/jobs-out/LOWEND1_SHARED/contact-metal.jpg) · [SW](/Users/macstudio/hp-world-work/jobs-out/LOWEND1_SHARED/contact-software.jpg)

Ảnh phóng gấp đôi từ cùng vùng điểm ảnh cho thấy chữ trên bảng tri ân, lan can và đèn phố ở độ phân giải CSS gốc. [Chi tiết P6](/Users/macstudio/hp-world-work/jobs-out/LOWEND1_SHARED/detail-phone6.png)

**Phép dò biển.** Trên P6, ba khung xấu nhất của ba lượt nằm trong khoảng 4.39–4.46 s ở bản gốc và 1.23–1.25 s khi thử riêng. CPU lập chỉ mục nằm ngay trong lượt đo. So được đủ 29 mã, hai tọa độ mặt bằng và cao độ với gói gốc trong 57/64 lượt có bản ghi vị trí. Hai bản dựng dùng cùng thuật toán thử giao tam giác của Three. Những thay đổi chuyển động trong ảnh được kiểm soát bằng ma trận camera và giờ cảnh đã lưu.

**Ngân sách atlas.** Đỉnh bộ nhớ texture đổi P4 -69.7 MiB, P6 -56.5 MiB, SW -70.4 MiB, PC -63.0 MiB. Đây là số byte ảnh đã cấp phát qua WebGL. Cần đo áp lực RAM thực tế và lần hệ điều hành thu hồi tab riêng. Ở P6, đỉnh heap JavaScript quan sát được đổi từ 884 lên 1180 MiB với atlas. Cần đo vòng đời canvas và GC trước khi kết luận về tổng bộ nhớ trên điện thoại.

**Ngân sách điểm ảnh.** Trên SW, DPR từ 1 xuống 0.625, tương ứng 60.9% ít điểm ảnh 3D hơn. FPS giữa đổi 3.0 → 4.2. P6 có p5 9.0 → 8.9, còn PC có DPR 1 ở cả hai lượt. Các hàng PC kiểm soát nhiễu khi chính sách điểm ảnh đã trùng với mặc định.

**Cả ba.** Số khung trên 100 ms khi bật cùng lúc, so với gốc, là P4 8 → 9, P6 20 → 25, SW 254 → 247, PC 2 → 1. Mốc 30 fps ổn định yêu cầu ít nhất 95% khoảng khung ≤33,3 ms trong phép đo này. Các số theo chặng cho phép phân biệt tác dụng giảm một lần đứng hình với thay đổi nhịp vẽ liên tục.

**Gói mới khi bỏ cờ.** Mỗi máy có thêm một lần đối chứng, ngoài ba lượt nền. Các số sau chỉ dành kiểm tra độ lớn của dao động.

| Máy | FPS giữa / p5, gốc → bỏ cờ | Thời gian nút (s), gốc → bỏ cờ | DPR, gốc → bỏ cờ |
|---|---|---|---|
| P4 | 29.3 / 12.0 → 29.9 / 13.3 | 30.42 → 30.43 | 1.5 → 1.5 |
| P6 | 26.2 / 9.0 → 26.1 / 9.2 | 44.43 → 44.24 | 1.5 → 1.5 |
| SW | 3.0 / 0.7 → 3.0 / 0.7 | 32.12 → 32.49 | 1 → 1 |
| PC | 60.6 / 35.1 → 59.9 / 41.0 | 9.08 → 9.00 | 1 → 1 |

**Chuyến xe bổ sung ở tốc độ trò chơi.** Sau khi đo và chụp, đặt xe tại đầu tuyến rồi chỉ điều khiển hướng và ga. Khoảng đường theo chỉ số mét gần nhất trên đường có hướng. Mỗi hàng là một chuyến, đi ban ngày, khi cache đã ấm. Các hàng có cùng mã máy và adapter như bảng cấu hình. Dấu — là lượt mất kết nối trước khi thu được danh sách khoảng khung.

| Máy | Cờ | Mốc cuối (m) | Thời gian (s) | FPS giữa / p5 | Trạng thái |
|---|---|---|---|---|---|
| PC | Cả ba | 2104 | 204.1 | 61.3 / 43.7 | Đến đích |
| P6 | Cả ba · chụp lại | 2104 | 217.7 | 29.9 / 17.5 | Đến đích |
| P6 | Cả ba | 751 | 188.7 | 30.1 / 19.6 | Kẹt xe |
| PC | Bỏ cờ | 2104 | 203.1 | 61.3 / 43.9 | Đến đích |
| P6 | Bỏ cờ | 2104 | 199.0 | 30.1 / 17.3 | Đến đích |

Trên P4, hàng người, bảng tri ân và hình khối mái còn cùng vị trí ở sân. Với cờ điểm ảnh, mép mái dốc, nan bánh xe và khung cửa sổ xa có bậc răng cưa rõ hơn. Nhãn DOM và nút tương tác vẫn giữ nét. Riêng trần atlas cho hình tổng thể sân gần với gốc hơn khi nhìn ở kích thước 932×430.

Ở SW, cờ điểm ảnh làm nhòe biển cửa hàng xa và đường ron của vỉa hè. Nguồn đèn và mảng sáng trên lòng đường vẫn hiện lúc 21:00. Xe, người và thông báo thay đổi theo thời điểm chụp; đối chiếu chất lượng bằng mái, cửa sổ, mặt bậc và mặt đường cố định.

Ảnh phóng P6 cho thấy một số thanh chia cửa sổ xa biến thành nét đứt khi giảm điểm ảnh. Trên SW, ảnh cầu thang D6 có một mảng tối ở góc phải phía trên ở cả hai cột dùng cờ điểm ảnh. Ba ảnh còn lại cùng camera không có mảng này. Chưa tách được vật thể chuyển động khỏi ảnh hưởng của raster, vì vậy giữ cờ này ở mức thử nghiệm. Một số nhãn giờ HUD vẫn hiện 12:59 sau khi chuyển cảnh nhanh trong khi giờ cảnh và ánh đèn đã ở 21:00. Thông báo che một phần bậc trong ảnh atlas P6; ảnh P4 và PC cung cấp thêm góc so cùng cầu thang.

Hai lượt thử bổ sung P6 đầu mất kết nối trình duyệt sau khi đã đo đủ năm chặng, gần giới hạn 300 s mặc định của lệnh con gpulock. Các biên nhận riêng nằm trong `diagnostics/`. Một lượt hoàn tất với bộ lái đầu tiên bị kẹt trong giao thông ở mét 751. Lượt P6 chụp lại và các lượt đối chứng sau dùng bộ lái dò khoảng trống phía trước khi chọn làn. Từ điểm xuất phát, bộ lái chỉ chỉnh hướng và ga, còn phép va chạm và chuyển động do trò chơi xử lý. Sự kiện mất kết nối trong phép thử này chưa xác định được nguy cơ hệ điều hành thu hồi tab trên điện thoại thật.

Tuyến lặp ba lần ở cả bốn cấu hình là bài stress 96 vị trí. Các chuyến tốc độ thường chỉ đo bổ sung trên PC và P6. P4 và SW chưa có số FPS của một chuyến lái liên tục toàn tuyến.


## Các đợt đề nghị và quyết định của chủ dự án

1. **Đợt 1 – loại khựng không đổi cảnh.** Đưa phép dò biển ra một bản thử độc lập. So đủ 29 vị trí, phép chiếu của biển, p95 và khung tệ nhất ngay sau spawn trên một máy Android 3–4 GB và một máy iOS. Tiếp đó thử tối ưu cấp phát vỉa hè với hash hình học. Hoàn tác qua cờ riêng nếu sai vị trí.

2. **Đợt 2 – bộ nhớ và độ nét.** Cho chủ dự án chọn trần atlas theo ảnh sân trường, biển và quần áo. Thử `textures` trước, rồi `pixels` độc lập trên GPU phần mềm. Tạm giữ độ nét mặc định trên điện thoại. P6 thử riêng điểm ảnh được p5 8,94 fps so với 8,97 fps ở gốc. Đo 20 phút đi phố, mất/khôi phục context, nhiệt, pin và đỉnh RAM thật. Mục tiêu p5 ≥30 fps, không có lần nạp lại tab và giảm số khung >100 ms ở cùng lượt; giữ chế độ đối chứng.

3. **Đợt 3 – tải nền.** Thử ngân sách công bố theo khung và KHR warmup theo góc sắp nhìn, sau đó mới thử gộp draw call/NPC nền. Cần chủ duyệt hình ở đêm, khoảng nhìn và chuyển LOD. Giữ quy tắc camera điện thoại tối đa 90 m, thời tiết tắt, người chơi thật luôn nhìn thấy theo quy tắc hiện hành. TIER 3 và AOI 128 m không nằm trong phạm vi các cờ.

## Kiểm thử và bằng chứng

Gói chạy đối chiếu 4aa703d4 và gói gốc d225b3f9 có cùng 4.666 đường dẫn. SHA-256 khác ở js/lm/place_signs.js, js/sharp.js, js/tex_cap.js và version.json. Mọi tệp khác trong gói và pin asset khớp. Các commit sau 4aa703d4 chỉ thay công cụ QA, ghi chú và báo cáo. Chạy cùng 288 tổ hợp cho từng phép so chính sách độ nét, chuỗi điều khiển và trần atlas với URL thiếu cờ, smooth=0 và giá trị lạ. Cả ba phép so với gốc đều cho cùng kết quả. Bốn lượt bỏ cờ trên gói mới đo cả đường chơi. Tần số khung và ảnh động trên máy dùng chung không thể bằng nhau từng byte. Xem off-parity.json, các vị trí biển và camera đã đối chiếu.

Bốn hồi quy trong tests/lowend1_smooth.test.mjs đỏ trên gốc ở cả hai chế độ và xanh 4/4 ở cả hai chế độ trên nhánh. Từng phép thử xác nhận lựa chọn cờ/TIER, trần ảnh, raster/DPR qua bind–resize–pin và kết quả giao tam giác qua nhóm vật liệu/biến đổi. Nhánh giữ toàn bộ assertion hiện có. Cả sáu tệp JS/ESM đã qua node --input-type=module --check, và js/main.js giữ 1.798 dòng.

Chạy tuần tự 22 tệp trực tiếp, gồm gfx_patch_audit, e10_hermetic_census, bộ TIER/thiết bị và mọi tệp kiểm thử đọc trực tiếp tệp thay đổi. Mỗi tệp chạy plain rồi --import ./tests/net/register.mjs, giới hạn 225 s. 41/44 lượt xanh, lượt lâu nhất 71.1 s. A9 trees hết 60 s trong cùng assertion raster ở hai chế độ trên cả hai cây. D13 tier gặp window is not defined ở plain trên cả hai cây, còn preload xanh. Hai trường hợp này xếp base/env.

Đã chạy lại cả 21 tệp hiện hữu ở cả hai chế độ trên gốc sạch. Cả 42 kết quả xanh/đỏ đều khớp với nhánh, kể cả gfx_patch_audit, e10_hermetic_census và toàn bộ tệp TIER/thiết bị trong danh sách.

Preflight trên diff đủ so với SHA ghim chọn 873/2.309 tệp, full=no. Theo quy tắc hotfix cấm chạy selector diện rộng 53 phút và toàn bộ suite, lệnh --run dùng primer chính thức với --base d225b3f9878d1a155593d5ed49581118279bbffa --files-from E/direct-tests.txt --concurrency 1 --test-timeout 225000. Danh sách đầu vào có 22 tệp trực tiếp. Primer mở rộng qua dependency của chính các tệp này. Hai lượt đầu dừng ở nhóm Pages với exit 124 do gpulock trên Mac mặc định chỉ cho lệnh con 300 s. Lượt chính chạy lại toàn bộ phạm vi với --timeout-sec 6600 của gpulock và timeout ngoài 115 phút. Log đầy đủ lưu ở checks/selector-run.log.

```text
TEST_SELECT_INFO base=files changed=22 selected=114/2309 full=no graph_ms=657 parsed=6352 reparsed=0
TEST_SELECT pass=1325 fail=18 files=113 ms=1045928 skip=18
```

1 dòng TEST_SELECT_DARWIN_SKIP của primer thuộc base/env trên macOS. tests/fix2fu_watchdog.test.mjs.

Cả 18 kết quả đỏ của selector đều tái hiện trên gốc d225b3f. Có 17 phép kiểm con trong chín tệp; Node đếm thêm phép kiểm cha NX20 khi g5b đỏ. Tên và chẩn đoán đầu của từng phép kiểm con khớp. Đối với build_pages, lượt chạy lại cả tệp trên gốc chạm trần 225 s. Chạy riêng đúng phép kiểm “kế hoạch dựng từ HEAD” tái hiện cùng tệp ảnh và hai kích thước. Chi tiết từng assertion có trong `checks/matching-selector-assertions.json`.

| Tệp | Kết quả trên cả nhánh và gốc |
|---|---|
| tests/a9_trees.test.mjs | 1 · đợi raster 60 s |
| tests/nqo/nqoc_build.test.mjs | 1 · hàm remoteSoleMatrices không được định nghĩa |
| tests/nx20_hermetic_inputs.test.mjs | 1 con + 1 cha · ma trận G5b lệch chữ số dấu phẩy động cuối so với fixture |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 · supervisor không tìm thấy prctl trên macOS |
| tests/pages/build_pages.test.mjs | 1 · asset D_portrait_man_ga.webp có 10.650 byte, oracle đòi 42.648 |
| tests/pages/cifix112_registered_school_oracles.test.mjs | 2 · cùng pin tools/build_pages.mjs trong hai chế độ |
| tests/pages/rgclean3b_slice.test.mjs | 1 · cùng pin tools/build_pages.mjs |
| tests/v2/nx07_migration_scope.test.mjs | 2 · supervisor yêu cầu Linux /proc và prctl |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 · fixture khởi động/supervisor Linux |

Những dòng trên xếp base/env. Bốn hồi quy LOWEND1 đều xanh trong lần chạy selector.


Bằng chứng và ảnh ở `~/hp-world-work/jobs-out/LOWEND1_SHARED/`; log kiểm thử ở `~/hp-world-work/jobs-out/LOWEND1/checks/`. Gói, mã sự kiện và cờ đã thử ghi trong từng `run.json`. Tệp `ideas-ready.md` là bản xếp hạng trước thử nghiệm. Lệnh tái hiện một ô ở thư mục gốc: `HPW_LOWEND_TMP=<thư mục tạm riêng> node tools/qa/gpulock.mjs run --timeout-sec 900 -- node tools/qa/lowend1/capture.mjs E/candidate/dist <thư mục bằng chứng> phone6 signs 1`. Đổi profile, cờ và số lượt theo bảng. Ngày hệ thống của phép đo nằm trong cửa sổ spawn nqyard.

## Test oracles updated

Không sửa assertion hiện có. Incidental: không có.

STATUS: GO
