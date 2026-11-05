# ACT1F — báo cáo vòng sửa (bản duyệt)

Nguồn: nhánh box/ACT1F (929d5475), duyệt 05/11 (1 vòng soi + 1 vòng sửa).

## Đã giao
- **Chi phí viền cờ trên điện thoại**: luồng hull gọn chỉ cho quân tối ở TIER1/2. TIER1 tam giác 35.744 → 26.808 (-25%), draw giữ 12. TIER0 hình học không đổi, TIER3 giữ đường viền cũ. Test act1/j13b cập nhật, thêm `tests/j13b_act1f.test.mjs`.
- **Quân sáng ban đêm**: 12% shade nền nhân `chessNight` trong pass có sẵn; quân tối và ban ngày không đổi (test có).
- API Board v1, 3 tab Hoạt động, tách giữ câu cá/diều, `js/mapdata.js`: không đổi.

## Chưa giao (ghi vào ACT1F-FOLLOWUP.md)
- **Mã (Knight)**: nhìn từ ghế góc dốc 68–71° quân Mã tối vẫn như thanh đứng; phần tăng chỉ ~.003 tỉ lệ lấp. Cần dựng lại đầu Mã như mặt cắt ngang riêng, không chỉnh đường extrude.
- **Diều settle +300 ms**: hộp không tái hiện +307 ms nên không đổi mã (omega vẫn 5). Chưa chứng minh trên vết ACT1 gốc.
- **Cổng FPS thật (GPU RTX 4060)**: `tools/qa/act1f_outline_ab.mjs --gpu` chưa chạy. SwiftShader: median chênh +0,15 ms (1,2 → 1,35 ms), nhiễu.
- Viền quân tối ban đêm trên điện thoại hơi lốm đốm (kế thừa từ ACT1, không lùi).

## Kiểm
Trong container không mạng: j13*, j12b*, act1* = 350/353 qua; file duy nhất đỏ là `tests/act1_chess_look.test.mjs`, đỏ cả ở base (thiếu gói/Chrome, có trong base-full-failures.json của hộp).

STATUS: PARTIAL — cải thiện chi phí viền và ca đêm, không lùi so với base; Mã và kiểm FPS thật còn nợ.
