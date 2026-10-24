# D6 — thiết bị, tải và đồ hoạ (25/10/2026)

## Đã nối vào bản demo

- Menu Cài đặt dùng `css/uikit.css`, token, nút/panel/field/switch/icon và hình Ga của UI kit. Giá trị lưu ở `hp3d.graphics.v1`. Chất lượng theo GPU/TIER; chọn mức chất lượng hoặc tiết kiệm dữ liệu sẽ tải lại cảnh. Cảm ứng chỉ quyết định điều khiển.
- Khoảng nhìn, bóng, trần người đi bộ, hiệu ứng mưa, FPS và tiết kiệm pin áp dụng trong phiên. Tiết kiệm dữ liệu giảm cụm tải đoán trước quanh điểm vào, bỏ việc tải bản LOD phụ; địa danh gần vẫn được tải khi người chơi đến.
- Tải dần GLB ưu tiên điểm vào (kể cả Ga nếu vào khu Ga), thanh % dựng thế giới, thanh % công trình và mẹo 6 giây đã có. Service worker cache GLB bất biến theo SHA; cũng đăng ký trên localhost để kiểm thử vòng sau.
- Điều khiển chạm đã có joystick trái, vuốt nửa phải xoay camera, nút tương tác, nhảy/còi, ga/phanh khi lái xe, gợi ý xoay ngang và safe area. Nút điện thoại D6 dùng UI kit để mở bản đồ, chat, góp ý và thử mic bằng thao tác giữ. Phép thử mic chỉ kiểm tra quyền và thu âm tại máy, **không gửi tiếng** vì demo chưa có đường truyền giọng nói.

## Đo mạng và giới hạn bằng chứng

Chạy `node tools/qa/gpulock.mjs run --gpu igpu -- bash tools/qa/d6_review.sh front` (script tự mở/đóng cổng 9810). Chrome headless: cáp 50 Mb/s, trễ 20 ms, CPU 1×; 4G 4 Mb/s, trễ 150 ms, CPU 4×. Máy đo dùng GPU trình duyệt trên PC; device emulation đổi viewport/touch/UA, không đổi thành GPU điện thoại. Số byte là `Network.loadingFinished.encodedDataLength`, làm tròn.

| Hồ sơ | Trang mở đầu tới chữ giới thiệu | Dữ liệu đã nhận trong phép đo | Kết quả |
|---|---:|---:|---|
| PC, cáp | 0,41 s | 0,90 MB / 38 request | WebGL2, TIER 2, 8 điều khiển cài đặt, lưu được |
| Android Pixel 5 mô phỏng, 4G | 2,56 s | 0,79 MB / 38 request | WebGL2, cùng GPU host và TIER 2; cảm ứng không hạ cấp |
| iPhone 13 viewport trong Chrome, 4G | 2,76 s | 0,79 MB / 38 request | WebGL2, TIER 2 của GPU host; **không phải Safari** |

Chạy thêm `node tools/qa/gpulock.mjs run --gpu igpu -- bash tools/qa/d6_review.sh game` với mức **Thấp**, profile sạch:

| Hồ sơ | Thời gian tới nút Bắt đầu sẵn sàng | Đã tải tới lúc đó | Công trình trung tâm |
|---|---:|---:|---|
| PC/cáp, CPU 1× | 16,24 s | 10,42 MB / 202 request | 0% lúc đo |
| Android mô phỏng/4G, CPU 4× | 94,64 s | 10,23 MB / 199 request | 0% lúc đo |

Nút Bắt đầu có thể bấm khi thế giới dựng xong; GLB trung tâm tiếp tục tải dần. Vì vậy thời gian trên **không phải** thời gian mọi địa danh hiện đủ. `js/assetsizes.js` ghi tổng bộ GLB 77 MB mức nhẹ, 265 MB mức đầy đủ (đã loại các GLB không phát hành); đó là tổng kho, không phải byte bắt buộc trước khi bấm Chơi. Ở 4 Mb/s, riêng truyền hết 77 MB có sàn lý thuyết khoảng 154 giây, chưa tính trễ/giải mã. Kết quả 4G trên CPU 4× là phép mô phỏng có thể lặp lại, không phải số đo máy Android thật.

`node tools/qa/gpulock.mjs run --gpu igpu -- bash tools/qa/d6_review.sh phone` đi qua màn mở đầu, chọn nhân vật đã lưu, đóng giới thiệu/gợi ý xoay ngang và mở điện thoại: 5 thao tác hiện, dialog mở được, nút điện thoại vẫn nằm trọn trong viewport ngang 844×390, không có lỗi JavaScript (Chrome device emulation, 15,69 s trên cáp). Chưa thử truyền mic vì bản demo không có đường truyền giọng nói.

`node tools/qa/gpulock.mjs run --gpu igpu -- bash tools/qa/d6_review.sh cache` đăng ký service worker rồi lấy GLB fixture có URL bất biến hai lần: cả hai trả cùng nội dung, máy chủ chỉ nhận **1** request; cache `hpworld-heavy-v3` tồn tại. Fixture thử đường cache, không thay thế phép đo dung lượng GLB thật. Worker mới chờ tab cũ đóng trước khi kích hoạt/xoá cache cũ.

### Kiểm lại sau soát (dGPU, 25/10)

Lệnh `d6_review.sh` chạy dưới `gpulock --gpu dgpu` trên cổng 9810. Màn mở đầu: 0,32 s cáp, 2,78 s Android 4G và 2,55 s iPhone viewport 4G; cả ba là WebGL2/TIER 3 trên RTX 4060 Laptop, 8 điều khiển, không có lỗi JS. Thế giới mức Thấp sẵn sàng sau 18,06 s cáp (10,38 MB) và 122,69 s Android 4G + CPU 4× (10,26 MB); GLB trung tâm còn 0% lúc đo. Điện thoại: 5 thao tác, nút nằm trong viewport ngang 844×390, không có lỗi JS. Cache v3: 2 lần lấy fixture, 1 request máy chủ. `--shadows` kiểm riêng tình huống đã lưu bóng tắt rồi bật lại trong phiên. Số đo trên dGPU không thay thế số đo iGPU ở bảng gốc.

## Bảng tương thích

| Môi trường | WebGL | WebAudio | WebRTC/mic | Chạm & bố cục | Mức chứng cứ |
|---|---|---|---|---|---|
| Chrome PC/cáp | WebGL2 đạt | Chưa thử phát âm | Thử mic tại máy sau thao tác giữ | Menu đạt | Chrome headless |
| Chrome Android mô phỏng, CPU 4× | WebGL2 đạt trên GPU PC | Chưa thử phát âm | Quyền mic cần thử máy thật | Viewport dọc đã đo, ngang cần thao tác | Chrome device emulation |
| iPhone viewport trong Chrome | WebGL2 đạt trên GPU PC | Chưa xác nhận Safari | Chưa xác nhận Safari | Viewport dọc đã đo | Không đại diện Safari/WebKit |
| Safari iPhone thật | Chưa xác nhận | Chưa xác nhận mở AudioContext sau chạm | Chưa xác nhận quyền mic/WebRTC | Chưa xác nhận tai thỏ, đổi hướng | Chủ dự án thử máy thật |

## Kịch bản 5 phút trên mỗi máy thật

1. **0:00–1:00:** Xoá cache trang (hoặc dùng profile mới), mở trên 4G rồi Wi-Fi; ghi thời gian từ Chơi ngay đến khi Nhà hát/Ga và người xuất hiện, ghi MB nếu trình duyệt cho xem. Vào lại để so cache.
2. **1:00–2:00:** Mở menu, thử Tự động/Thấp/Vừa/Cao; kiểm GPU/TIER trong Chẩn đoán, đổi khoảng nhìn/bóng/FPS/pin/dữ liệu; tải lại để xác nhận đã lưu. Máy cảm ứng GPU mạnh không được tự hạ TIER vì cảm ứng.
3. **2:00–3:00:** Dùng joystick đi, vuốt phải xoay camera, chạm bản đồ/điện thoại/góp ý; lái xe với ga/phanh và còi. Kiểm nút không chồng nhau khi xoay dọc/ngang.
4. **3:00–4:00:** Kiểm phần tai thỏ và thanh điều hướng; mở chat/bàn phím ảo, đóng bằng Escape/Quay lại; giữ nút thử mic, cấp quyền, nhả ra và xác nhận đèn báo mic hệ điều hành tắt. Không gửi tiếng.
5. **4:00–5:00:** Nghe âm sau lần chạm đầu (WebAudio); chạy 1 phút xem FPS/nhiệt/pin, đổi thời tiết và kiểm mưa; iPhone Safari kiểm WebGL, mất context khi chuyển tab và quyền `getUserMedia`. Ghi model máy, iOS/Android, trình duyệt, TIER/GPU và lỗi nhìn thấy.

Không thể xác nhận Safari, GPU vật lý, nhiệt/pin hay truyền giọng giữa hai người bằng Chrome emulation. Mic hiện chỉ là phép thử thu tại máy; nếu cần hội thoại giọng, phải có đường truyền và chính sách quyền riêng tư của tính năng đó.
