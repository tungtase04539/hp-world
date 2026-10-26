# MECH-07 — Ảnh xưa · Phố nay

Mở **Điện thoại → Máy ảnh → Mở máy ảnh → Ảnh xưa · Phố nay**, hoặc đi từ Sổ tem. Ba bưu ảnh Nhà hát dẫn qua ba mốc ở quảng trường. **Đi tới mốc chụp** mở đường trên bản đồ; tới nơi rồi mở lại camera. Chỉnh ngang/cao theo lời nhắc, giữ yên tới dấu ✓ rồi **Chụp & tải ảnh**. PC dùng chuột hoặc Tab/mũi tên; điện thoại chạm thanh trượt. Bậc3 có30giây, thử lại ngay và tuỳ chọn không giờ. Rung dùng thiết lập hp3d.vibrate.

PNG sạch lấy từ canvas cảnh sau render, có chữ ký Phố Cảng. Bưu ảnh xưa/ảnh vừa chụp hiện trong panel. Ảnh hiện tại chỉ giữ trong bộ nhớ phiên (tối đa8ảnh dùng chung D4/tour), không upload; tải PNG để giữ qua reload. Tiến độ3bậc lưu riêng, migrate mảng save cũ sang envelope version1 khi ghi, không sửa save D4/truyện/hộ chiếu/ví.

Ba ảnh Commons có nhãn public-domain PD-old/PD-US, tác giả không rõ, đầu thế kỷ XX; không gán năm chính xác. assets/history7/provenance.json lưu URL nguồn, metadata giấy phép, hash byte gốc/WebP và phép chuyển đổi. Tái lấy: python tools/qa/mech7_assets.py (Pillow). Không ảnh Google hoặc ảnh sinh AI.

js/shared/history7.js chứa catalog/rules thuần; HISTORY_ENABLED và ctx.historyEnabled=false cho phép tắt adapter. Client kiểm góc/giữ khung và chỉ ghi sau tạo PNG. Online /v1/tour/history kiểm tài khoản/tuổi, rate, bậc, vị trí WALK mới≤2giây, session/correction epoch, thời gian server, lấy mẫu hiện diện200ms và lease≤45giây. Receipt/tem stamp.opera commit cùng transaction; PK chống gửi trùng/mấtACK. Migration201 FK cascade khi xoá tài khoản. Không cấp tiền/đồ/XP/công trạng Hội từ camera: receipt lưu niệm chuyến ghé, không chứng nhận ảnh/pose camera đáng tin. Không mở gate group đang thiếu adapter production.

hp3d:history-metrics chỉ phát trong phiên sau lưu: attempts/completed/retries/cueChanges/choices/durationMs. Không collector hoặc nhận dạng mới. Chưa đo retention/người chơi thật.

QA: npm ci trong server và tools/qa. Pure: node --test tests/history7.test.mjs. Server: node --test test/history7.test.js test/tour_stamps.test.js. Browser: node tools/qa/gpulock.mjs run --gpu igpu -- C:/PROGRA~1/Git/bin/bash.exe tools/qa/mech7.sh before|after|diag. controls là fixture nhỏ SwiftShader, tách khỏi world/performance. HTTP11640; vùng11641–11659 dành kiểm online. Browser đóng finally, server trap. Log/ảnh/index/báo cáo ngoài repo tại phaseD/mech/.
