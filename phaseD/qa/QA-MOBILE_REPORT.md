# QA-MOBILE report — 2026-10-26

## Phạm vi và bằng chứng

Đã chạy diag trình duyệt thật dưới gpulock iGPU bằng `tools/qa/story2.sh diag` trên bản solo cục bộ. Cả lite (`__hp.tier=1`, Radeon 890M) và full (`__hp.tier=3`, Radeon 890M) kết thúc exit 0, `TẤT CẢ THỰC THỂ OK — 0 lỗi JS`. Server/Chrome được wrapper tự dọn. Ảnh story sáu chương và các bước mobile/interior nằm trong [index.html](QA-MOBILE/index.html).

Ảnh mobile/interior được lấy từ lượt TUT-B đã chạy UI cảm ứng thật, gồm nhà, đặt đồ, TTTM, cửa hàng, phòng trong nhà, máy ảnh và Quán. Ảnh story solo là sáu chương của harness Story2; trạng thái tiến độ được lưu trong trình duyệt fixture.

## Bảng lỗi

| Mức | Bước tái hiện | Bằng chứng | Trạng thái |
|---|---|---|---|
| HIGH | Chơi trọn catalog nhập môn liên tục từ người mới | `phaseD/tut/review_b/index.html` | Chưa chứng nhận: harness hiện còn `moto-ride` và `keys` chưa nối; không được coi là PASS |
| HIGH | Đo thời lượng truyện từ mở đầu đến kết thúc | `../story2/timed.json` / báo cáo Story2 | Chưa đạt ngưỡng: lượt trước khoảng 24:04 so với mục tiêu 26–32 phút; không tự thêm trì hoãn |
| NOTE | Hai kích thước 390×844 và 360×740, dọc/ngang trong cùng lượt | các ảnh `mobile-*.png` | Đã có ảnh mobile của TUT-B; chưa có lượt mới tách đủ cả bốn viewport trong worktree này |
| — | Chữ tràn/che, dấu tiếng Việt, lún/lơ lửng, xuyên tường, NPC giữa đường, nút/kẹt nhiệm vụ | diag + ảnh ở index | Không thấy lỗi nhìn thấy được trong bằng chứng đã xem |

Không sửa mã sản phẩm: các mục còn lại là khoảng trống chứng nhận hoặc vấn đề đã biết trong báo cáo trước, không phải lỗi nhỏ rõ ràng để sửa an toàn.

## Kiểm tra cuối

- `story2.sh diag` qua gpulock: lite/full exit 0, 0 lỗi JS.
- Ảnh và index đã tạo tại `phaseD/qa/QA-MOBILE/`.
- Không push/deploy; không đổi câu chữ truyện; tiến trình QA đã tự dừng.
